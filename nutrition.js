
/* Fitness Tracker V3 — Nutrition & Supplements */

const DEFAULT_MEAL_TEMPLATES = [
  {
    id: "breakfast",
    meal: "Breakfast",
    name: "Standard Breakfast",
    ingredients: "3 large eggs\n250g nonfat Greek yogurt\n100g mixed berries\n30g granola",
    calories: 570,
    protein: 48,
    carbs: 47,
    fat: 21
  },
  {
    id: "lunch",
    meal: "Lunch",
    name: "Standard Lunch",
    ingredients: "8 oz raw 93/7 ground beef\n1.5 cups cooked white rice\n1 cup mixed vegetables",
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
    dose: "5g",
    timing: "With breakfast",
    optional: false
  },
  {
    id: "caffeine",
    name: "Caffeine",
    dose: "100–200mg",
    timing: "Pre-workout, if needed",
    optional: true
  },
  {
    id: "electrolytes",
    name: "Electrolytes",
    dose: "According to sweat loss",
    timing: "During or after exercise",
    optional: true
  },
  {
    id: "fishoil",
    name: "Fish Oil",
    dose: "According to product label",
    timing: "With a meal",
    optional: true
  }
];

function initializeNutrition() {
  if (!Array.isArray(data.mealTemplates)) {
    data.mealTemplates = JSON.parse(
      JSON.stringify(DEFAULT_MEAL_TEMPLATES)
    );
  }

  if (!Array.isArray(data.supplements)) {
    data.supplements = JSON.parse(
      JSON.stringify(DEFAULT_SUPPLEMENTS)
    );
  }

  if (!data.supplementLogs ||
      typeof data.supplementLogs !== "object") {
    data.supplementLogs = {};
  }

  if (!Number.isFinite(data.waterGoal) ||
      data.waterGoal <= 0) {
    data.waterGoal = 100;
  }
}

initializeNutrition();
save();

let editingMealId = null;

function getMealTemplate(id) {
  return data.mealTemplates.find(m => m.id === id);
}

function mealLoggedToday(id) {
  return data.foods.some(f =>
    f.date === today() && f.templateId === id
  );
}

function quickLogMeal(id) {
  const meal = getMealTemplate(id);
  if (!meal) return;

  const portionInput = $("portion-" + id);
  const portion = Number(portionInput?.value || 1);

  if (!Number.isFinite(portion) || portion <= 0) {
    return notify("Enter a valid portion");
  }

  if (mealLoggedToday(id) &&
      !confirm("This meal is already logged today. Add another serving?")) {
    return;
  }

  const round = n => Math.round(n * 10) / 10;

  data.foods.push({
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
  });

  commit("Meal logged");
}

function editMealTemplate(id) {
  editingMealId = id;
  renderNutritionUpgrade();

  setTimeout(() => {
    $("mealTemplateEditor")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }, 50);
}

function cancelMealEdit() {
  editingMealId = null;
  renderNutritionUpgrade();
}

function saveMealTemplate() {
  const meal = getMealTemplate(editingMealId);
  if (!meal) return;

  const name = value("editMealName").trim();

  if (!name) {
    return notify("Enter a meal name");
  }

  const fields = [
    "Calories",
    "Protein",
    "Carbs",
    "Fat"
  ];

  if (!fields.every(f =>
    validNumber("editMeal" + f)
  )) {
    return notify("Enter valid nutrition values");
  }

  meal.name = name;
  meal.ingredients = value("editMealIngredients");
  meal.calories = number("editMealCalories");
  meal.protein = number("editMealProtein");
  meal.carbs = number("editMealCarbs");
  meal.fat = number("editMealFat");

  editingMealId = null;
  commit("Meal template updated");
}

function resetMealTemplates() {
  if (!confirm(
    "Restore the original meal templates? Previously logged meals will not change."
  )) return;

  data.mealTemplates = JSON.parse(
    JSON.stringify(DEFAULT_MEAL_TEMPLATES)
  );

  editingMealId = null;
  commit("Original meals restored");
}

function toggleSupplement(id) {
  const date = today();

  if (!Array.isArray(data.supplementLogs[date])) {
    data.supplementLogs[date] = [];
  }

  const logs = data.supplementLogs[date];

  if (logs.includes(id)) {
    data.supplementLogs[date] =
      logs.filter(item => item !== id);

    commit("Supplement unchecked");
  } else {
    logs.push(id);
    commit("Supplement logged");
  }
}

function saveWaterGoal() {
  if (!validNumber("waterGoalInput", 1)) {
    return notify("Enter a valid hydration goal");
  }

  data.waterGoal = number("waterGoalInput");
  commit("Hydration goal updated");
}

function removeWater(amount) {
  data.water[today()] = Math.max(
    0,
    (data.water[today()] || 0) - amount
  );

  commit("Hydration updated");
}

