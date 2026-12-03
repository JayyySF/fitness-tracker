
/* Fitness Tracker — Lifetime Progress V8.2 */

(function () {
  "use strict";

  const DAY_MS = 86400000;

  let selectedPeriod = "all";
  let selectedExercise = "Bench Press";
  let customStart = "";
  let customEnd = "";

  const COLORS = {
    green: "#4ade80",
    blue: "#60a5fa",
    orange: "#fb923c",
    purple: "#c084fc",
    muted: "#94a3b8",
    border: "#303844"
  };

  /* DATA HELPERS */

  function records(key) {
    return Array.isArray(data[key]) ? data[key] : [];
  }

  function numeric(value) {
    if (value === null || value === undefined || value === "") {
      return null;
    }

    const n = Number(value);

    return Number.isFinite(n) ? n : null;
  }

  function sum(items, key) {
    return items.reduce(
      (total, item) => total + (numeric(item[key]) ?? 0),
      0
    );
  }

  function average(values) {
    const valid = values.filter(
      value => value !== null && Number.isFinite(value)
    );

    return valid.length
      ? valid.reduce((a, b) => a + b, 0) / valid.length
      : null;
  }

  function formatNumber(value, decimals = 0) {
    if (value === null || !Number.isFinite(value)) return "—";

    return value.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function signed(value, decimals = 1) {
    if (value === null || !Number.isFinite(value)) return "—";

    return (value > 0 ? "+" : "") +
      formatNumber(value, decimals);
  }

  function addDays(date, days) {
    return new Date(
      Date.parse(date + "T00:00:00Z") + days * DAY_MS
    ).toISOString().slice(0, 10);
  }

  function shortDate(date) {
    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric"
      });
  }

  function sortByDate(items) {
    return [...items].sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    );
  }

  function uniqueDays(items) {
    return [...new Set(
      items.map(item => item.date).filter(Boolean)
    )];
  }

  function groupByDate(items) {
    const groups = {};

    items.forEach(item => {
      if (!item.date) return;

      if (!groups[item.date]) {
        groups[item.date] = [];
      }

      groups[item.date].push(item);
    });

    return groups;
  }

  function safe(value) {
    return escapeHTML(String(value ?? ""));
  }

  /* DATE FILTERS */

  function getRange() {
    const current = today();

    if (selectedPeriod === "program") {
      const start = data.settings.startDate;

      return {
        start,
        end: addDays(start, 83),
        label: "12-Week Training Program"
      };
    }

    if (selectedPeriod === "30") {
      return {
        start: addDays(current, -29),
        end: current,
        label: "Last 30 Days"
      };
    }

    if (selectedPeriod === "90") {
      return {
        start: addDays(current, -89),
        end: current,
        label: "Last 90 Days"
      };
    }

    if (selectedPeriod === "custom") {
      return {
        start: customStart || "1900-01-01",
        end: customEnd || current,
        label: "Custom Date Range"
      };
    }

    return {
      start: "1900-01-01",
      end: current,
      label: "Lifetime Fitness Progress"
    };
  }

  function filterRecords(items, range = getRange()) {
    return items.filter(item =>
      item.date &&
      item.date >= range.start &&
      item.date <= range.end &&
      item.date <= today()
    );
  }

  window.changeProgressPeriod = function (period) {
    if (!["program", "30", "90", "all", "custom"].includes(period)) {
      return;
    }

    selectedPeriod = period;
    renderLifetimeProgress();
  };

  window.applyProgressDates = function () {
    const start = $("progressCustomStart").value;
    const end = $("progressCustomEnd").value;

    if (!start || !end || start > end) {
      return notify("Choose a valid date range.");
    }

    customStart = start;
    customEnd = end;

    renderLifetimeProgress();
  };

  window.changeProgressExercise = function (exercise) {
    selectedExercise = exercise;
    renderLifetimeProgress();
  };

  /* STRENGTH CALCULATIONS */

  function isWeightedSet(set) {
    return (
      Number(set.weight) > 0 &&
      Number(set.reps) > 0 &&
      (!set.unit || set.unit === "reps")
    );
  }

  function estimatedMax(set) {
    if (!isWeightedSet(set)) return null;

    const weight = Number(set.weight);
    const reps = Number(set.reps);

    if (reps > 12) return null;
    if (reps === 1) return weight;

    return weight * (1 + reps / 30);
  }

  function trainingVolume(sets) {
    return sets
      .filter(isWeightedSet)
      .reduce(
        (total, set) =>
          total + Number(set.weight) * Number(set.reps),
        0
      );
  }

  function exerciseHistory(sets, exercise) {
    return sortByDate(
      sets.filter(set => set.exercise === exercise)
    );
  }

  function strengthTrend(sets, exercise) {
    const groups = groupByDate(
      exerciseHistory(sets, exercise)
    );

    return Object.keys(groups).sort().map(date => {
      const estimates = groups[date]
        .map(estimatedMax)
        .filter(value => value !== null);

      return {
        date,
        value: estimates.length
          ? Math.max(...estimates)
          : null
      };
    }).filter(item => item.value !== null);
  }

  function bodyweightTrend(sets, exercise) {
    const groups = groupByDate(
      exerciseHistory(sets, exercise)
    );

    return Object.keys(groups).sort().map(date => ({
      date,
      value: Math.max(
        ...groups[date].map(set => Number(set.reps) || 0)
      )
    }));
  }

  function personalRecord(exercise) {
    const history = exerciseHistory(
      records("sets"),
      exercise
    );

    if (!history.length) return null;

    const weighted = history.filter(isWeightedSet);

    if (!weighted.length) {
      const best = [...history].sort(
        (a, b) => Number(b.reps) - Number(a.reps)
      )[0];

      return {
        exercise,
        bodyweight: true,
        reps: Number(best.reps),
        unit: best.unit || "reps",
        date: best.date
      };
    }

    const heaviest = [...weighted].sort(
      (a, b) =>
        Number(b.weight) - Number(a.weight) ||
        Number(b.reps) - Number(a.reps)
    )[0];

    const estimates = weighted
      .map(estimatedMax)
      .filter(value => value !== null);

    return {
      exercise,
      bodyweight: false,
      weight: Number(heaviest.weight),
      reps: Number(heaviest.reps),
      estimatedMax: estimates.length
        ? Math.max(...estimates)
        : null,
      date: heaviest.date
    };
  }

  /* BODYWEIGHT */

  function bodyweightValue(item) {
    return numeric(
      item.weight ?? item.value ?? item.lbs
    );
  }

  function weightTrend(items) {
    const groups = groupByDate(items);

    return Object.keys(groups).sort().map(date => ({
      date,
      value: average(
        groups[date].map(bodyweightValue)
      )
    })).filter(item => item.value !== null);
  }

  function rollingWeightAverage(points) {
    return points.map(point => {
      const start = addDays(point.date, -6);

      const values = points
        .filter(item =>
          item.date >= start &&
          item.date <= point.date
        )
        .map(item => item.value);

      return {
        date: point.date,
        value: average(values)
      };
    });
  }

  /* RUNNING */

  function runPace(run) {
    const minutes = numeric(run.minutes);
    const miles = numeric(run.miles);

    return minutes !== null &&
      miles !== null &&
      minutes > 0 &&
      miles > 0
        ? minutes / miles
        : null;
  }

  function formatPace(value) {
    if (value === null || !Number.isFinite(value)) {
      return "—";
    }

    const seconds = Math.round(value * 60);

    return Math.floor(seconds / 60) + ":" +
      String(seconds % 60).padStart(2, "0") + "/mi";
  }

  function runningSummary(runs) {
    const valid = runs.filter(run => runPace(run) !== null);

    const totalMiles = sum(valid, "miles");
    const totalMinutes = sum(valid, "minutes");

    const longest = valid.length
      ? [...valid].sort(
          (a, b) => Number(b.miles) - Number(a.miles)
        )[0]
      : null;

    const fastest = valid.length
      ? [...valid].sort(
          (a, b) => runPace(a) - runPace(b)
        )[0]
      : null;

    return {
      totalMiles,
      totalMinutes,
      averagePace: totalMiles
        ? totalMinutes / totalMiles
        : null,
      longest,
      fastest
    };
  }

  function dailyRunningDistance(runs) {
    const groups = groupByDate(runs);

    return Object.keys(groups).sort().map(date => ({
      date,
      value: sum(groups[date], "miles")
    }));
  }

  function dailyRunningPace(runs) {
    const groups = groupByDate(runs);

    return Object.keys(groups).sort().map(date => ({
      date,
      value: runningSummary(groups[date]).averagePace
    })).filter(item => item.value !== null);
  }

  /* NUTRITION */

  function dailyNutrition(foods) {
    const groups = groupByDate(foods);

    return Object.keys(groups).sort().map(date => ({
      date,
      calories: sum(groups[date], "calories"),
      protein: sum(groups[date], "protein"),
      carbs: sum(groups[date], "carbs"),
      fat: sum(groups[date], "fat")
    }));
  }

  function nutritionSummary(foods) {
    // Exclude today because today's food log may be incomplete.
    const days = dailyNutrition(foods)
      .filter(day => day.date < today());

    const targets = data.settings;

    return {
      days: days.length,
      calories: average(days.map(day => day.calories)),
      protein: average(days.map(day => day.protein)),
      carbs: average(days.map(day => day.carbs)),
      fat: average(days.map(day => day.fat)),
      calorieAdherence: days.length && Number(targets.calories) > 0
        ? days.filter(day =>
            Math.abs(day.calories - Number(targets.calories)) <=
            Number(targets.calories) * 0.10
          ).length / days.length * 100
        : null,
      proteinAdherence: days.length && Number(targets.protein) > 0
        ? days.filter(day =>
            day.protein >= Number(targets.protein)
          ).length / days.length * 100
        : null
    };
  }

  /* CHART ENGINE */

  function lineChart(points, options = {}) {
    const valid = points.filter(point =>
      Number.isFinite(point.value)
    );

    if (!valid.length) {
      return `
        <div class="lp-empty">
          No data recorded for this period.
        </div>
      `;
    }

    const width = 340;
    const height = 170;

    const padding = {
      top: 18,
      right: 12,
      bottom: 28,
      left: 43
    };

    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;

    const values = valid.map(point => point.value);

    let min = Math.min(...values);
    let max = Math.max(...values);

    if (min === max) {
      min -= Math.max(1, Math.abs(min) * 0.05);
      max += Math.max(1, Math.abs(max) * 0.05);
    } else {
      const margin = (max - min) * 0.12;
      min -= margin;
      max += margin;
    }

    if (options.nonnegative !== false) {
      min = Math.max(0, min);
    }

    const firstDate = Date.parse(valid[0].date);
    const lastDate = Date.parse(valid[valid.length - 1].date);
    const dateSpan = lastDate - firstDate;

    const x = index => dateSpan
      ? padding.left +
        (Date.parse(valid[index].date) - firstDate) /
        dateSpan * plotWidth
      : padding.left + plotWidth / 2;

    const y = value =>
      padding.top + plotHeight -
      (value - min) / (max - min) * plotHeight;

    const color = options.color || COLORS.green;

    const path = valid.map((point, i) =>
      `${i === 0 ? "M" : "L"}${x(i)},${y(point.value)}`
    ).join(" ");

    const grid = Array.from({length: 5}, (_, i) => {
      const value = min + (max - min) * i / 4;
      const position = y(value);

      return `
        <line
          x1="${padding.left}"
          y1="${position}"
          x2="${width - padding.right}"
          y2="${position}"
          stroke="${COLORS.border}"
          stroke-dasharray="3 4"/>

        <text
          x="${padding.left - 7}"
          y="${position + 4}"
          text-anchor="end"
          fill="${COLORS.muted}"
          font-size="10">
          ${safe(
            options.format
              ? options.format(value)
              : formatNumber(value, options.decimals ?? 0)
          )}
        </text>
      `;
    }).join("");

    const labels = [
      0,
      Math.floor((valid.length - 1) / 2),
      valid.length - 1
    ].filter((value, index, array) =>
      array.indexOf(value) === index
    );

    return `
      <svg
        viewBox="0 0 ${width} ${height}"
        class="lp-chart"
        role="img"
        aria-label="${safe(options.label || "Progress chart")}">

        ${grid}

        ${valid.length > 1 ? `
          <path d="${path}"
            fill="none"
            stroke="${color}"
            stroke-width="2.5"
            stroke-linejoin="round"
            stroke-linecap="round"/>
        ` : ""}

        ${valid.map((point, i) => `
          <circle
            cx="${x(i)}"
            cy="${y(point.value)}"
            r="${valid.length > 60 ? 1.5 : 3}"
            fill="${color}">
            <title>
              ${safe(shortDate(point.date))}:
              ${safe(formatNumber(point.value, 2))}
            </title>
          </circle>
        `).join("")}

        ${labels.map(i => `
          <text
            x="${x(i)}"
            y="${height - 7}"
            text-anchor="${
              labels.length === 1
                ? "middle"
                : i === 0
                  ? "start"
                  : i === valid.length - 1
                    ? "end"
                    : "middle"
            }"
            fill="${COLORS.muted}"
            font-size="10">
            ${shortDate(valid[i].date)}
          </text>
        `).join("")}

      </svg>
    `;
  }

  /* UI COMPONENTS */

  function metric(label, value, color = "") {
    return `
      <div class="lp-metric">
        <span>${safe(label)}</span>
        <strong style="${color ? `color:${color}` : ""}">
          ${safe(value)}
        </strong>
      </div>
    `;
  }

  function empty(message) {
    return `<div class="lp-empty">${safe(message)}</div>`;
  }

  /* DATE FILTER CARD */

  function filterCard(range) {
    const options = [
      ["program", "Program"],
      ["30", "30 Days"],
      ["90", "90 Days"],
      ["all", "All Time"],
      ["custom", "Custom"]
    ];

    return `
      <div class="card lp-filter-card">

        <div class="lp-eyebrow">
          LIFETIME FITNESS TRACKER
        </div>

        <h2>Your Progress</h2>

        <div class="lp-filter-buttons">

          ${options.map(([key, label]) => `
            <button
              class="${selectedPeriod === key
                ? "lp-filter-active"
                : "secondary"}"
              onclick="changeProgressPeriod('${key}')">
              ${label}
            </button>
          `).join("")}

        </div>

        ${selectedPeriod === "custom" ? `
          <div class="grid">

            <div>
              <label>Start date</label>
              <input type="date"
                id="progressCustomStart"
                value="${safe(customStart ||
                  data.settings.startDate)}">
            </div>

            <div>
              <label>End date</label>
              <input type="date"
                id="progressCustomEnd"
                value="${safe(customEnd || today())}">
            </div>

          </div>

          <button class="full secondary"
            onclick="applyProgressDates()">
            Apply Date Range
          </button>
        ` : ""}

        <div class="lp-period-label">

          <strong>${safe(range.label)}</strong>

          <div class="muted">
            ${selectedPeriod === "all"
              ? "All recorded fitness activity"
              : shortDate(range.start) +
                " – " + shortDate(range.end) +
                ", " + range.end.slice(0, 4)}
          </div>

        </div>

      </div>
    `;
  }

  /* OVERVIEW */

  function overviewCard(sets, runs, weights, foods) {
    const weightPoints = weightTrend(weights);
    const nutrition = nutritionSummary(foods);

    const weightChange = weightPoints.length >= 2
      ? weightPoints[weightPoints.length - 1].value -
        weightPoints[0].value
      : null;

    const workoutDays = new Set([
      ...uniqueDays(sets),
      ...uniqueDays(runs)
    ]).size;

    return `
      <div class="card">

        <h2>Activity Overview</h2>

        <div class="lp-metrics">

          ${metric("Active training days", workoutDays, COLORS.green)}

          ${metric("Strength sets", sets.length)}

          ${metric("Running sessions", runs.length, COLORS.blue)}

          ${metric(
            "Miles logged",
            formatNumber(sum(runs, "miles"), 1),
            COLORS.blue
          )}

          ${metric(
            "Logged lifting volume",
            formatNumber(trainingVolume(sets)) + " lb"
          )}

          ${metric(
            "Weight change",
            weightChange === null
              ? "—"
              : signed(weightChange) + " lb"
          )}

          ${metric(
            "Average calories",
            formatNumber(nutrition.calories)
          )}

          ${metric(
            "Nutrition days logged",
            nutrition.days
          )}

        </div>

        <p class="muted lp-note">
          Lifting volume uses recorded weight × reps.
          Dumbbell weights are counted as logged, not doubled.
          Bodyweight movements are excluded from lifting volume.
        </p>

      </div>
    `;
  }

  /* WEIGHT CARD */

  function bodyweightCard(weights) {
    const points = weightTrend(weights);
    const rolling = rollingWeightAverage(points);

    const first = points[0]?.value ?? null;
    const latest = points[points.length - 1]?.value ?? null;

    const change = first !== null &&
      latest !== null &&
      points.length >= 2
        ? latest - first
        : null;

    return `
      <div class="card">

        <h2>Bodyweight Progress</h2>

        <div class="lp-metrics">

          ${metric(
            "Starting weight",
            first === null ? "—" : formatNumber(first, 1) + " lb"
          )}

          ${metric(
            "Latest weight",
            latest === null ? "—" : formatNumber(latest, 1) + " lb"
          )}

          ${metric(
            "Change",
            change === null ? "—" : signed(change) + " lb"
          )}

          ${metric(
            "Latest 7-day average",
            rolling.length
              ? formatNumber(rolling[rolling.length - 1].value, 1) + " lb"
              : "—"
          )}

        </div>

        <h3>Daily Bodyweight</h3>

        ${lineChart(points, {
          color: COLORS.green,
          decimals: 1,
          label: "Daily bodyweight"
        })}

        <h3>7-Day Rolling Average</h3>

        ${lineChart(rolling, {
          color: COLORS.purple,
          decimals: 1,
          label: "Rolling bodyweight average"
        })}

        <p class="muted lp-note">
          Rolling averages use available weigh-ins within each
          seven-day window. Missing days are not estimated.
        </p>

      </div>
    `;
  }

  /* LIFETIME PERSONAL RECORDS */

  function personalRecordsCard() {
    const exercises = [...new Set(
      records("sets").map(set => set.exercise).filter(Boolean)
    )].sort();

    const preferred = [
      "Bench Press",
      "Squat",
      "Deadlift"
    ];

    const ordered = [
      ...preferred,
      ...exercises.filter(name => !preferred.includes(name))
    ];

    return `
      <div class="card">

        <div class="lp-eyebrow">
          ALL TIME · INDEPENDENT OF DATE FILTER
        </div>

        <h2>Lifetime Personal Records</h2>

        ${ordered.map(exercise => {
          const record = personalRecord(exercise);

          return `
            <div class="lp-record-row">

              <div>

                <strong>${safe(exercise)}</strong>

                <div class="muted">

                  ${!record
                    ? "No sets recorded"
                    : record.bodyweight
                      ? shortDate(record.date)
                      : record.estimatedMax === null
                        ? shortDate(record.date)
                        : "Est. 1RM: " +
                          formatNumber(record.estimatedMax, 1) +
                          " lb"}

                </div>

              </div>

              <div class="lp-record-value">

                ${!record
                  ? "—"
                  : record.bodyweight
                    ? record.reps + " " + safe(record.unit)
                    : formatNumber(record.weight, 1) +
                      " lb × " + record.reps}

              </div>

            </div>
          `;
        }).join("")}

        <p class="muted lp-note">
          Estimated one-rep maximums use the Epley formula
          for weighted sets of 1–12 reps. These are estimates,
          not tested maximums.
        </p>

      </div>
    `;
  }

  /* EXERCISE PROGRESSION */

  function strengthCard(sets) {
    const exercises = [...new Set([
      "Bench Press",
      "Squat",
      "Deadlift",
      ...records("sets")
        .map(set => set.exercise)
        .filter(Boolean)
    ])].sort();

    const history = exerciseHistory(sets, selectedExercise);
    const weighted = history.some(isWeightedSet);

    const trend = weighted
      ? strengthTrend(sets, selectedExercise)
      : bodyweightTrend(sets, selectedExercise);

    const first = trend[0]?.value ?? null;
    const latest = trend[trend.length - 1]?.value ?? null;

    const improvement = first !== null &&
      latest !== null &&
      first > 0 &&
      trend.length >= 2
        ? (latest - first) / first * 100
        : null;

    const unit = weighted
      ? "lb"
      : history[0]?.unit || "reps";

    return `
      <div class="card">

        <h2>Strength Progression</h2>

        <label>Select exercise</label>

        <select id="lpExerciseSelector"
          onchange="changeProgressExercise(this.value)">

          ${exercises.map(name => `
            <option value="${safe(name)}"
              ${name === selectedExercise ? "selected" : ""}>
              ${safe(name)}
            </option>
          `).join("")}

        </select>

        <div class="lp-metrics">

          ${metric(
            "Starting performance",
            first === null
              ? "—"
              : formatNumber(first, 1) + " " + unit
          )}

          ${metric(
            "Latest performance",
            latest === null
              ? "—"
              : formatNumber(latest, 1) + " " + unit
          )}

          ${metric(
            "Improvement",
            improvement === null
              ? "—"
              : signed(improvement) + "%",
            COLORS.green
          )}

          ${metric(
            "Sets logged",
            history.length
          )}

        </div>

        <h3>
          ${weighted
            ? "Estimated One-Rep Max"
            : "Best Daily Reps / Hold Duration"}
        </h3>

        ${lineChart(trend, {
          color: COLORS.green,
          decimals: 1,
          label: selectedExercise + " progression"
        })}

        <h3>Recent Sets</h3>

        ${history.length
          ? history.slice(-8).reverse().map(set => `
            <div class="lp-record-row">

              <span>${shortDate(set.date)}</span>

              <strong>
                ${Number(set.weight) > 0
                  ? formatNumber(Number(set.weight), 1) + " lb"
                  : "Bodyweight"}
                × ${safe(set.reps)}
                ${safe(set.unit || "reps")}
              </strong>

            </div>
          `).join("")
          : empty("No sets logged for this exercise.")}

      </div>
    `;
  }

  /* RUNNING PROGRESS */

  function runningCard(runs) {
    const summary = runningSummary(runs);
    const lifetime = runningSummary(records("runs"));

    return `
      <div class="card lp-running-card">

        <div class="lp-eyebrow lp-blue">
          ENDURANCE & ATHLETIC PERFORMANCE
        </div>

        <h2>Running Progress</h2>

        <div class="lp-metrics">

          ${metric(
            "Total distance",
            formatNumber(summary.totalMiles, 1) + " mi",
            COLORS.blue
          )}

          ${metric(
            "Total time",
            formatNumber(summary.totalMinutes / 60, 1) + " hr"
          )}

          ${metric(
            "Average pace",
            formatPace(summary.averagePace),
            COLORS.blue
          )}

          ${metric(
            "Longest run",
            summary.longest
              ? formatNumber(Number(summary.longest.miles), 2) + " mi"
              : "—"
          )}

        </div>

        <h3>Daily Running Distance</h3>

        ${lineChart(dailyRunningDistance(runs), {
          color: COLORS.blue,
          decimals: 1,
          label: "Daily running distance"
        })}

        <h3>Running Pace</h3>

        ${lineChart(dailyRunningPace(runs), {
          color: COLORS.orange,
          format: value => formatPace(value).replace("/mi", ""),
          label: "Average daily running pace"
        })}

        <p class="muted lp-note">
          Lower pace values indicate faster running.
          Warm-ups and cooldowns are included when logged
          as part of a run.
        </p>

        <div class="lp-divider"></div>

        <h3>Lifetime Running Records</h3>

        <div class="lp-metrics">

          ${metric(
            "Lifetime miles",
            formatNumber(lifetime.totalMiles, 1) + " mi"
          )}

          ${metric(
            "Longest run",
            lifetime.longest
              ? formatNumber(Number(lifetime.longest.miles), 2) + " mi"
              : "—"
          )}

          ${metric(
            "Fastest session pace",
            lifetime.fastest
              ? formatPace(runPace(lifetime.fastest))
              : "—"
          )}

          ${metric(
            "Lifetime sessions",
            records("runs").length
          )}

        </div>

        <p class="muted lp-note">
          Fastest session pace is the fastest average pace
          of a logged session, not a verified mile or race record.
        </p>

      </div>
    `;
  }

  /* NUTRITION PROGRESS */

  function macroBar(label, actual, target, unit, color) {
    const percentage =
      actual !== null && Number(target) > 0
        ? actual / Number(target) * 100
        : 0;

    return `
      <div class="lp-macro">

        <div class="row">

          <strong>${safe(label)}</strong>

          <span>
            ${formatNumber(actual)} /
            ${formatNumber(Number(target))} ${unit}
          </span>

        </div>

        <div class="lp-progress-bar">

          <div style="
            width:${Math.min(100, Math.max(0, percentage))}%;
            background:${color};
          "></div>

        </div>

      </div>
    `;
  }

  function nutritionCard(foods) {
    const summary = nutritionSummary(foods);
    const targets = data.settings;

    const days = dailyNutrition(foods)
      .filter(day => day.date < today());

    return `
      <div class="card">

        <h2>Nutrition Progress</h2>

        <p class="muted">
          Average intake on recorded days, excluding today.
        </p>

        ${macroBar(
          "Calories", summary.calories,
          targets.calories, "kcal", COLORS.green
        )}

        ${macroBar(
          "Protein", summary.protein,
          targets.protein, "g", COLORS.blue
        )}

        ${macroBar(
          "Carbohydrates", summary.carbs,
          targets.carbs, "g", COLORS.orange
        )}

        ${macroBar(
          "Fat", summary.fat,
          targets.fat, "g", COLORS.purple
        )}

        <div class="lp-metrics">

          ${metric(
            "Days within 10% of calorie target",
            summary.calorieAdherence === null
              ? "—"
              : formatNumber(summary.calorieAdherence) + "%"
          )}

          ${metric(
            "Days meeting protein target",
            summary.proteinAdherence === null
              ? "—"
              : formatNumber(summary.proteinAdherence) + "%"
          )}

        </div>

        <h3>Daily Calorie Intake</h3>

        ${lineChart(days.map(day => ({
          date: day.date,
          value: day.calories
        })), {
          color: COLORS.green,
          label: "Daily calorie intake"
        })}

        <h3>Daily Protein Intake</h3>

        ${lineChart(days.map(day => ({
          date: day.date,
          value: day.protein
        })), {
          color: COLORS.blue,
          label: "Daily protein intake"
        })}

        <p class="muted lp-note">
          Adherence is measured against your current nutrition
          targets. Unlogged days are excluded, and partially
          logged past days may affect the averages.
        </p>

      </div>
    `;
  }

  /* BODY MEASUREMENTS */

  function measurementsCard(measurements) {
    const sorted = sortByDate(measurements);

    const fields = [
      ["waist", "Waist"],
      ["chest", "Chest"],
      ["arms", "Arms"],
      ["arm", "Arm"],
      ["thighs", "Thighs"],
      ["thigh", "Thigh"],
      ["hips", "Hips"],
      ["neck", "Neck"],
      ["shoulders", "Shoulders"],
      ["bodyFat", "Body fat"]
    ];

    const rows = fields.map(([key, label]) => {
      const entries = sorted
        .map(item => numeric(item[key]))
        .filter(value => value !== null && value > 0);

      if (!entries.length) return "";

      const first = entries[0];
      const latest = entries[entries.length - 1];

      const unit = key === "bodyFat" ? "%" : " in";

      return `
        <div class="lp-record-row">

          <div>

            <strong>${label}</strong>

            <div class="muted">
              ${formatNumber(first, 1)} →
              ${formatNumber(latest, 1)}${unit}
            </div>

          </div>

          <strong>
            ${entries.length >= 2
              ? signed(latest - first) + unit
              : "—"}
          </strong>

        </div>
      `;
    }).filter(Boolean).join("");

    return `
      <div class="card">

        <h2>Body Measurements</h2>

        ${rows || empty("No body measurements recorded.")}

        <p class="muted lp-note">
          Changes compare the first and latest measurements
          within the selected period.
        </p>

      </div>
    `;
  }

  /* RECOVERY PROGRESS */

  function recoveryCard(recovery) {
    const sorted = sortByDate(recovery);

    const sleep = average(
      sorted.map(item => numeric(item.sleepHours))
    );

    const score = average(
      sorted.map(item => numeric(item.recoveryScore))
    );

    return `
      <div class="card">

        <h2>Recovery Trends</h2>

        <div class="lp-metrics">

          ${metric(
            "Average sleep",
            sleep === null
              ? "—"
              : formatNumber(sleep, 1) + " hr"
          )}

          ${metric(
            "Average recovery score",
            score === null
              ? "—"
              : formatNumber(score)
          )}

          ${metric(
            "Average resting heart rate",
            formatNumber(average(
              sorted.map(item => numeric(item.restingHR))
            ))
          )}

          ${metric(
            "Daily assessments",
            sorted.length
          )}

        </div>

        ${lineChart(sorted.map(item => ({
          date: item.date,
          value: numeric(item.sleepHours)
        })), {
          color: COLORS.purple,
          decimals: 1,
          label: "Sleep duration"
        })}

        <p class="muted lp-note">
          Chart displays recorded sleep duration in hours.
        </p>

      </div>
    `;
  }

  /* TRAINING CONSISTENCY */

  function consistencyCard(sets, runs, range) {
    const strengthDays = uniqueDays(sets);
    const runningDays = uniqueDays(runs);

    const activeDays = new Set([
      ...strengthDays,
      ...runningDays
    ]);

    let programMetrics = "";

    if (selectedPeriod === "program") {
      const elapsedEnd = range.end < today()
        ? range.end
        : today();

      let scheduledStrength = 0;
      let completedStrength = 0;
      let scheduledRunning = 0;
      let completedRunning = 0;

      for (
        let date = range.start;
        date <= elapsedEnd;
        date = addDays(date, 1)
      ) {
        const day = new Date(date + "T12:00:00").getDay();

        if (day !== 0) {
          scheduledStrength++;

          const complete =
            typeof window.strengthComplete === "function"
              ? window.strengthComplete(date)
              : strengthDays.includes(date);

          if (complete) completedStrength++;
        }

        if ([1, 3, 5, 6].includes(day)) {
          scheduledRunning++;

          const complete =
            typeof window.runningComplete === "function"
              ? window.runningComplete(date)
              : runningDays.includes(date);

          if (complete) completedRunning++;
        }
      }

      programMetrics = `
        <div class="lp-divider"></div>

        <h3>Program Adherence</h3>

        <div class="lp-metrics">

          ${metric(
            "Strength / core sessions",
            completedStrength + " / " + scheduledStrength
          )}

          ${metric(
            "Scheduled runs",
            completedRunning + " / " + scheduledRunning
          )}

          ${metric(
            "Strength adherence",
            scheduledStrength
              ? formatNumber(
                  completedStrength / scheduledStrength * 100
                ) + "%"
              : "—"
          )}

          ${metric(
            "Running adherence",
            scheduledRunning
              ? formatNumber(
                  completedRunning / scheduledRunning * 100
                ) + "%"
              : "—"
          )}

        </div>

        <p class="muted lp-note">
          Program adherence counts scheduled sessions through
          today. Today's unfinished sessions are included
          in the scheduled total.
        </p>
      `;
    }

    return `
      <div class="card">

        <h2>Training Consistency</h2>

        <div class="lp-metrics">

          ${metric("Strength training days", strengthDays.length)}

          ${metric("Running days", runningDays.length)}

          ${metric("Total active days", activeDays.size)}

          ${metric(
            "Most recent training day",
            activeDays.size
              ? shortDate([...activeDays].sort().at(-1))
              : "—"
          )}

        </div>

        ${programMetrics}

      </div>
    `;
  }

  /* MAIN RENDER */

  function renderLifetimeProgress() {
    const container = $("advancedProgress");

    if (!container) return;

    const range = getRange();

    const sets = filterRecords(records("sets"), range);
    const runs = filterRecords(records("runs"), range);
    const weights = filterRecords(records("weights"), range);
    const foods = filterRecords(records("foods"), range);
    const measurements = filterRecords(
      records("measurements"), range
    );

    const recovery = filterRecords(
      records("recoveryLogs"), range
    );

    container.innerHTML =
      filterCard(range) +
      overviewCard(sets, runs, weights, foods) +
      consistencyCard(sets, runs, range) +
      bodyweightCard(weights) +
      personalRecordsCard() +
      strengthCard(sets) +
      runningCard(runs) +
      nutritionCard(foods) +
      measurementsCard(measurements) +
      recoveryCard(recovery);
  }

  /* STYLING */

  const progressStyle = document.createElement("style");

  progressStyle.textContent = `

    #advancedProgress .card {
      margin-bottom: 16px;
    }

    #advancedProgress h2 {
      margin: 10px 0 15px;
    }

    #advancedProgress h3 {
      font-size: 15px;
      margin: 20px 0 10px;
    }

    .lp-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
      color: #4ade80;
      line-height: 1.6;
    }

    .lp-blue {
      color: #60a5fa;
    }

    .lp-filter-card {
      border-top: 3px solid #4ade80 !important;
    }

    .lp-running-card {
      border-top: 3px solid #60a5fa !important;
    }

    .lp-filter-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 15px 0;
    }

    .lp-filter-buttons button {
      flex: 1 1 auto;
      font-size: 11px;
      padding: 10px 8px;
      white-space: nowrap;
      margin: 0;
    }

    .lp-filter-active {
      background: #4ade80 !important;
      color: #102419 !important;
      font-weight: 700;
    }

    .lp-period-label {
      background: rgba(74,222,128,.07);
      border: 1px solid rgba(74,222,128,.20);
      padding: 14px;
      border-radius: 12px;
      margin-top: 14px;
    }

    .lp-period-label .muted {
      font-size: 12px;
      margin-top: 6px;
    }

    .lp-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 10px;
      margin: 14px 0;
    }

    .lp-metric {
      background: rgba(148,163,184,.07);
      border-radius: 11px;
      padding: 14px 10px;
      min-width: 0;
    }

    .lp-metric span {
      display: block;
      font-size: 11px;
      line-height: 1.4;
      color: var(--muted, #94a3b8);
      margin-bottom: 8px;
    }

    .lp-metric strong {
      display: block;
      font-size: 20px;
      line-height: 1.3;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .lp-chart {
      display: block;
      width: 100%;
      height: auto;
      margin: 8px 0 12px;
      overflow: visible;
    }

    .lp-empty {
      text-align: center;
      background: rgba(148,163,184,.05);
      color: var(--muted, #94a3b8);
      border: 1px dashed var(--border, #303844);
      border-radius: 10px;
      padding: 24px 12px;
      font-size: 12px;
      margin: 10px 0;
    }

    .lp-record-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 13px 0;
      border-bottom: 1px solid var(--border, #303844);
      font-size: 13px;
    }

    .lp-record-row .muted {
      font-size: 11px;
      margin-top: 5px;
    }

    .lp-record-value {
      text-align: right;
      color: #4ade80;
      font-weight: 700;
      white-space: nowrap;
    }

    .lp-divider {
      height: 1px;
      background: var(--border, #303844);
      margin: 20px 0;
    }

    .lp-note {
      font-size: 11px;
      line-height: 1.6;
      margin-top: 12px;
    }

    .lp-macro {
      margin: 17px 0;
      font-size: 12px;
    }

    .lp-progress-bar {
      height: 7px;
      border-radius: 20px;
      background: #303844;
      overflow: hidden;
      margin-top: 9px;
    }

    .lp-progress-bar > div {
      height: 100%;
      border-radius: 20px;
    }

  `;

  document.head.appendChild(progressStyle);

  /* INITIALIZATION */

  function installLifetimeProgress() {
    const progressPage = $("progress");

    if (!progressPage) return;

    let container = $("advancedProgress");

    if (!container) {
      container = document.createElement("div");
      container.id = "advancedProgress";

      const heading = progressPage.querySelector("h1");

      if (heading) {
        heading.after(container);
      } else {
        progressPage.prepend(container);
      }
    }

    const previousRender = render;

    render = function () {
      previousRender.apply(this, arguments);
      renderLifetimeProgress();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate.apply(this, arguments);

      if (page === "progress") {
        renderLifetimeProgress();
      }
    };

    renderLifetimeProgress();
  }

  /* SHARED FUNCTIONS */

  window.renderLifetimeProgress = renderLifetimeProgress;
  window.getProgressRange = getRange;

  window.getFilteredProgressRecords = function (key) {
    return filterRecords(records(key));
  };

  installLifetimeProgress();

})();
