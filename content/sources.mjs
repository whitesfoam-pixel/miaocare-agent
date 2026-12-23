// 知识库参考来源。内部键名仅用于溯源；生成知识库时统一映射为规范来源。
export const sources = {
  WSAVA2024: {
    title: "2024 WSAVA Guidelines for the Vaccination of Dogs and Cats（2024年犬猫疫苗接种指南）",
    publisher: "World Small Animal Veterinary Association (WSAVA)",
    year: "2024",
    url: "https://wsava.org/wp-content/uploads/2024/05/Chinese-Ver-2024-Vaccination-Guideline-for-Dogs-Cats.pdf",
    note: "用于犬猫核心疫苗、幼宠免疫程序与加强免疫原则。"
  },
  AAHA2019: {
    title: "2019 AAHA Canine Life Stage Guidelines",
    publisher: "American Animal Hospital Association (AAHA)",
    year: "2019",
    url: "https://www.aaha.org/resources/life-stage-canine-2019/life-stage-canine-2019-2/",
    note: "用于犬生命阶段、老年护理与预防保健框架。"
  },
  AAHA2020: {
    title: "2020 AAHA/AAFP Feline Vaccination Guidelines",
    publisher: "AAHA / American Association of Feline Practitioners (AAFP)",
    year: "2020",
    url: "https://www.aaha.org/resources/2020-aahaaafp-feline-vaccination-guidelines/feline-vaccination-home/",
    note: "用于猫核心与非核心疫苗的个体化决策。"
  },
  AAHA2021: {
    title: "2021 AAHA/AAFP Feline Life Stage Guidelines",
    publisher: "AAHA / AAFP",
    year: "2021",
    url: "https://www.aaha.org/resources/2021-aaha-aafp-feline-life-stage-guidelines/feline-life-stage-home/",
    note: "用于猫生命阶段、环境丰容、老年猫与预防保健。"
  },
  AAHA2022: {
    title: "2022 AAHA Canine Vaccination Guidelines (2024 Update)",
    publisher: "AAHA",
    year: "2022/2024",
    url: "https://www.aaha.org/resources/2022-aaHA-canine-vaccination-guidelines/",
    note: "用于犬疫苗、接种反应与犬传染性呼吸道疾病管理。"
  },
  WSAVA_NUTRITION: {
    title: "WSAVA Global Nutrition Guidelines（全球营养指南与体况评估工具）",
    publisher: "WSAVA",
    year: "持续更新",
    url: "https://wsava.org/global-guidelines/global-nutrition-guidelines/",
    note: "用于全价均衡饮食、体况评分与体重管理原则。"
  },
  CAPC2025: {
    title: "General Guidelines for Dogs and Cats（犬猫寄生虫防控一般指南）",
    publisher: "Companion Animal Parasite Council (CAPC)",
    year: "2025年4月更新",
    url: "https://capcvet.org/guidelines/general-guidelines/",
    note: "用于幼宠驱虫起始、成年宠物风险分层与全年防控原则。"
  },
  ESCCAP7: {
    title: "ESCCAP Guideline 01 (7th Edition): Worm Control in Dogs and Cats",
    publisher: "European Scientific Counsel Companion Animal Parasites (ESCCAP)",
    year: "2025",
    url: "https://www.esccap.org/guidelines/gl1/",
    note: "用于犬猫蠕虫控制和耳螨等寄生虫背景。"
  },
  FDA_POTENTIAL: {
    title: "Potentially Dangerous Items for Your Pet",
    publisher: "U.S. Food and Drug Administration (FDA)",
    url: "https://www.fda.gov/animal-veterinary/animal-health-literacy/potentially-dangerous-items-your-pet",
    note: "用于人用药物、食物与家庭危险物品的风险说明。"
  },
  CornellFLUTD: {
    title: "Feline Lower Urinary Tract Disease",
    publisher: "Cornell University College of Veterinary Medicine, Cornell Feline Health Center",
    year: "2016年10月更新",
    url: "https://www.vet.cornell.edu/departments-centers-and-institutes/cornell-feline-health-center/health-information/feline-health-topics/feline-lower-urinary-tract-disease",
    note: "用于猫下泌尿道症状、尿道阻塞急症与预防。"
  },
  CornellURI: {
    title: "Respiratory Infections（猫呼吸道感染）",
    publisher: "Cornell University College of Veterinary Medicine, Cornell Feline Health Center",
    url: "https://www.vet.cornell.edu/departments-centers-and-institutes/cornell-feline-health-center/health-information/feline-health-topics/respiratory-infections",
    note: "用于猫疱疹病毒、杯状病毒等上呼吸道感染科普。"
  },
  ASPCA_LILIES: {
    title: "Toxic and Non-Toxic Plants — Lilies",
    publisher: "American Society for the Prevention of Cruelty to Animals (ASPCA) Animal Poison Control Center",
    url: "https://www.aspca.org/pet-care/animal-poison-control/toxic-and-non-toxic-plants/lilies",
    note: "用于百合等植物对猫的严重毒性提醒。"
  },
  ASPCA_FOODS: {
    title: "People Foods to Avoid Feeding Your Pets",
    publisher: "ASPCA Animal Poison Control Center",
    url: "https://www.aspca.org/pet-care/aspca-poison-control/people-foods-avoid-feeding-your-pets",
    note: "用于巧克力、木糖醇、葡萄、葱蒜等禁忌食物。"
  },
  AVMA_HAZARDS: {
    title: "Household Hazards: Protect Your Pet from Common Household Dangers（家庭危险物品宣传册）",
    publisher: "American Veterinary Medical Association (AVMA)",
    year: "2022",
    url: "https://ebusiness.avma.org/files/productdownloads/mcm-client-brochures-household-hazards-2022.pdf",
    note: "用于中毒、人道急救与家庭化学品安全。"
  },
  MERCK_VM: {
    title: "Merck Veterinary Manual（默沙东兽医手册）— 消化、皮肤、耳、眼、呼吸与急诊相关章节",
    publisher: "Merck & Co., Inc.",
    url: "https://www.merckvetmanual.com/",
    note: "用于常见症状鉴别、皮肤/耳/眼/呼吸道疾病与急诊基础知识；具体章节随网站更新。"
  }
};

// 将写作时使用的细粒度键名归并到规范来源，避免参考文献重复。
export const refCanonical = {
  AAHA2023: "AAHA2022",
  WSAVA2015: "WSAVA_NUTRITION",
  WSAVA2021: "WSAVA_NUTRITION",
  ASPCA_XYLITOL: "ASPCA_FOODS",
  CornellRingworm: "MERCK_VM",
  MerckGI: "MERCK_VM",
  MerckGDV: "MERCK_VM",
  MerckSkin: "MERCK_VM",
  MerckDerm: "MERCK_VM",
  MerckEar: "MERCK_VM",
  MerckEye: "MERCK_VM",
  MerckRESP: "MERCK_VM",
  MerckEmergency: "MERCK_VM"
};

export function canonicalSourceId(key) {
  return refCanonical[key] || key;
}
