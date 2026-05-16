from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from openai import OpenAI

from . import settings


def get_client() -> OpenAI:
    if not settings.DASHSCOPE_API_KEY:
        raise RuntimeError(
            "缺少 DASHSCOPE_API_KEY。请在 backend/.env 或系统环境变量中设置。"
        )
    return OpenAI(api_key=settings.DASHSCOPE_API_KEY, base_url=settings.DASHSCOPE_BASE_URL)


def _coerce_messages(system: str | None, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    sys = (system or "").strip()
    if sys:
        out.append({"role": "system", "content": sys})
    for m in messages:
        role = m.get("role")
        content = m.get("content")
        if role in ("system", "user", "assistant") and isinstance(content, (str, list)):
            out.append({"role": role, "content": content})
    return out


def stream_chat_text(
    *,
    system: str | None,
    messages: list[dict[str, Any]],
    model: str | None = None,
    temperature: float | None = None,
    max_tokens: int | None = None,
) -> Iterator[str]:
    client = get_client()
    model_name = model or settings.QWEN_TEXT_MODEL
    req_messages = _coerce_messages(system, messages)

    stream = client.chat.completions.create(
        model=model_name,
        messages=req_messages,
        stream=True,
        temperature=temperature if temperature is not None else 0.2,
        max_tokens=max_tokens,
    )
    for event in stream:
        try:
            delta = event.choices[0].delta
            if delta and getattr(delta, "content", None):
                yield delta.content
        except Exception:
            # 忽略单个事件的解析异常，保证流不中断
            continue


def stream_chat_multimodal(
    *,
    system: str | None,
    messages: list[dict[str, Any]],
    model: str | None = None,
    temperature: float | None = None,
    max_tokens: int | None = None,
) -> Iterator[str]:
    """
    messages 中允许 content 为 list（OpenAI compatible multimodal content），例如：
    {"role":"user","content":[{"type":"text","text":"..."},{"type":"image_url","image_url":{"url":"data:..."}}]}
    """
    client = get_client()
    model_name = model or settings.QWEN_VL_MODEL
    req_messages = _coerce_messages(system, messages)

    stream = client.chat.completions.create(
        model=model_name,
        messages=req_messages,
        stream=True,
        temperature=temperature if temperature is not None else 0.2,
        max_tokens=max_tokens,
    )
    for event in stream:
        try:
            delta = event.choices[0].delta
            if delta and getattr(delta, "content", None):
                yield delta.content
        except Exception:
            continue


def chat_multimodal_once(
    *,
    system: str | None,
    messages: list[dict[str, Any]],
    model: str | None = None,
    temperature: float | None = None,
    max_tokens: int | None = None,
) -> str:
    """
    非流式多模态调用：用于关键词提取等“小输出”任务。
    """
    client = get_client()
    model_name = model or settings.QWEN_VL_MODEL
    req_messages = _coerce_messages(system, messages)
    resp = client.chat.completions.create(
        model=model_name,
        messages=req_messages,
        stream=False,
        temperature=temperature if temperature is not None else 0.0,
        max_tokens=max_tokens or 256,
    )
    try:
        return (resp.choices[0].message.content or "").strip()
    except Exception:
        return ""

