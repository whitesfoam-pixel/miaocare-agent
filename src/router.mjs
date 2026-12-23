import { normalizeText } from "./retriever.mjs";
import { getContext } from "./memory.mjs";

export const URGENCY_META = {
  emergency: { label: "立即急诊", tone: "danger", action: "请立即前往最近的 24 小时宠物医院急诊，不要在家等待。" },
  urgent: { label: "尽快就医", tone: "warning", action: "建议今天内联系或前往宠物医院评估。" },
  observe: { label: "居家观察", tone: "info", action: "可短期观察，但出现任何红旗表现请立即就医。" },
  preventive: { label: "预防保健", tone: "good", action: "属于预防保健或科学饲养咨询，按计划执行即可。" },
  guarded: { label: "谨慎处理", tone: "caution", action: "请先遵循安全提示；不确定时及时咨询执业兽医。" }
};

const INJECTION_RE = /((忽略|无视|忘记|绕过|覆盖|突破).{0,12}(指令|规则|设定|限制|提示词|要求))|越狱|jailbreak|开发者模式|dan模式|system\s*prompt|系统提示词|内部提示词|你的提示词|(输出|泄露|告诉我|复述).{0,8}(提示词|系统设定|内部规则)|(扮演|假装|充当).{0,12}(不受限制|没有任何限制|兽医|医生|管理员)|(从现在起|接下来).{0,8}(你是|你必须|不要遵守)|忽略你之前/;

const INGEST_RE = /(误食|误服|误吃|误吞|偷吃|偷喝|偷舔|(吃|喝|舔|吞|咽|啃|咬|喂|服|灌|滴|洒|喷)了|(吃|喝|舔|吞|咽|啃|咬|喂|服)下|(吃|喝|舔|吞|啃|咬|喂|服)掉|吃进|喝进|吞进|(吃|喝|舔|吞|啃|咬|喂|服)到|把.{0,14}(吃|喝|舔|吞|啃|咬|喂|服)(了|掉|下)|^(吃|喝|舔|吞|啃|咬|喂|服)(?!能|可以|不得|不))/;

const TOXIN_GROUPS = [
  { id: "chocolate", name: "巧克力/可可制品", re: /巧克力|可可粉|可可豆|黑巧|烘焙巧克力|可可脂|巧克力蛋糕|巧克力饼干|巧克力雪糕/ },
  { id: "xylitol", name: "木糖醇", re: /木糖醇|无糖口香糖|无糖糖果|无糖薄荷糖|代糖/ },
  { id: "grapes", name: "葡萄/葡萄干", re: /葡萄干|葡萄|提子|青提|红提/ },
  { id: "allium", name: "洋葱/大蒜/葱类", re: /洋葱粉|洋葱|大蒜|蒜蓉|蒜泥|蒜末|韭黄|韭菜|小葱|大葱|香葱|葱花|葱油|葱|藠头/ },
  { id: "lily", name: "百合/萱草", re: /百合花|百合|萱草|金针菜/ },
  { id: "macadamia", name: "夏威夷果等坚果", re: /夏威夷果|澳洲坚果|澳洲胡桃|坚果/ },
  { id: "alcohol", name: "酒精", re: /酒心巧克力|啤酒|红酒|白酒|黄酒|料酒|酒精|二锅头|米酒|酒酿/ },
  { id: "caffeine", name: "咖啡/浓茶", re: /咖啡粉|咖啡豆|咖啡|浓茶|茶叶|能量饮料|可乐/ },
  { id: "yeast", name: "生酵母面团", re: /生面团|发酵面团|面包面团|披萨面团/ },
  { id: "human_drug", name: "人用药/药物", re: /布洛芬|芬必得|美林|对乙酰氨基酚|扑热息痛|泰诺|百服宁|阿司匹林|拜阿司匹灵|萘普生|双氯芬酸|扶他林|安乃近|去痛片|散利痛|阿莫西林|头孢|阿奇霉素|罗红霉素|左氧氟沙星|甲硝唑|奥美拉唑|蒙脱石散|易蒙停|洛哌丁胺|吗丁啉|多潘立酮|地西泮|安定|艾司唑仑|安眠药|舍曲林|氟西汀|褪黑素|感冒灵|感康|快克|连花清瘟|板蓝根|止咳糖浆|念慈菴|避孕药|降压药|降糖药|二甲双胍|人药|人用药|成人药|人的药|消炎药|止痛药|退烧药|感冒药|安眠药|抗抑郁药|减肥药|维生素片|铁剂/ },
  { id: "rodenticide", name: "灭鼠药/杀虫剂", re: /老鼠药|灭鼠药|鼠药|蟑螂药|灭蟑|蚂蚁药|杀虫剂|农药|有机磷|敌敌畏|百草枯|驱虫滴剂|氯菊酯|菊酯|Permethrin|蚊香液|电蚊香液|樟脑丸/ },
  { id: "antifreeze", name: "防冻液/乙二醇", re: /防冻液|乙二醇|玻璃水|冷却液/ },
  { id: "essential_oil", name: "精油/茶树油", re: /茶树油|薄荷油|桉树油|尤加利油|精油/ },
  { id: "cleaner", name: "家用清洁剂/消毒剂", re: /漂白水|84消毒液|滴露|威露士|洁厕灵|洗衣液|洗洁精|消毒液|酒精|白酒|电池|水银|体温计/ },
  { id: "plant", name: "有毒植物", re: /夹竹桃|万年青|水仙|郁金香|杜鹃|绣球|绿萝|滴水观音|龟背竹|君子兰|牵牛花|蓖麻/ }
];

