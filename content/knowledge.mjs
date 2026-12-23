import { feedDocs } from "./knowledge-feed.mjs";
import { preventDocs } from "./knowledge-prevent.mjs";
import { triageDocsA } from "./knowledge-triage-a.mjs";
import { triageDocsB } from "./knowledge-triage-b.mjs";
import { triageDocsC } from "./knowledge-triage-c.mjs";
import { sources, canonicalSourceId } from "./sources.mjs";

export const categoryMeta = {
  feed: { id: "feed", name: "宠物科学饲养", short: "科学饲养", color: "#2f8f7b", icon: "bowl", order: 1 },
  prevent: { id: "prevent", name: "疾病预防", short: "疾病预防", color: "#d28a2e", icon: "shield", order: 2 },
  triage: { id: "triage", name: "疾病辨别与治疗指导", short: "辨别与指导", color: "#dc6654", icon: "stethoscope", order: 3 }
};

export const base = {
  title: "犬猫家庭健康与饲养专项知识库",
  shortTitle: "犬猫家庭健康专项知识库",
  edition: "学生自主整理 · 第 1.0 版",
  organization: "按“科学饲养—疾病预防—辨别与就医”三大模块组织",
  language: "简体中文",
  license: "仅用于课程学习与健康科普，不替代兽医诊疗",
  compiledAt: "2026-12-22"
};

const rawDocs = [...feedDocs, ...preventDocs, ...triageDocsA, ...triageDocsB, ...triageDocsC];

export const docs = rawDocs.map((doc) => ({
  ...doc,
  categoryName: categoryMeta[doc.category].name,
  refs: [...new Set(doc.refs.map(canonicalSourceId))]
}));

export const knowledgeBase = { base, categoryMeta, docs, sources };

export default knowledgeBase;
