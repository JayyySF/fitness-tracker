
/* =====================================================
   FITNESS TRACKER V8.3
   Lifetime Progress & Daily Routine Analytics
   ===================================================== */

(function () {
  "use strict";

  const DAY_MS = 86400000;

  let selectedPeriod = "all";
  let selectedExercise = "Bench Press";
  let customStart = "";
  let customEnd = today();

  const HABITS = [
    {
      id: "morningMobility",
      name: "Morning Mobility",
      color: "#fbbf24"
    },
    {
      id: "nightlyStretching",
      name: "Nightly Stretching",
      color: "#a78bfa"
    },
    {
      id: "creatine",
      name: "Creatine",
      color: "#4ade80"
    },
    {
      id: "vitamins",
      name: "Vitamins",
      color: "#60a5fa"
    },
    {
      id: "weight",
      name: "Bodyweight Logging",
      color: "#2dd4bf"
    }
  ];

  /* GENERAL UTILITIES */

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function num(value) {
    const number = Number(value);

    return Number.isFinite(number)
      ? number
      : 0;
  }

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

  function average(values) {
    const valid = values.filter(
      value => Number.isFinite(value)
    );

    return valid.length
      ? valid.reduce((a, b) => a + b, 0) /
        valid.length
      : null;
  }

  function sum(records, key) {
    return records.reduce(
      (total, record) =>
        total + num(record[key]),
      0
    );
  }

  function percent(completed, total) {
    return total
      ? Math.round(completed / total * 100)
      : null;
  }

  function percentLabel(value) {
    return value === null
      ? "—"
      : `${value}%`;
  }

  function display(value, decimals = 0, unit = "") {
    return value === null ||
      !Number.isFinite(value)
        ? "—"
        : value.toFixed(decimals) + unit;
  }

  function duration(seconds) {
    const minutes = Math.round(seconds / 60);

    if (minutes < 60) {
      return `${minutes} min`;
    }

    return `${Math.floor(minutes / 60)}h ` +
      `${minutes % 60}m`;
  }

  function paceLabel(minutes, miles) {
    if (minutes <= 0 || miles <= 0) {
      return "—";
    }

    const seconds = Math.round(
      minutes / miles * 60
    );

    return `${Math.floor(seconds / 60)}:` +
      String(seconds % 60).padStart(2, "0") +
      " /mi";
  }

  /* DATE RANGE FILTERS */

  function earliestRecord() {
    const collections = [
      data.sets,
      data.runs,
      data.foods,
      data.weights,
      data.measurements,
      data.mobilityLogs,
      data.workoutSessions
    ];

    const dates = collections.flatMap(
      collection => Array.isArray(collection)
        ? collection.map(record => record.date)
        : []
    );

    dates.push(
      ...Object.keys(data.supplementLogs || {}),
      ...Object.keys(data.water || {})
    );

    if (data.routineTrackingStart) {
      dates.push(data.routineTrackingStart);
    }

    return dates.filter(date =>
      /^\d{4}-\d{2}-\d{2}$/.test(date || "") &&
      date <= today()
    ).sort()[0] || today();
  }

  function getRange() {
    switch (selectedPeriod) {
      case "program":
        return {
          type: "program",
          label: "12-Week Program",
          start: data.settings.startDate,
          end: addDays(
            data.settings.startDate,
            83
          )
        };

      case "30":
        return {
          type: "30",
          label: "Last 30 Days",
          start: addDays(today(), -29),
          end: today()
        };

      case "90":
        return {
          type: "90",
          label: "Last 90 Days",
          start: addDays(today(), -89),
          end: today()
        };

      case "custom":
        return {
          type: "custom",
          label: "Custom Date Range",
          start: customStart || earliestRecord(),
          end: customEnd || today()
        };

      default:
        return {
          type: "all",
          label: "All Time",
          start: earliestRecord(),
          end: today()
        };
    }
  }

  function effectiveEnd(range) {
    return range.end > today()
      ? today()
      : range.end;
  }

  function filterRecords(records, range = getRange()) {
    if (!Array.isArray(records)) return [];

    return records.filter(record =>
      record.date >= range.start &&
      record.date <= effectiveEnd(range)
    );
  }

  function dateList(start, end) {
    const dates = [];

    if (
      !Number.isFinite(dateNumber(start)) ||
      !Number.isFinite(dateNumber(end)) ||
      start > end
    ) return dates;

    for (
      let date = start;
      date <= end;
      date = addDays(date, 1)
    ) {
      dates.push(date);
    }

    return dates;
  }

  window.changeProgressPeriod = function (period) {
    if (![
      "program", "30", "90", "all", "custom"
    ].includes(period)) return;

    selectedPeriod = period;

    renderLifetimeProgress();
  };

  window.applyProgressDates = function () {
    const start = document.getElementById(
      "progressStartDate"
    )?.value;

    const end = document.getElementById(
      "progressEndDate"
    )?.value;

    if (
      !start ||
      !end ||
      start > end ||
      end > today()
    ) {
      notify("Choose a valid date range.");
      return;
    }

    customStart = start;
    customEnd = end;
    selectedPeriod = "custom";

    renderLifetimeProgress();
  };

  window.changeProgressExercise = function (exercise) {
    selectedExercise = exercise;

    renderLifetimeProgress();
  };

  /* DAILY ROUTINE TRACKING */

  function weightCompleted(date) {
    return (data.weights || []).some(record =>
      record.date === date &&
      num(
        record.weight ??
        record.value ??
        record.lbs
      ) > 0
    );
  }

  function habitCompleted(id, date) {
    if (id === "weight") {
      return weightCompleted(date);
    }

    if (
      id === "creatine" ||
      id === "vitamins"
    ) {
      return typeof window.isSupplementCompleted
        === "function"
          ? window.isSupplementCompleted(id, date)
          : (
              data.supplementLogs?.[date] || []
            ).includes(id);
    }

    const type = id === "morningMobility"
      ? "morning"
      : "evening";

    if (
      typeof window.mobilityRoutineCompleted
      === "function"
    ) {
      return window.mobilityRoutineCompleted(
        type,
        date
      );
    }

    return (data.mobilityLogs || []).some(
      log =>
        log.date === date &&
        log.type === type &&
        log.completed === true
    );
  }

  function trackingStartFor(id) {
    if (
      id === "creatine" ||
      id === "vitamins"
    ) {
      return data.supplementTrackingStart ||
        data.routineTrackingStart ||
        today();
    }

    return data.routineTrackingStart || today();
  }

  function calculateStreaks(dates, end) {
    const unique = [...new Set(dates)].sort();

    const completed = new Set(unique);

    let longest = 0;
    let current = 0;
    let running = 0;
    let previous = null;

    unique.forEach(date => {
      running =
        previous &&
        addDays(previous, 1) === date
          ? running + 1
          : 1;

      longest = Math.max(longest, running);

      previous = date;
    });

    /*
      Today does not break an existing streak
      until the day is over.
    */

    let cursor = completed.has(end)
      ? end
      : end === today()
        ? addDays(end, -1)
        : end;

    while (completed.has(cursor)) {
      current++;
      cursor = addDays(cursor, -1);
    }

    return {
      current,
      longest
    };
  }

  function habitStats(id, range = getRange()) {
    const trackingStart = trackingStartFor(id);

    const start = range.start > trackingStart
      ? range.start
      : trackingStart;

    const end = effectiveEnd(range);

    const dates = dateList(start, end);

    const completedDates = dates.filter(
      date => habitCompleted(id, date)
    );

    const streaks = calculateStreaks(
      completedDates,
      end
    );

    /*
      Include today in adherence only if the
      habit has already been completed today.
    */

    const eligibleDates = dates.filter(date =>
      date < today() ||
      habitCompleted(id, date)
    );

    const eligibleCompleted =
      eligibleDates.filter(
        date => habitCompleted(id, date)
      ).length;

    return {
      id,
      completedDays: completedDates.length,
      eligibleDays: eligibleDates.length,
      adherence: percent(
        eligibleCompleted,
        eligibleDates.length
      ),
      currentStreak: streaks.current,
      longestStreak: streaks.longest,
      completedDates
    };
  }

  function routineStats(range = getRange()) {
    const trackingStart =
      data.routineTrackingStart || today();

    const start = range.start > trackingStart
      ? range.start
      : trackingStart;

    const end = effectiveEnd(range);

    const dates = dateList(start, end);

    let completedTasks = 0;
    let eligibleTasks = 0;

    const perfectDays = [];

    dates.forEach(date => {
      let stats;

      if (
        typeof window.getDailyRoutineStats
        === "function"
      ) {
        stats = window.getDailyRoutineStats(date);
      } else {
        const completed = HABITS.filter(
          habit => habitCompleted(habit.id, date)
        ).length;

        stats = {
          total: HABITS.length,
          completed,
          allComplete:
            completed === HABITS.length
        };
      }

      if (stats.allComplete) {
        perfectDays.push(date);
      }

      /*
        Do not count today's unfinished tasks
        against historical routine adherence.
      */

      if (
        date < today() ||
        stats.allComplete
      ) {
        completedTasks += stats.completed;
        eligibleTasks += stats.total;
      }
    });

    const streaks = calculateStreaks(
      perfectDays,
      end
    );

    return {
      completedTasks,
      eligibleTasks,
      adherence: percent(
        completedTasks,
        eligibleTasks
      ),
      perfectDays: perfectDays.length,
      currentStreak: streaks.current,
      longestStreak: streaks.longest,
      habits: HABITS.map(habit => ({
        ...habit,
        ...habitStats(habit.id, range)
      }))
    };
  }

  /* MOBILITY AND STRETCHING */

  function mobilityStats(range = getRange()) {
    const logs = filterRecords(
      data.mobilityLogs,
      range
    );

    function summarize(type) {
      const sessions = logs.filter(
        log => log.type === type
      );

      const completed = sessions.filter(
        log => log.completed === true
      );

      return {
        sessions: sessions.length,
        completed: completed.length,
        partial: sessions.length - completed.length,
        seconds: sum(sessions, "actualSeconds"),
        completedDays: new Set(
          completed.map(log => log.date)
        ).size
      };
    }

    return {
      morning: summarize("morning"),
      evening: summarize("evening"),
      totalSeconds: sum(logs, "actualSeconds"),
      totalSessions: logs.length
    };
  }

  /* STRENGTH TRAINING */

  function estimatedMax(set) {
    const weight = num(set.weight);
    const reps = num(set.reps);

    if (
      weight <= 0 ||
      reps < 1 ||
      reps > 12 ||
      set.unit === "sec"
    ) return null;

    return reps === 1
      ? weight
      : weight * (1 + reps / 30);
  }

  function trainingVolume(sets) {
    return sets.reduce((total, set) => {
      if (set.unit === "sec") return total;

      return total +
        num(set.weight) * num(set.reps);
    }, 0);
  }

  function exerciseNames() {
    const names = new Set([
      "Bench Press",
      "Squat",
      "Deadlift"
    ]);

    (data.sets || []).forEach(set => {
      if (set.exercise) {
        names.add(set.exercise);
      }
    });

    return [...names].sort();
  }

  function personalRecords() {
    return exerciseNames().map(exercise => {
      const sets = (data.sets || []).filter(
        set =>
          set.exercise === exercise &&
          set.date <= today()
      );

      const weighted = sets.filter(
        set =>
          num(set.weight) > 0 &&
          num(set.reps) > 0 &&
          set.unit !== "sec"
      );

      const heaviest = weighted.reduce(
        (best, set) =>
          !best ||
          num(set.weight) > num(best.weight)
            ? set
            : best,
        null
      );

      const estimates = weighted
        .map(set => ({
          set,
          max: estimatedMax(set)
        }))
        .filter(item => item.max !== null)
        .sort((a, b) => b.max - a.max);

      const bodyweight = sets.filter(
        set => num(set.weight) === 0
      );

      const bestReps = Math.max(
        0,
        ...bodyweight
          .filter(set => set.unit !== "sec")
          .map(set => num(set.reps))
      );

      const bestHold = Math.max(
        0,
        ...bodyweight
          .filter(set => set.unit === "sec")
          .map(set => num(set.reps))
      );

      return {
        exercise,
        heaviest,
        estimatedMax: estimates[0]?.max ?? null,
        bestReps,
        bestHold,
        sets: sets.length
      };
    }).filter(record => record.sets > 0);
  }

  function strengthStats(range = getRange()) {
    const sets = filterRecords(
      data.sets,
      range
    );

    const sessions = filterRecords(
      data.workoutSessions,
      range
    );

    const trainingDays = new Set(
      sets.map(set => set.date)
    );

    sessions.forEach(session => {
      trainingDays.add(session.date);
    });

    return {
      sets: sets.length,
      trainingDays: trainingDays.size,
      volume: trainingVolume(sets),
      independentSessions: sessions.length,
      independentSeconds: sum(
        sessions,
        "durationSeconds"
      ),
      exercises: new Set(
        sets.map(set => set.exercise)
      ).size
    };
  }

  function exerciseHistory(exercise, range) {
    const sets = filterRecords(
      data.sets,
      range
    ).filter(set =>
      set.exercise === exercise
    );

    const days = {};

    sets.forEach(set => {
      if (!days[set.date]) {
        days[set.date] = [];
      }

      days[set.date].push(set);
    });

    return Object.entries(days)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, records]) => {
        const estimates = records
          .map(estimatedMax)
          .filter(value => value !== null);

        return {
          date,
          sets: records.length,
          weight: Math.max(
            0,
            ...records.map(set => num(set.weight))
          ),
          estimatedMax: estimates.length
            ? Math.max(...estimates)
            : null,
          reps: Math.max(
            0,
            ...records
              .filter(set => set.unit !== "sec")
              .map(set => num(set.reps))
          ),
          hold: Math.max(
            0,
            ...records
              .filter(set => set.unit === "sec")
              .map(set => num(set.reps))
          ),
          volume: trainingVolume(records)
        };
      });
  }

  /* RUNNING ANALYTICS */

  function runningStats(range = getRange()) {
    const runs = filterRecords(
      data.runs,
      range
    );

    const valid = runs.filter(run =>
      num(run.miles) > 0 &&
      num(run.minutes) > 0
    );

    const miles = sum(valid, "miles");
    const minutes = sum(valid, "minutes");

    const fastest = valid.reduce(
      (best, run) =>
        !best ||
        num(run.minutes) / num(run.miles) <
        num(best.minutes) / num(best.miles)
          ? run
          : best,
      null
    );

    const longest = valid.reduce(
      (best, run) =>
        !best ||
        num(run.miles) > num(best.miles)
          ? run
          : best,
      null
    );

    const heartRates = runs
      .filter(run => num(run.heartRate) > 0)
      .map(run => num(run.heartRate));

    return {
      sessions: runs.length,
      miles,
      minutes,
      averagePace: paceLabel(minutes, miles),
      fastestPace: fastest
        ? paceLabel(
            num(fastest.minutes),
            num(fastest.miles)
          )
        : "—",
      longestRun: longest
        ? num(longest.miles)
        : 0,
      averageHeartRate: average(heartRates),
      runs
    };
  }

  function dailyRunning(range) {
    const days = {};

    filterRecords(data.runs, range)
      .forEach(run => {
        if (!days[run.date]) {
          days[run.date] = {
            date: run.date,
            miles: 0,
            minutes: 0
          };
        }

        days[run.date].miles += num(run.miles);
        days[run.date].minutes += num(run.minutes);
      });

    return Object.values(days)
      .sort((a, b) =>
        a.date.localeCompare(b.date)
      );
  }

  /* BODYWEIGHT AND MEASUREMENTS */

  function weightHistory(range = getRange()) {
    const days = {};

    filterRecords(data.weights, range)
      .forEach(record => {
        const weight = num(
          record.weight ??
          record.value ??
          record.lbs
        );

        if (weight <= 0) return;

        if (!days[record.date]) {
          days[record.date] = [];
        }

        days[record.date].push(weight);
      });

    const points = Object.entries(days)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, values]) => ({
        date,
        value: average(values)
      }));

    return points.map(point => {
      const start = addDays(point.date, -6);

      const recent = points.filter(
        record =>
          record.date >= start &&
          record.date <= point.date
      );

      return {
        ...point,
        rollingAverage: average(
          recent.map(record => record.value)
        )
      };
    });
  }

  function weightStats(range = getRange()) {
    const history = weightHistory(range);

    const first = history[0]?.value ?? null;

    const latest =
      history[history.length - 1]?.value ?? null;

    return {
      history,
      first,
      latest,
      average: average(
        history.map(record => record.value)
      ),
      change:
        history.length > 1
          ? latest - first
          : null,
      rollingAverage:
        history[history.length - 1]
          ?.rollingAverage ?? null
    };
  }

  function measurementStats(range = getRange()) {
    const records = filterRecords(
      data.measurements,
      range
    ).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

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
      ["bodyFat", "Body Fat"]
    ];

    return fields.map(([key, label]) => {
      const values = records
        .filter(record => num(record[key]) > 0)
        .map(record => num(record[key]));

      if (!values.length) return null;

      const first = values[0];
      const latest = values[values.length - 1];

      return {
        key,
        label,
        first,
        latest,
        change: values.length > 1
          ? latest - first
          : null,
        unit: key === "bodyFat" ? "%" : " in"
      };
    }).filter(Boolean);
  }

  /* NUTRITION ANALYTICS */

  function nutritionStats(range = getRange()) {
    const foods = filterRecords(
      data.foods,
      range
    ).filter(food => food.date < today());

    const days = {};

    foods.forEach(food => {
      if (!days[food.date]) {
        days[food.date] = {
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0
        };
      }

      Object.keys(days[food.date])
        .forEach(key => {
          days[food.date][key] += num(food[key]);
        });
    });

    const records = Object.values(days);

    const calorieTarget = num(
      data.settings.calories
    );

    const proteinTarget = num(
      data.settings.protein
    );

    const calorieDays = records.filter(day =>
      calorieTarget > 0 &&
      Math.abs(day.calories - calorieTarget)
        <= calorieTarget * 0.1
    ).length;

    const proteinDays = records.filter(day =>
      proteinTarget > 0 &&
      day.protein >= proteinTarget
    ).length;

    return {
      loggedDays: records.length,

      calories: average(
        records.map(day => day.calories)
      ),

      protein: average(
        records.map(day => day.protein)
      ),

      carbs: average(
        records.map(day => day.carbs)
      ),

      fat: average(
        records.map(day => day.fat)
      ),

      calorieAdherence: percent(
        calorieDays,
        records.length
      ),

      proteinAdherence: percent(
        proteinDays,
        records.length
      )
    };
  }

  function hydrationStats(range = getRange()) {
    const records = Object.entries(
      data.water || {}
    ).filter(([date, amount]) =>
      date >= range.start &&
      date <= effectiveEnd(range) &&
      date < today() &&
      num(amount) > 0
    );

    return {
      days: records.length,
      average: average(
        records.map(([, amount]) => num(amount))
      )
    };
  }

  /* PROGRAM CONSISTENCY */

  function programConsistency(range = getRange()) {
    const programStart = data.settings.startDate;

    const programEnd = addDays(
      programStart,
      83
    );

    const start = range.start > programStart
      ? range.start
      : programStart;

    const end = [
      range.end,
      programEnd,
      today()
    ].sort()[0];

    let plannedStrength = 0;
    let completedStrength = 0;

    let plannedRuns = 0;
    let completedRuns = 0;

    dateList(start, end).forEach(date => {
      const day = new Date(
        date + "T12:00:00"
      ).getDay();

      const week = Math.floor(
        (
          dateNumber(date) -
          dateNumber(programStart)
        ) / DAY_MS / 7
      ) + 1;

      if (
        typeof PROGRAM !== "undefined" &&
        PROGRAM[day]?.exercises?.length
      ) {
        plannedStrength++;

        if (window.strengthComplete?.(date)) {
          completedStrength++;
        }
      }

      if (window.runPrescription?.(day, week)) {
        plannedRuns++;

        if (window.runningComplete?.(date)) {
          completedRuns++;
        }
      }
    });

    return {
      plannedStrength,
      completedStrength,
      plannedRuns,
      completedRuns
    };
  }

  /* REUSABLE CHART */

  function lineChart(
    points,
    color = "#4ade80",
    unit = ""
  ) {
    const valid = points.filter(point =>
      Number.isFinite(point.value)
    );

    if (!valid.length) {
      return `
        <div class="progress-empty">
          No records for this date range.
        </div>
      `;
    }

    const width = 340;
    const height = 170;

    const left = 48;
    const right = 12;
    const top = 15;
    const bottom = 30;

    const values = valid.map(
      point => point.value
    );

    let minimum = Math.min(...values);
    let maximum = Math.max(...values);

    const padding = Math.max(
      (maximum - minimum) * 0.12,
      0.5
    );

    minimum -= padding;
    maximum += padding;

    const firstDate = dateNumber(valid[0].date);

    const lastDate = dateNumber(
      valid[valid.length - 1].date
    );

    const x = date =>
      firstDate === lastDate
        ? (left + width - right) / 2
        : left +
          (
            dateNumber(date) - firstDate
          ) / (lastDate - firstDate) *
          (width - left - right);

    const y = value =>
      top +
      (maximum - value) /
      (maximum - minimum) *
      (height - top - bottom);

    const path = valid.map(
      (point, index) =>
        `${index ? "L" : "M"} ` +
        `${x(point.date)} ${y(point.value)}`
    ).join(" ");

    return `
      <svg
        class="progress-chart"
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="Progress over time">

        ${[0, 1, 2, 3].map(index => {
          const value =
            maximum -
            (maximum - minimum) / 3 * index;

          const position = y(value);

          return `
            <line
              x1="${left}"
              y1="${position}"
              x2="${width - right}"
              y2="${position}"
              stroke="#303844"
              stroke-dasharray="4 4"/>

            <text
              x="${left - 7}"
              y="${position + 4}"
              fill="#94a3b8"
              font-size="10"
              text-anchor="end">

              ${value.toFixed(1)}

            </text>
          `;
        }).join("")}

        <path
          d="${path}"
          fill="none"
          stroke="${color}"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"/>

        ${valid.length <= 40
          ? valid.map(point => `
            <circle
              cx="${x(point.date)}"
              cy="${y(point.value)}"
              r="3"
              fill="${color}">

              <title>
                ${esc(point.date)}:
                ${point.value.toFixed(1)}
                ${esc(unit)}
              </title>

            </circle>
          `).join("")
          : ""}

        <text
          x="${left}"
          y="${height - 5}"
          fill="#94a3b8"
          font-size="10">

          ${formatDate(valid[0].date)}

        </text>

        ${valid.length > 1 ? `
          <text
            x="${width - right}"
            y="${height - 5}"
            fill="#94a3b8"
            font-size="10"
            text-anchor="end">

            ${formatDate(
              valid[valid.length - 1].date
            )}

          </text>
        ` : ""}

      </svg>
    `;
  }

  /* UI HELPERS */

  function metric(label, value, color = "#4ade80") {
    return `
      <div class="progress-metric">

        <span class="muted small">
          ${esc(label)}
        </span>

        <strong style="color:${color}">
          ${esc(value)}
        </strong>

      </div>
    `;
  }

  function metricGrid(items) {
    return `
      <div class="progress-metric-grid">
        ${items.map(item =>
          metric(...item)
        ).join("")}
      </div>
    `;
  }

  function progressBar(value, color) {
    return `
      <div class="lifetime-progress-track">

        <div style="
          width:${Math.max(
            0,
            Math.min(100, value || 0)
          )}%;
          background:${color}">
        </div>

      </div>
    `;
  }

  /* DATE FILTER INTERFACE */

  function filterHTML(range) {
    const options = [
      ["program", "Program"],
      ["30", "30 Days"],
      ["90", "90 Days"],
      ["all", "All Time"],
      ["custom", "Custom"]
    ];

    return `
      <div class="card">

        <div class="progress-eyebrow">
          LIFETIME FITNESS TRACKING
        </div>

        <h2>Progress Overview</h2>

        <div class="progress-period-options">

          ${options.map(([id, label]) => `
            <button
              class="progress-period-button
                ${selectedPeriod === id
                  ? "period-active" : ""}"

              onclick="changeProgressPeriod('${id}')">

              ${label}

            </button>
          `).join("")}

        </div>

        ${selectedPeriod === "custom" ? `
          <div class="progress-metric-grid">

            <div>

              <label>Start date</label>

              <input
                id="progressStartDate"
                type="date"
                max="${today()}"
                value="${esc(range.start)}">

            </div>

            <div>

              <label>End date</label>

              <input
                id="progressEndDate"
                type="date"
                max="${today()}"
                value="${esc(range.end)}">

            </div>

          </div>

          <button
            class="secondary full"
            onclick="applyProgressDates()">
            Apply Date Range
          </button>
        ` : ""}

        <p class="muted small">

          ${esc(range.label)} ·
          ${esc(range.start)} –
          ${esc(range.end)}

        </p>

      </div>
    `;
  }

  /* OVERVIEW */

  function overviewHTML(range) {
    const routine = routineStats(range);
    const strength = strengthStats(range);
    const running = runningStats(range);
    const mobility = mobilityStats(range);

    return `
      <div class="card progress-overview-card">

        <h2>Your Activity</h2>

        ${metricGrid([
          [
            "Routine adherence",
            percentLabel(routine.adherence)
          ],
          [
            "Strength training days",
            strength.trainingDays
          ],
          [
            "Running distance",
            `${running.miles.toFixed(2)} mi`,
            "#60a5fa"
          ],
          [
            "Mobility & stretching",
            duration(mobility.totalSeconds),
            "#a78bfa"
          ],
          [
            "Independent workouts",
            strength.independentSessions
          ],
          [
            "Perfect routine days",
            routine.perfectDays
          ]
        ])}

      </div>
    `;
  }

  /* DAILY ROUTINE ANALYTICS UI */

  function routineHTML(range) {
    const stats = routineStats(range);

    return `
      <div class="card">

        <div class="progress-eyebrow">
          DAILY HABITS
        </div>

        <h2>Routine Consistency</h2>

        <div class="progress-flex-row">

          <span class="muted">
            Overall routine adherence
          </span>

          <strong class="green">
            ${percentLabel(stats.adherence)}
          </strong>

        </div>

        ${progressBar(
          stats.adherence,
          "#4ade80"
        )}

        ${stats.habits.map(habit => `
          <div class="progress-habit">

            <div class="progress-flex-row">

              <strong>
                ${esc(habit.name)}
              </strong>

              <strong style="color:${habit.color}">

                ${percentLabel(habit.adherence)}

              </strong>

            </div>

            ${progressBar(
              habit.adherence,
              habit.color
            )}

            <div class="progress-flex-row muted small">

              <span>
                ${habit.completedDays} completed days
              </span>

              <span>
                ${habit.currentStreak} day streak
              </span>

            </div>

            <div class="muted small">
              Best streak:
              ${habit.longestStreak} days
            </div>

          </div>
        `).join("")}

        <p class="muted small">
          Tracking begins when the V8.3 routine
          is activated. Unfinished tasks today
          do not reduce historical adherence.
          Nutrition and hydration are not
          daily checklist requirements.
        </p>

      </div>

      <div class="card">

        <h2>Complete Routine Streaks</h2>

        ${metricGrid([
          [
            "Current streak",
            `${stats.currentStreak} days`,
            "#fbbf24"
          ],
          [
            "Longest streak",
            `${stats.longestStreak} days`
          ],
          [
            "Perfect days",
            stats.perfectDays
          ],
          [
            "Completed tasks",
            stats.completedTasks
          ]
        ])}

        <p class="muted small">
          A perfect day means completing all
          applicable morning and evening tasks,
          including scheduled training when
          a program is active. Streaks are
          calculated within the selected period.
        </p>

      </div>
    `;
  }

  /* MOBILITY ANALYTICS UI */

  function mobilityHTML(range) {
    const stats = mobilityStats(range);

    return `
      <div class="card">

        <div class="progress-eyebrow">
          MOBILITY & FLEXIBILITY
        </div>

        <h2>Morning Mobility</h2>

        ${metricGrid([
          [
            "Completed sessions",
            stats.morning.completed,
            "#fbbf24"
          ],
          [
            "Total time",
            duration(stats.morning.seconds),
            "#fbbf24"
          ],
          [
            "Partial sessions",
            stats.morning.partial
          ],
          [
            "Completed days",
            stats.morning.completedDays
          ]
        ])}

      </div>

      <div class="card">

        <h2>Nightly Stretching</h2>

        ${metricGrid([
          [
            "Completed sessions",
            stats.evening.completed,
            "#a78bfa"
          ],
          [
            "Total time",
            duration(stats.evening.seconds),
            "#a78bfa"
          ],
          [
            "Partial sessions",
            stats.evening.partial
          ],
          [
            "Completed days",
            stats.evening.completedDays
          ]
        ])}

        <div class="progress-total-time">

          <span class="muted">
            Combined mobility & stretching time
          </span>

          <strong>
            ${duration(stats.totalSeconds)}
          </strong>

        </div>

      </div>
    `;
  }

  /* RECENT ROUTINE CALENDAR */

  function routineCalendarHTML(range) {
    const end = effectiveEnd(range);

    const start = [
      addDays(end, -6),
      range.start
    ].sort().pop();

    const dates = dateList(start, end);

    if (!dates.length) return "";

    return `
      <div class="card">

        <h2>Routine Calendar</h2>

        <p class="muted small">
          Last seven days in the selected period.
        </p>

        <div class="progress-calendar"
             style="grid-template-columns:
               minmax(70px,1.6fr)
               repeat(${dates.length},minmax(0,1fr))">

          <span></span>

          ${dates.map(date => `
            <span class="muted small">
              ${new Date(date + "T12:00:00")
                .toLocaleDateString("en-US", {
                  weekday: "short"
                }).slice(0, 1)}
            </span>
          `).join("")}

          ${HABITS.map(habit => `

            <span class="progress-calendar-label">

              ${esc({
                morningMobility: "Mobility",
                nightlyStretching: "Stretching",
                creatine: "Creatine",
                vitamins: "Vitamins",
                weight: "Weight"
              }[habit.id])}

            </span>

            ${dates.map(date => {
              const completed = habitCompleted(
                habit.id,
                date
              );

              const tracked =
                date >= trackingStartFor(habit.id);

              return `
                <span
                  class="progress-calendar-dot"

                  style="color:${
                    completed
                      ? habit.color
                      : "#64748b"
                  }"

                  title="${date}">

                  ${completed
                    ? "✓"
                    : tracked ? "○" : "—"}

                </span>
              `;
            }).join("")}

          `).join("")}

        </div>

      </div>
    `;
  }

  /* PROGRAM ADHERENCE UI */

  function programHTML(range) {
    const stats = programConsistency(range);

    if (
      !stats.plannedStrength &&
      !stats.plannedRuns
    ) return "";

    return `
      <div class="card">

        <h2>Program Consistency</h2>

        <div class="progress-flex-row">

          <strong>Scheduled strength</strong>

          <span class="green">
            ${stats.completedStrength}/
            ${stats.plannedStrength}
          </span>

        </div>

        ${progressBar(
          percent(
            stats.completedStrength,
            stats.plannedStrength
          ),
          "#4ade80"
        )}

        <div class="progress-flex-row">

          <strong>Scheduled runs</strong>

          <span style="color:#60a5fa">
            ${stats.completedRuns}/
            ${stats.plannedRuns}
          </span>

        </div>

        ${progressBar(
          percent(
            stats.completedRuns,
            stats.plannedRuns
          ),
          "#60a5fa"
        )}

        <p class="muted small">
          Scheduled sessions through today.
          Independent workouts remain part
          of your lifetime activity totals.
        </p>

      </div>
    `;
  }

  /* BODYWEIGHT UI */

  function bodyweightHTML(range) {
    const stats = weightStats(range);

    return `
      <div class="card">

        <h2>Bodyweight Trend</h2>

        ${metricGrid([
          [
            "First recorded",
            display(stats.first, 1, " lbs")
          ],
          [
            "Latest recorded",
            display(stats.latest, 1, " lbs")
          ],
          [
            "Weight change",
            stats.change === null
              ? "—"
              : `${stats.change > 0 ? "+" : ""}` +
                `${stats.change.toFixed(1)} lbs`,
            "#e2e8f0"
          ],
          [
            "Latest 7-day average",
            display(
              stats.rollingAverage,
              1,
              " lbs"
            )
          ]
        ])}

        ${lineChart(
          stats.history.map(record => ({
            date: record.date,
            value: record.rollingAverage
          })),
          "#4ade80",
          "lbs"
        )}

        <p class="muted small">
          Chart displays a rolling seven-day
          average of recorded daily weights.
          Missing weigh-ins are not treated as zero.
        </p>

      </div>
    `;
  }

  /* PERSONAL RECORDS UI */

  function personalRecordsHTML() {
    const records = personalRecords();

    const running = runningStats({
      start: earliestRecord(),
      end: today()
    });

    return `
      <div class="card">

        <div class="progress-eyebrow">
          ALL-TIME ACHIEVEMENTS
        </div>

        <h2>Lifetime Personal Records</h2>

        ${records.length
          ? records.map(record => `
            <div class="progress-pr-row">

              <div>

                <strong>
                  ${esc(record.exercise)}
                </strong>

                ${record.estimatedMax !== null ? `
                  <div class="muted small">
                    Estimated 1RM:
                    ${Math.round(
                      record.estimatedMax
                    )} lbs
                  </div>
                ` : ""}

                ${record.heaviest ? `
                  <div class="muted small">
                    ${esc(record.heaviest.date)}
                  </div>
                ` : ""}

              </div>

              <div style="text-align:right">

                ${record.heaviest ? `
                  <strong class="green">
                    ${num(record.heaviest.weight)}
                    lbs
                  </strong>

                  <div class="muted small">
                    × ${num(record.heaviest.reps)}
                    reps
                  </div>
                ` : ""}

                ${record.bestReps ? `
                  <div class="green small">
                    ${record.bestReps} BW reps
                  </div>
                ` : ""}

                ${record.bestHold ? `
                  <div class="green small">
                    ${record.bestHold} sec hold
                  </div>
                ` : ""}

              </div>

            </div>
          `).join("")
          : `
            <p class="muted">
              Log your first workout to begin
              building personal records.
            </p>
          `}

        ${metricGrid([
          [
            "Longest run",
            running.longestRun > 0
              ? `${running.longestRun.toFixed(2)} mi`
              : "—",
            "#60a5fa"
          ],
          [
            "Fastest session pace",
            running.fastestPace,
            "#60a5fa"
          ]
        ])}

        <p class="muted small">
          Lifetime records are not affected
          by the selected date filter.
          Estimated 1RM uses the Epley formula
          for sets of 1–12 repetitions.
          Running pace records are full-session
          averages, not individual mile splits.
        </p>

      </div>
    `;
  }

  /* STRENGTH ANALYTICS UI */

  function strengthHTML(range) {
    const stats = strengthStats(range);

    const history = exerciseHistory(
      selectedExercise,
      range
    );

    const weighted = history.some(
      record => record.estimatedMax !== null
    );

    const timed = !weighted && history.some(
      record => record.hold > 0
    );

    const points = history.map(record => ({
      date: record.date,
      value: weighted
        ? record.estimatedMax
        : timed
          ? record.hold
          : record.reps
    }));

    const validPoints = points.filter(
      point => Number.isFinite(point.value)
    );

    const best = validPoints.length
      ? Math.max(
          ...validPoints.map(point => point.value)
        )
      : null;

    const first = validPoints[0]?.value ?? null;

    const latest =
      validPoints[validPoints.length - 1]
        ?.value ?? null;

    const unit = weighted
      ? " lbs"
      : timed ? " sec" : " reps";

    return `
      <div class="card">

        <h2>Strength Training</h2>

        ${metricGrid([
          ["Training days", stats.trainingDays],
          ["Total sets", stats.sets],
          [
            "Recorded volume",
            `${Math.round(stats.volume)
              .toLocaleString()} lbs`
          ],
          ["Exercises trained", stats.exercises]
        ])}

        <label>Exercise progress</label>

        <select
          onchange="changeProgressExercise(this.value)">

          ${exerciseNames().map(exercise => `
            <option
              value="${esc(exercise)}"
              ${exercise === selectedExercise
                ? "selected" : ""}>

              ${esc(exercise)}

            </option>
          `).join("")}

        </select>

        <h3>${esc(selectedExercise)}</h3>

        <p class="muted small">

          ${weighted
            ? "Estimated one-rep max"
            : timed
              ? "Longest recorded hold"
              : "Best repetitions per training day"}

        </p>

        ${metricGrid([
          [
            "First",
            display(first, 1, unit)
          ],
          [
            "Latest",
            display(latest, 1, unit)
          ],
          [
            "Best in period",
            display(best, 1, unit)
          ],
          [
            "Training days",
            history.length
          ]
        ])}

        ${lineChart(
          points,
          "#4ade80",
          unit
        )}

        <p class="muted small">
          Volume is calculated from recorded
          weight × repetitions. Bodyweight
          and timed exercises are excluded
          from weighted volume.
        </p>

      </div>
    `;
  }

  /* INDEPENDENT WORKOUTS UI */

  function independentHTML(range) {
    const sessions = filterRecords(
      data.workoutSessions,
      range
    ).sort((a, b) =>
      String(b.finishedAt || b.date)
        .localeCompare(
          String(a.finishedAt || a.date)
        )
    );

    const totalSeconds = sum(
      sessions,
      "durationSeconds"
    );

    return `
      <div class="card">

        <h2>Independent Workouts</h2>

        ${metricGrid([
          ["Workouts", sessions.length],
          [
            "Total training time",
            duration(totalSeconds)
          ],
          [
            "Total sets",
            sum(sessions, "totalSets")
          ],
          [
            "Average duration",
            sessions.length
              ? duration(
                  totalSeconds / sessions.length
                )
              : "—"
          ]
        ])}

        ${sessions.length ? `

          <h3>Recent Workouts</h3>

          ${sessions.slice(0, 10).map(session => `
            <div class="progress-pr-row">

              <div>

                <strong>
                  ${esc(session.name || "Workout")}
                </strong>

                <div class="muted small">
                  ${esc(session.date)}
                  · ${num(session.exerciseCount)}
                  exercises
                  · ${num(session.totalSets)} sets
                </div>

              </div>

              <strong class="green">
                ${duration(
                  num(session.durationSeconds)
                )}
              </strong>

            </div>
          `).join("")}

          ${sessions.length > 10 ? `
            <p class="muted small">
              Showing the 10 most recent workouts.
              All ${sessions.length} sessions are
              included in the statistics.
            </p>
          ` : ""}

        ` : `

          <p class="muted">
            Independent workouts will appear
            here whenever you train outside
            your scheduled program.
          </p>

        `}

      </div>
    `;
  }

  /* RUNNING UI */

  function runningHTML(range) {
    const stats = runningStats(range);

    const daily = dailyRunning(range);

    return `
      <div class="card">

        <h2>Running Performance</h2>

        ${metricGrid([
          [
            "Runs completed",
            stats.sessions,
            "#60a5fa"
          ],
          [
            "Total distance",
            `${stats.miles.toFixed(2)} mi`,
            "#60a5fa"
          ],
          [
            "Total running time",
            duration(stats.minutes * 60),
            "#60a5fa"
          ],
          [
            "Average pace",
            stats.averagePace,
            "#60a5fa"
          ],
          [
            "Longest run",
            `${stats.longestRun.toFixed(2)} mi`
          ],
          [
            "Fastest session pace",
            stats.fastestPace
          ],
          [
            "Average logged heart rate",
            display(
              stats.averageHeartRate,
              0,
              " bpm"
            )
          ]
        ])}

        <h3>Daily Running Distance</h3>

        ${lineChart(
          daily.map(record => ({
            date: record.date,
            value: record.miles
          })),
          "#60a5fa",
          "mi"
        )}

        <p class="muted small">
          Average pace is calculated using
          total duration divided by total
          distance across valid runs.
          Heart rate is optional and comes
          only from your manually logged runs.
        </p>

      </div>
    `;
  }

  /* NUTRITION UI */

  function nutritionHTML(range) {
    const stats = nutritionStats(range);
    const water = hydrationStats(range);

    return `
      <div class="card">

        <h2>Nutrition Consistency</h2>

        ${metricGrid([
          [
            "Average calories",
            display(stats.calories)
          ],
          [
            "Average protein",
            display(stats.protein, 0, " g")
          ],
          [
            "Average carbs",
            display(stats.carbs, 0, " g")
          ],
          [
            "Average fat",
            display(stats.fat, 0, " g")
          ],
          [
            "Calorie target adherence",
            percentLabel(
              stats.calorieAdherence
            )
          ],
          [
            "Protein target adherence",
            percentLabel(
              stats.proteinAdherence
            )
          ],
          [
            "Days with food logged",
            stats.loggedDays
          ],
          [
            "Average logged hydration",
            display(water.average, 0, " oz")
          ]
        ])}

        <p class="muted small">
          Averages exclude today and unlogged
          days. Calorie adherence means within
          10% of your current calorie target.
          Protein adherence means meeting or
          exceeding your current protein target.
          These statistics do not affect your
          daily routine completion score.
        </p>

      </div>
    `;
  }

  /* MEASUREMENT UI */

  function measurementsHTML(range) {
    const stats = measurementStats(range);

    return `
      <div class="card">

        <h2>Body Measurements</h2>

        ${stats.length
          ? stats.map(record => `
            <div class="progress-pr-row">

              <div>

                <strong>
                  ${esc(record.label)}
                </strong>

                <div class="muted small">
                  ${record.first.toFixed(1)}
                  ${esc(record.unit)}
                  →
                  ${record.latest.toFixed(1)}
                  ${esc(record.unit)}
                </div>

              </div>

              <strong>

                ${record.change === null
                  ? "—"
                  : `${record.change > 0 ? "+" : ""}` +
                    `${record.change.toFixed(1)}` +
                    esc(record.unit)}

              </strong>

            </div>
          `).join("")
          : `
            <p class="muted">
              Record your body measurements
              to track changes over time.
            </p>
          `}

      </div>
    `;
  }

  /* MAIN DASHBOARD */

  function renderLifetimeProgress() {
    const container = document.getElementById(
      "advancedProgress"
    );

    if (!container) return;

    const range = getRange();

    container.innerHTML = `

      ${filterHTML(range)}

      ${overviewHTML(range)}

      ${routineHTML(range)}

      ${routineCalendarHTML(range)}

      ${mobilityHTML(range)}

      ${programHTML(range)}

      ${bodyweightHTML(range)}

      ${strengthHTML(range)}

      ${personalRecordsHTML()}

      ${independentHTML(range)}

      ${runningHTML(range)}

      ${nutritionHTML(range)}

      ${measurementsHTML(range)}

    `;
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #advancedProgress {
      scroll-margin-top: 20px;
    }

    .progress-eyebrow {
      font-size: 11px;
      letter-spacing: 1.2px;
      color: #4ade80;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .progress-overview-card {
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color: #28523b;
    }

    .progress-metric-grid {
      display: grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap: 10px;
      margin: 15px 0;
    }

    .progress-metric {
      padding: 13px;
      background: #11161d;
      border-radius: 11px;
      min-width: 0;
    }

    .progress-metric strong {
      display: block;
      font-size: 21px;
      line-height: 1.3;
      margin-top: 8px;
      overflow-wrap: anywhere;
    }

    .progress-period-options {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 15px 0;
    }

    .progress-period-button {
      flex: 1;
      padding: 10px 8px;
      margin: 0;
      background: #303844;
      color: #cbd5e1;
      border: 1px solid transparent;
      border-radius: 9px;
      font-size: 12px;
      white-space: nowrap;
    }

    .progress-period-button.period-active {
      background: #254735;
      border-color: #4ade80;
      color: #86efac;
    }

    .progress-flex-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .lifetime-progress-track {
      height: 8px;
      background: #303844;
      border-radius: 20px;
      overflow: hidden;
      margin: 10px 0;
    }

    .lifetime-progress-track > div {
      height: 100%;
      border-radius: 20px;
      transition: width .25s ease;
    }

    .progress-habit {
      border-top: 1px solid #303844;
      padding: 16px 0;
      margin-top: 8px;
    }

    .progress-habit strong {
      font-size: 14px;
    }

    .progress-habit > .muted:last-child {
      margin-top: 7px;
    }

    .progress-calendar {
      display: grid;
      align-items: center;
      gap: 6px;
      text-align: center;
      margin: 16px 0;
    }

    .progress-calendar-label {
      text-align: left;
      font-size: 12px;
    }

    .progress-calendar-dot {
      font-size: 17px;
      font-weight: 700;
      padding: 5px 0;
    }

    .progress-total-time {
      background: #19192c;
      border: 1px solid #4c3d72;
      border-radius: 12px;
      padding: 16px;
      margin-top: 15px;
    }

    .progress-total-time strong {
      display: block;
      color: #a78bfa;
      font-size: 26px;
      margin-top: 7px;
    }

    .progress-chart {
      display: block;
      width: 100%;
      height: auto;
      margin: 15px 0;
      overflow: visible;
    }

    .progress-empty {
      padding: 28px 10px;
      color: #94a3b8;
      font-size: 13px;
      text-align: center;
      background: #11161d;
      border-radius: 10px;
      margin: 12px 0;
    }

    .progress-pr-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid #303844;
      padding: 13px 0;
      overflow-wrap: anywhere;
    }

    .progress-pr-row:last-child {
      border-bottom: 0;
    }

    .progress-pr-row .small {
      margin-top: 4px;
    }

    #advancedProgress input[type="date"] {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      font-size: 14px;
    }

  `;

  document.head.appendChild(style);

  /* MODULE INSTALLATION */

  function installProgress() {
    const progressPage = document.getElementById(
      "progress"
    );

    if (!progressPage) return;

    if (!document.getElementById(
      "advancedProgress"
    )) {
      const container =
        document.createElement("div");

      container.id = "advancedProgress";

      const heading =
        progressPage.querySelector("h1");

      if (heading) {
        heading.after(container);
      } else {
        progressPage.prepend(container);
      }
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this, args);

      renderLifetimeProgress();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "progress") {
        renderLifetimeProgress();
      }
    };

    renderLifetimeProgress();
  }

  /* SHARED REPORTING FUNCTIONS */

  window.getProgressRange = getRange;

  window.getFilteredProgressRecords =
    filterRecords;

  window.getLifetimePersonalRecords =
    personalRecords;

  window.getRoutineAnalytics =
    routineStats;

  window.getHabitAnalytics =
    habitStats;

  window.getMobilityAnalytics =
    mobilityStats;

  window.getStrengthAnalytics =
    strengthStats;

  window.getRunningAnalytics =
    runningStats;

  window.getBodyweightAnalytics =
    weightStats;

  window.getNutritionAnalytics =
    nutritionStats;

  window.getProgramConsistency =
    programConsistency;

  window.renderLifetimeProgress =
    renderLifetimeProgress;

  installProgress();

})();
