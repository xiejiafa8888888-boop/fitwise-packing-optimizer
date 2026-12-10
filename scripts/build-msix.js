"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const packageJson = require(path.join(root, "package.json"));
const identityPath = path.join(root, "store", "identity.json");

if (!fs.existsSync(identityPath)) {
  console.error("Missing store/identity.json. Copy store/identity.example.json and fill Partner Center values.");
  process.exit(1);
}

const identity = JSON.parse(fs.readFileSync(identityPath, "utf8"));
for (const key of ["identityName", "publisher", "publisherDisplayName", "displayName"]) {
  if (!identity[key] || String(identity[key]).startsWith("PASTE_")) {
    console.error(`store/identity.json is missing a valid ${key}.`);
    process.exit(1);
  }
}

const config = {
  appId: packageJson.build.appId,
  productName: packageJson.build.productName,
  electronDist: packageJson.build.electronDist,
  artifactName: "Fitwise-${version}-${arch}.${ext}",
  asar: true,
  npmRebuild: false,
  directories: {
    output: "release-msix"
  },
  files: packageJson.build.files,
  win: {
    target: ["appx"],
    icon: "assets/icon.ico",
    requestedExecutionLevel: "asInvoker"
  },
  appx: {
    applicationId: identity.applicationId || "FitwisePacking",
    identityName: identity.identityName,
    publisher: identity.publisher,
    publisherDisplayName: identity.publisherDisplayName,
    displayName: identity.displayName,
    languages: ["zh-CN", "en-US"],
    backgroundColor: "#0b1216",
    showNameOnTiles: true,
    capabilities: ["runFullTrust", "internetClient", "privateNetworkClientServer"],
    minVersion: "10.0.17763.0",
    maxVersionTested: "10.0.26100.0"
  }
};

const configPath = path.join(root, "build", "electron-builder.msix.generated.json");
fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

const builderCli = path.join(root, "node_modules", "electron-builder", "out", "cli", "cli.js");
const args = [
  "--win",
  "appx",
  "--x64",
  "--config",
  configPath
];
const result = spawnSync(process.execPath, [builderCli, ...args], {
  cwd: root,
  stdio: "inherit"
});

process.exit(result.status == null ? 1 : result.status);
