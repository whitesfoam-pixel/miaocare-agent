import crypto from "node:crypto";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 500;
const sessions = new Map();

const CN_DIGITS = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

function parseChineseNumber(str) {
  if (!str) return NaN;
  if (/^\d+(\.\d+)?$/.test(str)) return Number(str);
  if (str === "半") return 0.5;
  if (/^[零一二两三四五六七八九十]+$/.test(str)) {
    if (str.includes("十")) {
      const [a, b] = str.split("十");
      const tens = a ? CN_DIGITS[a] : 1;
      const ones = b ? CN_DIGITS[b] : 0;
      if (tens === undefined || ones === undefined) return NaN;
      return tens * 10 + ones;
    }
    let value = 0;
    for (const ch of str) {
      if (CN_DIGITS[ch] === undefined) return NaN;
      value = value * 10 + CN_DIGITS[ch];
    }
    return value;
  }
  return NaN;
}

const CAT_SIGNALS = /(猫咪|小猫|幼猫|成猫|老猫|奶猫|喵星人|喵|猫|英短|美短|布偶猫|布偶|橘猫|狸花|暹罗|蓝猫|缅因|折耳|加菲|金吉拉|玳瑁|三花猫|斯芬克斯)/g;
const DOG_SIGNALS = /(狗狗|小狗|幼犬|成犬|老狗|奶狗|汪星人|汪|猫狗|犬猫|犬|狗|柴犬|柯基|金毛|泰迪|贵宾|边牧|边境牧羊|拉布拉多|哈士奇|萨摩耶|比熊|博美|德牧|德国牧羊|法斗|法国斗牛|巴哥|腊肠|阿拉斯加|吉娃娃|斗牛犬|雪纳瑞|杜宾|罗威纳|马尔济斯|约克夏|中华田园犬)/g;
const CAT_BREEDS = /(英短|美短|布偶|橘猫|狸花|暹罗|蓝猫|缅因|折耳|加菲|金吉拉|玳瑁|三花|斯芬克斯|无毛猫|矮脚猫)/;
const DOG_BREEDS = /(柴犬|柯基|金毛|泰迪|贵宾|边牧|边境牧羊|拉布拉多|哈士奇|萨摩耶|比熊|博美|德牧|德国牧羊|法斗|法国斗牛|巴哥|腊肠|阿拉斯加|吉娃娃|斗牛犬|雪纳瑞|杜宾|罗威纳|马尔济斯|约克夏|中华田园犬)/;

export function extractSpeciesFromText(text) {
  const t = String(text || "");
  // “猫狗/犬猫”只是泛指，不直接等同于同时养了两只。
  const genericBoth = /(猫狗|犬猫|猫咪和狗狗|猫和狗)/.test(t);
  const catHits = t.match(CAT_SIGNALS)?.filter(x => x !== "猫狗" && x !== "犬猫") || [];
  const dogHits = t.match(DOG_SIGNALS)?.filter(x => x !== "猫狗" && x !== "犬猫") || [];
  if (catHits.length && dogHits.length && !genericBoth) return "both";
  if (dogHits.length && !catHits.length) return "dog";
  if (catHits.length && !dogHits.length) return "cat";
  if (genericBoth) {
    // 明确分别提到猫和狗，如“猫吐了狗也吐了”
    const explicitCat = /(猫|喵|英短|美短|布偶|橘猫|蓝猫)/.test(t);
    const explicitDog = /(狗|犬|汪|柯基|柴犬)/.test(t);
    if (explicitCat && explicitDog) return "both";
    return "generic";
  }
  if (t.includes("毛孩子") || t.includes("毛孩") || t.includes("主子") || t.includes("主子") || t.includes("我家崽")) return existingOrNull();
  return null;
}

function existingOrNull() { return null; }

