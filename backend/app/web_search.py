from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import httpx
import re

from . import settings


@dataclass(frozen=True)
class SearchResult:
    title: str
    url: str
    snippet: str = ""

@dataclass(frozen=True)
class SearchDebug:
    provider: str
    ok: bool
    detail: str = ""
    count: int = 0


def _clean(s: Any) -> str:
    return (str(s) if s is not None else "").strip()

_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)

def build_search_query(user_text: str) -> str:
    """
    将用户输入转成更适合搜索的 query：
    - 去掉换行/多余空白
    - 过滤极端长文本（避免搜索跑偏）
    - 追加领域后缀（可配置），提升相关性
    """
    q = (user_text or "").strip()
    q = re.sub(r"\s+", " ", q)
    # 常见：用户一次性输入很长描述/多轮上下文，搜索效果反而变差
    if len(q) > 160:
        q = q[:160]
    suffix = getattr(settings, "SEARCH_QUERY_SUFFIX", " 农业").strip()
    if suffix:
        # 避免重复追加
        if suffix not in q:
            q = q + suffix
    return q.strip()


def _query_tokens(q: str) -> list[str]:
    # 提取用于粗过滤的关键词 token（中文2字以上/英文数字3字以上）
    tokens: list[str] = []
    for m in re.finditer(r"[\u4e00-\u9fff]{2,}|[a-zA-Z0-9]{3,}", q):
        t = m.group(0)
        if t not in tokens:
            tokens.append(t)
        if len(tokens) >= 6:
            break
    return tokens


def filter_results_by_query(query: str, results: list[SearchResult]) -> list[SearchResult]:
    """
    轻量相关性过滤：title/snippet 至少命中一个 token。
    若 query 太短/无 token，则不过滤。
    """
    toks = _query_tokens(query)
    if not toks:
        return results
    out: list[SearchResult] = []
    for r in results:
        hay = f"{r.title}\n{r.snippet}".lower()
        if any(t.lower() in hay for t in toks):
            out.append(r)
    return out


def _http_get(url: str, *, params: dict[str, Any] | None, timeout_s: float) -> str:
    with httpx.Client(
        timeout=timeout_s,
        follow_redirects=True,
        headers={"User-Agent": _UA, "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.7"},
    ) as client:
        r = client.get(url, params=params)
        r.raise_for_status()
        return r.text


def _search_bing(q: str, *, max_results: int, timeout_s: float) -> list[SearchResult]:
    # 简单 HTML 解析，尽量少依赖（Bing 结构可能变化，但一般可用）
    html = _http_get(
        "https://www.bing.com/search", params={"q": q, "setlang": "zh-cn"}, timeout_s=timeout_s
    )
    out: list[SearchResult] = []

    # 提取结果块：<li class="b_algo"> ... <a href="URL">TITLE</a> ... <p>SNIPPET</p>
    for m in re.finditer(r'<li class="b_algo".*?>[\s\S]*?</li>', html):
        block = m.group(0)
        am = re.search(r'<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)</a>', block)
        if not am:
            continue
        url = _clean(am.group(1))
        title = _clean(re.sub(r"<[^>]+>", "", am.group(2)))
        pm = re.search(r"<p>([\s\S]*?)</p>", block)
        snippet = _clean(re.sub(r"<[^>]+>", "", pm.group(1))) if pm else ""
        if url and title and url.startswith("http"):
            out.append(SearchResult(title=title, url=url, snippet=snippet))
        if len(out) >= max_results:
            break
    return out


