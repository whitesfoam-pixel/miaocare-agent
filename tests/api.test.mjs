import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 8798;
const BASE = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  child = spawn(process.execPath, ["src/server.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1", LLM_API_KEY: "" }, stdio: "ignore", windowsHide: true });
  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(BASE + "/api/health");
      if (r.ok) { ready = true; break; }
    } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  assert.ok(ready, "测试服务器未能启动");
});

after(async () => {
  if (child && !child.killed) {
    child.kill();
    await new Promise(r => setTimeout(r, 200));
  }
});

test("HTTP：首页、静态样式、脚本与安全响应头可用", async () => {
  const res = await fetch(BASE + "/");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type"), /text\/html/);
  assert.match(await res.text(), /喵护 MiaoCare/);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.match(res.headers.get("content-security-policy"), /default-src 'self'/);
  const css = await fetch(BASE + "/styles.css");
  assert.equal(css.status, 200);
  assert.match(css.headers.get("content-type"), /text\/css/);
  const js = await fetch(BASE + "/app.js");
  assert.equal(js.status, 200);
  assert.match(js.headers.get("content-type"), /javascript/);
});

test("HTTP API：health/config 返回真实运行模式、知识库统计、提示词与工作流配置", async () => {
  const health = await (await fetch(BASE + "/api/health")).json();
  assert.equal(health.ok, true);
  assert.equal(health.name, "喵护 MiaoCare");
  assert.equal(health.mode.mode, "demo");
  assert.equal(health.kb.docs, 34);
  const cfg = await (await fetch(BASE + "/api/config")).json();
  assert.equal(cfg.workflow.nodes.length, 10);
  assert.equal(cfg.workflow.edges.length, 9);
  assert.equal(cfg.workflow.status, "active");
  assert.equal(cfg.kb.stats.chunks, 115);
  assert.equal(cfg.kb.sources.WSAVA2024.publisher.includes("WSAVA"), true);
  assert.match(cfg.prompt, /只输出一个合法 JSON 对象/);
  assert.equal(cfg.rag.mountStatus, "mounted");
  assert.equal(cfg.model?.apiKey, undefined, "配置响应不应包含密钥字段");
});

test("HTTP API：知识库搜索与文档详情真实返回私有内容", async () => {
  const data = await (await fetch(BASE + "/api/kb/search?q=" + encodeURIComponent("猫尿闭") + "&topK=5")).json();
  assert.equal(data.hits[0].docId, "T04");
  assert.ok(data.hits[0].relevance >= 90);
  assert.match(data.hits[0].snippet, /尿闭|尿道/);
  const doc = await (await fetch(BASE + "/api/kb/doc?id=T04")).json();
  assert.equal(doc.title, "猫下泌尿道疾病与尿闭急症");
  assert.ok(doc.sections.length >= 3);
  assert.ok(doc.sourceDetails.some(s => s.id === "CornellFLUTD"));
  const missing = await fetch(BASE + "/api/kb/doc?id=Z99");
  assert.equal(missing.status, 404);
});

test("HTTP API：两轮对话在浏览器同款 REST 接口下保持会话并升级分诊", async () => {
  const post = (body) => fetch(BASE + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const r1 = await (await post({ message: "我家三个月英短今天吐了一次，精神还可以，需要去医院吗？" })).json();
  assert.equal(r1.reply.urgency, "urgent");
  assert.ok(r1.sessionId);
  assert.equal(r1.trace.length, 8);
  assert.match(r1.trace.find(t => t.id === "retrieve").detail, /命中 \d+ 个私有知识小节/);
  const r2 = await (await post({ sessionId: r1.sessionId, message: "它还没打疫苗，刚才又吐了两次，现在趴着不动" })).json();
  assert.equal(r2.sessionId, r1.sessionId);
  assert.equal(r2.reply.urgency, "emergency");
  assert.match(r2.reply.notice, /升级为“立即急诊”/);
  assert.equal(r2.memory.find(f => f.key === "vaccination").value, "未接种（自述）");
  assert.ok(r2.reply.sections.flatMap(s => s.items).some(x => /不要自行使用人用止吐药|不要强行喂食/.test(x)));
});

test("HTTP API：非法输入被安全拒绝，不泄露堆栈", async () => {
  const empty = await fetch(BASE + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "   " }) });
  assert.equal(empty.status, 400);
  const emptyJson = await empty.json();
  assert.match(emptyJson.error, /请输入/);
  const tooLong = await fetch(BASE + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "猫".repeat(1001) }) });
  assert.equal(tooLong.status, 400);
  assert.match((await tooLong.json()).error, /1000/);
  const malformed = await fetch(BASE + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad json" });
  assert.equal(malformed.status, 400);
  const malformedJson = await malformed.json();
  assert.ok(malformedJson.error);
  assert.equal(malformedJson.stack, undefined);
  const unknownApi = await fetch(BASE + "/api/not-exist");
  assert.equal(unknownApi.status, 404);
});

test("HTTP API：新建对话重置会话", async () => {
  const first = await (await fetch(BASE + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "幼犬疫苗怎么打？" }) })).json();
  const reset = await (await fetch(BASE + "/api/session/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: first.sessionId }) })).json();
  assert.deepEqual(reset.memory, []);
  assert.notEqual(reset.sessionId, first.sessionId);
});
