"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

function defaultDatabase() {
  return {
    version: 1,
    admin: {
      salt: "",
      passwordHash: ""
    },
    settings: {
      defaults: {
        outerL: 600,
        outerW: 400,
        outerH: 400,
        innerL: 210,
        innerW: 145,
        innerH: 95,
        gapInput: 2,
        itemWeight: 1.2,
        maxWeight: 0,
        tareWeight: 0.8,
        orderQuantityPlanning: 10000
      },
      containerSpecs: {
        "20GP": {
          dimensions: [5898, 2352, 2393],
          volumeCbm: 33.2,
          payloadKg: 28000,
          door: [2340, 2280]
        },
        "40GP": {
          dimensions: [12032, 2352, 2393],
          volumeCbm: 67.7,
          payloadKg: 26500,
          door: [2340, 2280]
        },
        "40HQ": {
          dimensions: [12032, 2352, 2698],
          volumeCbm: 76.4,
          payloadKg: 25500,
          door: [2340, 2585]
        }
      },
      maxStoredPlans: 500
    },
    plans: []
  };
}

function numeric(value, minimum, maximum, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(maximum, Math.max(minimum, parsed));
}

function sanitizeTriplet(value, minimum, maximum, fallback) {
  if (!Array.isArray(value) || value.length !== 3) return fallback.slice();
  return value.map((item, index) => numeric(item, minimum, maximum, fallback[index]));
}

class Store {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.filePath = path.join(dataDir, "fitwise-data.json");
    this.data = defaultDatabase();
    this.writeChain = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      this.data = this.normalizeDatabase(parsed);
    } catch (error) {
      if (error.code !== "ENOENT") {
        const backupPath = `${this.filePath}.corrupt-${Date.now()}`;
        await fs.copyFile(this.filePath, backupPath).catch(() => {});
      }
      this.data = defaultDatabase();
      await this.persist();
    }
    return this;
  }

  normalizeDatabase(input) {
    const base = defaultDatabase();
    const containerSpecs = {};
    Object.entries(base.settings.containerSpecs).forEach(([type, spec]) => {
      const source = input?.settings?.containerSpecs?.[type] || {};
      containerSpecs[type] = {
        dimensions: sanitizeTriplet(source.dimensions, 100, 30000, spec.dimensions),
        volumeCbm: numeric(source.volumeCbm, 1, 1000, spec.volumeCbm),
        payloadKg: numeric(source.payloadKg, 1000, 100000, spec.payloadKg),
        door: sanitizeTriplet(source.door?.length === 2 ? [source.door[0], source.door[1], 1] : [], 100, 10000, [spec.door[0], spec.door[1], 1]).slice(0, 2)
      };
    });

    const defaults = { ...base.settings.defaults };
    Object.keys(defaults).forEach((key) => {
      defaults[key] = numeric(
        input?.settings?.defaults?.[key],
        key.includes("Weight") ? 0 : 0.01,
        100000,
        defaults[key]
      );
    });

    return {
      version: 1,
      admin: {
        salt: typeof input?.admin?.salt === "string" ? input.admin.salt : "",
        passwordHash: typeof input?.admin?.passwordHash === "string"
          ? input.admin.passwordHash
          : ""
      },
      settings: {
        defaults,
        containerSpecs,
        maxStoredPlans: numeric(
          input?.settings?.maxStoredPlans,
          20,
          5000,
          base.settings.maxStoredPlans
        )
      },
      plans: Array.isArray(input?.plans)
        ? input.plans.filter((plan) => plan && plan.id && plan.createdAt).slice(0, 5000)
        : []
    };
  }

  persist() {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeChain = this.writeChain.then(async () => {
      const temporary = `${this.filePath}.${process.pid}.tmp`;
      await fs.writeFile(temporary, snapshot, "utf8");
      await fs.copyFile(temporary, this.filePath);
      await fs.unlink(temporary).catch(() => {});
    });
    return this.writeChain;
  }

  isAdminConfigured() {
    return Boolean(this.data.admin.salt && this.data.admin.passwordHash);
  }

  async setupAdmin(password) {
    if (this.isAdminConfigured()) {
      const error = new Error("管理员密码已经设置");
      error.statusCode = 409;
      throw error;
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    this.data.admin = { salt, passwordHash: hash };
    await this.persist();
  }

  verifyAdminPassword(password) {
    if (!this.isAdminConfigured()) return false;
    const actual = crypto.scryptSync(password, this.data.admin.salt, 64);
    const expected = Buffer.from(this.data.admin.passwordHash, "hex");
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  }

  getSettings() {
    return this.data.settings;
  }

  async updateSettings(settings) {
    const merged = {
      ...this.data,
      settings: {
        ...this.data.settings,
        ...settings
      }
    };
    this.data = this.normalizeDatabase(merged);
    await this.persist();
    return this.data.settings;
  }

  async addPlan(deviceId, payload) {
    const plan = {
      id: crypto.randomUUID(),
      deviceId,
      createdAt: new Date().toISOString(),
      title: String(payload.title || "未命名方案").slice(0, 180),
      unit: String(payload.unit || "mm").slice(0, 8),
      input: payload.input && typeof payload.input === "object" ? payload.input : {},
      result: payload.result && typeof payload.result === "object" ? payload.result : {},
      container: payload.container && typeof payload.container === "object"
        ? payload.container
        : null
    };
    this.data.plans.unshift(plan);
    const limit = this.data.settings.maxStoredPlans;
    if (this.data.plans.length > limit) {
      this.data.plans = this.data.plans.slice(0, limit);
    }
    await this.persist();
    return plan;
  }

  listPlans(deviceId, limit = 100) {
    const normalizedLimit = Math.min(500, Math.max(1, Number(limit) || 100));
    return this.data.plans
      .filter((plan) => !deviceId || plan.deviceId === deviceId)
      .slice(0, normalizedLimit);
  }

  getPlan(id) {
    return this.data.plans.find((plan) => plan.id === id) || null;
  }

  async deletePlan(id, deviceId = null) {
    const index = this.data.plans.findIndex((plan) => (
      plan.id === id && (!deviceId || plan.deviceId === deviceId)
    ));
    if (index < 0) return false;
    this.data.plans.splice(index, 1);
    await this.persist();
    return true;
  }

  stats() {
    const plans = this.data.plans;
    const deviceIds = new Set(plans.map((plan) => plan.deviceId));
    const pieces = plans
      .map((plan) => Number(plan.result?.piecesPerCarton) || 0)
      .filter((value) => value > 0);
    return {
      planCount: plans.length,
      deviceCount: deviceIds.size,
      averagePieces: pieces.length
        ? pieces.reduce((sum, value) => sum + value, 0) / pieces.length
        : 0,
      latestPlanAt: plans[0]?.createdAt || null
    };
  }
}

module.exports = {
  Store,
  defaultDatabase
};
