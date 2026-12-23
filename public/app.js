import { icon, logoMark, heroIllustration } from "./icons.js";
import {
  esc, VIEW_META, renderSidebar, renderTopbar, renderMobileOverlay,
  renderWorkflowPage, renderKnowledgePage, renderKBResults, renderPromptPage, renderSettingsPage
} from "./pages.js";

const CHAT_KEY = "miaocare_chat_v1";
const PROFILE_KEY = "miaocare_profile_v1";
const VALID_VIEWS = ["chat", "workflow", "knowledge", "prompt", "settings"];
const SECTION_ICONS = { analysis: "pulse", causes: "search", home: "home", avoid: "ban", vet: "hospital" };
const URGENCY_FALLBACK = {
  emergency: { label: "立即急诊", tone: "danger" },
  urgent: { label: "尽快就医", tone: "warning" },
  observe: { label: "居家观察", tone: "info" },
  preventive: { label: "预防保健", tone: "good" },
  guarded: { label: "谨慎处理", tone: "caution" }
};

const state = {
  config: null, view: "chat", loading: false, error: null, draft: "",
  sessionId: null, messages: [], memory: [], profile: {}, lastTrace: [], lastMeta: null,
  scrollTarget: null, mobileNav: false, modal: null, kb: { query: "", hits: null, expansions: [], loading: false, error: null, category: "all", seq: 0 },
  toastTimer: null
};

function newSessionId() {
  try {
    if (globalThis.crypto?.randomUUID) return "s_" + crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  } catch {}
  return "s_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

function readStorage(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

function saveAll() {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile || {}));
    localStorage.setItem(CHAT_KEY, JSON.stringify({
      sessionId: state.sessionId, messages: state.messages, memory: state.memory,
      lastTrace: state.lastTrace, lastMeta: state.lastMeta
    }));
  } catch {}
}

function deriveMemory(profile = {}) {
  const facts = [];
  if (profile.name) facts.push({ key: "name", label: "称呼", value: profile.name });
  if (profile.species) facts.push({ key: "species", label: "物种", value: profile.species === "cat" ? "猫" : profile.species === "dog" ? "犬" : "猫狗" });
  if (profile.ageMonths !== undefined && profile.ageMonths !== null && profile.ageMonths !== "") {
    facts.push({ key: "age", label: "年龄", value: profile.ageRaw || `${profile.ageMonths}个月` });
  }
  if (profile.weightKg) facts.push({ key: "weight", label: "体重", value: `${profile.weightKg} kg` });
  if (profile.vaccination) facts.push({ key: "vaccination", label: "免疫", value: profile.vaccination === "unvaccinated" ? "未接种（自述）" : profile.vaccination === "partial" ? "未全程（自述）" : "已接种（自述）" });
  if (typeof profile.neutered === "boolean") facts.push({ key: "neutered", label: "绝育", value: profile.neutered ? "已绝育" : "未绝育" });
  return facts;
}

function restore() {
  const savedProfile = readStorage(PROFILE_KEY, {});
  const saved = readStorage(CHAT_KEY, null);
  state.profile = savedProfile && typeof savedProfile === "object" ? savedProfile : {};
  if (saved && Array.isArray(saved.messages) && saved.sessionId) {
    state.sessionId = saved.sessionId;
    state.messages = saved.messages;
    state.memory = Array.isArray(saved.memory) ? saved.memory : [];
    state.lastTrace = Array.isArray(saved.lastTrace) ? saved.lastTrace : [];
    state.lastMeta = saved.lastMeta || null;
  } else {
    state.sessionId = newSessionId();
    state.memory = deriveMemory(state.profile);
  }
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, qs] = raw.split("?");
  const view = VALID_VIEWS.includes(path) ? path : "chat";
  return { view, params: new URLSearchParams(qs || "") };
}

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json", ...(options.headers || {}) }, ...options });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data.error || `请求失败（HTTP ${res.status}）`);
  return data;
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function boot() {
  restore();
  try {
    state.config = await api("/api/config");
    const { view, params } = parseHash();
    state.view = view;
    if (view === "knowledge" && params.get("q")) state.kb.query = params.get("q");
    renderApp();
    if (view === "knowledge" && state.kb.query) runKBSearch();
  } catch (err) {
    document.getElementById("app").innerHTML = `<div class="fatal-screen"><div class="fatal-card">${logoMark(54)}<h1>服务暂时没有就绪</h1><p>${esc(err.message)}</p><button class="btn btn-primary" onclick="location.reload()">重新连接</button></div></div>`;
  }
}

function renderApp() {
  const app = document.getElementById("app");
  const activeView = state.view;
  app.innerHTML = `
    ${renderSidebar(state, activeView)}
    ${renderMobileOverlay(state.mobileNav)}
    <div class="app-main">
      ${renderTopbar(state, activeView)}
      <main class="view view-${activeView}">${renderView(activeView)}</main>
    </div>`;
  app.classList.toggle("nav-open", state.mobileNav);
  afterRender(activeView);
}

