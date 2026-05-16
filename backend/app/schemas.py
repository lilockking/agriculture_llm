from __future__ import annotations

from typing import Any, Literal, TypedDict


Role = Literal["system", "user", "assistant"]


class ChatMessage(TypedDict):
    role: Role
    content: str


class ChatRequest(TypedDict, total=False):
    # 前端直接传整个对话历史 + 当前 user 消息
    messages: list[ChatMessage]
    system: str
    temperature: float
    max_tokens: int


class ErrorResponse(TypedDict):
    error: str
    detail: Any

