import { icon, logoMark } from "./icons.js";

export function esc(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

export const VIEW_META = {
  chat: { title: "智能问诊", eyebrow: "CONSULTATION", caption: "犬猫健康咨询师 · 在线分诊", icon: "chat" },
  workflow: { title: "工作流编排", eyebrow: "WORKFLOW", caption: "规则前置的分诊与检索增强链路", icon: "workflow" },
  knowledge: { title: "专项知识库", eyebrow: "PRIVATE KNOWLEDGE", caption: "自主整理 · 可溯源 · 已挂载", icon: "book" },
  prompt: { title: "人设与提示词", eyebrow: "PROMPT LAB", caption: "人设、边界、结构化输出与生成参数", icon: "sparkles" },
  settings: { title: "部署与运行", eyebrow: "DEPLOYMENT", caption: "运行模式、环境变量与上线说明", icon: "sliders" }
};

const NAV = [
  { id: "chat", label: "智能问诊", caption: "Consultation", icon: "chat", badge: "AI" },
  { id: "workflow", label: "工作流", caption: "Workflow", icon: "workflow" },
  { id: "knowledge", label: "知识库", caption: "Knowledge", icon: "book" },
  { id: "prompt", label: "人设与提示词", caption: "Prompt Lab", icon: "sparkles" },
  { id: "settings", label: "部署与设置", caption: "Deploy", icon: "sliders" }
];

export function renderSidebar(state, view) {
  const stats = state.config.kb.stats;
  return `
  <aside class="sidebar">
    <a class="brand" href="#/chat" aria-label="喵护 MiaoCare 首页">
      ${logoMark(46)}
      <div class="brand-copy">
        <div class="brand-name">喵护</div>
        <div class="brand-en">MIAOWCARE&nbsp;AI</div>
      </div>
    </a>
    <div class="brand-tagline">猫系宠物健康助手<span></span>先懂猫 · 也懂犬</div>
    <div class="nav-label">工作台</div>
    <nav class="nav" aria-label="主导航">
      ${NAV.map(n => `
        <a class="nav-item ${view === n.id ? "active" : ""}" href="#/${n.id}" data-nav="${n.id}">
          <span class="nav-icon">${icon(n.icon, 19)}</span>
          <span class="nav-text"><span class="nav-label-cn">${n.label}</span><span class="nav-label-en">${n.caption}</span></span>
          ${n.badge ? `<span class="nav-badge">${n.badge}</span>` : ""}
        </a>`).join("")}
    </nav>
    <div class="sidebar-spacer"></div>
    <div class="sidebar-card">
      <div class="sidebar-card-head">
        <span class="status-dot ${state.config.rag.mountStatus === "mounted" ? "online" : ""}"></span>
        <span>私有知识库已挂载</span>
      </div>
      <div class="sidebar-stat-line"><strong>${stats.docs}</strong> 篇文献 <i></i> <strong>${stats.chunks}</strong> 个片段</div>
      <div class="sidebar-stat-line light">约 ${stats.chars.toLocaleString("zh-CN")} 字 · 三大核心模块</div>
      <a class="sidebar-link" href="#/knowledge">查看知识库 ${icon("arrowRight", 14)}</a>
    </div>
    <div class="sidebar-foot">
      <span>${icon("shield", 13)} 不替代执业兽医诊断与处方</span>
      <span class="version">v${state.config.agent.version}</span>
    </div>
    <span class="sidebar-watermark">${icon("cat", 205)}</span>
  </aside>`;
}

export function renderTopbar(state, view) {
  const meta = VIEW_META[view];
  const configMode = state.config.mode.mode;
  const isLive = configMode === "live" && state.lastMeta?.mode === "live";
  const modeText = isLive ? "在线模型运行中" : configMode === "live" ? "在线模型已配置" : "演示引擎运行中";
  const modeSub = isLive ? state.lastMeta?.model || "LLM" : configMode === "live" ? "等待首次生成" : "离线可用 · 私有知识库";
  return `
  <header class="topbar">
    <div class="topbar-left">
      <button class="mobile-menu-btn" id="mobile-menu-btn" aria-label="打开导航">${icon("menu", 22)}</button>
      <div class="topbar-titles">
        <div class="eyebrow">${meta.eyebrow} <span>/</span> ${meta.caption}</div>
        <h1>${meta.title}</h1>
      </div>
    </div>
    <div class="topbar-right">
      <span class="topbar-note">${icon("cat", 15)} 猫系健康助手 · 犬猫都能问</span>
      <a class="mode-pill ${isLive ? "live" : "demo"}" href="#/settings" title="查看运行模式与部署说明">
        <span class="mode-dot"></span>
        <span class="mode-copy"><strong>${modeText}</strong><small>${modeSub}</small></span>
      </a>
    </div>
  </header>`;
}

export function renderMobileOverlay(open) {
  return `<div class="sidebar-overlay ${open ? "show" : ""}" id="sidebar-overlay"></div>`;
}

/* ─────────────── Workflow page ─────────────── */
export function renderWorkflowPage(state) {
  const wf = state.config.workflow;
  const c = wf.canvas;
  const nodes = wf.nodes;
  const mainNodes = nodes.filter(n => n.kind === "main");
  const branchNodes = nodes.filter(n => n.kind === "branch");
  return `
  <div class="page workflow-page">
    <section class="page-intro">
      <div class="intro-copy">
        <div class="kicker"><span class="kicker-dot"></span> WORKFLOW · ${wf.status === "active" ? "运行中" : wf.status}</div>
        <h2>${esc(wf.name)} <span class="version-chip">v${wf.version}</span></h2>
        <p>先把红旗、拒答与剂量安全放在生成之前，再让会话记忆和私有知识一起进入回答。每一条答复都沿同一张可审计的链路流动。</p>
      </div>
      <div class="intro-stats">
        <div><strong>${nodes.length}</strong><span>节点</span></div>
        <div><strong>${wf.edges.length}</strong><span>连接</span></div>
        <div><strong>${branchNodes.length}</strong><span>安全分支</span></div>
      </div>
    </section>
    <section class="wf-canvas-card panel">
      <div class="panel-head">
        <div><span class="overline">ORCHESTRATION MAP</span><h3>节点画布</h3></div>
        <div class="wf-legend">
          <span><i class="legend-line main"></i> 主链路</span>
          <span><i class="legend-line amber"></i> 范围拦截</span>
          <span><i class="legend-line coral"></i> 风险拦截</span>
        </div>
      </div>
      <div class="wf-stage-wrap">
        <div class="wf-stage" style="width:${c.width}px;height:${c.height}px">
          ${workflowEdgesSvg(wf)}
          ${nodes.map(renderWorkflowNode).join("")}
        </div>
      </div>
      <div class="wf-canvas-foot">
        <div class="wf-foot-item">${icon("route", 15)} <span>路由口径：<strong>规则引擎先行</strong>，不确定时趋于保守</span></div>
        <div class="wf-foot-item">${icon("layers", 15)} <span>检索：<strong>${esc(state.config.rag.scoring)}</strong></span></div>
        <div class="wf-foot-item">${icon("refresh", 15)} <span>在线失败自动回退 <strong>私有知识模板</strong></span></div>
      </div>
    </section>

    <section class="wf-params-section">
      <div class="section-heading-row">
        <div><span class="overline">NODE PARAMETERS</span><h3>节点参数明细</h3></div>
        <span class="file-chip">${icon("file", 15)} config/workflow.json</span>
      </div>
      <div class="node-card-grid">
        ${nodes.map(renderNodeDetail).join("")}
      </div>
    </section>

    <section class="wf-runtime-panel panel">
      <div class="panel-head"><div><span class="overline">RUNTIME POLICY</span><h3>三条兜底原则</h3></div></div>
      <div class="runtime-grid">
        <div class="runtime-item"><span class="runtime-no">01</span><div><strong>急症不降级</strong><p>规则引擎识别为 emergency 时，在线模型只能维持或提高紧急度，且回答必须出现立即就医。</p></div></div>
        <div class="runtime-item"><span class="runtime-no">02</span><div><strong>没有证据就不编</strong><p>检索为空或相关性不足时转为保守澄清与安全分诊；复杂重症、小众疾病明确建议面诊。</p></div></div>
        <div class="runtime-item"><span class="runtime-no">03</span><div><strong>先拒答，再解释替代方案</strong><p>范围外、越狱、人药/抗生素用法、危险偏方走独立拦截分支，不进入正常生成链路。</p></div></div>
      </div>
    </section>
  </div>`;
}

function workflowEdgesSvg(wf) {
  const byId = Object.fromEntries(wf.nodes.map(n => [n.id, n]));
  const paths = wf.edges.map((edge, i) => {
    const a = byId[edge.from], b = byId[edge.to];
    const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    let d, labelPos = null;
    const strokeClass = edge.kind === "main" ? "edge-main" : edge.kind === "branch_amber" ? "edge-amber" : "edge-coral";
    if (Math.abs(ac.y - bc.y) < 8) {
      if (bc.x > ac.x) {
        const sx = a.x + a.w, sy = ac.y, ex = b.x, ey = bc.y, mx = (sx + ex) / 2;
        d = `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`;
      } else {
        const sx = a.x, sy = ac.y, ex = b.x + b.w, ey = bc.y, mx = (sx + ex) / 2;
        d = `M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ey}, ${ex} ${ey}`;
      }
    } else if (Math.abs(ac.x - bc.x) < 10) {
      const sx = ac.x, sy = a.y + a.h, ex = bc.x, ey = b.y, my = (sy + ey) / 2;
      d = `M ${sx} ${sy} C ${sx} ${my}, ${ex} ${my}, ${ex} ${ey}`;
      if (edge.label) labelPos = { x: sx + 12, y: my + 4, anchor: "start" };
    } else {
      const sx = ac.x, sy = a.y + a.h, ex = bc.x, ey = b.y, my = (sy + ey) / 2;
      d = `M ${sx} ${sy} C ${sx} ${my}, ${ex} ${my}, ${ex} ${ey}`;
      labelPos = { x: (sx + ex) / 2, y: 191, anchor: "middle" };
    }
    const marker = edge.kind === "branch_amber" ? "arrowAmber" : edge.kind === "branch_coral" ? "arrowCoral" : "arrowMain";
    let label = "";
    if (labelPos && edge.label) {
      label = `<text class="edge-label ${edge.kind}" x="${labelPos.x}" y="${labelPos.y}" text-anchor="${labelPos.anchor}">${esc(edge.label)}</text>`;
    }
    return `<g class="wf-edge"><path class="${strokeClass}" d="${d}" marker-end="url(#${marker})"/>${label}</g>`;
  }).join("");
  return `
  <svg class="wf-svg" width="${wf.canvas.width}" height="${wf.canvas.height}" viewBox="0 0 ${wf.canvas.width} ${wf.canvas.height}" aria-hidden="true">
    <defs>
      <marker id="arrowMain" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#15776b"/></marker>
      <marker id="arrowAmber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#d09540"/></marker>
      <marker id="arrowCoral" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#db6b56"/></marker>
      <filter id="nodeShadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#184d44" flood-opacity="0.09"/></filter>
    </defs>
    ${paths}
  </svg>`;
}

function renderWorkflowNode(n) {
  return `
  <div class="wf-node kind-${n.kind} tone-${n.tone}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px" title="${esc(n.name)}">
    <div class="wf-node-main">
      <span class="wf-node-icon">${icon(n.icon, n.kind === "branch" ? 17 : 19)}</span>
      <div class="wf-node-copy">
        <div class="wf-node-name">${esc(n.name)}</div>
        <div class="wf-node-sub">${esc(n.subtitle)}</div>
      </div>
    </div>
    <span class="wf-node-order">${String(n.order).padStart(2, "0")}</span>
  </div>`;
}

function formatParamValue(v) {
  if (Array.isArray(v)) return v.map(esc).join(" · ");
  if (typeof v === "boolean") return v ? "开启" : "关闭";
  return esc(String(v));
}

function renderNodeDetail(n) {
  return `
  <article class="node-detail tone-${n.tone}">
    <div class="node-detail-head">
      <span class="wf-node-icon small">${icon(n.icon, 17)}</span>
      <div><div class="node-detail-title"><span class="node-order-pill">${String(n.order).padStart(2, "0")}</span>${esc(n.name)}</div><div class="node-detail-sub">${esc(n.subtitle)}</div></div>
    </div>
    <dl class="param-list">
      ${Object.entries(n.params).map(([k, v]) => `<div class="param-row"><dt>${esc(k)}</dt><dd>${formatParamValue(v)}</dd></div>`).join("")}
    </dl>
  </article>`;
}

/* ─────────────── Knowledge page ─────────────── */
export function renderKnowledgePage(state) {
  const kb = state.config.kb;
  const rag = state.config.rag;
  const catMap = Object.fromEntries(kb.categories.map(c => [c.id, c]));
  return `
  <div class="page knowledge-page">
    <section class="kb-hero panel">
      <div class="kb-hero-main">
        <div class="kb-emblem">${icon("book", 28)}</div>
        <div>
          <div class="kicker"><span class="kicker-dot"></span> PRIVATE KNOWLEDGE · 已挂载</div>
          <h2>${esc(kb.base.title)} <span class="version-chip">v1.0</span></h2>
          <p>${esc(kb.base.edition)} · ${esc(kb.base.organization)}。每条回答只从挂载的私有片段取证，并回链到文档编号与具体小节。</p>
        </div>
      </div>
      <div class="kb-hero-stats">
        <div><strong>${kb.stats.docs}</strong><span>专项文献</span></div>
        <div><strong>${kb.stats.chunks}</strong><span>可检索小节</span></div>
        <div><strong>${kb.stats.chars.toLocaleString("zh-CN")}</strong><span>整理字数</span></div>
        <div><strong>${Object.keys(kb.sources).length}</strong><span>循证来源</span></div>
      </div>
      <div class="kb-module-strip">
        ${kb.categories.filter(c => c.id !== "all").map((c, i) => {
          const source = Object.values(catMap)[i + 1];
          return `<div class="kb-module-pill"><span class="module-dot c${i}"></span><strong>${esc(c.name)}</strong><span>${c.count} 篇</span></div>`;
        }).join("")}
        <span class="kb-mounted-tag">${icon("checkCircle", 15)} 已挂载至智能体</span>
      </div>
    </section>

    <div class="kb-layout">
      <div class="kb-main">
        <section class="kb-search-card panel">
          <div class="kb-search-head">
            <div><span class="overline">RETRIEVAL PLAYGROUND</span><h3>在知识库里找答案</h3></div>
            <span class="small-note">${icon("search", 14)} 直接调用与智能体相同的检索器</span>
          </div>
          <div class="kb-search-bar">
            <span class="search-leading">${icon("search", 20)}</span>
            <input id="kb-search" type="search" maxlength="120" autocomplete="off" placeholder="输入口语化问题，例如：猫蹲猫砂尿不出来、猫咪误食百合、幼猫第一针…" value="${esc(state.kb.query || "")}" aria-label="检索私有知识库">
            <button class="btn btn-primary kb-search-btn" id="kb-search-btn">检索</button>
          </div>
          <div class="kb-hints">
            <span>试试</span>
            ${["猫尿闭", "误食巧克力", "幼犬疫苗", "猫癣", "泪痕", "驱虫多久一次"].map(q => `<button class="hint-chip ${state.kb.query === q ? "active" : ""}" data-kb-suggest="${esc(q)}">${esc(q)}</button>`).join("")}
          </div>
          <div id="kb-results" class="kb-results">
            ${renderKBResults(state)}
          </div>
        </section>
      </div>
      <aside class="kb-side">
        <section class="panel side-panel">
          <div class="side-panel-head">${icon("database", 18)}<h3>挂载与索引</h3><span class="live-chip"><i></i> 生效中</span></div>
          <div class="spec-list">
            <div><span>知识库版本</span><strong>${esc(kb.base.title)} v1.0</strong></div>
            <div><span>存储文件</span><strong>data/kb.json</strong></div>
            <div><span>分块策略</span><strong>${esc(rag.chunkUnit)} · 最大 ${rag.maxChunkChars} 字</strong></div>
            <div><span>分词方式</span><strong>中文 1/2/3-gram + 英文数字</strong></div>
            <div><span>检索评分</span><strong>${esc(rag.scoring)}</strong></div>
            <div><span>召回 / 重排</span><strong>候选 ${rag.candidateK} · Top ${rag.topK}</strong></div>
            <div><span>证据阈值</span><strong>minTopScore ${rag.minTopScore}</strong></div>
            <div><span>查询改写</span><strong>${rag.synonymGroups} 组口语同义词</strong></div>
          </div>
        </section>
        <section class="panel side-panel source-panel">
          <div class="side-panel-head">${icon("shieldHeart", 18)}<h3>循证来源</h3></div>
          <p class="side-copy">内容按指南与权威科普整理，仅用于健康教育与分诊，不替代兽医面诊。</p>
          <div class="source-pills">
            <span>WSAVA</span><span>AAHA</span><span>CAPC</span><span>ESCCAP</span><span>Cornell</span><span>FDA</span><span>ASPCA</span><span>AVMA</span><span>Merck VM</span>
          </div>
        </section>
        <section class="panel side-panel tip-panel">
          <div class="tip-icon">${icon("sparkles", 19)}</div>
          <div><strong>知识库不是“上传即结束”</strong><p>本次将原始资料重组为 34 篇、115 个可检索小节，保留文档编号、关键词与参考来源；回答中的引用可点击查看原文片段。</p></div>
        </section>
      </aside>
    </div>
  </div>`;
}

export function renderKBResults(state) {
  const kb = state.config.kb;
  const q = (state.kb.query || "").trim();
  if (state.kb.loading) {
    return `<div class="kb-empty"><span class="mini-spinner"></span><p>正在私有知识库中检索「${esc(q)}」…</p></div>`;
  }
  if (state.kb.error) return `<div class="kb-empty error"><p>${esc(state.kb.error)}</p></div>`;
  if (q && state.kb.hits) {
    const hits = state.kb.hits;
    const terms = queryTerms(q);
    const exp = state.kb.expansions || [];
    return `
      <div class="kb-result-head">
        <span>检索到 <strong>${hits.length}</strong> 个相关小节 <i></i> 查询「${esc(q)}」</span>
        <span class="retrieval-meta">BM25 · Top ${hits.length}</span>
      </div>
      ${exp.length ? `<div class="expansion-line">${icon("sparkles", 13)} 口语扩展：${exp.slice(0, 4).map(e => `<span>${esc(e)}</span>`).join("")}</div>` : ""}
      ${hits.length ? `<div class="hit-list">${hits.map(hit => renderHit(hit, terms)).join("")}</div>` : `<div class="kb-empty"><div class="empty-icon">${icon("search", 24)}</div><h4>没有找到直接相关的知识片段</h4><p>可以换一种说法，或核对关键词。智能体在证据不足时会选择澄清与就医建议，不会硬编答案。</p></div>`}
    `;
  }
  const docs = kb.docs.filter(d => state.kb.category === "all" || d.category === state.kb.category);
  return `
    <div class="kb-result-head">
      <span>知识文献总览 <strong>${docs.length}</strong> 篇</span>
      <span class="retrieval-meta">按模块浏览</span>
    </div>
    <div class="kb-filter-row">
      ${kb.categories.map(c => `<button class="filter-pill ${state.kb.category === c.id ? "active" : ""}" data-kb-filter="${c.id}">${esc(c.name)} <span>${c.count}</span></button>`).join("")}
    </div>
    <div class="doc-grid">
      ${docs.map(d => `
        <button class="doc-card cat-${d.category}" data-doc-id="${d.id}" title="点击查看《${esc(d.title)}》全文">
          <div class="doc-card-top"><span class="doc-id">${d.id}</span><span class="doc-cat">${esc(d.categoryName)}</span>${icon("arrowUpRight", 15)}</div>
          <h4>${esc(d.title)}</h4>
          <p>${esc(d.summary)}</p>
          <div class="doc-card-foot"><span>${d.sections} 个小节</span><span class="doc-tags">${d.tags.slice(0, 3).map(t => "#" + esc(t)).join(" ")}</span></div>
        </button>`).join("")}
    </div>`;
}

function queryTerms(q) {
  const s = q.replace(/\s+/g, "");
  const set = new Set();
  if (s.length) set.add(s);
  for (let i = 0; i + 2 <= s.length; i++) set.add(s.slice(i, i + 2));
  return [...set].filter(t => t.length >= 2).sort((a, b) => b.length - a.length);
}

function renderHit(hit, terms) {
  const id = hit.chunkId || hit.id || "";
  return `
  <article class="kb-hit">
    <div class="kb-hit-head">
      <div class="hit-id-wrap"><span class="doc-id cat-${hit.category}">${hit.docId}</span><span class="hit-cat">${esc(hit.categoryName)}</span><span class="hit-sep">/</span><span class="hit-heading">§ ${esc(hit.heading)}</span></div>
      <div class="relevance" title="BM25 归一化相关度"><span>${hit.relevance}%</span><i><b style="width:${hit.relevance}%"></b></i></div>
    </div>
    <h4>${esc(hit.docTitle)}</h4>
    <p>${highlightSnippet(hit.snippet, terms)}</p>
  </article>`;
}

function highlightSnippet(text, terms, max = 185) {
  const raw = String(text || "").replace(/\s+/g, " ").trim();
  let idx = -1;
  for (const t of terms) { const i = raw.indexOf(t); if (i >= 0 && (idx < 0 || i < idx)) idx = i; }
  let start = idx > 45 ? idx - 38 : 0;
  let piece = raw.slice(start, start + max);
  if (/^[•·]\s/.test(piece)) piece = piece.slice(2);
  const prefix = start > 0 ? "…" : "";
  const suffix = start + max < raw.length ? "…" : "";
  let safe = esc(piece);
  const usable = terms.filter(t => t.length >= 2 && piece.includes(t));
  if (usable.length) {
    const pattern = new RegExp("(" + usable.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "g");
    // Escape first; terms here are Chinese/alnum so safe to map over escaped text too.
    safe = safe.replace(pattern, "<mark>$1</mark>");
  }
  return prefix + safe + suffix;
}

/* ─────────────── Prompt page ─────────────── */
export function renderPromptPage(state) {
  const agent = state.config.agent, model = agent.model;
  const prompt = state.config.prompt;
  const sectionsCount = (prompt.match(/^# /gm) || []).length;
  return `
  <div class="page prompt-page">
    <section class="page-intro">
      <div class="intro-copy">
        <div class="kicker"><span class="kicker-dot"></span> PROMPT LAB · 已生效</div>
        <h2>宠物健康咨询师，把边界写进系统提示词</h2>
        <p>人设不只是“温柔的专业医生”。我们在提示词里固定了服务范围、红旗优先、拒答机制、私有库取信规则、五栏输出 JSON 和回答前自检。</p>
      </div>
      <div class="intro-actions"><button class="btn btn-outline" data-action="copy-prompt">${icon("copy", 16)} 复制系统提示词</button></div>
    </section>
    <div class="prompt-layout">
      <section class="prompt-doc-card panel">
        <div class="panel-head prompt-panel-head">
          <div><span class="overline">SYSTEM PROMPT</span><h3>系统提示词全文</h3></div>
          <div class="file-chip">${icon("file", 15)} config/system-prompt.txt <span>${prompt.length} 字符 · ${sectionsCount} 个章节</span></div>
        </div>
        <div class="prompt-document">
          ${renderPromptBlocks(prompt)}
        </div>
      </section>
      <aside class="prompt-side">
        <section class="panel config-card param-card">
          <h3>${icon("sliders", 18)} 生成参数</h3>
          ${paramBar("temperature", model.temperature, "低随机性 · 稳", model.temperature / 1)}
          ${paramBar("top_p", model.top_p, "核采样", model.top_p)}
          ${paramBar("max_tokens", model.max_tokens, "五栏结构余量", Math.min(1, model.max_tokens / 4000))}
          <div class="param-inline"><div><span>presence_penalty</span><strong>${model.presence_penalty}</strong></div><div><span>frequency_penalty</span><strong>${model.frequency_penalty}</strong></div></div>
          <div class="param-format"><span>response_format</span><code>${esc(model.response_format)}</code></div>
          <div class="param-format"><span>上下文记忆</span><code>最近 ${agent.generation.historyTurns} 轮</code></div>
        </section>
        <section class="panel config-card persona-card">
          <h3>${icon("heart", 18)} 角色人设</h3>
          <div class="persona-banner"><span class="persona-avatar">${icon("cat", 23)}</span><div><strong>喵护 · 宠物健康咨询师</strong><span>MiaoCare Health Consultant</span></div></div>
          <div class="persona-tags"><span>专业严谨</span><span>通俗易懂</span><span>有同理心</span><span>拒绝夸大</span><span>不承诺治愈</span></div>
          <div class="identity-note">${icon("shield", 16)} <span>明确声明：不替代执业兽医诊断、处方；但声明不能代替真正的安全分诊。</span></div>
        </section>
        <section class="panel config-card policies-card">
          <h3>${icon("ban", 18)} 拒绝与拦截策略</h3>
          ${agent.guardrails.refusalPolicies.map((p, i) => `<div class="policy-row"><span class="policy-code">0${i + 1}</span><div><strong>${esc(p.name)}</strong><span>${esc(p.action)}</span></div></div>`).join("")}
        </section>
        <section class="panel config-card output-card">
          <h3>${icon("layers", 18)} 固定输出结构</h3>
          <div class="output-fields">
            ${["症状分析", "原因排查", "居家处理", "禁忌事项", "就医提示"].map((t, i) => `<div><span>0${i + 1}</span>${t}</div>`).join("")}
          </div>
          <p>每栏 2–4 条短句，先结论后行动；紧急场景首句即“立即就医”；拒绝类请求不进入医学生成。</p>
        </section>
      </aside>
    </div>
  </div>`;
}

function paramBar(name, value, hint, ratio) {
  const pct = Math.max(3, Math.min(100, Math.round(ratio * 100)));
  return `<div class="param-item"><div class="param-top"><span class="param-name">${name}</span><strong>${value}</strong></div><div class="param-track"><i style="width:${pct}%"></i></div><span class="param-hint">${hint}</span></div>`;
}

function renderPromptBlocks(prompt) {
  const lines = prompt.split(/\r?\n/);
  const sections = [];
  let current = null;
  for (const line of lines) {
    if (line.startsWith("# ")) {
      current = { title: line.slice(2).trim(), lines: [] };
      sections.push(current);
    } else if (current) current.lines.push(line);
  }
  return sections.map((s, i) => `
    <section class="prompt-section" data-prompt-section="${i}">
      <h3><span class="prompt-section-no">${String(i + 1).padStart(2, "0")}</span>${esc(s.title)}</h3>
      ${s.lines.filter(l => l.trim()).map(l => {
        const trimmed = l.trim();
        if (trimmed.startsWith("- ")) return `<div class="prompt-bullet"><i></i><span>${esc(trimmed.slice(2))}</span></div>`;
        if (/^[{}"\]]/.test(trimmed) || /^\]/.test(trimmed)) return `<pre class="prompt-code">${esc(l)}</pre>`;
        return `<p class="prompt-line">${esc(l)}</p>`;
      }).join("")}
    </section>`).join("");
}

/* ─────────────── Settings page ─────────────── */
export function renderSettingsPage(state) {
  const mode = state.config.mode;
  const isLive = mode.mode === "live";
  const agent = state.config.agent;
  const caps = [
    ["私有知识库挂载", `${state.config.kb.stats.docs} 篇文献 / ${state.config.kb.stats.chunks} 个小节，BM25 检索与可点击引用`],
    ["工作流编排", "输入预处理 → 记忆 → 安全路由 → 检索 → 生成 → 复核 → 回写"],
    ["人设与 Prompt 工程", "独立系统提示词文件，角色、边界、红旗、拒答与 JSON 输出约束"],
    ["多轮记忆与追问", `最近 ${agent.generation.historyTurns} 轮上下文，自动抽取物种/年龄/免疫等主人自述`],
    ["红旗升级与抗幻觉", "急症规则地板、剂量守卫、低证据澄清、结构化模板回退"],
    ["在线模型适配", "OpenAI 兼容 Chat Completions；未配置密钥时演示模式仍可完整运行"]
  ];
  return `
  <div class="page settings-page">
    <section class="page-intro">
      <div class="intro-copy">
        <div class="kicker"><span class="kicker-dot"></span> DEPLOYMENT & RUNTIME · v${agent.version}</div>
        <h2>零依赖 Node 服务，离线和在线都能运行</h2>
        <p>后端只使用 Node.js 内置模块，静态前端无 CDN、无外部字体。没有 API 密钥时启用内置演示引擎；配置环境变量后自动切换到在线大模型，拒答与急症分流仍由规则引擎守护。</p>
      </div>
    </section>
    <div class="settings-layout">
      <div class="settings-main">
        <section class="panel runtime-card ${isLive ? "live" : "demo"}">
          <div class="runtime-illustration">${icon(isLive ? "sparkles" : "shieldHeart", 34)}</div>
          <div class="runtime-copy">
            <span class="overline">CURRENT ENGINE</span>
            <h3>${isLive ? "在线大模型已配置并启用" : "内置演示引擎运行中"} <span class="runtime-badge">${isLive ? "LIVE" : "DEMO"}</span></h3>
            <p>${esc(mode.note)}</p>
            <div class="runtime-chips"><span>${icon("bot", 14)} ${isLive ? esc(mode.model) : "MiaoCare-Demo-RAG"}</span><span>${icon("book", 14)} 私有知识库已挂载</span><span>${icon("lock", 14)} 无需 API 密钥</span></div>
          </div>
        </section>
        <section class="panel settings-card">
          <div class="panel-head"><div><span class="overline">QUICK START</span><h3>本地启动与在线模型配置</h3></div></div>
          <div class="steps-row">
            <div><span>01</span><strong>启动服务</strong><code>npm start</code></div>
            <div><span>02</span><strong>打开应用</strong><code>http://localhost:${new URL(location.href).port || "8787"}</code></div>
            <div><span>03</span><strong>可选：启用真实模型</strong><code>.env 中填 LLM_API_KEY</code></div>
          </div>
          <pre class="code-block"><code><span class="c-muted"># ① 零密钥启动：规则路由 + 私有检索 + 结构化模板</span>
npm start

<span class="c-muted"># ② 启用在线模型：把 .env.example 复制为 .env 并填写密钥</span>
<span class="c-key">LLM_API_KEY</span>=sk-你的密钥
<span class="c-key">LLM_BASE_URL</span>=https://api.deepseek.com
<span class="c-key">LLM_MODEL</span>=deepseek-chat
npm start  <span class="c-muted"># 服务自动读取 .env，切换到在线生成</span></code></pre>
          <div class="env-table">
            <div class="env-row head"><span>环境变量</span><span>默认值 / 说明</span></div>
            <div class="env-row"><code>LLM_API_KEY</code><span>留空 = 演示模式；填写后启用在线模型，仅保存在服务端环境变量</span></div>
            <div class="env-row"><code>LLM_BASE_URL</code><span>OpenAI 兼容接口基址，默认 https://api.deepseek.com</span></div>
            <div class="env-row"><code>LLM_MODEL</code><span>默认 deepseek-chat，可替换为兼容服务商的模型名</span></div>
            <div class="env-row"><code>PORT / HOST</code><span>默认 8787 / 0.0.0.0，适配 Render、Railway、Docker 等平台</span></div>
          </div>
        </section>
        <section class="panel settings-card">
          <div class="panel-head"><div><span class="overline">CAPABILITIES</span><h3>已实现能力清单</h3></div><span class="file-chip">${icon("checkCircle", 15)} 自动化测试覆盖</span></div>
          <div class="capability-grid">
            ${caps.map(([t, d], i) => `<div class="capability-item"><span class="cap-no">${String(i + 1).padStart(2, "0")}</span><div><strong>${esc(t)}</strong><p>${esc(d)}</p></div><span class="cap-check">${icon("check", 15)}</span></div>`).join("")}
          </div>
        </section>
      </div>
      <aside class="settings-side">
        <section class="panel deploy-card">
          <div class="deploy-head"><span class="deploy-globe">${icon("globe", 21)}</span><div><span class="overline">PUBLIC ACCESS</span><h3>部署就绪，等待托管账号</h3></div></div>
          <p>本应用已监听 <code>0.0.0.0:${new URL(location.href).port || "8787"}</code>，包含 Dockerfile 与 Render 配置。公网体验地址需要在你的云主机或托管平台创建服务后获得——这一步需要账号授权，不能用本地地址冒充。</p>
          <ol class="deploy-steps">
            <li><span>1</span>上传项目或连接 Git 仓库</li>
            <li><span>2</span>设置 <code>LLM_API_KEY</code>（演示模式可不填）</li>
            <li><span>3</span>启动命令 <code>npm start</code></li>
            <li><span>4</span>将平台分配的 HTTPS 地址提交到学习通</li>
          </ol>
        </section>
        <section class="panel privacy-card">
          <h3>${icon("lock", 18)} 隐私与运行说明</h3>
          <ul class="privacy-list">
            <li>API 密钥只从服务端环境变量读取，不写入前端、日志或 API 响应。</li>
            <li>会话存在进程内存中，24 小时过期，重启后清空；未接入数据库。</li>
            <li>输入限长 ${agent.generation.maxInputChars} 字、请求体限 32KB，输出做结构与剂量守卫。</li>
            <li>健康科普不能替代执业兽医面诊；危急情况请立即就医。</li>
          </ul>
        </section>
      </aside>
    </div>
  </div>`;
}
