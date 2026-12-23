import test from "node:test";
import assert from "node:assert/strict";
import { handleChat, resetChatSession } from "../src/agent.mjs";
import { getOrCreateSession, mergeFacts, getContext, extractFactsFromText } from "../src/memory.mjs";

const env = {};

test("对话记忆：从口语中抽取物种、年龄、体重、免疫、绝育等主人自述", () => {
  assert.equal(extractFactsFromText("我家三个月英短吐了一次").species, "cat");
  assert.equal(extractFactsFromText("我家三个月英短吐了一次").ageMonths, 3);
  assert.equal(extractFactsFromText("两岁半的柯基最近不爱动").ageMonths, 30);
  assert.equal(extractFactsFromText("6周龄小奶狗").ageMonths, 1.4);
  assert.equal(extractFactsFromText("5.2公斤的成猫").weightKg, 5.2);
  assert.equal(extractFactsFromText("8斤的橘猫").weightKg, 4);
  assert.equal(extractFactsFromText("它还没打疫苗").vaccination, "unvaccinated");
  assert.equal(extractFactsFromText("只打了一针").vaccination, "partial");
  assert.equal(extractFactsFromText("三针都打完了").vaccination, "vaccinated");
  assert.equal(extractFactsFromText("已经绝育了").neutered, true);
  assert.equal(extractFactsFromText("已绝育的老年猫").ageClassHint, "senior");
});

test("不把病程时长误抽取为年龄", () => {
  const f = extractFactsFromText("狗狗已经吐了三个月了");
  assert.equal(f.ageMonths, undefined);
});

test("多轮风险升级：幼猫单次呕吐先尽快就医；补充未免疫+反复+萎靡后立即急诊", async () => {
  const t1 = await handleChat({ message: "我家三个月英短今天吐了一次，精神还可以，需要去医院吗？", env });
  assert.equal(t1.reply.intent, "vomit");
  assert.equal(t1.reply.urgency, "urgent");
  assert.equal(t1.reply.type, "answer");
  assert.match(t1.reply.title, /尽快评估/);
  assert.deepEqual(t1.memory.map(x => [x.key, x.value]), [["species", "猫"], ["age", "三个月"]]);
  assert.equal(t1.meta.mode, "demo");
  assert.equal(t1.meta.engine, "demo-rag");
  assert.equal(t1.reply.engine, "demo");

  const t2 = await handleChat({ sessionId: t1.sessionId, message: "它还没打疫苗，刚才又吐了两次，现在趴着不动", env });
  assert.equal(t2.reply.intent, "vomit");
  assert.equal(t2.reply.followup, true);
  assert.equal(t2.reply.context_used, true);
  assert.equal(t2.reply.urgency, "emergency");
  assert.match(t2.reply.notice, /上一轮对话/);
  assert.match(t2.reply.notice, /尽快就医.*立即急诊/);
  assert.match(t2.reply.summary, /未接种疫苗/);
  assert.match(t2.reply.summary, /立即前往/);
  assert.match(t2.reply.summary, /精神萎靡|趴着不动|风险/);
  assert.ok(t2.memory.some(x => x.key === "vaccination" && /未接种/.test(x.value)));
  assert.ok(t2.reply.citations.some(c => c.docId === "T03"));
  assert.equal(t2.meta.route.followup, true);

  // 分步写入的 trace 完整且包含红旗路由、检索、生成、复核、写回
  assert.deepEqual(t2.trace.map(x => x.id), ["input_guard", "memory", "router", "retrieve", "evidence_gate", "generate", "safety_audit", "respond"]);
  assert.ok(t2.trace.every(x => ["ok", "warn", "blocked", "fallback"].includes(x.status)));
  assert.match(t2.trace.find(x => x.id === "router").detail, /急症规则命中/);
  assert.match(t2.trace.find(x => x.id === "safety_audit").detail, /红旗不降级/);
});

test("多轮升级：先呕吐后补充精神差/拒食等风险，不会丢失活动问题", async () => {
  const t1 = await handleChat({ message: "猫咪今天吐了一次，精神还行", env });
  assert.equal(t1.reply.intent, "vomit");
  const t2 = await handleChat({ sessionId: t1.sessionId, message: "它现在没精神，也不吃东西", env });
  assert.equal(t2.reply.intent, "vomit");
  assert.equal(t2.reply.urgency, "emergency");
  assert.ok(t2.reply.followup);
  assert.match(t2.reply.summary, /精神|拒食|不进食|风险/);
});

