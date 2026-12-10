const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function inspectViewport(browser, appUrl, viewport, name) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(appUrl, { waitUntil: "load" });
  await page.waitForFunction(() => document.getElementById("totalPieces").textContent !== "—", null, {
    timeout: 15000
  });
  await page.waitForTimeout(300);

  const state = await page.evaluate(() => {
    const size = (selector) => {
      const element = document.querySelector(selector);
      return element ? Number.parseFloat(getComputedStyle(element).fontSize) : 0;
    };
    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      pieces: document.getElementById("totalPieces").textContent,
      fonts: {
        fieldLabel: size(".dimension-grid label > span:first-child"),
        input: size("#outerL"),
        metricNote: size(".metric-card p"),
        tableCell: size("td"),
        suggestionMetric: size(".suggestion-metrics strong"),
        blockDetail: size(".container-block p")
      }
    };
  });

  if (name === "1366" || name === "1280") {
    await page.screenshot({
      path: path.resolve(__dirname, `layout-${name}.png`),
      fullPage: true
    });
  }
  await context.close();
  return { name, ...state, errors };
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  });
  const appUrl = pathToFileURL(path.resolve(__dirname, "..", "..", "index.html")).href;
  try {
    const results = [];
    results.push(await inspectViewport(browser, appUrl, { width: 1440, height: 900 }, "1440"));
    results.push(await inspectViewport(browser, appUrl, { width: 1366, height: 768 }, "1366"));
    results.push(await inspectViewport(browser, appUrl, { width: 1280, height: 720 }, "1280"));
    results.push(await inspectViewport(browser, appUrl, { width: 1024, height: 768 }, "1024"));
    results.push(await inspectViewport(browser, appUrl, { width: 390, height: 844 }, "390"));
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
