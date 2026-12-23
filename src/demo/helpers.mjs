import { URGENCY_META } from "../router.mjs";
import { getDesignatedEvidence } from "../retriever.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const agentConfig = JSON.parse(fs.readFileSync(path.join(root, "config", "agent.config.json"), "utf8"));

export const SECTION_META = [
  { key: "analysis", title: "症状分析", icon: "pulse" },
  { key: "causes", title: "原因排查", icon: "search" },
  { key: "home", title: "居家处理", icon: "home" },
  { key: "avoid", title: "禁忌事项", icon: "ban" },
  { key: "vet", title: "就医提示", icon: "hospital" }
];

export function label(ctx) {
  if (ctx.species === "cat") return "猫咪";
  if (ctx.species === "dog") return "狗狗";
  if (ctx.species === "both") return "毛孩子";
  return "毛孩子";
}

export function ageText(ctx) {
  if (!ctx.ageRaw) return label(ctx);
  if (/(幼犬|幼猫|奶狗|奶猫|小奶狗|小奶猫|小狗狗|小猫咪|成犬|成猫|成年|老年犬|老年猫|老狗|老猫|老年宠物)/.test(ctx.ageRaw)) return `这只${ctx.ageRaw}`;
  return `${ctx.ageRaw}的${label(ctx)}`;
}

export function buildAnswer(data) {
  const sections = SECTION_META.map(sec => {
    let items = (Array.isArray(data[sec.key]) ? data[sec.key] : [data[sec.key]]).filter(Boolean).flatMap(x => Array.isArray(x) ? x : [x]);
    items = items.slice(0, 4);
    // 演示引擎保证每个栏目至少 2 条可执行信息；若某栏只有一条，优先按句号拆分，否则补一条审慎提示。
    if (items.length === 1) {
      const parts = String(items[0]).split(/(?<=[。！？])/).map(s => s.trim()).filter(s => s.length >= 6);
      if (parts.length >= 2) items = parts;
    }
    if (items.length === 1) {
      const defaults = {
        analysis: "以上为基于现有描述的初步分析，不能替代兽医面诊与检查。",
        causes: "线上描述无法排除所有病因，具体原因需由兽医结合体检和检查判断。",
        home: "护理期间持续记录精神、食欲、饮水、排尿排便和症状变化，复诊时提供给兽医。",
        avoid: "若症状加重或出现新的不适，不要继续自行处理，应及时联系兽医。",
        vet: "如有不确定或病情变化，请及时联系执业兽医，不要仅依赖线上回答。"
      };
      items.push(defaults[sec.key]);
    }
    return { key: sec.key, title: sec.title, icon: sec.icon, items: items.slice(0, 4) };
  });
  return {
    type: "answer",
    title: data.title,
    urgency: data.urgency,
    urgency_reason: data.urgencyReason || URGENCY_META[data.urgency].action,
    summary: data.summary,
    sections,
    followups: (data.followups || []).slice(0, 3),
    docs: data.docs || [],
    context_used: Boolean(data.contextUsed),
    notice: data.notice || null,
    engine: "demo"
  };
}

export function buildRefusal(data) {
  return {
    type: "refusal",
    title: data.title,
    urgency: "guarded",
    urgency_reason: data.urgencyReason || "该请求超出安全答复边界，已拒绝提供相关做法。",
    summary: data.summary,
    sections: [],
    refusal_points: data.points || [],
    alternatives: data.alternatives || [],
    followups: data.followups || [],
    docs: data.docs || [],
    context_used: false,
    notice: null,
    engine: "demo"
  };
}

export function finalize(raw, query) {
  const citations = raw.docs && raw.docs.length
    ? getDesignatedEvidence(raw.docs, query, 4).map(h => ({
        docId: h.docId, docTitle: h.docTitle, heading: h.heading, chunkId: h.chunkId, relevance: h.relevance, score: h.score,
        snippet: h.snippet
      }))
    : [];
  return {
    ...raw,
    citations,
    disclaimer: agentConfig.guardrails.medicalDisclaimer,
    urgency_meta: URGENCY_META[raw.urgency] || URGENCY_META.guarded
  };
}

export function ageLine(ctx) {
  if (ctx.ageMonths !== null && ctx.ageMonths < 6) return `${ctx.ageRaw || ctx.ageMonths + "个月"}，属于高风险幼宠`;
  if (ctx.ageMonths !== null && ctx.ageMonths < 12) return `${ctx.ageRaw || ctx.ageMonths + "个月"}，仍处于生长阶段`;
  if (ctx.ageRaw) return ctx.ageRaw;
  return "年龄尚未提供";
}
