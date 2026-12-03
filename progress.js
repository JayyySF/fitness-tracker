
/* Fitness Tracker V5 — Advanced Progress Dashboard */

(() => {
  "use strict";

  const round = (n, d = 1) =>
    Number(Number(n).toFixed(d));

  const sum = (items, fn) =>
    items.reduce((total, item) => total + fn(item), 0);

  const average = items =>
    items.length ? sum(items, n => n) / items.length : 0;

  const esc = input => String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const numeric = n =>
    n !== null && n !== undefined &&
    n !== "" && Number.isFinite(Number(n));

  const positive = n =>
    numeric(n) && Number(n) > 0;

  const localDate = str =>
    new Date(String(str).slice(0, 10) + "T12:00:00");

  function addDays(date, days) {
    const d = localDate(date);
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  function daysBetween(a, b) {
    return Math.round(
      (localDate(b) - localDate(a)) / 86400000
    );
  }

  function shortDate(date) {
    return localDate(date).toLocaleDateString(
      "en-US",
      {month: "short", day: "numeric"}
    );
  }

  function signed(n, suffix = "") {
    return (n > 0 ? "+" : "") + round(n) + suffix;
  }

  function paceLabel(minutes, miles) {
    if (!positive(minutes) || !positive(miles)) {
      return "—";
    }

    const seconds = Math.round(minutes / miles * 60);

    return Math.floor(seconds / 60) + ":" +
      String(seconds % 60).padStart(2, "0");
  }

  const colors = {
    green: "#4ade80",
    blue: "#60a5fa",
    amber: "#fbbf24",
    purple: "#c084fc",
    gray: "#94a3b8"
  };

  const baselineLifts = {
    bench: 150,
    squat: 135,
    deadlift: 150
  };

  let selectedRange = "program";
  let selectedExercise = "";
  let selectedLiftMetric = "e1rm";
  let selectedRunType = "All";

  function programStart() {
    return data.settings.startDate || today();
  }

  function rangeStart() {
    if (selectedRange === "7") {
      return addDays(today(), -6);
    }

    if (selectedRange === "30") {
      return addDays(today(), -29);
    }

    if (selectedRange === "all") {
      return "1900-01-01";
    }

    return programStart();
  }

  function inRange(entry) {
    return entry.date &&
      entry.date >= rangeStart() &&
      entry.date <= today();
  }

  function getSets() {
    return (data.sets || [])
      .filter(s =>
        inRange(s) &&
        positive(s.weight) &&
        positive(s.reps)
      );
  }

  function getRuns() {
    return (data.runs || [])
      .filter(r =>
        inRange(r) &&
        positive(r.minutes) &&
        positive(r.miles)
      );
  }

  function getWeights() {
    return (data.weights || [])
      .filter(w =>
        w.date &&
        w.date <= today() &&
        positive(w.weight ?? w.value)
      )
      .map(w => ({
        date: w.date,
        value: Number(w.weight ?? w.value)
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  function exerciseName(s) {
    return String(s.exercise || s.name || "Unknown");
  }

  function liftWeight(s) {
    const unit = String(s.unit || "lb").toLowerCase();

    if (unit === "kg" || unit === "kgs") {
      return Number(s.weight) * 2.20462;
    }

    return Number(s.weight);
  }

  function isWeightedSet(s) {
    const unit = String(s.unit || "lb").toLowerCase();

    return [
      "lb", "lbs", "pound", "pounds",
      "kg", "kgs"
    ].includes(unit);
  }

  function estimatedMax(s) {
    if (!isWeightedSet(s)) return null;

    const reps = Number(s.reps);
    const weight = liftWeight(s);

    // Higher-rep sets are less reliable
    // for estimated one-rep max calculations.

    if (reps < 1 || reps > 12 || weight <= 0) {
      return null;
    }

    if (reps === 1) return weight;

    return weight * (1 + reps / 30);
  }

  function liftCategory(name) {
    const n = name.toLowerCase();

    if (
      n.includes("incline") ||
      n.includes("decline") ||
      n.includes("dumbbell") ||
      n.includes("db ") ||
      n.includes("machine") ||
      n.includes("smith") ||
      n.includes("romanian") ||
      n.includes("rdl") ||
      n.includes("front squat") ||
      n.includes("goblet") ||
      n.includes("split squat") ||
      n.includes("trap bar") ||
      n.includes("sumo")
    ) return null;

    if (
      n.includes("bench press") ||
      n === "bench"
    ) return "bench";

    if (
      n === "squat" ||
      n.includes("back squat") ||
      n.includes("barbell squat")
    ) return "squat";

    if (
      n === "deadlift" ||
      n.includes("conventional deadlift") ||
      n === "barbell deadlift"
    ) return "deadlift";

    return null;
  }

  function groupByDate(items, metric, reducer = "max") {
    const groups = {};

    items.forEach(item => {
      const v = metric(item);

      if (!numeric(v)) return;

      if (!groups[item.date]) {
        groups[item.date] = [];
      }

      groups[item.date].push(Number(v));
    });

    return Object.entries(groups)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, values]) => ({
        date,
        value:
          reducer === "sum"
            ? sum(values, n => n)
            : reducer === "average"
              ? average(values)
              : Math.max(...values)
      }));
  }

  function emptyState(message) {
    return `
      <div class="pd-empty">
        ${esc(message)}
      </div>
    `;
  }

  function metric(label, value, detail = "") {
    return `
      <div class="pd-metric">
        <div class="pd-label">${esc(label)}</div>
        <div class="pd-value">${esc(value)}</div>
        ${detail
          ? `<div class="pd-detail">${esc(detail)}</div>`
          : ""}
      </div>
    `;
  }

  function progressBar(label, percent, detail) {
    const width = Math.max(
      0,
      Math.min(100, percent)
    );

    return `
      <div class="pd-bar-row">
        <div class="pd-between">
          <span>${esc(label)}</span>
          <strong>${round(percent, 0)}%</strong>
        </div>
        <div class="pd-track">
          <div class="pd-fill"
            style="width:${width}%"></div>
        </div>
        <div class="pd-label">${esc(detail)}</div>
      </div>
    `;
  }

  function lineChart(series, options = {}) {
    const all = series.flatMap(s =>
      s.points.filter(p =>
        p.date && numeric(p.value)
      )
    );

    if (!all.length) {
      return emptyState(
        "Log more data to see your progress here."
      );
    }

    const dates = [...new Set(
      all.map(p => p.date)
    )].sort();

    const values = all.map(p => Number(p.value));

    let min = Math.min(...values);
    let max = Math.max(...values);

    const spread = max - min || Math.abs(max) * 0.1 || 1;

    min -= spread * 0.15;
    max += spread * 0.15;

    if (options.zero) min = 0;
    else min = Math.max(0, min);

    if (max <= min) max = min + 1;

    const width = 340;
    const height = 190;
    const left = 43;
    const right = 13;
    const top = 15;
    const bottom = 32;

    const plotW = width - left - right;
    const plotH = height - top - bottom;

    const first = dates[0];
    const last = dates[dates.length - 1];

    const daySpan = Math.max(
      1,
      daysBetween(first, last)
    );

    const x = date =>
      dates.length === 1
        ? left + plotW / 2
        : left + daysBetween(first, date) /
          daySpan * plotW;

    const y = value =>
      top + (max - value) /
        (max - min) * plotH;

    const format = options.format ||
      (n => round(n, 1));

    let svg = `
      <svg viewBox="0 0 ${width} ${height}"
        class="pd-chart"
        role="img"
        aria-label="${esc(options.title || "Progress chart")}">
    `;

    for (let i = 0; i <= 4; i++) {
      const v = max - (max - min) * i / 4;
      const yy = y(v);

      svg += `
        <line
          x1="${left}" y1="${yy}"
          x2="${width-right}" y2="${yy}"
          stroke="#303844"
          stroke-dasharray="3 4"/>

        <text
          x="${left-6}" y="${yy+3}"
          text-anchor="end"
          font-size="9"
          fill="#9ca3af">
          ${esc(format(v))}
        </text>
      `;
    }

    const labelCount = Math.min(4, dates.length);

    const labels = [...new Set(
      Array.from({length: labelCount}, (_, i) =>
        dates[Math.round(
          i * (dates.length - 1) /
          Math.max(1, labelCount - 1)
        )]
      )
    )];

    labels.forEach((date, i) => {
      const anchor = labels.length === 1
        ? "middle"
        : i === 0
          ? "start"
          : i === labels.length - 1
            ? "end"
            : "middle";

      svg += `
        <text x="${x(date)}"
          y="${height-10}"
          font-size="9"
          fill="#9ca3af"
          text-anchor="${anchor}">
          ${esc(shortDate(date))}
        </text>
      `;
    });

    series.forEach(s => {
      const points = s.points
        .filter(p => p.date && numeric(p.value))
        .sort((a, b) =>
          a.date.localeCompare(b.date)
        );

      if (!points.length) return;

      const coords = points.map(p =>
        `${x(p.date)},${y(p.value)}`
      ).join(" ");

      svg += `
        <polyline
          points="${coords}"
          fill="none"
          stroke="${s.color}"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"/>
      `;

      points.forEach(p => {
        svg += `
          <circle
            cx="${x(p.date)}"
            cy="${y(p.value)}"
            r="${points.length > 40 ? 2 : 3}"
            fill="${s.color}">
            <title>
              ${esc(s.label)}:
              ${esc(format(p.value))}
              (${esc(shortDate(p.date))})
            </title>
          </circle>
        `;
      });
    });

    svg += "</svg>";

    const legend = series
      .filter(s => s.points.length)
      .map(s => `
        <span>
          <i style="background:${s.color}"></i>
          ${esc(s.label)}
        </span>
      `).join("");

    return `
      <div class="pd-legend">${legend}</div>
      ${svg}
    `;
  }

  function barChart(points, suffix = "") {
    if (!points.length) {
      return emptyState("No data recorded yet.");
    }

    const max = Math.max(
      1,
      ...points.map(p => p.value)
    );

    return `
      <div class="pd-bars">
        ${points.map(p => `
          <div class="pd-bar-column">
            <div class="pd-bar-number">
              ${p.value >= 1000
                ? round(p.value / 1000, 1) + "k"
                : round(p.value, 1)}
            </div>

            <div class="pd-bar-space">
              <div class="pd-vertical-bar"
                style="height:${
                  Math.max(0, p.value / max * 100)
                }%"
                title="${esc(
                  round(p.value) + suffix
                )}">
              </div>
            </div>

            <div class="pd-bar-caption">
              ${esc(p.label)}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderOverview() {
    const weights = getWeights();
    const latest = weights[weights.length - 1];

    const startingWeight = Number(
      data.settings.startWeight || 162
    );

    const week = trainingWeek();

    const elapsedDays = Math.max(
      0,
      daysBetween(programStart(), today()) + 1
    );

    const programPercent = Math.min(
      100,
      elapsedDays / 84 * 100
    );

    const sets = getSets().filter(isWeightedSet);
    const runs = getRuns();

    const cards = [
      metric(
        "Current weight",
        latest ? round(latest.value) + " lbs" : "—",
        latest
          ? signed(
              latest.value - startingWeight,
              " lbs from start"
            )
          : "Starting: " + startingWeight + " lbs"
      )
    ];

    [
      ["bench", "Bench press"],
      ["squat", "Squat"],
      ["deadlift", "Deadlift"]
    ].forEach(([key, label]) => {
      const matching = sets
        .filter(s =>
          liftCategory(exerciseName(s)) === key
        )
        .map(estimatedMax)
        .filter(n => n !== null);

      const best = matching.length
        ? Math.max(...matching)
        : null;

      cards.push(metric(
        label + " e1RM",
        best !== null
          ? round(best) + " lbs"
          : "—",
        best !== null
          ? signed(
              best - baselineLifts[key],
              " lbs vs initial estimate"
            )
          : "Baseline: " + baselineLifts[key] + " lbs"
      ));
    });

    return `
      <div class="card pd-hero">
        <div class="pd-between">
          <div>
            <div class="pd-label">
              YOUR 12-WEEK PROGRAM
            </div>
            <h2>Week ${week} of 12</h2>
          </div>

          <div class="pd-percent">
            ${round(programPercent, 0)}%
          </div>
        </div>

        <div class="pd-track">
          <div class="pd-fill"
            style="width:${programPercent}%"></div>
        </div>

        <p class="pd-label">
          Day ${Math.min(84, elapsedDays)} of 84
          · ${esc(trainingPhase(week))}
        </p>

        <div class="pd-grid">
          ${cards.join("")}
        </div>

        <div class="pd-grid"
          style="margin-top:10px">
          ${metric(
            "Weighted sets",
            sets.length,
            "Selected period"
          )}
          ${metric(
            "Running distance",
            round(sum(runs, r => Number(r.miles)), 2)
              + " mi",
            runs.length + " runs"
          )}
        </div>
      </div>
    `;
  }

  function renderBodyWeight() {
    const all = getWeights();

    const daily = groupByDate(
      all,
      w => w.value,
      "average"
    );

    const visible = daily.filter(inRange);

    const rolling = visible.map(w => {
      const windowStart = addDays(w.date, -6);

      const readings = daily.filter(d =>
        d.date >= windowStart &&
        d.date <= w.date
      );

      return {
        date: w.date,
        value: average(readings.map(d => d.value))
      };
    });

    const current = visible[visible.length - 1];

    const currentAverage =
      rolling[rolling.length - 1];

    const first = visible[0];

    return `
      <div class="card">
        <h2>Body Weight</h2>

        <div class="pd-grid">
          ${metric(
            "Latest weight",
            current
              ? round(current.value) + " lbs"
              : "—"
          )}

          ${metric(
            "7-day average",
            currentAverage
              ? round(currentAverage.value) + " lbs"
              : "—"
          )}

          ${metric(
            "Period change",
            current && first
              ? signed(
                  current.value - first.value,
                  " lbs"
                )
              : "—"
          )}

          ${metric(
            "Weigh-in days",
            visible.length
          )}
        </div>

        ${lineChart([
          {
            label: "Daily weight",
            color: colors.gray,
            points: visible
          },
          {
            label: "7-day average",
            color: colors.green,
            points: rolling
          }
        ], {
          title: "Body weight trends"
        })}

        <p class="pd-label">
          Rolling averages use available weigh-ins
          from the preceding seven calendar days.
          Daily fluctuations are normal.
        </p>
      </div>
    `;
  }

  function renderStrength() {
    const sets = getSets().filter(isWeightedSet);

    const categories = [
      ["bench", "Bench press", colors.green],
      ["squat", "Squat", colors.blue],
      ["deadlift", "Deadlift", colors.amber]
    ];

    const series = categories.map(
      ([key, label, color]) => ({
        label,
        color,
        points: groupByDate(
          sets.filter(s =>
            liftCategory(exerciseName(s)) === key
          ),
          estimatedMax
        )
      })
    );

    return `
      <div class="card">
        <h2>Strength Progression</h2>

        <p class="pd-label">
          Estimated one-rep maximums (lbs)
        </p>

        ${lineChart(series, {
          title: "Main lift strength progression",
          format: n => round(n, 0)
        })}

        <div class="pd-table">
          <div class="pd-table-row pd-table-head">
            <span>Lift</span>
            <span>Baseline</span>
            <span>Best e1RM</span>
          </div>

          ${categories.map(([key, label], i) => {
            const points = series[i].points;

            const best = points.length
              ? Math.max(...points.map(p => p.value))
              : null;

            return `
              <div class="pd-table-row">
                <span>${esc(label)}</span>
                <span>${baselineLifts[key]}</span>
                <strong>
                  ${best !== null
                    ? round(best) + " lbs"
                    : "—"}
                </strong>
              </div>
            `;
          }).join("")}
        </div>

        <p class="pd-label">
          Baselines are your initial estimated
          maximums. Current estimates use the
          Epley formula for sets of 1–12 reps.
          These are not tested maximums.
        </p>
      </div>
    `;
  }

  function renderExercise() {
    const sets = getSets().filter(isWeightedSet);

    const exercises = [...new Set(
      sets.map(exerciseName)
    )].sort();

    if (!exercises.length) {
      return `
        <div class="card">
          <h2>Exercise Performance</h2>
          ${emptyState(
            "Log your first weighted exercise."
          )}
        </div>
      `;
    }

    if (!exercises.includes(selectedExercise)) {
      selectedExercise = exercises[0];
    }

    const matching = sets.filter(s =>
      exerciseName(s) === selectedExercise
    );

    const metrics = {
      e1rm: {
        label: "Estimated 1RM",
        fn: estimatedMax,
        reducer: "max"
      },
      weight: {
        label: "Heaviest weight",
        fn: liftWeight,
        reducer: "max"
      },
      volume: {
        label: "Training volume",
        fn: s => liftWeight(s) * Number(s.reps),
        reducer: "sum"
      }
    };

    const config = metrics[selectedLiftMetric];

    const points = groupByDate(
      matching,
      config.fn,
      config.reducer
    );

    const maxWeight = Math.max(
      ...matching.map(liftWeight)
    );

    const maxes = matching
      .map(estimatedMax)
      .filter(n => n !== null);

    const bestMax = maxes.length
      ? Math.max(...maxes)
      : null;

    const change = points.length > 1
      ? points[points.length - 1].value -
        points[0].value
      : null;

    return `
      <div class="card">
        <h2>Exercise Performance</h2>

        <label>Exercise</label>

        <select id="pdExercise">
          ${exercises.map(name => `
            <option value="${esc(name)}"
              ${name === selectedExercise
                ? "selected" : ""}>
              ${esc(name)}
            </option>
          `).join("")}
        </select>

        <label>Chart metric</label>

        <select id="pdLiftMetric">
          ${Object.entries(metrics).map(
            ([key, config]) => `
              <option value="${key}"
                ${key === selectedLiftMetric
                  ? "selected" : ""}>
                ${esc(config.label)}
              </option>
            `
          ).join("")}
        </select>

        <div class="pd-grid"
          style="margin-top:12px">
          ${metric(
            "Heaviest set",
            round(maxWeight) + " lbs"
          )}

          ${metric(
            "Best estimated 1RM",
            bestMax !== null
              ? round(bestMax) + " lbs"
              : "—"
          )}

          ${metric(
            "Sets recorded",
            matching.length
          )}

          ${metric(
            "Metric change",
            change !== null
              ? signed(change, " lbs")
              : "—"
          )}
        </div>

        ${lineChart([{
          label: config.label,
          color: colors.green,
          points
        }], {
          title: selectedExercise,
          format: n => n >= 1000
            ? round(n / 1000, 1) + "k"
            : round(n, 0)
        })}

        <h3>Recent Sets</h3>

        <div class="pd-table">
          <div class="pd-table-row pd-table-head">
            <span>Date</span>
            <span>Weight</span>
            <span>Reps</span>
          </div>

          ${matching
            .slice()
            .sort((a, b) =>
              b.date.localeCompare(a.date)
            )
            .slice(0, 8)
            .map(s => `
              <div class="pd-table-row">
                <span>${esc(shortDate(s.date))}</span>
                <span>${round(liftWeight(s))} lbs</span>
                <strong>${Number(s.reps)}</strong>
              </div>
            `).join("")}
        </div>
      </div>
    `;
  }

  function renderPersonalRecords() {
    const sets = getSets().filter(isWeightedSet);
    const records = {};

    sets.forEach(s => {
      const name = exerciseName(s);
      const max = estimatedMax(s);

      if (max === null) return;

      if (
        !records[name] ||
        max > records[name].max
      ) {
        records[name] = {
          name,
          max,
          weight: liftWeight(s),
          reps: Number(s.reps),
          date: s.date
        };
      }
    });

    const list = Object.values(records)
      .sort((a, b) =>
        b.date.localeCompare(a.date)
      );

    return `
      <div class="card">
        <h2>Personal Records</h2>

        <p class="pd-label">
          Best estimated maximum per exercise
          in the selected period.
        </p>

        ${list.length
          ? list.map(r => `
              <div class="pd-record">
                <div class="pd-record-icon">PR</div>

                <div style="flex:1">
                  <strong>${esc(r.name)}</strong>

                  <div class="pd-label">
                    ${round(r.weight)} lbs
                    × ${r.reps} reps
                    · ${esc(shortDate(r.date))}
                  </div>
                </div>

                <div class="pd-record-value">
                  ${round(r.max)}
                  <small>lbs</small>
                </div>
              </div>
            `).join("")
          : emptyState(
              "Your personal records will appear here."
            )}
      </div>
    `;
  }

  function programWeeks() {
    const start = programStart();

    const current = Math.min(
      12,
      Math.max(
        1,
        Math.floor(
          daysBetween(start, today()) / 7
        ) + 1
      )
    );

    return Array.from(
      {length: current},
      (_, i) => ({
        label: "W" + (i + 1),
        start: addDays(start, i * 7),
        end: addDays(start, i * 7 + 6)
      })
    );
  }

  function renderVolume() {
    const sets = getSets().filter(isWeightedSet);

    const weeks = programWeeks()
      .filter(w => w.end >= rangeStart());

    const points = weeks.map(w => ({
      label: w.label,
      value: sum(
        sets.filter(s =>
          s.date >= w.start &&
          s.date <= w.end
        ),
        s => liftWeight(s) * Number(s.reps)
      )
    }));

    return `
      <div class="card">
        <h2>Weekly Lifting Volume</h2>

        <div class="pd-grid">
          ${metric(
            "Total volume",
            Math.round(sum(
              sets,
              s => liftWeight(s) * Number(s.reps)
            )).toLocaleString() + " lbs"
          )}

          ${metric(
            "Total reps",
            sum(
              sets,
              s => Number(s.reps)
            ).toLocaleString()
          )}
        </div>

        ${barChart(points, " lbs")}

        <p class="pd-label">
          Volume = logged weight × repetitions.
          Dumbbell and unilateral exercises use
          the weight as entered, without doubling.
          Bodyweight sets are excluded.
        </p>
      </div>
    `;
  }

  function renderRunning() {
    const all = getRuns();

    const types = [...new Set(
      all.map(r => r.type || "Other")
    )].sort();

    if (
      selectedRunType !== "All" &&
      !types.includes(selectedRunType)
    ) {
      selectedRunType = "All";
    }

    const runs = all.filter(r =>
      selectedRunType === "All" ||
      (r.type || "Other") === selectedRunType
    );

    const miles = sum(runs, r => Number(r.miles));
    const minutes = sum(runs, r => Number(r.minutes));

    const pacePoints = groupByDate(
      runs,
      r => Number(r.minutes) / Number(r.miles),
      "average"
    );

    const distancePoints = groupByDate(
      runs,
      r => Number(r.miles),
      "sum"
    );

    const rpePoints = groupByDate(
      runs.filter(r => positive(r.rpe)),
      r => Number(r.rpe),
      "average"
    );

    const weeks = programWeeks()
      .filter(w => w.end >= rangeStart());

    const weeklyMiles = weeks.map(w => ({
      label: w.label,
      value: sum(
        runs.filter(r =>
          r.date >= w.start &&
          r.date <= w.end
        ),
        r => Number(r.miles)
      )
    }));

    return `
      <div class="card">
        <h2>Running Performance</h2>

        <label>Workout type</label>

        <select id="pdRunType">
          ${["All", ...types].map(type => `
            <option value="${esc(type)}"
              ${type === selectedRunType
                ? "selected" : ""}>
              ${esc(type)}
            </option>
          `).join("")}
        </select>

        <div class="pd-grid"
          style="margin-top:12px">
          ${metric(
            "Total distance",
            round(miles, 2) + " mi"
          )}

          ${metric(
            "Average pace",
            miles
              ? paceLabel(minutes, miles) + "/mi"
              : "—"
          )}

          ${metric(
            "Total running time",
            round(minutes, 0) + " min"
          )}

          ${metric(
            "Runs completed",
            runs.length
          )}
        </div>

        <h3>Average Pace</h3>

        ${lineChart([{
          label: "Pace per mile",
          color: colors.green,
          points: pacePoints
        }], {
          title: "Running pace",
          format: n => paceLabel(n, 1)
        })}

        <p class="pd-label">
          Lower pace values are faster.
          Compare similar workout types for
          meaningful results.
        </p>

        <h3>Distance per Day</h3>

        ${lineChart([{
          label: "Miles",
          color: colors.blue,
          points: distancePoints
        }], {
          title: "Daily running distance",
          zero: true
        })}

        <h3>Weekly Mileage</h3>

        ${barChart(weeklyMiles, " miles")}

        <h3>Perceived Effort</h3>

        ${lineChart([{
          label: "Effort (1–10)",
          color: colors.amber,
          points: rpePoints
        }], {
          title: "Running perceived effort"
        })}

        <p class="pd-label">
          Faster running at similar effort can
          indicate improved aerobic fitness.
          Compare equivalent workouts.
        </p>
      </div>
    `;
  }

  function foodCalories(f) {
    return Number(f.calories ?? f.kcal ?? 0) || 0;
  }

  function foodProtein(f) {
    return Number(f.protein ?? 0) || 0;
  }

  function foodCarbs(f) {
    return Number(f.carbs ?? 0) || 0;
  }

  function foodFat(f) {
    return Number(f.fat ?? 0) || 0;
  }

  function renderNutritionProgress() {
    const foods = (data.foods || []).filter(inRange);

    const dates = [...new Set(
      foods.map(f => f.date)
    )].sort();

    const daily = dates.map(date => {
      const entries = foods.filter(f =>
        f.date === date
      );

      return {
        date,
        calories: sum(entries, foodCalories),
        protein: sum(entries, foodProtein),
        carbs: sum(entries, foodCarbs),
        fat: sum(entries, foodFat)
      };
    });

    const caloriesTarget = Number(
      data.settings.calories || 2500
    );

    const proteinTarget = Number(
      data.settings.protein || 170
    );

    const carbsTarget = Number(
      data.settings.carbs || 286
    );

    const fatTarget = Number(
      data.settings.fat || 75
    );

    // Exclude today from adherence calculations
    // because today's food log may be incomplete.

    const completedDays = daily.filter(
      d => d.date < today()
    );

    const caloriesHit = completedDays.filter(d =>
      d.calories >= caloriesTarget * 0.9 &&
      d.calories <= caloriesTarget * 1.1
    ).length;

    const proteinHit = completedDays.filter(d =>
      d.protein >= proteinTarget
    ).length;

    const pct = count => completedDays.length
      ? count / completedDays.length * 100
      : 0;

    const averages = key =>
      completedDays.length
        ? average(completedDays.map(d => d[key]))
        : null;

    const avgLabel = (key, suffix) =>
      averages(key) !== null
        ? round(averages(key), 0) + suffix
        : "—";

    return `
      <div class="card">
        <h2>Nutrition Adherence</h2>

        <div class="pd-grid">
          ${metric(
            "Average calories",
            avgLabel("calories", " kcal"),
            "Target: " + caloriesTarget
          )}

          ${metric(
            "Average protein",
            avgLabel("protein", "g"),
            "Target: " + proteinTarget + "g"
          )}

          ${metric(
            "Average carbs",
            avgLabel("carbs", "g"),
            "Target: " + carbsTarget + "g"
          )}

          ${metric(
            "Average fat",
            avgLabel("fat", "g"),
            "Target: " + fatTarget + "g"
          )}
        </div>

        ${completedDays.length
          ? `
            ${progressBar(
              "Calorie target",
              pct(caloriesHit),
              caloriesHit + " of " +
              completedDays.length +
              " logged days within 10% of target"
            )}

            ${progressBar(
              "Protein target",
              pct(proteinHit),
              proteinHit + " of " +
              completedDays.length +
              " logged days reached target"
            )}
          `
          : emptyState(
              "Adherence appears after your first logged day."
            )}

        <h3>Daily Calories</h3>

        ${lineChart([
          {
            label: "Calories",
            color: colors.green,
            points: daily.map(d => ({
              date: d.date,
              value: d.calories
            }))
          },
          {
            label: "Target",
            color: colors.gray,
            points: daily.map(d => ({
              date: d.date,
              value: caloriesTarget
            }))
          }
        ], {
          title: "Daily calorie intake",
          format: n => round(n, 0)
        })}

        <h3>Daily Protein</h3>

        ${lineChart([
          {
            label: "Protein (g)",
            color: colors.blue,
            points: daily.map(d => ({
              date: d.date,
              value: d.protein
            }))
          },
          {
            label: "Target",
            color: colors.gray,
            points: daily.map(d => ({
              date: d.date,
              value: proteinTarget
            }))
          }
        ], {
          title: "Daily protein intake",
          format: n => round(n, 0)
        })}

        <p class="pd-label">
          ${completedDays.length} previous days
          with food entries. A logged day may still
          contain incomplete nutrition data.
          Unlogged days are not treated as zero.
          Current targets are used for comparisons.
        </p>
      </div>
    `;
  }

  function completedDate(entry) {
    return typeof entry === "string"
      ? entry.slice(0, 10)
      : entry?.date;
  }

  function renderConsistency() {
    const start = rangeStart() > programStart()
      ? rangeStart()
      : programStart();

    const end = today();

    const completed = new Set(
      (data.completed || [])
        .map(completedDate)
        .filter(Boolean)
    );

    const planned = [];

    const elapsed = Math.max(
      0,
      Math.min(
        84,
        daysBetween(start, end) + 1
      )
    );

    for (let i = 0; i < elapsed; i++) {
      const date = addDays(start, i);

      if (
        date > addDays(programStart(), 83)
      ) break;

      // Monday through Saturday are
      // scheduled training days.

      if (localDate(date).getDay() !== 0) {
        planned.push(date);
      }
    }

    const completedCount = planned.filter(date =>
      completed.has(date)
    ).length;

    const plannedRunDates = planned.filter(date =>
      [1, 3, 5, 6].includes(
        localDate(date).getDay()
      )
    );

    const runDates = new Set(
      getRuns().map(r => r.date)
    );

    const runCount = plannedRunDates.filter(date =>
      runDates.has(date)
    ).length;

    const foodDates = new Set(
      (data.foods || [])
        .filter(inRange)
        .map(f => f.date)
    );

    const calendarDays = Math.max(
      0,
      daysBetween(start, end) + 1
    );

    const foodCount = [...foodDates]
      .filter(date =>
        date >= start && date <= end
      ).length;

    const percent = (a, b) =>
      b ? a / b * 100 : 0;

    return `
      <div class="card">
        <h2>Training Consistency</h2>

        ${progressBar(
          "Scheduled workouts",
          percent(completedCount, planned.length),
          completedCount + " of " +
          planned.length +
          " workouts marked complete"
        )}

        ${progressBar(
          "Scheduled running days",
          percent(runCount, plannedRunDates.length),
          runCount + " of " +
          plannedRunDates.length +
          " running days logged"
        )}

        ${progressBar(
          "Nutrition logging",
          percent(foodCount, calendarDays),
          foodCount + " of " +
          calendarDays +
          " days with food entries"
        )}

        <p class="pd-label">
          Workout completion uses your existing
          Complete Workout button. Sunday is
          excluded from required workouts.
          Today's scheduled sessions are included.
        </p>
      </div>
    `;
  }

  function renderMeasurements() {
    const measurements =
      (data.measurements || []).filter(inRange);

    const candidates = [
      ["waist", "Waist"],
      ["chest", "Chest"],
      ["arms", "Arms"],
      ["arm", "Arm"],
      ["hips", "Hips"],
      ["thigh", "Thigh"],
      ["thighs", "Thighs"],
      ["bodyFat", "Body fat"],
      ["bodyFatPercent", "Body fat"]
    ];

    const metrics = candidates.map(([key, label]) => {
      const points = measurements
        .filter(m => positive(m[key]))
        .map(m => ({
          date: m.date,
          value: Number(m[key])
        }))
        .sort((a, b) =>
          a.date.localeCompare(b.date)
        );

      return {key, label, points};
    }).filter(m => m.points.length);

    if (!metrics.length) {
      return `
        <div class="card">
          <h2>Body Measurements</h2>

          ${emptyState(
            "Record your measurements using the original progress logger."
          )}

          <p class="pd-label">
            Waist measurements are particularly
            useful for tracking recomposition when
            body weight stays relatively stable.
          </p>
        </div>
      `;
    }

    return `
      <div class="card">
        <h2>Body Measurements</h2>

        <div class="pd-grid">
          ${metrics.map(m => {
            const first = m.points[0].value;
            const last =
              m.points[m.points.length - 1].value;

            const suffix = m.key.startsWith("bodyFat")
              ? "%"
              : " in";

            return metric(
              m.label,
              round(last) + suffix,
              signed(last - first, suffix) +
                " in selected period"
            );
          }).join("")}
        </div>

        ${metrics.map(m => `
          <h3>${esc(m.label)}</h3>

          ${lineChart([{
            label: m.label,
            color: colors.green,
            points: m.points
          }], {
            title: m.label
          })}
        `).join("")}
      </div>
    `;
  }

  function renderProgressDashboard() {
    const root = $("advancedProgress");

    if (!root) return;

    root.innerHTML = `
      <div class="pd-heading">
        <div>
          <div class="pd-label">
            PERFORMANCE ANALYTICS
          </div>

          <h2>Your Progress</h2>
        </div>

        <span class="pd-version">V5.0</span>
      </div>

      <div class="pd-range">
        ${[
          ["program", "Program"],
          ["7", "7 Days"],
          ["30", "30 Days"],
          ["all", "All Time"]
        ].map(([key, label]) => `
          <button
            type="button"
            data-pd-range="${key}"
            class="${
              selectedRange === key
                ? "pd-active"
                : ""
            }">
            ${label}
          </button>
        `).join("")}
      </div>

      ${renderOverview()}
      ${renderConsistency()}
      ${renderBodyWeight()}
      ${renderStrength()}
      ${renderExercise()}
      ${renderPersonalRecords()}
      ${renderVolume()}
      ${renderRunning()}
      ${renderNutritionProgress()}
      ${renderMeasurements()}

      <button
        class="secondary full"
        id="pdOriginalLogger">
        Go to Original Progress Logger
      </button>

      <p class="pd-label"
        style="text-align:center">
        Your data remains on this device.
        No external analytics or health integrations.
      </p>
    `;

    root.querySelectorAll(
      "[data-pd-range]"
    ).forEach(button => {
      button.onclick = () => {
        selectedRange = button.dataset.pdRange;
        renderProgressDashboard();
      };
    });

    if ($("pdExercise")) {
      $("pdExercise").onchange = e => {
        selectedExercise = e.target.value;
        renderProgressDashboard();
      };
    }

    if ($("pdLiftMetric")) {
      $("pdLiftMetric").onchange = e => {
        selectedLiftMetric = e.target.value;
        renderProgressDashboard();
      };
    }

    if ($("pdRunType")) {
      $("pdRunType").onchange = e => {
        selectedRunType = e.target.value;
        renderProgressDashboard();
      };
    }

    $("pdOriginalLogger").onclick = () => {
      const logger = $("pdOriginalAnchor");

      if (logger) {
        logger.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    };
  }

  const style = document.createElement("style");

  style.textContent = `
    #advancedProgress {
      margin-bottom: 24px;
    }

    #advancedProgress .card {
      margin-bottom: 14px;
    }

    #advancedProgress h2 {
      margin-top: 0;
      margin-bottom: 12px;
    }

    #advancedProgress h3 {
      font-size: 15px;
      margin-top: 22px;
      margin-bottom: 10px;
    }

    .pd-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 14px 0;
    }

    .pd-heading h2 {
      font-size: 25px;
      margin: 5px 0 0 !important;
    }

    .pd-version {
      color: #9ca3af;
      font-size: 11px;
      border: 1px solid #303844;
      border-radius: 8px;
      padding: 5px 8px;
    }

    .pd-label {
      color: #9ca3af;
      font-size: 11px;
      line-height: 1.6;
    }

    .pd-hero {
      background: linear-gradient(
        145deg, #172c25, #1c222b
      );
      border-color: #28523b;
    }

    .pd-between {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .pd-percent {
      font-size: 26px;
      font-weight: 750;
      color: #4ade80;
    }

    .pd-grid {
      display: grid;
      grid-template-columns:
        repeat(2, minmax(0, 1fr));
      gap: 9px;
    }

    .pd-metric {
      min-width: 0;
      background: #11161d;
      border: 1px solid #29323d;
      border-radius: 12px;
      padding: 13px;
    }

    .pd-value {
      font-size: clamp(18px, 5vw, 24px);
      font-weight: 750;
      margin: 6px 0;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .pd-detail {
      font-size: 11px;
      color: #4ade80;
      line-height: 1.5;
    }

    .pd-range {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
      background: #1c222b;
      border-radius: 12px;
      padding: 5px;
      margin-bottom: 15px;
    }

    .pd-range button {
      padding: 10px 3px;
      font-size: 12px;
      background: transparent;
      color: #9ca3af;
      border: none;
      border-radius: 8px;
      min-height: 40px;
    }

    .pd-range button.pd-active {
      background: #4ade80;
      color: #102419;
      font-weight: 750;
    }

    .pd-track {
      height: 7px;
      background: #303844;
      border-radius: 8px;
      overflow: hidden;
      margin: 9px 0;
    }

    .pd-fill {
      height: 100%;
      background: #4ade80;
      border-radius: 8px;
    }

    .pd-bar-row {
      margin: 17px 0;
      font-size: 13px;
    }

    .pd-bar-row strong {
      color: #4ade80;
    }

    .pd-chart {
      display: block;
      width: 100%;
      height: auto;
      margin: 8px 0;
      overflow: visible;
    }

    .pd-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin: 15px 0 5px;
      font-size: 10px;
      color: #cbd5e1;
    }

    .pd-legend span {
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .pd-legend i {
      width: 8px;
      height: 8px;
      display: inline-block;
      border-radius: 50%;
    }

    .pd-empty {
      border: 1px dashed #303844;
      background: #11161d;
      border-radius: 12px;
      padding: 24px 15px;
      color: #9ca3af;
      text-align: center;
      font-size: 13px;
      line-height: 1.6;
      margin: 12px 0;
    }

    .pd-table {
      margin: 15px 0;
    }

    .pd-table-row {
      display: grid;
      grid-template-columns:
        1.4fr 1fr 1fr;
      gap: 8px;
      padding: 12px 0;
      border-bottom: 1px solid #303844;
      font-size: 12px;
      align-items: center;
    }

    .pd-table-head {
      color: #9ca3af;
      font-size: 10px;
    }

    .pd-record {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 13px 0;
      border-bottom: 1px solid #303844;
      font-size: 13px;
    }

    .pd-record-icon {
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #3a3020;
      color: #fbbf24;
      font-weight: 750;
      font-size: 11px;
      border-radius: 10px;
      flex-shrink: 0;
    }

    .pd-record-value {
      color: #4ade80;
      font-size: 20px;
      font-weight: 750;
      white-space: nowrap;
    }

    .pd-record-value small {
      font-size: 10px;
      color: #9ca3af;
    }

    .pd-bars {
      display: flex;
      align-items: stretch;
      gap: 5px;
      margin: 20px 0;
    }

    .pd-bar-column {
      flex: 1;
      min-width: 0;
      text-align: center;
    }

    .pd-bar-number {
      font-size: 9px;
      color: #cbd5e1;
      margin-bottom: 5px;
    }

    .pd-bar-space {
      height: 105px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }

    .pd-vertical-bar {
      width: 75%;
      max-width: 35px;
      background: linear-gradient(
        #4ade80, #166534
      );
      border-radius: 5px 5px 0 0;
    }

    .pd-bar-caption {
      color: #9ca3af;
      font-size: 10px;
      margin-top: 7px;
    }
  `;

  document.head.appendChild(style);

  const progressPage = $("progress");

  if (!progressPage) {
    console.warn("Progress page not found.");
    return;
  }

  const dashboard = document.createElement("div");
  dashboard.id = "advancedProgress";

  const anchor = document.createElement("div");
  anchor.id = "pdOriginalAnchor";

  const heading = progressPage.querySelector("h1");

  if (heading) {
    heading.after(anchor);
    anchor.before(dashboard);
  } else {
    progressPage.prepend(anchor);
    progressPage.prepend(dashboard);
  }

  // Preserve all existing rendering functions.

  const previousRender = render;

  render = function (...args) {
    const result = previousRender.apply(this, args);

    try {
      renderProgressDashboard();
    } catch (error) {
      console.error(
        "Progress dashboard error:",
        error
      );
    }

    return result;
  };

  const previousNavigate = navigate;

  navigate = function (page, ...args) {
    const result = previousNavigate.call(
      this, page, ...args
    );

    if (page === "progress") {
      renderProgressDashboard();
    }

    return result;
  };

  renderProgressDashboard();

})();
