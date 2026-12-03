
/* =====================================================
   FITNESS TRACKER V8.3
   Simplified Weekly Program Assessments
   ===================================================== */

(function () {
  "use strict";

  const DAY_MS = 86400000;

  let selectedWeek = null;

  const RATINGS = [
    {
      key: "strengthFeeling",
      label: "Strength Performance",
      low: "Declining",
      high: "Improving"
    },
    {
      key: "runningFeeling",
      label: "Running Performance",
      low: "Declining",
      high: "Improving"
    },
    {
      key: "difficulty",
      label: "Workout Difficulty",
      low: "Too easy",
      high: "Too hard"
    },
    {
      key: "nutrition",
      label: "Nutrition Consistency",
      low: "Poor",
      high: "Excellent"
    },
    {
      key: "hunger",
      label: "Hunger Levels",
      low: "Low",
      high: "High"
    }
  ];

  /* DATA INITIALIZATION */

  function initializeReviews() {
    if (!Array.isArray(data.weeklyReviews)) {
      data.weeklyReviews = [];
    }

    /*
      Historical recovery records are preserved
      for backup and compatibility.

      No new daily recovery entries are created.
    */

    if (!Array.isArray(data.recoveryLogs)) {
      data.recoveryLogs = [];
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

  /* DATE UTILITIES */

  function dateNumber(date) {
    return Date.parse(date + "T00:00:00Z");
  }

  function addDays(date, days) {
    return new Date(
      dateNumber(date) + days * DAY_MS
    ).toISOString().slice(0, 10);
  }

  function formatDate(date) {
    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      });
  }

  function weekday(date) {
    return new Date(
      date + "T12:00:00"
    ).getDay();
  }

  function weekDates(week) {
    const start = addDays(
      data.settings.startDate,
      (week - 1) * 7
    );

    return {
      start,
      end: addDays(start, 6)
    };
  }

  function availableWeeks() {
    const elapsed = Math.floor(
      (
        dateNumber(today()) -
        dateNumber(data.settings.startDate)
      ) / DAY_MS
    );

    if (!Number.isFinite(elapsed) || elapsed < 0) {
      return 0;
    }

    return Math.min(
      12,
      Math.floor(elapsed / 7) + 1
    );
  }

  function getWeeklyEntry(week) {
    initializeReviews();

    return data.weeklyReviews.find(review =>
      Number(review.week) === Number(week) &&
      (
        !review.programStartDate ||
        review.programStartDate ===
          data.settings.startDate
      )
    ) || null;
  }

  function getSelectedWeek() {
    const available = availableWeeks();

    if (!available) return null;

    if (
      selectedWeek === null ||
      selectedWeek > available ||
      selectedWeek < 1
    ) {
      selectedWeek = available;
    }

    return selectedWeek;
  }

  /* WEEKLY STATISTICS */

  function average(values) {
    const valid = values.filter(
      value => Number.isFinite(value)
    );

    if (!valid.length) return null;

    return valid.reduce(
      (total, value) => total + value,
      0
    ) / valid.length;
  }

  function weeklyStatistics(week) {
    const dates = weekDates(week);

    const effectiveEnd =
      dates.end > today()
        ? today()
        : dates.end;

    const inWeek = record =>
      record.date >= dates.start &&
      record.date <= effectiveEnd;

    const sets = (data.sets || [])
      .filter(inWeek);

    const runs = (data.runs || [])
      .filter(inWeek);

    const foods = (data.foods || [])
      .filter(inWeek);

    const weights = (data.weights || [])
      .filter(inWeek);

    let plannedStrength = 0;
    let completedStrength = 0;

    let plannedRuns = 0;
    let completedRuns = 0;

    let cursor = dates.start;

    while (cursor <= effectiveEnd) {
      const day = weekday(cursor);

      const workout =
        typeof PROGRAM !== "undefined"
          ? PROGRAM[day]
          : null;

      if (workout?.exercises?.length) {
        plannedStrength++;

        if (
          typeof window.strengthComplete ===
          "function" &&
          window.strengthComplete(cursor)
        ) {
          completedStrength++;
        }
      }

      const prescription =
        typeof window.runPrescription === "function"
          ? window.runPrescription(day, week)
          : null;

      if (prescription) {
        plannedRuns++;

        if (
          typeof window.runningComplete ===
          "function" &&
          window.runningComplete(cursor)
        ) {
          completedRuns++;
        }
      }

      cursor = addDays(cursor, 1);
    }

    const foodDays = {};

    foods.forEach(food => {
      if (!foodDays[food.date]) {
        foodDays[food.date] = {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0
        };
      }

      Object.keys(foodDays[food.date])
        .forEach(key => {
          foodDays[food.date][key] +=
            Number(food[key]) || 0;
        });
    });

    /*
      Exclude today's potentially incomplete
      nutrition totals from daily averages.
    */

    const nutritionDays = Object.entries(foodDays)
      .filter(([date]) => date < today())
      .map(([, totals]) => totals);

    const dailyWeights = {};

    weights.forEach(record => {
      const weight = Number(
        record.weight ??
        record.value ??
        record.lbs
      );

      if (!Number.isFinite(weight) || weight <= 0) {
        return;
      }

      if (!dailyWeights[record.date]) {
        dailyWeights[record.date] = [];
      }

      dailyWeights[record.date].push(weight);
    });

    const weightAverages = Object.values(
      dailyWeights
    ).map(average);

    const runningMiles = runs.reduce(
      (total, run) =>
        total + (Number(run.miles) || 0),
      0
    );

    const runningMinutes = runs.reduce(
      (total, run) =>
        total + (Number(run.minutes) || 0),
      0
    );

    return {
      week,
      start: dates.start,
      end: dates.end,
      effectiveEnd,

      plannedStrength,
      completedStrength,

      plannedRuns,
      completedRuns,

      strengthSets: sets.length,
      runningSessions: runs.length,
      runningMiles,
      runningMinutes,

      averageCalories: average(
        nutritionDays.map(day => day.calories)
      ),

      averageProtein: average(
        nutritionDays.map(day => day.protein)
      ),

      averageCarbs: average(
        nutritionDays.map(day => day.carbs)
      ),

      averageFat: average(
        nutritionDays.map(day => day.fat)
      ),

      nutritionDays: nutritionDays.length,

      averageWeight: average(weightAverages),

      weightDays: weightAverages.length
    };
  }

  /* SAVE WEEKLY REVIEW */

  window.changeRecoveryWeek = function (week) {
    const number = Number(week);

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > availableWeeks()
    ) return;

    selectedWeek = number;

    renderWeeklyReviews();
  };

  window.saveWeeklyRecovery = function () {
    initializeReviews();

    const week = getSelectedWeek();

    if (!week || week > availableWeeks()) {
      notify("This week is not available yet.");
      return;
    }

    const ratings = {};

    for (const rating of RATINGS) {
      const input = document.querySelector(
        `input[name="review-${rating.key}"]:checked`
      );

      const value = Number(input?.value);

      if (
        !Number.isInteger(value) ||
        value < 1 ||
        value > 5
      ) {
        notify("Complete all five weekly ratings.");
        return;
      }

      ratings[rating.key] = value;
    }

    const existing = getWeeklyEntry(week);
    const dates = weekDates(week);

    const record = {
      ...(existing || {}),

      week,

      date: today(),

      programStartDate:
        data.settings.startDate,

      weekStartDate: dates.start,
      weekEndDate: dates.end,

      ...ratings,

      pain: document.getElementById(
        "weeklyReviewPain"
      )?.value.trim() || "",

      wins: document.getElementById(
        "weeklyReviewWins"
      )?.value.trim() || "",

      challenges: document.getElementById(
        "weeklyReviewChallenges"
      )?.value.trim() || "",

      notes: document.getElementById(
        "weeklyReviewNotes"
      )?.value.trim() || "",

      reviewVersion: "8.3",

      updatedAt: new Date().toISOString()
    };

    const index = existing
      ? data.weeklyReviews.indexOf(existing)
      : -1;

    if (index >= 0) {
      data.weeklyReviews[index] = record;
    } else {
      data.weeklyReviews.push(record);
    }

    if (!save()) {
      if (index >= 0) {
        data.weeklyReviews[index] = existing;
      } else {
        data.weeklyReviews.pop();
      }

      notify("Unable to save weekly review.");
      return;
    }

    render();
    renderWeeklyReviews();

    notify(
      existing
        ? "Weekly review updated."
        : "Weekly review saved."
    );
  };

  /* DELETE WEEKLY REVIEW */

  window.deleteWeeklyRecovery = function () {
    const week = getSelectedWeek();

    const existing = getWeeklyEntry(week);

    if (!existing) return;

    if (!confirm(
      `Delete your Week ${week} review? ` +
      "Your workout and nutrition logs " +
      "will not be affected."
    )) return;

    const index = data.weeklyReviews.indexOf(
      existing
    );

    data.weeklyReviews.splice(index, 1);

    if (!save()) {
      data.weeklyReviews.splice(
        index,
        0,
        existing
      );

      notify("Unable to delete weekly review.");
      return;
    }

    render();
    renderWeeklyReviews();

    notify("Weekly review deleted.");
  };

  /* WEEKLY REVIEW NAVIGATION */

  window.openWeeklyAssessment = function (week) {
    const available = availableWeeks();

    if (
      Number.isInteger(Number(week)) &&
      Number(week) >= 1 &&
      Number(week) <= available
    ) {
      selectedWeek = Number(week);
    } else {
      selectedWeek = available || null;
    }

    navigate("progress");

    renderWeeklyReviews();

    document.getElementById("recoveryDashboard")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  };

  /* WEEKLY TRACKER */

  function weeklyTrackerHTML() {
    const available = availableWeeks();

    const completed = Array.from(
      { length: 12 },
      (_, index) => index + 1
    ).filter(week =>
      Boolean(getWeeklyEntry(week))
    ).length;

    return `
      <div class="card weekly-review-card">

        <div class="review-eyebrow">
          PROGRAM CHECK-INS
        </div>

        <div class="review-row">

          <h2>Weekly Assessments</h2>

          <span class="review-green">
            ${completed}/12
          </span>

        </div>

        <p class="muted small">
          Complete a short review each Sunday
          to document how your program is going.
        </p>

        <div class="review-progress">
          <div style="width:${completed / 12 * 100}%">
          </div>
        </div>

        <div class="review-week-grid">

          ${Array.from(
            { length: 12 },
            (_, index) => {
              const week = index + 1;

              const saved = Boolean(
                getWeeklyEntry(week)
              );

              const selected =
                week === selectedWeek;

              return `
                <button
                  class="review-week
                    ${saved ? "review-week-done" : ""}
                    ${selected ? "review-week-selected" : ""}"

                  onclick="changeRecoveryWeek(${week})"

                  ${week > available ? "disabled" : ""}>

                  <span>W${week}</span>

                  <small>
                    ${saved
                      ? "✓"
                      : week > available
                        ? "—"
                        : "○"}
                  </small>

                </button>
              `;
            }
          ).join("")}

        </div>

        <div class="review-legend">

          <span>
            <i style="background:#4ade80"></i>
            Saved
          </span>

          <span>
            <i style="background:#60a5fa"></i>
            Selected
          </span>

          <span>
            <i style="background:#475569"></i>
            Upcoming
          </span>

        </div>

      </div>
    `;
  }

  /* AUTOMATIC STATISTICS */

  function displayAverage(value, unit = "") {
    if (value === null) return "—";

    return Math.round(value) + unit;
  }

  function weeklyStatsHTML(stats) {
    const metrics = [
      [
        "Scheduled strength",
        `${stats.completedStrength}/${stats.plannedStrength}`
      ],
      [
        "Scheduled runs",
        `${stats.completedRuns}/${stats.plannedRuns}`
      ],
      [
        "Total strength sets",
        stats.strengthSets
      ],
      [
        "Running distance",
        `${stats.runningMiles.toFixed(2)} mi`
      ],
      [
        "Average calories",
        displayAverage(stats.averageCalories)
      ],
      [
        "Average protein",
        displayAverage(stats.averageProtein, " g")
      ],
      [
        "Average bodyweight",
        stats.averageWeight === null
          ? "—"
          : `${stats.averageWeight.toFixed(1)} lbs`
      ],
      [
        "Running time",
        `${Math.round(stats.runningMinutes)} min`
      ]
    ];

    return `
      <div class="card">

        <div class="review-eyebrow">
          AUTOMATIC WEEKLY SUMMARY
        </div>

        <h2>Week ${stats.week} Statistics</h2>

        <div class="muted small">
          ${formatDate(stats.start)} –
          ${formatDate(stats.end)}
        </div>

        <div class="review-stat-grid">

          ${metrics.map(([label, value]) => `
            <div class="review-stat">

              <span class="muted small">
                ${esc(label)}
              </span>

              <strong>${esc(value)}</strong>

            </div>
          `).join("")}

        </div>

        <p class="muted small">
          Automatically calculated from your logs.
          Nutrition averages exclude today and
          days without food entries. Scheduled
          session targets include days through today.
          Activity totals include independent training.
        </p>

        ${stats.end > today() ? `
          <p class="muted small">
            This week is still in progress.
            Statistics will continue updating.
          </p>
        ` : ""}

      </div>
    `;
  }

  /* RATING INPUTS */

  function ratingHTML(rating, existing) {
    const previous = Number(
      existing?.[rating.key]
    );

    return `
      <fieldset class="review-rating">

        <legend>${esc(rating.label)}</legend>

        <div class="review-rating-options">

          ${[1, 2, 3, 4, 5].map(value => `
            <label>

              <input
                type="radio"
                name="review-${rating.key}"
                value="${value}"
                ${previous === value ? "checked" : ""}>

              <span>${value}</span>

            </label>
          `).join("")}

        </div>

        <div class="review-row muted small">

          <span>${esc(rating.low)}</span>

          <span>${esc(rating.high)}</span>

        </div>

      </fieldset>
    `;
  }

  /* WEEKLY ASSESSMENT FORM */

  function weeklyFormHTML(week) {
    const existing = getWeeklyEntry(week);

    return `
      <div class="card"
           id="weeklyReviewForm">

        <div class="review-row">

          <h2>Week ${week} Review</h2>

          ${existing ? `
            <span class="review-green">
              ✓ Saved
            </span>
          ` : ""}

        </div>

        <p class="muted small">
          Rate your overall experience this week.
          No sleep, HRV or recovery scores required.
        </p>

        ${RATINGS.map(rating =>
          ratingHTML(rating, existing)
        ).join("")}

        <label for="weeklyReviewPain">
          Any pain or discomfort?
        </label>

        <textarea
          id="weeklyReviewPain"
          rows="2"
          maxlength="1000"
          placeholder="Optional. Describe any unusual discomfort."
        >${esc(existing?.pain || "")}</textarea>

        <label for="weeklyReviewWins">
          Biggest Wins This Week
        </label>

        <textarea
          id="weeklyReviewWins"
          rows="3"
          maxlength="2000"
          placeholder="New PRs, better runs, consistency..."
        >${esc(existing?.wins || "")}</textarea>

        <label for="weeklyReviewChallenges">
          Challenges or Adjustments
        </label>

        <textarea
          id="weeklyReviewChallenges"
          rows="3"
          maxlength="2000"
          placeholder="Exercises, workload, diet or scheduling..."
        >${esc(existing?.challenges || "")}</textarea>

        <details class="review-extra-notes">

          <summary class="muted">
            Additional Notes (Optional)
          </summary>

          <textarea
            id="weeklyReviewNotes"
            rows="3"
            maxlength="3000"
            placeholder="Anything else worth remembering?"
          >${esc(existing?.notes || "")}</textarea>

        </details>

        <button
          class="full"
          onclick="saveWeeklyRecovery()">

          ${existing
            ? "Update Weekly Review"
            : "Save Weekly Review"}

        </button>

        ${existing ? `
          <p class="muted small">
            Last saved:
            ${esc(
              existing.updatedAt
                ? new Date(existing.updatedAt)
                    .toLocaleDateString()
                : existing.date
            )}
          </p>

          <button
            class="secondary full small"
            onclick="deleteWeeklyRecovery()">
            Delete Review
          </button>
        ` : ""}

      </div>
    `;
  }

  /* REVIEW HISTORY */

  function reviewHistoryHTML() {
    const reviews = Array.from(
      { length: 12 },
      (_, index) => getWeeklyEntry(index + 1)
    ).filter(Boolean);

    if (!reviews.length) return "";

    return `
      <div class="card">

        <h2>Review History</h2>

        ${reviews.reverse().map(review => `
          <div class="review-history-item">

            <div class="review-row">

              <strong>
                Week ${Number(review.week)}
              </strong>

              <button
                class="secondary small"
                onclick="openWeeklyAssessment(
                  ${Number(review.week)}
                )">
                View
              </button>

            </div>

            ${review.wins ? `
              <p class="small">
                <strong>Wins:</strong>
                ${esc(review.wins)}
              </p>
            ` : ""}

            ${review.challenges ? `
              <p class="muted small">
                <strong>Challenges:</strong>
                ${esc(review.challenges)}
              </p>
            ` : ""}

          </div>
        `).join("")}

      </div>
    `;
  }

  /* MAIN DASHBOARD */

  function renderWeeklyReviews() {
    initializeReviews();

    const container = document.getElementById(
      "recoveryDashboard"
    );

    if (!container) return;

    const week = getSelectedWeek();

    if (!week) {
      container.innerHTML = `

        ${weeklyTrackerHTML()}

        <div class="card">

          <h2>Your First Weekly Review</h2>

          <p class="muted">
            Weekly assessments become available
            when your training program begins.
          </p>

          <p class="muted small">
            Program start:
            ${formatDate(data.settings.startDate)}
          </p>

        </div>

      `;

      return;
    }

    container.innerHTML = `

      ${weeklyTrackerHTML()}

      ${weeklyStatsHTML(
        weeklyStatistics(week)
      )}

      ${weeklyFormHTML(week)}

      ${reviewHistoryHTML()}

    `;
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #recoveryDashboard {
      scroll-margin-top: 20px;
    }

    .weekly-review-card {
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color: #28523b;
    }

    .review-eyebrow {
      font-size: 11px;
      letter-spacing: 1.3px;
      font-weight: 700;
      color: #4ade80;
      margin-bottom: 8px;
    }

    .review-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .review-green {
      color: #4ade80;
      font-weight: 700;
    }

    .review-progress {
      height: 8px;
      border-radius: 20px;
      overflow: hidden;
      background: #303844;
      margin: 15px 0;
    }

    .review-progress > div {
      height: 100%;
      background: #4ade80;
      border-radius: 20px;
    }

    .review-week-grid {
      display: grid;
      grid-template-columns:
        repeat(6,minmax(0,1fr));
      gap: 7px;
      margin-top: 15px;
    }

    .review-week {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 55px;
      min-width: 0;
      padding: 8px 3px;
      margin: 0;
      background: #303844;
      color: #e2e8f0;
      border: 1px solid transparent;
      border-radius: 9px;
      font-size: 12px;
      gap: 5px;
    }

    .review-week small {
      font-size: 13px;
    }

    .review-week-done {
      background: #254735;
      color: #86efac;
      border-color: #4ade80;
    }

    .review-week-selected {
      outline: 2px solid #60a5fa;
      outline-offset: 1px;
    }

    .review-week:disabled {
      opacity: .35;
      cursor: default;
    }

    .review-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 15px;
      color: #94a3b8;
      font-size: 11px;
    }

    .review-legend span {
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .review-legend i {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }

    .review-stat-grid {
      display: grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap: 10px;
      margin: 15px 0;
    }

    .review-stat {
      padding: 14px;
      border-radius: 12px;
      background: #11161d;
    }

    .review-stat strong {
      display: block;
      font-size: 21px;
      color: #4ade80;
      margin-top: 7px;
    }

    .review-rating {
      border: 0;
      padding: 0;
      margin: 22px 0;
      min-width: 0;
    }

    .review-rating legend {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 10px;
    }

    .review-rating-options {
      display: grid;
      grid-template-columns:
        repeat(5,minmax(0,1fr));
      gap: 8px;
      margin-bottom: 8px;
    }

    .review-rating-options label {
      position: relative;
      margin: 0;
      cursor: pointer;
    }

    .review-rating-options input {
      position: absolute;
      opacity: 0;
      width: 1px;
      height: 1px;
    }

    .review-rating-options span {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 44px;
      background: #303844;
      color: #e2e8f0;
      border: 1px solid transparent;
      border-radius: 9px;
      font-weight: 700;
    }

    .review-rating-options input:checked + span {
      background: #254735;
      border-color: #4ade80;
      color: #86efac;
    }

    .review-rating-options input:focus-visible + span {
      outline: 2px solid #60a5fa;
    }

    #weeklyReviewForm textarea {
      display: block;
      width: 100%;
      box-sizing: border-box;
      background: #11161d;
      color: var(--text,#f1f5f9);
      border: 1px solid #303844;
      border-radius: 10px;
      padding: 12px;
      font-size: 16px;
      margin: 8px 0 18px;
      resize: vertical;
    }

    .review-extra-notes {
      margin: 15px 0;
    }

    .review-history-item {
      border-bottom: 1px solid #303844;
      padding: 12px 0;
      overflow-wrap: anywhere;
    }

    .review-history-item:last-child {
      border-bottom: 0;
    }

    #todayRecovery {
      display: none !important;
    }

  `;

  document.head.appendChild(style);

  /* MODULE INSTALLATION */

  function installReviews() {
    initializeReviews();

    const progressPage =
      document.getElementById("progress");

    if (
      progressPage &&
      !document.getElementById(
        "recoveryDashboard"
      )
    ) {
      const container =
        document.createElement("div");

      container.id = "recoveryDashboard";

      const advancedProgress =
        document.getElementById(
          "advancedProgress"
        );

      if (advancedProgress) {
        advancedProgress.after(container);
      } else {
        progressPage.appendChild(container);
      }
    }

    if (
      progressPage &&
      !document.getElementById(
        "weeklyReviewShortcut"
      )
    ) {
      const shortcut =
        document.createElement("div");

      shortcut.id = "weeklyReviewShortcut";

      shortcut.innerHTML = `
        <button
          class="secondary full"
          style="margin-bottom:15px"
          onclick="openWeeklyAssessment()">
          Weekly Program Assessments
        </button>
      `;

      const heading =
        progressPage.querySelector("h1");

      if (heading) {
        heading.after(shortcut);
      } else {
        progressPage.prepend(shortcut);
      }
    }

    const previousRender = render;

    render = function (...args) {
      initializeReviews();

      previousRender.apply(this, args);

      /*
        Avoid replacing an active form while
        the user is entering a weekly review.
      */

      const form = document.getElementById(
        "weeklyReviewForm"
      );

      if (!form?.contains(document.activeElement)) {
        renderWeeklyReviews();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "progress") {
        renderWeeklyReviews();
      }
    };

    renderWeeklyReviews();
  }

  /* LEGACY COMPATIBILITY */

  window.getDailyRecovery = function (date = today()) {
    return (data.recoveryLogs || []).find(
      entry => entry.date === date
    ) || null;
  };

  window.getWeeklyRecovery = getWeeklyEntry;

  window.getWeeklyReviewStatistics =
    weeklyStatistics;

  window.renderRecovery =
    renderWeeklyReviews;

  window.renderWeeklyReviews =
    renderWeeklyReviews;

  installReviews();

})();
