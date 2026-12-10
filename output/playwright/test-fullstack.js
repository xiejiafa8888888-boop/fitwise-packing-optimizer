const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer } = require("../../server/index.js");

async function run() {
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "fitwise-fullstack-"));
  const appRoot = path.resolve(__dirname, "..", "..");
  const server = await startServer({
    host: "127.0.0.1",
    port: 0,
    dataDir,
    appRoot
  });
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 }
    });
    const client = await context.newPage();
    const errors = [];
    client.on("pageerror", (error) => errors.push(error.message));

    await client.goto(server.baseUrl, { waitUntil: "load" });
    await client.waitForFunction(() => (
      document.getElementById("totalPieces").textContent !== "—" &&
      document.getElementById("backendStatus").classList.contains("is-online") &&
      !document.getElementById("containerMixSummary").textContent.includes("计算中")
    ), null, { timeout: 15000 });

    const clientState = await client.evaluate(() => ({
      pieces: document.getElementById("totalPieces").textContent,
      backend: document.getElementById("backendStatus").textContent,
      adminVisible: !document.getElementById("adminButton").hidden,
      containerMix: document.getElementById("containerMixSummary").textContent
    }));

    await client.click("#historyButton");
    await client.click("#saveScenarioButton");
    await client.waitForFunction(() => (
      document.getElementById("toast").textContent.includes("管理后台")
    ), null, { timeout: 5000 });
    await client.click("#closeHistoryButton");

    const plansResponse = await fetch(`${server.baseUrl}/api/admin/plans`);
    if (plansResponse.status !== 401) throw new Error("Admin API should require authentication");

    const admin = await context.newPage();
    admin.on("pageerror", (error) => errors.push(error.message));
    await admin.goto(`${server.baseUrl}/admin`, { waitUntil: "load" });
    await admin.waitForFunction(() => (
      document.getElementById("authSubmit").textContent.includes("创建")
    ));
    await admin.fill("#adminPassword", "fitwise-test-123");
    await admin.fill("#adminPasswordConfirm", "fitwise-test-123");
    await admin.click("#authSubmit");
    await admin.waitForSelector("#appView:not([hidden])", { timeout: 5000 });
    await admin.waitForFunction(() => (
      document.getElementById("statPlans").textContent === "1" &&
      document.querySelectorAll("#plansTable tr").length === 1
    ));

    const adminState = await admin.evaluate(() => ({
      planCount: document.getElementById("statPlans").textContent,
      averagePieces: document.getElementById("statPieces").textContent,
      planRows: document.querySelectorAll("#plansTable tr").length,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      fonts: {
        tableCell: Number.parseFloat(getComputedStyle(document.querySelector("#plansTable td")).fontSize),
        statLabel: Number.parseFloat(getComputedStyle(document.querySelector(".stats-grid span")).fontSize),
        nav: Number.parseFloat(getComputedStyle(document.querySelector(".admin-nav button")).fontSize)
      }
    }));
    await admin.screenshot({
      path: path.resolve(__dirname, "admin-dashboard.png"),
      fullPage: true
    });

    await admin.click('[data-view="settings"]');
    await admin.waitForSelector("#settingsView:not([hidden])");
    const payloadInput = admin.locator('[data-container-type="40HQ"][data-container-key="payloadKg"]');
    await payloadInput.fill("25200");
    await admin.click("#saveSettingsButton");
    await admin.waitForFunction(() => (
      document.getElementById("adminToast").textContent.includes("已保存")
    ));

    const configResponse = await fetch(`${server.baseUrl}/api/config`);
    const config = await configResponse.json();
    if (config.settings.containerSpecs["40HQ"].payloadKg !== 25200) {
      throw new Error("Admin settings were not persisted");
    }

    console.log(JSON.stringify({
      clientState,
      adminState,
      persistedPayloadKg: config.settings.containerSpecs["40HQ"].payloadKg,
      errors
    }, null, 2));
  } finally {
    await browser.close();
    server.close();
    await fs.rm(dataDir, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
