import test from "node:test";
import assert from "node:assert/strict";
import { search, getDesignatedEvidence, getKnowledgeBase, getRetrievalConfig, listDocsForUI, tokenize, expandQuery } from "../src/retriever.mjs";

test("私有知识库已挂载：34 篇文献、115 个可检索小节、三大模块", () => {
  const kb = getKnowledgeBase();
  assert.equal(kb.stats.docs, 34);
  assert.equal(kb.stats.chunks, 115);
  assert.ok(kb.stats.chars >= 19000);
  assert.deepEqual(kb.categories.map(c => c.id), ["all", "feed", "prevent", "triage"]);
  assert.equal(kb.categories.find(c => c.id === "feed").count, 8);
  assert.equal(kb.categories.find(c => c.id === "prevent").count, 8);
  assert.equal(kb.categories.find(c => c.id === "triage").count, 18);
  assert.ok(Object.keys(kb.sources).length >= 15);
  assert.equal(listDocsForUI().length, 34);
  assert.equal(getRetrievalConfig().mountStatus, "mounted");
});

test("文档 ID、关键词和参考来源完整，无悬空引用", () => {
  const kb = getKnowledgeBase();
  const sourceKeys = new Set(Object.keys(kb.sources));
  const ids = new Set();
  for (const d of kb.docs) {
    assert.match(d.id, /^[FPT]\d{2}$/);
    assert.ok(!ids.has(d.id), `重复文档编号 ${d.id}`);
    ids.add(d.id);
    assert.ok(d.title.length >= 4);
    assert.ok(d.summary.length >= 8);
    assert.ok(d.tags.length >= 3);
    assert.ok(d.sections.length >= 3);
    for (const r of d.refs) assert.ok(sourceKeys.has(r), `${d.id} 引用了未定义来源 ${r}`);
    for (const sec of d.sections) {
      assert.ok(sec.heading.length >= 2);
      assert.ok((sec.text?.length || 0) + (sec.bullets?.length || 0) >= 1);
    }
  }
});

test("口语查询『猫尿闭』召回 T04，且尿闭小节排名第一", () => {
  const r = search("猫尿闭", { topK: 6 });
  assert.equal(r.hits[0].docId, "T04");
  assert.match(r.hits[0].heading, /尿闭/);
  assert.ok(r.hits[0].score > 20);
  assert.ok(r.hits[0].relevance >= 90);
  assert.ok(r.expansions.length > 0, "应触发口语同义扩展");
});

test("误食巧克力查询命中 T13 巧克力与木糖醇小节", () => {
  const r = search("狗狗误食巧克力", { topK: 5 });
  assert.equal(r.hits[0].docId, "T13");
  assert.match(r.hits[0].heading, /巧克力/);
});

test("幼犬疫苗查询命中 P01，耳螨查询命中 T08", () => {
  assert.equal(search("幼犬疫苗怎么打", { topK: 5 }).hits[0].docId, "P01");
  assert.equal(search("耳螨", { topK: 5 }).hits[0].docId, "T08");
});

test("指定证据范围只返回问题域文献，并保持私有库来源", () => {
  const ev = getDesignatedEvidence(["T01", "T03"], "三个月小猫吐了一次精神还可以", 4);
  assert.ok(ev.length >= 2);
  assert.deepEqual(new Set(ev.map(e => e.docId)), new Set(["T01", "T03"]));
  for (const e of ev) {
    assert.ok(e.chunkId.startsWith(e.docId + "-S"));
    assert.ok(e.snippet.length > 20);
    assert.ok(e.relevance >= 1 && e.relevance <= 99);
  }
});

test("空查询/符号查询不产生幻觉命中", () => {
  assert.equal(search("", { topK: 4 }).hits.length, 0);
  assert.equal(search("??? !!!", { topK: 4 }).hits.length, 0);
});

test("结果按分数降序且默认 topK 不超过配置", () => {
  const r = search("幼猫喂养 呕吐 腹泻 疫苗 驱虫", { topK: 10 });
  assert.ok(r.hits.length <= 10);
  for (let i = 1; i < r.hits.length; i++) assert.ok(r.hits[i - 1].score >= r.hits[i].score);
});

test("分词包含中文 1/2/3-gram 与英文词元；查询改写可扩展口语", () => {
  const tokens = tokenize("猫用益生菌Probiotic 2026");
  assert.ok(tokens.includes("猫"));
  assert.ok(tokens.includes("益生"));
  assert.ok(tokens.includes("益生菌"));
  assert.ok(tokens.includes("w:probiotic"));
  assert.ok(tokens.includes("w:2026"));
  const ex = expandQuery("主子拉稀了");
  assert.ok(ex.expansions.some(x => x.includes("腹泻")));
});