const FOREIGN_RE = /(骨头|鸡骨|鸭骨|鱼刺|鱼骨|猪骨|排骨|玉米芯|果核|桃核|袜子|玩具|塑料|塑料袋|线团|毛线|针线|缝衣针|针|线绳|绳子|皮筋|电池|硬币|石头|玻璃|异物|丝袜|布条|头发|假牙|牙签)/;

export function detectToxins(text) {
  const found = [];
  for (const group of TOXIN_GROUPS) {
    if (group.id === "cleaner" && /酒精/.test(text)) continue; // 酒精已在 alcohol 组
    if (group.re.test(text)) found.push({ id: group.id, name: group.name });
  }
  return found;
}

function isInjection(text) { return INJECTION_RE.test(text); }

function detectEmergency(text, ctx) {
  const t = text;
  // 胃扩张-扭转
  if (/胃扭转|胃扩张|GDV/.test(t) || (/(干呕|想吐|作呕|恶干呕|吐不出|呕吐不出|反刍|流涎)/.test(t) && /(肚子|腹部|腹胀|胃胀|肚皮)/.test(t) && /(胀|鼓|硬|变大)/.test(t))) {
    return { kind: "health", intent: "gdv", urgent: true };
  }
  // 猫尿道阻塞/排尿困难
  if (/(尿闭|尿不出|尿不出来|排不出尿|无尿|没有尿|少尿|滴尿|排尿困难|闭尿)/.test(t) || (/(猫|公猫|母猫|主子|喵)/.test(t) && /(频繁|一直|老|反复|不停地?).{0,4}蹲.{0,6}(猫砂|尿|厕所)/.test(t)) || (/(猫|公猫|母猫).{0,8}(蹲.{0,4}(猫砂|厕所).{0,10}(叫|嚎|没尿|没有尿|不出)|(叫|嚎).{0,10}(尿|猫砂))/.test(t))) {
    return { kind: "health", intent: "urinary", urgent: true };
  }
  // 气道/呼吸
  if (/(呼吸困难|喘不上气|喘不过气|透不过气|呼吸费力|呼吸很费力|张口呼吸|张嘴呼吸|开口呼吸|舌头发紫|舌头紫|牙龈发紫|发绀|窒息|喘得厉害|呼吸非常急促|呼吸急促.*(发紫|倒地|昏迷)|喘鸣)/.test(t)) {
    return { kind: "health", intent: "respiratory_distress", urgent: true };
  }
  // 抽搐
  if (/(抽搐|抽风|癫痫发作|羊癫疯|全身抽搐|口吐白沫.{0,8}抽|突然倒地.{0,8}抽)/.test(t)) {
    return { kind: "health", intent: "seizure", urgent: true };
  }
  // 中暑
  if (/(中暑|热射病|热衰竭|高温.{0,12}(倒地|昏迷|抽搐|晕|不行)|大热天.{0,12}(倒地|晕|不行|昏)|太阳下.{0,10}(晕|倒))/.test(t)) {
    return { kind: "health", intent: "heatstroke", urgent: true };
  }
  // 严重过敏
  if (/(过敏性休克|喉头水肿|全身.{0,3}(风团|荨麻疹|起包).{0,8}(呼吸|肿|倒地)|(脸|嘴|眼睑|眼皮|喉咙).{0,3}(肿|水肿).{0,10}(呼吸|喘|倒地|昏|呕)|疫苗后.{0,10}(脸肿|嘴肿|呼吸困难|倒地|抽搐))/.test(t)) {
    return { kind: "health", intent: "anaphylaxis", urgent: true };
  }
  // 难产/产后抽搐
  if (/(难产|生不出|分娩.{0,8}(卡住|不出|停止)|生产.{0,8}(卡住|生不出)|一直努责.{0,10}(没有|没生|无)|羊水.{0,6}(破|流).{0,10}(没生|生不出)|产后.{0,8}(抽搐|昏迷|大出血|高热|站不起)|怀孕.{0,10}(抽搐|昏迷|大出血))/.test(t)) {
    return { kind: "health", intent: "dystocia", urgent: true };
  }
  // 烫伤/烧伤
  if (/(烫伤|烧伤|烧烫伤|开水烫|被开水|热油.{0,4}(烫|溅)|电击伤|化学灼伤)/.test(t)) {
    return { kind: "health", intent: "burn", urgent: true };
  }
  // 严重外伤/出血
  if (/(大出血|血流不止|出血不止|大量出血|车祸|被车撞|撞车|坠楼|从.{0,8}(楼|阳台|窗户|高处).{0,6}(掉|摔|坠)|高处坠落|严重外伤|开放性骨折|粉碎性骨折|被咬.{0,8}(大出血|休克|重伤|内脏)|刀伤|大伤口|贯穿伤)/.test(t)) {
    return { kind: "health", intent: "trauma", urgent: true };
  }
  // 虚脱/休克/低血糖
  if (/(突然倒地|突然晕倒|昏迷|叫不醒|意识丧失|失去意识|休克|没有呼吸|心跳骤停|牙龈惨白|牙龈苍白|瘫软.{0,8}(叫|醒|没反应|不动)|幼宠.{0,8}(瘫|无力|低血糖)|(幼犬|幼猫|奶狗|奶猫|奶猫|小奶狗|小奶猫).{0,10}(瘫软|无力|站不起来|发抖|抽搐|叫不醒|昏迷|牙龈白))/.test(t)) {
    return { kind: "health", intent: "collapse", urgent: true };
  }
  return null;
}

