"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("fitwiseDesktop", {
  isDesktop: true,
  openAdmin: () => ipcRenderer.invoke("fitwise:open-admin"),
  getAppVersion: () => ipcRenderer.invoke("fitwise:app-version")
});
