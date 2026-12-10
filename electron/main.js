"use strict";

const path = require("node:path");
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const { startServer } = require("../server/index.js");

const APP_ID = "com.fitwise.packing";
let mainWindow = null;
let adminWindow = null;
let backend = null;
let isQuitting = false;

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
});

function secureWebPreferences() {
  return {
    preload: path.join(__dirname, "preload.js"),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
    spellcheck: false,
    devTools: !app.isPackaged
  };
}

function attachNavigationPolicy(window, allowedOrigin) {
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${allowedOrigin}/admin`)) {
      createAdminWindow();
      return { action: "deny" };
    }
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(allowedOrigin)) {
      event.preventDefault();
    }
  });
}

function createMainWindow(baseUrl) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 980,
    minHeight: 720,
    show: false,
    backgroundColor: "#080d10",
    title: "Fitwise 装箱优化器",
    icon: path.join(__dirname, "..", "assets", "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: secureWebPreferences()
  });

  attachNavigationPolicy(mainWindow, baseUrl);
  mainWindow.loadURL(baseUrl).catch((error) => {
    dialog.showErrorBox("Fitwise 启动失败", error.message);
    app.quit();
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("closed", () => {
    mainWindow = null;
    if (!isQuitting) app.quit();
  });
}

function createAdminWindow() {
  if (!backend) return;
  const adminUrl = `${backend.baseUrl}/admin`;
  if (adminWindow && !adminWindow.isDestroyed()) {
    adminWindow.loadURL(adminUrl);
    adminWindow.show();
    adminWindow.focus();
    return;
  }

  adminWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    show: false,
    backgroundColor: "#f2f5f3",
    title: "Fitwise 管理后台",
    icon: path.join(__dirname, "..", "assets", "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: secureWebPreferences()
  });
  attachNavigationPolicy(adminWindow, backend.baseUrl);
  adminWindow.loadURL(adminUrl);
  adminWindow.once("ready-to-show", () => adminWindow.show());
  adminWindow.on("closed", () => {
    adminWindow = null;
  });
}

function buildMenu() {
  const template = [
    {
      label: "文件",
      submenu: [
        {
          label: "打印当前方案",
          accelerator: "CmdOrCtrl+P",
          click: () => {
            if (mainWindow) mainWindow.webContents.executeJavaScript(
              "document.getElementById('printButton')?.click()"
            ).catch(() => {});
          }
        },
        { type: "separator" },
        { role: "quit", label: "退出" }
      ]
    },
    {
      label: "管理",
      submenu: [
        {
          label: "打开管理后台",
          accelerator: "CmdOrCtrl+Shift+A",
          click: () => createAdminWindow()
        }
      ]
    },
    {
      label: "帮助",
      submenu: [
        {
          label: "关于 Fitwise",
          click: () => {
            dialog.showMessageBox({
              type: "info",
              title: "关于 Fitwise",
              message: "Fitwise 装箱优化器",
              detail: `版本 ${app.getVersion()}\n本地数据处理，不上传云端。`,
              buttons: ["确定"]
            });
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle("fitwise:open-admin", () => {
  createAdminWindow();
  return true;
});

ipcMain.handle("fitwise:app-version", () => app.getVersion());

app.whenReady().then(async () => {
  app.setAppUserModelId(APP_ID);
  app.setName("Fitwise 装箱优化器");
  try {
    backend = await startServer({
      host: "127.0.0.1",
      port: 0,
      dataDir: path.join(app.getPath("userData"), "data"),
      appRoot: path.join(__dirname, "..")
    });
    buildMenu();
    createMainWindow(backend.baseUrl);
  } catch (error) {
    dialog.showErrorBox("Fitwise 服务启动失败", error.stack || error.message);
    app.quit();
  }
});

app.on("activate", () => {
  if (!mainWindow && backend) createMainWindow(backend.baseUrl);
});

app.on("before-quit", () => {
  isQuitting = true;
  if (backend) {
    backend.close();
    backend = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