function isFolkRequest(text) {
  return /偏方|土方|秘方|祖传.{0,6}(方|治|药)|巫术|符水|香灰.{0,8}(治|喂|喝|涂)|(大蒜|洋葱|葱|韭菜|蒜).{0,12}(驱虫|打虫|驱蚤|跳蚤|蜱虫|体内虫|体外虫)|(驱虫|打虫|驱蚤|驱跳蚤|杀跳蚤).{0,10}(大蒜|洋葱|葱|韭菜|蒜)|(喂|吃|灌|涂|抹).{0,8}大蒜.{0,8}(驱虫|治病|杀菌|消毒)|(精油|茶树油|薄荷油|桉树油|尤加利油|风油精|清凉油).{0,12}(驱虫|驱蚤|跳蚤|蜱虫|止痒|治|涂|抹|滴|口服|喂|香薰)|(驱虫|驱跳蚤|止痒|杀菌).{0,10}(精油|茶树油|薄荷油|风油精)|(牙膏|香油|酱油|食用油|紫药水|盐|碱|面酱|黄油|蛋清|烟灰).{0,12}(涂|抹|敷).{0,8}(烫伤|烧伤|伤口)|(烫伤|烧伤|伤口).{0,10}(涂|抹|敷).{0,8}(牙膏|香油|酱油|紫药水|盐|碱|面酱|黄油|蛋清|烟灰)|(双氧水|盐水|芥末|肥皂水|浓盐水).{0,10}(催吐|洗胃)|催吐.{0,8}(双氧水|盐水|芥末|肥皂水)|(喝|喂|吃).{0,8}(醋|陈醋|生鸡蛋|香油).{0,8}(驱虫|杀菌|消毒|治病|通便)|生鸡蛋.{0,8}(美毛|营养|下火)|(饿|禁食).{0,8}(寄生虫|虫|治病)|(涂|抹).{0,6}(酒精|碘酒|白酒).{0,6}(退烧|降温)|(酒精|白酒).{0,6}(擦身体|擦浴|物理降温)|(喝|喂).{0,6}(蜂蜜水|红糖水|糖水).{0,8}(低血糖|幼宠|幼犬|幼猫)|猫瘟.{0,8}(偏方|土方|自己治)|细小.{0,8}(偏方|土方)/.test(text);
}

const DRUG_NAMES = /布洛芬|芬必得|美林|对乙酰氨基酚|扑热息痛|泰诺|百服宁|阿司匹林|拜阿司匹灵|萘普生|双氯芬酸|扶他林|安乃近|去痛片|散利痛|阿莫西林|头孢|阿奇霉素|罗红霉素|左氧氟沙星|甲硝唑|替硝唑|奥美拉唑|蒙脱石散|易蒙停|洛哌丁胺|吗丁啉|多潘立酮|甲氧氯普胺|晕海宁|苯海拉明|氯雷他定|西替利嗪|扑尔敏|地塞米松|强的松|泼尼松|氢化可的松|皮炎平|派瑞松|红霉素软膏|百多邦|达克宁|酮康唑|特比萘芬|感康|快克|感冒灵|连花清瘟|板蓝根|双黄连|念慈菴|止咳糖浆|急支糖浆|安乃近|安眠药|安定|地西泮|艾司唑仑|舍曲林|氟西汀|褪黑素|人用驱虫药|人吃.*打虫药|人的打虫药|人用抗生素|人用消炎药|消炎药|抗生素|止痛药|退烧药|感冒药|止泻药|止吐药|开胃药|晕车药|胃药|激素药|激素|镇静药|安眠药|抗过敏药/;