export function extractFactsFromText(input) {
  const text = String(input || "").normalize("NFKC");
  const facts = {};
  const species = extractSpeciesFromText(text);
  if (species && species !== "generic") facts.species = species;

  // —— 年龄：优先“岁”，其次“月/月龄”，再次“周龄”。仅在有宠物/年龄线索时提取，避免把“吐了三个月”当年龄。
  let ageMonths = null;
  let ageRaw = null;
  const ageCue = /(岁|月龄|个月|月大|月了|周龄|星期大|周大|半岁|幼犬|幼猫|奶狗|奶猫|小奶狗|小奶猫|小狗|小猫|宝宝|崽)/;
  const symptomBeforeAge = before => /(吐|呕吐|干呕|拉稀|拉肚子|腹泻|软便|便血|拉|咳|咳嗽|喘|病|发病|持续|痒|痛|疼|抽搐|发抖|吃药|用药|吃|服|绝育|手术|怀孕|怀)[了着过滴]?$/.test(before);
  const yearMatch = text.match(/(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*岁(半|多)?/);
  if (yearMatch) {
    const ys = yearMatch.index || 0;
    const yBefore = text.slice(Math.max(0, ys - 6), ys);
    const yAfter = text.slice(ys + yearMatch[0].length, ys + yearMatch[0].length + 3);
    const yExplicitAge = Boolean(yearMatch[2]) || /^(大|龄|的|了|多|宝宝|猫|狗|犬|咪)/.test(yAfter);
    if (symptomBeforeAge(yBefore) && !yExplicitAge) yearMatch[0] = "";
    let n = parseChineseNumber(yearMatch[1]);
    if (yearMatch[0] && Number.isFinite(n)) {
      if (yearMatch[2] === "半") n += 0.5;
      ageMonths = Math.round(n * 12);
      ageRaw = yearMatch[0];
    }
  }
  if (ageMonths === null) {
    const halfMatch = text.match(/半岁/);
    if (halfMatch) { ageMonths = 6; ageRaw = "半岁"; }
  }
  if (ageMonths === null) {
    for (const m of text.matchAll(/([0-9]+(?:\.[0-9]+)?|[一二两三四五六七八九十半]+)\s*(个)?\s*月(大|龄|多|大小)?/g)) {
      const start = m.index || 0;
      const before = text.slice(Math.max(0, start - 6), start);
      if (/[每上这下几]$/.test(before)) continue;
      const n = parseChineseNumber(m[1]);
      if (!Number.isFinite(n) || n <= 0 || n > 360) continue;
      const candidate = m[0];
      const after = text.slice(start + candidate.length, start + candidate.length + 8);
      const explicitAge = /^(大|龄|多)/.test(after) || /月龄/.test(candidate);
      const animalContext = CAT_BREEDS.test(before + after) || DOG_BREEDS.test(before + after) || /(幼犬|幼猫|小奶狗|小奶猫|奶狗|奶猫|小狗狗|小猫咪|小狗|小猫|猫咪|狗狗|宝宝|崽子|毛孩子)/.test(before + after);
      const symptomBefore = symptomBeforeAge(before);
      // “吐了三个月”是病程，“三个月英短/三个月大/它三个月了”才是年龄。
      const looksLikeAge = explicitAge || animalContext || (!symptomBefore && /^(了?[，。,.!！?？\s]|$)/.test(after));
      const likesDuration = symptomBefore && !explicitAge;
      if (m[2] === "个" && looksLikeAge && !likesDuration) {
        ageMonths = Math.round(n * 10) / 10;
        ageRaw = candidate + (m[3] === "多" ? "多" : "");
        break;
      }
    }
  }
  if (ageMonths === null) {
    const week = text.match(/(\d+|[一二两三四五六七八九十]+)\s*(周龄|周大|个?星期大|周大的)/);
    if (week) {
      const n = parseChineseNumber(week[1]);
      if (Number.isFinite(n)) {
        ageMonths = Math.round((n / 4.345) * 10) / 10;
        ageRaw = week[0].replace(/大的?$/, "").replace(/^个?星期/, "周");
      }
    }
  }
  if (ageMonths !== null) {
    // “两个月半”少见；把“两岁半”已由 yearMatch 处理。
    facts.ageMonths = ageMonths;
    facts.ageRaw = ageRaw;
  } else if (/(幼犬|幼猫|奶狗|奶猫|小奶狗|小奶猫|小狗狗|小猫咪|刚断奶|没断奶|奶糕)/.test(text)) {
    facts.ageClassHint = "young";
    const m = text.match(/(幼犬|幼猫|奶狗|奶猫|小奶狗|小奶猫|小狗狗|小猫咪)/);
    facts.ageRaw = m ? m[1] : "幼宠";
  } else if (/(老年犬|老年猫|老狗|老猫|老龄|高龄|年纪大了|十几岁)/.test(text)) {
    facts.ageClassHint = "senior";
    const m = text.match(/(老年犬|老年猫|老狗|老猫|老龄|高龄)/);
    facts.ageRaw = m ? m[0] : "老年宠物";
  } else if (/(成犬|成猫|成年了|已经成年)/.test(text)) {
    facts.ageClassHint = "adult";
    const m = text.match(/(成犬|成猫)/);
    facts.ageRaw = m ? m[0] : "成年宠物";
  }

  // —— 体重
  const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(kg|公斤|千克|斤)/i);
  if (weightMatch) {
    const n = Number(weightMatch[1]);
    if (Number.isFinite(n) && n > 0 && n < 150) {
      facts.weightKg = weightMatch[2] === "斤" ? Math.round(n * 0.5 * 100) / 100 : Math.round(n * 100) / 100;
      facts.weightRaw = weightMatch[0];
    }
  }

  // —— 免疫状态：先负向、后正向
  const neg = text.match(/(没打疫苗|没有打疫苗|还没打疫苗|疫苗还没打|疫苗没打|没打过疫苗|没接种|未接种|没有接种|未免疫|没免疫|没做过免疫|完全没打针)/);
  const partial = text.match(/(没打齐|没打完|疫苗没打全|只打了?一针|只打了一针|打了一针|刚打第一针|打第一针)/);
  const pos = text.match(/(疫苗打齐了?|打齐了疫苗|疫苗打完了|疫苗已经打完|打完疫苗了?|全程免疫|已全程接种|三针都打完了|都打完了)/);
  if (neg) facts.vaccination = "unvaccinated";
  else if (partial) facts.vaccination = "partial";
  else if (pos) facts.vaccination = "vaccinated";

  // —— 绝育状态
  if (/(没绝育|未绝育|没有绝育|还没绝育)/.test(text)) facts.neutered = false;
  else if (/(已经绝育|已绝育|绝育了|做过绝育|绝育过了)/.test(text)) facts.neutered = true;

  return facts;
}