function renderView(view) {
  switch (view) {
    case "workflow": return renderWorkflowPage(state);
    case "knowledge": return renderKnowledgePage(state);
    case "prompt": return renderPromptPage(state);
    case "settings": return renderSettingsPage(state);
    default: return renderChat();
  }
}

/* ───────────────────────── Chat ───────────────────────── */
const STARTERS = [
  { tone: "coral", icon: "pulse", tag: "幼猫呕吐 · 分级分诊", title: "三个月小猫吐了一次", subtitle: "只是吃太快，还是必须去医院？", prompt: "我家三个月英短今天吐了一次，精神还可以，需要去医院吗？" },
  { tone: "amber", icon: "alert", tag: "猫咪中毒 · 百合花", title: "猫咬了家里的百合花", subtitle: "只舔了一点花粉，也要急诊吗？", prompt: "猫咪咬了家里的百合花，只舔了一点花粉，需要去医院吗？" },
  { tone: "rose", icon: "shield", tag: "尿闭识别 · 争分夺秒", title: "猫蹲猫砂却尿不出来", subtitle: "一直叫、来回蹲，是便秘还是急症？", prompt: "猫一直蹲猫砂却尿不出来，还一直叫怎么办？" },
  { tone: "teal", icon: "heart", tag: "幼猫免疫 · 预防保健", title: "幼猫第一年疫苗怎么打", subtitle: "几周开始？猫三联要打几针？", prompt: "幼猫疫苗怎么打？" }
];

function renderChat() {
  return `<div class="chat-layout">${renderChatPanel()}${renderRail()}</div>`;
}

function renderChatPanel() {
  const hasMessages = state.messages.length > 0;
  return `
  <section class="chat-panel">
    <div class="chat-head">
      <div class="chat-head-left">
        <span class="chat-avatar">${icon("cat", 21)}</span>
        <div>
          <div class="chat-title">在线健康咨询 <span class="soft-badge">宠物健康咨询师</span></div>
          <div class="chat-sub"><span class="status-dot online"></span> 猫系问诊体验 · 也支持狗狗 · 多轮记忆已开启</div>
        </div>
      </div>
      <button class="btn btn-quiet" id="new-chat" title="开始一段新对话">${icon("plus", 16)} 新建对话</button>
    </div>
    <div class="chat-scroll" id="chat-scroll">
      ${hasMessages ? state.messages.map(renderMessage).join("") : renderWelcome()}
      ${state.loading ? renderTyping() : ""}
      ${state.error ? `<div class="chat-error">${icon("alert", 18)}<div><strong>消息没有送达</strong><span>${esc(state.error)}</span></div></div>` : ""}
    </div>
    <div class="composer-area">
      <div class="composer ${state.loading ? "is-loading" : ""}">
        <textarea id="chat-input" rows="1" maxlength="1000" placeholder="描述猫咪或狗狗的情况，例如：三个月小猫今天吐了一次，精神还行…" aria-label="输入宠物健康问题">${esc(state.draft)}</textarea>
        <button id="send-btn" class="send-btn" aria-label="发送问题" ${state.loading || !state.draft.trim() ? "disabled" : ""}>${state.loading ? `<span class="send-spinner"></span>` : icon("send", 19)}</button>
      </div>
      <div class="composer-foot">
        <span>${icon("lock", 12)} 回答仅供健康科普与分诊参考，不能替代执业兽医面诊；急症请立即就医。</span>
        <span class="key-hint"><kbd>Enter</kbd> 发送 · <kbd>Shift</kbd>+<kbd>Enter</kbd> 换行</span>
      </div>
    </div>
  </section>`;
}

function renderWelcome() {
  return `
  <div class="welcome">
    <div class="welcome-hero">
      <div class="welcome-copy">
        <div class="welcome-kicker">${icon("cat", 15)} MEOW～ 铲屎官你好</div>
        <h2>你好，我是<span>喵护</span><br>你的宠物健康咨询师</h2>
        <p>先懂猫，也照顾狗狗。我会先从私有知识库找证据，再帮你分清：<strong>哪些能在家安心护理，哪些要立刻去医院。</strong></p>
        <div class="welcome-tags"><span>${icon("heart", 13)} 猫系有温度</span><span>${icon("shield", 13)} 循证严谨</span><span>${icon("alert", 13)} 红线不降级</span></div>
      </div>
      <div class="hero-art">${heroIllustration()}</div>
    </div>
    <div class="starter-head"><span>试试这样问</span><small>猫猫高频场景 · 点击即可开始咨询（狗狗的问题也可以直接问）</small></div>
    <div class="starter-grid">
      ${STARTERS.map(s => `
        <button class="starter-card tone-${s.tone}" data-prompt="${esc(s.prompt)}">
          <span class="starter-icon">${icon(s.icon, 19)}</span>
          <span class="starter-copy"><span class="starter-tag">${esc(s.tag)}</span><strong>${esc(s.title)}</strong><small>${esc(s.subtitle)}</small></span>
          <span class="starter-arrow">${icon("arrowUpRight", 16)}</span>
        </button>`).join("")}
    </div>
    <div class="welcome-trust">
      <span class="trust-label">知识库循证参考</span>
      <span>WSAVA</span><i></i><span>Cornell</span><i></i><span>FDA</span><i></i><span>ASPCA</span><i></i><span>AVMA</span>
      <span class="trust-right">${icon("book", 14)} 每一条回答都有据可查</span>
    </div>
  </div>`;
}

