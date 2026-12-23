import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { knowledgeBase } from "../content/knowledge.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { base, docs, sources } = knowledgeBase;

const categories = [
  { id: "all", name: "全部文献", count: docs.length },
  { id: "feed", name: "宠物科学饲养", count: docs.filter(d => d.category === "feed").length },
  { id: "prevent", name: "疾病预防", count: docs.filter(d => d.category === "prevent").length },
  { id: "triage", name: "疾病辨别与治疗指导", count: docs.filter(d => d.category === "triage").length }
];

const chunks = [];
for (const doc of docs) {
  doc.sections.forEach((section, index) => {
    const body = [
      ...(section.text || []),
      ...(section.bullets || []).map(b => "• " + b)
    ].join("\n");
    chunks.push({
      id: `${doc.id}-S${String(index + 1).padStart(2, "0")}`,
      docId: doc.id,
      docTitle: doc.title,
      category: doc.category,
      categoryName: doc.categoryName,
      heading: section.heading,
      text: section.heading + "\n" + body,
      summary: doc.summary,
      tags: doc.tags
    });
  });
}

const stats = {
  docs: docs.length,
  chunks: chunks.length,
  chars: docs.reduce((sum, d) => {
    const s = [d.title, d.summary, ...d.sections.flatMap(sec => [sec.heading, ...(sec.text || []), ...(sec.bullets || [])])].join("");
    return sum + s.replace(/\s/g, "").length;
  }, 0),
  categories: categories.slice(1)
};

fs.mkdirSync(path.join(root, "data"), { recursive: true });
fs.writeFileSync(path.join(root, "data", "kb.json"), JSON.stringify({ base, categories, stats, docs, chunks, sources }, null, 2), "utf8");

// —— 可提交的纯文本版知识库 ——
const line = "═".repeat(62);
const thin = "─".repeat(62);
const out = [];
out.push(line, `　${base.title}`, `　${base.edition}`, line, "");
out.push(`【文档说明】`, `本知识库由本项目独立整理，围绕家庭犬猫的饲养、预防、症状辨别与就医分诊组织，供“喵护 MiaoCare”智能体作为私有检索知识库使用。`, `内容为健康科普与分诊参考，不替代执业兽医面诊、诊断和处方。药物、疫苗与驱虫产品均由兽医按个体情况选择。`, "");
out.push(`【内容规模】文献 ${stats.docs} 篇｜知识小节 ${stats.chunks} 个｜正文约 ${stats.chars.toLocaleString("zh-CN")} 字`);
out.push(`【模块结构】${categories.slice(1).map(c => `${c.name} ${c.count} 篇`).join("　｜　")}`, "");
out.push("目 录", thin);
for (const doc of docs) out.push(`${doc.id}　${doc.categoryName}　${doc.title}`);
out.push("", "参考文献", thin, ...Object.keys(sources).map((k, i) => `[${i + 1}] ${sources[k].title}`));

for (const cat of categories.slice(1)) {
  out.push("", "", line, `　${cat.name}（${cat.id.toUpperCase()}）`, line);
  for (const doc of docs.filter(d => d.category === cat.id)) {
    out.push("", thin, `【${doc.id}】${doc.title}`, `关键词：${doc.tags.join("、")}`, `摘要：${doc.summary}`, thin);
    for (const sec of doc.sections) {
      out.push("", `▍${sec.heading}`);
      for (const p of sec.text || []) out.push(p);
      for (const b of sec.bullets || []) out.push(`• ${b}`);
    }
    const refNumbers = doc.refs.map(r => `[${Object.keys(sources).indexOf(r) + 1}]`).join(" ");
    out.push("", `参考来源：${refNumbers}`);
  }
}

out.push("", "", line, "　参考来源（参考文献）", line, "");
Object.keys(sources).forEach((key, i) => {
  const s = sources[key];
  out.push(`[${i + 1}] ${s.publisher}. ${s.title}${s.year ? " [" + s.year + "]" : ""}.`, `    ${s.url}`, `    用途：${s.note}`, "");
});
out.push(thin, "整理完成日期：2026-12-22", "声明：本文件为课程项目自建知识库，仅用于健康科普与分诊参考；如宠物病情危急，请立即前往宠物急诊。", "");

const txtPath = path.join(root, "deliverables", "知识库", `${base.title}_v1.0.txt`);
fs.mkdirSync(path.dirname(txtPath), { recursive: true });
fs.writeFileSync(txtPath, out.join("\r\n"), "utf8");

console.log(JSON.stringify({ stats, txt: path.relative(root, txtPath), bytes: fs.statSync(txtPath).size }, null, 2));