function touch(session) {
  session.updatedAt = Date.now();
  return session;
}

export function getOrCreateSession(sessionId) {
  const now = Date.now();
  for (const [id, s] of sessions) if (now - s.updatedAt > SESSION_TTL_MS) sessions.delete(id);
  let id = typeof sessionId === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(sessionId) ? sessionId : null;
  if (!id) id = "s_" + crypto.randomBytes(12).toString("hex");
  if (!sessions.has(id)) {
    if (sessions.size >= MAX_SESSIONS) {
      const oldest = [...sessions.entries()].sort((a, b) => a[1].updatedAt - b[1].updatedAt)[0];
      if (oldest) sessions.delete(oldest[0]);
    }
    sessions.set(id, { id, profile: {}, history: [], activeConcern: null, createdAt: now, updatedAt: now, turns: 0 });
  }
  return touch(sessions.get(id));
}

export function resetSession(sessionId) {
  if (typeof sessionId === "string") sessions.delete(sessionId);
  return getOrCreateSession();
}

export function sanitizeProfileInput(profile) {
  if (!profile || typeof profile !== "object") return {};
  const out = {};
  if (typeof profile.name === "string" && profile.name.trim()) out.name = profile.name.trim().slice(0, 12);
  if (["cat", "dog", "both"].includes(profile.species)) out.species = profile.species;
  if (Number.isFinite(Number(profile.ageMonths)) && Number(profile.ageMonths) >= 0 && Number(profile.ageMonths) <= 360) {
    out.ageMonths = Number(profile.ageMonths);
    out.ageRaw = profile.ageRaw ? String(profile.ageRaw).slice(0, 16) : `${out.ageMonths}个月`;
  } else if (typeof profile.ageRaw === "string" && profile.ageRaw.trim()) {
    const f = extractFactsFromText(profile.ageRaw);
    if (f.ageMonths !== undefined) { out.ageMonths = f.ageMonths; out.ageRaw = f.ageRaw; }
    else if (f.ageClassHint) { out.ageClassHint = f.ageClassHint; out.ageRaw = f.ageRaw; }
  }
  if (profile.ageClassHint && ["young", "adult", "senior"].includes(profile.ageClassHint)) out.ageClassHint = profile.ageClassHint;
  if (Number.isFinite(Number(profile.weightKg)) && Number(profile.weightKg) > 0 && Number(profile.weightKg) < 150) out.weightKg = Number(profile.weightKg);
  if (["unvaccinated", "partial", "vaccinated"].includes(profile.vaccination)) out.vaccination = profile.vaccination;
  if (typeof profile.neutered === "boolean") out.neutered = profile.neutered;
  return out;
}