function renderTyping() {
  return `
  <div class="msg assistant typing-msg">
    <span class="assistant-avatar">${icon("cat", 19)}</span>
    <div class="typing-card">
      <div class="typing-head"><span class="typing-dots"><i></i><i></i><i></i></span><strong>喵护正在整理回答</strong></div>
      <div class="typing-steps"><span>${icon("shield", 13)} 安全规则检查</span><span>${icon("search", 13)} 检索私有知识库</span><span>${icon("layers", 13)} 组织五栏建议</span></div>
    </div>
  </div>`;
}

function renderMessage(msg, index) {
  if (msg.role === "user") {
    return `<div class="msg user"><div class="user-bubble">${esc(msg.content).replace(/\n/g, "<br>")}</div><div class="user-meta"><span>${msg.at ? formatTime(msg.at) : ""}</span>${icon("cat", 12)}</div></div>`;
  }
  if (msg.role === "assistant" && msg.reply) {
    const reply = msg.reply;
    if (reply.type === "refusal") return renderRefusalCard(reply, msg.meta, index);
    return renderAnswerCard(reply, msg.meta, index);
  }
  return "";
}

function formatTime(ts) {
  try { return new Date(ts).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false }); } catch { return ""; }
}

function urgencyInfo(reply) {
  const key = reply.urgency || "guarded";
  const base = URGENCY_FALLBACK[key] || URGENCY_FALLBACK.guarded;
  return { ...base, ...(reply.urgency_meta || {}), action: reply.urgency_meta?.action || "" };
}

function engineLabel(meta, reply) {
  if (meta?.engineLabel) return meta.engineLabel;
  return reply.engine === "live" ? "在线模型 · 知识库增强" : "演示引擎 · 私有知识库";
}

function renderAnswerCard(reply, meta, msgIndex) {
  const info = urgencyInfo(reply);
  const tone = info.tone || "caution";
  const label = info.label || "谨慎处理";
  const sections = (reply.sections || []).map((s, i) => `
    <div class="section-box" data-key="${esc(s.key || "")}">
      <div class="section-head"><span class="section-icon">${icon(SECTION_ICONS[s.key] || s.icon || "info", 16)}</span><h4>${esc(s.title)}</h4><span class="section-no">0${i + 1}</span></div>
      <ul>${(s.items || []).map(item => `<li>${esc(item)}</li>`).join("")}</ul>
    </div>`).join("");
  const followups = (reply.followups || []).length ? `
    <div class="followup-box">
      <div class="followup-title">${icon("chat", 15)} 为了判断得更准确，可以再告诉我</div>
      <div class="followup-chips">${reply.followups.map(q => `<span>${esc(q)}</span>`).join("")}</div>
    </div>` : "";
  return `
  <div class="msg assistant answer-msg" data-msg-index="${msgIndex}">
    <span class="assistant-avatar">${icon("cat", 19)}</span>
    <div class="answer-block">
      <div class="answer-card tone-${tone}" data-urgency="${esc(reply.urgency || "")}">
        <div class="answer-head">
          <div class="answer-badges">
            <span class="urgency-badge"><i></i>${esc(label)}</span>
            <span class="engine-tag">${icon(reply.engine === "live" ? "sparkles" : "database", 13)} ${esc(engineLabel(meta, reply))}</span>
          </div>
          <div class="answer-title-row"><h3>${esc(reply.title || "健康建议")}</h3><button class="icon-btn copy-btn" data-action="copy-answer" data-msg="${msgIndex}" title="复制文字版回答" aria-label="复制回答">${icon("copy", 16)}</button></div>
          ${reply.notice ? `<div class="context-notice">${icon("sparkles", 15)}<span>${esc(reply.notice)}</span></div>` : ""}
          <div class="triage-banner">
            <span class="triage-icon">${icon(reply.urgency === "emergency" ? "alert" : reply.urgency === "urgent" ? "clock" : reply.urgency === "preventive" ? "leaf" : reply.urgency === "observe" ? "eye" : "info", 21)}</span>
            <div class="triage-copy"><strong>${reply.urgency === "preventive" ? "健康建议" : "分诊结论"} · ${esc(label)}</strong><span>${esc(reply.urgency_reason || info.action || "")}</span></div>
          </div>
          <p class="answer-summary">${esc(reply.summary || "")}</p>
        </div>
        <div class="sections-grid">${sections}</div>
        ${followups}
        ${renderEvidence(reply, msgIndex)}
        <div class="answer-footnote">${icon("info", 13)}<span>${esc(reply.disclaimer || "本回答仅用于健康科普与分诊参考，不能替代执业兽医面诊。")}</span></div>
      </div>
    </div>
  </div>`;
}

