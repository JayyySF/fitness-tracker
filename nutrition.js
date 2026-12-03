
/* =====================================================
   FITNESS TRACKER V8.3
   Nutrition, Hydration & Daily Supplements
   ===================================================== */

(function () {
  "use strict";

  const DEFAULT_MEAL_TEMPLATES = [
    {
      id: "breakfast",
      meal: "Breakfast",
      name: "Standard Breakfast",
      ingredients:
        "3 large eggs\n" +
        "250g nonfat Greek yogurt\n" +
        "100g mixed berries\n" +
        "30g granola",
      calories: 570,
      protein: 48,
      carbs: 47,
      fat: 21
    },
    {
      id: "lunch",
      meal: "Lunch",
      name: "Standard Lunch",
      ingredients:
        "8 oz raw 93/7 ground beef\n" +
        "1.5 cups cooked white rice\n" +
        "1 cup mixed vegetables",
      calories: 705,
      protein: 55,
      carbs: 79,
      fat: 19
    },
    {
      id: "shake",
      meal: "Snack",
      name: "Afternoon Protein Shake",
      ingredients: "1 scoop whey protein",
      calories: 120,
      protein: 24,
      carbs: 3,
      fat: 1
    }
  ];

  const DEFAULT_SUPPLEMENTS = [
    {
      id: "creatine",
      name: "Creatine Monohydrate",
      dose: "5 g",
      timing: "With breakfast",
      period: "morning",
      optional: false
    },
    {
      id: "vitamins",
      name: "Daily Vitamins",
      dose: "According to product label",
      timing: "With dinner",
      period: "evening",
      optional: false
    }
  ];

  let editingMealId = null;
  let editingSupplementId = null;
  let lastDate = today();

  /* DATA INITIALIZATION */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function initializeNutrition() {
    if (!Array.isArray(data.mealTemplates)) {
      data.mealTemplates = clone(DEFAULT_MEAL_TEMPLATES);
    }

    if (
      !data.supplementLogs ||
      typeof data.supplementLogs !== "object" ||
      Array.isArray(data.supplementLogs)
    ) {
      data.supplementLogs = {};
    }

    if (data.nutritionVersion !== 83) {
      const existing = Array.isArray(data.supplements)
        ? data.supplements
        : [];

      data.supplements = DEFAULT_SUPPLEMENTS.map(
        supplement => {
          const previous = existing.find(
            item => item.id === supplement.id
          );

          return {
            ...supplement,
            name: previous?.name || supplement.name,
            dose: previous?.dose || supplement.dose
          };
        }
      );

      data.nutritionVersion = 83;
      data.supplementTrackingStart = today();
    }

    if (!Array.isArray(data.supplements)) {
      data.supplements = clone(DEFAULT_SUPPLEMENTS);
    }

    DEFAULT_SUPPLEMENTS.forEach(supplement => {
      if (!data.supplements.some(
        item => item.id === supplement.id
      )) {
        data.supplements.push(clone(supplement));
      }
    });

    if (!data.supplementTrackingStart) {
      data.supplementTrackingStart = today();
    }

    if (
      !Number.isFinite(data.waterGoal) ||
      data.waterGoal <= 0
    ) {
      data.waterGoal = 100;
    }

    if (
      !data.water ||
      typeof data.water !== "object" ||
      Array.isArray(data.water)
    ) {
      data.water = {};
    }
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function shiftDate(date, days) {
    const parsed = new Date(date + "T12:00:00Z");

    parsed.setUTCDate(
      parsed.getUTCDate() + days
    );

    return parsed.toISOString().slice(0, 10);
  }

  function numberFromInput(id, minimum = 0) {
    const input = document.getElementById(id);

    if (!input || input.value.trim() === "") {
      return null;
    }

    const result = Number(input.value);

    return Number.isFinite(result) &&
      result >= minimum
        ? result
        : null;
  }

  /* MEAL TEMPLATES */

  function getMealTemplate(id) {
    return data.mealTemplates.find(
      meal => meal.id === id
    );
  }

  function mealLoggedToday(id) {
    return data.foods.some(food =>
      food.date === today() &&
      food.templateId === id
    );
  }

  window.quickLogMeal = function (id) {
    const meal = getMealTemplate(id);

    if (!meal) return;

    const portion = Number(
      document.getElementById("portion-" + id)
        ?.value || 1
    );

    if (
      !Number.isFinite(portion) ||
      portion <= 0
    ) {
      notify("Enter a valid portion.");
      return;
    }

    if (
      mealLoggedToday(id) &&
      !confirm(
        "This meal is already logged today. " +
        "Add another serving?"
      )
    ) return;

    const record = {
      date: today(),
      meal: meal.meal,
      name: meal.name,
      ingredients: meal.ingredients,
      templateId: id,
      portion,
      calories: round(meal.calories * portion),
      protein: round(meal.protein * portion),
      carbs: round(meal.carbs * portion),
      fat: round(meal.fat * portion)
    };

    data.foods.push(record);

    if (!save()) {
      data.foods.pop();
      notify("Unable to save meal.");
      return;
    }

    render();
    notify("Meal logged.");
  };

  window.editMealTemplate = function (id) {
    editingMealId = id;

    renderNutritionUpgrade();

    document.getElementById("mealTemplateEditor")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
  };

  window.cancelMealEdit = function () {
    editingMealId = null;
    renderNutritionUpgrade();
  };

  window.saveMealTemplate = function () {
    const meal = getMealTemplate(editingMealId);

    if (!meal) return;

    const name = document.getElementById(
      "editMealName"
    )?.value.trim();

    if (!name) {
      notify("Enter a meal name.");
      return;
    }

    const values = {};

    for (const field of [
      "Calories",
      "Protein",
      "Carbs",
      "Fat"
    ]) {
      const result = numberFromInput(
        "editMeal" + field
      );

      if (result === null) {
        notify("Enter valid nutrition values.");
        return;
      }

      values[field.toLowerCase()] = result;
    }

    const original = clone(meal);

    Object.assign(meal, values, {
      name,
      ingredients: document.getElementById(
        "editMealIngredients"
      )?.value || ""
    });

    if (!save()) {
      Object.assign(meal, original);
      notify("Unable to save meal template.");
      return;
    }

    editingMealId = null;

    render();
    notify("Meal template updated.");
  };

  window.resetMealTemplates = function () {
    if (!confirm(
      "Restore the original meal templates? " +
      "Previously logged meals will not change."
    )) return;

    const previous = data.mealTemplates;

    data.mealTemplates = clone(
      DEFAULT_MEAL_TEMPLATES
    );

    if (!save()) {
      data.mealTemplates = previous;
      notify("Unable to restore meal templates.");
      return;
    }

    editingMealId = null;

    render();
    notify("Original meals restored.");
  };

  /* DAILY SUPPLEMENTS */

  function getDailySupplements(period = null) {
    initializeNutrition();

    return data.supplements.filter(supplement =>
      ["creatine", "vitamins"].includes(
        supplement.id
      ) &&
      (!period || supplement.period === period)
    );
  }

  function supplementCompleted(
    id,
    date = today()
  ) {
    initializeNutrition();

    const logs = data.supplementLogs[date];

    return Array.isArray(logs) &&
      logs.includes(id);
  }

  window.toggleSupplement = function (id) {
    initializeNutrition();

    if (!getDailySupplements().some(
      supplement => supplement.id === id
    )) return;

    const date = today();

    const original = Array.isArray(
      data.supplementLogs[date]
    )
      ? [...data.supplementLogs[date]]
      : [];

    const completed = original.includes(id);

    const updated = completed
      ? original.filter(item => item !== id)
      : [...original, id];

    if (updated.length) {
      data.supplementLogs[date] = updated;
    } else {
      delete data.supplementLogs[date];
    }

    if (!save()) {
      if (original.length) {
        data.supplementLogs[date] = original;
      } else {
        delete data.supplementLogs[date];
      }

      notify("Unable to save supplement.");
      return;
    }

    render();

    notify(
      completed
        ? "Supplement unchecked."
        : "Supplement logged."
    );
  };

  /* SUPPLEMENT PREFERENCES */

  window.editDailySupplement = function (id) {
    editingSupplementId = id;
    renderNutritionUpgrade();

    document.getElementById("supplementEditor")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
  };

  window.cancelSupplementEdit = function () {
    editingSupplementId = null;
    renderNutritionUpgrade();
  };

  window.saveDailySupplement = function () {
    const supplement = getDailySupplements().find(
      item => item.id === editingSupplementId
    );

    if (!supplement) return;

    const name = document.getElementById(
      "editSupplementName"
    )?.value.trim();

    const dose = document.getElementById(
      "editSupplementDose"
    )?.value.trim();

    const timing = document.getElementById(
      "editSupplementTiming"
    )?.value.trim();

    const period = document.getElementById(
      "editSupplementPeriod"
    )?.value;

    if (!name || !dose || !timing) {
      notify("Complete all supplement fields.");
      return;
    }

    if (!["morning", "evening"].includes(period)) {
      notify("Choose morning or evening.");
      return;
    }

    const original = clone(supplement);

    Object.assign(supplement, {
      name,
      dose,
      timing,
      period,
      optional: false
    });

    if (!save()) {
      Object.assign(supplement, original);
      notify("Unable to save supplement preferences.");
      return;
    }

    editingSupplementId = null;

    render();
    notify("Supplement preferences updated.");
  };

  /* SUPPLEMENT STATISTICS */

  function supplementStats(
    id,
    start = null,
    end = today()
  ) {
    initializeNutrition();

    const dates = Object.keys(
      data.supplementLogs
    )
      .filter(date =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        (!start || date >= start) &&
        date <= end &&
        date <= today() &&
        supplementCompleted(id, date)
      )
      .sort();

    const effectiveEnd =
      end > today() ? today() : end;

    const trackingStart =
      data.supplementTrackingStart || today();

    const firstDate =
      start && start > trackingStart
        ? start
        : trackingStart;

    const eligibleDays =
      effectiveEnd >= firstDate
        ? Math.floor(
            (
              Date.parse(effectiveEnd + "T00:00:00Z") -
              Date.parse(firstDate + "T00:00:00Z")
            ) / 86400000
          ) + 1
        : 0;

    const eligibleCompletions = dates.filter(
      date => date >= firstDate
    ).length;

    const completed = new Set(dates);

    let currentStreak = 0;
    let longestStreak = 0;
    let runningStreak = 0;
    let previous = null;

    let cursor = completed.has(effectiveEnd)
      ? effectiveEnd
      : shiftDate(effectiveEnd, -1);

    while (completed.has(cursor)) {
      currentStreak++;
      cursor = shiftDate(cursor, -1);
    }

    dates.forEach(date => {
      runningStreak =
        previous &&
        shiftDate(previous, 1) === date
          ? runningStreak + 1
          : 1;

      longestStreak = Math.max(
        longestStreak,
        runningStreak
      );

      previous = date;
    });

    return {
      id,
      completedDays: dates.length,
      eligibleDays,
      eligibleCompletions,
      adherence: eligibleDays
        ? Math.round(
            eligibleCompletions /
            eligibleDays * 100
          )
        : null,
      currentStreak,
      longestStreak,
      dates
    };
  }

  /* HYDRATION */

  window.saveWaterGoal = function () {
    const goal = numberFromInput(
      "waterGoalInput",
      1
    );

    if (goal === null) {
      notify("Enter a valid hydration goal.");
      return;
    }

    const previous = data.waterGoal;

    data.waterGoal = goal;

    if (!save()) {
      data.waterGoal = previous;
      notify("Unable to save hydration goal.");
      return;
    }

    render();
    notify("Hydration goal updated.");
  };

  window.removeWater = function (amount) {
    const date = today();

    const previous = Number(
      data.water[date] || 0
    );

    data.water[date] = Math.max(
      0,
      previous - Number(amount)
    );

    if (!save()) {
      data.water[date] = previous;
      notify("Unable to update hydration.");
      return;
    }

    render();
    notify("Hydration updated.");
  };

  /* NUTRITION STATISTICS */

  function nutritionAverages() {
    const start = shiftDate(today(), -6);

    const entries = data.foods.filter(food =>
      food.date >= start &&
      food.date <= today()
    );

    const dates = new Set(
      entries.map(food => food.date)
    );

    const totals = {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0
    };

    entries.forEach(food => {
      Object.keys(totals).forEach(key => {
        totals[key] += Number(food[key]) || 0;
      });
    });

    const averages = {};

    Object.keys(totals).forEach(key => {
      averages[key] = dates.size
        ? Math.round(totals[key] / dates.size)
        : 0;
    });

    return {
      ...averages,
      days: dates.size
    };
  }

  function nutritionRemaining() {
    const totals = macroTotals();

    const remaining = {};

    [
      "calories",
      "protein",
      "carbs",
      "fat"
    ].forEach(key => {
      remaining[key] = Math.round(
        Number(data.settings[key]) -
        Number(totals[key] || 0)
      );
    });

    return remaining;
  }

  function remainingLabel(amount, unit) {
    return amount >= 0
      ? `${amount}${unit}`
      : `${Math.abs(amount)}${unit} over`;
  }

  /* NUTRITION UI */

  function remainingHTML() {
    const remaining = nutritionRemaining();

    return `
      <div class="nutrition-remaining-grid">

        ${[
          ["Calories", "calories", ""],
          ["Protein", "protein", "g"],
          ["Carbs", "carbs", "g"],
          ["Fat", "fat", "g"]
        ].map(([label, key, unit]) => `
          <div class="nutrition-metric">

            <div class="muted">${label}</div>

            <div class="nutrition-value
              ${remaining[key] < 0
                ? "over-target"
                : "green"}">

              ${remainingLabel(
                remaining[key],
                unit
              )}

            </div>

          </div>
        `).join("")}

      </div>
    `;
  }

  function renderMealEditor() {
    const meal = getMealTemplate(editingMealId);

    if (!meal) return "";

    return `
      <div class="card" id="mealTemplateEditor">

        <h2>Edit Meal Template</h2>

        <label>Meal name</label>

        <input id="editMealName"
               value="${esc(meal.name)}">

        <label>Ingredients and portions</label>

        <textarea id="editMealIngredients"
                  rows="5">${esc(
                    meal.ingredients
                  )}</textarea>

        <label>Calories</label>

        <input id="editMealCalories"
               type="number"
               min="0"
               step="1"
               value="${esc(meal.calories)}">

        <div class="grid">

          ${[
            ["Protein", "protein"],
            ["Carbs", "carbs"],
            ["Fat", "fat"]
          ].map(([label, key]) => `
            <div>
              <label>${label} (g)</label>

              <input id="editMeal${label}"
                     type="number"
                     min="0"
                     step="0.1"
                     value="${esc(meal[key])}">
            </div>
          `).join("")}

        </div>

        <div class="grid">

          <button onclick="saveMealTemplate()">
            Save Changes
          </button>

          <button class="secondary"
                  onclick="cancelMealEdit()">
            Cancel
          </button>

        </div>

        <p class="muted small">
          Changes apply to future meals only.
          Previously logged meals are preserved.
        </p>

      </div>
    `;
  }

  function renderMealTemplates() {
    return data.mealTemplates.map(meal => {
      const logged = mealLoggedToday(meal.id);

      return `
        <div class="meal-template">

          <div class="row">

            <div>
              <div class="muted">
                ${esc(meal.meal).toUpperCase()}
              </div>

              <h3>${esc(meal.name)}</h3>
            </div>

            ${logged
              ? '<span class="green">✓ Logged</span>'
              : ""}

          </div>

          <div class="meal-ingredients">
            ${esc(meal.ingredients)
              .replace(/\n/g, "<br>")}
          </div>

          <div class="meal-macros">
            <strong>${esc(meal.calories)} kcal</strong>
            <span>${esc(meal.protein)}g P</span>
            <span>${esc(meal.carbs)}g C</span>
            <span>${esc(meal.fat)}g F</span>
          </div>

          <div class="meal-actions">

            <select id="portion-${esc(meal.id)}"
                    aria-label="Serving size">

              <option value="0.5">½ serving</option>
              <option value="0.75">¾ serving</option>
              <option value="1" selected>1 serving</option>
              <option value="1.25">1¼ servings</option>
              <option value="1.5">1½ servings</option>
              <option value="2">2 servings</option>

            </select>

            <button data-log-meal="${esc(meal.id)}">
              ${logged ? "+ Add More" : "+ Log Meal"}
            </button>

          </div>

          <button class="secondary small full"
                  data-edit-meal="${esc(meal.id)}">
            Edit Meal
          </button>

        </div>
      `;
    }).join("");
  }

  /* SUPPLEMENT UI */

  function supplementItemHTML(supplement) {
    const checked = supplementCompleted(
      supplement.id
    );

    return `
      <button class="supplement-item
              ${checked ? "supplement-done" : ""}"

              data-toggle-supplement="${esc(
                supplement.id
              )}"

              aria-pressed="${checked}">

        <span class="supplement-check">
          ${checked ? "✓" : ""}
        </span>

        <span class="supplement-details">

          <strong>${esc(supplement.name)}</strong>

          <span class="muted">
            ${esc(supplement.dose)}
          </span>

          <span class="muted small">
            ${esc(supplement.timing)}
          </span>

        </span>

      </button>
    `;
  }

  function supplementGroupHTML(period) {
    const supplements = getDailySupplements(period);

    if (!supplements.length) return "";

    const morning = period === "morning";

    return `
      <div class="supplement-group">

        <div class="supplement-period"
             style="color:${
               morning ? "#fbbf24" : "#a78bfa"
             }">

          ${morning ? "☀️ Morning" : "🌙 Evening"}

        </div>

        ${supplements
          .map(supplementItemHTML)
          .join("")}

      </div>
    `;
  }

  function renderSupplementEditor() {
    const supplement = getDailySupplements().find(
      item => item.id === editingSupplementId
    );

    if (!supplement) return "";

    return `
      <div class="card" id="supplementEditor">

        <h2>Edit Supplement</h2>

        <label>Supplement name</label>

        <input id="editSupplementName"
               maxlength="80"
               value="${esc(supplement.name)}">

        <label>Dosage</label>

        <input id="editSupplementDose"
               maxlength="100"
               value="${esc(supplement.dose)}">

        <label>Timing instructions</label>

        <input id="editSupplementTiming"
               maxlength="100"
               value="${esc(supplement.timing)}">

        <label>Daily routine</label>

        <select id="editSupplementPeriod">

          <option value="morning"
            ${supplement.period === "morning"
              ? "selected" : ""}>
            Morning
          </option>

          <option value="evening"
            ${supplement.period === "evening"
              ? "selected" : ""}>
            Evening
          </option>

        </select>

        <div class="grid">

          <button onclick="saveDailySupplement()">
            Save Changes
          </button>

          <button class="secondary"
                  onclick="cancelSupplementEdit()">
            Cancel
          </button>

        </div>

        <p class="muted small">
          Follow the product label or your
          healthcare professional's instructions
          for vitamin dosage and timing.
        </p>

      </div>
    `;
  }

  function supplementHistoryHTML() {
    const dates = Array.from(
      { length: 7 },
      (_, index) => shiftDate(today(), index - 6)
    );

    return `
      <div class="card">

        <h2>Supplement Consistency</h2>

        <p class="muted small">
          Your last seven days.
        </p>

        <div class="supplement-calendar">

          <span></span>

          ${dates.map(date => `
            <span class="muted small">
              ${new Date(date + "T12:00:00")
                .toLocaleDateString("en-US", {
                  weekday: "short"
                }).slice(0, 1)}
            </span>
          `).join("")}

          ${getDailySupplements().map(supplement => `
            <span class="supplement-calendar-name">
              ${supplement.id === "creatine"
                ? "Creatine"
                : "Vitamins"}
            </span>

            ${dates.map(date => {
              const done = supplementCompleted(
                supplement.id,
                date
              );

              const tracked =
                date >= data.supplementTrackingStart;

              return `
                <span class="supplement-calendar-dot
                  ${done ? "done" : ""}
                  ${!tracked && !done ? "untracked" : ""}"

                  title="${date}">

                  ${done
                    ? "✓"
                    : tracked
                      ? "○"
                      : "—"}

                </span>
              `;
            }).join("")}

          `).join("")}

        </div>

        ${getDailySupplements().map(supplement => {
          const stats = supplementStats(
            supplement.id
          );

          return `
            <div class="supplement-stat-panel">

              <strong>${esc(supplement.name)}</strong>

              <div class="supplement-stat-grid">

                <div>
                  <span class="muted small">
                    Total days
                  </span>
                  <strong>${stats.completedDays}</strong>
                </div>

                <div>
                  <span class="muted small">
                    Current streak
                  </span>
                  <strong>${stats.currentStreak}</strong>
                </div>

                <div>
                  <span class="muted small">
                    Best streak
                  </span>
                  <strong>${stats.longestStreak}</strong>
                </div>

              </div>

            </div>
          `;
        }).join("")}

      </div>
    `;
  }

  /* HYDRATION UI */

  function hydrationHTML() {
    const water = Number(
      data.water[today()] || 0
    );

    const percent = Math.min(
      100,
      water / data.waterGoal * 100
    );

    return `
      <div class="card">

        <h2>Hydration</h2>

        <div class="row">

          <div class="stat green">
            ${water} oz
          </div>

          <div class="muted">
            Goal: ${data.waterGoal} oz
          </div>

        </div>

        <div class="progress">
          <span style="
            width:${percent}%;
            background:#60a5fa">
          </span>
        </div>

        <div class="hydration-buttons">

          <button onclick="addWater(8)">
            +8 oz
          </button>

          <button onclick="addWater(16)">
            +16 oz
          </button>

          <button onclick="addWater(24)">
            +24 oz
          </button>

        </div>

        <button class="secondary full small"
                style="margin-top:10px"
                onclick="removeWater(8)">
          Remove 8 oz
        </button>

        <details style="margin-top:15px">

          <summary class="muted">
            Adjust daily hydration goal
          </summary>

          <label>Daily goal (oz)</label>

          <input id="waterGoalInput"
                 type="number"
                 min="1"
                 value="${data.waterGoal}">

          <button class="secondary full"
                  onclick="saveWaterGoal()">
            Save Goal
          </button>

        </details>

      </div>
    `;
  }

  function nutritionAveragesHTML() {
    const avg = nutritionAverages();

    return `
      <div class="card">

        <h2>7-Day Nutrition Averages</h2>

        ${avg.days ? `

          <div class="nutrition-remaining-grid">

            ${[
              ["Calories", "calories", ""],
              ["Protein", "protein", "g"],
              ["Carbs", "carbs", "g"],
              ["Fat", "fat", "g"]
            ].map(([label, key, unit]) => `
              <div class="nutrition-metric">

                <div class="muted">
                  ${label}
                </div>

                <div class="nutrition-value">
                  ${avg[key]}${unit}
                </div>

                <div class="muted small">
                  Target:
                  ${esc(data.settings[key])}${unit}
                </div>

              </div>
            `).join("")}

          </div>

          <p class="muted small">
            Based on ${avg.days} of the last seven
            days with food entries. Includes today
            if food has been logged. Unlogged days
            are excluded.
          </p>

        ` : `

          <p class="muted">
            Log your meals to see nutrition trends.
          </p>

        `}

      </div>
    `;
  }

  /* MAIN NUTRITION DASHBOARD */

  function renderNutritionUpgrade() {
    initializeNutrition();

    const container = document.getElementById(
      "nutritionUpgrade"
    );

    if (!container) return;

    container.innerHTML = `

      <div class="card remaining-card">

        <div class="muted">
          YOUR DAILY ALLOWANCE
        </div>

        <h2 style="margin-top:8px">
          Remaining Today
        </h2>

        ${remainingHTML()}

        <p class="muted small">
          Use your remaining targets to plan
          dinner and additional snacks.
        </p>

      </div>

      <div class="card">

        <h2>Your Daily Meals</h2>

        <p class="muted small">
          Adjust the serving size and log
          your standard meals with one tap.
        </p>

        ${renderMealTemplates()}

        <button class="secondary full small"
                onclick="resetMealTemplates()">
          Restore Original Meal Plan
        </button>

      </div>

      ${renderMealEditor()}

      <div class="card">

        <h2>Daily Supplements</h2>

        ${supplementGroupHTML("morning")}

        ${supplementGroupHTML("evening")}

        <details style="margin-top:15px">

          <summary class="muted">
            Supplement Preferences
          </summary>

          ${getDailySupplements().map(supplement => `
            <div class="row"
                 style="margin-top:12px">

              <div style="flex:1">

                <strong>
                  ${esc(supplement.name)}
                </strong>

                <div class="muted small">
                  ${esc(supplement.dose)}
                  · ${esc(supplement.period)}
                </div>

              </div>

              <button class="secondary small"
                      data-edit-supplement="${esc(
                        supplement.id
                      )}">
                Edit
              </button>

            </div>
          `).join("")}

        </details>

        <p class="muted small">
          Supplement completion synchronizes
          with your daily routine.
          Protein shakes remain part of your
          food diary.
        </p>

      </div>

      ${renderSupplementEditor()}

      ${hydrationHTML()}

      ${nutritionAveragesHTML()}

      ${supplementHistoryHTML()}

    `;

    renderTodayNutrition();
  }

  /* TODAY DASHBOARD */

  function renderTodayNutrition() {
    const container = document.getElementById(
      "todayNutritionUpgrade"
    );

    if (!container) return;

    /*
      The V8.3 schedule module will provide the
      unified morning and evening routine.

      Retain this container for compatibility
      with other modules, but remove the old
      daily meals and hydration checklist.
    */

    container.innerHTML = "";
    container.style.display = "none";
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    .remaining-card {
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color: #28523b;
    }

    .nutrition-remaining-grid {
      display: grid;
      grid-template-columns: repeat(2,minmax(0,1fr));
      gap: 10px;
      margin: 15px 0;
    }

    .nutrition-metric {
      padding: 14px;
      background: #11161d;
      border-radius: 12px;
      min-width: 0;
    }

    .nutrition-value {
      font-size: 24px;
      font-weight: 700;
      margin: 6px 0;
      overflow-wrap: anywhere;
    }

    .over-target {
      color: #fca5a5;
      font-size: 20px;
    }

    .meal-template {
      border: 1px solid var(--border,#303844);
      background: #161b23;
      padding: 16px;
      border-radius: 14px;
      margin: 14px 0;
    }

    .meal-template h3 {
      margin: 5px 0 12px;
    }

    .meal-ingredients {
      color: #c4cbd4;
      font-size: 13px;
      line-height: 1.8;
    }

    .meal-macros {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 15px 0;
      font-size: 12px;
    }

    .meal-macros span,
    .meal-macros strong {
      background: #303844;
      padding: 6px 9px;
      border-radius: 6px;
    }

    .meal-macros strong {
      color: #4ade80;
    }

    .meal-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 10px;
    }

    .meal-actions select {
      margin: 0;
      font-size: 14px;
    }

    .supplement-group {
      margin: 18px 0;
    }

    .supplement-period {
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .supplement-item {
      display: flex;
      align-items: center;
      width: 100%;
      gap: 12px;
      background: #161b23;
      border: 1px solid var(--border,#303844);
      color: var(--text,#f1f5f9);
      text-align: left;
      margin: 10px 0;
      padding: 15px;
      border-radius: 12px;
    }

    .supplement-done {
      border-color: #28523b;
      background: #172c25;
    }

    .supplement-check {
      width: 25px;
      height: 25px;
      border: 2px solid #68717d;
      border-radius: 7px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .supplement-done .supplement-check {
      background: #4ade80;
      border-color: #4ade80;
      color: #102419;
    }

    .supplement-details {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 14px;
    }

    .hydration-buttons {
      display: grid;
      grid-template-columns: repeat(3,1fr);
      gap: 8px;
      margin-top: 12px;
    }

    .hydration-buttons button {
      background: #233b56;
      color: #93c5fd;
    }

    .supplement-calendar {
      display: grid;
      grid-template-columns:
        minmax(65px,1.6fr) repeat(7,minmax(0,1fr));
      gap: 5px;
      align-items: center;
      text-align: center;
      margin: 15px 0;
    }

    .supplement-calendar-name {
      text-align: left;
      font-size: 12px;
    }

    .supplement-calendar-dot {
      color: #64748b;
      font-size: 17px;
      font-weight: 700;
      padding: 5px 0;
    }

    .supplement-calendar-dot.done {
      color: #4ade80;
    }

    .supplement-calendar-dot.untracked {
      color: #475569;
    }

    .supplement-stat-panel {
      border: 1px solid var(--border,#303844);
      border-radius: 12px;
      padding: 12px;
      margin: 12px 0;
    }

    .supplement-stat-grid {
      display: grid;
      grid-template-columns: repeat(3,minmax(0,1fr));
      gap: 6px;
      margin-top: 12px;
      text-align: center;
    }

    .supplement-stat-grid > div {
      background: #11161d;
      border-radius: 9px;
      padding: 10px 4px;
    }

    .supplement-stat-grid strong {
      display: block;
      color: #4ade80;
      font-size: 20px;
      margin-top: 5px;
    }

    #nutritionUpgrade textarea {
      width: 100%;
      box-sizing: border-box;
    }

  `;

  document.head.appendChild(style);

  /* INSTALL MODULE */

  function installNutrition() {
    initializeNutrition();

    save();

    const nutritionPage =
      document.getElementById("nutrition");

    const todayPage =
      document.getElementById("today");

    if (
      nutritionPage &&
      !document.getElementById("nutritionUpgrade")
    ) {
      const container = document.createElement("div");

      container.id = "nutritionUpgrade";

      const dashboard = document.getElementById(
        "nutritionDashboard"
      );

      if (dashboard) {
        dashboard.after(container);
      } else {
        nutritionPage.appendChild(container);
      }

      container.addEventListener("click", event => {
        const button = event.target.closest("button");

        if (!button) return;

        const actions = {
          logMeal: window.quickLogMeal,
          editMeal: window.editMealTemplate,
          toggleSupplement: window.toggleSupplement,
          editSupplement: window.editDailySupplement
        };

        Object.entries(actions).some(
          ([key, action]) => {
            if (button.dataset[key] === undefined) {
              return false;
            }

            action(button.dataset[key]);

            return true;
          }
        );
      });
    }

    const oldHydration =
      document.getElementById("waterTotal")
        ?.closest(".card");

    if (oldHydration) {
      oldHydration.style.display = "none";
    }

    if (
      todayPage &&
      !document.getElementById(
        "todayNutritionUpgrade"
      )
    ) {
      const container = document.createElement("div");

      container.id = "todayNutritionUpgrade";
      container.style.display = "none";

      todayPage.appendChild(container);
    }

    const previousRender = render;

    render = function (...args) {
      initializeNutrition();

      previousRender.apply(this, args);

      renderNutritionUpgrade();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "nutrition") {
        renderNutritionUpgrade();
      }
    };

    renderNutritionUpgrade();
  }

  /* AUTOMATIC DAILY REFRESH */

  function checkDateChange() {
    const currentDate = today();

    if (currentDate === lastDate) return;

    lastDate = currentDate;

    render();
  }

  setInterval(checkDateChange, 30000);

  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") {
        checkDateChange();
      }
    }
  );

  /* SHARED V8.3 FUNCTIONS */

  window.initializeNutrition =
    initializeNutrition;

  window.getDailySupplements =
    getDailySupplements;

  window.isSupplementCompleted =
    supplementCompleted;

  window.getSupplementStats =
    supplementStats;

  window.renderNutritionUpgrade =
    renderNutritionUpgrade;

  window.renderTodayNutrition =
    renderTodayNutrition;

  window.getNutritionAverages =
    nutritionAverages;

  window.getNutritionRemaining =
    nutritionRemaining;

  installNutrition();

})();
