"use strict";

const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { startServer } = require("./index.js");

async function request(baseUrl, route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  return { response, body };
}

async function run() {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "fitwise-api-"));
  const testPassword = crypto.randomBytes(24).toString("hex");
  const instance = await startServer({
    host: "127.0.0.1",
    port: 0,
    dataDir,
    appRoot: path.join(__dirname, "..")
  });

  try {
    const health = await request(instance.baseUrl, "/api/health");
    assert.equal(health.response.status, 200);
    assert.equal(health.body.ok, true);

    const status = await request(instance.baseUrl, "/api/admin/status");
    assert.equal(status.body.configured, false);

    const setup = await request(instance.baseUrl, "/api/admin/setup", {
      method: "POST",
      body: JSON.stringify({ password: testPassword })
    });
    assert.equal(setup.response.status, 201);
    const cookie = setup.response.headers.get("set-cookie");
    assert.match(cookie, /fitwise_admin_session=/);

    const adminSettings = await request(instance.baseUrl, "/api/admin/settings", {
      headers: { Cookie: cookie }
    });
    assert.equal(adminSettings.response.status, 200);
    assert.equal(adminSettings.body.settings.containerSpecs["40HQ"].payloadKg, 25500);

    const deviceId = "device_test_12345";
    const createPlan = await request(instance.baseUrl, "/api/plans", {
      method: "POST",
      headers: { "X-Device-Id": deviceId },
      body: JSON.stringify({
        title: "测试方案",
        unit: "mm",
        input: { outerL: 600 },
        result: { piecesPerCarton: 26 },
        container: { mix: "40GP × 1" }
      })
    });
    assert.equal(createPlan.response.status, 201);

    const plans = await request(instance.baseUrl, "/api/plans", {
      headers: { "X-Device-Id": deviceId }
    });
    assert.equal(plans.body.plans.length, 1);

    const adminPlans = await request(instance.baseUrl, "/api/admin/plans", {
      headers: { Cookie: cookie }
    });
    assert.equal(adminPlans.body.plans.length, 1);

    const stats = await request(instance.baseUrl, "/api/admin/stats", {
      headers: { Cookie: cookie }
    });
    assert.equal(stats.body.stats.planCount, 1);
    assert.equal(stats.body.stats.averagePieces, 26);

    console.log(JSON.stringify({
      health: health.body.ok,
      adminConfigured: true,
      planCount: stats.body.stats.planCount,
      averagePieces: stats.body.stats.averagePieces
    }, null, 2));
  } finally {
    instance.close();
    await fs.rm(dataDir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
