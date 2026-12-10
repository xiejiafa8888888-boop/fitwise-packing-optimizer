const path = require("node:path");
const { _electron: electron } = require("playwright");

async function run() {
  const executablePath = process.env.FITWISE_EXE_PATH
    ? path.resolve(process.env.FITWISE_EXE_PATH)
    : path.resolve(
      __dirname,
      "..",
      "..",
      "node_modules",
      "electron",
      "dist",
      "electron.exe"
    );
  const appRoot = path.resolve(__dirname, "..", "..");
  const electronApp = await electron.launch({
    executablePath,
    args: process.env.FITWISE_EXE_PATH ? [] : [appRoot],
    env: {
      ...process.env,
      ELECTRON_DISABLE_SECURITY_WARNINGS: "1"
    }
  });

  try {
    const main = await electronApp.firstWindow();
    const errors = [];
    main.on("pageerror", (error) => errors.push(error.message));
    await main.waitForFunction(() => (
      document.getElementById("totalPieces").textContent !== "—" &&
      document.getElementById("backendStatus").classList.contains("is-online") &&
      !document.getElementById("adminButton").hidden
    ), null, { timeout: 15000 });

    const state = await main.evaluate(() => ({
      title: document.title,
      pieces: document.getElementById("totalPieces").textContent,
      backend: document.getElementById("backendStatus").textContent,
      desktopApi: Boolean(window.fitwiseDesktop?.isDesktop),
      adminVisible: !document.getElementById("adminButton").hidden
    }));

    const adminWindowPromise = electronApp.waitForEvent("window", { timeout: 10000 });
    await main.click("#adminButton");
    const admin = await adminWindowPromise;
    await admin.waitForLoadState("domcontentloaded");
    await admin.waitForFunction(() => (
      document.getElementById("authTitle").textContent.includes("管理员")
    ));
    const adminTitle = await admin.title();

    console.log(JSON.stringify({
      state,
      adminTitle,
      errors
    }, null, 2));
  } finally {
    await electronApp.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