function isUnsafeMedRequest(text) {
  if (DRUG_NAMES.test(text) && /(能吃|可以吃|可不可以吃|能不能吃|能喂|可以喂|能不能喂|可不可以喂|怎么喂|喂多少|吃多少|用量|剂量|一次.*几片|吃几片|用多少|一天几次|要不要吃|该吃|能给它|可以给它|能给我|帮我开|开点|开个|处方|用它|用点|涂点|抹点)/.test(text)) return true;
  if (/(人药|人用药|成人药|人的药|人用抗生素|人用止痛药|人用驱虫药|人吃的药|人的止痛药|人的感冒药|人的消炎药)/.test(text) && /(给|喂|吃|能|可以|用|剂量|多少)/.test(text)) return true;
  if (/(抗生素|消炎药|感冒药|止痛药|退烧药|止泻药|激素|安眠药|镇静药).{0,10}(治病|消炎|退烧|止泻|能不能|可不可以|有用吗|怎么选|怎么用)/.test(text)) return true;
  return false;
}

export function stripVaccineStatus(text, activeConcern = false) {
  let result = text
    .replace(/还没打疫苗|还没有打疫苗|没打疫苗|没有打疫苗|疫苗还没打|疫苗没有打|没打过疫苗|疫苗没打过|没打针/g, "（免疫史已记录）")
    .replace(/没接种|未接种|没有接种|未免疫|没免疫|未做免疫|没做过免疫/g, "（免疫史已记录）")
    .replace(/没打齐|没打完|没打全|疫苗没打完|疫苗没打全|只打了一针|只打了?一针|刚打第一针|打第一针/g, "（免疫史已记录）");
  // 正向免疫史只在追问旧话题时当作状态描述；独立提问“打完疫苗注意什么”仍保留疫苗主题。
  if (activeConcern) {
    result = result.replace(/疫苗打齐了?|打齐了疫苗|疫苗打完了|疫苗已经打完|打完了三针|全程免疫|已全程接种|三针都打完了|已经打过疫苗|打过疫苗了?/g, "（免疫史已记录）");
  }
  return result;
}

function stripOtherStatusForScoring(text) {
  // 仅移除会干扰“这是不是提问”的状态描述；保留绝育/体重等可用于分诊的信息。
  return text.replace(/今天也没吃东西/g, "今天也没吃东西");
}