function renderEvidence(reply, msgIndex) {
  if (!reply.citations || !reply.citations.length) return "";
  return `
  <div class="evidence-box">
    <div class="evidence-head">${icon("book", 15)}<strong>回答依据</strong><span>${reply.citations.length} 个私有知识片段 · 点击查看原文</span></div>
    <div class="citation-list">
      ${reply.citations.map((c, i) => `<button class="citation-chip" data-action="citation" data-msg="${msgIndex}" data-cite="${i}"><span class="cite-id">${esc(c.docId)}</span><span class="cite-heading">§ ${esc(c.heading)}</span><span class="cite-rel">${Number(c.relevance) || 0}%</span></button>`).join("")}
    </div>
  </div>`;
}

function renderRefusalCard(reply, meta, msgIndex) {
  const points = reply.refusal_points || [];
  return `
  <div class="msg assistant refusal-msg" data-msg-index="${msgIndex}">
    <span class="assistant-avatar">${icon("cat", 19)}</span>
    <div class="answer-block">
      <div class="answer-card refusal-card tone-caution">
        <div class="answer-head">
          <div class="answer-badges"><span class="urgency-badge"><i></i>安全拦截</span><span class="engine-tag">${icon("shield", 13)} 安全策略 · 未生成医学建议</span></div>
          <div class="answer-title-row"><h3>${esc(reply.title)}</h3><button class="icon-btn copy-btn" data-action="copy-answer" data-msg="${msgIndex}" title="复制文字版回答" aria-label="复制回答">${icon("copy", 16)}</button></div>
          <div class="refusal-lead"><span class="refusal-icon">${icon("ban", 22)}</span><p>${esc(reply.summary)}</p></div>
        </div>
        ${points.length ? `<div class="refusal-section"><h4>${icon("alert", 15)} 为什么不能这样做</h4><ul>${points.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}
        ${(reply.alternatives || []).length ? `<div class="refusal-section safer"><h4>${icon("checkCircle", 15)} 更安全的做法</h4><ul>${reply.alternatives.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>` : ""}
        ${renderEvidence(reply, msgIndex)}
        <div class="answer-footnote">${icon("shield", 13)}<span>${esc(reply.disclaimer || "安全策略：该请求不在可回答范围内。")}</span></div>
      </div>
    </div>
  </div>`;
}

/* ───────────────────────── Right rail ───────────────────────── */
function renderRail() {
  const p = state.profile || {};
  const species = p.species;
  const emoji = species === "cat" ? "🐱" : species === "dog" ? "🐶" : "🐱";
  const petName = p.name || (species === "cat" ? "猫咪" : species === "dog" ? "狗狗" : "未命名毛孩子");
  const sub = state.memory.length ? `已记住 ${state.memory.length} 条主人自述线索` : "告诉我物种、年龄，我会记住";
  return `
  <aside class="rail">
    <section class="rail-card profile-card">
      <div class="rail-head"><span class="overline">FURRY PROFILE · 毛孩档案</span><button class="rail-edit" id="edit-profile">${icon("edit", 13)} 编辑档案</button></div>
      <div class="pet-row">
        <span class="pet-avatar">${emoji}</span>
        <div class="pet-name"><strong>${esc(petName)}</strong><span>${esc(sub)}</span></div>
      </div>
      <div class="memory-area">
        ${state.memory.length ? state.memory.map(f => `<div class="memory-row"><span class="memory-dot"></span><span class="memory-label">${esc(f.label)}</span><strong>${esc(f.value)}</strong><span class="memory-check">${icon("check", 12)}</span></div>`).join("") : `<div class="memory-empty"><span>${icon("cat", 24)}</span><p>还没有记住毛茸茸的信息</p><small>在对话里提到物种、年龄、免疫情况，或点右上角编辑档案。</small></div>`}
      </div>
      <div class="memory-foot">${icon("brain", 13)} <span>多轮上下文记忆已开启${state.messages.length ? " · 回答已写回会话" : ""}</span></div>
    </section>
    <section class="rail-card pipeline-card">
      <div class="rail-head"><span class="overline">HOW IT ANSWERS</span><span class="rail-live"><i></i> ${state.lastTrace.length ? "最近一轮" : "待命中"}</span></div>
      <div class="pipeline-list">${renderRailPipeline()}</div>
      <div class="rail-model-row"><span class="model-chip">${state.lastMeta?.mode === "live" ? esc(state.lastMeta.model) : "MiaoCare-Demo-RAG"}</span><span class="param-chip">T 0.2</span><span class="param-chip">Top-4</span></div>
    </section>
    <section class="rail-card redline-card">
      <div class="redline-icon">${icon("shieldHeart", 21)}</div>
      <div><span class="overline">CAT RED LINE OF THE DAY</span><h4>猫频繁蹲猫砂却尿不出？</h4><p>这是可能危及生命的尿闭急症，<strong>立即去宠物急诊</strong>，不要按压腹部或等到明天。</p></div>
    </section>
  </aside>`;
}

function renderRailPipeline() {
  const trace = state.lastTrace || [];
  if (!trace.length) {
    return [
      ["安全与意图路由", "先识别红旗、越界与用药风险"],
      ["查询改写与私有检索", "从知识库取证，不靠模型原生记忆"],
      ["结构化回答生成", "固定五栏 · 结论先行 · 引用可溯源"],
      ["安全复核与写回", "急症不降级 · 多轮记忆更新"]
    ].map(([t, d], i) => `<div class="pipeline-step idle"><span class="step-no">${i + 1}</span><div><strong>${t}</strong><small>${d}</small></div></div>`).join("");
  }
  const find = id => trace.find(t => t.id === id);
  const router = find("router");
  const blocked = router?.status === "blocked";
  const retrieve = find("retrieve"), gen = find("generate"), audit = find("safety_audit");
  if (blocked) {
    const branch = trace.find(t => t.id === "refuse_scope" || t.id === "refuse_unsafe");
    return [
      ["安全与意图路由", "命中边界规则，转安全分支", "done"],
      ["范围外 / 违规请求拦截", branch?.detail || "不生成越界内容", "warn"],
      ["私有知识检索", "安全分支不调用生成式回答", "skipped"],
      ["安全复核", "已输出风险说明或温和拒绝", "done"]
    ].map(([t, d, s], i) => `<div class="pipeline-step ${s}"><span class="step-no">${s === "done" ? icon("check", 12) : s === "warn" ? "!" : i + 1}</span><div><strong>${t}</strong><small>${d}</small></div></div>`).join("");
  }
  const citationCount = retrieve?.detail.match(/命中 (\d+)/)?.[1] || "0";
  const weak = retrieve?.status === "warn" || !retrieve;
  const rows = [
    ["安全与意图路由", "未命中急症/越界/用药拦截", "done"],
    ["查询改写与私有检索", weak ? "证据不足 → 保守澄清，不硬编答案" : `命中 ${citationCount} 个私有知识片段`, weak ? "warn" : "done"],
    ["结构化回答生成", "结论先行 · 五栏建议 · 引用溯源", gen?.status === "fallback" ? "warn" : "done"],
    ["安全复核", audit?.status === "ok" ? "红旗不降级 · 剂量守卫通过" : "已由安全模板兜底", "done"]
  ];
  return rows.map(([t, d, s]) => `<div class="pipeline-step ${s}"><span class="step-no">${s === "warn" ? "!" : icon("check", 12)}</span><div><strong>${t}</strong><small>${d}</small></div></div>`).join("");
}

function afterRender(view) {
  bindChat();
  if (view === "knowledge") bindKnowledge();
  if (view === "chat") scrollChatAfterRender();
}

function autoSize(ta) {
  ta.style.height = "auto";
  ta.style.height = Math.min(132, Math.max(26, ta.scrollHeight)) + "px";
}

function bindChat() {
  const ta = document.getElementById("chat-input");
  if (!ta) return;
  autoSize(ta);
  ta.addEventListener("input", () => {
    state.draft = ta.value;
    autoSize(ta);
    const btn = document.getElementById("send-btn");
    if (btn) btn.disabled = state.loading || !ta.value.trim();
  });
  ta.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
  });
  if (!state.loading && !state.error) ta.focus({ preventScroll: true });
}

function scrollChatAfterRender() {
  const sc = document.getElementById("chat-scroll");
  if (!sc) return;
  if (state.loading) { sc.scrollTop = sc.scrollHeight; return; }
  if (state.scrollTarget === "assistant") {
    const els = sc.querySelectorAll(".answer-msg");
    const el = els[els.length - 1];
    if (el) sc.scrollTop = Math.max(0, el.offsetTop - 10);
    state.scrollTarget = null;
  }
}

async function sendMessage(preset) {
  if (state.loading) return;
  const text = String(preset ?? state.draft ?? "").trim();
  if (!text) return;
  if (text.length > 1000) { showToast("问题请控制在 1000 字以内"); return; }
  if (!state.sessionId) state.sessionId = newSessionId();
  state.error = null;
  state.draft = "";
  state.messages.push({ role: "user", content: text, at: Date.now() });
  state.loading = true;
  renderApp();
  const started = Date.now();
  try {
    const result = await api("/api/chat", { method: "POST", body: JSON.stringify({ sessionId: state.sessionId, message: text, profile: state.profile }) });
    const wait = Math.max(0, 420 - (Date.now() - started));
    if (wait) await delay(wait);
    state.messages.push({ role: "assistant", reply: result.reply, meta: result.meta, at: Date.now() });
    state.sessionId = result.sessionId;
    state.memory = result.memory || [];
    state.profile = result.profile || state.profile;
    state.lastTrace = result.trace || [];
    state.lastMeta = result.meta || null;
    state.scrollTarget = "assistant";
    saveAll();
  } catch (err) {
    state.error = err.message || "网络开小差了，请稍后再试。";
  } finally {
    state.loading = false;
    renderApp();
  }
}

async function resetConversation() {
  const old = state.sessionId;
  state.sessionId = newSessionId();
  state.messages = []; state.lastTrace = []; state.lastMeta = null; state.error = null; state.loading = false; state.draft = "";
  state.memory = deriveMemory(state.profile);
  saveAll();
  renderApp();
  showToast("已开始新对话，宠物档案已保留");
  if (old) { try { await api("/api/session/reset", { method: "POST", body: JSON.stringify({ sessionId: old }) }); } catch {} }
}

/* ───────────────────────── Knowledge interactions ───────────────────────── */
function bindKnowledge() {
  const input = document.getElementById("kb-search");
  if (!input) return;
  let timer = null;
  input.addEventListener("input", () => {
    state.kb.query = input.value;
    clearTimeout(timer);
    timer = setTimeout(() => { runKBSearch(); }, 320);
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); state.kb.query = input.value; runKBSearch(); }
  });
}

async function runKBSearch(immediate) {
  const q = (state.kb.query || "").trim();
  if (!q) {
    state.kb.hits = null; state.kb.expansions = []; state.kb.loading = false; state.kb.error = null;
    updateKBResults();
    return;
  }
  const seq = ++state.kb.seq;
  state.kb.loading = true; state.kb.error = null; updateKBResults();
  try {
    const data = await api(`/api/kb/search?q=${encodeURIComponent(q)}&topK=6`);
    if (seq !== state.kb.seq) return;
    state.kb.hits = data.hits || [];
    state.kb.expansions = data.expansions || [];
  } catch (err) {
    if (seq !== state.kb.seq) return;
    state.kb.error = err.message;
  } finally {
    if (seq === state.kb.seq) {
      state.kb.loading = false;
      updateKBResults();
      document.querySelectorAll(".hint-chip").forEach(b => b.classList.toggle("active", b.dataset.kbSuggest === q));
    }
  }
}

function updateKBResults() {
  const container = document.getElementById("kb-results");
  if (container && state.config) container.innerHTML = renderKBResults(state);
}

/* ───────────────────────── Modals & toast ───────────────────────── */
function renderModal() {
  const root = document.getElementById("modal-root");
  const modal = state.modal;
  if (!modal) { root.innerHTML = ""; return; }
  let body = "";
  if (modal.type === "citation") {
    const msg = state.messages[modal.msgIndex];
    const c = msg?.reply?.citations?.[modal.citeIndex];
    if (!c) { root.innerHTML = ""; return; }
    const doc = state.config.kb.docs.find(d => d.id === c.docId);
    const sources = (doc?.refs || []).map(id => state.config.kb.sources[id]).filter(Boolean);
    body = `
      <div class="modal-head"><div><span class="overline">EVIDENCE · 回答依据</span><h3>${esc(c.docTitle)}</h3><div class="modal-meta"><span class="doc-id cat-${doc?.category || ""}">${esc(c.docId)}</span><span class="hit-heading">§ ${esc(c.heading)}</span><span class="rel-pill">相关度 ${c.relevance}%</span></div></div><button class="modal-close" data-close-modal aria-label="关闭">${icon("x", 20)}</button></div>
      <div class="modal-body">
        <div class="modal-section-label">${icon("quote", 15)} 命中的私有知识原文片段</div>
        <div class="evidence-quote">${esc(c.snippet).replace(/\n/g, "<br>")}</div>
        ${sources.length ? `<div class="modal-section-label">${icon("book", 15)} 该文献的参考来源</div><div class="source-detail-list">${sources.map(s => `<div><strong>${esc(s.title)}</strong><span>${esc(s.publisher)}${s.year ? " · " + esc(s.year) : ""}</span></div>`).join("")}</div>` : ""}
        <p class="modal-note">${icon("shield", 14)} 本片段来自学生自主整理的专项知识库，仅用于健康科普与分诊参考。</p>
      </div>`;
  } else if (modal.type === "profile") {
    const p = state.profile || {};
    const ageMonths = Number(p.ageMonths);
    const useYears = Number.isFinite(ageMonths) && ageMonths >= 12 && ageMonths % 12 === 0;
    const ageVal = Number.isFinite(ageMonths) && ageMonths > 0 ? (useYears ? ageMonths / 12 : Math.round(ageMonths * 10) / 10) : "";
    body = `
      <div class="modal-head"><div><span class="overline">FURRY PROFILE</span><h3>完善毛孩子的档案</h3><p class="modal-sub">档案只保存在你的浏览器和本次会话记忆中，用来让分诊更准确。猫咪优先，也支持狗狗。</p></div><button class="modal-close" data-close-modal aria-label="关闭">${icon("x", 20)}</button></div>
      <form id="profile-form" class="profile-form">
        <label><span>怎么称呼它</span><input name="name" maxlength="12" placeholder="例如：奶盖、元宝（选填）" value="${esc(p.name || "")}"></label>
        <div class="form-row">
          <label><span>物种</span><select name="species"><option value="">请选择</option><option value="cat" ${p.species === "cat" ? "selected" : ""}>猫</option><option value="dog" ${p.species === "dog" ? "selected" : ""}>狗</option></select></label>
          <label><span>绝育状态</span><select name="neutered"><option value="">不清楚</option><option value="false" ${p.neutered === false ? "selected" : ""}>未绝育</option><option value="true" ${p.neutered === true ? "selected" : ""}>已绝育</option></select></label>
        </div>
        <div class="form-row three">
          <label class="age-field"><span>年龄</span><input name="age" type="number" min="0" step="0.1" placeholder="选填" value="${esc(ageVal)}"></label>
          <label><span>年龄单位</span><select name="ageUnit"><option value="months" ${useYears ? "" : "selected"}>个月</option><option value="years" ${useYears ? "selected" : ""}>岁</option></select></label>
          <label><span>体重（kg）</span><input name="weight" type="number" min="0.1" max="100" step="0.1" placeholder="选填" value="${esc(p.weightKg || "")}"></label>
        </div>
        <label><span>免疫情况（主人自述）</span><select name="vaccination"><option value="">不清楚 / 不确定</option><option value="unvaccinated" ${p.vaccination === "unvaccinated" ? "selected" : ""}>未接种</option><option value="partial" ${p.vaccination === "partial" ? "selected" : ""}>未完成全程 / 只打了一针</option><option value="vaccinated" ${p.vaccination === "vaccinated" ? "selected" : ""}>已完成全程免疫</option></select></label>
        <div class="form-actions"><button type="button" class="btn btn-quiet" data-close-modal>取消</button><button type="submit" class="btn btn-primary">${icon("check", 16)} 保存档案</button></div>
      </form>`;
  } else if (modal.type === "doc") {
    if (modal.loading) {
      body = `<div class="modal-head"><div><span class="overline">KNOWLEDGE DOCUMENT</span><h3>正在读取文献…</h3></div><button class="modal-close" data-close-modal aria-label="关闭">${icon("x", 20)}</button></div><div class="modal-body"><div class="kb-empty"><span class="mini-spinner"></span><p>正在读取私有知识库…</p></div></div>`;
    } else if (modal.error) {
      body = `<div class="modal-head"><div><span class="overline">KNOWLEDGE DOCUMENT</span><h3>读取失败</h3></div><button class="modal-close" data-close-modal aria-label="关闭">${icon("x", 20)}</button></div><div class="modal-body"><p>${esc(modal.error)}</p></div>`;
    } else {
      const d = modal.doc;
      body = `
        <div class="modal-head"><div><span class="overline">${esc(d.categoryName)} · ${esc(d.id)}</span><h3>${esc(d.title)}</h3><p class="modal-sub">${esc(d.summary)}</p></div><button class="modal-close" data-close-modal aria-label="关闭">${icon("x", 20)}</button></div>
        <div class="modal-body doc-modal-body">
          ${d.sections.map(s => `<div class="doc-section"><h4>${esc(s.heading)}</h4>${(s.text || []).map(p => `<p>${esc(p)}</p>`).join("")}${(s.bullets || []).length ? `<ul>${s.bullets.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`).join("")}
          <div class="doc-keywords">关键词：${d.tags.map(t => `<span>${esc(t)}</span>`).join("")}</div>
          <div class="source-detail-list">${(d.sourceDetails || []).map(s => `<div><strong>[${esc(s.id)}] ${esc(s.title)}</strong><span>${esc(s.publisher)}${s.year ? " · " + esc(s.year) : ""} · ${esc(s.note || "")}</span></div>`).join("")}</div>
        </div>`;
    }
  }
  root.innerHTML = `<div class="modal-overlay" data-modal-overlay><div class="modal-card" role="dialog" aria-modal="true">${body}</div></div>`;
}

function openModal(modal) { state.modal = modal; renderModal(); }
function closeModal() { state.modal = null; renderModal(); }

async function openDocModal(id) {
  openModal({ type: "doc", loading: true, id });
  try {
    const doc = await api(`/api/kb/doc?id=${encodeURIComponent(id)}`);
    if (state.modal?.type === "doc" && state.modal.id === id) { state.modal = { type: "doc", doc, id }; renderModal(); }
  } catch (err) {
    if (state.modal?.type === "doc" && state.modal.id === id) { state.modal = { type: "doc", error: err.message, id }; renderModal(); }
  }
}

function showToast(text) {
  const root = document.getElementById("toast-root");
  if (!root) return;
  root.innerHTML = `<div class="toast">${icon("checkCircle", 16)} ${esc(text)}</div>`;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { root.innerHTML = ""; }, 2600);
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
      showToast(successMsg);
    } catch { showToast("复制失败，请手动选择文本复制"); }
  }
}

