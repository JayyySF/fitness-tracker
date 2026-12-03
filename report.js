
/* Fitness Tracker — Performance Reports V8.2 */

(function () {
  "use strict";

  const VERSION = "8.2.0";
  const DAY_MS = 86400000;

  let reportPeriod = "program";
  let customStart = "";
  let customEnd = "";
  let includeRawData = true;

  const BASELINE = {
    age: 30,
    sex: "Male",
    heightInches: 70,
    startingWeight: 162,
    goal: "Body recomposition",
    estimatedBenchMax: 150,
    estimatedSquatMax: 135,
    estimatedDeadliftMax: 150,
    estimatedMileMinutes: 7.5,
    estimatedHalfMarathonMinutes: 150,
    workoutsPerWeek: 6,
    runsPerWeek: 4
  };

  /* GENERAL HELPERS */

  function records(key) {
    return Array.isArray(data[key]) ? data[key] : [];
  }

  function safe(value) {
    return escapeHTML(String(value ?? ""));
  }

  function numeric(value) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) return null;

    const n = Number(value);

    return Number.isFinite(n) ? n : null;
  }

  function round(value, decimals = 2) {
    if (value === null || !Number.isFinite(value)) {
      return null;
    }

    return Number(value.toFixed(decimals));
  }

  function average(values) {
    const valid = values
      .map(numeric)
      .filter(value => value !== null);

    return valid.length
      ? valid.reduce((a, b) => a + b, 0) / valid.length
      : null;
  }

  function sum(items, key) {
    return items.reduce(
      (total, item) => total + (numeric(item[key]) ?? 0),
      0
    );
  }

  function percentage(numerator, denominator) {
    return denominator > 0
      ? round(numerator / denominator * 100, 1)
      : null;
  }

  function format(value, decimals = 0) {
    if (value === null || !Number.isFinite(value)) {
      return "—";
    }

    return value.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function signed(value, decimals = 1) {
    if (value === null || !Number.isFinite(value)) {
      return "—";
    }

    return (value > 0 ? "+" : "") +
      format(value, decimals);
  }

  function addDays(date, days) {
    return new Date(
      Date.parse(date + "T00:00:00Z") +
      days * DAY_MS
    ).toISOString().slice(0, 10);
  }

  function dayCount(start, end) {
    if (end < start) return 0;

    return Math.floor(
      (Date.parse(end) - Date.parse(start)) / DAY_MS
    ) + 1;
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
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

  function sortByDate(items) {
    return [...items].sort(
      (a, b) => String(a.date).localeCompare(String(b.date))
    );
  }

  function earliestRecord() {
    const dates = [];

    [
      "sets",
      "runs",
      "foods",
      "weights",
      "measurements",
      "recoveryLogs",
      "supplementLogs",
      "weeklyReviews"
    ].forEach(key => {
      records(key).forEach(item => {
        if (item.date && item.date <= today()) {
          dates.push(item.date);
        }
      });
    });

    Object.keys(data.water || {}).forEach(date => {
      if (
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        date <= today()
      ) {
        dates.push(date);
      }
    });

    return dates.length
      ? dates.sort()[0]
      : today();
  }

  /* REPORT DATE RANGES */

  function getReportRange() {
    const current = today();

    if (reportPeriod === "program") {
      const start = data.settings.startDate;
      const end = addDays(start, 83);

      return {
        type: "program",
        name: "12-Week Recomposition Program",
        start,
        end,
        effectiveEnd: end < current ? end : current,
        totalDays: 84
      };
    }

    if (reportPeriod === "custom") {
      const start = customStart || earliestRecord();
      const end = customEnd || current;

      return {
        type: "custom",
        name: "Custom Fitness Report",
        start,
        end,
        effectiveEnd: end < current ? end : current,
        totalDays: dayCount(start, end)
      };
    }

    const start = earliestRecord();

    return {
      type: "lifetime",
      name: "Lifetime Fitness Report",
      start,
      end: current,
      effectiveEnd: current,
      totalDays: dayCount(start, current)
    };
  }

  function inRange(date, range) {
    return Boolean(
      date &&
      date >= range.start &&
      date <= range.effectiveEnd
    );
  }

  function filtered(key, range) {
    return records(key).filter(
      item => inRange(item.date, range)
    );
  }

  function programReviews(range) {
    return records("weeklyReviews").filter(entry => {
      if (range.type !== "program") {
        return inRange(entry.date, range);
      }

      if (entry.programStartDate) {
        return entry.programStartDate === range.start &&
          Number(entry.week) >= 1 &&
          Number(entry.week) <= 12 &&
          entry.date <= today() &&
          (!entry.weekStartDate ||
            entry.weekStartDate <= range.effectiveEnd);
      }

      return inRange(entry.date, range);
    });
  }

  /* STRENGTH PERFORMANCE */

  function weightedSet(set) {
    return Number(set.weight) > 0 &&
      Number(set.reps) > 0 &&
      (!set.unit || set.unit === "reps");
  }

  function estimatedMax(set) {
    if (!weightedSet(set)) return null;

    const weight = Number(set.weight);
    const reps = Number(set.reps);

    if (reps > 12) return null;
    if (reps === 1) return weight;

    return weight * (1 + reps / 30);
  }

  function volume(sets) {
    return sets.filter(weightedSet).reduce(
      (total, set) =>
        total + Number(set.weight) * Number(set.reps),
      0
    );
  }

  function bestEstimate(sets) {
    const values = sets
      .map(estimatedMax)
      .filter(value => value !== null);

    return values.length ? Math.max(...values) : null;
  }

  function exerciseSummary(sets, name) {
    const history = sortByDate(
      sets.filter(set => set.exercise === name)
    );

    const groups = groupByDate(history);
    const dates = Object.keys(groups).sort();

    const weighted = history.some(weightedSet);

    const sessions = dates.map(date => {
      const session = groups[date];

      const best = weighted
        ? bestEstimate(session)
        : Math.max(
            ...session.map(set => Number(set.reps) || 0)
          );

      return {
        date,
        sets: session.length,
        volume: round(volume(session)),
        performance: round(best)
      };
    }).filter(session => session.performance !== null);

    const first = sessions[0]?.performance ?? null;

    const latest =
      sessions[sessions.length - 1]?.performance ?? null;

    const best = sessions.length
      ? Math.max(...sessions.map(item => item.performance))
      : null;

    const heaviest = history
      .filter(weightedSet)
      .sort((a, b) =>
        Number(b.weight) - Number(a.weight) ||
        Number(b.reps) - Number(a.reps)
      )[0];

    return {
      exercise: name,
      totalSets: history.length,
      trainingDays: dates.length,
      totalVolume: round(volume(history)),
      performanceType: weighted
        ? "Estimated 1RM"
        : "Best reps or hold duration",
      unit: weighted
        ? "lb"
        : history[0]?.unit || "reps",
      firstPerformance: first,
      latestPerformance: latest,
      bestPerformance: best,
      improvementPercent:
        first !== null &&
        latest !== null &&
        first > 0 &&
        sessions.length >= 2
          ? percentage(latest - first, first)
          : null,
      heaviestSet: heaviest
        ? {
            date: heaviest.date,
            weight: Number(heaviest.weight),
            reps: Number(heaviest.reps)
          }
        : null,
      averageRIR: round(
        average(history.map(set => set.rir))
      ),
      sessions
    };
  }

  function strengthSummary(sets) {
    const exercises = [...new Set(
      sets.map(set => set.exercise).filter(Boolean)
    )].sort();

    return {
      trainingDays: uniqueDays(sets).length,
      totalSets: sets.length,
      totalVolume: round(volume(sets)),
      guidedSets: sets.filter(
        set => set.guided === true
      ).length,
      manualSets: sets.filter(
        set => set.guided !== true
      ).length,
      exercises: exercises.map(
        name => exerciseSummary(sets, name)
      ),
      primaryLifts: [
        "Bench Press",
        "Squat",
        "Deadlift"
      ].map(name => exerciseSummary(sets, name))
    };
  }

  /* RUNNING PERFORMANCE */

  function paceValue(run) {
    const miles = numeric(run.miles);
    const minutes = numeric(run.minutes);

    return miles !== null &&
      minutes !== null &&
      miles > 0 &&
      minutes > 0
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
    const valid = runs.filter(
      run => paceValue(run) !== null
    );

    const miles = sum(valid, "miles");
    const minutes = sum(valid, "minutes");

    const longest = [...valid].sort(
      (a, b) => Number(b.miles) - Number(a.miles)
    )[0];

    const fastest = [...valid].sort(
      (a, b) => paceValue(a) - paceValue(b)
    )[0];

    const types = [...new Set(
      runs.map(run => run.type || "Unspecified")
    )];

    return {
      sessions: runs.length,
      runningDays: uniqueDays(runs).length,
      totalMiles: round(miles),
      totalMinutes: round(minutes),
      averagePaceMinutesPerMile: miles > 0
        ? round(minutes / miles, 4)
        : null,
      averageHeartRate: round(
        average(runs.map(run => run.heartRate)), 1
      ),
      averageRPE: round(
        average(runs.map(run => run.rpe)), 1
      ),
      longestRun: longest
        ? {
            date: longest.date,
            miles: Number(longest.miles),
            minutes: Number(longest.minutes)
          }
        : null,
      fastestSession: fastest
        ? {
            date: fastest.date,
            miles: Number(fastest.miles),
            minutes: Number(fastest.minutes),
            pace: round(paceValue(fastest), 4)
          }
        : null,
      guidedSessions: runs.filter(
        run => run.guided === true
      ).length,
      byType: types.map(type => {
        const group = runs.filter(
          run => (run.type || "Unspecified") === type
        );

        const usable = group.filter(
          run => paceValue(run) !== null
        );

        const distance = sum(usable, "miles");
        const duration = sum(usable, "minutes");

        return {
          type,
          sessions: group.length,
          miles: round(distance),
          minutes: round(duration),
          averagePace: distance > 0
            ? round(duration / distance, 4)
            : null,
          averageHeartRate: round(
            average(group.map(run => run.heartRate)), 1
          )
        };
      })
    };
  }

  /* BODY COMPOSITION */

  function weightValue(item) {
    return numeric(
      item.weight ?? item.value ?? item.lbs
    );
  }

  function weightSummary(weights) {
    const groups = groupByDate(weights);

    const points = Object.keys(groups).sort().map(date => ({
      date,
      weight: round(
        average(groups[date].map(weightValue))
      )
    })).filter(item => item.weight !== null);

    const first = points[0] || null;
    const last = points[points.length - 1] || null;

    const firstWindow = first
      ? points.filter(
          point => point.date <= addDays(first.date, 6)
        )
      : [];

    const lastWindow = last
      ? points.filter(
          point => point.date >= addDays(last.date, -6)
        )
      : [];

    const firstAverage = average(
      firstWindow.map(point => point.weight)
    );

    const lastAverage = average(
      lastWindow.map(point => point.weight)
    );

    const independentWindows = first &&
      last &&
      addDays(first.date, 6) < addDays(last.date, -6);

    return {
      weighIns: weights.length,
      daysRecorded: points.length,
      firstWeight: first?.weight ?? null,
      latestWeight: last?.weight ?? null,
      firstDate: first?.date ?? null,
      latestDate: last?.date ?? null,
      weightChange: points.length >= 2
        ? round(last.weight - first.weight)
        : null,
      firstSevenDayAverage: round(firstAverage),
      lastSevenDayAverage: round(lastAverage),
      firstWindowDays: firstWindow.length,
      lastWindowDays: lastWindow.length,
      rollingAverageChange:
        independentWindows &&
        firstAverage !== null &&
        lastAverage !== null
          ? round(lastAverage - firstAverage)
          : null,
      dailyWeights: points
    };
  }

  function measurementSummary(measurements) {
    const sorted = sortByDate(measurements);

    const fields = [
      "waist",
      "chest",
      "arms",
      "arm",
      "thighs",
      "thigh",
      "hips",
      "neck",
      "shoulders",
      "bodyFat"
    ];

    return fields.map(field => {
      const values = sorted.map(item => ({
        date: item.date,
        value: numeric(item[field])
      })).filter(
        item => item.value !== null && item.value > 0
      );

      if (!values.length) return null;

      const first = values[0];
      const last = values[values.length - 1];

      return {
        measurement: field,
        unit: field === "bodyFat"
          ? "percent"
          : "inches",
        first: first.value,
        latest: last.value,
        change: values.length >= 2
          ? round(last.value - first.value)
          : null,
        firstDate: first.date,
        latestDate: last.date,
        entries: values.length
      };
    }).filter(Boolean);
  }

  /* NUTRITION */

  function nutritionSummary(foods, range) {
    const groups = groupByDate(foods);

    const daily = Object.keys(groups)
      .sort()
      .filter(date => date < today())
      .map(date => ({
        date,
        calories: round(sum(groups[date], "calories")),
        protein: round(sum(groups[date], "protein")),
        carbs: round(sum(groups[date], "carbs")),
        fat: round(sum(groups[date], "fat"))
      }));

    const targets = {
      calories: numeric(data.settings.calories),
      protein: numeric(data.settings.protein),
      carbs: numeric(data.settings.carbs),
      fat: numeric(data.settings.fat)
    };

    const elapsedEnd = range.effectiveEnd < today()
      ? range.effectiveEnd
      : addDays(today(), -1);

    const elapsedDays = dayCount(
      range.start,
      elapsedEnd
    );

    const calorieDays = daily.filter(day =>
      targets.calories > 0 &&
      Math.abs(day.calories - targets.calories) <=
      targets.calories * 0.10
    ).length;

    const proteinDays = daily.filter(day =>
      targets.protein > 0 &&
      day.protein >= targets.protein
    ).length;

    return {
      targets,
      foodEntries: foods.length,
      loggedDays: daily.length,
      elapsedDays,
      loggingConsistency: percentage(
        daily.length, elapsedDays
      ),
      averageCalories: round(
        average(daily.map(day => day.calories)), 1
      ),
      averageProtein: round(
        average(daily.map(day => day.protein)), 1
      ),
      averageCarbs: round(
        average(daily.map(day => day.carbs)), 1
      ),
      averageFat: round(
        average(daily.map(day => day.fat)), 1
      ),
      calorieAdherence: targets.calories > 0
        ? percentage(calorieDays, daily.length)
        : null,
      proteinAdherence: targets.protein > 0
        ? percentage(proteinDays, daily.length)
        : null,
      daily
    };
  }

  /* RECOVERY */

  function recoverySummary(logs) {
    return {
      assessments: logs.length,
      averageSleepHours: round(
        average(logs.map(item => item.sleepHours))
      ),
      averageRecoveryScore: round(
        average(logs.map(item => item.recoveryScore)), 1
      ),
      averageEnergy: round(
        average(logs.map(item => item.energy))
      ),
      averageSleepQuality: round(
        average(logs.map(item => item.sleepQuality))
      ),
      averageSoreness: round(
        average(logs.map(item => item.soreness))
      ),
      averageStress: round(
        average(logs.map(item => item.stress))
      ),
      averageMotivation: round(
        average(logs.map(item => item.motivation))
      ),
      averageRestingHR: round(
        average(logs.map(item => item.restingHR)), 1
      ),
      averageHRV: round(
        average(logs.map(item => item.hrv)), 1
      ),
      notes: logs.filter(item => item.notes).map(item => ({
        date: item.date,
        notes: item.notes
      }))
    };
  }

  /* HYDRATION & SUPPLEMENTS */

  function hydrationSummary(range) {
    const entries = Object.entries(data.water || {})
      .filter(([date]) => inRange(date, range))
      .filter(([date]) => date < today())
      .map(([date, value]) => ({
        date,
        ounces: numeric(
          typeof value === "object" && value !== null
            ? value.ounces ?? value.amount
            : value
        )
      }))
      .filter(item => item.ounces !== null);

    const goal = numeric(
      data.waterGoal ?? data.settings.waterGoal
    ) ?? 100;

    return {
      dailyGoalOunces: goal,
      daysLogged: entries.length,
      averageOunces: round(
        average(entries.map(item => item.ounces)), 1
      ),
      goalAdherence: percentage(
        entries.filter(item => item.ounces >= goal).length,
        entries.length
      ),
      daily: entries
    };
  }

  function supplementSummary(range) {
    const logs = filtered("supplementLogs", range);

    return {
      recordedEntries: logs.length,
      daysLogged: uniqueDays(logs).length,
      configuredSupplements: data.supplements || []
    };
  }

  /* TRAINING CONSISTENCY */

  function consistencySummary(sets, runs, range) {
    const strengthDays = uniqueDays(sets);
    const runningDays = uniqueDays(runs);

    const activeDays = new Set([
      ...strengthDays,
      ...runningDays
    ]);

    const elapsedDays = dayCount(
      range.start,
      range.effectiveEnd
    );

    const result = {
      elapsedDays,
      strengthDays: strengthDays.length,
      runningDays: runningDays.length,
      activeDays: activeDays.size,
      activeDayPercentage: percentage(
        activeDays.size, elapsedDays
      ),
      programAdherence: null
    };

    if (range.type !== "program") return result;

    let scheduledStrength = 0;
    let completedStrength = 0;
    let scheduledRunning = 0;
    let completedRunning = 0;
    let scheduledDays = 0;
    let fullyCompletedDays = 0;

    for (
      let date = range.start;
      date <= range.effectiveEnd;
      date = addDays(date, 1)
    ) {
      const weekday = new Date(
        date + "T12:00:00"
      ).getDay();

      const strengthRequired = weekday !== 0;
      const runningRequired =
        [1, 3, 5, 6].includes(weekday);

      const strengthDone =
        typeof window.strengthComplete === "function"
          ? window.strengthComplete(date)
          : strengthDays.includes(date);

      const runningDone =
        typeof window.runningComplete === "function"
          ? window.runningComplete(date)
          : runningDays.includes(date);

      if (strengthRequired) {
        scheduledStrength++;

        if (strengthDone) completedStrength++;
      }

      if (runningRequired) {
        scheduledRunning++;

        if (runningDone) completedRunning++;
      }

      if (strengthRequired || runningRequired) {
        scheduledDays++;

        if (
          (!strengthRequired || strengthDone) &&
          (!runningRequired || runningDone)
        ) {
          fullyCompletedDays++;
        }
      }
    }

    result.programAdherence = {
      scheduledStrength,
      completedStrength,
      strengthPercentage: percentage(
        completedStrength, scheduledStrength
      ),
      scheduledRunning,
      completedRunning,
      runningPercentage: percentage(
        completedRunning, scheduledRunning
      ),
      scheduledDays,
      fullyCompletedDays,
      overallPercentage: percentage(
        fullyCompletedDays, scheduledDays
      )
    };

    return result;
  }

  /* WEEKLY PROGRAM BREAKDOWN */

  function weeklyBreakdown(range) {
    if (range.type !== "program") return [];

    return Array.from({length: 12}, (_, index) => {
      const week = index + 1;

      const start = addDays(
        range.start,
        index * 7
      );

      const end = addDays(start, 6);

      const weeklyRange = {
        type: "program",
        start,
        end,
        effectiveEnd:
          end < range.effectiveEnd
            ? end
            : range.effectiveEnd
      };

      const sets = filtered("sets", weeklyRange);
      const runs = filtered("runs", weeklyRange);
      const foods = filtered("foods", weeklyRange);
      const weights = filtered("weights", weeklyRange);
      const recovery = filtered(
        "recoveryLogs", weeklyRange
      );

      const nutrition = nutritionSummary(
        foods, weeklyRange
      );

      const running = runningSummary(runs);
      const bodyweight = weightSummary(weights);
      const wellness = recoverySummary(recovery);

      const review = programReviews(range).find(
        item => Number(item.week) === week
      );

      return {
        week,
        start,
        end,
        status: start > today()
          ? "Upcoming"
          : end < today()
            ? "Elapsed"
            : "In progress",
        strengthDays: uniqueDays(sets).length,
        strengthSets: sets.length,
        liftingVolume: round(volume(sets)),
        runningSessions: runs.length,
        runningMiles: running.totalMiles,
        averageRunningPace:
          running.averagePaceMinutesPerMile,
        averageWeight: round(
          average(
            bodyweight.dailyWeights.map(item => item.weight)
          )
        ),
        averageCalories: nutrition.averageCalories,
        averageProtein: nutrition.averageProtein,
        nutritionDays: nutrition.loggedDays,
        averageSleep: wellness.averageSleepHours,
        averageRecovery: wellness.averageRecoveryScore,
        weeklyReview: review || null
      };
    });
  }

  /* REPORT GENERATOR */

  function buildReport(raw = includeRawData) {
    const range = getReportRange();

    const sets = filtered("sets", range);
    const runs = filtered("runs", range);
    const foods = filtered("foods", range);
    const weights = filtered("weights", range);
    const measurements = filtered(
      "measurements", range
    );
    const recovery = filtered(
      "recoveryLogs", range
    );
    const reviews = programReviews(range);

    const report = {
      reportVersion: VERSION,
      generatedAt: new Date().toISOString(),
      reportType: range.type,
      reportName: range.name,
      dateRange: range,

      program: {
        name: "12-Week Recomposition",
        startDate: data.settings.startDate,
        endDate: addDays(data.settings.startDate, 83),
        durationWeeks: 12
      },

      originalProfile: {
        ...BASELINE,
        configuredStartingWeight:
          numeric(data.settings.startWeight),
        baselineNote:
          "Original profile and estimated lifts are " +
          "user-reported, not verified test results."
      },

      strength: strengthSummary(sets),
      running: runningSummary(runs),

      bodyComposition: {
        bodyweight: weightSummary(weights),
        measurements: measurementSummary(measurements)
      },

      nutrition: nutritionSummary(foods, range),
      recovery: recoverySummary(recovery),
      hydration: hydrationSummary(range),
      supplements: supplementSummary(range),

      consistency: consistencySummary(
        sets, runs, range
      ),

      weeklyBreakdown: weeklyBreakdown(range),
      weeklyAssessments: reviews,

      interpretationNotes: [
        "All activity is retained regardless of program status.",
        "Program reports include dated activity within the program period.",
        "Independent workouts during the program are included.",
        "Estimated one-rep maximums use the Epley formula for 1–12 reps.",
        "Lifting volume uses recorded weight multiplied by repetitions.",
        "Bodyweight exercises are excluded from weighted volume.",
        "Dumbbell weights are counted as logged, not doubled.",
        "Running pace may include warm-ups and cooldowns.",
        "Fastest session pace is not a verified race or mile record.",
        "Nutrition averages exclude today and unlogged days.",
        "Historical nutrition adherence uses current configured targets.",
        "Recovery scores are subjective wellness estimates.",
        "Missing data is not assumed to represent zero activity.",
        "Scheduled adherence includes today's scheduled sessions.",
        "Weekly reviews may be saved after their corresponding week."
      ]
    };

    if (raw) {
      report.rawData = {
        sets,
        runs,
        foods,
        weights,
        measurements,
        recoveryLogs: recovery,
        weeklyReviews: reviews,
        supplementLogs: filtered(
          "supplementLogs", range
        ),
        checkIns: filtered("checkIns", range),
        water: Object.fromEntries(
          Object.entries(data.water || {}).filter(
            ([date]) => inRange(date, range)
          )
        ),
        sessionCompletion: Object.fromEntries(
          Object.entries(data.sessionCompletion || {}).filter(
            ([date]) => inRange(date, range)
          )
        )
      };
    }

    return report;
  }

  /* HUMAN-READABLE REPORT */

  function buildTextReport(report) {
    const r = report;
    const w = r.bodyComposition.bodyweight;
    const n = r.nutrition;
    const c = r.consistency;
    const recovery = r.recovery;
    const running = r.running;

    const lines = [
      "FITNESS PERFORMANCE REPORT",
      "==========================",
      "",
      r.reportName,
      formatDate(r.dateRange.start) + " – " +
        formatDate(r.dateRange.end),
      "Generated: " + r.generatedAt,
      "",
      "TRAINING OVERVIEW",
      "-----------------",
      "Active days: " + c.activeDays,
      "Strength training days: " + c.strengthDays,
      "Strength sets: " + r.strength.totalSets,
      "Lifting volume: " +
        format(r.strength.totalVolume) + " lb",
      "Running sessions: " + running.sessions,
      "Running distance: " +
        format(running.totalMiles, 2) + " miles",
      "",
      "BODY COMPOSITION",
      "----------------",
      "First recorded weight: " +
        format(w.firstWeight, 1) + " lb",
      "Latest recorded weight: " +
        format(w.latestWeight, 1) + " lb",
      "Weight change: " +
        signed(w.weightChange) + " lb",
      "First 7-day average: " +
        format(w.firstSevenDayAverage, 1) + " lb",
      "Latest 7-day average: " +
        format(w.lastSevenDayAverage, 1) + " lb",
      "Average weight change: " +
        signed(w.rollingAverageChange) + " lb",
      "",
      "STRENGTH PERFORMANCE",
      "--------------------"
    ];

    r.strength.exercises.forEach(exercise => {
      lines.push(
        "",
        exercise.exercise,
        "  Sets: " + exercise.totalSets,
        "  First performance: " +
          format(exercise.firstPerformance, 1) +
          " " + exercise.unit,
        "  Latest performance: " +
          format(exercise.latestPerformance, 1) +
          " " + exercise.unit,
        "  Best performance: " +
          format(exercise.bestPerformance, 1) +
          " " + exercise.unit,
        "  Improvement: " +
          signed(exercise.improvementPercent) + "%",
        "  Metric: " + exercise.performanceType
      );
    });

    lines.push(
      "",
      "RUNNING PERFORMANCE",
      "-------------------",
      "Total miles: " + format(running.totalMiles, 2),
      "Average pace: " +
        formatPace(running.averagePaceMinutesPerMile),
      "Longest run: " +
        format(running.longestRun?.miles ?? null, 2) +
        " miles",
      "Fastest session pace: " +
        formatPace(running.fastestSession?.pace ?? null),
      "Average heart rate: " +
        format(running.averageHeartRate, 1),
      "",
      "NUTRITION",
      "---------",
      "Days logged: " + n.loggedDays,
      "Average calories: " + format(n.averageCalories),
      "Average protein: " +
        format(n.averageProtein, 1) + " g",
      "Average carbohydrates: " +
        format(n.averageCarbs, 1) + " g",
      "Average fat: " +
        format(n.averageFat, 1) + " g",
      "Calorie adherence: " +
        format(n.calorieAdherence, 1) + "%",
      "Protein adherence: " +
        format(n.proteinAdherence, 1) + "%",
      "",
      "RECOVERY",
      "--------",
      "Daily assessments: " + recovery.assessments,
      "Average sleep: " +
        format(recovery.averageSleepHours, 2) + " hr",
      "Average recovery score: " +
        format(recovery.averageRecoveryScore, 1),
      "Average resting HR: " +
        format(recovery.averageRestingHR, 1),
      "Average HRV: " +
        format(recovery.averageHRV, 1) + " ms",
      "",
      "HYDRATION",
      "---------",
      "Average water: " +
        format(r.hydration.averageOunces, 1) + " oz",
      "Water goal adherence: " +
        format(r.hydration.goalAdherence, 1) + "%"
    );

    if (c.programAdherence) {
      const a = c.programAdherence;

      lines.push(
        "",
        "PROGRAM ADHERENCE",
        "-----------------",
        "Strength sessions: " +
          a.completedStrength + "/" + a.scheduledStrength,
        "Running sessions: " +
          a.completedRunning + "/" + a.scheduledRunning,
        "Fully completed training days: " +
          a.fullyCompletedDays + "/" + a.scheduledDays,
        "Overall adherence: " +
          format(a.overallPercentage, 1) + "%"
      );
    }

    if (r.bodyComposition.measurements.length) {
      lines.push("", "BODY MEASUREMENTS", "-----------------");

      r.bodyComposition.measurements.forEach(item => {
        lines.push(
          item.measurement + ": " +
          format(item.first, 1) + " → " +
          format(item.latest, 1) + " " +
          item.unit +
          " (" + signed(item.change) + ")"
        );
      });
    }

    if (r.weeklyBreakdown.length) {
      lines.push("", "WEEKLY BREAKDOWN", "----------------");

      r.weeklyBreakdown.forEach(week => {
        lines.push(
          "",
          "Week " + week.week + " — " + week.status,
          "  Strength sets: " + week.strengthSets,
          "  Running miles: " +
            format(week.runningMiles, 2),
          "  Average weight: " +
            format(week.averageWeight, 1),
          "  Average calories: " +
            format(week.averageCalories),
          "  Average protein: " +
            format(week.averageProtein, 1),
          "  Average sleep: " +
            format(week.averageSleep, 1),
          "  Recovery score: " +
            format(week.averageRecovery, 1)
        );
      });
    }

    if (r.weeklyAssessments.length) {
      lines.push(
        "",
        "WEEKLY ASSESSMENTS",
        "------------------"
      );

      r.weeklyAssessments.forEach(review => {
        lines.push(
          "",
          "Week " + review.week,
          "Energy: " + (review.energy ?? "—"),
          "Workout difficulty: " +
            (review.difficulty ?? "—"),
          "Nutrition adherence: " +
            (review.nutrition ?? "—"),
          "Pain: " + (review.pain || "Not recorded"),
          "Wins: " + (review.wins || "Not recorded"),
          "Challenges: " +
            (review.challenges || "Not recorded"),
          "Notes: " + (review.notes || "Not recorded")
        );
      });
    }

    lines.push(
      "",
      "INTERPRETATION NOTES",
      "--------------------",
      ...r.interpretationNotes.map(note => "- " + note)
    );

    return lines.join("\n");
  }

  /* EXPORT FUNCTIONS */

  function downloadFile(content, filename, type) {
    const blob = new Blob([content], {type});
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),
      30000
    );
  }

  function reportFilename(extension) {
    const range = getReportRange();

    return "fitness-" +
      range.type + "-" +
      range.start + "-to-" +
      range.end + "." + extension;
  }

  window.exportPerformanceJSON = function () {
    const report = buildReport();

    downloadFile(
      JSON.stringify(report, null, 2),
      reportFilename("json"),
      "application/json"
    );

    notify("Performance report prepared.");
  };

  window.exportPerformanceText = function () {
    const report = buildReport(false);

    downloadFile(
      buildTextReport(report),
      reportFilename("txt"),
      "text/plain;charset=utf-8"
    );

    notify("Text report prepared.");
  };

  window.printPerformanceReport = function () {
    const report = buildReport(false);
    const content = buildTextReport(report);

    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      return notify(
        "Printing is unavailable. Export the text report instead."
      );
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport"
            content="width=device-width, initial-scale=1">
          <title>Fitness Performance Report</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #111;
              background: #fff;
              max-width: 800px;
              margin: 30px auto;
              padding: 20px;
            }
            pre {
              white-space: pre-wrap;
              overflow-wrap: anywhere;
              font-family: Arial, sans-serif;
              font-size: 13px;
              line-height: 1.6;
            }
          </style>
        </head>
        <body>
          <pre>${safe(content)}</pre>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();

    setTimeout(function () {
      printWindow.print();
    }, 300);
  };

  /* CHATGPT ANALYSIS PROMPT */

  function analysisPrompt() {
    const range = getReportRange();

    return [
      "Please analyze my attached fitness performance report.",
      "",
      "Report type: " + range.name,
      "Date range: " + range.start + " through " + range.end,
      "",
      "My primary goals are to improve strength, reduce body fat,",
      "maintain athleticism and improve running endurance.",
      "",
      "Please evaluate:",
      "",
      "1. Overall progress toward body recomposition.",
      "2. Strength progression for each exercise.",
      "3. Bench press, squat and deadlift improvements.",
      "4. Running endurance, pace and cardiovascular performance.",
      "5. Bodyweight trends and body measurement changes.",
      "6. Nutrition consistency and macro adherence.",
      "7. Sleep, recovery, fatigue and training difficulty.",
      "8. Training consistency and program adherence.",
      "9. Weekly assessments, pain, challenges and accomplishments.",
      "10. Potential weaknesses and areas for improvement.",
      "",
      "Distinguish measured results from estimated performance.",
      "Do not assume missing data represents zero activity.",
      "Account for incomplete food logs and differing running intensities.",
      "Identify any limitations in the available data.",
      "",
      "Recommend adjustments to my training, nutrition and recovery.",
      "If my training program is complete, develop a progressive",
      "next training plan based on my actual results.",
      "",
      "Explain the reasoning behind your recommendations."
    ].join("\n");
  }

  window.copyPerformancePrompt = async function () {
    const prompt = analysisPrompt();

    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard unavailable");
      }

      await navigator.clipboard.writeText(prompt);

      notify("Analysis prompt copied.");
    } catch (_) {
      const field = document.createElement("textarea");

      field.value = prompt;
      field.style.position = "fixed";
      field.style.opacity = "0";

      document.body.appendChild(field);

      field.select();

      let copied = false;

      try {
        copied = document.execCommand("copy");
      } catch (_) {}

      field.remove();

      if (copied) {
        notify("Analysis prompt copied.");
      } else {
        downloadFile(
          prompt,
          "fitness-analysis-prompt.txt",
          "text/plain;charset=utf-8"
        );

        notify("Analysis prompt prepared as a text file.");
      }
    }
  };

  /* REPORT CONTROLS */

  window.changeReportPeriod = function (period) {
    if (
      !["program", "lifetime", "custom"].includes(period)
    ) return;

    reportPeriod = period;

    renderPerformanceReport();
  };

  window.applyReportDates = function () {
    const start = $("reportCustomStart").value;
    const end = $("reportCustomEnd").value;

    if (!start || !end || start > end) {
      return notify("Choose a valid date range.");
    }

    if (start > today()) {
      return notify("Start date cannot be in the future.");
    }

    customStart = start;
    customEnd = end;

    renderPerformanceReport();
  };

  window.toggleReportRawData = function (checked) {
    includeRawData = Boolean(checked);
  };

  /* DASHBOARD COMPONENTS */

  function metric(label, value, color = "") {
    return `
      <div class="rp-metric">
        <span>${safe(label)}</span>
        <strong style="${color ? `color:${color}` : ""}">
          ${safe(value)}
        </strong>
      </div>
    `;
  }

  function reportSelector(range) {
    return `
      <div class="card rp-header">

        <div class="rp-eyebrow">
          PERFORMANCE ANALYTICS
        </div>

        <h2>Fitness Reports</h2>

        <p class="muted">
          Export your training results for detailed analysis
          and future program development.
        </p>

        <div class="rp-options">

          ${[
            ["program", "Training Program"],
            ["lifetime", "All Time"],
            ["custom", "Custom Range"]
          ].map(([key, label]) => `
            <button
              class="${reportPeriod === key
                ? "rp-primary"
                : "secondary"}"
              onclick="changeReportPeriod('${key}')">
              ${label}
            </button>
          `).join("")}

        </div>

        ${reportPeriod === "custom" ? `
          <div class="rp-grid">

            <div>
              <label>Start date</label>
              <input
                id="reportCustomStart"
                type="date"
                value="${safe(customStart || earliestRecord())}">
            </div>

            <div>
              <label>End date</label>
              <input
                id="reportCustomEnd"
                type="date"
                value="${safe(customEnd || today())}">
            </div>

          </div>

          <button
            class="full secondary"
            onclick="applyReportDates()">
            Apply Date Range
          </button>
        ` : ""}

        <div class="rp-context">

          <strong>${safe(range.name)}</strong>

          <p>
            ${formatDate(range.start)}
            –
            ${formatDate(range.end)}
          </p>

          ${range.start > today()
            ? `<span>Your program has not started yet.</span>`
            : `<span>
                ${dayCount(
                  range.start, range.effectiveEnd
                )} elapsed calendar days
              </span>`}

        </div>

      </div>
    `;
  }

  function overviewCard(report) {
    return `
      <div class="card">

        <h2>Report Overview</h2>

        <div class="rp-grid">

          ${metric(
            "Active training days",
            report.consistency.activeDays,
            "#4ade80"
          )}

          ${metric(
            "Strength sets",
            report.strength.totalSets
          )}

          ${metric(
            "Running sessions",
            report.running.sessions,
            "#60a5fa"
          )}

          ${metric(
            "Miles run",
            format(report.running.totalMiles, 1) + " mi",
            "#60a5fa"
          )}

          ${metric(
            "Weight change",
            report.bodyComposition.bodyweight.weightChange === null
              ? "—"
              : signed(
                  report.bodyComposition.bodyweight.weightChange
                ) + " lb"
          )}

          ${metric(
            "Average calories",
            format(report.nutrition.averageCalories)
          )}

          ${metric(
            "Average protein",
            report.nutrition.averageProtein === null
              ? "—"
              : format(report.nutrition.averageProtein) + " g"
          )}

          ${metric(
            "Average recovery",
            report.recovery.averageRecoveryScore === null
              ? "—"
              : format(
                  report.recovery.averageRecoveryScore
                ) + "/100",
            "#c084fc"
          )}

        </div>

      </div>
    `;
  }

  function strengthCard(report) {
    return `
      <div class="card">

        <h2>Primary Lift Performance</h2>

        ${report.strength.primaryLifts.map(lift => `
          <div class="rp-lift">

            <strong>${safe(lift.exercise)}</strong>

            <div class="rp-grid">

              ${metric(
                "First estimated max",
                lift.firstPerformance === null
                  ? "—"
                  : format(lift.firstPerformance, 1) + " lb"
              )}

              ${metric(
                "Latest estimated max",
                lift.latestPerformance === null
                  ? "—"
                  : format(lift.latestPerformance, 1) + " lb"
              )}

              ${metric(
                "Best estimated max",
                lift.bestPerformance === null
                  ? "—"
                  : format(lift.bestPerformance, 1) + " lb"
              )}

              ${metric(
                "Change",
                lift.improvementPercent === null
                  ? "—"
                  : signed(lift.improvementPercent) + "%",
                lift.improvementPercent >= 0
                  ? "#4ade80"
                  : "#fb923c"
              )}

            </div>

          </div>
        `).join("")}

        <p class="muted rp-note">
          Estimated maximums are calculated from logged
          weighted sets, not assumed from your original
          estimated strength levels.
        </p>

      </div>
    `;
  }

  function adherenceCard(report) {
    const a = report.consistency.programAdherence;

    if (!a) return "";

    return `
      <div class="card">

        <h2>Program Adherence</h2>

        <div class="rp-grid">

          ${metric(
            "Strength sessions",
            a.completedStrength + "/" + a.scheduledStrength
          )}

          ${metric(
            "Running sessions",
            a.completedRunning + "/" + a.scheduledRunning
          )}

          ${metric(
            "Fully completed days",
            a.fullyCompletedDays + "/" + a.scheduledDays
          )}

          ${metric(
            "Overall adherence",
            a.overallPercentage === null
              ? "—"
              : format(a.overallPercentage, 1) + "%",
            "#4ade80"
          )}

        </div>

        <div class="rp-progress">
          <div style="
            width:${a.overallPercentage || 0}%;
            background:#4ade80;
          "></div>
        </div>

        <p class="muted rp-note">
          Includes scheduled training days through today.
          Independent activity is retained in the report,
          even if it does not satisfy a scheduled session.
        </p>

      </div>
    `;
  }

  function weeklyCard(report) {
    if (!report.weeklyBreakdown.length) return "";

    return `
      <div class="card">

        <h2>Weekly Breakdown</h2>

        ${report.weeklyBreakdown.map(week => `
          <details class="rp-week">

            <summary>

              <strong>Week ${week.week}</strong>

              <span class="muted">
                ${safe(week.status)}
              </span>

            </summary>

            <p class="muted">
              ${formatDate(week.start)}
              –
              ${formatDate(week.end)}
            </p>

            <div class="rp-grid">

              ${metric(
                "Strength sets",
                week.strengthSets
              )}

              ${metric(
                "Running miles",
                format(week.runningMiles, 1)
              )}

              ${metric(
                "Average weight",
                format(week.averageWeight, 1)
              )}

              ${metric(
                "Average calories",
                format(week.averageCalories)
              )}

              ${metric(
                "Average protein",
                format(week.averageProtein, 1)
              )}

              ${metric(
                "Average recovery",
                format(week.averageRecovery)
              )}

            </div>

            <p class="muted">
              Weekly assessment:
              ${week.weeklyReview
                ? "Completed"
                : "Not recorded"}
            </p>

          </details>
        `).join("")}

      </div>
    `;
  }

  function exportCard() {
    return `
      <div class="card rp-export-card">

        <div class="rp-eyebrow">
          EXPORT & ANALYZE
        </div>

        <h2>Share Your Results</h2>

        <p class="muted">
          Export your selected reporting period to review
          your progress or share it with ChatGPT.
        </p>

        <label class="rp-checkbox">

          <input
            type="checkbox"
            ${includeRawData ? "checked" : ""}
            onchange="toggleReportRawData(this.checked)">

          <span>
            <strong>Include detailed raw records</strong>
            <small>
              Recommended for detailed ChatGPT analysis.
              Includes logged notes and recovery information.
            </small>
          </span>

        </label>

        <button
          class="full rp-primary"
          onclick="exportPerformanceJSON()">
          Export JSON for ChatGPT
        </button>

        <button
          class="full secondary"
          onclick="exportPerformanceText()">
          Export Readable Text Report
        </button>

        <button
          class="full secondary"
          onclick="printPerformanceReport()">
          Print Performance Report
        </button>

        <button
          class="full secondary"
          onclick="copyPerformancePrompt()">
          Copy ChatGPT Analysis Prompt
        </button>

        <div class="rp-context">

          <strong>How to analyze your results</strong>

          <p>
            1. Export your JSON report.<br>
            2. Open your fitness conversation in ChatGPT.<br>
            3. Attach the exported file.<br>
            4. Paste the analysis prompt.
          </p>

        </div>

        <p class="muted rp-note">
          Reports are generated locally. Nothing is
          automatically uploaded or shared. Performance
          reports are separate from full app backups
          and cannot be used to restore the app.
        </p>

      </div>
    `;
  }

  /* MAIN RENDER */

  function renderPerformanceReport() {
    const container = $("performanceReport");

    if (!container) return;

    const report = buildReport(false);

    container.innerHTML =
      reportSelector(report.dateRange) +
      overviewCard(report) +
      adherenceCard(report) +
      strengthCard(report) +
      weeklyCard(report) +
      exportCard();
  }

  window.openPerformanceReport = function () {
    navigate("progress");

    renderPerformanceReport();

    $("performanceReport")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #performanceReport .card {
      margin-bottom: 16px;
    }

    #performanceReport h2 {
      margin: 10px 0 15px;
    }

    #performanceReport button.full {
      margin-top: 8px;
    }

    .rp-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: #4ade80;
    }

    .rp-header,
    .rp-export-card {
      border-top: 3px solid #4ade80 !important;
    }

    .rp-primary {
      background: #4ade80 !important;
      color: #102419 !important;
      font-weight: 700;
    }

    .rp-options {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin: 16px 0;
    }

    .rp-options button {
      flex: 1 1 auto;
      font-size: 12px;
      padding: 11px 8px;
      white-space: nowrap;
    }

    .rp-grid {
      display: grid;
      grid-template-columns: repeat(2,minmax(0,1fr));
      gap: 10px;
      margin: 14px 0;
    }

    .rp-metric {
      background: rgba(148,163,184,.07);
      border-radius: 11px;
      padding: 13px 10px;
      min-width: 0;
    }

    .rp-metric span {
      display: block;
      font-size: 11px;
      color: var(--muted,#94a3b8);
      line-height: 1.4;
      margin-bottom: 7px;
    }

    .rp-metric strong {
      font-size: 20px;
      line-height: 1.3;
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }

    .rp-context {
      padding: 14px;
      border: 1px solid rgba(74,222,128,.22);
      background: rgba(74,222,128,.06);
      border-radius: 11px;
      margin: 14px 0;
      font-size: 12px;
      line-height: 1.7;
    }

    .rp-context p {
      margin: 6px 0;
    }

    .rp-context span {
      color: var(--muted,#94a3b8);
    }

    .rp-note {
      font-size: 11px;
      line-height: 1.6;
      margin-top: 12px;
    }

    .rp-lift {
      border-bottom: 1px solid var(--border,#303844);
      padding: 12px 0;
    }

    .rp-lift:last-of-type {
      border-bottom: 0;
    }

    .rp-progress {
      height: 8px;
      border-radius: 20px;
      overflow: hidden;
      background: #303844;
      margin: 15px 0;
    }

    .rp-progress > div {
      height: 100%;
      border-radius: 20px;
    }

    .rp-week {
      padding: 13px 0;
      border-bottom: 1px solid var(--border,#303844);
    }

    .rp-week summary {
      cursor: pointer;
      font-size: 13px;
    }

    .rp-week summary span {
      float: right;
      font-size: 11px;
    }

    .rp-checkbox {
      display: flex !important;
      align-items: flex-start;
      gap: 12px;
      padding: 14px 0;
      cursor: pointer;
    }

    .rp-checkbox input {
      width: 20px;
      height: 20px;
      margin: 0;
      flex-shrink: 0;
      accent-color: #4ade80;
    }

    .rp-checkbox strong {
      display: block;
      font-size: 13px;
    }

    .rp-checkbox small {
      display: block;
      font-size: 11px;
      color: var(--muted,#94a3b8);
      margin-top: 6px;
      line-height: 1.5;
    }

  `;

  document.head.appendChild(style);

  /* INSTALLATION */

  function installReport() {
    const progressPage = $("progress");
    const settingsPage = $("settings");

    if (!progressPage) return;

    let container = $("performanceReport");

    if (!container) {
      container = document.createElement("div");
      container.id = "performanceReport";

      const recovery = $("recoveryDashboard");
      const advanced = $("advancedProgress");

      if (recovery) {
        recovery.after(container);
      } else if (advanced) {
        advanced.after(container);
      } else {
        progressPage.appendChild(container);
      }
    }

    const shortcut = document.createElement("button");

    shortcut.className = "full secondary";
    shortcut.textContent = "Performance Reports & Exports";
    shortcut.style.marginBottom = "15px";
    shortcut.onclick = window.openPerformanceReport;

    const advancedProgress = $("advancedProgress");

    if (advancedProgress) {
      advancedProgress.before(shortcut);
    }

    if (settingsPage && !$("reportSettingsShortcut")) {
      const settingsCard = document.createElement("div");

      settingsCard.id = "reportSettingsShortcut";
      settingsCard.className = "card";

      settingsCard.innerHTML = `
        <h2>Fitness Performance Reports</h2>

        <p class="muted">
          Export your training program, lifetime fitness
          history or a custom reporting period.
        </p>

        <button
          class="full secondary"
          onclick="openPerformanceReport()">
          Open Performance Reports
        </button>
      `;

      settingsPage.appendChild(settingsCard);
    }

    const previousRender = render;

    render = function () {
      previousRender.apply(this, arguments);

      if (!container.contains(document.activeElement)) {
        renderPerformanceReport();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate.apply(this, arguments);

      if (page === "progress") {
        renderPerformanceReport();
      }
    };

    renderPerformanceReport();
  }

  /* SHARED FUNCTIONS */

  window.buildPerformanceReport = buildReport;
  window.renderPerformanceReport = renderPerformanceReport;
  window.getReportRange = getReportRange;

  installReport();

})();