export function mergeFacts(session, profileInput, text) {
  const before = snapshotProfile(session.profile);
  const explicit = sanitizeProfileInput(profileInput);
  const extracted = extractFactsFromText(text);
  // 若主人在对话中明确切换到另一物种（例如先问猫、下一句说“我家狗”），
  // 不把旧宠物的年龄、体重、免疫等档案错误移植给新宠物。
  const priorSpecies = before.species || explicit.species;
  const switchedPet = ["cat", "dog"].includes(extracted.species) && priorSpecies && priorSpecies !== extracted.species;
  if (switchedPet) {
    for (const key of ["name", "ageMonths", "ageRaw", "ageClassHint", "weightKg", "vaccination", "neutered"]) {
      delete session.profile[key];
      delete explicit[key];
    }
  }
  // UI 档案是明确提交，可覆盖；文本抽取只更新本轮明确提到的字段。
  Object.assign(session.profile, explicit, extracted);
  // 更新了年龄后，清掉旧的年龄提示，防止冲突。
  if (extracted.ageMonths !== undefined) delete session.profile.ageClassHint;
  if (extracted.ageClassHint && (extracted.ageMonths === undefined)) delete session.profile.ageMonths;
  return { before, after: snapshotProfile(session.profile), extracted: { ...extracted } };
}

function snapshotProfile(p) { return JSON.parse(JSON.stringify(p || {})); }

export function getContext(session) {
  const p = session.profile || {};
  const species = p.species || null;
  let ageClass = "unknown";
  if (typeof p.ageMonths === "number") {
    if (species === "cat") ageClass = p.ageMonths < 12 ? "young" : p.ageMonths >= 120 ? "senior" : "adult";
    else if (species === "dog") ageClass = p.ageMonths < 12 ? "young" : p.ageMonths >= 84 ? "senior" : "adult";
    else ageClass = p.ageMonths < 12 ? "young" : p.ageMonths >= 100 ? "senior" : "adult";
    if (p.ageClassHint === "senior" && p.ageMonths >= 84) ageClass = "senior";
  } else if (p.ageClassHint) ageClass = p.ageClassHint;
  const labels = { cat: "猫咪", dog: "狗狗", both: "毛孩子", null: "毛孩子" };
  return {
    species,
    speciesLabel: labels[species] || "毛孩子",
    ageMonths: typeof p.ageMonths === "number" ? p.ageMonths : null,
    ageRaw: p.ageRaw || null,
    ageClass,
    weightKg: typeof p.weightKg === "number" ? p.weightKg : null,
    vaccination: p.vaccination || null,
    neutered: typeof p.neutered === "boolean" ? p.neutered : null,
    name: p.name || null,
    isYoung: ageClass === "young" || (typeof p.ageMonths === "number" && p.ageMonths < 6),
    isSenior: ageClass === "senior",
    isUnvaccinatedOrPartial: p.vaccination === "unvaccinated" || p.vaccination === "partial",
    isUnvaccinated: p.vaccination === "unvaccinated"
  };
}

export function getPublicMemory(session) {
  const ctx = getContext(session);
  const facts = [];
  if (ctx.name) facts.push({ key: "name", label: "称呼", value: ctx.name });
  if (ctx.species) facts.push({ key: "species", label: "物种", value: ctx.species === "cat" ? "猫" : ctx.species === "dog" ? "犬" : "猫狗" });
  if (ctx.ageRaw || ctx.ageMonths !== null) facts.push({ key: "age", label: "年龄", value: ctx.ageRaw || `${ctx.ageMonths}个月` });
  if (ctx.weightKg !== null) facts.push({ key: "weight", label: "体重", value: `${ctx.weightKg} kg` });
  if (ctx.vaccination) facts.push({ key: "vaccination", label: "免疫", value: ctx.vaccination === "unvaccinated" ? "未接种（自述）" : ctx.vaccination === "partial" ? "未全程（自述）" : "已接种（自述）" });
  if (ctx.neutered !== null) facts.push({ key: "neutered", label: "绝育", value: ctx.neutered ? "已绝育" : "未绝育" });
  return facts;
}

export function pushHistory(session, role, content) {
  session.history.push({ role, content: String(content || "").slice(0, 4000), at: Date.now() });
  if (session.history.length > 24) session.history = session.history.slice(-24);
}

export function getRecentHistory(session, historyTurns = 8) {
  return session.history.slice(-historyTurns * 2);
}

export function getSessionCount() { return sessions.size; }
