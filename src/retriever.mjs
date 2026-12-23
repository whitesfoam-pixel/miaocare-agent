import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rawConfig = JSON.parse(fs.readFileSync(path.join(root, "config", "rag.config.json"), "utf8"));
const kb = JSON.parse(fs.readFileSync(path.join(root, "data", "kb.json"), "utf8"));

// 口语化表达 → 专业检索词（查询改写，用于提升模糊匹配召回）
const SYNONYM_GROUPS = [
  ["猫", "喵", "喵星人", "主子", "猫咪", "小猫", "成猫", "幼猫", "英短", "美短", "布偶", "橘猫", "狸花猫"],
  ["狗", "犬", "汪", "汪星人", "狗狗", "小狗", "成犬", "幼犬", "柴犬", "柯基", "金毛", "泰迪", "拉布拉多"],
  ["呕吐", "吐了", "吐", "反胃", "干呕", "吐黄水", "吐白沫", "呕"],
  ["腹泻", "拉稀", "拉肚子", "软便", "稀便", "水样便", "拉水"],
  ["食欲不振", "不吃", "没胃口", "拒食", "不吃饭", "没食欲", "食欲下降"],
  ["精神差", "没精神", "蔫了", "嗜睡", "趴着不动", "精神沉郁", "无精打采"],
  ["尿闭", "尿不出来", "尿不出", "排尿困难", "频繁蹲猫砂", "蹲猫砂", "无尿", "滴尿", "闭尿"],
  ["尿血", "血尿", "红色尿", "尿里带血"],
  ["疫苗", "打针", "预防针", "免疫", "猫三联", "犬四联", "犬八联", "妙三多", "卫佳"],
  ["驱虫", "打虫", "体内驱虫", "吃打虫药"],
  ["跳蚤", "虼蚤", "壁虱", "蜱", "草爬子"],
  ["猫癣", "狗癣", "钱癣", "皮肤癣菌", "真菌感染"],
  ["感冒", "打喷嚏", "流鼻涕", "鼻塞", "上呼吸道感染", "猫鼻支"],
  ["耳螨", "耳痒", "甩头", "挠耳朵", "耳屎", "耳垢"],
  ["泪痕", "眼屎", "流泪", "眼部分泌物"],
  ["中毒", "误食", "偷吃", "误服", "吞了", "吃了有毒"],
  ["绝育", "去势", "结扎", "阉割", "节育"],
  ["怀孕", "孕期", "妊娠", "有宝宝了", "要生了", "分娩", "生产", "难产"],
  ["洗澡", "洗香香", "冲凉", "洗护"],
  ["拉屎", "大便", "排便", "便便", "便秘", "拉不出"],
  ["拉血", "便血", "血便", "大便带血", "番茄酱样"],
  ["抽搐", "抽风", "癫痫", "羊癫疯", "抽筋"],
  ["呼吸困难", "喘不过气", "喘不上气", "张口呼吸", "张嘴呼吸", "喘得厉害"],
  ["中暑", "热到了", "热射病", "高温虚脱"],
  ["发烧", "发热", "烫", "体温高"],
  ["巧克力", "可可", "巧克力制品", "黑巧"],
  ["葡萄", "葡萄干", "提子", "青提"],
  ["人药", "人用药", "成人药", "人的药", "布洛芬", "芬必得", "对乙酰氨基酚", "扑热息痛", "泰诺", "阿司匹林", "感冒药"],
  ["偏方", "土方", "秘方", "大蒜驱虫", "精油驱虫", "酸碱体质"]
];

const SYNONYM_EXPANSIONS = new Map();
for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const word of group) {
    if (!SYNONYM_EXPANSIONS.has(word)) SYNONYM_EXPANSIONS.set(word, new Set());
    SYNONYM_EXPANSIONS.get(word).add(group.slice(0, 5).join(" "));
    SYNONYM_EXPANSIONS.get(word).add(canonical === word ? group.slice(0, 4).join(" ") : canonical);
  }
}

