const container = document.getElementById("kg");
const searchEl = document.getElementById("search");
const zoomInEl = document.getElementById("zoomIn");
const zoomOutEl = document.getElementById("zoomOut");
const zoomResetEl = document.getElementById("zoomReset");

// 颜色与分组
const GROUP = {
  target: { color: { background: "#76a9ff", border: "rgba(118,169,255,.6)" } },
  risk: { color: { background: "#87ffd7", border: "rgba(135,255,215,.55)" } },
  env: { color: { background: "#ffd27a", border: "rgba(255,210,122,.55)" } },
  action: { color: { background: "#c7a7ff", border: "rgba(199,167,255,.55)" } },
};

// Demo 节点/边（可后续换成后端动态返回）
const nodes = new vis.DataSet([
  // 作物/养殖对象
  { id: "稻", label: "水稻", group: "target" },
  { id: "小麦", label: "小麦", group: "target" },
  { id: "玉米", label: "玉米", group: "target" },
  { id: "番茄", label: "番茄", group: "target" },
  { id: "黄瓜", label: "黄瓜", group: "target" },
  { id: "辣椒", label: "辣椒", group: "target" },
  { id: "马铃薯", label: "马铃薯", group: "target" },
  { id: "柑橘", label: "柑橘", group: "target" },
  { id: "苹果", label: "苹果", group: "target" },
  { id: "茶", label: "茶树", group: "target" },
  { id: "葡萄", label: "葡萄", group: "target" },
  { id: "草莓", label: "草莓", group: "target" },
  { id: "油菜", label: "油菜", group: "target" },
  { id: "大豆", label: "大豆", group: "target" },
  { id: "对虾", label: "南美白对虾", group: "target" },
  { id: "罗非鱼", label: "罗非鱼", group: "target" },
  { id: "草鱼", label: "草鱼", group: "target" },
  { id: "鲤鱼", label: "鲤鱼", group: "target" },
  { id: "鳜鱼", label: "鳜鱼", group: "target" },
  { id: "大黄鱼", label: "大黄鱼", group: "target" },
  { id: "海参", label: "海参", group: "target" },
  { id: "扇贝", label: "扇贝", group: "target" },

  // 病害/风险
  { id: "稻瘟病", label: "稻瘟病", group: "risk" },
  { id: "纹枯病", label: "纹枯病", group: "risk" },
  { id: "白粉病", label: "白粉病", group: "risk" },
  { id: "霜霉病", label: "霜霉病", group: "risk" },
  { id: "灰霉病", label: "灰霉病", group: "risk" },
  { id: "叶斑病", label: "叶斑病", group: "risk" },
  { id: "根腐病", label: "根腐病", group: "risk" },
  { id: "病毒病", label: "病毒病", group: "risk" },
  { id: "晚疫病", label: "晚疫病", group: "risk" },
  { id: "青枯病", label: "青枯病", group: "risk" },
  { id: "柑橘溃疡病", label: "柑橘溃疡病", group: "risk" },
  { id: "苹果轮纹病", label: "苹果轮纹病", group: "risk" },
  { id: "红蜘蛛", label: "红蜘蛛", group: "risk" },
  { id: "蚜虫", label: "蚜虫", group: "risk" },
  { id: "稻飞虱", label: "稻飞虱", group: "risk" },
  { id: "玉米螟", label: "玉米螟", group: "risk" },
  { id: "草地贪夜蛾", label: "草地贪夜蛾", group: "risk" },
  { id: "红体病", label: "虾红体病", group: "risk" },
  { id: "白斑综合征", label: "白斑综合征(WSSV)", group: "risk" },
  { id: "弧菌", label: "弧菌风险", group: "risk" },
  { id: "细菌性烂鳃", label: "细菌性烂鳃", group: "risk" },
  { id: "肠炎", label: "肠炎", group: "risk" },
  { id: "缺氧", label: "缺氧风险", group: "risk" },
  { id: "水华", label: "水华/藻相失衡", group: "risk" },

  // 环境/指标
  { id: "温度", label: "温度", group: "env" },
  { id: "湿度", label: "湿度", group: "env" },
  { id: "降雨", label: "降雨", group: "env" },
  { id: "光照", label: "光照", group: "env" },
  { id: "风", label: "风速/通风", group: "env" },
  { id: "土壤水分", label: "土壤水分", group: "env" },
  { id: "土壤pH", label: "土壤pH", group: "env" },
  { id: "盐分", label: "盐分/EC", group: "env" },
  { id: "氮", label: "氮(N)", group: "env" },
  { id: "磷", label: "磷(P)", group: "env" },
  { id: "钾", label: "钾(K)", group: "env" },
  { id: "pH", label: "pH", group: "env" },
  { id: "溶氧", label: "溶氧(DO)", group: "env" },
  { id: "氨氮", label: "氨氮(NH3-N)", group: "env" },
  { id: "亚硝酸盐", label: "亚硝酸盐(NO2-)", group: "env" },
  { id: "盐度", label: "盐度", group: "env" },
  { id: "浊度", label: "浊度", group: "env" },
  { id: "透明度", label: "透明度", group: "env" },
  { id: "藻相", label: "藻相", group: "env" },
  { id: "密度", label: "养殖密度", group: "env" },

  // 措施/投入品
  { id: "品种抗性", label: "品种抗性", group: "action" },
  { id: "轮作", label: "轮作", group: "action" },
  { id: "通风", label: "通风/控湿", group: "action" },
  { id: "药剂", label: "药剂防治", group: "action" },
  { id: "生物防控", label: "生物防控", group: "action" },
  { id: "种子处理", label: "种子处理", group: "action" },
  { id: "修剪", label: "修剪/疏枝", group: "action" },
  { id: "清园", label: "清园", group: "action" },
  { id: "诱捕", label: "诱捕/粘虫板", group: "action" },
  { id: "水肥管理", label: "水肥管理", group: "action" },
  { id: "滴灌", label: "滴灌", group: "action" },
  { id: "排水", label: "排水/控涝", group: "action" },
  { id: "遮阳", label: "遮阳/降温", group: "action" },
  { id: "施肥", label: "施肥", group: "action" },
  { id: "控氮", label: "控氮", group: "action" },
  { id: "土壤改良", label: "土壤改良", group: "action" },
  { id: "石灰", label: "石灰调pH", group: "action" },
  { id: "微生物菌剂", label: "微生物菌剂", group: "action" },
  { id: "增氧", label: "增氧", group: "action" },
  { id: "换水", label: "换水/排污", group: "action" },
  { id: "底改", label: "底质改良", group: "action" },
  { id: "投喂", label: "科学投喂", group: "action" },
  { id: "消毒", label: "消毒/隔离", group: "action" },
  { id: "控密", label: "控密/分塘", group: "action" },
  { id: "监测", label: "监测预警", group: "action" },
  { id: "疫苗", label: "疫苗/免疫增强", group: "action" },
]);

