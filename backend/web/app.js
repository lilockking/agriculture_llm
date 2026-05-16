const chatEl = document.getElementById("chat");
const promptEl = document.getElementById("prompt");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");
const imageFilesEl = document.getElementById("imageFiles");
const composerPreviewsEl = document.getElementById("composerPreviews");
const useSearchEl = document.getElementById("useSearch");

/** @type {{role:"user"|"assistant", content:string}[]} */
let history = [];

/** @type {{file: File, url: string}[]} */
let selectedImages = [];

/** @type {string[]} */
let allocatedUrls = [];

function nowLabel() {
  const d = new Date();
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function scrollToBottom() {
  chatEl.scrollTop = chatEl.scrollHeight;
}

function addMessage(role, content) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `${role === "user" ? "你" : "助手"} · ${nowLabel()}`;

  const body = document.createElement("div");
  body.className = "body";
  body.textContent = content || "";

  wrap.appendChild(meta);
  wrap.appendChild(body);
  chatEl.appendChild(wrap);
  scrollToBottom();

  return body; // 返回 body 节点用于流式追加
}

function addUserMessageWithImages(text, imageUrls) {
  const wrap = document.createElement("div");
  wrap.className = "msg user";

  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `你 · ${nowLabel()}`;

  const body = document.createElement("div");
  body.className = "body";
  body.textContent = text || "";

  wrap.appendChild(meta);
  wrap.appendChild(body);

  if (imageUrls && imageUrls.length) {
    const att = document.createElement("div");
    att.className = "attachments";
    for (const url of imageUrls) {
      const t = document.createElement("div");
      t.className = "thumb";
      const img = document.createElement("img");
      img.src = url;
      img.alt = "上传图片预览";
      t.appendChild(img);
      att.appendChild(t);
    }
    wrap.appendChild(att);
  }

  chatEl.appendChild(wrap);
  scrollToBottom();
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  promptEl.disabled = busy;
  imageFilesEl.disabled = busy;
  sendBtn.textContent = busy ? "生成中…" : "发送";
}

async function streamToElement(resp, el) {
  let full = "";
  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    full = `\n\n[请求失败] ${resp.status} ${txt}`;
    el.textContent += full;
    return full;
  }
  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    full += chunk;
    el.textContent += chunk;
    scrollToBottom();
  }
  return full;
}

function buildHistoryForServer() {
  // 后端只需要 role+content（纯文本历史）
  return history.map((m) => ({ role: m.role, content: m.content }));
}

function renderComposerPreviews() {
  composerPreviewsEl.innerHTML = "";
  for (let i = 0; i < selectedImages.length; i++) {
    const { url } = selectedImages[i];
    const t = document.createElement("div");
    t.className = "thumb";

    const img = document.createElement("img");
    img.src = url;
    img.alt = "待发送图片预览";

    const x = document.createElement("button");
    x.className = "x";
    x.type = "button";
    x.setAttribute("aria-label", "移除图片");
    x.textContent = "×";
    x.addEventListener("click", () => removeSelectedImage(i));

    t.appendChild(img);
    t.appendChild(x);
    composerPreviewsEl.appendChild(t);
  }
}

function removeSelectedImage(idx) {
  const item = selectedImages[idx];
  if (!item) return;
  try {
    URL.revokeObjectURL(item.url);
  } catch {}
  // 同步清理 allocatedUrls，避免无意义增长
  allocatedUrls = allocatedUrls.filter((u) => u !== item.url);
  selectedImages.splice(idx, 1);
  renderComposerPreviews();
}

function clearSelectedImages() {
  for (const it of selectedImages) {
    try {
      URL.revokeObjectURL(it.url);
    } catch {}
    allocatedUrls = allocatedUrls.filter((u) => u !== it.url);
  }
  selectedImages = [];
  imageFilesEl.value = "";
  renderComposerPreviews();
}

