
/* Fitness Tracker V6.0 — Recovery & Weekly Check-ins */

(() => {
  "use strict";

  const round = (n, d = 1) =>
    Number(Number(n).toFixed(d));

  const clamp = (n, min, max) =>
    Math.max(min, Math.min(max, n));

  const esc = value => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const numeric = n =>
    n !== null &&
    n !== undefined &&
    n !== "" &&
    Number.isFinite(Number(n));

  const avg = values => {
    const valid = values
      .filter(numeric)
      .map(Number);

    return valid.length
      ? valid.reduce((a, b) => a + b, 0) /
        valid.length
      : null;
  };

  function addDays(date, days) {
    const d = new Date(date + "T12:00:00");
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  function shortDate(date) {
    return new Date(
      date + "T12:00:00"
    ).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  }

  function initializeRecovery() {
    if (!Array.isArray(data.recoveryLogs)) {
      data.recoveryLogs = [];
    }

    if (!Array.isArray(data.weeklyReviews)) {
      data.weeklyReviews = [];
    }
  }

  initializeRecovery();

  let selectedDate = today();
  let selectedWeek = trainingWeek();

  let dailyDraft = null;
  let weeklyDraft = null;

  const dailyFields = [
    {
      key: "energy",
      label: "Energy",
      low: "Exhausted",
      high: "Excellent"
    },
    {
      key: "sleepQuality",
      label: "Sleep quality",
      low: "Very poor",
      high: "Excellent"
    },
    {
      key: "soreness",
      label: "Muscle soreness",
      low: "None",
      high: "Very sore"
    },
    {
      key: "stress",
      label: "Stress",
      low: "Very low",
      high: "Very high"
    },
    {
      key: "motivation",
      label: "Motivation",
      low: "Very low",
      high: "Very high"
    }
  ];

  const weeklyFields = [
    {
      key: "energy",
      label: "Overall energy",
      low: "Very low",
      high: "Excellent"
    },
    {
      key: "sleepQuality",
      label: "Sleep quality",
      low: "Very poor",
      high: "Excellent"
    },
    {
      key: "soreness",
      label: "Muscle soreness",
      low: "None",
      high: "Very sore"
    },
    {
      key: "hunger",
      label: "Hunger",
      low: "Very low",
      high: "Very hungry"
    },
    {
      key: "stress",
      label: "Stress",
      low: "Very low",
      high: "Very high"
    },
    {
      key: "difficulty",
      label: "Workout difficulty",
      low: "Very easy",
      high: "Very hard"
    },
    {
      key: "motivation",
      label: "Motivation",
      low: "Very low",
      high: "Excellent"
    },
    {
      key: "nutrition",
      label: "Nutrition consistency",
      low: "Very poor",
      high: "Excellent"
    }
  ];

  function emptyDaily(date) {
    return {
      date,
      sleepHours: "",
      energy: null,
      sleepQuality: null,
      soreness: null,
      stress: null,
      motivation: null,
      restingHR: "",
      hrv: "",
      notes: ""
    };
  }

  function emptyWeekly(week) {
    return {
      week,
      date: today(),
      energy: null,
      sleepQuality: null,
      soreness: null,
      hunger: null,
      stress: null,
      difficulty: null,
      motivation: null,
      nutrition: null,
      weight: "",
      waist: "",
      strengthFeeling: "",
      runningFeeling: "",
      pain: "",
      wins: "",
      challenges: "",
      notes: ""
    };
  }

  function getDaily(date) {
    initializeRecovery();

    return data.recoveryLogs.find(
      entry => entry.date === date
    );
  }

  function getWeekly(week) {
    initializeRecovery();

    return data.weeklyReviews.find(
      entry => Number(entry.week) === Number(week)
    );
  }

  function loadDailyDraft() {
    dailyDraft = {
      ...emptyDaily(selectedDate),
      ...(getDaily(selectedDate) || {})
    };
  }

  function loadWeeklyDraft() {
    weeklyDraft = {
      ...emptyWeekly(selectedWeek),
      ...(getWeekly(selectedWeek) || {})
    };
  }

  function ratingValid(value) {
    return numeric(value) &&
      Number.isInteger(Number(value)) &&
      Number(value) >= 1 &&
      Number(value) <= 5;
  }

  /*
    Subjective recovery score.

    Energy: 25%
    Sleep quality: 20%
    Sleep duration: 20%
    Soreness: 15%
    Stress: 10%
    Motivation: 10%

    This is a wellness heuristic,
    not a medical or physiological
    readiness measurement.
  */

  function recoveryScore(entry) {
    if (!entry) return null;

    const required = [
      "energy",
      "sleepQuality",
      "soreness",
      "stress",
      "motivation"
    ];

    if (!required.every(
      key => ratingValid(entry[key])
    )) return null;

    if (
      !numeric(entry.sleepHours) ||
      Number(entry.sleepHours) < 0 ||
      Number(entry.sleepHours) > 24
    ) return null;

    const positive = n =>
      (Number(n) - 1) / 4 * 100;

    const negative = n =>
      (5 - Number(n)) / 4 * 100;

    const sleep = clamp(
      Number(entry.sleepHours) / 8 * 100,
      0,
      100
    );

    const score =
      positive(entry.energy) * 0.25 +
      positive(entry.sleepQuality) * 0.20 +
      sleep * 0.20 +
      negative(entry.soreness) * 0.15 +
      negative(entry.stress) * 0.10 +
      positive(entry.motivation) * 0.10;

    return Math.round(score);
  }

  function recoveryStatus(score) {
    if (score === null) {
      return {
        label: "Not recorded",
        color: "#94a3b8",
        advice: "Complete a daily check-in to begin tracking."
      };
    }

    if (score >= 80) {
      return {
        label: "Feeling recovered",
        color: "#4ade80",
        advice:
          "Your reported wellness is favorable. Follow your planned workout if you feel comfortable."
      };
    }

    if (score >= 60) {
      return {
        label: "Moderate recovery",
        color: "#60a5fa",
        advice:
          "Pay attention to your warm-up and adjust intensity if you feel unusually fatigued."
      };
    }

    if (score >= 40) {
      return {
        label: "Recovery needs attention",
        color: "#fbbf24",
        advice:
          "Consider lighter weights, fewer sets or an easier run. Prioritize sleep and nutrition."
      };
    }

    return {
      label: "Low reported recovery",
      color: "#f87171",
      advice:
        "Consider rest or gentle activity rather than a demanding workout."
    };
  }

  function metric(label, value, detail = "") {
    return `
      <div class="rc-metric">
        <div class="rc-label">
          ${esc(label)}
        </div>

        <div class="rc-value">
          ${esc(value)}
        </div>

        ${detail
          ? `<div class="rc-label">
              ${esc(detail)}
            </div>`
          : ""}
      </div>
    `;
  }

  function ratingControl(field, draft, group) {
    return `
      <div class="rc-rating">

        <div class="rc-between">
          <strong>${esc(field.label)}</strong>

          <span class="rc-rating-value">
            ${ratingValid(draft[field.key])
              ? draft[field.key] + "/5"
              : "—"}
          </span>
        </div>

        <div class="rc-rating-buttons">
          ${[1,2,3,4,5].map(n => `
            <button
              type="button"
              data-rc-group="${group}"
              data-rc-key="${field.key}"
              data-rc-value="${n}"
              aria-pressed="${
                Number(draft[field.key]) === n
              }"
              class="${
                Number(draft[field.key]) === n
                  ? "rc-selected"
                  : ""
              }">
              ${n}
            </button>
          `).join("")}
        </div>

        <div class="rc-between rc-label">
          <span>${esc(field.low)}</span>
          <span>${esc(field.high)}</span>
        </div>

      </div>
    `;
  }

  function numericField(
    id,
    label,
    val,
    min,
    max,
    step,
    placeholder = ""
  ) {
    return `
      <label for="${id}">
        ${esc(label)}
      </label>

      <input
        id="${id}"
        type="number"
        min="${min}"
        max="${max}"
        step="${step}"
        value="${esc(val ?? "")}"
        placeholder="${esc(placeholder)}">
    `;
  }

  function textField(id, label, val, placeholder) {
    return `
      <label for="${id}">
        ${esc(label)}
      </label>

      <textarea
        id="${id}"
        rows="3"
        placeholder="${esc(placeholder)}"
      >${esc(val ?? "")}</textarea>
    `;
  }

  function scoreRing(score) {
    const status = recoveryStatus(score);
    const circumference = 2 * Math.PI * 76;

    return `
      <div class="rc-ring">
        <svg viewBox="0 0 200 200">
          <circle
            cx="100"
            cy="100"
            r="76"
            stroke="#303844"
            stroke-width="10"
            fill="none"/>

          <circle
            cx="100"
            cy="100"
            r="76"
            stroke="${status.color}"
            stroke-width="10"
            stroke-linecap="round"
            fill="none"
            stroke-dasharray="${
              circumference * (score ?? 0) / 100
            } ${circumference}"
            transform="rotate(-90 100 100)"/>
        </svg>

        <div class="rc-ring-center">
          <div
            class="rc-score"
            style="color:${status.color}">
            ${score === null ? "—" : score}
          </div>

          <div class="rc-label">
            OUT OF 100
          </div>
        </div>
      </div>
    `;
  }

  function recentLogs(days = 7) {
    initializeRecovery();

    const start = addDays(today(), -(days - 1));

    return data.recoveryLogs
      .filter(entry =>
        entry.date >= start &&
        entry.date <= today()
      )
      .slice()
      .sort((a, b) =>
        a.date.localeCompare(b.date)
      );
  }

  function recoveryChart() {
    const dates = Array.from(
      {length: 7},
      (_, i) => addDays(today(), i - 6)
    );

    const points = dates.map(date => ({
      date,
      score: recoveryScore(getDaily(date))
    }));

    const valid = points.filter(
      p => p.score !== null
    );

    if (!valid.length) {
      return `
        <div class="rc-empty">
          Your recovery trend will appear
          after your first daily check-in.
        </div>
      `;
    }

    const x = i => 32 + i * 46;
    const y = score => 12 + (100 - score) * 1.1;

    let svg = `
      <svg
        viewBox="0 0 330 155"
        class="rc-chart"
        role="img"
        aria-label="Seven-day recovery score">
    `;

    [0,25,50,75,100].forEach(score => {
      svg += `
        <line
          x1="32"
          x2="308"
          y1="${y(score)}"
          y2="${y(score)}"
          stroke="#303844"
          stroke-dasharray="3 4"/>

        <text
          x="24"
          y="${y(score)+3}"
          fill="#9ca3af"
          font-size="9"
          text-anchor="end">
          ${score}
        </text>
      `;
    });

    points.forEach((point, i) => {
      if (
        i > 0 &&
        point.score !== null &&
        points[i-1].score !== null
      ) {
        svg += `
          <line
            x1="${x(i-1)}"
            y1="${y(points[i-1].score)}"
            x2="${x(i)}"
            y2="${y(point.score)}"
            stroke="#4ade80"
            stroke-width="2.5"
            stroke-linecap="round"/>
        `;
      }

      if (point.score !== null) {
        svg += `
          <circle
            cx="${x(i)}"
            cy="${y(point.score)}"
            r="4"
            fill="${
              recoveryStatus(point.score).color
            }">
            <title>
              ${esc(shortDate(point.date))}:
              ${point.score}/100
            </title>
          </circle>
        `;
      }

      const label = new Date(
        point.date + "T12:00:00"
      ).toLocaleDateString("en-US", {
        weekday: "short"
      });

      svg += `
        <text
          x="${x(i)}"
          y="144"
          text-anchor="middle"
          fill="#9ca3af"
          font-size="10">
          ${esc(label)}
        </text>
      `;
    });

    return svg + "</svg>";
  }

  function renderRecoveryOverview() {
    const current = getDaily(today());
    const score = recoveryScore(current);
    const status = recoveryStatus(score);

    const logs = recentLogs();

    const averageScore = avg(
      logs.map(recoveryScore)
    );

    const averageSleep = avg(
      logs.map(entry => entry.sleepHours)
    );

    return `
      <div class="card rc-hero">

        <div class="rc-label">
          DAILY WELLNESS
        </div>

        <h2>Recovery Overview</h2>

        ${scoreRing(score)}

        <div class="rc-center">
          <h3 style="color:${status.color}">
            ${esc(status.label)}
          </h3>

          <p class="rc-label">
            ${esc(status.advice)}
          </p>
        </div>

        <div class="rc-grid">
          ${metric(
            "Today's sleep",
            numeric(current?.sleepHours)
              ? round(current.sleepHours) + " hrs"
              : "—"
          )}

          ${metric(
            "Energy",
            ratingValid(current?.energy)
              ? current.energy + "/5"
              : "—"
          )}

          ${metric(
            "Soreness",
            ratingValid(current?.soreness)
              ? current.soreness + "/5"
              : "—"
          )}

          ${metric(
            "Stress",
            ratingValid(current?.stress)
              ? current.stress + "/5"
              : "—"
          )}
        </div>

        <p class="rc-label">
          This score is based on your own
          reported wellness. It is not a
          medical assessment or clearance
          to exercise.
        </p>

      </div>

      <div class="card">

        <h2>7-Day Recovery Trend</h2>

        <div class="rc-grid">
          ${metric(
            "Average recovery",
            averageScore === null
              ? "—"
              : round(averageScore, 0) + "/100"
          )}

          ${metric(
            "Average sleep",
            averageSleep === null
              ? "—"
              : round(averageSleep) + " hrs"
          )}

          ${metric(
            "Days logged",
            logs.length + "/7"
          )}

          ${metric(
            "Average energy",
            avg(logs.map(l => l.energy)) === null
              ? "—"
              : round(
                  avg(logs.map(l => l.energy))
                ) + "/5"
          )}
        </div>

        ${recoveryChart()}

        <p class="rc-label">
          Missing days are left blank.
          Averages use recorded entries only.
        </p>

      </div>
    `;
  }

  function renderDailyForm() {
    if (!dailyDraft) loadDailyDraft();

    const existing = getDaily(selectedDate);

    return `
      <div class="card" id="rcDailyCard">

        <div class="rc-between">
          <h2>Daily Check-in</h2>

          <span class="rc-label">
            ~60 seconds
          </span>
        </div>

        <label for="rcDate">
          Check-in date
        </label>

        <input
          id="rcDate"
          type="date"
          max="${today()}"
          value="${esc(selectedDate)}">

        ${existing
          ? `<p class="rc-success">
              Check-in already recorded.
              You can edit it below.
            </p>`
          : ""}

        ${numericField(
          "rcSleep",
          "Hours slept",
          dailyDraft.sleepHours,
          0, 24, 0.1,
          "e.g. 7.5"
        )}

        ${dailyFields.map(field =>
          ratingControl(
            field,
            dailyDraft,
            "daily"
          )
        ).join("")}

        <details class="rc-details">
          <summary>
            Optional health metrics
          </summary>

          <p class="rc-label">
            Enter these manually if you choose.
            No wearable or health integration
            is required.
          </p>

          ${numericField(
            "rcRestingHR",
            "Resting heart rate (bpm)",
            dailyDraft.restingHR,
            1, 250, 1,
            "Optional"
          )}

          ${numericField(
            "rcHRV",
            "Heart rate variability (ms)",
            dailyDraft.hrv,
            1, 1000, 1,
            "Optional"
          )}

          ${textField(
            "rcDailyNotes",
            "Notes",
            dailyDraft.notes,
            "Anything affecting your recovery?"
          )}
        </details>

        <button
          type="button"
          class="full"
          id="rcSaveDaily">
          ${existing
            ? "Update Daily Check-in"
            : "Save Daily Check-in"}
        </button>

        ${existing
          ? `<button
              type="button"
              class="secondary full"
              id="rcDeleteDaily"
              style="margin-top:8px">
              Delete Check-in
            </button>`
          : ""}

      </div>
    `;
  }

  function renderWeeklyForm() {
    if (!weeklyDraft) loadWeeklyDraft();

    const existing = getWeekly(selectedWeek);

    const maxWeek = clamp(
      trainingWeek(), 1, 12
    );

    return `
      <div class="card" id="rcWeeklyCard">

        <div class="rc-between">
          <h2>Weekly Assessment</h2>

          <span class="rc-label">
            ~2 minutes
          </span>
        </div>

        <p class="rc-label">
          Complete this near the end of
          each training week.
        </p>

        <label for="rcWeek">
          Program week
        </label>

        <select id="rcWeek">
          ${Array.from(
            {length: maxWeek},
            (_, i) => i + 1
          ).map(week => `
            <option
              value="${week}"
              ${week === selectedWeek
                ? "selected" : ""}>
              Week ${week}
              ${getWeekly(week) ? " — Saved" : ""}
            </option>
          `).join("")}
        </select>

        ${existing
          ? `<p class="rc-success">
              Weekly assessment saved.
              You can update it below.
            </p>`
          : ""}

        ${weeklyFields.map(field =>
          ratingControl(
            field,
            weeklyDraft,
            "weekly"
          )
        ).join("")}

        <h3>Body Recomposition</h3>

        <div class="rc-grid">
          <div>
            ${numericField(
              "rcWeeklyWeight",
              "Weight (lbs)",
              weeklyDraft.weight,
              1, 1000, 0.1,
              "Optional"
            )}
          </div>

          <div>
            ${numericField(
              "rcWeeklyWaist",
              "Waist (inches)",
              weeklyDraft.waist,
              1, 150, 0.1,
              "Optional"
            )}
          </div>
        </div>

        <p class="rc-label">
          These are optional weekly snapshots.
          Continue using the Progress tab
          for your regular weight and
          measurement logs.
        </p>

        <h3>Training Feedback</h3>

        <label for="rcStrengthFeeling">
          How does your strength feel?
        </label>

        <select id="rcStrengthFeeling">
          ${[
            ["", "Select an option"],
            ["improving", "Getting stronger"],
            ["stable", "About the same"],
            ["declining", "Getting weaker"],
            ["unsure", "Not sure"]
          ].map(([key, label]) => `
            <option
              value="${key}"
              ${weeklyDraft.strengthFeeling === key
                ? "selected" : ""}>
              ${label}
            </option>
          `).join("")}
        </select>

        <label for="rcRunningFeeling">
          How does your running feel?
        </label>

        <select id="rcRunningFeeling">
          ${[
            ["", "Select an option"],
            ["improving", "Getting easier"],
            ["stable", "About the same"],
            ["declining", "Getting harder"],
            ["unsure", "Not sure"]
          ].map(([key, label]) => `
            <option
              value="${key}"
              ${weeklyDraft.runningFeeling === key
                ? "selected" : ""}>
              ${label}
            </option>
          `).join("")}
        </select>

        <label for="rcPain">
          Any unusual pain or discomfort?
        </label>

        <select id="rcPain">
          ${[
            ["", "Select an option"],
            ["none", "None"],
            ["mild", "Mild discomfort"],
            ["persistent", "Persistent discomfort"],
            ["significant", "Significant pain"]
          ].map(([key, label]) => `
            <option
              value="${key}"
              ${weeklyDraft.pain === key
                ? "selected" : ""}>
              ${label}
            </option>
          `).join("")}
        </select>

        ${textField(
          "rcWins",
          "Biggest wins this week",
          weeklyDraft.wins,
          "Strength gains, better runs, consistency..."
        )}

        ${textField(
          "rcChallenges",
          "Biggest challenges",
          weeklyDraft.challenges,
          "Fatigue, hunger, scheduling..."
        )}

        ${textField(
          "rcWeeklyNotes",
          "Additional notes",
          weeklyDraft.notes,
          "Anything else worth remembering?"
        )}

        <button
          type="button"
          class="full"
          id="rcSaveWeekly">
          ${existing
            ? "Update Weekly Assessment"
            : "Save Weekly Assessment"}
        </button>

        ${existing
          ? `<button
              type="button"
              class="secondary full"
              id="rcDeleteWeekly"
              style="margin-top:8px">
              Delete Weekly Assessment
            </button>`
          : ""}

      </div>
    `;
  }

  function weeklySuggestions(entry) {
    if (!entry) return [];

    const suggestions = [];

    if (
      entry.pain === "persistent" ||
      entry.pain === "significant"
    ) {
      suggestions.push({
        title: "Address pain before progressing",
        text:
          "Avoid exercises that aggravate pain. Consider evaluation by a qualified healthcare professional.",
        color: "#f87171"
      });
    }

    if (
      Number(entry.energy) <= 2 ||
      Number(entry.sleepQuality) <= 2
    ) {
      suggestions.push({
        title: "Prioritize recovery",
        text:
          "Review sleep duration, meal timing and training fatigue before increasing workload.",
        color: "#fbbf24"
      });
    }

    if (
      Number(entry.soreness) >= 4 &&
      Number(entry.difficulty) >= 4
    ) {
      suggestions.push({
        title: "Review training volume",
        text:
          "Consider reducing sets or intensity if soreness and fatigue are affecting performance.",
        color: "#fbbf24"
      });
    }

    if (
      Number(entry.hunger) >= 4 &&
      Number(entry.energy) <= 3
    ) {
      suggestions.push({
        title: "Review calorie intake",
        text:
          "Persistent hunger and low energy may justify reviewing your calorie intake alongside weight and strength trends.",
        color: "#60a5fa"
      });
    }

    if (Number(entry.nutrition) <= 2) {
      suggestions.push({
        title: "Improve nutrition consistency",
        text:
          "Focus on meal preparation and consistently reaching your protein target before changing calorie goals.",
        color: "#60a5fa"
      });
    }

    if (Number(entry.stress) >= 4) {
      suggestions.push({
        title: "Account for outside stress",
        text:
          "Work and life stress can affect training. Adjust workload when needed.",
        color: "#fbbf24"
      });
    }

    if (
      entry.strengthFeeling === "declining" ||
      entry.runningFeeling === "declining"
    ) {
      suggestions.push({
        title: "Review performance trends",
        text:
          "Compare equivalent workouts in your Progress dashboard. A single difficult week does not necessarily indicate regression.",
        color: "#60a5fa"
      });
    }

    if (!suggestions.length) {
      suggestions.push({
        title: "Continue monitoring",
        text:
          "No major concerns were flagged by this check-in. Continue your planned program as tolerated.",
        color: "#4ade80"
      });
    }

    return suggestions;
  }

  function renderWeeklyInsights() {
    const entry = getWeekly(selectedWeek);

    if (!entry) {
      return `
        <div class="card">
          <h2>Weekly Insights</h2>

          <div class="rc-empty">
            Save your weekly assessment
            to receive personalized
            recovery suggestions.
          </div>
        </div>
      `;
    }

    return `
      <div class="card">

        <h2>Week ${selectedWeek} Insights</h2>

        ${weeklySuggestions(entry).map(item => `
          <div class="rc-insight"
            style="border-left-color:${item.color}">

            <strong style="color:${item.color}">
              ${esc(item.title)}
            </strong>

            <p>${esc(item.text)}</p>
          </div>
        `).join("")}

        <p class="rc-label">
          Suggestions are based on simple
          rules and your self-reported
          feedback. They do not automatically
          change your program or calorie goals.
        </p>

      </div>
    `;
  }

  function renderOptionalMetrics() {
    const logs = recentLogs(30);

    const hr = logs.filter(
      l => numeric(l.restingHR)
    );

    const hrv = logs.filter(
      l => numeric(l.hrv)
    );

    if (!hr.length && !hrv.length) {
      return "";
    }

    return `
      <div class="card">

        <h2>Optional Health Metrics</h2>

        <div class="rc-grid">
          ${metric(
            "Latest resting HR",
            hr.length
              ? hr[hr.length-1].restingHR + " bpm"
              : "—"
          )}

          ${metric(
            "30-day average HR",
            hr.length
              ? round(
                  avg(hr.map(l => l.restingHR))
                ) + " bpm"
              : "—"
          )}

          ${metric(
            "Latest HRV",
            hrv.length
              ? hrv[hrv.length-1].hrv + " ms"
              : "—"
          )}

          ${metric(
            "30-day average HRV",
            hrv.length
              ? round(
                  avg(hrv.map(l => l.hrv))
                ) + " ms"
              : "—"
          )}
        </div>

        <p class="rc-label">
          Manually entered data only.
          Compare measurements taken under
          similar conditions. These metrics
          do not affect your recovery score.
        </p>

      </div>
    `;
  }

  function renderHistory() {
    const logs = data.recoveryLogs
      .slice()
      .sort((a,b) =>
        b.date.localeCompare(a.date)
      )
      .slice(0,14);

    const reviews = data.weeklyReviews
      .slice()
      .sort((a,b) =>
        Number(b.week) - Number(a.week)
      );

    return `
      <div class="card">

        <h2>Check-in History</h2>

        <h3>Weekly Assessments</h3>

        ${reviews.length
          ? reviews.map(entry => `
              <button
                type="button"
                class="rc-history-row"
                data-rc-edit-week="${Number(entry.week)}">

                <div>
                  <strong>Week ${Number(entry.week)}</strong>

                  <div class="rc-label">
                    ${esc(shortDate(entry.date))}
                  </div>
                </div>

                <span class="rc-success">
                  Edit
                </span>
              </button>
            `).join("")
          : `<div class="rc-empty">
              No weekly assessments yet.
            </div>`}

        <h3>Recent Daily Check-ins</h3>

        ${logs.length
          ? logs.map(entry => {
              const score = recoveryScore(entry);
              const status = recoveryStatus(score);

              return `
                <button
                  type="button"
                  class="rc-history-row"
                  data-rc-edit-date="${esc(entry.date)}">

                  <div>
                    <strong>
                      ${esc(shortDate(entry.date))}
                    </strong>

                    <div class="rc-label">
                      ${numeric(entry.sleepHours)
                        ? entry.sleepHours + " hrs sleep"
                        : "Sleep not recorded"}
                    </div>
                  </div>

                  <strong
                    style="color:${status.color}">
                    ${score === null ? "—" : score + "/100"}
                  </strong>

                </button>
              `;
            }).join("")
          : `<div class="rc-empty">
              No daily check-ins yet.
            </div>`}

      </div>
    `;
  }

  function validOptional(value, min, max) {
    return value === "" ||
      (
        numeric(value) &&
        Number(value) >= min &&
        Number(value) <= max
      );
  }

  function optionalNumber(value) {
    return value === ""
      ? null
      : Number(value);
  }

  function upsert(collection, key, entry) {
    const previous = data[collection].slice();

    const index = data[collection].findIndex(
      item => item[key] === entry[key]
    );

    if (index >= 0) {
      data[collection][index] = entry;
    } else {
      data[collection].push(entry);
    }

    if (!save()) {
      data[collection] = previous;
      return false;
    }

    return true;
  }

  function saveDaily() {
    const draft = dailyDraft;

    if (
      !numeric(draft.sleepHours) ||
      Number(draft.sleepHours) < 0 ||
      Number(draft.sleepHours) > 24
    ) {
      return notify("Enter valid sleep hours");
    }

    if (!dailyFields.every(
      field => ratingValid(draft[field.key])
    )) {
      return notify("Complete all five ratings");
    }

    if (
      !validOptional(
        draft.restingHR ?? "", 1, 250
      ) ||
      !validOptional(
        draft.hrv ?? "", 1, 1000
      )
    ) {
      return notify("Check optional health metrics");
    }

    const entry = {
      ...draft,
      date: selectedDate,
      sleepHours: Number(draft.sleepHours),
      restingHR: optionalNumber(
        draft.restingHR ?? ""
      ),
      hrv: optionalNumber(
        draft.hrv ?? ""
      ),
      updatedAt: new Date().toISOString()
    };

    entry.recoveryScore = recoveryScore(entry);

    if (!upsert(
      "recoveryLogs", "date", entry
    )) return;

    loadDailyDraft();
    render();
    notify("Daily check-in saved");
  }

  function saveWeekly() {
    const draft = weeklyDraft;

    if (!weeklyFields.every(
      field => ratingValid(draft[field.key])
    )) {
      return notify("Complete all weekly ratings");
    }

    if (
      !validOptional(
        draft.weight ?? "", 1, 1000
      ) ||
      !validOptional(
        draft.waist ?? "", 1, 150
      )
    ) {
      return notify("Check weight and waist values");
    }

    const entry = {
      ...draft,
      week: Number(selectedWeek),
      date: today(),
      weight: optionalNumber(
        draft.weight ?? ""
      ),
      waist: optionalNumber(
        draft.waist ?? ""
      ),
      updatedAt: new Date().toISOString()
    };

    if (!upsert(
      "weeklyReviews", "week", entry
    )) return;

    loadWeeklyDraft();
    render();
    notify("Weekly assessment saved");
  }

  function deleteCheckIn(collection, key, target) {
    if (!confirm(
      "Delete this check-in permanently?"
    )) return;

    const previous = data[collection].slice();

    data[collection] = data[collection].filter(
      entry => entry[key] !== target
    );

    if (!save()) {
      data[collection] = previous;
      return;
    }

    loadDailyDraft();
    loadWeeklyDraft();

    render();
    notify("Check-in deleted");
  }

  function bindDraftField(id, draft, key) {
    const field = $(id);

    if (!field) return;

    const update = event => {
      draft[key] = event.target.value;
    };

    field.addEventListener("input", update);
    field.addEventListener("change", update);
  }

  function bindRecoveryEvents() {
    const root = $("recoveryDashboard");

    if (!root) return;

    root.querySelectorAll(
      "[data-rc-group]"
    ).forEach(button => {
      button.onclick = () => {
        const group = button.dataset.rcGroup;
        const key = button.dataset.rcKey;
        const val = Number(
          button.dataset.rcValue
        );

        const draft = group === "daily"
          ? dailyDraft
          : weeklyDraft;

        draft[key] = val;

        const rating = button.closest(
          ".rc-rating"
        );

        rating.querySelectorAll(
          "[data-rc-value]"
        ).forEach(b => {
          const active =
            Number(b.dataset.rcValue) === val;

          b.classList.toggle(
            "rc-selected", active
          );

          b.setAttribute(
            "aria-pressed",
            String(active)
          );
        });

        rating.querySelector(
          ".rc-rating-value"
        ).textContent = val + "/5";
      };
    });

    [
      ["rcSleep", "sleepHours"],
      ["rcRestingHR", "restingHR"],
      ["rcHRV", "hrv"],
      ["rcDailyNotes", "notes"]
    ].forEach(([id, key]) =>
      bindDraftField(id, dailyDraft, key)
    );

    [
      ["rcWeeklyWeight", "weight"],
      ["rcWeeklyWaist", "waist"],
      ["rcStrengthFeeling", "strengthFeeling"],
      ["rcRunningFeeling", "runningFeeling"],
      ["rcPain", "pain"],
      ["rcWins", "wins"],
      ["rcChallenges", "challenges"],
      ["rcWeeklyNotes", "notes"]
    ].forEach(([id, key]) =>
      bindDraftField(id, weeklyDraft, key)
    );

    $("rcDate").onchange = event => {
      const date = event.target.value;

      if (!date || date > today()) {
        event.target.value = selectedDate;
        return;
      }

      selectedDate = date;
      loadDailyDraft();
      renderRecovery();
    };

    $("rcWeek").onchange = event => {
      selectedWeek = Number(
        event.target.value
      );

      loadWeeklyDraft();
      renderRecovery();
    };

    $("rcSaveDaily").onclick = saveDaily;
    $("rcSaveWeekly").onclick = saveWeekly;

    if ($("rcDeleteDaily")) {
      $("rcDeleteDaily").onclick = () =>
        deleteCheckIn(
          "recoveryLogs",
          "date",
          selectedDate
        );
    }

    if ($("rcDeleteWeekly")) {
      $("rcDeleteWeekly").onclick = () =>
        deleteCheckIn(
          "weeklyReviews",
          "week",
          selectedWeek
        );
    }

    root.querySelectorAll(
      "[data-rc-edit-date]"
    ).forEach(button => {
      button.onclick = () => {
        selectedDate =
          button.dataset.rcEditDate;

        loadDailyDraft();
        renderRecovery();

        $("rcDailyCard").scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      };
    });

    root.querySelectorAll(
      "[data-rc-edit-week]"
    ).forEach(button => {
      button.onclick = () => {
        selectedWeek = Number(
          button.dataset.rcEditWeek
        );

        loadWeeklyDraft();
        renderRecovery();

        $("rcWeeklyCard").scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      };
    });
  }

  function renderRecovery() {
    initializeRecovery();

    const root = $("recoveryDashboard");

    if (!root) return;

    if (!dailyDraft) loadDailyDraft();
    if (!weeklyDraft) loadWeeklyDraft();

    root.innerHTML = `
      <div class="rc-heading">

        <div>
          <div class="rc-label">
            WELLNESS & RECOVERY
          </div>

          <h2>Recovery Center</h2>
        </div>

        <span class="rc-version">V6.0</span>

      </div>

      ${renderRecoveryOverview()}
      ${renderDailyForm()}
      ${renderWeeklyForm()}
      ${renderWeeklyInsights()}
      ${renderOptionalMetrics()}
      ${renderHistory()}

      <p class="rc-label rc-center">
        Private, local storage.
        No health integrations.
      </p>
    `;

    bindRecoveryEvents();
  }

  function openRecovery(target) {
    if (target === "daily") {
      selectedDate = today();
      loadDailyDraft();
    }

    if (target === "weekly") {
      selectedWeek = trainingWeek();
      loadWeeklyDraft();
    }

    navigate("progress");
    renderRecovery();

    const id = target === "weekly"
      ? "rcWeeklyCard"
      : "rcDailyCard";

    $(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function renderTodayRecovery() {
    initializeRecovery();

    const root = $("todayRecovery");

    if (!root) return;

    const current = getDaily(today());
    const score = recoveryScore(current);
    const status = recoveryStatus(score);
    const week = trainingWeek();
    const weekly = getWeekly(week);

    root.innerHTML = `
      <div class="card rc-hero">

        <div class="rc-between">
          <div>
            <div class="rc-label">
              DAILY RECOVERY
            </div>

            <h2 style="margin:6px 0">
              ${current
                ? esc(status.label)
                : "How are you feeling?"}
            </h2>
          </div>

          <div
            class="rc-today-score"
            style="color:${status.color}">
            ${score === null ? "—" : score}
          </div>
        </div>

        ${current
          ? `
            <div class="rc-grid"
              style="margin:12px 0">

              ${metric(
                "Sleep",
                current.sleepHours + " hrs"
              )}

              ${metric(
                "Energy",
                current.energy + "/5"
              )}
            </div>
          `
          : `<p class="rc-label">
              Take 60 seconds to log your
              sleep, energy and recovery.
            </p>`}

        <button
          type="button"
          class="full"
          id="rcTodayDaily">
          ${current
            ? "View / Edit Daily Check-in"
            : "Complete Daily Check-in"}
        </button>

        <button
          type="button"
          class="secondary full"
          id="rcTodayWeekly"
          style="margin-top:8px">
          ${weekly
            ? "Review Week " + week + " Check-in"
            : "Week " + week + " Assessment"}
        </button>

        <p class="rc-label"
          style="margin-bottom:0">
          ${weekly
            ? "Weekly assessment completed."
            : "Complete your weekly assessment near the end of the week."}
        </p>

      </div>
    `;

    $("rcTodayDaily").onclick = () =>
      openRecovery("daily");

    $("rcTodayWeekly").onclick = () =>
      openRecovery("weekly");
  }

  const style = document.createElement("style");

  style.textContent = `
    #recoveryDashboard {
      margin:24px 0;
    }

    #recoveryDashboard .card {
      margin-bottom:14px;
      scroll-margin-top:15px;
    }

    #recoveryDashboard h2 {
      margin:0 0 12px;
    }

    #recoveryDashboard h3 {
      font-size:15px;
      margin:22px 0 12px;
    }

    .rc-heading {
      display:flex;
      align-items:center;
      justify-content:space-between;
      margin:20px 0 14px;
    }

    .rc-heading h2 {
      font-size:25px;
      margin:5px 0 0 !important;
    }

    .rc-version {
      font-size:11px;
      color:#9ca3af;
      border:1px solid #303844;
      border-radius:8px;
      padding:5px 8px;
    }

    .rc-hero {
      background:linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color:#28523b;
    }

    .rc-label {
      font-size:11px;
      color:#9ca3af;
      line-height:1.6;
    }

    .rc-between {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
    }

    .rc-center {
      text-align:center;
    }

    .rc-grid {
      display:grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap:9px;
    }

    .rc-metric {
      background:#11161d;
      border:1px solid #29323d;
      border-radius:12px;
      padding:13px;
      min-width:0;
    }

    .rc-value {
      font-size:clamp(18px,5vw,24px);
      font-weight:750;
      margin:6px 0;
      font-variant-numeric:tabular-nums;
    }

    .rc-ring {
      width:190px;
      height:190px;
      position:relative;
      margin:0 auto;
    }

    .rc-ring svg {
      width:100%;
      height:100%;
    }

    .rc-ring-center {
      position:absolute;
      inset:0;
      display:flex;
      flex-direction:column;
      justify-content:center;
      align-items:center;
    }

    .rc-score {
      font-size:52px;
      font-weight:750;
      font-variant-numeric:tabular-nums;
    }

    .rc-today-score {
      font-size:40px;
      font-weight:750;
      font-variant-numeric:tabular-nums;
    }

    .rc-rating {
      padding:15px 0;
      border-bottom:1px solid #303844;
    }

    .rc-rating strong {
      font-size:13px;
    }

    .rc-rating-value {
      color:#4ade80;
      font-size:13px;
      font-weight:700;
    }

    .rc-rating-buttons {
      display:grid;
      grid-template-columns:repeat(5,1fr);
      gap:7px;
      margin:10px 0 6px;
    }

    .rc-rating-buttons button {
      background:#11161d;
      border:1px solid #303844;
      color:#cbd5e1;
      border-radius:10px;
      padding:12px 4px;
      min-height:46px;
      font-size:16px;
      font-weight:650;
    }

    .rc-rating-buttons button.rc-selected {
      background:#4ade80;
      color:#102419;
      border-color:#4ade80;
    }

    .rc-details {
      background:#11161d;
      border:1px solid #303844;
      border-radius:12px;
      padding:13px;
      margin:18px 0;
    }

    .rc-details summary {
      cursor:pointer;
      font-size:13px;
      font-weight:650;
    }

    .rc-chart {
      width:100%;
      height:auto;
      display:block;
      margin:14px 0;
    }

    .rc-success {
      color:#4ade80;
      font-size:12px;
    }

    .rc-empty {
      background:#11161d;
      border:1px dashed #303844;
      border-radius:12px;
      padding:20px 14px;
      text-align:center;
      color:#9ca3af;
      font-size:12px;
      line-height:1.6;
      margin:12px 0;
    }

    .rc-insight {
      border-left:3px solid #4ade80;
      background:#11161d;
      padding:14px;
      border-radius:0 10px 10px 0;
      margin:12px 0;
    }

    .rc-insight strong {
      font-size:13px;
    }

    .rc-insight p {
      color:#cbd5e1;
      font-size:12px;
      line-height:1.6;
      margin:8px 0 0;
    }

    .rc-history-row {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      width:100%;
      background:transparent;
      color:inherit;
      border:0;
      border-bottom:1px solid #303844;
      border-radius:0;
      padding:13px 0;
      text-align:left;
      font-size:13px;
    }

    #recoveryDashboard input,
    #recoveryDashboard select,
    #recoveryDashboard textarea {
      box-sizing:border-box;
      width:100%;
    }

    #rcSaveWeekly,
    #rcSaveDaily {
      margin-top:16px;
      min-height:48px;
    }
  `;

  document.head.appendChild(style);

  const progressPage = $("progress");
  const todayPage = $("today");

  if (!progressPage || !todayPage) {
    console.warn("Recovery page anchors not found.");
    return;
  }

  const recoveryRoot = document.createElement("div");

  recoveryRoot.id = "recoveryDashboard";

  const advancedProgress = $("advancedProgress");

  if (advancedProgress) {
    advancedProgress.after(recoveryRoot);
  } else {
    progressPage.appendChild(recoveryRoot);
  }

  const todayRoot = document.createElement("div");

  todayRoot.id = "todayRecovery";

  const todayNutrition = $("todayNutritionUpgrade");

  if (todayNutrition) {
    todayNutrition.after(todayRoot);
  } else {
    todayPage.appendChild(todayRoot);
  }

  // Add quick access from the Progress tab.

  const recoveryShortcut =
    document.createElement("button");

  recoveryShortcut.className = "secondary full";
  recoveryShortcut.style.margin = "10px 0";
  recoveryShortcut.textContent =
    "Recovery & Weekly Check-ins";

  recoveryShortcut.onclick = () => {
    recoveryRoot.scrollIntoView({
      behavior:"smooth",
      block:"start"
    });
  };

  if (advancedProgress) {
    advancedProgress.before(recoveryShortcut);
  } else {
    progressPage.prepend(recoveryShortcut);
  }

  loadDailyDraft();
  loadWeeklyDraft();

  // Preserve the existing application render chain.

  const previousRender = render;

  render = function (...args) {
    const result = previousRender.apply(this,args);

    try {
      initializeRecovery();
      renderRecovery();
      renderTodayRecovery();
    } catch (error) {
      console.error(
        "Recovery rendering error:",
        error
      );
    }

    return result;
  };

  // Refresh drafts if a backup is imported.

  let previousDataReference = data;

  const recoveryRender = render;

  render = function (...args) {
    if (previousDataReference !== data) {
      previousDataReference = data;

      initializeRecovery();

      selectedDate = today();
      selectedWeek = trainingWeek();

      loadDailyDraft();
      loadWeeklyDraft();
    }

    return recoveryRender.apply(this,args);
  };

  renderRecovery();
  renderTodayRecovery();

})();