def _search_baidu(q: str, *, max_results: int, timeout_s: float) -> list[SearchResult]:
    html = _http_get("https://www.baidu.com/s", params={"wd": q}, timeout_s=timeout_s)
    out: list[SearchResult] = []

    # Baidu 常见：<h3 class="t ..."><a href="...">TITLE</a></h3>
    for m in re.finditer(r"<h3[^>]*>\s*<a\s+[^>]*href=\"([^\"]+)\"[^>]*>([\s\S]*?)</a>", html):
        url = _clean(m.group(1))
        title = _clean(re.sub(r"<[^>]+>", "", m.group(2)))
        if not url or not title:
            continue
        # baidu 跳转链接也可点击
        if url.startswith("//"):
            url = "https:" + url
        if url.startswith("/"):
            url = "https://www.baidu.com" + url
        if url.startswith("http"):
            out.append(SearchResult(title=title, url=url, snippet=""))
        if len(out) >= max_results:
            break
    return out


def search_web_with_debug(
    query: str, *, max_results: int = 5, timeout_s: float = 10.0
) -> tuple[list[SearchResult], list[SearchDebug]]:
    """
    返回 (results, debug_steps) 用于定位失败原因。
    """
    q = query.strip()
    if not q:
        return [], [SearchDebug(provider="input", ok=False, detail="empty query")]

    debug: list[SearchDebug] = []

    searx = getattr(settings, "SEARXNG_URL", "").strip()
    if searx:
        try:
            with httpx.Client(timeout=timeout_s, follow_redirects=True) as client:
                r = client.get(
                    searx.rstrip("/") + "/search",
                    params={"q": q, "format": "json", "language": "zh", "safesearch": 0},
                )
                r.raise_for_status()
                data = r.json()
            out: list[SearchResult] = []
            for item in (data.get("results") or [])[:max_results]:
                url = _clean(item.get("url"))
                title = _clean(item.get("title"))
                snippet = _clean(item.get("content"))
                if url and title:
                    out.append(SearchResult(title=title, url=url, snippet=snippet))
            debug.append(SearchDebug(provider="searxng", ok=True, count=len(out)))
            if out:
                return out, debug
        except Exception as e:
            debug.append(SearchDebug(provider="searxng", ok=False, detail=str(e)))

    # DuckDuckGo
    try:
        from duckduckgo_search import DDGS  # type: ignore

        out: list[SearchResult] = []
        with DDGS() as ddgs:
            for item in ddgs.text(q, max_results=max_results):
                url = _clean(item.get("href") or item.get("url"))
                title = _clean(item.get("title"))
                snippet = _clean(item.get("body") or item.get("snippet"))
                if url and title:
                    out.append(SearchResult(title=title, url=url, snippet=snippet))
        debug.append(SearchDebug(provider="duckduckgo", ok=True, count=len(out)))
        if out:
            return out, debug
    except Exception as e:
        debug.append(SearchDebug(provider="duckduckgo", ok=False, detail=str(e)))

    # Bing HTML
    try:
        out = _search_bing(q, max_results=max_results, timeout_s=timeout_s)
        detail = ""
        # 粗略判断验证码/拦截
        if not out:
            detail = "empty results (maybe blocked/captcha or parser mismatch)"
        debug.append(SearchDebug(provider="bing_html", ok=True, count=len(out), detail=detail))
        if out:
            return out, debug
    except Exception as e:
        debug.append(SearchDebug(provider="bing_html", ok=False, detail=str(e)))

    # Baidu HTML
    try:
        out = _search_baidu(q, max_results=max_results, timeout_s=timeout_s)
        detail = ""
        if not out:
            detail = "empty results (maybe blocked/captcha or parser mismatch)"
        debug.append(SearchDebug(provider="baidu_html", ok=True, count=len(out), detail=detail))
        if out:
            return out, debug
    except Exception as e:
        debug.append(SearchDebug(provider="baidu_html", ok=False, detail=str(e)))

    return [], debug


def search_web(query: str, *, max_results: int = 5, timeout_s: float = 10.0) -> list[SearchResult]:
    """
    联网搜索（尽量无侵入）：
    - 若配置了 SEARXNG_URL：优先使用 SearXNG JSON 接口
    - 否则尝试 duckduckgo_search（可能在部分网络环境不可用）
    """
    results, _debug = search_web_with_debug(query, max_results=max_results, timeout_s=timeout_s)
    return results

