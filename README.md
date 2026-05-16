## 基于专家知识领域增强的农-水产品病害预测专家大模型 Web Demo

一个**可用的最小 Demo**：网页对话界面（文本输入 + 可选多图上传）→ 后端调用**千问（DashScope / Qwen）Python 接口**，支持：

- **文生文**（流式输出）
- **文 + 多图生文**（流式输出，多张图片可用于对比/识别/分析）

### 目录结构

- `backend/`: FastAPI 后端 + 静态前端资源（直接由后端托管）

### 前置条件

- Python 3.10+（建议 3.11）
- 一个千问 API Key（DashScope）

### 配置

在 `backend/` 下复制环境变量文件并填入你的 Key：

- 复制 `backend/env.example` 为 `backend/.env`（如果你的环境不允许创建点文件，也可以把变量直接写进系统环境变量）
- 设置：
  - `DASHSCOPE_API_KEY=你的key`
  - （可选）`DASHSCOPE_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1`
    - 弗吉尼亚：`https://dashscope-us.aliyuncs.com/compatible-mode/v1`
    - 新加坡：`https://dashscope-intl.aliyuncs.com/compatible-mode/v1`

Windows（PowerShell）也可以直接临时设置环境变量再启动：

```powershell
$env:DASHSCOPE_API_KEY="sk-xxx"
$env:DASHSCOPE_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
```

可选配置：

- `QWEN_TEXT_MODEL`（默认 `qwen-plus`）
- `QWEN_VL_MODEL`（默认 `qwen-vl-plus`）
- `IMAGE_UPLOAD_MAX_MB`（默认 10，本地上传单图大小限制）
- `IMAGE_MAX_SIDE`（默认 2048，服务端会将图片缩放到最长边不超过该值，以降低超时/失败风险）

### 安装依赖

在 `backend/` 目录执行：

```bash
pip install -r requirements.txt
```

### 启动

在 `backend/` 目录执行：

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

打开浏览器访问：

- `http://localhost:8000`

### API（给前端用）

- `POST /api/chat`：文本对话，流式返回纯文本
- `POST /api/chat-with-images`：文本 + 多图，流式返回纯文本（multipart/form-data）

### 说明

- Demo **不做会话持久化**；前端会把当前对话历史随请求一起发给后端。
- “文+多图”通过 OpenAI 兼容模式的 `image_url` 多图输入实现；官网限制要点可见 `qwen.md`（如：宽高均>10px、宽高比<=200:1、本地上传单图<=10MB 等）。
- 前端可勾选“联网搜索”：后端会先进行网页检索，并在回答末尾追加“参考链接”（可点击）。

### 联网搜索无结果时怎么排查/解决

1) 先用调试接口看后端到底访问到了哪个搜索源（以及是否被拦截/验证码）

- 打开：`http://localhost:8000/api/search-debug?q=水稻常见病害`

2) 最稳的解决方案：配置 `SEARXNG_URL`

在 `backend/.env` 或系统环境变量里设置（指向你可访问的 SearXNG 服务）：

- `SEARXNG_URL=http://127.0.0.1:8080`

如果你的服务器/电脑无法直接访问 Bing/百度/外网，必须使用内网可达的搜索服务或配置网络代理。