const edges = new vis.DataSet([
  // 作物-病害
  { from: "稻", to: "稻瘟病", label: "易感/发生" },
  { from: "稻", to: "纹枯病", label: "易感/发生" },
  { from: "番茄", to: "白粉病", label: "易感/发生" },
  { from: "黄瓜", to: "霜霉病", label: "易感/发生" },
  { from: "番茄", to: "灰霉病", label: "易感/发生" },
  { from: "番茄", to: "晚疫病", label: "易感/发生" },
  { from: "番茄", to: "青枯病", label: "易感/发生" },
  { from: "马铃薯", to: "晚疫病", label: "易感/发生" },
  { from: "辣椒", to: "病毒病", label: "易感/发生" },
  { from: "柑橘", to: "柑橘溃疡病", label: "易感/发生" },
  { from: "苹果", to: "苹果轮纹病", label: "易感/发生" },
  { from: "玉米", to: "玉米螟", label: "易感/发生" },
  { from: "玉米", to: "草地贪夜蛾", label: "易感/发生" },
  { from: "稻", to: "稻飞虱", label: "易感/发生" },
  { from: "黄瓜", to: "蚜虫", label: "易发" },
  { from: "葡萄", to: "白粉病", label: "易感/发生" },
  { from: "草莓", to: "灰霉病", label: "易感/发生" },

  // 环境-病害
  { from: "湿度", to: "白粉病", label: "相关" },
  { from: "湿度", to: "霜霉病", label: "相关" },
  { from: "湿度", to: "灰霉病", label: "相关" },
  { from: "降雨", to: "稻瘟病", label: "诱发" },
  { from: "温度", to: "稻瘟病", label: "适宜" },
  { from: "温度", to: "晚疫病", label: "相关" },
  { from: "土壤水分", to: "根腐病", label: "相关" },
  { from: "盐分", to: "根腐病", label: "加重" },
  { from: "光照", to: "白粉病", label: "影响" },
  { from: "风", to: "湿度", label: "影响" },

  // 措施-病害/作物
  { from: "品种抗性", to: "稻瘟病", label: "降低风险" },
  { from: "轮作", to: "纹枯病", label: "降低风险" },
  { from: "通风", to: "湿度", label: "降低" },
  { from: "药剂", to: "稻瘟病", label: "防治" },
  { from: "生物防控", to: "白粉病", label: "防治" },
  { from: "种子处理", to: "叶斑病", label: "降低风险" },
  { from: "清园", to: "苹果轮纹病", label: "降低风险" },
  { from: "修剪", to: "湿度", label: "改善" },
  { from: "诱捕", to: "蚜虫", label: "降低虫口" },
  { from: "诱捕", to: "草地贪夜蛾", label: "降低虫口" },
  { from: "水肥管理", to: "氮", label: "调控" },
  { from: "水肥管理", to: "磷", label: "调控" },
  { from: "水肥管理", to: "钾", label: "调控" },
  { from: "施肥", to: "氮", label: "提升" },
  { from: "施肥", to: "磷", label: "提升" },
  { from: "施肥", to: "钾", label: "提升" },
  { from: "控氮", to: "氮", label: "降低" },
  { from: "排水", to: "土壤水分", label: "降低" },
  { from: "滴灌", to: "土壤水分", label: "提升" },
  { from: "石灰", to: "土壤pH", label: "调节" },
  { from: "土壤改良", to: "盐分", label: "降低" },
  { from: "微生物菌剂", to: "根腐病", label: "辅助抑制" },

  // 水产：对象-风险
  { from: "对虾", to: "白斑综合征", label: "易感/发生" },
  { from: "对虾", to: "红体病", label: "易感/发生" },
  { from: "对虾", to: "弧菌", label: "相关" },
  { from: "罗非鱼", to: "缺氧", label: "受影响" },
  { from: "草鱼", to: "缺氧", label: "受影响" },
  { from: "鲤鱼", to: "肠炎", label: "易感/发生" },
  { from: "草鱼", to: "细菌性烂鳃", label: "易感/发生" },

  // 水质-风险
  { from: "溶氧", to: "缺氧", label: "指标" },
  { from: "密度", to: "缺氧", label: "提高风险" },
  { from: "氨氮", to: "红体病", label: "相关" },
  { from: "亚硝酸盐", to: "红体病", label: "相关" },
  { from: "藻相", to: "水华", label: "失衡" },
  { from: "温度", to: "水华", label: "促进" },
  { from: "浊度", to: "溶氧", label: "影响" },
  { from: "透明度", to: "藻相", label: "指示" },

  // 水产措施
  { from: "增氧", to: "溶氧", label: "提升" },
  { from: "换水", to: "氨氮", label: "降低" },
  { from: "换水", to: "亚硝酸盐", label: "降低" },
  { from: "底改", to: "氨氮", label: "改善" },
  { from: "投喂", to: "氨氮", label: "影响" },
  { from: "消毒", to: "白斑综合征", label: "降低风险" },
  { from: "控密", to: "密度", label: "降低" },
  { from: "监测", to: "溶氧", label: "监测" },
  { from: "监测", to: "氨氮", label: "监测" },
  { from: "监测", to: "亚硝酸盐", label: "监测" },
  { from: "投喂", to: "水华", label: "促进" },
  { from: "微生物菌剂", to: "氨氮", label: "转化" },
  { from: "微生物菌剂", to: "亚硝酸盐", label: "转化" },
  { from: "疫苗", to: "肠炎", label: "降低风险" },
]);