async function send() {
  const text = (promptEl.value || "").trim();
  if (!text) return;

  const files = selectedImages.map((x) => x.file);
  const previewUrls = selectedImages.map((x) => x.url);
  const useSearch = !!(useSearchEl && useSearchEl.checked);

  // UI：先插入用户消息（含缩略图）
  addUserMessageWithImages(text, previewUrls);
  history.push({ role: "user", content: text });

  // UI：插入助手空消息用于流式填充
  const assistantBody = addMessage("assistant", "");
  setBusy(true);
  promptEl.value = "";

  // 发送后，输入框预览清空（注意：对话中的缩略图仍需可见，所以这里不 revoke 对话所用 url）
  selectedImages = [];
  imageFilesEl.value = "";
  renderComposerPreviews();

  try {
    let resp;
    if (files.length > 0) {
      const fd = new FormData();
      fd.append("text", text);
      fd.append("history_json", JSON.stringify(buildHistoryForServer().slice(0, -1))); // 不包含本轮 user
      for (const f of files) fd.append("images", f, f.name);
      fd.append("use_search", useSearch ? "true" : "false");
      resp = await fetch("/api/chat-with-images", { method: "POST", body: fd });
    } else {
      resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history: buildHistoryForServer().slice(0, -1), text, use_search: useSearch }),
      });
    }

    const finalText = await streamToElement(resp, assistantBody);
    assistantBody.innerHTML = renderRichText(finalText || "");
    history.push({ role: "assistant", content: finalText || "" });
  } catch (e) {
    assistantBody.textContent += `\n\n[异常] ${e && e.message ? e.message : String(e)}`;
  } finally {
    setBusy(false);
    scrollToBottom();
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function urlLabel(url) {
  try {
    const u = new URL(url);
    // “主要内容文本”：优先展示域名，避免长 URL
    return u.hostname;
  } catch {
    return url;
  }
}

function renderRichText(text) {
  // 先整体转义，防 XSS
  let html = escapeHtml(text);

  // 1) 先把 markdown 链接替换为占位符，避免后续“裸 URL linkify”误伤 <a href="...">
  const anchors = [];
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, title, url) => {
    const token = `@@LINK_${anchors.length}@@`;
    anchors.push(
      `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
        title
      )}</a>`
    );
    return token;
  });

  // 2) 裸 URL：显示为域名（主要信息），并小心处理末尾标点
  html = html.replace(/https?:\/\/[^\s<]+/g, (m) => {
    let url = m;
    let trail = "";
    while (/[)\].,;!?]$/.test(url)) {
      trail = url.slice(-1) + trail;
      url = url.slice(0, -1);
    }
    const label = urlLabel(url);
    return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
      label
    )}</a>${escapeHtml(trail)}`;
  });

  // 3) 还原 markdown 链接占位符
  for (let i = 0; i < anchors.length; i++) {
    html = html.replaceAll(`@@LINK_${i}@@`, anchors[i]);
  }

  html = html.replace(/\n/g, "<br>");
  return html;
}

sendBtn.addEventListener("click", send);
clearBtn.addEventListener("click", () => {
  // 释放所有 objectURL（包含历史消息里用到的）
  for (const u of allocatedUrls) {
    try {
      URL.revokeObjectURL(u);
    } catch {}
  }
  allocatedUrls = [];
  clearSelectedImages();
  history = [];
  chatEl.innerHTML = "";
});

promptEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    send();
  }
});

// 初始欢迎语
addMessage(
  "assistant",
  "你好！我可以回答农渔业相关问题。你也可以一次上传多张图片（可选）让我结合画面识别/对比/分析。"
);

imageFilesEl.addEventListener("change", () => {
  // 追加选择：允许多次选图累加
  const files = imageFilesEl.files ? Array.from(imageFilesEl.files) : [];
  for (const f of files) {
    const url = URL.createObjectURL(f);
    allocatedUrls.push(url);
    selectedImages.push({ file: f, url });
  }
  imageFilesEl.value = "";
  renderComposerPreviews();
});

