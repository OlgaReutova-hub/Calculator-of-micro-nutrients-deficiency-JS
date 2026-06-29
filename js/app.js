"use strict";

const DATA_URL = "data/menu_1200_2000_extended_nutrients.json";

const ACCENT = "#2e7d32";

const KCAL_OPTIONS = [
  [1200, "1200 ккал"],
  [1500, "1500 ккал"],
  [1800, "1800 ккал"],
  [2000, "2000 ккал"],
];

const MENU_OPTIONS = [
  ["home", "Домашнее меню"],
  ["office", "Офисное меню"],
  ["city_snack", "Перекус в городе"],
];

const MEAL_LABELS = {
  breakfast: "Завтрак",
  lunch: "Обед",
  snack: "Перекус",
  dinner: "Ужин",
};

const MACRO_KEYS = [
  "protein_g",
  "fat_g",
  "carbs_g",
  "fiber_g",
  "cholesterol_mg",
];

const INDICATOR_COLORS = {
  green: "#2e7d32",
  yellow: "#f9a825",
  red: "#c62828",
};

const INDICATOR_LOGIC = {
  green: "поступление ≥ 90% от нормы",
  yellow: "поступление 60–89% от нормы",
  red: "поступление < 60% от нормы",
};

const MENU_DISCLAIMER =
  "Значения — демонстрационные усреднённые оценки по типовым блюдам.\n\n" +
  "Нормы потребления микро- и макронутриентов — Методические рекомендации " +
  "MP 2.3.1.0253-21 «Нормы физиологических потребностей в энергии и пищевых " +
  "веществах для различных групп населения Российской Федерации» " +
  "(утв. Федеральной службой по надзору в сфере защиты прав потребителей " +
  "и благополучия человека 22 июля 2021 г.).";

const state = {
  gender: "female",
  kcal: null,
  mealType: null,
  showMenu: false,
};

let appData = null;

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatUnit(key) {
  if (key.endsWith("_g")) return "г";
  if (key.endsWith("_mg")) return "мг";
  if (key.endsWith("_mcg")) return "мкг";
  return "";
}

function findScenario(data, kcal, mealType) {
  return (
    data.scenarios.find(
      (scenario) => scenario.kcal === kcal && scenario.meal_type === mealType
    ) || null
  );
}

function getNorm(deficitEntry, gender) {
  return Number(deficitEntry[`norm_${gender}`] || 0);
}

function getPercent(deficitEntry, gender) {
  return Number(deficitEntry[`${gender}_percent`] || 0);
}

function indicatorFromPercent(percent) {
  if (percent >= 90) return "green";
  if (percent >= 60) return "yellow";
  return "red";
}

function getIndicator(deficitEntry, gender) {
  return indicatorFromPercent(getPercent(deficitEntry, gender));
}

function allSelected() {
  return state.gender && state.kcal !== null && state.mealType !== null;
}

function resetResults() {
  state.showMenu = false;
  document.getElementById("results").classList.add("hidden");
}

function buildNutrientRowsHtml(scenario, gender, nutrientKeys) {
  const parts = [];

  for (const key of nutrientKeys) {
    const entry = scenario.deficits[key];
    if (!entry) continue;

    const percent = Math.min(getPercent(entry, gender), 150);
    const barWidth = Math.min(percent, 100);
    const color = INDICATOR_COLORS[getIndicator(entry, gender)] || ACCENT;
    const unit = formatUnit(key);
    const norm = getNorm(entry, gender);
    const actual = entry.actual;
    const label = entry.label;

    parts.push(
      `<div class="nutrient-row">` +
        `<span class="nutrient-name">${escapeHtml(label)}</span>` +
        `<span class="nutrient-value">${actual} ${unit} · ${percent}%</span>` +
        `<div class="nutrient-bar-wrap">` +
        `<div class="nutrient-bar" style="width:${barWidth}%;background:${color};"></div>` +
        `</div></div>` +
        `<div class="nutrient-norm">норма: ${norm} ${unit}</div>`
    );
  }

  return parts.join("");
}

function buildNutrientsPanelHtml(scenario, gender, macroKeys, microKeys) {
  const macroRows = buildNutrientRowsHtml(scenario, gender, macroKeys);
  const microRows = buildNutrientRowsHtml(scenario, gender, microKeys);

  return (
    `<div class="nutrients-panel">` +
    `<h3>Макронутриенты</h3>${macroRows}` +
    `<h3>Микронутриенты</h3>${microRows}` +
    `</div>`
  );
}

function renderMenuHtml(scenario) {
  const blocks = [];

  for (const [mealKey, mealTitle] of Object.entries(MEAL_LABELS)) {
    const items = scenario.meals[mealKey] || [];
    if (!items.length) continue;

    const listItems = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    blocks.push(
      `<div class="menu-card"><h3>${escapeHtml(mealTitle)}</h3><ul>${listItems}</ul></div>`
    );
  }

  return blocks.join("");
}

