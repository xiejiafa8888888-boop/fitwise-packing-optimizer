(function initAdmin() {
  "use strict";

  const state = {
    configured: false,
    settings: null,
    plans: [],
    stats: null,
    toastTimer: 0
  };

  const refs = {};
  [
    "authView",
    "appView",
    "authTitle",
    "authCopy",
    "authForm",
    "adminPassword",
    "confirmPasswordGroup",
    "adminPasswordConfirm",
    "authSubmit",
    "authError",
    "plansView",
    "settingsView",
    "plansTable",
    "plansEmpty",
    "recordCount",
    "statPlans",
    "statPieces",
    "statDevices",
    "statLatest",
    "refreshButton",
    "exportButton",
    "logoutButton",
    "saveSettingsButton",
    "defaultSettings",
    "containerSettings",
    "planDialog",
    "planDialogTitle",
    "planDialogContent",
    "closePlanDialog",
    "adminToast"
  ].forEach((id) => {
    refs[id] = document.getElementById(id);
  });

  async function api(route, options = {}) {
    const response = await fetch(route, {
      credentials: "same-origin",
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    const text = await response.text();
    const body = text ? JSON.parse(text) : {};
    if (!response.ok) {
      const error = new Error(body.error || `请求失败 (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return body;
  }

  function showToast(message) {
    clearTimeout(state.toastTimer);
    refs.adminToast.textContent = message;
    refs.adminToast.classList.add("is-visible");
    state.toastTimer = setTimeout(() => {
      refs.adminToast.classList.remove("is-visible");
    }, 2200);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatDate(value) {
    if (!value) return "—";
    return new Date(value).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  async function boot() {
    try {
      const status = await api("/api/admin/status");
      state.configured = status.configured;
      if (!state.configured) {
        configureAuthMode(true);
        return;
      }
      try {
        await api("/api/admin/me");
        await showDashboard();
      } catch {
        configureAuthMode(false);
      }
    } catch (error) {
      refs.authError.textContent = error.message;
    }
  }

  function configureAuthMode(setup) {
    state.configured = !setup;
    refs.authTitle.textContent = setup ? "首次设置管理员密码" : "管理员登录";
    refs.authCopy.textContent = setup
      ? "创建一个仅保存在本机的管理员密码，用于进入方案和参数后台。"
      : "管理方案记录、柜型参数与客户端默认值。";
    refs.authSubmit.textContent = setup ? "创建并进入后台" : "登录后台";
    refs.confirmPasswordGroup.hidden = !setup;
    refs.adminPasswordConfirm.required = setup;
    refs.adminPassword.value = "";
    refs.adminPasswordConfirm.value = "";
    refs.authError.textContent = "";
    refs.adminPassword.focus();
  }

  async function handleAuth(event) {
    event.preventDefault();
    refs.authError.textContent = "";
    const password = refs.adminPassword.value;
    if (!state.configured && password !== refs.adminPasswordConfirm.value) {
      refs.authError.textContent = "两次输入的密码不一致";
      return;
    }
    refs.authSubmit.disabled = true;
    try {
      await api(state.configured ? "/api/admin/login" : "/api/admin/setup", {
        method: "POST",
        body: JSON.stringify({ password })
      });
      await showDashboard();
    } catch (error) {
      refs.authError.textContent = error.message;
    } finally {
      refs.authSubmit.disabled = false;
    }
  }

  async function showDashboard() {
    refs.authView.hidden = true;
    refs.appView.hidden = false;
    await Promise.all([loadPlans(), loadSettings()]);
  }

  async function loadPlans() {
    const [plansResult, statsResult] = await Promise.all([
      api("/api/admin/plans?limit=200"),
      api("/api/admin/stats")
    ]);
    state.plans = plansResult.plans;
    state.stats = statsResult.stats;
    renderPlans();
    renderStats();
  }

  function renderStats() {
    const stats = state.stats;
    refs.statPlans.textContent = String(stats.planCount);
    refs.statPieces.textContent = stats.averagePieces
      ? stats.averagePieces.toFixed(1)
      : "—";
    refs.statDevices.textContent = String(stats.deviceCount);
    refs.statLatest.textContent = stats.latestPlanAt
      ? formatDate(stats.latestPlanAt)
      : "—";
  }

  function planInput(plan, key) {
    return Number(plan.input?.[key]) || 0;
  }

  function renderPlans() {
    refs.recordCount.textContent = `${state.plans.length} 条记录`;
    refs.plansEmpty.hidden = state.plans.length > 0;
    refs.plansTable.innerHTML = state.plans.map((plan) => {
      const outer = [
        planInput(plan, "outerL"),
        planInput(plan, "outerW"),
        planInput(plan, "outerH")
      ].join(" × ");
      return `
        <tr>
          <td class="plan-title">${escapeHtml(plan.title)}</td>
          <td>${escapeHtml(outer || "—")} ${escapeHtml(plan.unit || "")}</td>
          <td class="align-right">${Number(plan.result?.piecesPerCarton) || "—"}</td>
          <td>${escapeHtml(plan.container?.mix || plan.container?.label || "—")}</td>
          <td>${escapeHtml(formatDate(plan.createdAt))}</td>
          <td>
            <div class="row-actions">
              <button type="button" data-plan-action="view" data-plan-id="${plan.id}">查看</button>
              <button type="button" data-plan-action="delete" data-plan-id="${plan.id}">删除</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  async function loadSettings() {
    const result = await api("/api/admin/settings");
    state.settings = result.settings;
    renderSettings();
  }

  const defaultLabels = {
    outerL: "外箱长 L",
    outerW: "外箱宽 W",
    outerH: "外箱高 H",
    innerL: "小箱长 l",
    innerW: "小箱宽 w",
    innerH: "小箱高 h",
    gapInput: "装箱间隙",
    itemWeight: "小箱重量",
    maxWeight: "外箱限重",
    tareWeight: "空箱重量",
    orderQuantityPlanning: "默认订单件数"
  };

  function renderSettings() {
    refs.defaultSettings.innerHTML = Object.entries(defaultLabels).map(([key, label]) => `
      <label class="settings-field">
        <span>${label}</span>
        <input type="number" min="0" step="0.01" data-settings-group="defaults" data-settings-key="${key}"
          value="${escapeHtml(state.settings.defaults[key])}">
      </label>
    `).join("");

    refs.containerSettings.innerHTML = Object.entries(state.settings.containerSpecs).map(([type, spec]) => `
      <article class="settings-card" data-container-card="${type}">
        <h3>${type}</h3>
        <div class="settings-card-fields">
          <label class="settings-field"><span>净长 mm</span><input type="number" data-container-type="${type}" data-container-key="L" value="${spec.dimensions[0]}"></label>
          <label class="settings-field"><span>净宽 mm</span><input type="number" data-container-type="${type}" data-container-key="W" value="${spec.dimensions[1]}"></label>
          <label class="settings-field"><span>净高 mm</span><input type="number" data-container-type="${type}" data-container-key="H" value="${spec.dimensions[2]}"></label>
          <label class="settings-field"><span>容积 CBM</span><input type="number" step="0.1" data-container-type="${type}" data-container-key="volumeCbm" value="${spec.volumeCbm}"></label>
          <label class="settings-field"><span>参考载重 kg</span><input type="number" data-container-type="${type}" data-container-key="payloadKg" value="${spec.payloadKg}"></label>
          <label class="settings-field"><span>柜门宽 mm</span><input type="number" data-container-type="${type}" data-container-key="doorW" value="${spec.door[0]}"></label>
          <label class="settings-field"><span>柜门高 mm</span><input type="number" data-container-type="${type}" data-container-key="doorH" value="${spec.door[1]}"></label>
        </div>
      </article>
    `).join("");
  }

  async function saveSettings() {
    const settings = {
      defaults: { ...state.settings.defaults },
      containerSpecs: { ...state.settings.containerSpecs },
      maxStoredPlans: state.settings.maxStoredPlans
    };
    refs.defaultSettings.querySelectorAll("[data-settings-key]").forEach((input) => {
      settings.defaults[input.dataset.settingsKey] = Number(input.value);
    });
    refs.containerSettings.querySelectorAll("[data-container-type]").forEach((input) => {
      const type = input.dataset.containerType;
      settings.containerSpecs[type] = {
        ...settings.containerSpecs[type],
        dimensions: settings.containerSpecs[type].dimensions.slice(),
        door: settings.containerSpecs[type].door.slice()
      };
      const key = input.dataset.containerKey;
      if (["L", "W", "H"].includes(key)) {
        settings.containerSpecs[type].dimensions[["L", "W", "H"].indexOf(key)] = Number(input.value);
      } else if (key === "doorW") {
        settings.containerSpecs[type].door[0] = Number(input.value);
      } else if (key === "doorH") {
        settings.containerSpecs[type].door[1] = Number(input.value);
      } else {
        settings.containerSpecs[type][key] = Number(input.value);
      }
    });
    refs.saveSettingsButton.disabled = true;
    try {
      const result = await api("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ settings })
      });
      state.settings = result.settings;
      renderSettings();
      showToast("参数配置已保存");
    } catch (error) {
      showToast(error.message);
    } finally {
      refs.saveSettingsButton.disabled = false;
    }
  }

  async function deletePlan(id) {
    if (!window.confirm("确定删除这条方案记录吗？")) return;
    try {
      await api(`/api/admin/plans/${encodeURIComponent(id)}`, { method: "DELETE" });
      await loadPlans();
      showToast("方案已删除");
    } catch (error) {
      showToast(error.message);
    }
  }

  function showPlan(id) {
    const plan = state.plans.find((item) => item.id === id);
    if (!plan) return;
    refs.planDialogTitle.textContent = plan.title;
    refs.planDialogContent.textContent = JSON.stringify(plan, null, 2);
    refs.planDialog.showModal();
  }

  function switchView(view) {
    const plans = view === "plans";
    refs.plansView.hidden = !plans;
    refs.settingsView.hidden = plans;
    document.querySelectorAll("[data-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.view === view);
    });
  }

  refs.authForm.addEventListener("submit", handleAuth);
  refs.plansTable.addEventListener("click", (event) => {
    const button = event.target.closest("[data-plan-action]");
    if (!button) return;
    if (button.dataset.planAction === "delete") {
      deletePlan(button.dataset.planId);
    } else {
      showPlan(button.dataset.planId);
    }
  });
  document.querySelector(".admin-nav").addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (button) switchView(button.dataset.view);
  });
  refs.refreshButton.addEventListener("click", async () => {
    await loadPlans();
    showToast("数据已刷新");
  });
  refs.exportButton.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state.plans, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `fitwise-plans-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  });
  refs.logoutButton.addEventListener("click", async () => {
    await api("/api/admin/logout", { method: "POST" }).catch(() => {});
    location.reload();
  });
  refs.saveSettingsButton.addEventListener("click", saveSettings);
  refs.closePlanDialog.addEventListener("click", () => refs.planDialog.close());
  refs.planDialog.addEventListener("click", (event) => {
    if (event.target === refs.planDialog) refs.planDialog.close();
  });

  boot();
})();
