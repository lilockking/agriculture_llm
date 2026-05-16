from __future__ import annotations

import base64
import io
from dataclasses import dataclass

from PIL import Image


@dataclass(frozen=True)
class ImageLimits:
    max_mb: int = 10
    min_px: int = 11  # 文档：宽高均大于 10
    max_aspect_ratio: float = 200.0
    max_side: int = 2048  # 防止超大图导致超时/失败
    jpeg_quality: int = 80


def image_bytes_to_data_url(
    raw: bytes,
    *,
    limits: ImageLimits,
) -> str:
    if len(raw) > limits.max_mb * 1024 * 1024:
        raise ValueError(f"图片过大：超过 {limits.max_mb}MB")

    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except Exception as e:
        raise ValueError(f"无法解析图片：{e}")

    w, h = img.size
    if w <= 10 or h <= 10:
        raise ValueError("图片尺寸过小：宽高需均大于 10px")

    ratio = (max(w, h) / max(1, min(w, h))) if (w and h) else 999999
    if ratio > limits.max_aspect_ratio:
        raise ValueError("图片宽高比过大：长边/短边需不超过 200:1")

    # 统一转 JPEG + 控制最长边，降低 payload & timeout 风险
    img = img.convert("RGB")
    if limits.max_side and max(img.size) > limits.max_side:
        img.thumbnail((limits.max_side, limits.max_side))

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=limits.jpeg_quality, optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{b64}"

