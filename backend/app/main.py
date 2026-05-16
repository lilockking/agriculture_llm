from __future__ import annotations

import json
import os
import re
from typing import Any, Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import qwen_client, settings
from .image_utils import ImageLimits, image_bytes_to_data_url
from .web_search import build_search_query, filter_results_by_query, search_web, search_web_with_debug


class ChatTurn(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str


class ChatBody(BaseModel):
    history: list[ChatTurn] = Field(default_factory=list)
    text: str = Field(min_length=1)
    system: str | None = None
    temperature: float | None = None
    max_tokens: int | None = None
    use_search: bool = False


app = FastAPI(title="农渔业大模型（千问）Web Demo")

WEB_DIR = os.path.join(os.path.dirname(__file__), "..", "web")
WEB_DIR = os.path.abspath(WEB_DIR)

if os.path.isdir(WEB_DIR):
    app.mount("/static", StaticFiles(directory=WEB_DIR), name="static")


@app.get("/", response_class=HTMLResponse)
def index() -> Any:
    index_path = os.path.join(WEB_DIR, "index.html")
    if not os.path.exists(index_path):
        return HTMLResponse(
            "<h3>前端文件缺失</h3><p>请确认 backend/web/index.html 存在。</p>", status_code=500
        )
    return FileResponse(index_path)


@app.get("/kg", response_class=HTMLResponse)
def kg_page() -> Any:
    kg_path = os.path.join(WEB_DIR, "kg.html")
    if not os.path.exists(kg_path):
        return HTMLResponse(
            "<h3>知识图谱页面缺失</h3><p>请确认 backend/web/kg.html 存在。</p>", status_code=500
        )
    return FileResponse(kg_path)


@app.get("/api/search-debug")
def search_debug(q: str):
    """
    用于定位“联网搜索无结果”的原因。
    """
    query = build_search_query(q)
    results, steps = search_web_with_debug(query, max_results=5)
    return {
        "input": q,
        "query": query,
        "count": len(results),
        "results": [{"title": r.title, "url": r.url} for r in results],
        "steps": [s.__dict__ for s in steps],
        "searxng_url": settings.SEARXNG_URL,
    }


def _stream_plain_text(gen):
    # 让浏览器更愿意边到边渲染
    for chunk in gen:
        if not chunk:
            continue
        yield chunk


def _format_sources(results) -> str:
    if not results:
        return "\n\n参考链接：\n- （联网搜索无结果/不可用；建议配置 SEARXNG_URL）\n"
    lines = ["", "", "参考链接："]
    for r in results:
        lines.append(f"- [{r.title}]({r.url})")
    return "\n".join(lines) + "\n"


def _parse_keywords(text: str, *, max_k: int = 10) -> list[str]:
    """
    解析模型输出的关键词：
    - 优先 JSON 数组
    - fallback：按逗号/换行/顿号切分
    """
    s = (text or "").strip()
    if not s:
        return []
    # 尝试截取 JSON 数组片段
    m = re.search(r"\[[\s\S]*\]", s)
    if m:
        try:
            arr = json.loads(m.group(0))
            if isinstance(arr, list):
                out = []
                for x in arr:
                    t = str(x).strip()
                    if t and t not in out:
                        out.append(t)
                    if len(out) >= max_k:
                        break
                return out
        except Exception:
            pass
    parts = re.split(r"[,\n，、;；]+", s)
    out: list[str] = []
    for p in parts:
        t = p.strip()
        if not t:
            continue
        if t not in out:
            out.append(t)
        if len(out) >= max_k:
            break
    return out


async def _read_upload_bytes(upload: UploadFile, *, max_mb: int) -> bytes:
    max_bytes = max_mb * 1024 * 1024
    total = 0
    chunks: list[bytes] = []
    while True:
        chunk = await upload.read(1024 * 1024)  # 1MB
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(status_code=413, detail=f"上传图片过大：超过 {max_mb}MB")
        chunks.append(chunk)
    return b"".join(chunks)


@app.post("/api/chat")
def chat(body: ChatBody):
    try:
        query = build_search_query(body.text) if body.use_search else ""
        results = search_web(query, max_results=5) if query else []
        results = filter_results_by_query(query, results)[:5] if results else []
        search_ctx = ""
        if results:
            parts = []
            for i, r in enumerate(results, start=1):
                parts.append(f"{i}. {r.title}\n{r.snippet}\n{r.url}")
            search_ctx = (
                f"你已联网检索到以下网页信息（检索词：{query}），请结合这些信息回答，避免编造事实：\n\n"
                + "\n\n".join(parts)
            )

        messages = [{"role": t.role, "content": t.content} for t in body.history] + [
            {
                "role": "user",
                "content": (search_ctx + "\n\n" if search_ctx else "") + body.text,
            }
        ]
        gen = qwen_client.stream_chat_text(
            system=body.system,
            messages=messages,
            model=settings.QWEN_TEXT_MODEL,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
        )

        def _gen():
            yield from _stream_plain_text(gen)
            if body.use_search:
                # 即使无结果也输出，便于排查
                if results:
                    yield _format_sources(results)
                else:
                    yield f"\n\n参考链接：\n- （联网搜索无结果；检索词：{query}。建议配置 SEARXNG_URL 或调整关键词）\n"

        return StreamingResponse(
            _gen(),
            media_type="text/plain; charset=utf-8",
            headers={"Cache-Control": "no-cache"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/chat-with-images")
async def chat_with_images(
    text: str = Form(...),
    history_json: str = Form("[]"),
    system: str = Form(""),
    temperature: float | None = Form(None),
    max_tokens: int | None = Form(None),
    use_search: bool = Form(False),
    images: list[UploadFile] = File([]),
):
    try:
        try:
            history_raw = json.loads(history_json or "[]")
            history: list[dict[str, Any]] = [
                {"role": m.get("role"), "content": m.get("content")} for m in history_raw
            ]
        except Exception:
            history = []

        if not images:
            raise HTTPException(status_code=400, detail="请至少上传 1 张图片。")

        limits = ImageLimits(
            max_mb=settings.IMAGE_UPLOAD_MAX_MB,
            max_side=settings.IMAGE_MAX_SIDE,
        )

        user_content: list[dict[str, Any]] = []
        for img in images:
            raw = await _read_upload_bytes(img, max_mb=limits.max_mb)
            try:
                url = image_bytes_to_data_url(raw, limits=limits)
            except ValueError as ve:
                raise HTTPException(status_code=400, detail=f"图片不符合限制：{ve}")
            user_content.append({"type": "image_url", "image_url": {"url": url}})

        # 含图片时：先让大模型对图片+文本做关键词提取，再用关键词做联网搜索
        query = ""
        keyword_list: list[str] = []
        results = []
        if use_search:
            kw_messages = [
                {
                    "role": "user",
                    "content": user_content
                    + [
                        {
                            "type": "text",
                            "text": (
                                "请基于上述图片内容与用户问题，给出用于互联网检索的关键词。"
                                "要求：输出 JSON 数组，仅包含 5-10 个关键词短语（中文优先），不要输出解释。"
                                f"\n\n用户问题：{text}"
                            ),
                        }
                    ],
                }
            ]
            kw_raw = qwen_client.chat_multimodal_once(
                system="你是关键词提取器，只输出关键词 JSON 数组。",
                messages=kw_messages,
                model=settings.QWEN_VL_MODEL,
                temperature=0.0,
                max_tokens=128,
            )
            keyword_list = _parse_keywords(kw_raw, max_k=10)
            seed = " ".join(keyword_list) if keyword_list else text
            query = build_search_query(seed)
            results = search_web(query, max_results=5) if query else []
            results = filter_results_by_query(query, results)[:5] if results else []

        if results:
            parts = []
            for i, r in enumerate(results, start=1):
                parts.append(f"{i}. {r.title}\n{r.snippet}\n{r.url}")
            user_content.append(
                {
                    "type": "text",
                    "text": (
                        f"联网检索到以下网页信息（检索词：{query}"
                        + (f"；关键词：{', '.join(keyword_list)}" if keyword_list else "")
                        + "），请结合这些信息回答，避免编造事实：\n\n"
                        + "\n\n".join(parts)
                    ),
                }
            )
        user_content.append({"type": "text", "text": text})
        model_name = settings.QWEN_VL_MODEL

        messages: list[dict[str, Any]] = []
        sys = (system or "").strip()
        if sys:
            messages.append({"role": "system", "content": sys})
        messages.extend(history)
        messages.append({"role": "user", "content": user_content})

        gen = qwen_client.stream_chat_multimodal(
            system=None,  # 已经手动拼到 messages 里了
            messages=messages,
            model=model_name,
            temperature=temperature,
            max_tokens=max_tokens,
        )

        def _gen():
            yield from _stream_plain_text(gen)
            if use_search:
                if results:
                    yield _format_sources(results)
                else:
                    yield f"\n\n参考链接：\n- （联网搜索无结果；检索词：{query}。建议配置 SEARXNG_URL 或调整关键词）\n"

        return StreamingResponse(
            _gen(),
            media_type="text/plain; charset=utf-8",
            headers={"Cache-Control": "no-cache"},
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