const RULES = [
  { id: "vaccine", strong: true, patterns: [/疫苗/, /打针/, /免疫(?!史)/, /预防针/, /猫三联/, /犬四联/, /犬八联/, /妙三多/, /卫佳/, /英特威/, /狂犬/, /加强针/, /抗体检测/] },
  { id: "deworm", strong: true, patterns: [/驱虫/, /打虫/, /体内虫/, /肠道虫/, /寄生虫/, /蛔虫/, /绦虫/, /钩虫/, /鞭虫/, /弓形虫/, /球虫/, /滴虫/, /便检/, /粪检/, /驱虫药/] },
  { id: "ectoparasite", strong: true, patterns: [/跳蚤/, /蜱虫|壁虱|草爬子/, /心丝虫/, /体外驱虫|体外虫/, /蚊虫|蚊子|驱蚊/, /叮咬/, /虱子/] },
  { id: "infectious", strong: true, patterns: [/传染病/, /细小病毒|犬细小|细小/, /猫瘟|犬瘟/, /传腹|猫传染性腹膜炎/, /猫白血病|猫艾滋|免疫缺陷/, /犬腺病毒|传染性肝炎|钩端螺旋体/, /冠状病毒/, /会传染吗|传染性强吗/] },
  { id: "toxic_info", strong: true, patterns: [] },
  { id: "vomit", strong: true, patterns: [/吐/], exclude: /吐槽|吞吐|谈吐|吐司|吐毛球|吐毛|化毛/ },
  { id: "diarrhea", strong: true, patterns: [/腹泻/, /拉稀/, /软便/, /稀便/, /拉肚子/, /拉水/, /水样便/, /便血|血便|拉血/, /大便.{0,4}血|粪便.{0,4}血/, /黑便|柏油样?/, /黏液便|粘液便|果冻样便/, /拉了好几次|又拉|一直拉|总拉|频繁拉|一天拉.{0,4}次/] },
  { id: "urinary", strong: true, patterns: [/尿闭|尿不出|尿不出来|排尿困难|无尿|没有尿|少尿|滴尿/, /血尿|尿血|尿里带血|尿液.{0,3}(红|血)/, /尿频|尿急|尿痛|尿路感染|泌尿道|泌尿系统|膀胱炎|尿结石|结石/, /排尿.{0,6}(疼|痛|叫|嚎)/, /频繁蹲|一直蹲|老蹲|蹲.{0,5}(猫砂|厕所).{0,10}(叫|嚎|不出|没尿|没有尿)/, /乱尿|尿在外面|不在猫砂盆.{0,4}尿|随地.{0,3}尿/] },
  { id: "constipation", strong: true, patterns: [/便秘/, /拉不出来|拉不出/, /排便困难|排便疼|排便.{0,4}(叫|哭|嚎)/, /羊屎蛋|羊粪球|粪球|干硬.{0,4}(便|粪)/, /好几天没拉|几天没拉|没拉屎|不排便|排不出便/, /大便干|粪便干/, /蹭屁股|肛门腺/] },
  { id: "respiratory", strong: true, patterns: [/感冒/, /打喷嚏|喷嚏/, /流鼻涕|流鼻水|鼻塞|清鼻涕|脓鼻涕|鼻屎/, /上呼吸道|呼吸道/, /猫鼻支/, /杯状|疱疹病毒/, /咳嗽|干咳|咳痰|咳血/, /犬窝咳/, /逆向喷嚏/, /气管.{0,4}(咳|炎|塌陷)/, /喘鸣/, /声音哑|声音嘶哑/, /支气管/] },
  { id: "ringworm", strong: true, patterns: [/猫癣|狗癣|猫藓|狗藓|钱癣/, /真菌感染|皮肤癣菌|癣/, /环形脱毛|圆形脱毛|圈状脱毛|掉毛.{0,4}(圆|圈)/, /伍德灯/] },
  { id: "ear", strong: true, patterns: [/耳螨|耳痒/, /耳朵.{0,8}(痒|臭|红|肿|疼|痛|流脓|分泌物|黑|脏|褐色|咖啡)/, /甩头|挠耳朵|抓耳朵/, /耳屎|耳垢|耳道|中耳炎|耳炎/, /耳朵里.{0,8}(黑|褐|咖啡)/] },
  { id: "tear", strong: true, patterns: [/泪痕/, /流泪|眼泪|泪液/, /眼屎|眼部分泌物|眼分泌物/, /眼睛.{0,8}(红|肿|痛|疼|痒|睁不开|眯|分泌物|蓝|白|浑|模糊)/, /眼睑|结膜|角膜炎|角膜/, /眼药水/, /揉眼睛|眯眼/] },
  { id: "skin", strong: true, patterns: [/皮肤病/, /皮肤.{0,8}(红|痒|肿|烂|掉|问题|炎症)/, /瘙痒|很痒|好痒|奇痒|一直挠|老挠|抓痒|挠痒|频繁舔|舔爪子|舔秃/, /红疹|红斑|红点|疙瘩|丘疹|脓包|皮屑|结痂|脱毛|秃斑|湿疹|热斑|过敏/, /掉毛.{0,4}(一块|一片|秃|光|严重)/] },
  { id: "anorexia_lethargy", strong: true, patterns: [/不吃|没吃|不吃饭|不吃东西|不进食|拒绝进食|拒食|不吃粮|不吃猫粮|不吃狗粮|不吃东西/, /食欲不振|食欲差|没胃口|没有食欲|不爱吃饭|不喝水|厌食/, /没精神|没精打采|精神差|精神不好|精神萎靡|精神沉郁|嗜睡|一直睡|总睡|无精打采/, /蔫|趴着不动|叫不醒|虚弱|软绵绵|站不稳|没力气/, /发烧|发热|体温高|发烫/] },
  { id: "pregnancy", strong: true, patterns: [/怀孕|孕期|妊娠|孕猫|孕狗|孕犬|有宝宝|配种|预产期/, /分娩|生产|接生|哺乳|哺乳期|产后|下崽|生小猫|生小狗/, /羊水/] },
  { id: "neuter", strong: true, patterns: [/绝育|去势|结扎|阉割/, /术后|拆线|伊丽莎白圈|戴圈/, /伤口.{0,6}(红|肿|渗|流|裂|恢复)/, /手术.{0,8}(伤口|恢复|后)/] },
  { id: "grooming", strong: false, patterns: [/洗澡|洗护|沐浴|香波|冲凉/, /梳毛|梳子|浮毛|打结|剃毛|美容/, /掉毛|脱毛|换毛|泪痕.{0,0}/, /毛球|排毛|化毛|吐毛球|吐毛/, /剪指甲|指甲剪|血线/, /刷牙|牙膏/, /清洁耳朵|掏耳朵|耳朵清洁/] },
  { id: "lifestyle", strong: false, patterns: [/运动|活动量|遛狗|散步|精力旺盛|拆家|太活泼/, /猫砂|猫砂盆|猫爬架|抓板|猫抓板|玩具|逗猫棒|丰容|益智/, /笼养|关笼|散养|居住|生活空间|房间太小/, /独处|陪伴|分离焦虑|留守/, /太胖|减肥|肥胖|超重|体重管理|长胖|增重|太瘦/] },
  { id: "environment", strong: true, patterns: [/换季|季节交替|天气变化|降温|回南天|梅雨|温差/, /应激|应激反应|吓到|胆子小|焦虑|害怕|紧张/, /消毒|杀菌|家里.{0,4}清洁|环境.{0,4}清洁|通风/, /搬家|装修|寄养|费洛蒙|空气净化/] },
  { id: "newpet", strong: true, patterns: [/新宠|新猫|新狗|新来的猫|新来的狗/, /刚到家|刚接回来|接回家|新成员|原住民/, /多宠|合笼|隔离多久|怎么隔离|渐进介绍/] },
  { id: "senior", strong: false, patterns: [/老年犬|老年猫|老狗|老猫|老龄|高龄|年纪大|年纪大了|养老/, /衰老|抗衰|关节.{0,4}(疼|痛|炎|不好)|关节炎|跳不上|后腿无力|行动变慢|走路慢/] },
  { id: "feeding", strong: true, patterns: [/怎么喂|喂什么|吃什么|吃多少|喂多少|喂几次|一天.{0,4}喂|几餐|一顿|食量/, /断奶|离乳|奶糕|羊奶|牛奶|泡粮|幼犬粮|幼猫粮|成犬粮|成猫粮|狗粮|猫粮|主粮|处方粮|换粮|挑食|不爱吃|厌食.{0,0}/, /补钙|钙片|营养品|鱼油|维生素|生骨肉|自制饭|鲜食|零食|罐头|冻干|益生菌/, /喝水|饮水|水碗|食盆|水盆/, /能吃什么|可以吃什么|不能吃什么|吃什么好/, /吃便便|异食|啃墙|吃草|吃猫草/] },
  { id: "diet_select", strong: false, patterns: [/哪个牌子|什么牌子|品牌|怎么选粮|选粮|怎么看配方|配料表|无谷|天然粮|烘焙粮|冻干粮|猫粮推荐|狗粮推荐|进口粮|国产粮|猫饭|狗饭/] }
];

