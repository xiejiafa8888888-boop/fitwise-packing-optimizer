"use strict";

const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { Store } = require("./store.js");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};
const PUBLIC_FILES = new Set([
  "/index.html",
  "/app.js",
  "/styles.css",
  "/solver.js",
  "/admin/index.html",
  "/admin/styles.css",
  "/admin/admin.js",
  "/assets/icon.ico",
  "/assets/icon.png",
  "/assets/icon.svg"
]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'"
  ].join("; ")
};

function applySecurityHeaders(response) {
  Object.entries(SECURITY_HEADERS).forEach(([key, value]) => {
    response.setHeader(key, value);
  });
}

function sendJson(response, statusCode, payload, extraHeaders = {}) {
  applySecurityHeaders(response);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  response.end(JSON.stringify(payload));
}

function parseCookies(header) {
  const cookies = {};
  String(header || "").split(";").forEach((part) => {
    const separator = part.indexOf("=");
    if (separator < 0) return;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  });
  return cookies;
}

async function readJsonBody(request, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) {
      const error = new Error("请求内容过大");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch (error) {
    error.statusCode = 400;
    error.message = "JSON 格式不正确";
    throw error;
  }
}

function normalizedDeviceId(value) {
  const deviceId = String(value || "").trim();
  return /^[a-zA-Z0-9_-]{8,100}$/.test(deviceId) ? deviceId : "";
}

function sanitizePlanPayload(body) {
  return {
    title: String(body.title || "未命名方案").slice(0, 180),
    unit: String(body.unit || "mm").slice(0, 8),
    input: body.input && typeof body.input === "object" ? body.input : {},
    result: body.result && typeof body.result === "object" ? body.result : {},
    container: body.container && typeof body.container === "object" ? body.container : null
  };
}

async function serveStatic(request, response, appRoot, pathname) {
  let relativePath = pathname;
  if (relativePath === "/" || relativePath === "") relativePath = "/index.html";
  if (relativePath === "/admin" || relativePath === "/admin/") {
    relativePath = "/admin/index.html";
  }

  let decoded;
  try {
    decoded = decodeURIComponent(relativePath);
  } catch {
    sendJson(response, 400, { error: "路径格式不正确" });
    return;
  }

  if (!PUBLIC_FILES.has(decoded)) {
    sendJson(response, 404, { error: "页面不存在" });
    return;
  }

  const filePath = path.resolve(appRoot, `.${decoded}`);
  const normalizedRoot = path.resolve(appRoot) + path.sep;
  if (!filePath.startsWith(normalizedRoot)) {
    sendJson(response, 403, { error: "禁止访问" });
    return;
  }

  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) throw Object.assign(new Error("Not found"), { code: "ENOENT" });
    applySecurityHeaders(response);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": "no-cache"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    fs.createReadStream(filePath).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT") {
      sendJson(response, 404, { error: "页面不存在" });
    } else {
      sendJson(response, 500, { error: "读取页面失败" });
    }
  }
}