const data = { nodes, edges };

const options = {
  nodes: {
    shape: "dot",
    size: 14,
    font: { color: "rgba(232,238,255,.95)", size: 14, face: "sans-serif" },
    borderWidth: 2,
  },
  groups: {
    target: GROUP.target,
    risk: GROUP.risk,
    env: GROUP.env,
    action: GROUP.action,
  },
  edges: {
    color: { color: "rgba(255,255,255,.28)", highlight: "rgba(118,169,255,.9)" },
    font: { color: "rgba(166,179,217,.92)", size: 12, align: "middle" },
    smooth: { type: "dynamic" },
    arrows: { to: { enabled: false } },
  },
  interaction: {
    hover: true,
    tooltipDelay: 120,
    navigationButtons: false,
    keyboard: true,
  },
  physics: {
    stabilization: { iterations: 120 },
    barnesHut: { gravitationalConstant: -9000, springLength: 140, springConstant: 0.02 },
  },
};

const network = new vis.Network(container, data, options);

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function zoomBy(factor) {
  const scale = clamp(network.getScale() * factor, 0.2, 3.0);
  const pos = network.getViewPosition();
  network.moveTo({ position: pos, scale, animation: { duration: 200 } });
}

function zoomReset() {
  network.fit({ animation: { duration: 300 } });
}

zoomInEl.addEventListener("click", () => zoomBy(1.2));
zoomOutEl.addEventListener("click", () => zoomBy(1 / 1.2));
zoomResetEl.addEventListener("click", zoomReset);

function focusByLabel(query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return null;
  const all = nodes.get();
  const hit = all.find((n) => (n.label || "").toLowerCase().includes(q));
  if (!hit) return null;
  network.selectNodes([hit.id]);
  network.focus(hit.id, { scale: 1.2, animation: { duration: 450, easingFunction: "easeInOutQuad" } });
  return hit.id;
}

function highlightNeighbors(nodeId) {
  const connected = network.getConnectedNodes(nodeId);
  const keep = new Set([nodeId, ...connected]);
  nodes.forEach((n) => {
    nodes.update({ id: n.id, hidden: !keep.has(n.id) });
  });
  edges.forEach((e) => {
    const show = keep.has(e.from) && keep.has(e.to);
    edges.update({ id: e.id, hidden: !show });
  });
}

function resetVisibility() {
  nodes.forEach((n) => nodes.update({ id: n.id, hidden: false }));
  edges.forEach((e) => edges.update({ id: e.id, hidden: false }));
}

network.on("click", (params) => {
  if (params.nodes && params.nodes.length) {
    highlightNeighbors(params.nodes[0]);
  } else {
    resetVisibility();
  }
});

searchEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const id = focusByLabel(searchEl.value);
    if (id) highlightNeighbors(id);
  } else if (e.key === "Escape") {
    searchEl.value = "";
    resetVisibility();
  }
});

