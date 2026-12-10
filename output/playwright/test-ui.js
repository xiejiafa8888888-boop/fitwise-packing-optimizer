const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  });
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1
  });
  const page = await desktop.newPage();
  const consoleErrors = [];
  const pageErrors = [];

  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const appUrl = pathToFileURL(path.resolve(__dirname, "..", "..", "index.html")).href;
  await page.goto(appUrl, { waitUntil: "load" });
  await page.waitForFunction(() => {
    const value = document.getElementById("totalPieces").textContent;
    const mix = document.getElementById("containerMixSummary").textContent;
    return value && value !== "—" && mix && !mix.includes("计算中") && !mix.includes("等待");
  }, { timeout: 15000 });
  await page.waitForTimeout(250);

  const initial = await page.evaluate(() => ({
    title: document.title,
    pieces: document.getElementById("totalPieces").textContent,
    utilization: document.getElementById("utilizationValue").textContent,
    candidates: document.querySelectorAll("#candidateTable tr").length,
    canvasWidth: document.getElementById("packingCanvas").width,
    canvasHeight: document.getElementById("packingCanvas").height,
    containerMix: document.getElementById("containerMixSummary").textContent,
    containersNeeded: document.getElementById("containersNeeded").textContent,
    containerRows: document.querySelectorAll("#containerComparisonTable tr").length,
    cartonVolume: document.getElementById("cartonVolume").textContent,
    logisticsTier: document.getElementById("logisticsTierBadge").textContent,
    dimensionalWeight: document.getElementById("dimWeightValue").textContent,
    chargeableWeight: document.getElementById("chargeableWeightValue").textContent,
    wasteCapacity: document.getElementById("containerWasteCapacity").textContent,
    containerCanvasWidth: document.getElementById("containerCanvas").width,
    pricingRemoved: !document.getElementById("cost") && !document.querySelector("[id^='quote']"),
    visiblePricingText: /报价|运费|柜费|毛利/.test(document.body.innerText),
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1
  }));

  const canvasHasPixels = await page.evaluate(() => {
    const canvas = document.getElementById("packingCanvas");
    const context = canvas.getContext("2d");
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let index = 3; index < data.length; index += 160) {
      if (data[index] !== 0) return true;
    }
    return false;
  });

  const initialDetail = await page.evaluate(() => ({
    title: document.getElementById("containerDetailTitle").textContent,
    mixDetail: document.getElementById("containerMixDetail").textContent
  }));
  await page.evaluate(() => {
    window.__printInvoked = false;
    window.print = () => {
      window.__printInvoked = true;
      window.__printImageState = Array.from(document.querySelectorAll("#printReport img")).map((image) => ({
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight
      }));
    };
  });
  await page.click("#printButton");
  await page.waitForFunction(() => window.__printInvoked === true, null, { timeout: 5000 });
  const printReportReady = await page.evaluate(() => ({
    sheets: document.querySelectorAll("#printReport .print-sheet").length,
    images: document.querySelectorAll("#printReport img").length,
    imageState: window.__printImageState,
    buttonBusy: document.getElementById("printButton").getAttribute("aria-busy")
  }));
  await page.pdf({
    path: path.resolve(__dirname, "print-preview.pdf"),
    printBackground: true,
    preferCSSPageSize: true
  });

  const initialSuggestion = await page.evaluate(() => ({
    dimensions: document.getElementById("customSuggestionDimensions").textContent,
    pieces: document.getElementById("customSuggestionPieces").textContent,
    tier: document.getElementById("customSuggestionTier").textContent,
    delta: document.getElementById("customSuggestionDelta").textContent
  }));
  await page.click('[data-suggestion-profile="standard"]');
  const standardSuggestion = await page.evaluate(() => ({
    badge: document.getElementById("customSuggestionBadge").textContent,
    pieces: document.getElementById("customSuggestionPieces").textContent,
    tier: document.getElementById("customSuggestionTier").textContent
  }));
  await page.click('[data-suggestion-profile="max"]');
  const maxSuggestion = await page.evaluate(() => ({
    badge: document.getElementById("customSuggestionBadge").textContent,
    pieces: document.getElementById("customSuggestionPieces").textContent,
    tier: document.getElementById("customSuggestionTier").textContent
  }));
  await page.click('[data-suggestion-profile="balanced"]');
  await page.click("#applyCustomSuggestion");
  await page.waitForTimeout(1600);
  const appliedSuggestion = await page.evaluate(() => ({
    outerL: document.getElementById("outerL").value,
    outerW: document.getElementById("outerW").value,
    outerH: document.getElementById("outerH").value,
    pieces: document.getElementById("totalPieces").textContent,
    tier: document.getElementById("logisticsTierBadge").textContent
  }));
  await page.click("#loadExampleButton");
  await page.waitForFunction(() => {
    const mix = document.getElementById("containerMixSummary").textContent;
    return document.getElementById("totalPieces").textContent === "26" && mix && !mix.includes("计算中");
  }, { timeout: 15000 });

  await page.fill("#orderQuantityPlanning", "100000");
  await page.waitForTimeout(150);
  const multiContainerState = await page.evaluate(() => ({
    mix: document.getElementById("containerMixSummary").textContent,
    containersNeeded: document.getElementById("containersNeeded").textContent,
    allocationItems: document.querySelectorAll("#containerAllocationList .allocation-item").length,
    hasEllipsis: Boolean(document.querySelector("#containerAllocationList .allocation-ellipsis"))
  }));
  await page.fill("#orderQuantityPlanning", "10000");

  await page.locator('[data-view="top"]').click();
  await page.locator('[data-candidate-index="1"]').click();
  await page.selectOption("#containerType", "40GP");
  await page.waitForFunction(() => {
    const mix = document.getElementById("containerMixSummary").textContent;
    return mix && !mix.includes("计算中");
  }, { timeout: 15000 });
  await page.waitForTimeout(200);

  const interactions = await page.evaluate(() => ({
    activeView: document.querySelector(".view-button[data-view].is-active")?.dataset.view || "",
    currentCandidate: document.querySelector('[data-candidate-index="1"]')?.textContent.trim() || "",
    containerDetailTitle: document.getElementById("containerDetailTitle").textContent,
    blockCount: document.querySelectorAll("#containerBlockList .container-block").length,
    layerCount: document.querySelectorAll("#containerLoadSequence .load-layer-chip").length
  }));

  await page.click("#loadExampleButton");
  await page.waitForTimeout(350);
  await page.fill("#maxWeight", "20");
  await page.waitForFunction(() => document.getElementById("totalPieces").textContent === "16", null, {
    timeout: 5000
  });
  const weightLimitState = await page.evaluate(() => ({
    pieces: document.getElementById("totalPieces").textContent,
    context: document.getElementById("weightContext").textContent,
    badge: document.getElementById("planTypeBadge").textContent,
    logisticsTier: document.getElementById("logisticsTierBadge").textContent
  }));

  await page.fill("#maxWeight", "0");
  await page.waitForFunction(() => document.getElementById("totalPieces").textContent === "26", null, {
    timeout: 5000
  });

  await page.fill("#innerL", "900");
  await page.waitForFunction(() => document.getElementById("solverStatusText").textContent === "无法装入", null, {
    timeout: 5000
  });
  const noFitState = await page.evaluate(() => ({
    pieces: document.getElementById("totalPieces").textContent,
    emptyVisible: !document.getElementById("canvasEmpty").hidden,
    status: document.getElementById("solverStatusText").textContent
  }));

  await page.click("#loadExampleButton");
  await page.waitForFunction(() => document.getElementById("totalPieces").textContent === "26", null, {
    timeout: 5000
  });
  await page.click("#historyButton");
  await page.click("#saveScenarioButton");
  const historyState = await page.evaluate(() => ({
    count: document.querySelectorAll(".history-item").length,
    dialogOpen: document.getElementById("historyDialog").open
  }));
  await page.click("#closeHistoryButton");

  await page.locator('[data-view="iso"]').click();
  await page.waitForTimeout(2400);
  await page.screenshot({
    path: path.resolve(__dirname, "desktop.png"),
    fullPage: true
  });

  await page.selectOption("#unitSelect", "cm");
  await page.waitForTimeout(350);
  const centimeterValue = await page.inputValue("#outerL");
  await page.selectOption("#unitSelect", "mm");
  await page.waitForTimeout(350);

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1
  });
  const mobilePage = await mobile.newPage();
  const mobileErrors = [];
  mobilePage.on("pageerror", (error) => mobileErrors.push(error.message));
  await mobilePage.goto(appUrl, { waitUntil: "load" });
  await mobilePage.waitForFunction(() => {
    const value = document.getElementById("totalPieces").textContent;
    const mix = document.getElementById("containerMixSummary").textContent;
    return value && value !== "—" && mix && !mix.includes("计算中") && !mix.includes("等待");
  }, { timeout: 15000 });
  await mobilePage.waitForTimeout(300);

  const mobileState = await mobilePage.evaluate(() => ({
    pieces: document.getElementById("totalPieces").textContent,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    canvasHeight: document.getElementById("packingCanvas").getBoundingClientRect().height,
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    oversized: Array.from(document.querySelectorAll("body *"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName,
          id: element.id,
          className: typeof element.className === "string" ? element.className : "",
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
          scrollWidth: element.scrollWidth
        };
      })
      .filter((item) => item.right > window.innerWidth + 1 || item.left < -1 || item.width > window.innerWidth + 1)
      .slice(0, 20)
  }));

  await mobilePage.screenshot({
    path: path.resolve(__dirname, "mobile.png"),
    fullPage: true
  });

  await mobilePage.fill("#outerL", "200");
  await mobilePage.fill("#outerW", "150");
  await mobilePage.fill("#outerH", "100");
  await mobilePage.fill("#innerL", "50");
  await mobilePage.fill("#innerW", "40");
  await mobilePage.fill("#innerH", "30");
  await mobilePage.fill("#itemWeight", "0.02");
  await mobilePage.fill("#tareWeight", "0.1");
  await mobilePage.waitForFunction(
    () => document.getElementById("logisticsTierBadge").textContent === "标准件",
    null,
    { timeout: 5000 }
  );
  const standardTierState = await mobilePage.evaluate(() => ({
    pieces: document.getElementById("totalPieces").textContent,
    tier: document.getElementById("logisticsTierBadge").textContent,
    dimensionalWeight: document.getElementById("dimWeightValue").textContent,
    chargeableWeight: document.getElementById("chargeableWeightValue").textContent
  }));

  console.log(JSON.stringify({
    initial,
    initialDetail,
    printReportReady,
    initialSuggestion,
    standardSuggestion,
    maxSuggestion,
    appliedSuggestion,
    multiContainerState,
    canvasHasPixels,
    interactions,
    weightLimitState,
    noFitState,
    historyState,
    centimeterValue,
    mobileState,
    standardTierState,
    consoleErrors,
    pageErrors,
    mobileErrors
  }, null, 2));

  await browser.close();
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
