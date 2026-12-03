
/* Fitness Tracker — Lifetime Recovery & Assessments V8.2 */

(function () {
  "use strict";

  let selectedDate = today();
  let selectedWeek = null;
  let selectedMode = "daily";

  const DAY_MS = 86400000;

  const DAILY_RATINGS = [
    ["energy", "Energy", "Very low", "Excellent"],
    ["sleepQuality", "Sleep quality", "Very poor", "Excellent"],
    ["soreness", "Muscle soreness", "None", "Very sore"],
    ["stress", "Stress", "Very low", "Very high"],
    ["motivation", "Motivation", "Very low", "Excellent"]
  ];

  const WEEKLY_RATINGS = [
    ["energy", "Overall energy", "Very low", "Excellent"],
    ["sleepQuality", "Sleep quality", "Very poor", "Excellent"],
    ["soreness", "Muscle soreness", "None", "Very sore"],
    ["hunger", "Hunger", "Very low", "Very high"],
    ["stress", "Stress", "Very low", "Very high"],
    ["difficulty", "Workout difficulty", "Very easy", "Very hard"],
    ["motivation", "Motivation", "Very low", "Excellent"],
    ["nutrition", "Nutrition adherence", "Very poor", "Excellent"],
    ["strengthFeeling", "Strength performance", "Very poor", "Excellent"],
    ["runningFeeling", "Running performance", "Very poor", "Excellent"]
  ];

  /* DATA INITIALIZATION */

  function initializeRecovery() {
    if (!Array.isArray(data.recoveryLogs)) {
      data.recoveryLogs = [];
    }

    if (!Array.isArray(data.weeklyReviews)) {
      data.weeklyReviews = [];
    }
  }

  function safe(value) {
    return escapeHTML(String(value ?? ""));
  }

  function addDays(date, days) {
    return new Date(
      Date.parse(date + "T00:00:00Z") +
      days * DAY_MS
    ).toISOString().slice(0, 10);
  }

  function formatDate(date) {
    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
  }

  function average(values) {
    const valid = values
      .filter(v => v !== null && v !== undefined && v !== "")
      .map(Number)
      .filter(Number.isFinite);

    return valid.length
      ? valid.reduce((a, b) => a + b, 0) / valid.length
      : null;
  }

  function formatNumber(value, decimals = 0) {
    return value === null || !Number.isFinite(value)
      ? "—"
      : value.toFixed(decimals);
  }

  function statusFor(date = today()) {
    if (typeof window.programStatus === "function") {
      return window.programStatus(date);
    }

    const start = data.settings.startDate;

    const elapsed = Math.floor(
      (Date.parse(date) - Date.parse(start)) / DAY_MS
    );

    return {
      start,
      end: addDays(start, 83),
      before: elapsed < 0,
      active: elapsed >= 0 && elapsed < 84,
      finished: elapsed >= 84,
      week: elapsed < 0
        ? 0
        : Math.min(12, Math.floor(elapsed / 7) + 1)
    };
  }

  /* RECOVERY SCORE */

  function recoveryScore(entry) {
    const positive = value =>
      (Number(value) - 1) / 4;

    const negative = value =>
      (5 - Number(value)) / 4;

    const sleep = Math.min(
      1,
      Math.max(0, Number(entry.sleepHours) / 8)
    );

    const score =
      positive(entry.energy) * 25 +
      positive(entry.sleepQuality) * 20 +
      sleep * 20 +
      negative(entry.soreness) * 15 +
      negative(entry.stress) * 10 +
      positive(entry.motivation) * 10;

    return Math.round(
      Math.max(0, Math.min(100, score))
    );
  }

  function scoreLabel(score) {
    if (score >= 85) {
      return {
        label: "Excellent",
        color: "#4ade80",
        advice:
          "Your recorded recovery indicators are strong. " +
          "Follow your planned workout if you feel well."
      };
    }

    if (score >= 70) {
      return {
        label: "Good",
        color: "#86efac",
        advice:
          "Your recovery indicators look generally positive. " +
          "Monitor how you feel during training."
      };
    }

    if (score >= 55) {
      return {
        label: "Moderate",
        color: "#fbbf24",
        advice:
          "Pay attention to fatigue and consider reducing " +
          "training intensity if needed."
      };
    }

    return {
      label: "Low",
      color: "#fb923c",
      advice:
        "Consider additional rest or a lighter workout. " +
        "Do not push through unusual pain or illness."
    };
  }

  /* DAILY RECOVERY */

  function getDailyEntry(date) {
    initializeRecovery();

    return data.recoveryLogs.find(
      entry => entry.date === date
    );
  }

  function ratingInput(
    prefix,
    key,
    label,
    low,
    high,
    value
  ) {
    const current = Number(value ?? 3);

    return `
      <div class="rc-rating">

        <label>${safe(label)}</label>

        <div class="rc-rating-options">

          ${[1, 2, 3, 4, 5].map(number => `
            <label class="rc-rating-option">

              <input
                type="radio"
                name="${prefix}-${key}"
                value="${number}"
                ${number === current ? "checked" : ""}>

              <span>${number}</span>

            </label>
          `).join("")}

        </div>

        <div class="rc-rating-labels">
          <span>${safe(low)}</span>
          <span>${safe(high)}</span>
        </div>

      </div>
    `;
  }

  function readRating(prefix, key) {
    const input = document.querySelector(
      `input[name="${prefix}-${key}"]:checked`
    );

    return input ? Number(input.value) : 3;
  }

  function readOptionalNumber(id, min, max) {
    const input = $(id);

    if (!input || input.value === "") return null;

    const number = Number(input.value);

    if (
      !Number.isFinite(number) ||
      number < min ||
      number > max
    ) {
      throw new Error("Invalid value for " + id);
    }

    return number;
  }

  function saveCollectionEntry(collection, entry, matcher) {
    const index = collection.findIndex(matcher);

    const previous =
      index >= 0 ? collection[index] : null;

    if (index >= 0) {
      collection[index] = entry;
    } else {
      collection.push(entry);
    }

    if (save() === false) {
      if (index >= 0) {
        collection[index] = previous;
      } else {
        collection.pop();
      }

      return false;
    }

    return true;
  }

  window.changeRecoveryDate = function (date) {
    if (!date || date > today()) {
      return notify("Choose today or an earlier date.");
    }

    selectedDate = date;
    renderRecovery();
  };

  window.saveDailyRecovery = function () {
    initializeRecovery();

    const sleepInput = $("rcSleepHours");

    if (
      !sleepInput ||
      sleepInput.value === ""
    ) {
      return notify("Enter your sleep duration.");
    }

    const sleepHours = Number(sleepInput.value);

    if (
      !Number.isFinite(sleepHours) ||
      sleepHours < 0 ||
      sleepHours > 24
    ) {
      return notify("Enter a valid sleep duration.");
    }

    if (selectedDate > today()) {
      return notify("Future assessments cannot be saved.");
    }

    let restingHR;
    let hrv;

    try {
      restingHR = readOptionalNumber(
        "rcRestingHR", 1, 300
      );

      hrv = readOptionalNumber(
        "rcHRV", 0, 1000
      );
    } catch (_) {
      return notify("Check your heart rate and HRV entries.");
    }

    const status = statusFor(selectedDate);

    const entry = {
      date: selectedDate,
      sleepHours,
      restingHR,
      hrv,
      notes: $("rcDailyNotes").value.trim(),
      officialProgram: status.active,
      programWeek: status.active ? status.week : null,
      updatedAt: new Date().toISOString()
    };

    DAILY_RATINGS.forEach(([key]) => {
      entry[key] = readRating("daily", key);
    });

    entry.recoveryScore = recoveryScore(entry);

    const saved = saveCollectionEntry(
      data.recoveryLogs,
      entry,
      item => item.date === selectedDate
    );

    if (!saved) return;

    render();
    renderRecovery();

    notify("Daily recovery assessment saved.");
  };

  window.deleteDailyRecovery = function (date) {
    initializeRecovery();

    if (!confirm(
      "Delete the recovery assessment for " +
      formatDate(date) + "?"
    )) return;

    const previous = [...data.recoveryLogs];

    data.recoveryLogs = data.recoveryLogs.filter(
      entry => entry.date !== date
    );

    if (save() === false) {
      data.recoveryLogs = previous;
      return;
    }

    render();
    renderRecovery();

    notify("Recovery assessment deleted.");
  };

  /* WEEKLY ASSESSMENTS */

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

  function getWeeklyEntry(week) {
    initializeRecovery();

    return data.weeklyReviews.find(entry =>
      Number(entry.week) === Number(week) &&
      (
        !entry.programStartDate ||
        entry.programStartDate === data.settings.startDate
      )
    );
  }

  function availableWeeks() {
    const status = statusFor();

    if (status.before) return 0;

    return status.finished ? 12 : status.week;
  }

  window.changeRecoveryWeek = function (week) {
    const number = Number(week);

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > availableWeeks()
    ) return;

    selectedWeek = number;
    renderRecovery();
  };

  window.saveWeeklyRecovery = function () {
    initializeRecovery();

    const week = Number(selectedWeek);

    if (
      !Number.isInteger(week) ||
      week < 1 ||
      week > availableWeeks()
    ) {
      return notify("This training week is not available yet.");
    }

    let weight;
    let waist;

    try {
      weight = readOptionalNumber(
        "rcWeeklyWeight", 1, 1500
      );

      waist = readOptionalNumber(
        "rcWeeklyWaist", 1, 200
      );
    } catch (_) {
      return notify("Check your weight and waist measurements.");
    }

    const dates = weekDates(week);

    const entry = {
      week,
      date: today(),
      programStartDate: data.settings.startDate,
      weekStartDate: dates.start,
      weekEndDate: dates.end,
      weight,
      waist,
      pain: $("rcWeeklyPain").value.trim(),
      wins: $("rcWeeklyWins").value.trim(),
      challenges: $("rcWeeklyChallenges").value.trim(),
      notes: $("rcWeeklyNotes").value.trim(),
      updatedAt: new Date().toISOString()
    };

    WEEKLY_RATINGS.forEach(([key]) => {
      entry[key] = readRating("weekly", key);
    });

    const saved = saveCollectionEntry(
      data.weeklyReviews,
      entry,
      item =>
        Number(item.week) === week &&
        (
          !item.programStartDate ||
          item.programStartDate === data.settings.startDate
        )
    );

    if (!saved) return;

    render();
    renderRecovery();

    notify("Week " + week + " assessment saved.");
  };

  /* RECOVERY SUMMARY */

  function metric(label, value, color = "") {
    return `
      <div class="rc-metric">

        <span>${safe(label)}</span>

        <strong style="${color ? `color:${color}` : ""}">
          ${safe(value)}
        </strong>

      </div>
    `;
  }

  function scoreCard(entry) {
    if (!entry) {
      return `
        <div class="card">

          <h2>Recovery Score</h2>

          <div class="rc-empty">
            Complete a daily assessment to calculate
            your recovery score.
          </div>

        </div>
      `;
    }

    const score = Number.isFinite(
      Number(entry.recoveryScore)
    ) && entry.recoveryScore != null
      ? Number(entry.recoveryScore)
      : recoveryScore(entry);

    const result = scoreLabel(score);

    return `
      <div class="card rc-score-card">

        <div class="rc-eyebrow">
          SELF-REPORTED RECOVERY
        </div>

        <div class="rc-score"
          style="color:${result.color}">
          ${score}<span>/100</span>
        </div>

        <h2 style="color:${result.color}">
          ${result.label}
        </h2>

        <div class="rc-progress">

          <div style="
            width:${score}%;
            background:${result.color};
          "></div>

        </div>

        <p class="muted">
          ${safe(result.advice)}
        </p>

        <p class="rc-disclaimer">
          This score is a subjective wellness estimate,
          not a medical assessment or a wearable-derived
          readiness score.
        </p>

      </div>
    `;
  }

  function dailyForm() {
    const entry = getDailyEntry(selectedDate) || {};
    const status = statusFor(selectedDate);

    return `
      <div class="card">

        <div class="rc-eyebrow">
          LIFETIME RECOVERY TRACKING
        </div>

        <h2>Daily Recovery Assessment</h2>

        <label>Assessment date</label>

        <input
          type="date"
          value="${safe(selectedDate)}"
          max="${today()}"
          onchange="changeRecoveryDate(this.value)">

        <div class="rc-context">

          ${status.active
            ? "Training Program · Week " + status.week
            : status.before
              ? "Independent tracking · Before program"
              : "Independent tracking · After program"}

        </div>

        ${entry.updatedAt ? `
          <p class="rc-saved">
            ✓ Assessment already saved — edit below.
          </p>
        ` : ""}

        <label>Hours of sleep</label>

        <input
          id="rcSleepHours"
          type="number"
          min="0"
          max="24"
          step="0.1"
          placeholder="7.5"
          value="${safe(entry.sleepHours)}">

        ${DAILY_RATINGS.map(
          ([key, label, low, high]) =>
            ratingInput(
              "daily", key, label, low, high, entry[key]
            )
        ).join("")}

        <div class="rc-divider"></div>

        <h3>Optional Health Metrics</h3>

        <p class="muted">
          Enter readings manually if available.
          No wearable connection is required.
        </p>

        <div class="rc-grid">

          <div>

            <label>Resting HR (BPM)</label>

            <input
              id="rcRestingHR"
              type="number"
              min="1"
              max="300"
              placeholder="Optional"
              value="${safe(entry.restingHR)}">

          </div>

          <div>

            <label>HRV (ms)</label>

            <input
              id="rcHRV"
              type="number"
              min="0"
              max="1000"
              step="0.1"
              placeholder="Optional"
              value="${safe(entry.hrv)}">

          </div>

        </div>

        <label>Notes</label>

        <textarea
          id="rcDailyNotes"
          rows="4"
          placeholder="How are you feeling today?"
        >${safe(entry.notes)}</textarea>

        <button
          class="full rc-primary"
          onclick="saveDailyRecovery()">

          ${entry.updatedAt
            ? "Update Daily Assessment"
            : "Save Daily Assessment"}

        </button>

        ${entry.updatedAt ? `
          <button
            class="full secondary"
            onclick="deleteDailyRecovery('${selectedDate}')">
            Delete Assessment
          </button>
        ` : ""}

      </div>
    `;
  }

  /* RECOVERY HISTORY */

  function historyCard() {
    const start = addDays(today(), -6);

    const all = [...data.recoveryLogs].sort(
      (a, b) => b.date.localeCompare(a.date)
    );

    const recent = all.filter(entry =>
      entry.date >= start && entry.date <= today()
    );

    const sleep = average(
      recent.map(entry => entry.sleepHours)
    );

    const score = average(
      recent.map(entry => entry.recoveryScore)
    );

    const heartRate = average(
      recent.map(entry => entry.restingHR)
    );

    const hrv = average(
      recent.map(entry => entry.hrv)
    );

    return `
      <div class="card">

        <h2>Last 7 Days</h2>

        <div class="rc-grid">

          ${metric(
            "Average sleep",
            sleep === null
              ? "—"
              : formatNumber(sleep, 1) + " hr"
          )}

          ${metric(
            "Average recovery",
            score === null
              ? "—"
              : formatNumber(score) + "/100",
            "#4ade80"
          )}

          ${metric(
            "Average resting HR",
            heartRate === null
              ? "—"
              : formatNumber(heartRate) + " BPM"
          )}

          ${metric(
            "Average HRV",
            hrv === null
              ? "—"
              : formatNumber(hrv, 1) + " ms"
          )}

        </div>

        <div class="rc-divider"></div>

        <h3>Recovery History</h3>

        <p class="muted">
          ${all.length} lifetime assessments recorded.
          Select a date to review or edit it.
        </p>

        ${all.length ? `
          <div class="rc-history">

            ${all.map(entry => {
              const score =
                entry.recoveryScore ?? recoveryScore(entry);

              const result = scoreLabel(score);

              return `
                <button
                  class="rc-history-row"
                  onclick="openRecoveryEntry('${safe(entry.date)}')">

                  <div>

                    <strong>${formatDate(entry.date)}</strong>

                    <div class="muted">
                      ${formatNumber(
                        Number(entry.sleepHours), 1
                      )} hr sleep
                      · ${safe(result.label)}
                    </div>

                  </div>

                  <strong style="color:${result.color}">
                    ${score}/100
                  </strong>

                </button>
              `;
            }).join("")}

          </div>
        ` : `
          <div class="rc-empty">
            No recovery assessments recorded yet.
          </div>
        `}

      </div>
    `;
  }

  window.openRecoveryEntry = function (date) {
    selectedMode = "daily";
    selectedDate = date;

    renderRecovery();

    $("recoveryDashboard")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* WEEKLY PROGRAM STATISTICS */

  function weeklyStatistics(week) {
    const dates = weekDates(week);

    const inRange = entry =>
      entry.date >= dates.start &&
      entry.date <= dates.end &&
      entry.date <= today();

    const sets = (data.sets || []).filter(inRange);
    const runs = (data.runs || []).filter(inRange);
    const foods = (data.foods || []).filter(inRange);

    const recovery = data.recoveryLogs.filter(inRange);

    const foodDays = new Set(
      foods.map(entry => entry.date)
    ).size;

    const strengthDays = new Set(
      sets.map(entry => entry.date)
    ).size;

    const miles = runs.reduce(
      (total, run) => total + (Number(run.miles) || 0),
      0
    );

    const calories = foods.reduce(
      (total, food) => total + (Number(food.calories) || 0),
      0
    );

    const sleep = average(
      recovery.map(entry => entry.sleepHours)
    );

    const score = average(
      recovery.map(entry => entry.recoveryScore)
    );

    return {
      strengthDays,
      runs: runs.length,
      miles,
      foodDays,
      calories: foodDays ? calories / foodDays : null,
      sleep,
      score
    };
  }

  function weeklySummary(week) {
    const stats = weeklyStatistics(week);

    return `
      <div class="card">

        <h2>Week ${week} Snapshot</h2>

        <div class="rc-grid">

          ${metric("Strength days", stats.strengthDays)}

          ${metric("Runs logged", stats.runs)}

          ${metric(
            "Miles run",
            formatNumber(stats.miles, 1) + " mi"
          )}

          ${metric("Nutrition days", stats.foodDays)}

          ${metric(
            "Average logged calories",
            formatNumber(stats.calories)
          )}

          ${metric(
            "Average sleep",
            stats.sleep === null
              ? "—"
              : formatNumber(stats.sleep, 1) + " hr"
          )}

          ${metric(
            "Average recovery",
            stats.score === null
              ? "—"
              : formatNumber(stats.score) + "/100"
          )}

        </div>

        <p class="rc-disclaimer">
          Includes activity recorded within this training
          week. Today's nutrition log may be incomplete.
        </p>

      </div>
    `;
  }

  /* WEEKLY REVIEW FORM */

  function weeklyForm() {
    const available = availableWeeks();

    if (!available) {
      return `
        <div class="card">

          <div class="rc-eyebrow">
            TRAINING PROGRAM ASSESSMENTS
          </div>

          <h2>Weekly Check-In</h2>

          <div class="rc-empty">

            Your weekly program assessments will become
            available on
            ${formatDate(data.settings.startDate)}.

          </div>

          <p class="muted">
            You can continue recording daily recovery
            assessments before your program starts.
          </p>

        </div>
      `;
    }

    if (
      !selectedWeek ||
      selectedWeek > available
    ) {
      selectedWeek = available;
    }

    const entry = getWeeklyEntry(selectedWeek) || {};
    const dates = weekDates(selectedWeek);

    return `
      <div class="card">

        <div class="rc-eyebrow">
          TRAINING PROGRAM ASSESSMENTS
        </div>

        <h2>Weekly Check-In</h2>

        <label>Training week</label>

        <select
          onchange="changeRecoveryWeek(this.value)">

          ${Array.from({length: 12}, (_, index) => {
            const week = index + 1;
            const saved = getWeeklyEntry(week);

            return `
              <option
                value="${week}"
                ${week === selectedWeek ? "selected" : ""}
                ${week > available ? "disabled" : ""}>

                Week ${week}
                ${saved
                  ? " — Completed"
                  : week > available
                    ? " — Upcoming"
                    : ""}

              </option>
            `;
          }).join("")}

        </select>

        <div class="rc-context">

          ${formatDate(dates.start)}
          –
          ${formatDate(dates.end)}

        </div>

        ${entry.updatedAt ? `
          <p class="rc-saved">
            ✓ Weekly assessment already saved.
          </p>
        ` : ""}

        ${today() < dates.end ? `
          <p class="muted">
            This week is still in progress.
            You can save a draft assessment and update
            it at the end of the week.
          </p>
        ` : ""}

        <h3>Overall Wellness & Performance</h3>

        ${WEEKLY_RATINGS.map(
          ([key, label, low, high]) =>
            ratingInput(
              "weekly", key, label, low, high, entry[key]
            )
        ).join("")}

        <div class="rc-divider"></div>

        <h3>Optional Body Measurements</h3>

        <div class="rc-grid">

          <div>

            <label>Bodyweight (lb)</label>

            <input
              id="rcWeeklyWeight"
              type="number"
              step="0.1"
              placeholder="Optional"
              value="${safe(entry.weight)}">

          </div>

          <div>

            <label>Waist (in)</label>

            <input
              id="rcWeeklyWaist"
              type="number"
              step="0.1"
              placeholder="Optional"
              value="${safe(entry.waist)}">

          </div>

        </div>

        <p class="rc-disclaimer">
          These measurements are saved with your weekly
          review. Use the regular body measurement logger
          to add them to your lifetime bodyweight charts.
        </p>

        <div class="rc-divider"></div>

        <h3>Weekly Reflection</h3>

        <label>Pain or discomfort</label>

        <textarea
          id="rcWeeklyPain"
          rows="3"
          placeholder="Any unusual pain or discomfort?"
        >${safe(entry.pain)}</textarea>

        <label>Wins and accomplishments</label>

        <textarea
          id="rcWeeklyWins"
          rows="3"
          placeholder="What went well this week?"
        >${safe(entry.wins)}</textarea>

        <label>Challenges</label>

        <textarea
          id="rcWeeklyChallenges"
          rows="3"
          placeholder="What was difficult this week?"
        >${safe(entry.challenges)}</textarea>

        <label>Additional notes</label>

        <textarea
          id="rcWeeklyNotes"
          rows="4"
          placeholder="Anything to consider for future training?"
        >${safe(entry.notes)}</textarea>

        <button
          class="full rc-primary"
          onclick="saveWeeklyRecovery()">

          ${entry.updatedAt
            ? "Update Weekly Assessment"
            : "Save Weekly Assessment"}

        </button>

      </div>
    ` + weeklySummary(selectedWeek);
  }

  /* WEEKLY ASSESSMENT TRACKER */

  function weeklyTracker() {
    const status = statusFor();

    const completed = Array.from(
      {length: 12},
      (_, index) => getWeeklyEntry(index + 1)
    ).filter(Boolean).length;

    return `
      <div class="card">

        <div class="row">

          <h2>Program Assessments</h2>

          <strong class="green">
            ${completed}/12
          </strong>

        </div>

        <div class="rc-progress">

          <div style="
            width:${completed / 12 * 100}%;
            background:#4ade80;
          "></div>

        </div>

        <div class="rc-week-grid">

          ${Array.from({length: 12}, (_, index) => {
            const week = index + 1;
            const saved = getWeeklyEntry(week);

            const available =
              !status.before && week <= status.week;

            return `
              <button
                class="rc-week
                  ${saved ? "complete" : ""}
                  ${status.active && week === status.week
                    ? "current"
                    : ""}"
                ${available ? "" : "disabled"}
                onclick="openWeeklyAssessment(${week})">

                <span>W${week}</span>

                <strong>
                  ${saved ? "✓" : available ? "○" : "—"}
                </strong>

              </button>
            `;
          }).join("")}

        </div>

        <p class="rc-disclaimer">
          Weekly assessments remain available for review
          and editing after your program ends.
        </p>

      </div>
    `;
  }

  window.openWeeklyAssessment = function (week) {
    if (week < 1 || week > availableWeeks()) return;

    selectedMode = "weekly";
    selectedWeek = week;

    navigate("progress");
    renderRecovery();

    $("recoveryDashboard")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* TODAY DASHBOARD */

  function renderTodayRecovery() {
    const container = $("todayRecovery");

    if (!container) return;

    const entry = getDailyEntry(today());
    const status = statusFor();

    let dailyContent;

    if (entry) {
      const score =
        entry.recoveryScore ?? recoveryScore(entry);

      const result = scoreLabel(score);

      dailyContent = `
        <div class="rc-grid">

          ${metric(
            "Recovery score",
            score + "/100",
            result.color
          )}

          ${metric(
            "Sleep",
            formatNumber(Number(entry.sleepHours), 1) + " hr"
          )}

        </div>

        <p style="color:${result.color};font-size:13px;">
          ${safe(result.label)} recovery
        </p>

        <p class="muted">
          ${safe(result.advice)}
        </p>
      `;
    } else {
      dailyContent = `
        <p class="muted">
          Take a moment to record your sleep, energy,
          soreness and stress before training.
        </p>
      `;
    }

    const weeklyDue =
      status.active &&
      new Date().getDay() === 0 &&
      !getWeeklyEntry(status.week);

    const weeklyReminder = weeklyDue ? `
      <div class="rc-divider"></div>

      <div class="rc-context">

        <strong>Week ${status.week} check-in due</strong>

        <p>
          Review your training, nutrition and recovery
          before beginning the next week.
        </p>

        <button
          class="full rc-primary"
          onclick="openWeeklyAssessment(${status.week})">
          Complete Weekly Check-In
        </button>

      </div>
    ` : "";

    container.innerHTML = `
      <div class="card rc-today-card">

        <div class="row">

          <div class="rc-eyebrow">
            DAILY WELLNESS
          </div>

          ${entry ? `
            <span class="rc-saved">✓ Logged</span>
          ` : ""}

        </div>

        <h2>Today's Recovery</h2>

        ${dailyContent}

        <button
          class="full secondary"
          onclick="openDailyAssessment()">

          ${entry
            ? "Review Recovery Assessment"
            : "Log Daily Recovery"}

        </button>

        ${weeklyReminder}

      </div>
    `;
  }

  window.openDailyAssessment = function () {
    selectedMode = "daily";
    selectedDate = today();

    navigate("progress");
    renderRecovery();

    $("recoveryDashboard")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* MAIN RECOVERY DASHBOARD */

  window.changeRecoveryMode = function (mode) {
    if (!["daily", "weekly"].includes(mode)) return;

    selectedMode = mode;

    renderRecovery();
  };

  function renderRecovery() {
    initializeRecovery();

    const container = $("recoveryDashboard");

    if (!container) return;

    container.innerHTML = `
      <div class="card rc-header">

        <div class="rc-eyebrow">
          RECOVERY & WELLNESS
        </div>

        <h2>Recovery Dashboard</h2>

        <p class="muted">
          Track your recovery throughout your entire
          fitness journey, with or without a training plan.
        </p>

        <div class="rc-mode-buttons">

          <button
            class="${selectedMode === "daily"
              ? "rc-primary"
              : "secondary"}"
            onclick="changeRecoveryMode('daily')">
            Daily Recovery
          </button>

          <button
            class="${selectedMode === "weekly"
              ? "rc-primary"
              : "secondary"}"
            onclick="changeRecoveryMode('weekly')">
            Weekly Review
          </button>

        </div>

      </div>

      ${selectedMode === "daily"
        ? scoreCard(getDailyEntry(selectedDate)) +
          dailyForm() +
          historyCard()
        : weeklyTracker() +
          weeklyForm()}
    `;

    renderTodayRecovery();
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #recoveryDashboard .card,
    #todayRecovery .card {
      margin-bottom: 16px;
    }

    #recoveryDashboard h2,
    #todayRecovery h2 {
      margin: 10px 0 14px;
    }

    #recoveryDashboard h3 {
      font-size: 15px;
      margin: 18px 0 12px;
    }

    #recoveryDashboard textarea {
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 14px;
      resize: vertical;
    }

    #recoveryDashboard button.full,
    #todayRecovery button.full {
      margin-top: 8px;
    }

    .rc-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: #c084fc;
    }

    .rc-header,
    .rc-today-card {
      border-top: 3px solid #c084fc !important;
    }

    .rc-primary {
      background: #c084fc !important;
      color: #21132f !important;
      font-weight: 700;
    }

    .rc-mode-buttons {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 16px;
    }

    .rc-mode-buttons button {
      width: 100%;
      font-size: 13px;
    }

    .rc-score-card {
      text-align: center;
    }

    .rc-score {
      font-size: 70px;
      font-weight: 800;
      line-height: 1.3;
      margin: 12px 0 0;
      font-variant-numeric: tabular-nums;
    }

    .rc-score span {
      font-size: 20px;
      color: var(--muted, #94a3b8);
    }

    .rc-progress {
      height: 7px;
      background: #303844;
      border-radius: 20px;
      overflow: hidden;
      margin: 14px 0;
    }

    .rc-progress > div {
      height: 100%;
      border-radius: 20px;
    }

    .rc-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 10px;
      margin: 12px 0;
    }

    .rc-metric {
      padding: 13px 10px;
      border-radius: 11px;
      background: rgba(148,163,184,.07);
      min-width: 0;
    }

    .rc-metric span {
      display: block;
      font-size: 11px;
      color: var(--muted, #94a3b8);
      line-height: 1.4;
      margin-bottom: 7px;
    }

    .rc-metric strong {
      font-size: 20px;
      line-height: 1.3;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .rc-rating {
      margin: 20px 0;
    }

    .rc-rating > label {
      font-weight: 600;
      font-size: 13px;
      margin-bottom: 9px;
      display: block;
    }

    .rc-rating-options {
      display: grid;
      grid-template-columns: repeat(5,1fr);
      gap: 7px;
    }

    .rc-rating-option {
      position: relative;
      display: block !important;
      margin: 0 !important;
      cursor: pointer;
    }

    .rc-rating-option input {
      position: absolute;
      opacity: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      cursor: pointer;
    }

    .rc-rating-option span {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      border: 1px solid #303844;
      border-radius: 9px;
      background: rgba(148,163,184,.06);
      font-weight: 700;
      font-size: 15px;
    }

    .rc-rating-option input:checked + span {
      background: #c084fc;
      border-color: #c084fc;
      color: #21132f;
    }

    .rc-rating-option input:focus-visible + span {
      outline: 2px solid #ffffff;
      outline-offset: 2px;
    }

    .rc-rating-labels {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      font-size: 10px;
      color: var(--muted, #94a3b8);
      margin-top: 7px;
    }

    .rc-context {
      border: 1px solid rgba(192,132,252,.25);
      background: rgba(192,132,252,.07);
      color: #d8b4fe;
      border-radius: 10px;
      padding: 12px;
      margin: 12px 0;
      font-size: 12px;
      line-height: 1.6;
    }

    .rc-context p {
      margin: 8px 0;
    }

    .rc-divider {
      height: 1px;
      background: var(--border, #303844);
      margin: 20px 0;
    }

    .rc-saved {
      color: #4ade80;
      font-size: 12px;
      font-weight: 600;
    }

    .rc-empty {
      text-align: center;
      border: 1px dashed #303844;
      border-radius: 10px;
      padding: 24px 14px;
      color: var(--muted, #94a3b8);
      font-size: 13px;
      line-height: 1.6;
      margin: 12px 0;
    }

    .rc-disclaimer {
      color: var(--muted, #94a3b8);
      font-size: 11px;
      line-height: 1.6;
      margin-top: 12px;
    }

    .rc-history {
      max-height: 420px;
      overflow-y: auto;
    }

    .rc-history-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      width: 100%;
      text-align: left;
      background: transparent !important;
      color: var(--text, #ffffff) !important;
      border: 0;
      border-bottom: 1px solid #303844;
      border-radius: 0;
      padding: 14px 3px;
      font-size: 13px;
    }

    .rc-history-row .muted {
      font-size: 11px;
      margin-top: 5px;
    }

    .rc-week-grid {
      display: grid;
      grid-template-columns: repeat(4,1fr);
      gap: 8px;
      margin: 16px 0;
    }

    .rc-week {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 60px;
      background: rgba(148,163,184,.07) !important;
      border: 1px solid #303844;
      color: var(--text, #ffffff) !important;
      border-radius: 10px;
      padding: 8px;
    }

    .rc-week span {
      font-size: 11px;
    }

    .rc-week strong {
      font-size: 19px;
    }

    .rc-week.complete {
      color: #4ade80 !important;
      background: rgba(74,222,128,.09) !important;
      border-color: rgba(74,222,128,.35);
    }

    .rc-week.current {
      border-color: #c084fc;
    }

    .rc-week:disabled {
      opacity: .35;
    }

  `;

  document.head.appendChild(style);

  /* INSTALLATION */

  function installRecovery() {
    initializeRecovery();

    const progressPage = $("progress");
    const todayPage = $("today");

    if (!progressPage || !todayPage) return;

    let dashboard = $("recoveryDashboard");

    if (!dashboard) {
      dashboard = document.createElement("div");
      dashboard.id = "recoveryDashboard";

      const progress = $("advancedProgress");

      if (progress) {
        progress.after(dashboard);
      } else {
        progressPage.appendChild(dashboard);
      }
    }

    let todayCard = $("todayRecovery");

    if (!todayCard) {
      todayCard = document.createElement("div");
      todayCard.id = "todayRecovery";

      const nutrition = $("todayNutritionUpgrade");

      if (nutrition) {
        nutrition.after(todayCard);
      } else {
        todayPage.appendChild(todayCard);
      }
    }

    const shortcut = document.createElement("button");

    shortcut.className = "full secondary";
    shortcut.textContent = "Recovery & Weekly Assessments";
    shortcut.style.marginBottom = "15px";

    shortcut.onclick = function () {
      dashboard.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

    const advancedProgress = $("advancedProgress");

    if (advancedProgress) {
      advancedProgress.before(shortcut);
    }

    const previousRender = render;

    render = function () {
      previousRender.apply(this, arguments);

      initializeRecovery();
      renderTodayRecovery();

      const editing = dashboard.contains(
        document.activeElement
      );

      if (!editing) {
        renderRecovery();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate.apply(this, arguments);

      if (page === "progress") {
        renderRecovery();
      }

      if (page === "today") {
        renderTodayRecovery();
      }
    };

    let lastDate = today();

    setInterval(function () {
      if (today() !== lastDate) {
        const previousDate = lastDate;
        lastDate = today();

        if (selectedDate === previousDate) {
          selectedDate = lastDate;
        }

        renderTodayRecovery();

        if (!dashboard.contains(document.activeElement)) {
          renderRecovery();
        }
      }
    }, 30000);

    renderRecovery();
  }

  /* SHARED FUNCTIONS */

  window.renderRecovery = renderRecovery;
  window.getDailyRecovery = getDailyEntry;
  window.getWeeklyRecovery = getWeeklyEntry;
  window.calculateRecoveryScore = recoveryScore;

  installRecovery();

})();