function updateChoiceButtons(groupId, stateKey) {
  const container = document.getElementById(groupId);
  const buttons = container.querySelectorAll(".choice-btn");

  buttons.forEach((button) => {
    const value =
      stateKey === "kcal" ? Number(button.dataset.value) : button.dataset.value;
    const selected = state[stateKey] === value;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", selected ? "true" : "false");
  });
}

function updateShowButton() {
  const showBtn = document.getElementById("show-menu-btn");
  const hintBox = document.getElementById("hint-box");
  const ready = allSelected();

  showBtn.disabled = !ready;
  hintBox.classList.toggle("hidden", !ready || state.showMenu);
}

function renderResults() {
  if (!state.showMenu || !allSelected() || !appData) {
    document.getElementById("results").classList.add("hidden");
    return;
  }

  const scenario = findScenario(appData, state.kcal, state.mealType);
  const resultsEl = document.getElementById("results");

  if (!scenario) {
    resultsEl.classList.remove("hidden");
    document.getElementById("summary-pills").innerHTML = "";
    document.getElementById("scenario-title").textContent =
      "Сценарий не найден для выбранных параметров.";
    document.getElementById("menu-cards").innerHTML = "";
    document.getElementById("menu-disclaimer").innerHTML = "";
    document.getElementById("nutrients-panel").innerHTML = "";
    document.getElementById("indicator-legend").innerHTML = "";
    return;
  }

  const gender = state.gender;
  const genderLabel = gender === "female" ? "женщина" : "мужчина";
  const menuLabel =
    MENU_OPTIONS.find(([value]) => value === state.mealType)?.[1] || "";

  const labels = appData.meta.nutrient_labels;
  const microKeys = Object.keys(labels).filter((key) => !MACRO_KEYS.includes(key));

  document.getElementById("summary-pills").innerHTML =
    `<span class="summary-pill">${state.kcal} ккал</span>` +
    `<span class="summary-pill">${escapeHtml(menuLabel)}</span>` +
    `<span class="summary-pill">${escapeHtml(genderLabel)}</span>`;

  document.getElementById("scenario-title").textContent = scenario.title;
  document.getElementById("menu-cards").innerHTML = renderMenuHtml(scenario);
  document.getElementById("menu-disclaimer").innerHTML = escapeHtml(
    MENU_DISCLAIMER
  ).replace(/\n\n/g, "<br><br>");
  document.getElementById("nutrients-panel").innerHTML = buildNutrientsPanelHtml(
    scenario,
    gender,
    MACRO_KEYS,
    microKeys
  );
  document.getElementById("indicator-legend").textContent =
    `🟢 ${INDICATOR_LOGIC.green} · ` +
    `🟡 ${INDICATOR_LOGIC.yellow} · ` +
    `🔴 ${INDICATOR_LOGIC.red}`;

  resultsEl.classList.remove("hidden");
  updateShowButton();
}

function createChoiceButtons(containerId, options, stateKey, extraClass) {
  const container = document.getElementById(containerId);
  container.classList.add("choice-row");
  if (extraClass) container.classList.add(extraClass);

  container.innerHTML = options
    .map(([value, text]) => {
      const parsedValue = stateKey === "kcal" ? Number(value) : value;
      return (
        `<button type="button" class="choice-btn" data-value="${parsedValue}" ` +
        `aria-pressed="false">${escapeHtml(text)}</button>`
      );
    })
    .join("");

  container.addEventListener("click", (event) => {
    const button = event.target.closest(".choice-btn");
    if (!button) return;

    const rawValue = button.dataset.value;
    state[stateKey] = stateKey === "kcal" ? Number(rawValue) : rawValue;
    resetResults();
    updateChoiceButtons(containerId, stateKey);
    updateShowButton();
  });
}

function bindGenderControls() {
  const radios = document.querySelectorAll('input[name="gender"]');

  radios.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        state.gender = radio.value;
        resetResults();
        renderResults();
        updateShowButton();
      }
    });
  });
}

function bindShowButton() {
  document.getElementById("show-menu-btn").addEventListener("click", () => {
    if (!allSelected()) return;
    state.showMenu = true;
    renderResults();
  });
}

async function loadData() {
  const response = await fetch(DATA_URL);
  if (!response.ok) {
    throw new Error(`Не удалось загрузить данные (${response.status})`);
  }
  return response.json();
}

async function init() {
  try {
    appData = await loadData();
  } catch (error) {
    const errorEl = document.getElementById("load-error");
    errorEl.textContent = error.message;
    errorEl.classList.remove("hidden");
    return;
  }

  createChoiceButtons("kcal-choices", KCAL_OPTIONS, "kcal");
  createChoiceButtons("menu-choices", MENU_OPTIONS, "mealType", "menu-row");
  bindGenderControls();
  bindShowButton();
  updateShowButton();
}

init();