export function normalizeText(input = "") {
  return String(input).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

// 中文字符 1/2/3-gram + 英文/数字词元
export function tokenize(input) {
  const text = normalizeText(input);
  const tokens = [];
  // Keep runs of CJK characters; generate character n-grams.
  const cjkRuns = text.match(/[\u3400-\u9fff]+/g) || [];
  for (const run of cjkRuns) {
    for (let n = 1; n <= 3; n++) {
      for (let i = 0; i + n <= run.length; i++) tokens.push(run.slice(i, i + n));
    }
  }
  const words = text.match(/[a-z0-9]+/g) || [];
  for (const word of words) tokens.push("w:" + word);
  return tokens;
}

export function expandQuery(input) {
  const normalized = normalizeText(input);
  const expansions = new Set();
  for (const [phrase, mapped] of SYNONYM_EXPANSIONS) {
    if (normalized.includes(phrase)) for (const m of mapped) expansions.add(m);
  }
  return { normalized, expansions: [...expansions] };
}

const K1 = 1.5;
const B = 0.75;
const indexed = kb.chunks.map((chunk) => {
  const doc = kb.docs.find(d => d.id === chunk.docId);
  const titleText = `${doc.title} ${doc.title} ${doc.summary}`;
  const tagText = doc.tags.join(" ") + " " + doc.tags.join(" ");
  const bodyTokens = tokenize(chunk.text);
  const titleTokens = tokenize(titleText);
  const tagTokens = tokenize(tagText);
  const tf = new Map();
  const add = (tokens, weight = 1) => {
    for (const token of tokens) tf.set(token, (tf.get(token) || 0) + weight);
  };
  add(bodyTokens, 1);
  add(titleTokens, 1.4);
  add(tagTokens, 0.8);
  return { chunk, tf, length: bodyTokens.length + titleTokens.length * 1.4 + tagTokens.length * 0.8 };
});

const avgdl = indexed.reduce((s, d) => s + d.length, 0) / indexed.length;
const df = new Map();
for (const d of indexed) for (const term of d.tf.keys()) df.set(term, (df.get(term) || 0) + 1);
const N = indexed.length;

function idf(term) {
  const n = df.get(term) || 0;
  return Math.log(1 + (N - n + 0.5) / (n + 0.5));
}

function scoreIndexed(entry, queryTokens) {
  let score = 0;
  for (const [term, qtf] of queryTokens) {
    const tf = entry.tf.get(term) || 0;
    if (!tf) continue;
    const denom = tf + K1 * (1 - B + B * entry.length / avgdl);
    score += (idf(term) * (tf * (K1 + 1)) / denom) * Math.min(qtf, 2);
  }
  return score;
}

function queryCounts(query) {
  const { normalized, expansions } = expandQuery(query);
  const counts = new Map();
  const add = (tokens, weight = 1) => {
    for (const t of tokens) counts.set(t, Math.max(counts.get(t) || 0, weight));
  };
  add(tokenize(normalized), 1);
  for (const exp of expansions) add(tokenize(exp), 0.55);
  return { counts, expansions };
}

export function search(query, options = {}) {
  const topK = Math.min(Math.max(Number(options.topK) || rawConfig.topK, 1), 12);
  const allowed = options.allowedDocIds ? new Set(options.allowedDocIds) : null;
  const q = queryCounts(query);
  if (!q.counts.size) return { query: normalizeText(query), hits: [], expansions: q.expansions, stats: kb.stats };
  let scored = indexed
    .filter(e => !allowed || allowed.has(e.chunk.docId))
    .map(e => ({ ...e.chunk, score: scoreIndexed(e, q.counts) }))
    .filter(h => h.score > 0.05);
  scored.sort((a, b) => b.score - a.score || a.docId.localeCompare(b.docId));
  // Diversify: prefer best chunk per doc first, then remaining chunks.
  const best = new Map();
  const rest = [];
  for (const hit of scored) {
    if (!best.has(hit.docId)) best.set(hit.docId, hit);
    else rest.push(hit);
  }
  const ranked = [...best.values()].sort((a, b) => b.score - a.score);
  const tail = rest.sort((a, b) => b.score - a.score);
  const hits = [...ranked, ...tail].slice(0, topK).map(h => ({
    chunkId: h.id, docId: h.docId, docTitle: h.docTitle, category: h.category, categoryName: h.categoryName,
    heading: h.heading, snippet: h.text, score: Number(h.score.toFixed(3)),
    relevance: Math.max(1, Math.min(99, Math.round((1 - Math.exp(-h.score / 9)) * 100)))
  }));
  return { query: normalizeText(query), hits, expansions: q.expansions, stats: kb.stats };
}

export function getDesignatedEvidence(docIds, query, topK = 4) {
  const result = search(query, { allowedDocIds: docIds, topK: 20 });
  const byDoc = new Map();
  for (const docId of docIds) {
    const hit = result.hits.find(h => h.docId === docId);
    const pool = indexed.filter(e => e.chunk.docId === docId);
    const picked = hit || (pool.length ? { ...pool[0].chunk, score: 1, relevance: 78 } : null);
    if (picked) byDoc.set(docId, { ...picked, score: Number((picked.score || 1).toFixed(3)), relevance: picked.relevance || 78 });
  }
  return [...byDoc.values()].slice(0, topK).map(h => ({
    chunkId: h.id || h.chunkId, docId: h.docId, docTitle: h.docTitle, category: h.category, categoryName: h.categoryName,
    heading: h.heading, snippet: h.text || h.snippet, score: h.score, relevance: h.relevance
  }));
}

export function getKnowledgeBase() {
  return { base: kb.base, categories: kb.categories, stats: kb.stats, docs: kb.docs, sources: kb.sources };
}

export function getRetrievalConfig() {
  return { ...rawConfig, synonymGroups: SYNONYM_GROUPS.length, indexedChunks: kb.chunks.length, vocabSize: df.size };
}

export function getStats() {
  return kb.stats;
}

export function listDocsForUI() {
  return kb.docs.map(d => ({ id: d.id, title: d.title, category: d.category, categoryName: d.categoryName, summary: d.summary, tags: d.tags, sections: d.sections.length, refs: d.refs }));
}