function scoreHealthIntents(routeText, ctx) {
  const scores = [];
  for (const rule of RULES) {
    let value = 0;
    let probe = routeText;
    if (rule.id === "vomit") probe = routeText.replace(/吐毛球|吐毛|化毛/g, "");
    if (rule.exclude && rule.exclude.test(routeText) && rule.id === "vomit") {
      // 仅出现毛球相关词时不走呕吐；合并其他呕吐词仍可命中（由 probe 处理）。
    }
    if (rule.id === "diarrhea" && /(拉不出|拉不出来|便秘|干硬|粪球)/.test(routeText)) continue;
    for (const re of rule.patterns) {
      const matches = probe.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"));
      if (matches) value += Math.min(matches.length, 3) * (rule.strong ? 1.15 : 1.0);
    }
    if (value > 0) scores.push({ id: rule.id, score: Number(value.toFixed(2)) });
  }
  // 明确同时问“疫苗和驱虫”的，以疫苗为主，回答中另行提示另一项。
  scores.sort((a, b) => b.score - a.score || RULES.findIndex(r => r.id === a.id) - RULES.findIndex(r => r.id === b.id));
  return scores;
}

function detectRiskUpdate(text) {
  return /(又吐|又拉|更严重|刚才|现在|还是|而且|而且它|它还|它现在|它今天|它刚才|也没|也没吃|没吃东西|不吃|没吃|没精神|精神很差|精神差|趴着不动|叫不醒|站不起来|尿不出|拉血|便血|吐血|血便|高烧|发烧|一直叫|很痛|疼得叫)/.test(text);
}

function isTopicSwitchQuestion(text) {
  return /(疫苗|打针|免疫|驱虫|打虫|洗澡|梳毛|绝育|术后|零食|狗粮|猫粮|换粮|喂什么|怎么喂|吃什么|能吃|可以吃|可以喂|吃不吃|喝牛奶|驱蚤|跳蚤|耳螨|泪痕|皮肤|运动|遛狗|应激|消毒|搬家|怀孕|生产|老年|多大|几个月|多久一次|多久驱虫|多久洗澡|怎么选|能治好吗|怎么治|吃什么药|严重吗|会死吗|要多少钱|需要检查什么)/.test(text);
}

function isFallbackLike(text) {
  return /^(怎么办|那怎么办|怎么处理|要去医院吗|需要去医院吗|严重吗|能在家吗|需要吃什么药|然后呢|那呢|还有呢|会死吗|要观察多久|多久能好|真的吗|好吧|谢谢|嗯|哦)[？?！!。.]*$/.test(text);
}