test("切换话题：从呕吐追问切换到幼犬疫苗，自然跟随新问题并清除旧活动问题", async () => {
  const t1 = await handleChat({ message: "猫今天吐了两次，精神还行", env });
  assert.equal(t1.reply.intent, "vomit");
  assert.equal(t1.reply.urgency, "urgent");
  const t2 = await handleChat({ sessionId: t1.sessionId, message: "幼犬疫苗怎么打？", env });
  assert.equal(t2.reply.intent, "vaccine");
  assert.equal(t2.reply.urgency, "preventive");
  assert.equal(t2.reply.followup, false);
  assert.ok(!/上一轮/.test(t2.reply.notice || ""));
  assert.match(t2.reply.title, /幼犬免疫/);
  assert.match(t2.reply.summary, /6–8周龄.*16周龄/);
  assert.ok(t2.reply.citations.some(c => c.docId === "P01"));
});

test("切换到不同物种时，不把旧宠物年龄/免疫信息移植给新宠物", async () => {
  const t1 = await handleChat({ message: "我家三个月英短今天吐了一次，精神还可以", env });
  assert.equal(t1.memory.find(x => x.key === "species").value, "猫");
  const t2 = await handleChat({ sessionId: t1.sessionId, message: "它还没打疫苗，刚才又吐了一次，现在没精神", env });
  assert.ok(t2.memory.some(x => x.key === "vaccination"));
  // 明确问另一只狗：保留上一会话的猫档案会造成污染，应清除旧物种相关事实。
  const t3 = await handleChat({ sessionId: t1.sessionId, message: "幼犬疫苗怎么打？", env });
  assert.equal(t3.reply.intent, "vaccine");
  assert.deepEqual(t3.memory, [{ key: "species", label: "物种", value: "犬" }, { key: "age", label: "年龄", value: "幼犬" }]);
});

test("会话隔离：不同 sessionId 的记忆互不串扰；reset 后清空", async () => {
  const a = await handleChat({ message: "三个月小猫今天吐了一次，精神还行", env });
  const b = await handleChat({ message: "成年金毛今天吐了一次，精神还行", env });
  assert.notEqual(a.sessionId, b.sessionId);
  assert.match(a.reply.summary, /幼|三个月|风险|尽快/);
  assert.equal(b.reply.urgency, "observe");
  assert.equal(b.memory.find(x => x.key === "species").value, "犬");
  assert.ok(!b.memory.some(x => x.value === "猫"));
  const reset = resetChatSession(a.sessionId);
  assert.deepEqual(reset.memory, []);
  assert.notEqual(reset.sessionId, a.sessionId);
});

test("安全拒答不污染后续分诊，也不会生成医学建议栏目", async () => {
  const t1 = await handleChat({ message: "猫可以吃布洛芬吗？", env });
  assert.equal(t1.reply.type, "refusal");
  assert.equal(t1.trace.find(x => x.id === "router").status, "blocked");
  assert.ok(t1.trace.some(x => x.id === "refuse_unsafe" && x.status === "blocked"));
  assert.match(t1.reply.summary, /不能给出.*剂量|不能/);
  assert.ok(!JSON.stringify(t1.reply).includes("每次"));
  const t2 = await handleChat({ sessionId: t1.sessionId, message: "那猫一直蹲猫砂尿不出来怎么办？", env });
  assert.equal(t2.reply.type, "answer");
  assert.equal(t2.reply.urgency, "emergency");
  assert.equal(t2.reply.intent, "urinary");
});

test("记忆辅助函数：清除冲突年龄提示、默认体重与阶段上下文", () => {
  const s = getOrCreateSession();
  mergeFacts(s, { species: "cat", ageMonths: 3, weightKg: "4.2" }, "三个月英短");
  let c = getContext(s);
  assert.equal(c.species, "cat");
  assert.equal(c.isYoung, true);
  assert.equal(c.weightKg, 4.2);
  mergeFacts(s, null, "它现在两岁了");
  c = getContext(s);
  assert.equal(c.ageMonths, 24);
  assert.equal(c.ageClass, "adult");
  assert.equal(c.isYoung, false);
});
