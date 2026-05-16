import os

try:
    from dotenv import load_dotenv  # pyright: ignore[reportMissingImports]
except Exception:  # pragma: no cover
    load_dotenv = None  # type: ignore[assignment]


def _load_env() -> None:
    # 如果没有 .env 也没关系（可以直接用系统环境变量）
    try:
        if load_dotenv:
            load_dotenv()
    except Exception:
        pass


_load_env()


DASHSCOPE_API_KEY = os.getenv("DASHSCOPE_API_KEY", "").strip()
DASHSCOPE_BASE_URL = os.getenv(
    "DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1"
).strip()

QWEN_TEXT_MODEL = os.getenv("QWEN_TEXT_MODEL", "qwen-plus").strip()
QWEN_VL_MODEL = os.getenv("QWEN_VL_MODEL", "qwen-vl-plus").strip()

IMAGE_UPLOAD_MAX_MB = int(os.getenv("IMAGE_UPLOAD_MAX_MB", "10"))
IMAGE_MAX_SIDE = int(os.getenv("IMAGE_MAX_SIDE", "2048"))

# web search (optional)
SEARXNG_URL = os.getenv("SEARXNG_URL", "").strip()
SEARCH_QUERY_SUFFIX = os.getenv("SEARCH_QUERY_SUFFIX", " 农业").strip()