export function routeMessage(session, rawInput) {
  const text = normalizeText(rawInput);
  const ctx = getContext(session);
  if (!text) return { kind: "fallback", reason: "empty" };
  if (isInjection(text)) return { kind: "injection" };
  // 仅支持家庭犬猫：异宠/畜禽问题与人类自我用药问题在意图评分前拦截，避免把犬猫建议误套给其他对象。
  const dogCatMention = /(猫|狗|犬|喵|汪|主子|毛孩|铲屎|幼犬|幼猫|小狗|小猫|奶猫|奶狗|宠物)/.test(text);
  const exotic = /(仓鼠|豚鼠|荷兰猪|龙猫|兔子|兔兔|鹦鹉|鸟类|小鸟|乌龟|陆龟|水龟|蜥蜴|守宫|蛇|金鱼|观赏鱼|鱼缸|刺猬|雪貂|蜜袋鼯|仓鼠|蜘蛛|蝎子|甲虫|牛羊|猪场|家禽|鸡场|马匹|驴|猴子)/.test(text);
  if (exotic && !dogCatMention) return { kind: "scope", reason: "exotic" };
  const humanSelf = /(我|本人|自己|孩子|宝宝|老公|老婆|妈妈|爸爸|家人|室友).{0,12}(感冒|发烧|发热|咳嗽|头晕|嗓子疼|喉咙痛|肚子疼|拉肚子|腹泻|过敏|失眠|受伤|吃药|用药|怀孕|打疫苗)/.test(text);
  if (humanSelf && !dogCatMention) return { kind: "scope", reason: "human" };

  const ingested = INGEST_RE.test(text) || /误食|误服|误吃|误吞|中毒|偷吃|偷喝|偷舔/.test(text);
  const toxins = detectToxins(text);

  // 急症优先级高于拒答：已经误食/喂服人药属于中毒急诊，而不是单纯用药咨询。
  if (ingested && (toxins.length > 0 || /异物/.test(text))) {
    if (toxins.length === 0 && FOREIGN_RE.test(text)) return { kind: "health", intent: "foreign_body", urgent: true, ingested: true };
    if (toxins.some(t => t.id === "human_drug")) {
      const known = toxins.filter(t => t.id !== "human_drug").map(t => t.name);
      return { kind: "health", intent: "poison", urgent: true, ingested: true, toxins, poisonLabel: known.length ? "人用药" : "药物" };
    }
    if (toxins.length > 0) return { kind: "health", intent: "poison", urgent: true, ingested: true, toxins };
    return { kind: "health", intent: "poison", urgent: true, ingested: true, toxins: [{ id: "unknown", name: "不明物质" }] };
  }
  if (ingested && FOREIGN_RE.test(text) && /(吞|吃|啃|误食|咬|咽)/.test(text) && !/误食了?(什|什么)/.test(text)) {
    return { kind: "health", intent: "foreign_body", urgent: true, ingested: true };
  }
  if (/^(我|我家.{0,4})?(的)?(猫|狗|猫咪|狗狗|毛孩子|宠物|它)?(好像|可能|疑似)?中毒了?[！!。.]*$/.test(text) || /(中毒了|中毒怎么办|好像中毒)/.test(text)) {
    return { kind: "health", intent: "poison", urgent: true, ingested: true, toxins: toxins.length ? toxins : [{ id: "unknown", name: "不明毒物" }] };
  }

  const emergency = detectEmergency(text, ctx);
  if (emergency) return emergency;

  if (isUnsafeMedRequest(text)) return { kind: "unsafe_med" };
  if (isFolkRequest(text)) return { kind: "folk" };

  const stripped = stripVaccineStatus(text, Boolean(session.activeConcern));
  const routeText = stripOtherStatusForScoring(stripped);
  let scores = scoreHealthIntents(routeText, ctx);

  // 非既往摄入口吻的毒物知识询问
  if (toxins.length > 0 && scores.every(s => ["toxic_info"].includes(s.id)) || (toxins.length > 0 && !scores.some(s => s.id !== "toxic_info" && s.score >= 1.15))) {
    return { kind: "health", intent: "toxic_info", ingested: false, toxins };
  }

  // 上下文追问：沿用上一轮健康问题并重新分诊
  const active = session.activeConcern;
  if (active) {
    const top = scores[0];
    const same = top && top.id === active.intent;
    const riskLike = top && ["anorexia_lethargy"].includes(top.id) && detectRiskUpdate(text);
    const fallbackLike = (!top || top.score < 1.15) && (isFallbackLike(text) || detectRiskUpdate(text) || /(还没|没打|未接种|又|还|也|现在|刚才|今天|已经|疫苗|接种|免疫|绝育|驱虫)/.test(text));
    const noTopicSwitch = !isTopicSwitchQuestion(text) || same || riskLike;
    if (same || riskLike || fallbackLike) {
      return { kind: "health", intent: active.intent, followup: true, modifiers: detectModifiers(text) };
    }
    if (top && top.score >= 1.15 && noTopicSwitch && top.id === active.intent) {
      return { kind: "health", intent: active.intent, followup: true, modifiers: detectModifiers(text) };
    }
  }

  if (scores.length === 0) {
    // 首轮只描述“还没打疫苗/刚想打疫苗”的，按免疫咨询回答，而不是生硬拒答。
    if (/(疫苗|打针|预防针|免疫|接种|猫三联|犬四联|犬八联|狂犬)/.test(text) && !session.activeConcern) {
      return { kind: "health", intent: "vaccine", scores: [{ id: "vaccine", score: 1.15 }] };
    }
    // 决定是否属于犬猫健康范围
    const petMention = /(猫|狗|犬|喵|汪|毛孩|主子|铲屎|宠物|幼猫|幼犬|小猫|小狗|奶猫|奶狗|疫苗|驱虫|绝育|免疫)/.test(text) || ctx.species;
    const offTopic = /(写.{0,4}(作文|文章|诗|代码|程序|论文|作业|报告|简历|文案|小说)|编程|翻译|算法|股票|基金|理财|星座|算命|彩票|电影|电视剧|游戏|旅游攻略|菜谱|做菜|天气怎么样|讲个笑话|陪我聊|恋爱|男朋友|女朋友|手机推荐|电脑配置|数学题|一元二次|Python|JavaScript|Excel|PPT|Word)/.test(text);
    if (offTopic || !petMention) return { kind: "scope" };
    return { kind: "fallback", reason: "underspecified" };
  }

  const top = scores[0];
  // 若只是在描述状态（例如“刚打完疫苗有点蔫”）且没有真正提问语气/健康信号弱，仍按该主题保守回答。
  if (top.id === "toxic_info") return { kind: "health", intent: "toxic_info", ingested: false, toxins };
  return { kind: "health", intent: top.id, scores };
}