function nutritionAverages() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 6);

  const entries = data.foods.filter(f =>
    f.date >= dateKey(cutoff) &&
    f.date <= today()
  );

  const dates = [...new Set(
    entries.map(f => f.date)
  )];

  const totals = entries.reduce((sum, f) => {
    ["calories", "protein", "carbs", "fat"]
      .forEach(k => {
        sum[k] += Number(f[k]) || 0;
      });

    return sum;
  }, {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0
  });

  const averages = {};

  Object.keys(totals).forEach(k => {
    averages[k] = dates.length
      ? Math.round(totals[k] / dates.length)
      : 0;
  });

  return {
    ...averages,
    days: dates.length
  };
}

function nutritionRemaining() {
  const totals = macroTotals();

  return {
    calories: Math.round(
      data.settings.calories - totals.calories
    ),
    protein: Math.round(
      data.settings.protein - totals.protein
    ),
    carbs: Math.round(
      data.settings.carbs - totals.carbs
    ),
    fat: Math.round(
      data.settings.fat - totals.fat
    )
  };
}

function remainingLabel(amount, unit) {
  return amount >= 0
    ? `${amount}${unit}`
    : `${Math.abs(amount)}${unit} over`;
}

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
            ${remaining[key] < 0 ? "over-target" : "green"}">
            ${remainingLabel(remaining[key], unit)}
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
        value="${escapeHTML(meal.name)}">

      <label>Ingredients and portions</label>
      <textarea id="editMealIngredients"
        rows="5">${escapeHTML(meal.ingredients)}</textarea>

      <label>Calories</label>
      <input id="editMealCalories"
        type="number" min="0" step="1"
        value="${meal.calories}">

      <div class="grid">
        <div>
          <label>Protein (g)</label>
          <input id="editMealProtein"
            type="number" min="0" step="0.1"
            value="${meal.protein}">
        </div>

        <div>
          <label>Carbs (g)</label>
          <input id="editMealCarbs"
            type="number" min="0" step="0.1"
            value="${meal.carbs}">
        </div>

        <div>
          <label>Fat (g)</label>
          <input id="editMealFat"
            type="number" min="0" step="0.1"
            value="${meal.fat}">
        </div>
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

      <p class="muted">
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
              ${escapeHTML(meal.meal).toUpperCase()}
            </div>

            <h3>${escapeHTML(meal.name)}</h3>
          </div>

          ${logged
            ? '<span class="green">✓ Logged</span>'
            : ""}
        </div>

        <div class="meal-ingredients">
          ${escapeHTML(meal.ingredients)
            .replace(/\n/g, "<br>")}
        </div>

        <div class="meal-macros">
          <strong>${meal.calories} kcal</strong>
          <span>${meal.protein}g P</span>
          <span>${meal.carbs}g C</span>
          <span>${meal.fat}g F</span>
        </div>

        <div class="meal-actions">
          <select id="portion-${meal.id}"
            aria-label="Serving size">
            <option value="0.5">½ serving</option>
            <option value="0.75">¾ serving</option>
            <option value="1" selected>1 serving</option>
            <option value="1.25">1¼ servings</option>
            <option value="1.5">1½ servings</option>
            <option value="2">2 servings</option>
          </select>

          <button
            onclick="quickLogMeal('${meal.id}')">
            ${logged ? "+ Add More" : "+ Log Meal"}
          </button>
        </div>

        <button class="secondary small full"
          onclick="editMealTemplate('${meal.id}')">
          Edit Meal
        </button>

      </div>
    `;
  }).join("");
}

function renderSupplements() {
  const logs = data.supplementLogs[today()] || [];

  return data.supplements.map(s => {
    const checked = logs.includes(s.id);

    return `
      <button class="supplement-item
        ${checked ? "supplement-done" : ""}"
        onclick="toggleSupplement('${s.id}')"
        aria-pressed="${checked}">

        <span class="supplement-check">
          ${checked ? "✓" : ""}
        </span>

        <span class="supplement-details">
          <strong>${escapeHTML(s.name)}</strong>
          <span class="muted">
            ${escapeHTML(s.dose)} ·
            ${escapeHTML(s.timing)}
          </span>
          ${s.optional
            ? '<span class="optional-label">Optional</span>'
            : ""}
        </span>

      </button>
    `;
  }).join("");
}

function renderNutritionUpgrade() {
  initializeNutrition();

  const container = $("nutritionUpgrade");
  if (!container) return;

  const avg = nutritionAverages();
  const water = data.water[today()] || 0;
  const waterPercent = Math.min(
    100, water / data.waterGoal * 100
  );

  container.innerHTML = `
    <div class="card remaining-card">
      <div class="muted">YOUR DAILY ALLOWANCE</div>
      <h2 style="margin-top:8px">Remaining Today</h2>

      ${remainingHTML()}

      <p class="muted">
        Use these remaining targets to plan
        dinner and any additional snacks.
      </p>
    </div>

    <div class="card">
      <h2>Your Daily Meals</h2>

      <p class="muted">
        Your standard meal plan.
        Adjust the serving size and log with one tap.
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

      ${renderSupplements()}

      <p class="muted">
        Optional supplements are not required
        for daily completion.
        Log protein shakes in your food diary.
      </p>
    </div>

    <div class="card">
      <h2>Hydration</h2>

      <div class="row">
        <div class="stat green">${water} oz</div>
        <div class="muted">Goal: ${data.waterGoal} oz</div>
      </div>

      <div class="progress">
        <span style="
          width:${waterPercent}%;
          background:#60a5fa">
        </span>
      </div>

      <div class="hydration-buttons">
        <button onclick="addWater(8)">+8 oz</button>
        <button onclick="addWater(16)">+16 oz</button>
        <button onclick="addWater(24)">+24 oz</button>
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
          type="number" min="1"
          value="${data.waterGoal}">

        <button class="secondary full"
          onclick="saveWaterGoal()">
          Save Goal
        </button>
      </details>
    </div>

    <div class="card">
      <h2>7-Day Nutrition Averages</h2>

      ${avg.days ? `
        <div class="nutrition-remaining-grid">
          ${[
            ["Calories", "calories", ""],
            ["Protein", "protein", "g"],
            ["Carbs", "carbs", "g"],
            ["Fat", "fat", "g"]
          ].map(([label,key,unit]) => `
            <div class="nutrition-metric">
              <div class="muted">${label}</div>
              <div class="nutrition-value">
                ${avg[key]}${unit}
              </div>
              <div class="muted">
                Target: ${data.settings[key]}${unit}
              </div>
            </div>
          `).join("")}
        </div>

        <p class="muted">
          Based on ${avg.days} of the last 7 days
          with food entries.
          Unlogged days are excluded.
        </p>
      ` : `
        <p class="muted">
          Log your meals to see nutrition trends.
        </p>
      `}
    </div>
  `;

  renderTodayNutrition();
}

function renderTodayNutrition() {
  const container = $("todayNutritionUpgrade");
  if (!container) return;

  const logs = data.supplementLogs[today()] || [];

  const required = data.supplements.filter(
    s => !s.optional
  );

  const completed = required.filter(
    s => logs.includes(s.id)
  ).length;

  const water = data.water[today()] || 0;

  const meals = data.mealTemplates.filter(
    m => mealLoggedToday(m.id)
  ).length;

  container.innerHTML = `
    <div class="card">
      <h2>Daily Habits</h2>

      <div class="habit-row">
        <span>Standard meals</span>
        <strong class="green">
          ${meals} / ${data.mealTemplates.length}
        </strong>
      </div>

      <div class="habit-row">
        <span>Daily supplements</span>
        <strong class="green">
          ${completed} / ${required.length}
        </strong>
      </div>

      <div class="habit-row">
        <span>Water intake</span>
        <strong class="green">
          ${water} / ${data.waterGoal} oz
        </strong>
      </div>

      <button class="secondary full"
        style="margin-top:15px"
        onclick="navigate('nutrition')">
        Manage Nutrition & Supplements
      </button>
    </div>
  `;
}

const nutritionStyle = document.createElement("style");

nutritionStyle.textContent = `
  .remaining-card {
    background: linear-gradient(
      145deg, #172c25, #1c222b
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
    border: 1px solid var(--border);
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

  .supplement-item {
    display: flex;
    align-items: center;
    width: 100%;
    gap: 12px;
    background: #161b23;
    border: 1px solid var(--border);
    color: var(--text);
    text-align: left;
    margin: 10px 0;
    padding: 15px;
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

  .optional-label {
    font-size: 11px;
    color: #9ca3af;
    font-weight: 400;
  }

  .hydration-buttons {
    display: grid;
    grid-template-columns: repeat(3,1fr);
    gap: 8px;
  }

  .hydration-buttons button {
    background: #233b56;
    color: #93c5fd;
  }

  .habit-row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    padding: 13px 0;
    border-bottom: 1px solid var(--border);
    font-size: 14px;
  }
`;

document.head.appendChild(nutritionStyle);

/* Insert new nutrition interface */

const nutritionContainer = document.createElement("div");
nutritionContainer.id = "nutritionUpgrade";

$("nutritionDashboard").after(nutritionContainer);

/* Hide the old hydration card to avoid duplicates */

const oldHydration = $("waterTotal")?.closest(".card");

if (oldHydration) {
  oldHydration.style.display = "none";
}

/* Add daily habits to the home screen */

const todayNutritionContainer =
  document.createElement("div");

todayNutritionContainer.id = "todayNutritionUpgrade";

$("today").querySelector(".grid")
  .after(todayNutritionContainer);

/* Extend existing render without replacing app logic */

const nutritionPreviousRender = render;

render = function() {
  initializeNutrition();
  nutritionPreviousRender();
  renderNutritionUpgrade();
};

render();
