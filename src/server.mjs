import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handleChat, resetChatSession, getWorkflowConfig, agentConfig, systemPrompt, ApiError } from "./agent.mjs";
import { search, getKnowledgeBase, getRetrievalConfig, getStats, listDocsForUI } from "./retriever.mjs";
import { getMode } from "./llm.mjs";
import { getSessionCount } from "./memory.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// 可选：自动读取项目根目录 .env（不存在则忽略，默认进入演示模式）
try { if (typeof process.loadEnvFile === "function") process.loadEnvFile(path.join(root, ".env")); } catch {}
const publicDir = path.join(root, "public");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";
const VERSION = agentConfig.version;

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};

function securityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
}

function sendJson(res, status, payload) {
  securityHeaders(res);
  const body = JSON.stringify(payload);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32 * 1024) throw new ApiError(413, "请求体过大");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new ApiError(400, "请求体不是合法 JSON"); }
}

function publicConfig() {
  const kb = getKnowledgeBase();
  return {
    agent: { name: agentConfig.name, version: VERSION, role: agentConfig.role, tagline: agentConfig.tagline, model: agentConfig.model, generation: agentConfig.generation, guardrails: agentConfig.guardrails },
    prompt: systemPrompt,
    workflow: getWorkflowConfig(),
    rag: getRetrievalConfig(),
    kb: { base: kb.base, categories: kb.categories, stats: kb.stats, docs: listDocsForUI(), sources: kb.sources },
    mode: { ...getMode(), sessionsInMemory: getSessionCount(), note: getMode().mode === "live" ? "已配置在线模型密钥，健康咨询走在线生成；拒答与急症路由仍由安全规则先行。" : "当前未配置 LLM_API_KEY：使用确定性演示引擎（规则路由 + 私有知识库检索 + 结构化模板）。配置密钥后自动启用在线模型。" }
  };
}

async function apiHandler(req, res, url) {
  const pathname = url.pathname;
  if (req.method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, { ok: true, name: agentConfig.name, version: VERSION, mode: getMode(), kb: getStats(), sessions: getSessionCount(), uptimeSeconds: Math.round(process.uptime()) });
  }
  if (req.method === "GET" && pathname === "/api/config") return sendJson(res, 200, publicConfig());
  if (req.method === "GET" && pathname === "/api/kb/search") {
    const q = (url.searchParams.get("q") || "").slice(0, 240);
    const topK = Math.min(Math.max(Number(url.searchParams.get("topK")) || 6, 1), 12);
    if (!q.trim()) return sendJson(res, 200, { query: "", hits: [], stats: getStats() });
    return sendJson(res, 200, search(q, { topK }));
  }
  if (req.method === "GET" && pathname === "/api/kb/doc") {
    const id = (url.searchParams.get("id") || "").toUpperCase();
    const kb = getKnowledgeBase();
    const doc = kb.docs.find(d => d.id === id);
    if (!doc) return sendJson(res, 404, { error: "未找到该知识文档" });
    return sendJson(res, 200, { ...doc, sourceDetails: doc.refs.map(r => ({ id: r, ...kb.sources[r] })) });
  }
  if (req.method === "POST" && pathname === "/api/chat") {
    const body = await readJson(req);
    const result = await handleChat({ sessionId: body.sessionId, message: body.message, profile: body.profile });
    return sendJson(res, 200, result);
  }
  if (req.method === "POST" && pathname === "/api/session/reset") {
    const body = await readJson(req);
    return sendJson(res, 200, resetChatSession(body.sessionId));
  }
  return sendJson(res, 404, { error: "API 路由不存在" });
}

function serveStatic(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end("Method Not Allowed"); }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end("Bad Request"); }
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.normalize(path.join(publicDir, pathname));
  if (!filePath.startsWith(publicDir + path.sep) && filePath !== publicDir) { res.writeHead(403); return res.end("Forbidden"); }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA fallback for non-file paths
      if (!path.extname(pathname)) {
        const indexFile = path.join(publicDir, "index.html");
        return fs.readFile(indexFile, (e, data) => {
          if (e) { res.writeHead(404); return res.end("Not Found"); }
          securityHeaders(res);
          res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache" });
          res.end(req.method === "HEAD" ? undefined : data);
        });
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not Found");
    }
    const ext = path.extname(filePath).toLowerCase();
    securityHeaders(res);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-store", "Content-Length": stat.size });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, `http://${req.headers.host || "localhost"}`); } catch { res.writeHead(400); return res.end("Bad Request"); }
  if (url.pathname.startsWith("/api/")) {
    try { await apiHandler(req, res, url); }
    catch (err) {
      const status = err instanceof ApiError ? err.status : 500;
      if (status >= 500) console.error("[api-error]", err);
      if (!res.headersSent) sendJson(res, status, { error: err instanceof ApiError ? err.message : "服务暂时不可用，请稍后重试。" });
      else res.end();
    }
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log(`[MiaoCare] ${agentConfig.name} v${VERSION} running at http://localhost:${PORT}`);
  console.log(`[MiaoCare] engine mode: ${getMode().mode} · model: ${getMode().model}`);
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));