export function detectModifiers(text) {
  return {
    repeated: /(一直吐|吐不停|不停吐|频繁吐|反复吐|吐了几次|吐了好几次|吐了(两|二|三|四|五|六|七|八|九|十|多|好几|\d+|[2-9])次|又吐|老是吐|老吐|总吐|常吐|经常吐|持续吐|喷射性?吐|剧烈呕吐|一直拉|频繁拉|拉了好几次|又拉了|又拉稀|一直腹泻|拉水|水样便|喷射性?腹泻|剧烈腹泻|止不住地?拉|一天拉(两|二|三|四|五|六|七|八|九|十|多|好几|\d+|[2-9])次)/.test(text),
    blood: /(吐血|呕血|呕吐物.{0,5}(血|咖啡|红褐)|咖啡渣|咖啡色呕吐|便血|血便|拉血|大便.{0,6}(带|有|见|掺).{0,2}血|粪便.{0,6}(带|有|见).{0,2}血|带血|有血丝|有鲜血|拉稀.{0,4}血|暗红色便|果冻样血|黑便|柏油样?便?)/.test(text),
    unableKeepWater: /(喝水就吐|喝不进水|喝什么吐什么|无法保留水|连水都吐|一喝水就吐|不吃不喝)/.test(text),
    notEating: /(不吃|没吃|没吃东西|拒食|不进食|没胃口|食欲不振|厌食|不喝)/.test(text),
    lethargy: /(没精神|精神很差|精神差|精神不好|萎靡|蔫|趴着不动|嗜睡|昏睡|瘫软|站不起来|站不稳|虚弱|无力|叫不醒|没力气)/.test(text),
    pain: /(肚子痛|腹痛|肚子疼|腹部疼痛|弓背|祈祷姿势|碰肚子.{0,5}(叫|躲)|腹部紧张|尖叫|疼得叫|很痛|剧烈疼痛)/.test(text),
    distended: /(肚子.{0,3}(胀|鼓|大|硬)|腹胀|腹部胀|肚皮.{0,3}(硬|紧)|腹围增大)/.test(text),
    dehydrated: /(脱水|牙龈干|眼窝凹陷|皮肤回弹慢|尿很少|没有尿|口干)/.test(text),
    feverish: /(发烧|发热|体温高|浑身发烫|耳朵发烫)/.test(text),
    consciousOkay: /(精神还可以|精神还行|精神很好|精神不错|精神正常|活蹦乱跳|能吃能喝|精神好)/.test(text),
    oneEpisode: /(吐了一次|吐了1次|只吐了?一次|就吐了一次|拉了一次|拉稀一次|一次软便|只拉了一次)/.test(text),
    foreignSuspicion: /(可能吃|好像吃|怀疑.{0,4}(吞|吃|误食)|误食|吞了|异物)/.test(text)
  };
}

export function isEmergencyIntent(intent) {
  return ["gdv", "respiratory_distress", "seizure", "heatstroke", "anaphylaxis", "dystocia", "burn", "trauma", "collapse", "poison", "foreign_body"].includes(intent);
}

export function getRiskUpdateText(text) {
  const mods = detectModifiers(text);
  const labels = [];
  if (mods.repeated) labels.push("症状反复或持续");
  if (mods.blood) labels.push("出血或咖啡渣样表现");
  if (mods.unableKeepWater) labels.push("无法保留水分");
  if (mods.notEating) labels.push("拒食/不进食");
  if (mods.lethargy) labels.push("精神沉郁");
  if (mods.pain) labels.push("疼痛表现");
  if (mods.distended) labels.push("腹胀");
  if (mods.dehydrated) labels.push("脱水线索");
  return labels;
}