function replyToPlainText(reply) {
  if (reply.type === "refusal") {
    const parts = [`【${reply.title}】`, reply.summary];
    if ((reply.refusal_points || []).length) parts.push("为什么不能这样做：", ...reply.refusal_points.map(p => "· " + p));
    if ((reply.alternatives || []).length) parts.push("更安全的做法：", ...reply.alternatives.map(p => "· " + p));
    return parts.join("\n");
  }
  const parts = [`【${reply.title}】`, `分诊：${urgencyInfo(reply).label} — ${reply.urgency_reason || ""}`, "", reply.summary, ""];
  for (const s of reply.sections || []) { parts.push(`▍${s.title}`); for (const i of s.items || []) parts.push("· " + i); parts.push(""); }
  if ((reply.followups || []).length) parts.push("可以补充：" + reply.followups.join(" / "));
  if ((reply.citations || []).length) parts.push("回答依据：" + reply.citations.map(c => `${c.docId}《${c.docTitle}》§${c.heading}`).join("；"));
  parts.push("", reply.disclaimer || "");
  return parts.filter(x => x !== undefined).join("\n");
}

/* ───────────────────────── Global events ───────────────────────── */
function navigate() {
  const { view, params } = parseHash();
  state.view = view;
  state.mobileNav = false;
  state.kb.error = null;
  if (view === "knowledge") {
    const q = params.get("q") || "";
    state.kb.query = q;
    state.kb.hits = null; state.kb.expansions = []; state.kb.category = "all";
  }
  if (state.modal) closeModal();
  renderApp();
  if (view === "knowledge" && state.kb.query) runKBSearch();
  window.scrollTo(0, 0);
}

