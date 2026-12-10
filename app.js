(function initPackingApp() {
  "use strict";

  const Solver = window.PackingSolver;
  const UNIT_FACTORS = {
    mm: 1,
    cm: 10,
    in: 25.4
  };
  const CONTAINER_SPECS = {
    "20GP": {
      label: "20GP",
      dimensions: [5898, 2352, 2393],
      volumeCbm: 33.2,
      payloadKg: 28000,
      door: [2340, 2280]
    },
    "40GP": {
      label: "40GP",
      dimensions: [12032, 2352, 2393],
      volumeCbm: 67.7,
      payloadKg: 26500,
      door: [2340, 2280]
    },
    "40HQ": {
      label: "40HQ",
      dimensions: [12032, 2352, 2698],
      volumeCbm: 76.4,
      payloadKg: 25500,
      door: [2340, 2585]
    }
  };
  const DIMENSION_FIELDS = ["outerL", "outerW", "outerH", "innerL", "innerW", "innerH", "gapInput"];
  const ORIENTATION_COLORS = ["#c9f45a", "#65d9d0", "#ffb45c", "#77aaff", "#ff8da7", "#b49cff"];
  // Amazon US 2026 size tiers (effective through 2027-01-14); dimensional divisor /6000 is user-defined.
  const LOGISTICS_REFERENCE = {
    dimensionalDivisor: 6000,
    inchToCm: 2.54,
    poundToKg: 0.45359237,
    standard: {
      maxWeightLb: 20,
      maxLongestIn: 18,
      maxMedianIn: 14,
      maxShortestIn: 8
    },
    smallBulky: {
      maxWeightLb: 50,
      maxLongestIn: 37,
      maxMedianIn: 28,
      maxShortestIn: 20,
      maxLengthPlusGirthIn: 130
    },
    largeBulky: {
      maxWeightLb: 50,
      maxLongestIn: 59,
      maxMedianIn: 33,
      maxShortestIn: 33,
      maxLengthPlusGirthIn: 130
    }
  };
  const CARTON_SUGGESTION_CONFIG = {
    buildAllowanceMm: 5,
    maxCandidatePieces: 300,
    profiles: {
      standard: {
        label: "标准件优先",
        maxShippingWeightLb: 20,
        maxAxisIn: 18,
        acceptedTiers: ["standard"]
      },
      balanced: {
        label: "均衡推荐",
        maxShippingWeightLb: 50,
        maxAxisIn: 59,
        acceptedTiers: ["standard", "bulky"]
      },
      max: {
        label: "极限装载",
        maxShippingWeightLb: 150,
        maxAxisIn: 96,
        acceptedTiers: ["standard", "bulky", "oversize"]
      }
    }
  };
  const DEFAULT_STATE = {
    unit: "mm",
    values: {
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
    rotationMode: "full"
  };

  const refs = {};
  [
    "unitSelect",
    "outerL",
    "outerW",
    "outerH",
    "innerL",
    "innerW",
    "innerH",
    "gapInput",
    "itemWeight",
    "maxWeight",
    "tareWeight",
    "rotationMode",
    "orderQuantityPlanning",
    "solverStatus",
    "solverStatusText",
    "totalPieces",
    "piecesContext",
    "utilizationGrade",
    "utilizationValue",
    "utilizationBar",
    "voidContext",
    "grossWeight",
    "weightContext",
    "cartonVolume",
    "cartonVolumeContext",
    "logisticsAlert",
    "logisticsTierBadge",
    "logisticsTierTitle",
    "logisticsTierReason",
    "dimWeightValue",
    "chargeableWeightValue",
    "lengthGirthValue",
    "customSuggestionBadge",
    "customSuggestionTabs",
    "customSuggestionDimensions",
    "customSuggestionAllowance",
    "customSuggestionPieces",
    "customSuggestionGross",
    "customSuggestionDimWeight",
    "customSuggestionTier",
    "customSuggestionReason",
    "customSuggestionDelta",
    "applyCustomSuggestion",
    "arrangementSummary",
    "packingCanvas",
    "canvasShell",
    "canvasHint",
    "canvasEmpty",
    "orientationLegend",
    "planTypeBadge",
    "planBreakdown",
    "dimensionFit",
    "recommendations",
    "candidateTable",
    "loadExampleButton",
    "resetButton",
    "resetViewButton",
    "printButton",
    "downloadButton",
    "historyButton",
    "adminButton",
    "historyDialog",
    "closeHistoryButton",
    "saveScenarioButton",
    "historyList",
    "printReport",
    "containerType",
    "containersNeeded",
    "containerMixSummary",
    "containerMixDetail",
    "containerWasteCapacity",
    "containerLoadedCbm",
    "containerRecommendationRule",
    "containerAllocationSummary",
    "containerAllocationList",
    "containerComparisonTable",
    "containerCanvas",
    "containerCanvasHint",
    "containerLegend",
    "containerDetailTitle",
    "containerDetailSummary",
    "containerLoadSequence",
    "containerBlockList",
    "containerPlanBadge",
    "containerNoteTitle",
    "containerNoteText",
    "footerUnit",
    "backendStatus",
    "toast"
  ].forEach((id) => {
    refs[id] = document.getElementById(id);
  });

  const state = {
    unit: "mm",
    rotationMode: "full",
    params: null,
    solverResult: null,
    candidates: [],
    activeCandidateIndex: 0,
    colorMap: {},
    weightCap: Infinity,
    weightLimited: false,
    containerPlans: null,
    containerMix: null,
    containerColorMap: {},
    logisticsProfile: null,
    cartonSuggestions: null,
    cartonSuggestionProfile: "balanced",
    backendOnline: false,
    backendSettings: null,
    deviceId: "",
    containerSelectionManual: false,
    lastCalculationMs: 0,
    view: {
      yaw: -0.68,
      pitch: 0.58,
      zoom: 1
    },
    visual: {
      boxes: [],
      truncated: false,
      shown: 0,
      targetCount: 0
    },
    containerView: {
      yaw: -0.72,
      pitch: 0.5,
      zoom: 1
    },
    containerVisual: {
      boxes: [],
      truncated: false,
      shown: 0,
      targetCount: 0
    }
  };

  const canvas = refs.packingCanvas;
  const context = canvas.getContext("2d");
  const containerCanvas = refs.containerCanvas;
  const containerContext = containerCanvas.getContext("2d");
  let calculationTimer = 0;
  let calculationToken = 0;
  let containerTimer = 0;
  let toastTimer = 0;
  let printWarmupTimer = 0;
  let dragState = null;
  let containerDragState = null;
  let renderFrame = 0;
  let containerRenderFrame = 0;

  function numberValue(input) {
    const value = Number.parseFloat(String(input.value).replace(",", "."));
    return Number.isFinite(value) ? value : 0;
  }

  function toMillimeters(value) {
    return value * UNIT_FACTORS[state.unit];
  }

  function fromMillimeters(value) {
    return value / UNIT_FACTORS[state.unit];
  }

  function roundForDisplay(value, decimals) {
    const rounded = Number(value.toFixed(decimals));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function editableDimension(valueMm) {
    const decimals = state.unit === "mm" ? 2 : state.unit === "cm" ? 3 : 4;
    return String(roundForDisplay(fromMillimeters(valueMm), decimals));
  }

  function formatNumber(value, maximumFractionDigits) {
    const digits = maximumFractionDigits == null ? 0 : maximumFractionDigits;
    return Number(value || 0).toLocaleString("zh-CN", {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0
    });
  }

  function formatLength(valueMm, digits) {
    const converted = fromMillimeters(valueMm);
    return `${formatNumber(converted, digits == null ? (state.unit === "mm" ? 0 : 1) : digits)} ${state.unit}`;
  }

  function formatPercent(value) {
    return `${formatNumber(value * 100, 1)}%`;
  }

  function calculateLogisticsProfile(outerMillimeters, actualWeightKg) {
    const dimensionsCm = outerMillimeters
      .map((value) => value / 10)
      .sort((first, second) => first - second);
    const [shortestCm, medianCm, longestCm] = dimensionsCm;
    const dimensionalWeightKg = (
      shortestCm * medianCm * longestCm / LOGISTICS_REFERENCE.dimensionalDivisor
    );
    const chargeableWeightKg = Math.max(
      Math.max(0, Number(actualWeightKg) || 0),
      dimensionalWeightKg
    );
    const chargeableWeightLb = chargeableWeightKg / LOGISTICS_REFERENCE.poundToKg;
    const girthCm = 2 * (medianCm + shortestCm);
    const lengthPlusGirthCm = longestCm + girthCm;
    const dimensionsIn = dimensionsCm.map((value) => value / LOGISTICS_REFERENCE.inchToCm);
    const [shortestIn, medianIn, longestIn] = dimensionsIn;
    const lengthPlusGirthIn = lengthPlusGirthCm / LOGISTICS_REFERENCE.inchToCm;
    const reference = LOGISTICS_REFERENCE;
    const standard = (
      chargeableWeightLb <= reference.standard.maxWeightLb &&
      longestIn <= reference.standard.maxLongestIn &&
      medianIn <= reference.standard.maxMedianIn &&
      shortestIn <= reference.standard.maxShortestIn
    );
    const smallBulky = (
      chargeableWeightLb <= reference.smallBulky.maxWeightLb &&
      longestIn <= reference.smallBulky.maxLongestIn &&
      medianIn <= reference.smallBulky.maxMedianIn &&
      shortestIn <= reference.smallBulky.maxShortestIn &&
      lengthPlusGirthIn <= reference.smallBulky.maxLengthPlusGirthIn
    );
    const largeBulky = (
      chargeableWeightLb <= reference.largeBulky.maxWeightLb &&
      longestIn <= reference.largeBulky.maxLongestIn &&
      medianIn <= reference.largeBulky.maxMedianIn &&
      shortestIn <= reference.largeBulky.maxShortestIn &&
      lengthPlusGirthIn <= reference.largeBulky.maxLengthPlusGirthIn
    );

    let tier = "oversize";
    let label = "超大件";
    let referenceLabel = "Extra-large";
    let triggers = [];

    if (standard) {
      tier = "standard";
      label = "标准件";
      referenceLabel = "Standard-size";
    } else if (smallBulky || largeBulky) {
      tier = "bulky";
      label = "大件";
      referenceLabel = smallBulky ? "Small bulky" : "Large bulky";
    } else {
      if (chargeableWeightLb > reference.largeBulky.maxWeightLb) {
        triggers.push(`计费重 ${formatNumber(chargeableWeightLb, 1)} lb 超过 50 lb`);
      }
      if (longestIn > reference.largeBulky.maxLongestIn) {
        triggers.push(`最长边 ${formatNumber(longestIn, 1)} in 超过 59 in`);
      }
      if (medianIn > reference.largeBulky.maxMedianIn) {
        triggers.push(`次长边 ${formatNumber(medianIn, 1)} in 超过 33 in`);
      }
      if (shortestIn > reference.largeBulky.maxShortestIn) {
        triggers.push(`最短边 ${formatNumber(shortestIn, 1)} in 超过 33 in`);
      }
      if (lengthPlusGirthIn > reference.largeBulky.maxLengthPlusGirthIn) {
        triggers.push(`长 + 周长 ${formatNumber(lengthPlusGirthIn, 1)} in 超过 130 in`);
      }
    }

    if (!standard && tier !== "oversize") {
      if (chargeableWeightLb > reference.standard.maxWeightLb) {
        triggers.push(`计费重 ${formatNumber(chargeableWeightLb, 1)} lb 超过标准件 20 lb`);
      }
      if (longestIn > reference.standard.maxLongestIn) {
        triggers.push(`最长边 ${formatNumber(longestIn, 1)} in 超过标准件 18 in`);
      }
      if (medianIn > reference.standard.maxMedianIn) {
        triggers.push(`次长边 ${formatNumber(medianIn, 1)} in 超过标准件 14 in`);
      }
      if (shortestIn > reference.standard.maxShortestIn) {
        triggers.push(`最短边 ${formatNumber(shortestIn, 1)} in 超过标准件 8 in`);
      }
    }

    return {
      tier,
      label,
      referenceLabel,
      dimensionalWeightKg,
      chargeableWeightKg,
      chargeableWeightLb,
      actualWeightKg: Math.max(0, Number(actualWeightKg) || 0),
      dimensionsCm: {
        shortest: shortestCm,
        median: medianCm,
        longest: longestCm
      },
      girthCm,
      lengthPlusGirthCm,
      lengthPlusGirthIn,
      reason: triggers.length > 0
        ? `${triggers.slice(0, 2).join("；")}。`
        : standard
          ? "满足标准件尺寸与重量参考范围。"
          : "超出标准件参考范围，但仍在 bulky 尺寸范围内。"
    };
  }

  function generateCartonSuggestions(params) {
    const orientations = Solver.createOrientations(params.inner, params.rotationMode);
    const suggestions = {};
    const innerVolume = params.inner[0] * params.inner[1] * params.inner[2];
    const userWeightCapKg = params.maxWeight > 0 ? params.maxWeight : Infinity;
    const tierRank = {
      standard: 0,
      bulky: 1,
      oversize: 2
    };

    function isBetterSuggestion(candidate, current) {
      if (!current) return true;
      if (candidate.count !== current.count) return candidate.count > current.count;
      if (tierRank[candidate.logistics.tier] !== tierRank[current.logistics.tier]) {
        return tierRank[candidate.logistics.tier] < tierRank[current.logistics.tier];
      }
      if (
        Math.abs(candidate.logistics.dimensionalWeightKg - current.logistics.dimensionalWeightKg) >
        1e-6
      ) {
        return (
          candidate.logistics.dimensionalWeightKg <
          current.logistics.dimensionalWeightKg
        );
      }
      if (Math.abs(candidate.outerVolumeM3 - current.outerVolumeM3) > 1e-9) {
        return candidate.outerVolumeM3 < current.outerVolumeM3;
      }
      return Math.max(...candidate.outer) < Math.max(...current.outer);
    }

    Object.entries(CARTON_SUGGESTION_CONFIG.profiles).forEach(([profileKey, profile]) => {
      const profileWeightCapKg = profile.maxShippingWeightLb * LOGISTICS_REFERENCE.poundToKg;
      const effectiveWeightCapKg = Math.min(userWeightCapKg, profileWeightCapKg);
      const maxPiecesByWeight = params.itemWeight > 0
        ? Math.max(
          0,
          Math.floor(
            (effectiveWeightCapKg - params.tareWeight + 1e-9) / params.itemWeight
          )
        )
        : CARTON_SUGGESTION_CONFIG.maxCandidatePieces;
      const maxPieces = Math.min(
        CARTON_SUGGESTION_CONFIG.maxCandidatePieces,
        maxPiecesByWeight
      );

      if (maxPieces <= 0) {
        suggestions[profileKey] = null;
        return;
      }

      let best = null;
      const maximumAxisMm = profile.maxAxisIn * LOGISTICS_REFERENCE.inchToCm * 10;

      orientations.forEach((orientation) => {
        const steps = orientation.dimensions.map(
          (value) => value + params.gap
        );
        const maximumCounts = steps.map((step) => Math.min(
          300,
          maxPieces,
          Math.floor(
            (
              maximumAxisMm -
              CARTON_SUGGESTION_CONFIG.buildAllowanceMm +
              params.gap +
              1e-9
            ) / step
          )
        ));

        for (let countX = 1; countX <= maximumCounts[0]; countX += 1) {
          for (let countY = 1; countY <= maximumCounts[1]; countY += 1) {
            const baseCount = countX * countY;
            if (baseCount > maxPieces) break;
            const maximumCountZ = Math.min(
              maximumCounts[2],
              Math.floor(maxPieces / baseCount)
            );
            if (maximumCountZ < 1) continue;

            function buildCandidate(countZ) {
              const counts = [countX, countY, countZ];
              const outer = counts.map((count, axis) => (
                count * steps[axis] -
                params.gap +
                CARTON_SUGGESTION_CONFIG.buildAllowanceMm
              ));
              const count = counts[0] * counts[1] * counts[2];
              const grossWeight = (
                count * params.itemWeight +
                params.tareWeight
              );
              if (grossWeight > userWeightCapKg + 1e-7) return null;

              const logistics = calculateLogisticsProfile(outer, grossWeight);
              if (profileKey === "max") {
                const [shortestCm, medianCm, longestCm] = [
                  logistics.dimensionsCm.shortest,
                  logistics.dimensionsCm.median,
                  logistics.dimensionsCm.longest
                ];
                if (
                  logistics.chargeableWeightLb > profile.maxShippingWeightLb + 1e-7 ||
                  longestCm / LOGISTICS_REFERENCE.inchToCm > profile.maxAxisIn ||
                  medianCm / LOGISTICS_REFERENCE.inchToCm > 33 ||
                  shortestCm / LOGISTICS_REFERENCE.inchToCm > 33 ||
                  logistics.lengthPlusGirthIn > 130
                ) {
                  return null;
                }
              } else if (!profile.acceptedTiers.includes(logistics.tier)) {
                return null;
              }

              const outerVolumeM3 = (
                outer[0] * outer[1] * outer[2] / 1e9
              );
              return {
                profileKey,
                profileLabel: profile.label,
                outer,
                counts,
                orientation,
                count,
                grossWeight,
                logistics,
                outerVolumeM3,
                utilization: outerVolumeM3 > 0
                  ? count * innerVolume / 1e9 / outerVolumeM3
                  : 0,
                buildAllowanceMm: CARTON_SUGGESTION_CONFIG.buildAllowanceMm
              };
            }

            let low = 1;
            let high = maximumCountZ;
            let validCountZ = 0;
            let validCandidate = null;
            while (low <= high) {
              const middle = Math.floor((low + high) / 2);
              const candidate = buildCandidate(middle);
              if (candidate) {
                validCountZ = middle;
                validCandidate = candidate;
                low = middle + 1;
              } else {
                high = middle - 1;
              }
            }

            if (validCountZ > 0 && isBetterSuggestion(validCandidate, best)) {
              best = validCandidate;
            }
          }
        }
      });

      if (best) {
        const currentWeightText = `${formatNumber(best.grossWeight, 2)} kg`;
        const currentDimText = `${formatNumber(best.logistics.dimensionalWeightKg, 2)} kg`;
        best.reason = profileKey === "standard"
          ? `在标准件尺寸和 20 lb 计费重参考范围内最大化件数；当前建议总重 ${currentWeightText}，材积重 ${currentDimText}。`
          : profileKey === "balanced"
            ? `优先避免超大件，在 bulky / 50 lb 参考范围内最大化件数；当前建议总重 ${currentWeightText}，材积重 ${currentDimText}。`
            : `在 150 lb、96 in 最长边及 130 in 长加周长的参考上限内最大化件数；请将结果视为极限参考。`;
      }
      suggestions[profileKey] = best;
    });

    return suggestions;
  }

  function selectedRotationMode() {
    const selected = refs.rotationMode.querySelector('input[name="rotation"]:checked');
    return selected ? selected.value : "full";
  }

  function getDeviceId() {
    if (state.deviceId) return state.deviceId;
    let deviceId = localStorage.getItem("fitwise-device-id");
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(deviceId || "")) {
      const randomPart = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replaceAll("-", "")
        : `${Date.now()}${Math.random().toString(16).slice(2)}`;
      deviceId = `device_${randomPart}`;
      localStorage.setItem("fitwise-device-id", deviceId);
    }
    state.deviceId = deviceId;
    return deviceId;
  }

  async function backendRequest(route, options = {}) {
    const response = await fetch(route, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-Device-Id": getDeviceId(),
        ...(options.headers || {})
      }
    });
    const text = await response.text();
    const body = text ? JSON.parse(text) : {};
    if (!response.ok) {
      throw new Error(body.error || `本地服务请求失败 (${response.status})`);
    }
    return body;
  }

  function setBackendStatus(online, label) {
    state.backendOnline = online;
    refs.backendStatus.classList.toggle("is-online", online);
    refs.backendStatus.innerHTML = `<i></i>${label}`;
    refs.adminButton.hidden = !online;
  }

  function applyBackendSettings(settings) {
    if (!settings || typeof settings !== "object") return;
    state.backendSettings = settings;

    if (settings.containerSpecs) {
      Object.entries(settings.containerSpecs).forEach(([type, spec]) => {
        if (!CONTAINER_SPECS[type] || !spec) return;
        CONTAINER_SPECS[type] = {
          ...CONTAINER_SPECS[type],
          dimensions: Array.isArray(spec.dimensions)
            ? spec.dimensions.map(Number)
            : CONTAINER_SPECS[type].dimensions,
          door: Array.isArray(spec.door)
            ? spec.door.map(Number)
            : CONTAINER_SPECS[type].door,
          volumeCbm: Number(spec.volumeCbm) || CONTAINER_SPECS[type].volumeCbm,
          payloadKg: Number(spec.payloadKg) || CONTAINER_SPECS[type].payloadKg
        };
      });
    }

    if (settings.defaults && typeof settings.defaults === "object") {
      Object.entries(settings.defaults).forEach(([key, value]) => {
        if (Object.hasOwn(DEFAULT_STATE.values, key)) {
          DEFAULT_STATE.values[key] = value;
        }
      });
      const defaultsApplied = localStorage.getItem("fitwise-backend-defaults-applied");
      if (!defaultsApplied) {
        Object.entries(settings.defaults).forEach(([key, value]) => {
          if (refs[key]) refs[key].value = value;
        });
        localStorage.setItem("fitwise-backend-defaults-applied", "1");
        updateUnitLabels();
        scheduleCalculation(20);
      }
    }
  }

  async function initializeBackend() {
    if (!["http:", "https:"].includes(location.protocol)) {
      setBackendStatus(false, "离线模式");
      return;
    }
    try {
      await backendRequest("/api/health");
      const config = await backendRequest("/api/config");
      applyBackendSettings(config.settings);
      setBackendStatus(true, "本地服务已连接");
    } catch {
      setBackendStatus(false, "离线模式");
    }
  }

  async function openAdminConsole() {
    if (window.fitwiseDesktop?.openAdmin) {
      await window.fitwiseDesktop.openAdmin();
      return;
    }
    if (state.backendOnline) {
      window.open("/admin", "_blank", "noopener");
    }
  }

  function readParameters() {
    const outer = [refs.outerL, refs.outerW, refs.outerH].map((input) => toMillimeters(numberValue(input)));
    const inner = [refs.innerL, refs.innerW, refs.innerH].map((input) => toMillimeters(numberValue(input)));
    return {
      outer,
      inner,
      gap: Math.max(0, toMillimeters(numberValue(refs.gapInput))),
      itemWeight: Math.max(0, numberValue(refs.itemWeight)),
      maxWeight: Math.max(0, numberValue(refs.maxWeight)),
      tareWeight: Math.max(0, numberValue(refs.tareWeight)),
      rotationMode: selectedRotationMode(),
      orderQuantity: Math.max(0, Math.round(numberValue(refs.orderQuantityPlanning)))
    };
  }

  function validateParameters(params) {
    const errors = [];
    const labels = ["外箱长度", "外箱宽度", "外箱高度", "小箱长度", "小箱宽度", "小箱高度"];

    params.outer.forEach((value, index) => {
      if (!value || value <= 0) errors.push(`${labels[index]}必须大于 0`);
    });

    params.inner.forEach((value, index) => {
      if (!value || value <= 0) errors.push(`${labels[index + 3]}必须大于 0`);
    });

    if (!Number.isFinite(params.gap) || params.gap < 0) {
      errors.push("装箱间隙不能小于 0");
    }

    if (params.maxWeight > 0 && params.tareWeight >= params.maxWeight) {
      errors.push("空箱重量必须小于外箱限重");
    }

    return errors;
  }

  function setStatus(mode, text) {
    refs.solverStatus.classList.toggle("is-working", mode === "working");
    refs.solverStatus.classList.toggle("is-warning", mode === "warning");
    refs.solverStatusText.textContent = text;
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    refs.toast.textContent = message;
    refs.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      refs.toast.classList.remove("is-visible");
    }, 2200);
  }

  function updateUnitLabels() {
    document.querySelectorAll("[data-unit-label]").forEach((label) => {
      label.textContent = state.unit;
    });
    refs.footerUnit.textContent = state.unit;
    document.querySelectorAll(".dimension-grid input, #gapInput").forEach((input) => {
      input.step = state.unit === "mm" ? "0.1" : "0.01";
    });
  }

  function changeUnit(nextUnit) {
    if (!UNIT_FACTORS[nextUnit] || nextUnit === state.unit) return;

    const previousUnit = state.unit;
    const currentMillimeters = {};
    DIMENSION_FIELDS.forEach((id) => {
      currentMillimeters[id] = numberValue(refs[id]) * UNIT_FACTORS[previousUnit];
    });

    state.unit = nextUnit;
    refs.unitSelect.value = nextUnit;
    DIMENSION_FIELDS.forEach((id) => {
      refs[id].value = editableDimension(currentMillimeters[id]);
    });
    updateUnitLabels();
    scheduleCalculation(30);
  }

  function buildColorMap(orientations) {
    const map = {};
    orientations.forEach((orientation, index) => {
      map[orientation.key] = ORIENTATION_COLORS[index % ORIENTATION_COLORS.length];
    });
    return map;
  }

  function orientationColor(key) {
    return state.colorMap[key] || ORIENTATION_COLORS[0];
  }

  function orientationLabel(orientation) {
    return orientation.dimensions
      .map((value) => formatNumber(fromMillimeters(value), state.unit === "mm" ? 0 : 1))
      .join(" × ");
  }

  function candidatePlanDescription(candidate) {
    if (candidate.kind === "single") {
      const repetitions = candidate.tree.repetitions;
      return `沿 L × W × H：${repetitions[0]} × ${repetitions[1]} × ${repetitions[2]}`;
    }

    const orientationCount = new Set(
      Solver.collectLeaves(candidate.tree, state.solverResult.orientations)
        .map((leaf) => leaf.orientation.key)
    ).size;
    const leafCount = Solver.countLeaves(candidate.tree);
    return `${leafCount} 个分块 · ${orientationCount} 种朝向`;
  }

  function buildCandidates(solverResult, params) {
    const rawCandidates = solverResult.purePlans.map((plan, index) => {
      const orientation = solverResult.orientations[plan.orientationIndex];
      return {
        id: `single-${index}`,
        kind: "single",
        name: `统一朝向 ${orientationLabel(orientation)} ${state.unit}`,
        shortName: `朝向 ${index + 1}`,
        rawCount: plan.count,
        tree: plan.tree,
        orientationCount: 1,
        leafCount: 1
      };
    });

    const mixedLeaves = Solver.countLeaves(solverResult.tree);
    const bestSingleCount = solverResult.bestSingle ? solverResult.bestSingle.count : 0;
    if (solverResult.count > 0 && (mixedLeaves > 1 || solverResult.count > bestSingleCount)) {
      const aggregate = Solver.aggregateOrientations(solverResult.tree, solverResult.orientations);
      rawCandidates.push({
        id: "mixed-best",
        kind: "mixed",
        name: "混合朝向推荐",
        shortName: "混合摆法",
        rawCount: solverResult.count,
        tree: solverResult.tree,
        orientationCount: aggregate.length,
        leafCount: mixedLeaves
      });
    }

    rawCandidates.sort((first, second) => {
      if (second.rawCount !== first.rawCount) return second.rawCount - first.rawCount;
      if (first.kind !== second.kind) return first.kind === "single" ? -1 : 1;
      return first.leafCount - second.leafCount;
    });

    let weightCap = Infinity;
    if (params.itemWeight > 0 && params.maxWeight > 0) {
      weightCap = Math.max(0, Math.floor(
        (params.maxWeight - params.tareWeight + 1e-9) / params.itemWeight
      ));
    }

    const unique = [];
    const seen = new Set();
    const outerVolume = params.outer[0] * params.outer[1] * params.outer[2];
    const innerVolume = params.inner[0] * params.inner[1] * params.inner[2];
    rawCandidates.forEach((candidate) => {
      const signature = `${candidate.rawCount}|${candidate.kind}|${candidate.leafCount}|${
        Solver.aggregateOrientations(candidate.tree, solverResult.orientations)
          .map((item) => `${item.key}:${item.count}`)
          .join(",")
      }`;
      if (seen.has(signature)) return;
      seen.add(signature);
      const count = Math.min(candidate.rawCount, weightCap);
      unique.push({
        ...candidate,
        count,
        utilization: outerVolume > 0
          ? Math.min(1, count * innerVolume / outerVolume)
          : 0
      });
    });

    unique.sort((first, second) => {
      if (second.count !== first.count) return second.count - first.count;
      if (second.rawCount !== first.rawCount) return second.rawCount - first.rawCount;
      if (first.kind !== second.kind) return first.kind === "single" ? -1 : 1;
      return first.leafCount - second.leafCount;
    });

    return {
      candidates: unique,
      weightCap,
      weightLimited: Number.isFinite(weightCap) && unique[0] && unique[0].rawCount > weightCap
    };
  }

  function scheduleCalculation(delay) {
    clearTimeout(calculationTimer);
    clearTimeout(containerTimer);
    state.containerPlans = null;
    state.containerMix = null;
    state.containerSelectionManual = false;
    setStatus("working", "准备计算");
    calculationTimer = window.setTimeout(performCalculation, delay == null ? 180 : delay);
  }

  async function performCalculation() {
    const token = ++calculationToken;
    setStatus("working", "搜索排布中");

    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (token !== calculationToken) return;

    const params = readParameters();
    const errors = validateParameters(params);
    if (errors.length > 0) {
      showInvalidState(errors[0]);
      return;
    }

    const cartonSuggestions = generateCartonSuggestions(params);
    const outerVolume = params.outer[0] * params.outer[1] * params.outer[2];
    const innerVolume = params.inner[0] * params.inner[1] * params.inner[2];
    const theoreticalCount = innerVolume > 0 ? outerVolume / innerVolume : 0;
    const densePacking = theoreticalCount > 5000;
    const mediumPacking = theoreticalCount > 1000;
    const solverBudget = densePacking ? 320 : mediumPacking ? 800 : 1200;
    const solverStates = densePacking ? 7000 : mediumPacking ? 18000 : 30000;
    const startedAt = performance.now();
    const solverResult = Solver.solvePacking(params.outer, params.inner, {
      gap: params.gap,
      rotationMode: params.rotationMode,
      budgetMs: solverBudget,
      maxStates: solverStates,
      maxCutsPerAxis: densePacking ? 6 : 8
    });
    const elapsed = performance.now() - startedAt;

    if (token !== calculationToken) return;

    const candidateBundle = buildCandidates(solverResult, params);
    state.params = params;
    state.cartonSuggestions = cartonSuggestions;
    state.solverResult = solverResult;
    state.candidates = candidateBundle.candidates;
    state.activeCandidateIndex = 0;
    state.weightCap = candidateBundle.weightCap;
    state.weightLimited = candidateBundle.weightLimited;
    state.colorMap = buildColorMap(solverResult.orientations);
    state.lastCalculationMs = elapsed;

    if (state.candidates.length === 0 || state.candidates[0].count <= 0) {
      showNoFitState();
      return;
    }

    refs.canvasEmpty.hidden = true;
    setStatus("complete", "搜索完成");
    updateInterface();
    scheduleContainerCalculation(90);
  }

  function resetMetricsForInvalid(message) {
    refs.totalPieces.textContent = "—";
    refs.utilizationValue.textContent = "—";
    refs.utilizationGrade.textContent = "—";
    refs.utilizationBar.style.width = "0%";
    refs.voidContext.textContent = "空缺 —";
    refs.grossWeight.textContent = "—";
    refs.weightContext.textContent = "限重 —";
    refs.cartonVolume.textContent = "—";
    refs.cartonVolumeContext.textContent = "等待有效尺寸";
    state.logisticsProfile = null;
    refs.logisticsAlert.dataset.tier = "pending";
    refs.logisticsTierBadge.textContent = "等待计算";
    refs.logisticsTierTitle.textContent = "物流尺寸提醒";
    refs.logisticsTierReason.textContent = "按单件外箱的实际重量、材积重和尺寸分段判断。";
    refs.dimWeightValue.textContent = "—";
    refs.chargeableWeightValue.textContent = "—";
    refs.lengthGirthValue.textContent = "—";
    refs.arrangementSummary.textContent = "—";
    refs.planTypeBadge.textContent = "—";
    refs.planBreakdown.innerHTML = "";
    refs.dimensionFit.innerHTML = "";
    refs.recommendations.innerHTML = "";
    refs.orientationLegend.innerHTML = "";
    state.containerPlans = null;
    state.containerMix = null;
    updateContainerOverview();
    refs.containerLegend.innerHTML = "";
    refs.containerLoadSequence.innerHTML = "";
    refs.containerBlockList.innerHTML = "";
    state.containerVisual = { boxes: [], truncated: false, shown: 0, targetCount: 0 };
    renderContainerVisual();
    renderCartonSuggestionUI();
    refs.piecesContext.textContent = message;
    refs.canvasEmpty.hidden = false;
    refs.canvasEmpty.querySelector("p").textContent = message;
  }

  function showInvalidState(message) {
    setStatus("warning", "参数有误");
    state.cartonSuggestions = null;
    resetMetricsForInvalid(message);
    state.candidates = [];
    state.solverResult = null;
    renderCanvas();
  }

  function showNoFitState() {
    setStatus("warning", "无法装入");
    resetMetricsForInvalid("当前尺寸没有可放入的小箱");
    refs.arrangementSummary.textContent = "请检查外箱与小箱尺寸，或允许更多旋转方向。";
    refs.planBreakdown.innerHTML = "";
    refs.dimensionFit.innerHTML = "";
    refs.candidateTable.innerHTML = "";
    refs.orientationLegend.innerHTML = "";
    state.visual.boxes = [];
    renderVisual();
  }

  function currentCandidate() {
    return state.candidates[state.activeCandidateIndex] || null;
  }

  function updateInterface() {
    const candidate = currentCandidate();
    if (!candidate || !state.params || !state.solverResult) return;

    const outerVolume = state.params.outer[0] * state.params.outer[1] * state.params.outer[2];
    const innerVolume = state.params.inner[0] * state.params.inner[1] * state.params.inner[2];
    const utilization = outerVolume > 0
      ? Math.min(1, candidate.count * innerVolume / outerVolume)
      : 0;
    candidate.utilization = utilization;

    const grossWeight = (
      candidate.count * state.params.itemWeight +
      (candidate.count > 0 ? state.params.tareWeight : 0)
    );
    const grade = utilization >= 0.85
      ? "极佳"
      : utilization >= 0.7
        ? "优秀"
        : utilization >= 0.55
          ? "良好"
          : "可优化";

    refs.totalPieces.textContent = formatNumber(candidate.count);
    refs.piecesContext.textContent = state.weightLimited
      ? `受重量限制 · 几何方案 ${formatNumber(candidate.rawCount)} 件`
      : `${candidate.orientationCount} 种朝向 · ${candidate.leafCount} 个排布分块`;
    refs.utilizationValue.textContent = formatNumber(utilization * 100, 1);
    refs.utilizationGrade.textContent = grade;
    refs.utilizationBar.style.width = `${Math.min(100, utilization * 100)}%`;
    refs.voidContext.textContent = `空隙约 ${formatNumber(
      Math.max(0, outerVolume - candidate.count * innerVolume) / 1e6,
      1
    )} L`;
    refs.grossWeight.textContent = formatNumber(grossWeight, 2);
    refs.weightContext.textContent = state.params.maxWeight > 0
      ? `限重 ${formatNumber(state.params.maxWeight, 1)} kg · 余量 ${formatNumber(
        Math.max(0, state.params.maxWeight - grossWeight),
        2
      )} kg`
      : "未设置外箱限重";

    if (state.weightLimited) {
      refs.weightContext.textContent = `重量限制：最多 ${formatNumber(state.weightCap)} 件`;
    }

    refs.arrangementSummary.textContent = candidatePlanDescription(candidate);
    refs.planTypeBadge.textContent = candidate.kind === "mixed"
      ? `混合摆法 · ${candidate.orientationCount} 种朝向`
      : "统一朝向";

    updatePlanningUI();
    renderPlanBreakdown(candidate);
    renderDimensionFit(candidate);
    renderRecommendations(candidate);
    renderCandidateTable();
    prepareVisual(candidate);
  }

  function updatePlanningUI() {
    const candidate = currentCandidate();
    if (!candidate || !state.params) return;
    const outerVolumeM3 = (
      state.params.outer[0] * state.params.outer[1] * state.params.outer[2] / 1e9
    );
    const grossWeight = (
      candidate.count * state.params.itemWeight +
      (candidate.count > 0 ? state.params.tareWeight : 0)
    );
    const logisticsProfile = calculateLogisticsProfile(state.params.outer, grossWeight);
    state.logisticsProfile = logisticsProfile;
    refs.cartonVolume.textContent = formatNumber(outerVolumeM3, 3);
    refs.cartonVolumeContext.textContent = state.params.outer.map((value) => formatLength(
      value,
      0
    )).join(" × ");
    refs.logisticsAlert.dataset.tier = logisticsProfile.tier;
    refs.logisticsTierBadge.textContent = logisticsProfile.label;
    refs.logisticsTierTitle.textContent = `${logisticsProfile.label} · ${logisticsProfile.referenceLabel}`;
    refs.logisticsTierReason.textContent = logisticsProfile.reason;
    refs.dimWeightValue.textContent = `${formatNumber(
      logisticsProfile.dimensionalWeightKg,
      2
    )} kg / ${formatNumber(logisticsProfile.dimensionalWeightKg / LOGISTICS_REFERENCE.poundToKg, 1)} lb`;
    refs.chargeableWeightValue.textContent = `${formatNumber(
      logisticsProfile.chargeableWeightKg,
      2
    )} kg / ${formatNumber(logisticsProfile.chargeableWeightLb, 1)} lb`;
    refs.lengthGirthValue.textContent = `${formatNumber(
      logisticsProfile.lengthPlusGirthCm,
      1
    )} cm / ${formatNumber(logisticsProfile.lengthPlusGirthIn, 1)} in`;
    renderCartonSuggestionUI();
    updateContainerOverview();
    schedulePrintReportWarmup();
  }

  function renderCartonSuggestionUI() {
    const profile = CARTON_SUGGESTION_CONFIG.profiles[state.cartonSuggestionProfile];
    refs.customSuggestionBadge.textContent = profile ? profile.label : "定制建议";
    refs.customSuggestionTabs.querySelectorAll("[data-suggestion-profile]").forEach((button) => {
      const active = button.dataset.suggestionProfile === state.cartonSuggestionProfile;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });

    const suggestion = state.cartonSuggestions
      ? state.cartonSuggestions[state.cartonSuggestionProfile]
      : null;
    if (!suggestion) {
      refs.customSuggestionDimensions.textContent = state.params
        ? "当前约束下无可行建议"
        : "等待计算";
      refs.customSuggestionAllowance.textContent = "含 5 mm 制箱余量";
      refs.customSuggestionPieces.textContent = "—";
      refs.customSuggestionGross.textContent = "—";
      refs.customSuggestionDimWeight.textContent = "—";
      refs.customSuggestionTier.textContent = "—";
      refs.customSuggestionTier.dataset.tier = "pending";
      refs.customSuggestionReason.textContent = "请检查小箱重量、外箱限重与当前物流分段约束。";
      refs.customSuggestionDelta.textContent = "无可应用尺寸";
      refs.applyCustomSuggestion.disabled = true;
      refs.applyCustomSuggestion.textContent = "应用建议尺寸";
      return;
    }

    const decimals = state.unit === "mm" ? 0 : 1;
    const dimensions = suggestion.outer.map((value) => formatNumber(
      fromMillimeters(value),
      decimals
    ));
    refs.customSuggestionDimensions.textContent = `${dimensions.join(" × ")} ${state.unit}`;
    refs.customSuggestionAllowance.textContent = `含 ${formatLength(
      suggestion.buildAllowanceMm,
      decimals
    )} 制箱余量`;
    refs.customSuggestionPieces.textContent = `${formatNumber(suggestion.count)} 件`;
    refs.customSuggestionGross.textContent = `${formatNumber(suggestion.grossWeight, 2)} kg`;
    refs.customSuggestionDimWeight.textContent = `${formatNumber(
      suggestion.logistics.dimensionalWeightKg,
      2
    )} kg`;
    refs.customSuggestionTier.textContent = `${suggestion.logistics.label} · ${suggestion.logistics.referenceLabel}`;
    refs.customSuggestionTier.dataset.tier = suggestion.logistics.tier;
    refs.customSuggestionReason.textContent = suggestion.reason;

    const candidate = currentCandidate();
    if (candidate) {
      const delta = suggestion.count - candidate.count;
      refs.customSuggestionDelta.textContent = delta > 0
        ? `比当前方案多 ${formatNumber(delta)} 件`
        : delta < 0
          ? `比当前方案少 ${formatNumber(Math.abs(delta))} 件`
          : "与当前方案件数相同";
    } else {
      refs.customSuggestionDelta.textContent = "当前外箱无法装入，可直接应用建议";
    }

    const sameDimensions = state.params && suggestion.outer.every((value, axis) => (
      Math.abs(value - state.params.outer[axis]) < 0.5
    ));
    refs.applyCustomSuggestion.disabled = sameDimensions;
    refs.applyCustomSuggestion.textContent = sameDimensions ? "当前已采用" : "应用建议尺寸";
  }

  function renderPlanBreakdown(candidate) {
    const aggregate = state.weightLimited
      ? Solver.aggregateOrientationsLimited(
        candidate.tree,
        state.solverResult.orientations,
        candidate.count
      )
      : Solver.aggregateOrientations(candidate.tree, state.solverResult.orientations);
    const chips = aggregate.slice(0, 4).map((item) => {
      const color = orientationColor(item.key);
      return `
        <div class="plan-chip">
          <i style="background:${color}"></i>
          <div>
            <strong>${formatNumber(item.count)} 件</strong>
            <span>${item.dimensions.map((value) => formatNumber(
              fromMillimeters(value),
              state.unit === "mm" ? 0 : 1
            )).join(" × ")} ${state.unit}</span>
          </div>
        </div>
      `;
    });

    if (state.weightLimited) {
      chips.unshift(`
        <div class="plan-chip">
          <i style="background:var(--orange)"></i>
          <div>
            <strong>${formatNumber(candidate.count)} / ${formatNumber(candidate.rawCount)} 件</strong>
            <span>限重后装载</span>
          </div>
        </div>
      `);
    }

    refs.planBreakdown.innerHTML = chips.join("");
  }

  function renderDimensionFit(candidate) {
    const extent = Solver.getPackedExtent(
      candidate.tree,
      state.solverResult.orientations,
      state.params.gap
    );
    const labels = ["长 L", "宽 W", "高 H"];
    refs.dimensionFit.innerHTML = extent.map((used, index) => {
      const ratio = state.params.outer[index] > 0
        ? Math.min(1, used / state.params.outer[index])
        : 0;
      return `
        <div class="fit-item">
          <span>${labels[index]} · ${formatPercent(ratio)}</span>
          <strong>${formatLength(used)} / ${formatLength(state.params.outer[index])}</strong>
        </div>
      `;
    }).join("");
  }

  function renderRecommendations(candidate) {
    const recommendations = [];
    const bestSingle = state.solverResult.bestSingle;
    const utilization = candidate.utilization || 0;

    if (state.logisticsProfile && state.logisticsProfile.tier === "oversize") {
      recommendations.push(
        `物流尺寸参考为“${state.logisticsProfile.label} / ${state.logisticsProfile.referenceLabel}”，建议优先缩小外箱尺寸或降低单箱重量，并核对平台大件仓配要求。`
      );
    } else if (state.logisticsProfile && state.logisticsProfile.tier === "bulky") {
      recommendations.push(
        `物流尺寸参考为“${state.logisticsProfile.label} / ${state.logisticsProfile.referenceLabel}”，常规分拣与仓配可能不适用，请按大件流程复核。`
      );
    }

    if (state.weightLimited) {
      recommendations.push(
        `当前几何空间可放 ${formatNumber(candidate.rawCount)} 件，但按限重只能装 ${formatNumber(candidate.count)} 件；优先核对纸箱抗压和客户限重要求。`
      );
    } else if (bestSingle && candidate.kind === "mixed" && candidate.rawCount > bestSingle.count) {
      recommendations.push(
        `混合摆法比最佳单一朝向多装 ${formatNumber(candidate.rawCount - bestSingle.count)} 件，适合作为推荐装法。`
      );
    } else {
      recommendations.push("统一朝向方案与混合搜索同分，现场装箱更简单，优先采用统一朝向。");
    }

    if (utilization >= 0.82) {
      recommendations.push("空间利用率已经很高，下一步应重点核对纸箱抗压、取放余量和实际内尺寸公差。");
    } else {
      const extent = Solver.getPackedExtent(
        candidate.tree,
        state.solverResult.orientations,
        state.params.gap
      );
      const unused = state.params.outer.map((value, index) => Math.max(0, value - extent[index]));
      const largestAxis = unused.indexOf(Math.max(...unused));
      const axisName = ["长", "宽", "高"][largestAxis];
      recommendations.push(
        `${axisName}方向仍剩余约 ${formatLength(unused[largestAxis])}。若能微调外箱尺寸，建议优先试算该方向。`
      );
    }

    if (state.params.rotationMode === "fixed") {
      recommendations.push("当前限制为方向固定；允许平放或自由旋转通常能显著提高装载数量。");
    } else if (state.params.gap > 0) {
      recommendations.push(`已按每件各轴预留 ${formatLength(state.params.gap)} 计算，实际装柜前建议做一次实物试装。`);
    }

    refs.recommendations.innerHTML = recommendations.slice(0, 3).map((text, index) => `
      <div class="recommendation">
        <span>${index + 1}</span>
        <p>${text}</p>
      </div>
    `).join("");
  }

  function renderCandidateTable() {
    refs.candidateTable.innerHTML = state.candidates.slice(0, 7).map((candidate, index) => {
      const active = index === state.activeCandidateIndex;
      return `
        <tr class="${index === 0 ? "is-recommended" : ""}">
          <td>
            <div class="candidate-name">
              <i style="background:${candidate.kind === "mixed" ? "var(--lime)" : orientationColor(
                state.solverResult.orientations[candidate.tree.orientationIndex].key
              )}"></i>
              <span>
                ${candidate.name}
                ${index === 0 ? '<span class="recommend-tag">推荐</span>' : ""}
              </span>
            </div>
          </td>
          <td>${candidatePlanDescription(candidate)}</td>
          <td class="align-end">${formatNumber(candidate.count)}</td>
          <td class="align-end utilisation-cell">${formatPercent(candidate.utilization || 0)}</td>
          <td class="align-end">
            <button class="use-plan-button" type="button" data-candidate-index="${index}">
              ${active ? "当前" : "查看"}
            </button>
          </td>
        </tr>
      `;
    }).join("");
  }

  function prepareVisual(candidate) {
    const outer = state.params.outer;
    const inner = state.params.inner;
    const outerVolume = outer[0] * outer[1] * outer[2];
    const innerVolume = inner[0] * inner[1] * inner[2];
    candidate.utilization = outerVolume > 0
      ? Math.min(1, candidate.count * innerVolume / outerVolume)
      : 0;

    const sampled = Solver.sampleBoxes(candidate.tree, state.solverResult.orientations, {
      maxBoxes: 950,
      targetCount: candidate.count
    });
    state.visual = {
      boxes: sampled.boxes,
      truncated: sampled.truncated,
      shown: sampled.shown,
      targetCount: sampled.targetCount
    };

    const legendAggregate = state.weightLimited
      ? Solver.aggregateOrientationsLimited(
        candidate.tree,
        state.solverResult.orientations,
        candidate.count
      )
      : Solver.aggregateOrientations(candidate.tree, state.solverResult.orientations);

    refs.orientationLegend.innerHTML = legendAggregate.slice(0, 4).map((item) => `
      <span class="legend-chip">
        <i style="background:${orientationColor(item.key)}"></i>
        ${orientationLabel({ dimensions: item.dimensions })} ${state.unit}
      </span>
    `).join("");

    refs.canvasHint.textContent = sampled.truncated
      ? `简化预览 ${formatNumber(sampled.shown)} / ${formatNumber(sampled.targetCount)} 件 · 拖动旋转`
      : "拖动旋转 · 滚轮缩放";

    renderVisual();
  }

  function renderVisual() {
    if (renderFrame) cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(() => {
      renderFrame = 0;
      renderCanvas();
    });
  }

  function projectMath(outer, width, height, view) {
    const center = outer.map((value) => value / 2);
    const yaw = view.yaw;
    const pitch = view.pitch;
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    function rawProject(point) {
      const x = point[0] - center[0];
      const y = point[1] - center[1];
      const z = point[2] - center[2];
      const horizontalX = x * cosYaw - y * sinYaw;
      const horizontalY = x * sinYaw + y * cosYaw;
      return {
        x: horizontalX,
        y: -(horizontalY * sinPitch + z * cosPitch),
        depth: horizontalY * cosPitch - z * sinPitch
      };
    }

    const vertices = [];
    for (let zIndex = 0; zIndex < 2; zIndex += 1) {
      for (let yIndex = 0; yIndex < 2; yIndex += 1) {
        for (let xIndex = 0; xIndex < 2; xIndex += 1) {
          vertices.push(rawProject([
            xIndex * outer[0],
            yIndex * outer[1],
            zIndex * outer[2]
          ]));
        }
      }
    }

    const xs = vertices.map((point) => point.x);
    const ys = vertices.map((point) => point.y);
    const spanX = Math.max(...xs) - Math.min(...xs) || 1;
    const spanY = Math.max(...ys) - Math.min(...ys) || 1;
    const scale = Math.min(width * 0.8 / spanX, height * 0.76 / spanY) * view.zoom;
    const offsetX = width / 2;
    const offsetY = height / 2;

    function project(point) {
      const raw = rawProject(point);
      return {
        x: offsetX + raw.x * scale,
        y: offsetY + raw.y * scale,
        depth: raw.depth
      };
    }

    return {
      project,
      scale,
      depthGradient: {
        x: sinYaw * cosPitch,
        y: cosYaw * cosPitch,
        z: -sinPitch
      }
    };
  }

  function hexToRgb(hex) {
    const normalized = hex.replace("#", "");
    const value = Number.parseInt(normalized, 16);
    return {
      r: (value >> 16) & 255,
      g: (value >> 8) & 255,
      b: value & 255
    };
  }

  function faceColor(hex, brightness, alpha) {
    const rgb = hexToRgb(hex);
    const factor = Math.max(0, Math.min(1.3, brightness));
    return `rgba(${Math.round(rgb.r * factor)},${Math.round(rgb.g * factor)},${Math.round(
      rgb.b * factor
    )},${alpha})`;
  }

  function drawScene(targetCanvas, targetContext, outer, boxes, view, colorResolver) {
    const rect = targetCanvas.getBoundingClientRect();
    const cssWidth = Math.max(1, rect.width);
    const cssHeight = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetWidth = Math.round(cssWidth * dpr);
    const targetHeight = Math.round(cssHeight * dpr);

    if (targetCanvas.width !== targetWidth || targetCanvas.height !== targetHeight) {
      targetCanvas.width = targetWidth;
      targetCanvas.height = targetHeight;
    }

    targetContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    targetContext.clearRect(0, 0, cssWidth, cssHeight);

    if (!outer || !boxes || boxes.length === 0) {
      return;
    }

    const projection = projectMath(outer, cssWidth, cssHeight, view);
    const project = projection.project;
    const gradient = projection.depthGradient;
    const cornerOffsets = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1]
    ];
    const faces = [
      { axis: 0, side: "min", corners: [0, 3, 7, 4], shade: 0.69 },
      { axis: 0, side: "max", corners: [1, 5, 6, 2], shade: 0.8 },
      { axis: 1, side: "min", corners: [0, 4, 5, 1], shade: 0.61 },
      { axis: 1, side: "max", corners: [3, 2, 6, 7], shade: 0.73 },
      { axis: 2, side: "min", corners: [0, 1, 2, 3], shade: 0.48 },
      { axis: 2, side: "max", corners: [4, 7, 6, 5], shade: 1.04 }
    ];
    const gradientValues = [gradient.x, gradient.y, gradient.z];

    const floor = [
      project([0, 0, 0]),
      project([outer[0], 0, 0]),
      project([outer[0], outer[1], 0]),
      project([0, outer[1], 0])
    ];
    targetContext.save();
    targetContext.beginPath();
    motionlessPolygon(targetContext, floor);
    targetContext.fillStyle = "rgba(101, 217, 208, 0.055)";
    targetContext.fill();
    targetContext.strokeStyle = "rgba(101, 217, 208, 0.16)";
    targetContext.lineWidth = 1;
    targetContext.stroke();
    targetContext.restore();

    const renderedBoxes = boxes.map((box) => {
      const worldVertices = cornerOffsets.map((offset) => [
        box.position[0] + offset[0] * box.dimensions[0],
        box.position[1] + offset[1] * box.dimensions[1],
        box.position[2] + offset[2] * box.dimensions[2]
      ]);
      const projectedVertices = worldVertices.map(project);
      const center = project([
        box.position[0] + box.dimensions[0] / 2,
        box.position[1] + box.dimensions[1] / 2,
        box.position[2] + box.dimensions[2] / 2
      ]);
      return {
        ...box,
        projectedVertices,
        depth: center.depth
      };
    });

    renderedBoxes.sort((first, second) => second.depth - first.depth);

    renderedBoxes.forEach((box) => {
      const color = colorResolver(box.orientationKey);
      const visibleFaces = faces.filter((face) => {
        const value = gradientValues[face.axis];
        return face.side === "min" ? value > 0.001 : value < -0.001;
      });

      visibleFaces.forEach((face) => {
        const points = face.corners.map((cornerIndex) => box.projectedVertices[cornerIndex]);
        targetContext.beginPath();
        motionlessPolygon(targetContext, points);
        targetContext.fillStyle = faceColor(color, face.shade, 0.91);
        targetContext.fill();
        targetContext.strokeStyle = faceColor(color, 0.44, 0.58);
        targetContext.lineWidth = 0.62;
        targetContext.stroke();
      });
    });

    const outerPoints = cornerOffsets.map((offset) => project([
      offset[0] * outer[0],
      offset[1] * outer[1],
      offset[2] * outer[2]
    ]));
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];

    targetContext.save();
    targetContext.strokeStyle = "rgba(156, 235, 226, 0.62)";
    targetContext.lineWidth = 1.1;
    targetContext.setLineDash([5, 4]);
    targetContext.beginPath();
    edges.forEach(([first, second]) => {
      targetContext.moveTo(outerPoints[first].x, outerPoints[first].y);
      targetContext.lineTo(outerPoints[second].x, outerPoints[second].y);
    });
    targetContext.stroke();
    targetContext.restore();
  }

  function renderCanvas() {
    const candidate = currentCandidate();
    if (!candidate || !state.params || !state.solverResult || state.visual.boxes.length === 0) {
      drawScene(canvas, context, state.params ? state.params.outer : [1, 1, 1], [], state.view, () => ORIENTATION_COLORS[0]);
      return;
    }
    drawScene(
      canvas,
      context,
      state.params.outer,
      state.visual.boxes,
      state.view,
      (key) => orientationColor(key)
    );
  }

  function motionlessPolygon(ctx, points) {
    if (!points.length) return;
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      ctx.lineTo(points[index].x, points[index].y);
    }
    ctx.closePath();
  }

  function setViewPreset(name) {
    const presets = {
      iso: { yaw: -0.68, pitch: 0.58, zoom: 1 },
      top: { yaw: 0, pitch: Math.PI * 0.48, zoom: 1.03 },
      front: { yaw: 0, pitch: 0.035, zoom: 1.04 },
      side: { yaw: Math.PI / 2, pitch: 0.035, zoom: 1.04 }
    };
    if (!presets[name]) return;
    state.view = { ...presets[name] };
    document.querySelectorAll(".view-button[data-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.view === name);
    });
    renderVisual();
  }

  function scheduleContainerCalculation(delay) {
    clearTimeout(containerTimer);
    refs.containerMixSummary.textContent = "计算中…";
    refs.containerMixDetail.textContent = "正在比较柜型、载重与柜门尺寸。";
    containerTimer = window.setTimeout(performContainerCalculation, delay == null ? 90 : delay);
  }

  function performContainerCalculation() {
    const candidate = currentCandidate();
    if (!state.params || !candidate || candidate.count <= 0) return;

    const grossPerCarton = candidate.count * state.params.itemWeight + state.params.tareWeight;
    const outerVolumeM3 = (
      state.params.outer[0] * state.params.outer[1] * state.params.outer[2] / 1e9
    );
    const plans = {};

    Object.entries(CONTAINER_SPECS).forEach(([type, spec]) => {
      const result = Solver.solvePacking(spec.dimensions, state.params.outer, {
        gap: 0,
        rotationMode: "full",
        budgetMs: 280,
        maxStates: 9000,
        maxCutsPerAxis: 7
      });
      const payloadCapacity = grossPerCarton > 0
        ? Math.floor(spec.payloadKg / grossPerCarton)
        : result.count;
      const doorFit = outerCartonFitsDoor(state.params.outer, spec.door);
      const capacity = doorFit ? Math.max(0, Math.min(result.count, payloadCapacity)) : 0;
      plans[type] = {
        type,
        spec,
        result,
        grossPerCarton,
        geometricCount: result.count,
        payloadCapacity,
        capacity,
        doorFit,
        volumeUtilization: spec.volumeCbm > 0
          ? Math.min(1, capacity * outerVolumeM3 / spec.volumeCbm)
          : 0,
        weightUtilization: spec.payloadKg > 0
          ? Math.min(1, capacity * grossPerCarton / spec.payloadKg)
          : 0
      };
    });

    state.containerPlans = plans;
    state.containerMix = null;
    if (refs.containerType.value && plans[refs.containerType.value]) {
      state.containerColorMap = buildColorMap(plans[refs.containerType.value].result.orientations);
    }

    updatePlanningUI();
  }

  function outerCartonFitsDoor(outer, door) {
    for (let widthIndex = 0; widthIndex < 3; widthIndex += 1) {
      for (let heightIndex = 0; heightIndex < 3; heightIndex += 1) {
        if (widthIndex === heightIndex) continue;
        if (
          outer[widthIndex] <= door[0] + 1e-6 &&
          outer[heightIndex] <= door[1] + 1e-6
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function getOrderMetrics() {
    const candidate = currentCandidate();
    if (!candidate || !state.params) {
      return {
        piecesPerCarton: 0,
        orderQuantity: 0,
        cartonsNeeded: 0,
        totalCbm: 0,
        outerVolumeM3: 0
      };
    }
    const outerVolumeM3 = (
      state.params.outer[0] * state.params.outer[1] * state.params.outer[2] / 1e9
    );
    const cartonsNeeded = candidate.count > 0 && state.params.orderQuantity > 0
      ? Math.ceil(state.params.orderQuantity / candidate.count)
      : 0;
    return {
      piecesPerCarton: candidate.count,
      orderQuantity: state.params.orderQuantity,
      cartonsNeeded,
      totalCbm: cartonsNeeded * outerVolumeM3,
      outerVolumeM3
    };
  }

  function compareContainerMixes(first, second) {
    if (!second) return -1;
    if (first.totalContainers !== second.totalContainers) {
      return first.totalContainers - second.totalContainers;
    }
    if (first.usedCapacity !== second.usedCapacity) {
      return first.usedCapacity - second.usedCapacity;
    }
    return Object.keys(first.mix).length - Object.keys(second.mix).length;
  }

  function optimizeContainerMix(cartonCount) {
    if (!state.containerPlans || cartonCount <= 0) return null;
    const types = Object.keys(CONTAINER_SPECS);
    const available = types.filter((type) => state.containerPlans[type].capacity > 0);
    if (available.length === 0) {
      return {
        totalContainers: 0,
        usedCapacity: 0,
        wasteCapacity: 0,
        mix: {},
        label: "无可用整柜组合",
        cartonCount
      };
    }

    const maximumCapacity = Math.max(
      ...available.map((type) => state.containerPlans[type].capacity)
    );
    const limit = Math.min(12000, cartonCount + maximumCapacity);
    const states = new Array(limit + 1).fill(null);
    states[0] = {
      totalContainers: 0,
      usedCapacity: 0,
      mix: {}
    };

    for (let used = 0; used <= limit; used += 1) {
      if (!states[used]) continue;
      available.forEach((type) => {
        const plan = state.containerPlans[type];
        const nextUsed = Math.min(limit, used + plan.capacity);
        const candidate = {
          totalContainers: states[used].totalContainers + 1,
          usedCapacity: nextUsed,
          mix: {
            ...states[used].mix,
            [type]: (states[used].mix[type] || 0) + 1
          }
        };
        if (
          !states[nextUsed] ||
          candidate.totalContainers < states[nextUsed].totalContainers ||
          (
            candidate.totalContainers === states[nextUsed].totalContainers &&
            Object.keys(candidate.mix).length < Object.keys(states[nextUsed].mix).length
          )
        ) {
          states[nextUsed] = candidate;
        }
      });
    }

    let best = null;
    for (let used = cartonCount; used <= limit; used += 1) {
      if (!states[used]) continue;
      if (!best || compareContainerMixes(states[used], best) < 0) {
        best = states[used];
      }
    }

    if (!best) return null;
    const order = ["20GP", "40GP", "40HQ"];
    const label = order
      .filter((type) => best.mix[type])
      .map((type) => `${type} × ${best.mix[type]}`)
      .join(" + ");

    return {
      ...best,
      cartonCount,
      wasteCapacity: Math.max(0, best.usedCapacity - cartonCount),
      totalVolumeCbm: Object.entries(best.mix).reduce((total, [type, count]) => (
        total + CONTAINER_SPECS[type].volumeCbm * count
      ), 0),
      label
    };
  }

  function getCurrentContainerMix(cartonCount) {
    const mix = optimizeContainerMix(cartonCount);
    state.containerMix = mix;
    return mix;
  }

  function updateContainerOverview() {
    const metrics = getOrderMetrics();
    if (!state.containerPlans || metrics.cartonsNeeded <= 0) {
      refs.containerMixSummary.textContent = "等待有效方案";
      refs.containerMixDetail.textContent = "填写订单数量并完成装箱计算后生成。";
      refs.containersNeeded.textContent = "—";
      refs.containerWasteCapacity.textContent = "—";
      refs.containerLoadedCbm.textContent = "—";
      refs.containerAllocationSummary.textContent = "等待方案";
      refs.containerAllocationList.innerHTML = "";
      refs.containerComparisonTable.innerHTML = "";
      return;
    }

    const mix = getCurrentContainerMix(metrics.cartonsNeeded);
    if (!mix || mix.totalContainers <= 0) {
      refs.containerMixSummary.textContent = "无可用组合";
      refs.containerMixDetail.textContent = "当前外箱尺寸、柜门或载重条件无法装入参考柜型。";
      refs.containersNeeded.textContent = "—";
      refs.containerWasteCapacity.textContent = "—";
      refs.containerLoadedCbm.textContent = "—";
      refs.containerAllocationSummary.textContent = "无可装柜型";
      refs.containerAllocationList.innerHTML = "";
      refs.containerComparisonTable.innerHTML = "";
      return;
    }

    refs.containerMixSummary.textContent = mix.label;
    const orderContainerUtilization = mix.totalVolumeCbm > 0
      ? metrics.totalCbm / mix.totalVolumeCbm
      : 0;
    refs.containerMixDetail.textContent = `${formatNumber(
      mix.totalContainers
    )} 个柜 · 订单装柜率 ${formatNumber(
      orderContainerUtilization * 100,
      1
    )}% · 理论余位 ${formatNumber(mix.wasteCapacity)} 箱`;
    refs.containersNeeded.textContent = formatNumber(mix.totalContainers);
    refs.containerWasteCapacity.textContent = formatNumber(mix.wasteCapacity);
    refs.containerLoadedCbm.textContent = formatNumber(metrics.totalCbm, 3);
    refs.containerRecommendationRule.textContent = "柜数少优先，其次理论余位少";

    const allocations = [];
    let remainingCartons = metrics.cartonsNeeded;
    ["20GP", "40GP", "40HQ"].forEach((type) => {
      const plan = state.containerPlans[type];
      const count = mix.mix[type] || 0;
      for (let index = 0; index < count && remainingCartons > 0; index += 1) {
        const load = Math.min(plan.capacity, remainingCartons);
        allocations.push({
          index: allocations.length + 1,
          type,
          load,
          capacity: plan.capacity,
          grossWeight: load * plan.grossPerCarton,
          full: load === plan.capacity
        });
        remainingCartons -= load;
      }
    });
    refs.containerAllocationSummary.textContent = `共 ${formatNumber(
      allocations.length
    )} 个柜 · ${formatNumber(metrics.cartonsNeeded)} 箱`;
    const allocationItems = allocations.length <= 8
      ? allocations
      : [
        ...allocations.slice(0, 5),
        { ellipsis: true },
        ...allocations.slice(-2)
      ];
    refs.containerAllocationList.innerHTML = allocationItems.map((allocation) => {
      if (allocation.ellipsis) {
        return '<span class="allocation-ellipsis">…</span>';
      }
      return `
        <button class="allocation-item ${allocation.full ? "" : "is-tail"}" type="button"
          data-container-select="${allocation.type}">
          <span>柜 ${allocation.index} · ${allocation.type}</span>
          <strong>${formatNumber(allocation.load)} / ${formatNumber(allocation.capacity)} 箱</strong>
          <small>${formatNumber(allocation.grossWeight, 0)} kg${allocation.full ? "" : " · 尾柜"}</small>
        </button>
      `;
    }).join("");

    const recommendedTypes = new Set(Object.keys(mix.mix));
    refs.containerComparisonTable.innerHTML = Object.entries(CONTAINER_SPECS).map(([type, spec]) => {
      const plan = state.containerPlans[type];
      const needed = plan.capacity > 0 ? Math.ceil(metrics.cartonsNeeded / plan.capacity) : 0;
      const tail = plan.capacity > 0 && metrics.cartonsNeeded > 0
        ? (metrics.cartonsNeeded % plan.capacity || plan.capacity)
        : 0;
      return `
        <tr class="${recommendedTypes.has(type) ? "is-recommended" : ""}">
          <td>
            <button class="container-name table-link-button" type="button" data-container-select="${type}">
              <i></i>${spec.label}
            </button>
          </td>
          <td class="align-end">${formatNumber(plan.capacity)} 箱</td>
          <td class="align-end">${needed ? formatNumber(needed) : "—"}</td>
          <td class="align-end">${tail ? formatNumber(tail) : "—"}</td>
          <td class="align-end">${formatNumber(plan.volumeUtilization * 100, 1)}%</td>
          <td class="align-end">${formatNumber(plan.weightUtilization * 100, 1)}%</td>
          <td>${plan.doorFit
            ? '<span class="door-ok">门幅通过</span>'
            : '<span class="door-bad">柜门受限</span>'}</td>
        </tr>
      `;
    }).join("");

    if (!state.containerSelectionManual) {
      const selectedType = Object.entries(mix.mix)
        .sort((first, second) => (
          second[1] - first[1] ||
          state.containerPlans[second[0]].capacity - state.containerPlans[first[0]].capacity
        ))[0]?.[0];
      if (selectedType && state.containerPlans[selectedType]) {
        refs.containerType.value = selectedType;
      }
    }
    renderSelectedContainerPlan();
  }

  function limitedLeafPlan(tree, orientations, targetCount) {
    let remaining = Math.max(0, targetCount);
    const leaves = Solver.collectLeaves(tree, orientations);
    const result = [];
    leaves.forEach((leaf) => {
      if (remaining <= 0) return;
      const count = Math.min(remaining, leaf.node.count);
      if (count > 0) {
        result.push({
          ...leaf,
          visibleCount: count,
          partial: count < leaf.node.count
        });
      }
      remaining -= count;
    });
    return result;
  }

  function renderSelectedContainerPlan() {
    const type = refs.containerType.value;
    const plan = state.containerPlans && state.containerPlans[type];
    if (!plan || plan.capacity <= 0) {
      refs.containerDetailTitle.textContent = `${type} · 当前不可装`;
      refs.containerDetailSummary.textContent = "请检查柜门尺寸、外箱尺寸或载重。";
      refs.containerLegend.innerHTML = "";
      refs.containerLoadSequence.innerHTML = "";
      refs.containerBlockList.innerHTML = "";
      state.containerVisual = { boxes: [], truncated: false, shown: 0, targetCount: 0 };
      renderContainerVisual();
      return;
    }

    const metrics = getOrderMetrics();
    const selectedMixCount = state.containerMix && state.containerMix.mix
      ? (state.containerMix.mix[type] || 0)
      : 0;
    const tailCount = selectedMixCount > 0 && metrics.cartonsNeeded > 0
      ? (metrics.cartonsNeeded % plan.capacity || plan.capacity)
      : plan.capacity;
    const targetCount = Math.max(1, Math.min(plan.capacity, tailCount));
    state.containerColorMap = buildColorMap(plan.result.orientations);
    const sampled = Solver.sampleBoxes(plan.result.tree, plan.result.orientations, {
      maxBoxes: 1100,
      targetCount
    });
    state.containerVisual = {
      boxes: sampled.boxes,
      truncated: sampled.truncated,
      shown: sampled.shown,
      targetCount: sampled.targetCount
    };

    refs.containerDetailTitle.textContent = `${plan.spec.label} · 本单 ${formatNumber(
      targetCount
    )} 箱 / 满载 ${formatNumber(plan.capacity)} 箱`;
    refs.containerDetailSummary.textContent = `几何上限 ${formatNumber(
      plan.geometricCount
    )} 箱 · 载重上限 ${formatNumber(plan.payloadCapacity)} 箱 · 容积 ${formatNumber(
      plan.volumeUtilization * 100,
      1
    )}%`;
    refs.containerPlanBadge.textContent = Solver.countLeaves(plan.result.tree) > 1
      ? `混合排布 · ${Solver.countLeaves(plan.result.tree)} 个分块`
      : "统一朝向";
    refs.containerCanvasHint.textContent = sampled.truncated
      ? `简化预览 ${formatNumber(sampled.shown)} / ${formatNumber(sampled.targetCount)} 箱 · 拖动旋转`
      : "拖动旋转 · 滚轮缩放";

    const aggregate = Solver.aggregateOrientationsLimited(
      plan.result.tree,
      plan.result.orientations,
      targetCount
    );
    refs.containerLegend.innerHTML = aggregate.slice(0, 4).map((item) => `
      <span class="legend-chip">
        <i style="background:${state.containerColorMap[item.key] || ORIENTATION_COLORS[0]}"></i>
        ${orientationLabel({ dimensions: item.dimensions })} ${state.unit}
      </span>
    `).join("");

    const layerMap = new Map();
    sampled.boxes.forEach((box) => {
      const zKey = Math.round(box.position[2] * 100) / 100;
      const current = layerMap.get(zKey) || {
        z: zKey,
        count: 0,
        maxTop: zKey
      };
      current.count += 1;
      current.maxTop = Math.max(current.maxTop, zKey + box.dimensions[2]);
      layerMap.set(zKey, current);
    });
    const layers = Array.from(layerMap.values()).sort((first, second) => first.z - second.z);
    refs.containerLoadSequence.innerHTML = layers.slice(0, 10).map((layer, index) => `
      <div class="load-layer-chip" title="离柜底 ${formatLength(layer.z)}，约至 ${formatLength(layer.maxTop)}">
        <span>第 ${index + 1} 层 · ${formatLength(layer.z)}</span>
        <strong>${formatNumber(layer.count)}${sampled.truncated ? " 样箱" : " 箱"}</strong>
      </div>
    `).join("") + (layers.length > 10
      ? `<div class="load-layer-chip"><span>其余层序</span><strong>+${layers.length - 10} 层</strong></div>`
      : "");

    const blocks = limitedLeafPlan(plan.result.tree, plan.result.orientations, targetCount);
    refs.containerBlockList.innerHTML = blocks.slice(0, 12).map((block, index) => `
      <div class="container-block">
        <span class="container-block-index">${index + 1}</span>
        <div>
          <h4>${orientationLabel(block.orientation)} ${state.unit}</h4>
          <p>起点 ${block.origin.map((value) => formatLength(value)).join(" / ")} · 格 ${block.node.repetitions.join(
            " × "
          )}${block.partial ? " · 当前限重取前段" : ""}</p>
        </div>
        <strong>${formatNumber(block.visibleCount)} 箱</strong>
      </div>
    `).join("") + (blocks.length > 12
      ? `<div class="container-block"><span class="container-block-index">…</span><div><h4>其余装载分块</h4><p>完整数据可下载查看</p></div><strong>+${blocks.length - 12}</strong></div>`
      : "");

    refs.containerNoteTitle.textContent = `${type} 方案已联合校验柜门、净容积与载重`;
    refs.containerNoteText.textContent = `净内尺寸 ${plan.spec.dimensions.map((value) => formatLength(
      value,
      0
    )).join(" × ")}，参考载重 ${formatNumber(plan.spec.payloadKg)} kg。现场仍需预留加固、箱况差异与叉车操作空间。`;
    renderContainerVisual();
  }

  function drawContainerCanvasNow() {
    const type = refs.containerType.value;
    const plan = state.containerPlans && state.containerPlans[type];
    if (!plan) {
      drawScene(
        containerCanvas,
        containerContext,
        [1, 1, 1],
        [],
        state.containerView,
        () => ORIENTATION_COLORS[0]
      );
      return;
    }
    drawScene(
      containerCanvas,
      containerContext,
      plan.spec.dimensions,
      state.containerVisual.boxes,
      state.containerView,
      (key) => state.containerColorMap[key] || ORIENTATION_COLORS[0]
    );
  }

  function renderContainerVisual() {
    if (containerRenderFrame) cancelAnimationFrame(containerRenderFrame);
    containerRenderFrame = requestAnimationFrame(() => {
      containerRenderFrame = 0;
      drawContainerCanvasNow();
    });
  }

  function setContainerViewPreset(name) {
    const presets = {
      iso: { yaw: -0.72, pitch: 0.5, zoom: 1 },
      top: { yaw: 0, pitch: Math.PI * 0.48, zoom: 1.03 },
      front: { yaw: 0, pitch: 0.035, zoom: 1.04 },
      side: { yaw: Math.PI / 2, pitch: 0.035, zoom: 1.04 }
    };
    if (!presets[name]) return;
    state.containerView = { ...presets[name] };
    document.querySelectorAll(".view-button[data-container-view]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.containerView === name);
    });
    renderContainerVisual();
  }

  function switchCandidate(index) {
    if (index < 0 || index >= state.candidates.length || index === state.activeCandidateIndex) {
      return;
    }
    state.activeCandidateIndex = index;
    updateInterface();
    setStatus("complete", "已切换方案");
    scheduleContainerCalculation(30);
  }

  function applyScenario(scenario) {
    if (!scenario || !scenario.values) return;
    const unit = UNIT_FACTORS[scenario.unit] ? scenario.unit : "mm";
    state.unit = unit;
    refs.unitSelect.value = unit;

    Object.keys(DEFAULT_STATE.values).forEach((id) => {
      const value = scenario.values[id];
      if (refs[id]) {
        refs[id].value = value != null ? value : DEFAULT_STATE.values[id];
      }
    });
    refs.orderQuantityPlanning.value = (
      scenario.values.orderQuantityPlanning ??
      scenario.values.orderQuantity ??
      DEFAULT_STATE.values.orderQuantityPlanning
    );

    const rotation = ["full", "upright", "fixed"].includes(scenario.rotationMode)
      ? scenario.rotationMode
      : "full";
    const radio = refs.rotationMode.querySelector(`input[value="${rotation}"]`);
    if (radio) radio.checked = true;

    updateUnitLabels();
    scheduleCalculation(20);
  }

  function captureScenario() {
    const values = {};
    Object.keys(DEFAULT_STATE.values).forEach((id) => {
      values[id] = refs[id] ? refs[id].value : DEFAULT_STATE.values[id];
    });
    return {
      unit: state.unit,
      values,
      rotationMode: selectedRotationMode()
    };
  }

  function loadHistory() {
    try {
      const parsed = JSON.parse(localStorage.getItem("fitwise-history") || "[]");
      return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
    } catch (error) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      localStorage.setItem("fitwise-history", JSON.stringify(history.slice(0, 20)));
    } catch (error) {
      showToast("浏览器不允许保存本地方案");
    }
  }

  function renderHistory() {
    const history = loadHistory();
    if (history.length === 0) {
      refs.historyList.innerHTML = '<div class="history-empty">还没有保存的方案。先完成一次计算，再点击“保存当前方案”。</div>';
      return;
    }

    refs.historyList.innerHTML = history.map((item, index) => {
      const dimensions = item.scenario && item.scenario.values
        ? `${item.scenario.values.outerL} × ${item.scenario.values.outerW} × ${item.scenario.values.outerH} / ${item.scenario.values.innerL} × ${item.scenario.values.innerW} × ${item.scenario.values.innerH} ${item.scenario.unit}`
        : "尺寸方案";
      return `
        <div class="history-item">
          <div>
            <h3>${item.title || "未命名方案"}</h3>
            <p>${dimensions} · 保存于 ${new Date(item.createdAt).toLocaleString("zh-CN")}</p>
          </div>
          <div class="history-actions">
            <button type="button" data-history-action="load" data-history-index="${index}">载入</button>
            <button type="button" data-history-action="delete" data-history-index="${index}">删除</button>
          </div>
        </div>
      `;
    }).join("");
  }

  async function saveCurrentScenario() {
    if (!state.params || !state.candidates.length) {
      showToast("请先完成一次有效计算");
      return;
    }

    const candidate = currentCandidate();
    const scenario = captureScenario();
    const history = loadHistory();
    const title = `${formatNumber(candidate.count)} 件 · ${refs.outerL.value}×${refs.outerW.value}×${refs.outerH.value} / ${refs.innerL.value}×${refs.innerW.value}×${refs.innerH.value}`;
    history.unshift({
      id: Date.now(),
      title,
      scenario,
      createdAt: new Date().toISOString()
    });
    saveHistory(history);
    renderHistory();
    showToast("方案已保存到本机");

    if (!state.backendOnline) return;
    try {
      const metrics = getOrderMetrics();
      const grossWeight = (
        candidate.count * state.params.itemWeight +
        state.params.tareWeight
      );
      await backendRequest("/api/plans", {
        method: "POST",
        body: JSON.stringify({
          title,
          unit: scenario.unit,
          input: scenario.values,
          result: {
            piecesPerCarton: candidate.count,
            geometricMaximum: candidate.rawCount,
            utilization: candidate.utilization,
            grossWeight,
            logisticsTier: state.logisticsProfile?.label || "",
            logisticsReference: state.logisticsProfile?.referenceLabel || "",
            cartonsNeeded: metrics.cartonsNeeded,
            totalCbm: metrics.totalCbm
          },
          container: state.containerMix ? {
            mix: state.containerMix.label,
            totalContainers: state.containerMix.totalContainers,
            wasteCapacity: state.containerMix.wasteCapacity
          } : null
        })
      });
      showToast("方案已同步到管理后台");
    } catch {
      showToast("已保存在本机，后台同步失败");
    }
  }

  function downloadCurrentPlan() {
    if (!state.params || !state.candidates.length) {
      showToast("请先完成一次有效计算");
      return;
    }

    const candidate = currentCandidate();
    const metrics = getOrderMetrics();
    const selectedContainerPlan = state.containerPlans
      ? state.containerPlans[refs.containerType.value]
      : null;
    const selectedMixCount = selectedContainerPlan && state.containerMix
      ? (state.containerMix.mix[selectedContainerPlan.type] || 0)
      : 0;
    const selectedTargetCount = selectedContainerPlan
      ? (
        selectedMixCount > 0
          ? Math.min(
            selectedContainerPlan.capacity,
            metrics.cartonsNeeded % selectedContainerPlan.capacity || selectedContainerPlan.capacity
          )
          : selectedContainerPlan.capacity
      )
      : 0;
    const selectedBlocks = selectedContainerPlan
      ? limitedLeafPlan(
        selectedContainerPlan.result.tree,
        selectedContainerPlan.result.orientations,
        selectedTargetCount
      ).map((block) => ({
        orientationMillimeters: block.orientation.dimensions,
        originMillimeters: block.origin,
        repetitions: block.node.repetitions,
        boxCount: block.visibleCount
      }))
      : [];
    const payload = {
      generatedAt: new Date().toISOString(),
      unit: state.unit,
      inputMillimeters: state.params,
      selectedPlan: {
        type: candidate.kind,
        piecesPerCarton: candidate.count,
        geometricMaximum: candidate.rawCount,
        volumeUtilization: candidate.utilization,
        arrangement: candidatePlanDescription(candidate),
        orientationBreakdown: Solver.aggregateOrientations(
          candidate.tree,
          state.solverResult.orientations
        )
      },
      alternatives: state.candidates.map((item) => ({
        name: item.name,
        type: item.kind,
        piecesPerCarton: item.count,
        geometricMaximum: item.rawCount,
        utilization: item.utilization,
        arrangement: candidatePlanDescription(item)
      })),
      logisticsClassification: state.logisticsProfile,
      orderPlanning: {
        orderQuantity: metrics.orderQuantity,
        cartonsNeeded: metrics.cartonsNeeded,
        totalCbm: metrics.totalCbm,
        singleCartonVolumeCbm: metrics.outerVolumeM3
      },
      containerPlan: selectedContainerPlan ? {
        type: selectedContainerPlan.spec.label,
        netInternalMillimeters: selectedContainerPlan.spec.dimensions,
        payloadKg: selectedContainerPlan.spec.payloadKg,
        doorMillimeters: selectedContainerPlan.spec.door,
        geometricMaximumCartons: selectedContainerPlan.geometricCount,
        payloadLimitedCartons: selectedContainerPlan.payloadCapacity,
        recommendedPerContainer: selectedContainerPlan.capacity,
        displayedOrderCartons: selectedTargetCount,
        volumeUtilization: selectedContainerPlan.volumeUtilization,
        weightUtilization: selectedContainerPlan.weightUtilization,
        doorFit: selectedContainerPlan.doorFit,
        blocks: selectedBlocks
      } : null,
      recommendedContainerMix: state.containerMix
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fitwise-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("方案数据已下载");
  }

  function preparePrintReport() {
    const candidate = currentCandidate();
    if (!candidate || !state.params || !state.logisticsProfile) return false;

    const metrics = getOrderMetrics();
    const logistics = state.logisticsProfile;
    const suggestion = state.cartonSuggestions
      ? state.cartonSuggestions[state.cartonSuggestionProfile]
      : null;
    const selectedType = refs.containerType.value;
    const selectedPlan = state.containerPlans
      ? state.containerPlans[selectedType]
      : null;
    const mix = state.containerMix;
    const generatedAt = new Date().toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
    const dimensionDecimals = state.unit === "mm" ? 0 : 1;
    const dimensionText = (dimensions) => dimensions
      .map((value) => formatNumber(fromMillimeters(value), dimensionDecimals))
      .join(" × ");
    const unitSuffix = state.unit;
    const orientationStats = Solver.aggregateOrientationsLimited(
      candidate.tree,
      state.solverResult.orientations,
      candidate.count
    );
    const recommendations = Array.from(
      refs.recommendations.querySelectorAll(".recommendation p")
    ).map((element) => element.textContent);
    const packingImage = canvas.toDataURL("image/png");
    const containerImage = containerCanvas.toDataURL("image/png");

    const metricItem = (label, value, note) => `
      <div class="print-metric">
        <span>${label}</span>
        <strong>${value}</strong>
        <small>${note}</small>
      </div>
    `;
    const orientationRows = orientationStats.map((item) => `
      <div class="print-orientation-row">
        <i style="background:${orientationColor(item.key)}"></i>
        <span>${orientationLabel({ dimensions: item.dimensions })} ${unitSuffix}</span>
        <strong>${formatNumber(item.count)} 件</strong>
      </div>
    `).join("");
    const recommendationItems = recommendations.length
      ? recommendations.map((text) => `<li>${text}</li>`).join("")
      : "<li>当前方案无需额外调整。</li>";
    const suggestionBlock = suggestion ? `
      <div class="print-suggestion">
        <span>定制外箱建议 · ${CARTON_SUGGESTION_CONFIG.profiles[state.cartonSuggestionProfile].label}</span>
        <strong>${dimensionText(suggestion.outer)} ${unitSuffix}</strong>
        <p>${formatNumber(suggestion.count)} 件 · 总重 ${formatNumber(
          suggestion.grossWeight,
          2
        )} kg · 材积重 ${formatNumber(
          suggestion.logistics.dimensionalWeightKg,
          2
        )} kg · ${suggestion.logistics.label}</p>
      </div>
    ` : "";

    const containerRows = state.containerPlans
      ? Object.entries(CONTAINER_SPECS).map(([type, spec]) => {
        const plan = state.containerPlans[type];
        const needed = plan.capacity > 0
          ? Math.ceil(metrics.cartonsNeeded / plan.capacity)
          : 0;
        const tail = plan.capacity > 0
          ? (metrics.cartonsNeeded % plan.capacity || plan.capacity)
          : 0;
        return `
          <tr>
            <td>${spec.label}</td>
            <td>${formatNumber(plan.capacity)} 箱</td>
            <td>${needed ? formatNumber(needed) : "—"}</td>
            <td>${tail ? formatNumber(tail) : "—"}</td>
            <td>${formatNumber(plan.volumeUtilization * 100, 1)}%</td>
            <td>${formatNumber(plan.weightUtilization * 100, 1)}%</td>
            <td>${plan.doorFit ? "通过" : "受限"}</td>
          </tr>
        `;
      }).join("")
      : "";

    let allocationText = "整柜方案计算中";
    if (mix && mix.totalContainers > 0) {
      allocationText = Object.entries(mix.mix)
        .filter(([, count]) => count > 0)
        .map(([type, count]) => `${type} × ${count}`)
        .join(" + ");
    }

    let blockRows = "";
    let layerText = "";
    if (selectedPlan && selectedPlan.capacity > 0) {
      const selectedMixCount = mix ? (mix.mix[selectedType] || 0) : 0;
      const targetCount = selectedMixCount > 0
        ? (
          metrics.cartonsNeeded % selectedPlan.capacity ||
          selectedPlan.capacity
        )
        : selectedPlan.capacity;
      const blocks = limitedLeafPlan(
        selectedPlan.result.tree,
        selectedPlan.result.orientations,
        targetCount
      );
      blockRows = blocks.slice(0, 8).map((block, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            ${orientationLabel(block.orientation)} ${unitSuffix}<br>
            <small>起点 ${block.origin.map((value) => formatNumber(
              fromMillimeters(value),
              dimensionDecimals
            )).join(" / ")}</small>
          </td>
          <td>${block.node.repetitions.join(" × ")}</td>
          <td>${formatNumber(block.visibleCount)} 箱</td>
        </tr>
      `).join("");
      const layers = new Map();
      state.containerVisual.boxes.forEach((box) => {
        const z = Math.round(box.position[2] / 10) * 10;
        layers.set(z, (layers.get(z) || 0) + 1);
      });
      layerText = Array.from(layers.entries())
        .sort((first, second) => first[0] - second[0])
        .slice(0, 8)
        .map(([z, count], index) => `第 ${index + 1} 层 ${formatLength(z)} / ${formatNumber(
          count
        )} 箱`)
        .join(" · ");
    }

    refs.printReport.innerHTML = `
      <section class="print-sheet">
        <header class="print-page-header">
          <div class="print-brand">
            <span class="print-brand-mark">F</span>
            <div><strong>Fitwise</strong><small>PACKING & CONTAINER PLAN</small></div>
          </div>
          <div class="print-doc-meta">
            <strong>装箱与装柜方案</strong>
            <span>生成时间 ${generatedAt}</span>
          </div>
          <span class="print-page-number">01 <small>/ 02</small></span>
        </header>

        <div class="print-heading">
          <p>LOAD PLANNING SUMMARY</p>
          <h1>${formatNumber(candidate.count)} 件 / 外箱</h1>
          <span>${candidatePlanDescription(candidate)} · 体积利用率 ${formatPercent(
            candidate.utilization
          )}</span>
        </div>

        <div class="print-parameter-grid">
          <div><span>外箱 L × W × H</span><strong>${dimensionText(
            state.params.outer
          )} ${unitSuffix}</strong></div>
          <div><span>小箱 l × w × h</span><strong>${dimensionText(
            state.params.inner
          )} ${unitSuffix}</strong></div>
          <div><span>装箱间隙 / 制箱余量</span><strong>${formatLength(
            state.params.gap
          )} / 5 mm</strong></div>
          <div><span>小箱重量 / 空箱重量</span><strong>${formatNumber(
            state.params.itemWeight,
            2
          )} kg / ${formatNumber(state.params.tareWeight, 2)} kg</strong></div>
        </div>

        <div class="print-metric-grid">
          ${metricItem("装箱数量", `${formatNumber(candidate.count)} 件`, candidatePlanDescription(candidate))}
          ${metricItem("体积利用率", formatPercent(candidate.utilization), `空隙约 ${formatNumber(
            Math.max(
              0,
              state.params.outer[0] * state.params.outer[1] * state.params.outer[2] -
              candidate.count * state.params.inner[0] * state.params.inner[1] * state.params.inner[2]
            ) / 1e6,
            1
          )} L`)}
          ${metricItem("单箱总重", `${formatNumber(logistics.actualWeightKg, 2)} kg`, `上限 ${state.params.maxWeight > 0 ? `${formatNumber(state.params.maxWeight, 1)} kg` : "未设置"}`)}
          ${metricItem("单箱体积", `${formatNumber(state.params.outer[0] * state.params.outer[1] * state.params.outer[2] / 1e9, 3)} CBM`, dimensionText(state.params.outer) + " " + unitSuffix)}
          ${metricItem("材积重 / 6000", `${formatNumber(logistics.dimensionalWeightKg, 2)} kg`, `${formatNumber(logistics.dimensionalWeightKg / LOGISTICS_REFERENCE.poundToKg, 1)} lb`)}
          ${metricItem("计费重", `${formatNumber(logistics.chargeableWeightKg, 2)} kg`, `${formatNumber(logistics.chargeableWeightLb, 1)} lb`)}
        </div>

        <div class="print-logistics-row" data-tier="${logistics.tier}">
          <span>${logistics.label} · ${logistics.referenceLabel}</span>
          <p>${logistics.reason}</p>
          <strong>长 + 周长 ${formatNumber(logistics.lengthPlusGirthCm, 1)} cm / ${formatNumber(
            logistics.lengthPlusGirthIn,
            1
          )} in</strong>
        </div>

        <div class="print-main-grid">
          <figure class="print-figure">
            <img src="${packingImage}" alt="外箱内小箱装载立体示意图">
            <figcaption>外箱装箱示意 · 拖动视图已固定</figcaption>
          </figure>
          <aside class="print-side-panel">
            <h2>装箱结构</h2>
            <div class="print-orientation-list">${orientationRows}</div>
            ${suggestionBlock}
            <h2>操作建议</h2>
            <ul>${recommendationItems}</ul>
          </aside>
        </div>

        <footer class="print-page-footer">
          <span>Fitwise 装箱优化器</span>
          <span>物流分段仅为包装设计参考，平台以实测数据为准。</span>
        </footer>
      </section>

      <section class="print-sheet">
        <header class="print-page-header">
          <div class="print-brand">
            <span class="print-brand-mark">F</span>
            <div><strong>Fitwise</strong><small>FULL CONTAINER EXECUTION</small></div>
          </div>
          <div class="print-doc-meta">
            <strong>整柜执行方案</strong>
            <span>订单 ${formatNumber(metrics.orderQuantity)} 件 · ${formatNumber(
              metrics.cartonsNeeded
            )} 个外箱</span>
          </div>
          <span class="print-page-number">02 <small>/ 02</small></span>
        </header>

        <div class="print-heading compact">
          <p>CONTAINER LOADING PLAN</p>
          <h1>${mix ? mix.label : "整柜方案计算中"}</h1>
          <span>${mix ? `${formatNumber(mix.totalContainers)} 个柜 · 理论余位 ${formatNumber(
            mix.wasteCapacity
          )} 箱` : "等待整柜结果"}</span>
        </div>

        <div class="print-metric-grid four">
          ${metricItem("推荐柜型组合", allocationText, "按柜数少、余位少排序")}
          ${metricItem("预计总柜数", mix ? formatNumber(mix.totalContainers) : "—", "含尾柜")}
          ${metricItem("订单装载体积", `${formatNumber(metrics.totalCbm, 3)} CBM`, "外箱外廓体积")}
          ${metricItem("当前查看柜型", selectedType, selectedPlan ? `单柜 ${formatNumber(
            selectedPlan.capacity
          )} 箱` : "等待计算")}
        </div>

        <table class="print-table">
          <thead>
            <tr>
              <th>柜型</th>
              <th>单柜可装</th>
              <th>本单需柜</th>
              <th>尾柜数量</th>
              <th>容积利用</th>
              <th>载重利用</th>
              <th>柜门复核</th>
            </tr>
          </thead>
          <tbody>${containerRows || '<tr><td colspan="7">整柜方案计算中</td></tr>'}</tbody>
        </table>

        <div class="print-main-grid container">
          <figure class="print-figure">
            <img src="${containerImage}" alt="外箱在集装箱内的装载立体示意图">
            <figcaption>${selectedType} 实际订单尾柜装载示意</figcaption>
          </figure>
          <aside class="print-side-panel">
            <h2>装载层序</h2>
            <p class="print-layer-text">${layerText || "等待装载分块计算"}</p>
            <table class="print-table compact-block-table">
              <thead>
                <tr><th>#</th><th>朝向 / 起点</th><th>格数</th><th>数量</th></tr>
              </thead>
              <tbody>${blockRows || '<tr><td colspan="4">等待装载分块计算</td></tr>'}</tbody>
            </table>
          </aside>
        </div>

        <footer class="print-page-footer">
          <span>柜内尺寸、载重与柜门均为常用规划口径。</span>
          <span>实际装柜须结合箱况、限重、加固和现场操作复核。</span>
        </footer>
      </section>
    `;
    refs.printReport.setAttribute("aria-hidden", "false");
    return true;
  }

  function waitForPrintImages() {
    const images = Array.from(refs.printReport.querySelectorAll("img"));
    const waits = images.map((image) => {
      if (image.complete && image.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        image.addEventListener("load", finish, { once: true });
        image.addEventListener("error", finish, { once: true });
        if (typeof image.decode === "function") {
          image.decode().then(finish).catch(finish);
        }
        window.setTimeout(finish, 1500);
      });
    });
    return Promise.all(waits).then(() => new Promise((resolve) => {
      requestAnimationFrame(() => window.setTimeout(resolve, 80));
    }));
  }

  function schedulePrintReportWarmup() {
    clearTimeout(printWarmupTimer);
    printWarmupTimer = window.setTimeout(async () => {
      if (!currentCandidate() || !state.containerPlans) return;
      renderCanvas();
      drawContainerCanvasNow();
      if (preparePrintReport()) await waitForPrintImages();
    }, 260);
  }

  async function printCurrentPlan() {
    refs.printButton.disabled = true;
    refs.printButton.setAttribute("aria-busy", "true");
    try {
      renderCanvas();
      drawContainerCanvasNow();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!preparePrintReport()) {
        showToast("请先完成一次有效装箱计算");
        return;
      }
      await waitForPrintImages();
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready.catch(() => {});
      }
      window.print();
    } finally {
      refs.printButton.disabled = false;
      refs.printButton.removeAttribute("aria-busy");
    }
  }

  function resetToDefaults() {
    state.unit = "mm";
    state.cartonSuggestionProfile = "balanced";
    refs.unitSelect.value = "mm";
    Object.entries(DEFAULT_STATE.values).forEach(([id, value]) => {
      if (refs[id]) refs[id].value = value;
    });
    const radio = refs.rotationMode.querySelector('input[value="full"]');
    if (radio) radio.checked = true;
    updateUnitLabels();
    scheduleCalculation(20);
  }

  function loadExample() {
    state.unit = "mm";
    state.cartonSuggestionProfile = "balanced";
    refs.unitSelect.value = "mm";
    Object.entries(DEFAULT_STATE.values).forEach(([id, value]) => {
      if (refs[id]) refs[id].value = value;
    });
    const radio = refs.rotationMode.querySelector('input[value="full"]');
    if (radio) radio.checked = true;
    updateUnitLabels();
    scheduleCalculation(20);
    showToast("已载入 600×400×400 示例");
  }

  function refreshOrderPlanning() {
    if (!state.params) return;
    state.params = readParameters();
    updatePlanningUI();
  }

  function bindEvents() {
    refs.unitSelect.addEventListener("change", () => changeUnit(refs.unitSelect.value));

    DIMENSION_FIELDS.concat([
      "itemWeight",
      "maxWeight",
      "tareWeight"
    ]).forEach((id) => {
      refs[id].addEventListener("input", () => scheduleCalculation(220));
    });

    refs.orderQuantityPlanning.addEventListener("input", refreshOrderPlanning);

    refs.rotationMode.addEventListener("change", () => scheduleCalculation(50));

    refs.customSuggestionTabs.addEventListener("click", (event) => {
      const button = event.target.closest("[data-suggestion-profile]");
      if (!button) return;
      const profile = button.dataset.suggestionProfile;
      if (!CARTON_SUGGESTION_CONFIG.profiles[profile]) return;
      state.cartonSuggestionProfile = profile;
      renderCartonSuggestionUI();
    });

    refs.applyCustomSuggestion.addEventListener("click", () => {
      const suggestion = state.cartonSuggestions
        ? state.cartonSuggestions[state.cartonSuggestionProfile]
        : null;
      if (!suggestion) return;
      [refs.outerL, refs.outerW, refs.outerH].forEach((input, axis) => {
        input.value = editableDimension(suggestion.outer[axis]);
      });
      showToast("已应用定制外箱建议");
      scheduleCalculation(20);
    });

    refs.candidateTable.addEventListener("click", (event) => {
      const button = event.target.closest("[data-candidate-index]");
      if (button) switchCandidate(Number(button.dataset.candidateIndex));
    });

    document.querySelectorAll(".view-button[data-view]").forEach((button) => {
      button.addEventListener("click", () => setViewPreset(button.dataset.view));
    });
    document.querySelectorAll(".view-button[data-container-view]").forEach((button) => {
      button.addEventListener("click", () => setContainerViewPreset(button.dataset.containerView));
    });

    refs.resetViewButton.addEventListener("click", () => setViewPreset("iso"));
    refs.loadExampleButton.addEventListener("click", loadExample);
    refs.resetButton.addEventListener("click", resetToDefaults);
    refs.printButton.addEventListener("click", printCurrentPlan);
    refs.downloadButton.addEventListener("click", downloadCurrentPlan);

    refs.containerType.addEventListener("change", () => {
      state.containerSelectionManual = true;
      renderSelectedContainerPlan();
    });

    refs.containerComparisonTable.addEventListener("click", (event) => {
      const button = event.target.closest("[data-container-select]");
      if (!button) return;
      refs.containerType.value = button.dataset.containerSelect;
      state.containerSelectionManual = true;
      renderSelectedContainerPlan();
    });
    refs.containerAllocationList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-container-select]");
      if (!button) return;
      refs.containerType.value = button.dataset.containerSelect;
      state.containerSelectionManual = true;
      renderSelectedContainerPlan();
    });

    refs.historyButton.addEventListener("click", () => {
      renderHistory();
      refs.historyDialog.showModal();
    });
    refs.adminButton.addEventListener("click", openAdminConsole);
    refs.closeHistoryButton.addEventListener("click", () => refs.historyDialog.close());
    refs.historyDialog.addEventListener("click", (event) => {
      if (event.target === refs.historyDialog) refs.historyDialog.close();
    });
    refs.saveScenarioButton.addEventListener("click", saveCurrentScenario);
    refs.historyList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-history-action]");
      if (!button) return;
      const index = Number(button.dataset.historyIndex);
      const history = loadHistory();
      if (!history[index]) return;
      if (button.dataset.historyAction === "load") {
        applyScenario(history[index].scenario);
        refs.historyDialog.close();
        showToast("历史方案已载入");
      } else {
        history.splice(index, 1);
        saveHistory(history);
        renderHistory();
        showToast("历史方案已删除");
      }
    });

    canvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      dragState = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        yaw: state.view.yaw,
        pitch: state.view.pitch
      };
      canvas.setPointerCapture(event.pointerId);
      document.querySelectorAll(".view-button[data-view]").forEach((button) => button.classList.remove("is-active"));
    });

    canvas.addEventListener("pointermove", (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      const deltaX = event.clientX - dragState.x;
      const deltaY = event.clientY - dragState.y;
      state.view.yaw = dragState.yaw - deltaX * 0.008;
      state.view.pitch = Math.max(-1.25, Math.min(1.52, dragState.pitch + deltaY * 0.006));
      renderVisual();
    });

    canvas.addEventListener("pointerup", (event) => {
      if (dragState && event.pointerId === dragState.pointerId) {
        dragState = null;
      }
    });

    canvas.addEventListener("pointercancel", () => {
      dragState = null;
    });

    canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.001);
      state.view.zoom = Math.max(0.42, Math.min(2.8, state.view.zoom * factor));
      renderVisual();
    }, { passive: false });

    canvas.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        state.view.yaw += event.key === "ArrowLeft" ? -0.08 : 0.08;
        renderVisual();
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        state.view.pitch = Math.max(
          -1.25,
          Math.min(1.52, state.view.pitch + (event.key === "ArrowUp" ? 0.06 : -0.06))
        );
        renderVisual();
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        state.view.zoom = Math.min(2.8, state.view.zoom * 1.08);
        renderVisual();
      } else if (event.key === "-") {
        event.preventDefault();
        state.view.zoom = Math.max(0.42, state.view.zoom / 1.08);
        renderVisual();
      }
    });

    containerCanvas.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      containerDragState = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        yaw: state.containerView.yaw,
        pitch: state.containerView.pitch
      };
      containerCanvas.setPointerCapture(event.pointerId);
      document.querySelectorAll(".view-button[data-container-view]").forEach((button) => {
        button.classList.remove("is-active");
      });
    });

    containerCanvas.addEventListener("pointermove", (event) => {
      if (!containerDragState || event.pointerId !== containerDragState.pointerId) return;
      const deltaX = event.clientX - containerDragState.x;
      const deltaY = event.clientY - containerDragState.y;
      state.containerView.yaw = containerDragState.yaw - deltaX * 0.008;
      state.containerView.pitch = Math.max(
        -1.25,
        Math.min(1.52, containerDragState.pitch + deltaY * 0.006)
      );
      renderContainerVisual();
    });

    containerCanvas.addEventListener("pointerup", (event) => {
      if (containerDragState && event.pointerId === containerDragState.pointerId) {
        containerDragState = null;
      }
    });

    containerCanvas.addEventListener("pointercancel", () => {
      containerDragState = null;
    });

    containerCanvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * 0.001);
      state.containerView.zoom = Math.max(0.42, Math.min(2.8, state.containerView.zoom * factor));
      renderContainerVisual();
    }, { passive: false });

    window.addEventListener("resize", () => {
      renderVisual();
      renderContainerVisual();
    });
    window.addEventListener("beforeprint", () => {
      if (!refs.printReport.innerHTML) preparePrintReport();
    });
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(() => {
        renderVisual();
        renderContainerVisual();
      });
      observer.observe(refs.canvasShell);
      observer.observe(containerCanvas.parentElement);
    }
  }

  function initialize() {
    updateUnitLabels();
    bindEvents();
    scheduleCalculation(30);
    initializeBackend();
  }

  initialize();
})();
