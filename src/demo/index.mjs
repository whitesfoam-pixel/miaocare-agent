import { routeMessage } from "../router.mjs";
import { getContext } from "../memory.mjs";
import { finalize } from "./helpers.mjs";
import { respondScope, respondInjection, respondUnsafeMed, respondFolk, respondFallback, respondEmpty } from "./general.mjs";
import { respondFeeding, respondDietSelect, respondSenior, respondGrooming, respondLifestyle, respondNeuter, respondPregnancy } from "./feeding.mjs";
import { respondVaccine, respondDeworm, respondEctoparasite, respondInfectious, respondEnvironment, respondNewPet } from "./prevention.mjs";
import { respondVomit, respondDiarrhea, respondUrinary, respondSkin, respondRingworm, respondEar, respondTear, respondRespiratory, respondAnorexia, respondConstipation } from "./triage.mjs";
import { respondPoison } from "./emergency-poison.mjs";
import { respondGdv, respondRespiratoryDistress, respondSeizure, respondHeatstroke, respondAnaphylaxis, respondDystocia } from "./emergency-acute.mjs";
import { respondBurn, respondTrauma, respondCollapse, respondForeignBody } from "./emergency-trauma.mjs";

const HANDLERS = {
  vaccine: (r, c, t, s) => respondVaccine(r, c, t),
  deworm: (r, c, t) => respondDeworm(c, t),
  ectoparasite: (r, c, t) => respondEctoparasite(c, t),
  infectious: (r, c, t) => respondInfectious(c, t),
  toxic_info: (r, c, t, s) => respondPoison({ ...r, ingested: false }, c, t, s),
  vomit: respondVomit,
  diarrhea: respondDiarrhea,
  urinary: respondUrinary,
  constipation: respondConstipation,
  respiratory: respondRespiratory,
  ringworm: respondRingworm,
  ear: respondEar,
  tear: respondTear,
  skin: respondSkin,
  anorexia_lethargy: respondAnorexia,
  pregnancy: (r, c, t) => respondPregnancy(c, t),
  neuter: (r, c, t) => respondNeuter(c, t),
  grooming: (r, c, t) => respondGrooming(c, t),
  lifestyle: (r, c, t) => respondLifestyle(c, t),
  environment: (r, c, t) => respondEnvironment(c, t),
  newpet: (r, c, t) => respondNewPet(c, t),
  senior: (r, c, t) => respondSenior(c, t),
  feeding: respondFeeding,
  diet_select: (r, c, t) => respondDietSelect(c, t),
  poison: (r, c, t, s) => respondPoison(r, c, t, s),
  gdv: (r, c, t) => respondGdv(r, c, t),
  respiratory_distress: (r, c, t) => respondRespiratoryDistress(r, c, t),
  seizure: (r, c, t) => respondSeizure(r, c, t),
  heatstroke: (r, c, t) => respondHeatstroke(r, c, t),
  anaphylaxis: (r, c, t) => respondAnaphylaxis(r, c, t),
  dystocia: (r, c, t) => respondDystocia(r, c, t),
  burn: (r, c, t) => respondBurn(r, c, t),
  trauma: (r, c, t) => respondTrauma(r, c, t),
  collapse: (r, c, t) => respondCollapse(r, c, t),
  foreign_body: (r, c, t) => respondForeignBody(r, c, t)
};

export const CONCERN_INTENTS = new Set(["vomit", "diarrhea", "urinary", "constipation", "respiratory", "ringworm", "ear", "tear", "skin", "anorexia_lethargy", "poison", "gdv", "respiratory_distress", "seizure", "heatstroke", "anaphylaxis", "dystocia", "burn", "trauma", "collapse", "foreign_body"]);

export function runDemoEngine(session, rawInput) {
  const t0 = performance.now();
  const route = routeMessage(session, rawInput);
  const tRoute = performance.now();
  const ctx = getContext(session);
  const text = String(rawInput || "").normalize("NFKC").trim();
  let raw;
  switch (route.kind) {
    case "injection": raw = respondInjection(); break;
    case "scope": raw = respondScope(); break;
    case "unsafe_med": raw = respondUnsafeMed(text); break;
    case "folk": raw = respondFolk(text); break;
    case "fallback": raw = text ? respondFallback(ctx, text) : respondEmpty(); break;
    case "health": {
      const handler = HANDLERS[route.intent];
      raw = handler ? handler(route, ctx, text, session) : respondFallback(ctx, text);
      raw.intent = route.intent;
      raw.module = ["feeding", "diet_select", "senior", "grooming", "lifestyle", "neuter", "pregnancy"].includes(route.intent) ? "feed"
        : ["vaccine", "deworm", "ectoparasite", "infectious", "environment", "newpet"].includes(route.intent) ? "prevent" : "triage";
      raw.followup = Boolean(route.followup);
      break;
    }
    default: raw = respondFallback(ctx, text);
  }
  const tDraft = performance.now();
  const finalized = finalize(raw, text);
  const tEnd = performance.now();
  return {
    route, reply: finalized,
    timings: { routeMs: +(tRoute - t0).toFixed(2), draftMs: +(tDraft - tRoute).toFixed(2), retrievalMs: +(tEnd - tDraft).toFixed(2) }
  };
}
