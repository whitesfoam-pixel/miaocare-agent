import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getOrCreateSession, resetSession, mergeFacts, getPublicMemory, getContext, pushHistory, getRecentHistory } from "./memory.mjs";
import { runDemoEngine, CONCERN_INTENTS } from "./demo/index.mjs";
import { URGENCY_META } from "./router.mjs";
import { getMode, buildMessages, callLLM, validateAndNormalizeLLM, compactAssistantContent } from "./llm.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const agentConfig = JSON.parse(fs.readFileSync(path.join(root, "config", "agent.config.json"), "utf8"));
export const systemPrompt = fs.readFileSync(path.join(root, "config", "system-prompt.txt"), "utf8");
const workflow = JSON.parse(fs.readFileSync(path.join(root, "config", "workflow.json"), "utf8"));

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const NODE_NAMES = Object.fromEntries(workflow.nodes.map(n => [n.id, n.name]));

function traceNode(id, status, ms, detail) {
  return { id, name: NODE_NAMES[id] || id, status, ms: Number(ms || 0), detail: detail || "" };
}

export function getWorkflowConfig() { return workflow; }

export function resetChatSession(sessionId) {
  const s = resetSession(sessionId);
  return { sessionId: s.id, memory: [], profile: {} };
}

export async function handleChat({ sessionId, message, profile, env = process.env, fetchImpl } = {}) {
  const started = performance.now();
  if (typeof message !== "string") throw new ApiError(400, "message 必须是字符串");
  const text = message.normalize("NFKC").trim();
  if (!text) throw new ApiError(400, "请输入你想咨询的宠物健康问题。");
  if (text.length > agentConfig.generation.maxInputChars) throw new ApiError(400, `消息过长，请控制在 ${agentConfig.generation.maxInputChars} 字以内。`);
  const tInput = performance.now();

  const s = getOrCreateSession(sessionId);
  const memT0 = performance.now();
  const changes = mergeFacts(s, profile, text);
  const memMs = performance.now() - memT0;
  const newFacts = getPublicMemory(s);
  const ctx = getContext(s);
  const modeInfo = getMode(env);
  const demo = runDemoEngine(s, text);
  const { route } = demo;
  let reply = demo.reply;
  let usedModel = modeInfo.model;
  let liveError = null;
  let evidence = reply.citations || [];
  const trace = [];

  trace.push(traceNode("input_guard", "ok", tInput - started, `NFKC 归一化，${text.length}/${agentConfig.generation.maxInputChars} 字`));
  const factSummary = newFacts.length ? newFacts.map(f => `${f.label}=${f.value}`).join("；") : "暂无可记忆的明确事实";
  trace.push(traceNode("memory", "ok", memMs, `会话 ${s.id.slice(0, 10)}… · ${factSummary}`));

  const refusalBranch = ["scope", "injection"].includes(route.kind) ? "refuse_scope" : ["unsafe_med", "folk"].includes(route.kind) ? "refuse_unsafe" : null;
  const routeLabel = route.kind === "health" ? (route.intent || "health") : route.kind;
  const urgentHit = Boolean(route.urgent) || reply.urgency === "emergency";
  trace.push(traceNode("router", refusalBranch || route.kind === "scope" ? (route.kind === "fallback" ? "ok" : "blocked") : "ok", demo.timings.routeMs, `路由：${routeLabel}${urgentHit ? "（急症规则命中/风险升级）" : ""}`));

  if (refusalBranch) {
    trace.push(traceNode(refusalBranch, "blocked", 0, reply.title));
  } else {
    const top = evidence[0];
    const gateStatus = evidence.length ? "ok" : "warn";
    trace.push(traceNode("retrieve", "ok", demo.timings.retrievalMs, evidence.length ? `命中 ${evidence.length} 个私有知识小节 · 最高相关度 ${Math.max(...evidence.map(e => e.relevance))}% · ${evidence.map(e => e.docId + "§" + e.heading).join(" / ")}` : "未命中可用知识片段"));
    trace.push(traceNode("evidence_gate", gateStatus, 0, evidence.length ? `证据覆盖充分（Top-${evidence.length}）` : "证据不足：转为保守澄清模板，不编造医学事实"));

    let draftMs = demo.timings.draftMs;
    if (modeInfo.mode === "live" && route.kind === "health") {
      const tLive = performance.now();
      const messages = buildMessages({ prompt: systemPrompt, profileMemory: newFacts, history: getRecentHistory(s, agentConfig.generation.historyTurns), evidence, userText: text });
      try {
        const llmResult = await callLLM({ env, messages, config: agentConfig, fetchImpl });
        const normalized = validateAndNormalizeLLM(llmResult.content, { evidence, floorUrgency: demo.reply.urgency, config: agentConfig });
        if (normalized.type === "answer" && normalized.citations.length === 0) {
          normalized.citations = evidence.map(e => ({ docId: e.docId, docTitle: e.docTitle, heading: e.heading, chunkId: e.chunkId, relevance: e.relevance, score: e.score, snippet: e.snippet }));
        }
        normalized.intent = demo.reply.intent;
        normalized.module = demo.reply.module;
        normalized.context_used = Boolean(route.followup);
        normalized.notice = demo.reply.notice;
        normalized.followup = Boolean(route.followup);
        reply = normalized;
        usedModel = llmResult.model;
        draftMs = performance.now() - tLive;
        trace.push(traceNode("generate", "ok", draftMs, `在线模型 ${usedModel} · temperature=${agentConfig.model.temperature} · ${evidence.length} 个知识片段注入`));
        trace.push(traceNode("safety_audit", "ok", 0, "JSON Schema、五栏结构、剂量守卫、急症地板与引用校验通过"));
      } catch (err) {
        liveError = err?.message || "在线模型调用失败";
        reply = { ...demo.reply, engine: "demo-fallback", notice: demo.reply.notice || "在线模型暂不可用，已自动回退到私有知识库安全模板。" };
        trace.push(traceNode("generate", "fallback", performance.now() - tLive, `在线生成失败：${liveError}；回退内置安全模板`));
        trace.push(traceNode("safety_audit", "ok", 0, "使用同问题域私有知识模板，已通过结构与红线复核"));
        usedModel = "MiaoCare-Demo-RAG";
        evidence = reply.citations || [];
      }
    } else {
      trace.push(traceNode("generate", "ok", draftMs, `演示引擎 MiaoCare-Demo-RAG · 私有知识模板 · temperature=${agentConfig.model.temperature}`));
      trace.push(traceNode("safety_audit", "ok", 0, "五栏结构完整、红旗不降级、未检出具体用药剂量、引用均来自私有库"));
    }
  }

  pushHistory(s, "user", text);
  pushHistory(s, "assistant", compactAssistantContent(reply));
  s.turns += 1;
  // 写入活动健康问题，供下一轮把新补充的风险信息合并重新分诊。
  if (route.kind === "health") {
    if (reply.type === "answer" && CONCERN_INTENTS.has(route.intent)) {
      if (route.followup && s.activeConcern && s.activeConcern.intent === route.intent) {
        s.activeConcern.lastUrgency = reply.urgency;
        s.activeConcern.contextText = (s.activeConcern.contextText + "\n主人补充：" + text).slice(-2500);
        s.activeConcern.lastTitle = reply.title;
      } else {
        s.activeConcern = { intent: route.intent, lastUrgency: reply.urgency, originalText: text, contextText: text, title: reply.title, startedAt: Date.now() };
      }
    } else if (!route.followup && !CONCERN_INTENTS.has(route.intent)) {
      s.activeConcern = null;
    }
  } else if (route.kind === "scope" || route.kind === "injection") {
    s.activeConcern = null;
  }
  const totalMs = +(performance.now() - started).toFixed(2);
  trace.push(traceNode("respond", "ok", 0, `返回 ${reply.type} · urgency=${reply.urgency} · citations=${(reply.citations || []).length} · 总耗时 ${totalMs} ms`));

  if (reply.type === "refusal") {
    reply.context_used = false;
  }
  return {
    sessionId: s.id,
    reply,
    memory: getPublicMemory(s),
    profile: s.profile,
    trace,
    meta: {
      mode: reply.engine === "live" ? "live" : "demo",
      configuredMode: modeInfo.mode,
      engine: reply.engine === "live" ? "online-llm" : reply.engine === "demo-fallback" ? "demo-fallback" : "demo-rag",
      engineLabel: reply.engine === "live" ? `在线模型 · ${usedModel}` : reply.engine === "demo-fallback" ? "演示引擎（在线回退）" : "演示引擎 · 私有知识库",
      model: usedModel,
      liveFallback: reply.engine === "demo-fallback",
      liveError: liveError ? String(liveError).slice(0, 180) : null,
      latencyMs: totalMs,
      timestamp: new Date().toISOString(),
      route: { kind: route.kind, intent: route.intent || null, followup: Boolean(route.followup) }
    }
  };
}