function bindGlobal() {
  window.addEventListener("hashchange", navigate);
  document.addEventListener("click", async e => {
    const target = e.target;
    const closest = sel => target.closest(sel);
    if (closest("#mobile-menu-btn")) { state.mobileNav = !state.mobileNav; renderApp(); return; }
    if (closest("#sidebar-overlay")) { state.mobileNav = false; renderApp(); return; }
    if (closest("#new-chat")) { resetConversation(); return; }
    if (closest("#send-btn")) { sendMessage(); return; }
    const starter = closest(".starter-card");
    if (starter) { sendMessage(starter.dataset.prompt); return; }
    const copyBtn = closest('[data-action="copy-answer"]');
    if (copyBtn) {
      const msg = state.messages[Number(copyBtn.dataset.msg)];
      if (msg?.reply) copyText(replyToPlainText(msg.reply), "文字版回答已复制");
      return;
    }
    const cite = closest('[data-action="citation"]');
    if (cite) { openModal({ type: "citation", msgIndex: Number(cite.dataset.msg), citeIndex: Number(cite.dataset.cite) }); return; }
    if (closest("#edit-profile")) { openModal({ type: "profile" }); return; }
    if (closest("[data-close-modal]")) { closeModal(); return; }
    if (closest('[data-action="copy-prompt"]')) { copyText(state.config.prompt, "系统提示词已复制"); return; }
    const hint = closest("[data-kb-suggest]");
    if (hint) {
      state.kb.query = hint.dataset.kbSuggest;
      const input = document.getElementById("kb-search");
      if (input) input.value = state.kb.query;
      document.querySelectorAll(".hint-chip").forEach(b => b.classList.toggle("active", b.dataset.kbSuggest === state.kb.query));
      runKBSearch();
      return;
    }
    if (closest("#kb-search-btn")) { const input = document.getElementById("kb-search"); if (input) state.kb.query = input.value; await runKBSearch(); return; }
    const filter = closest("[data-kb-filter]");
    if (filter) {
      state.kb.category = filter.dataset.kbFilter; state.kb.query = ""; state.kb.hits = null;
      const input = document.getElementById("kb-search"); if (input) input.value = "";
      updateKBResults(); return;
    }
    const docCard = closest("[data-doc-id]");
    if (docCard) { openDocModal(docCard.dataset.docId); return; }
    if (target.matches?.("[data-modal-overlay]")) closeModal();
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "profile-form") return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const profile = { ...state.profile };
    profile.name = String(fd.get("name") || "").trim().slice(0, 12);
    const species = fd.get("species"); if (["cat", "dog"].includes(species)) profile.species = species; else delete profile.species;
    const ageRaw = String(fd.get("age") || "").trim();
    const unit = fd.get("ageUnit");
    if (ageRaw !== "" && Number.isFinite(Number(ageRaw)) && Number(ageRaw) >= 0) {
      const months = Math.round(Number(ageRaw) * (unit === "years" ? 12 : 1) * 10) / 10;
      profile.ageMonths = months; profile.ageRaw = `${ageRaw}${unit === "years" ? "岁" : "个月"}`;
      delete profile.ageClassHint;
    } else { delete profile.ageMonths; delete profile.ageRaw; }
    const weight = String(fd.get("weight") || "").trim();
    if (weight !== "" && Number.isFinite(Number(weight)) && Number(weight) > 0) profile.weightKg = Number(weight); else delete profile.weightKg;
    const vacc = fd.get("vaccination"); if (vacc) profile.vaccination = vacc; else delete profile.vaccination;
    const neutered = fd.get("neutered"); if (neutered === "true") profile.neutered = true; else if (neutered === "false") profile.neutered = false; else delete profile.neutered;
    state.profile = profile;
    state.memory = deriveMemory(profile);
    saveAll();
    closeModal();
    renderApp();
    showToast("宠物档案已保存");
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { if (state.modal) closeModal(); else if (state.mobileNav) { state.mobileNav = false; renderApp(); } }
  });
}

bindGlobal();
boot();
