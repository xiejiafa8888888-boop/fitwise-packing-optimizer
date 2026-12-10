const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function run() {
  const outputDir = path.resolve(__dirname, "..", "store-assets");
  await fs.mkdir(outputDir, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  });
  const appUrl = pathToFileURL(path.resolve(__dirname, "..", "..", "index.html")).href;

  for (const viewport of [
    { width: 1366, height: 768, name: "fitwise-main-1366x768.png" },
    { width: 1920, height: 1080, name: "fitwise-main-1920x1080.png" }
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto(appUrl, { waitUntil: "load" });
    await page.waitForFunction(() => document.getElementById("totalPieces").textContent !== "—");
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(outputDir, viewport.name)
    });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.goto(appUrl, { waitUntil: "load" });
  await page.waitForFunction(() => document.getElementById("totalPieces").textContent !== "—");
  await page.locator("#container").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(outputDir, "fitwise-container-1920x1080.png")
  });
  await context.close();
  await browser.close();
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