async function startServer(options = {}) {
  const host = options.host || "127.0.0.1";
  const port = Number.isInteger(options.port) ? options.port : 38917;
  const appRoot = path.resolve(options.appRoot || path.join(__dirname, ".."));
  const dataDir = path.resolve(options.dataDir || path.join(os.homedir(), ".fitwise", "data"));
  const store = await new Store(dataDir).init();
  const sessions = new Map();
  const loginAttempts = new Map();
  const sessionCookie = "fitwise_admin_session";
  const sessionDurationMs = 12 * 60 * 60 * 1000;

  function createSession() {
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, Date.now() + sessionDurationMs);
    return token;
  }

  function getSession(request) {
    const token = parseCookies(request.headers.cookie)[sessionCookie];
    if (!token) return null;
    const expires = sessions.get(token);
    if (!expires || expires <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    sessions.set(token, Date.now() + sessionDurationMs);
    return token;
  }

  function requireAdmin(request, response) {
    if (getSession(request)) return true;
    sendJson(response, 401, { error: "需要管理员登录" });
    return false;
  }

  function sessionHeaders(token) {
    return {
      "Set-Cookie": `${sessionCookie}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`
    };
  }

  function checkLoginRate(remoteAddress) {
    const now = Date.now();
    const current = loginAttempts.get(remoteAddress);
    if (!current || current.resetAt <= now) {
      loginAttempts.set(remoteAddress, { count: 1, resetAt: now + 60_000 });
      return true;
    }
    current.count += 1;
    return current.count <= 10;
  }

  const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    const pathname = requestUrl.pathname;

    try {
      if (!pathname.startsWith("/api/")) {
        if (request.method !== "GET" && request.method !== "HEAD") {
          sendJson(response, 405, { error: "Method not allowed" });
          return;
        }
        await serveStatic(request, response, appRoot, pathname);
        return;
      }

      if (request.method === "GET" && pathname === "/api/health") {
        sendJson(response, 200, {
          ok: true,
          name: "Fitwise local service",
          version: 1
        });
        return;
      }

      if (request.method === "GET" && pathname === "/api/config") {
        sendJson(response, 200, { settings: store.getSettings() });
        return;
      }

      if (request.method === "GET" && pathname === "/api/admin/status") {
        sendJson(response, 200, { configured: store.isAdminConfigured() });
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/setup") {
        if (!checkLoginRate(request.socket.remoteAddress || "local")) {
          sendJson(response, 429, { error: "尝试次数过多，请稍后再试" });
          return;
        }
        const body = await readJsonBody(request);
        const password = String(body.password || "");
        if (password.length < 8 || password.length > 128) {
          sendJson(response, 400, { error: "管理员密码需为 8-128 个字符" });
          return;
        }
        await store.setupAdmin(password);
        const token = createSession();
        sendJson(response, 201, { ok: true }, sessionHeaders(token));
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/login") {
        if (!checkLoginRate(request.socket.remoteAddress || "local")) {
          sendJson(response, 429, { error: "尝试次数过多，请稍后再试" });
          return;
        }
        const body = await readJsonBody(request);
        if (!store.verifyAdminPassword(String(body.password || ""))) {
          sendJson(response, 401, { error: "管理员密码不正确" });
          return;
        }
        const token = createSession();
        sendJson(response, 200, { ok: true }, sessionHeaders(token));
        return;
      }

      if (request.method === "POST" && pathname === "/api/admin/logout") {
        const token = getSession(request);
        if (token) sessions.delete(token);
        sendJson(response, 200, { ok: true }, {
          "Set-Cookie": `${sessionCookie}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`
        });
        return;
      }

      if (request.method === "GET" && pathname === "/api/admin/me") {
        if (!requireAdmin(request, response)) return;
        sendJson(response, 200, { authenticated: true });
        return;
      }

      if (request.method === "GET" && pathname === "/api/admin/settings") {
        if (!requireAdmin(request, response)) return;
        sendJson(response, 200, { settings: store.getSettings() });
        return;
      }

      if (request.method === "PUT" && pathname === "/api/admin/settings") {
        if (!requireAdmin(request, response)) return;
        const body = await readJsonBody(request);
        const settings = await store.updateSettings(body.settings || body);
        sendJson(response, 200, { settings });
        return;
      }

      if (request.method === "GET" && pathname === "/api/admin/stats") {
        if (!requireAdmin(request, response)) return;
        sendJson(response, 200, { stats: store.stats() });
        return;
      }

      if (request.method === "GET" && pathname === "/api/admin/plans") {
        if (!requireAdmin(request, response)) return;
        const limit = requestUrl.searchParams.get("limit");
        sendJson(response, 200, { plans: store.listPlans(null, limit) });
        return;
      }

      if (request.method === "DELETE" && pathname.startsWith("/api/admin/plans/")) {
        if (!requireAdmin(request, response)) return;
        const id = pathname.slice("/api/admin/plans/".length);
        const deleted = await store.deletePlan(id);
        sendJson(response, deleted ? 200 : 404, { ok: deleted });
        return;
      }

      if (request.method === "GET" && pathname === "/api/plans") {
        const deviceId = normalizedDeviceId(request.headers["x-device-id"]);
        if (!deviceId) {
          sendJson(response, 400, { error: "缺少有效设备标识" });
          return;
        }
        sendJson(response, 200, {
          plans: store.listPlans(deviceId, requestUrl.searchParams.get("limit"))
        });
        return;
      }

      if (request.method === "POST" && pathname === "/api/plans") {
        const deviceId = normalizedDeviceId(request.headers["x-device-id"]);
        if (!deviceId) {
          sendJson(response, 400, { error: "缺少有效设备标识" });
          return;
        }
        const body = await readJsonBody(request);
        const plan = await store.addPlan(deviceId, sanitizePlanPayload(body));
        sendJson(response, 201, { plan });
        return;
      }

      if (request.method === "DELETE" && pathname.startsWith("/api/plans/")) {
        const deviceId = normalizedDeviceId(request.headers["x-device-id"]);
        if (!deviceId) {
          sendJson(response, 400, { error: "缺少有效设备标识" });
          return;
        }
        const id = pathname.slice("/api/plans/".length);
        const deleted = await store.deletePlan(id, deviceId);
        sendJson(response, deleted ? 200 : 404, { ok: deleted });
        return;
      }

      sendJson(response, 404, { error: "接口不存在" });
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.statusCode ? error.message : "服务器内部错误"
      });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });

  const actualPort = server.address().port;
  const baseUrl = `http://${host}:${actualPort}`;

  return {
    server,
    store,
    baseUrl,
    port: actualPort,
    close() {
      sessions.clear();
      server.close();
    }
  };
}

if (require.main === module) {
  const host = process.env.FITWISE_HOST || "127.0.0.1";
  const port = Number(process.env.FITWISE_PORT || 38917);
  const dataDir = process.env.FITWISE_DATA_DIR || path.join(os.homedir(), ".fitwise", "data");
  startServer({ host, port, dataDir, appRoot: path.join(__dirname, "..") })
    .then((instance) => {
      console.log(`Fitwise server: ${instance.baseUrl}`);
      console.log(`Admin: ${instance.baseUrl}/admin`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}

module.exports = {
  startServer
};
