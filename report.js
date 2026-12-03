
/* =====================================================
   FITNESS TRACKER V8.3
   Performance Reports & Lifetime Data Exports
   ===================================================== */

(function () {
  "use strict";

  const VERSION = "8.3.0";
  const DAY_MS = 86400000;

  let reportPeriod = "program";
  let customStart = "";
  let customEnd = today();
  let includeRawData = true;

  /* ORIGINAL FITNESS PROFILE */

  const BASELINE = {
    age: 30,
    sex: "Male",
    heightInches: 70,
    weightLbs: 162,

    goal: "Body recomposition",

    objectives: [
      "Increase strength",
      "Reduce body fat",
      "Maintain athleticism",
      "Improve running performance"
    ],

    estimatedStartingMaxes: {
      benchPress: 150,
      squat: 135,
      deadlift: 150
    },

    estimatedMileMinutes: 7.5,
    estimatedHalfMarathonMinutes: 150,

    plannedTrainingDaysPerWeek: 6,
    plannedRunsPerWeek: 4,

    originalNutritionTargets: {
      calories: 2500,
      protein: 170,
      carbs: 286,
      fat: 75
    },

    originalDailyRoutine: {
      morningMobilityMinutes: 10,
      nightlyStretchingMinutes: 12,
      creatineGrams: 5,
      vitamins: "Evening, according to label"
    }
  };

  /* UTILITIES */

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

  function round(value, decimals = 1) {
    if (
      value === null ||
      value === undefined ||
      !Number.isFinite(Number(value))
    ) return null;

    const factor = Math.pow(10, decimals);

    return Math.round(
      Number(value) * factor
    ) / factor;
  }

  function dateNumber(date) {
    return Date.parse(date + "T00:00:00Z");
  }

  function addDays(date, days) {
    return new Date(
      dateNumber(date) + days * DAY_MS
    ).toISOString().slice(0, 10);
  }

  function validDate(date) {
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(date || "") &&
      Number.isFinite(dateNumber(date))
    );
  }

  function formatDate(date) {
    if (!validDate(date)) return "—";

    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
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

  function display(value, unit = "") {
    return value === null ||
      value === undefined
        ? "Not available"
        : `${value}${unit}`;
  }

  function percentLabel(value) {
    return display(value, "%");
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  /* DATE RANGE MANAGEMENT */

  function earliestRecord() {
    const collections = [
      data.sets,
      data.runs,
      data.foods,
      data.weights,
      data.measurements,
      data.mobilityLogs,
      data.workoutSessions,
      data.weeklyReviews
    ];

    const dates = collections.flatMap(
      collection =>
        Array.isArray(collection)
          ? collection.map(record => record.date)
          : []
    );

    dates.push(
      ...Object.keys(data.water || {})
    );

    if (Array.isArray(data.supplementLogs)) {
      dates.push(
        ...data.supplementLogs.map(
          record => record.date
        )
      );
    } else {
      dates.push(
        ...Object.keys(data.supplementLogs || {})
      );
    }

    if (data.routineTrackingStart) {
      dates.push(data.routineTrackingStart);
    }

    return dates.filter(date =>
      validDate(date) &&
      date <= today()
    ).sort()[0] || today();
  }

  function getReportRange() {
    let start;
    let end;
    let name;

    if (reportPeriod === "program") {
      start = data.settings.startDate;
      end = addDays(start, 83);
      name = "12-Week Training Program";
    } else if (reportPeriod === "custom") {
      start = customStart || earliestRecord();
      end = customEnd || today();
      name = "Custom Fitness Report";
    } else {
      start = earliestRecord();
      end = today();
      name = "Lifetime Fitness Report";
    }

    const effectiveEnd = end > today()
      ? today()
      : end;

    const totalDays = Math.max(
      0,
      Math.floor(
        (
          dateNumber(effectiveEnd) -
          dateNumber(start)
        ) / DAY_MS
      ) + 1
    );

    return {
      type: reportPeriod,
      name,
      start,
      end,
      effectiveEnd,
      totalDays
    };
  }

  function filterRecords(
    records,
    range = getReportRange()
  ) {
    if (!Array.isArray(records)) return [];

    return records.filter(record =>
      validDate(record.date) &&
      record.date >= range.start &&
      record.date <= range.effectiveEnd
    );
  }

  function filterDateObject(
    records,
    range = getReportRange()
  ) {
    return Object.fromEntries(
      Object.entries(records || {})
        .filter(([date]) =>
          validDate(date) &&
          date >= range.start &&
          date <= range.effectiveEnd
        )
    );
  }

  function filterDatedData(records, range) {
    return Array.isArray(records)
      ? filterRecords(records, range)
      : filterDateObject(records, range);
  }

  window.changeReportPeriod = function (period) {
    if (![
      "program",
      "all",
      "custom"
    ].includes(period)) return;

    reportPeriod = period;

    renderPerformanceReport();
  };

  window.applyReportDates = function () {
    const start = document.getElementById(
      "reportStartDate"
    )?.value;

    const end = document.getElementById(
      "reportEndDate"
    )?.value;

    if (
      !validDate(start) ||
      !validDate(end) ||
      start > end ||
      end > today()
    ) {
      notify("Choose a valid date range.");
      return;
    }

    customStart = start;
    customEnd = end;
    reportPeriod = "custom";

    renderPerformanceReport();
  };

  window.toggleReportRawData = function (checked) {
    includeRawData = Boolean(checked);
  };

  /* SHARED PROGRESS ANALYTICS */

  function analytics(functionName, range) {
    const fn = window[functionName];

    if (typeof fn !== "function") {
      return null;
    }

    return fn(range);
  }

  /* STRENGTH PERFORMANCE */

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

  function strengthReport(range) {
    const sets = filterRecords(
      data.sets,
      range
    );

    const grouped = {};

    sets.forEach(set => {
      if (!set.exercise) return;

      if (!grouped[set.exercise]) {
        grouped[set.exercise] = [];
      }

      grouped[set.exercise].push(set);
    });

    const exercises = Object.entries(grouped)
      .map(([exercise, records]) => {
        const sessions = {};

        records.forEach(set => {
          if (!sessions[set.date]) {
            sessions[set.date] = [];
          }

          sessions[set.date].push(set);
        });

        const history = Object.entries(sessions)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, dailySets]) => {
            const estimates = dailySets
              .map(estimatedMax)
              .filter(value => value !== null);

            const weightedSets = dailySets.filter(
              set =>
                set.unit !== "sec" &&
                num(set.weight) > 0
            );

            return {
              date,
              sets: dailySets.length,

              heaviestWeightLbs: Math.max(
                0,
                ...weightedSets.map(
                  set => num(set.weight)
                )
              ),

              estimatedMaxLbs: estimates.length
                ? round(Math.max(...estimates))
                : null,

              bestRepetitions: Math.max(
                0,
                ...dailySets
                  .filter(set => set.unit !== "sec")
                  .map(set => num(set.reps))
              ),

              longestHoldSeconds: Math.max(
                0,
                ...dailySets
                  .filter(set => set.unit === "sec")
                  .map(set => num(set.reps))
              ),

              volumeLbs: dailySets.reduce(
                (total, set) =>
                  set.unit === "sec"
                    ? total
                    : total +
                      num(set.weight) *
                      num(set.reps),
                0
              )
            };
          });

        const estimates = history.filter(
          session =>
            session.estimatedMaxLbs !== null
        );

        const first = estimates[0]
          ?.estimatedMaxLbs ?? null;

        const latest = estimates[
          estimates.length - 1
        ]?.estimatedMaxLbs ?? null;

        const best = estimates.length
          ? Math.max(
              ...estimates.map(
                session =>
                  session.estimatedMaxLbs
              )
            )
          : null;

        const rirValues = records
          .filter(set =>
            set.rir !== null &&
            set.rir !== undefined &&
            set.rir !== "" &&
            Number.isFinite(Number(set.rir))
          )
          .map(set => Number(set.rir));

        return {
          exercise,

          trainingDays: history.length,
          totalSets: records.length,

          firstEstimatedMaxLbs: first,
          latestEstimatedMaxLbs: latest,
          bestEstimatedMaxLbs: best,

          estimatedMaxChangeLbs:
            estimates.length > 1
              ? round(latest - first)
              : null,

          estimatedMaxChangePercent:
            estimates.length > 1 && first > 0
              ? round(
                  (latest - first) /
                  first * 100
                )
              : null,

          heaviestWeightLbs: Math.max(
            0,
            ...history.map(
              session =>
                session.heaviestWeightLbs
            )
          ),

          totalVolumeLbs: sum(
            history,
            "volumeLbs"
          ),

          averageRIR: round(
            average(rirValues)
          ),

          sessionHistory: history
        };
      })
      .sort((a, b) =>
        a.exercise.localeCompare(b.exercise)
      );

    return {
      summary: analytics(
        "getStrengthAnalytics",
        range
      ),

      exercises,

      lifetimePersonalRecords:
        typeof window.getLifetimePersonalRecords
          === "function"
          ? window.getLifetimePersonalRecords()
          : [],

      estimationMethod:
        "Epley formula for weighted sets of 1–12 reps",

      volumeMethod:
        "Recorded weight multiplied by repetitions"
    };
  }

  /* INDEPENDENT WORKOUTS */

  function independentWorkoutReport(range) {
    const sessions = filterRecords(
      data.workoutSessions,
      range
    );

    const seconds = sum(
      sessions,
      "durationSeconds"
    );

    return {
      completedWorkouts: sessions.length,

      trainingDays: new Set(
        sessions.map(session => session.date)
      ).size,

      totalDurationSeconds: seconds,

      totalDurationMinutes: round(
        seconds / 60
      ),

      averageDurationMinutes:
        sessions.length
          ? round(
              seconds /
              sessions.length /
              60
            )
          : null,

      totalSets: sum(
        sessions,
        "totalSets"
      ),

      sessionHistory: sessions.map(session => ({
        date: session.date,
        name: session.name || "Workout",
        durationSeconds: num(
          session.durationSeconds
        ),
        exerciseCount: num(
          session.exerciseCount
        ),
        totalSets: num(
          session.totalSets
        )
      }))
    };
  }

  /* RUNNING PERFORMANCE */

  function runningReport(range) {
    const runs = filterRecords(
      data.runs,
      range
    );

    const summary = analytics(
      "getRunningAnalytics",
      range
    );

    const grouped = {};

    runs.forEach(run => {
      const type = run.type || "Unspecified";

      if (!grouped[type]) {
        grouped[type] = [];
      }

      grouped[type].push(run);
    });

    const byType = Object.entries(grouped)
      .map(([type, records]) => {
        const valid = records.filter(
          run =>
            num(run.miles) > 0 &&
            num(run.minutes) > 0
        );

        const miles = sum(valid, "miles");
        const minutes = sum(valid, "minutes");

        return {
          type,
          sessions: records.length,
          miles: round(miles, 2),
          minutes: round(minutes),

          averagePaceMinutesPerMile:
            miles > 0
              ? round(minutes / miles, 2)
              : null
        };
      });

    const rpeValues = runs
      .filter(run =>
        num(run.rpe) >= 1 &&
        num(run.rpe) <= 10
      )
      .map(run => num(run.rpe));

    const safeSummary = summary
      ? { ...summary }
      : null;

    if (safeSummary) {
      delete safeSummary.runs;
    }

    return {
      summary: safeSummary,
      byType,

      averageRPE: round(
        average(rpeValues)
      ),

      guidedRuns: runs.filter(
        run => run.guided === true
      ).length,

      manuallyLoggedRuns: runs.filter(
        run => run.guided !== true
      ).length,

      markedProgramRuns: runs.filter(
        run => run.officialProgram === true
      ).length,

      interpretation:
        "Pace is based on logged full-session " +
        "duration and distance. Guided treadmill " +
        "distance may be estimated unless corrected."
    };
  }

  /* BODY COMPOSITION */

  function bodyCompositionReport(range) {
    const stats = analytics(
      "getBodyweightAnalytics",
      range
    );

    const history = stats?.history || [];

    const firstDate = history[0]?.date;

    const latestDate =
      history[history.length - 1]?.date;

    const firstWindow = firstDate
      ? history.filter(record =>
          record.date <= addDays(firstDate, 6)
        )
      : [];

    const lastWindow = latestDate
      ? history.filter(record =>
          record.date >= addDays(latestDate, -6)
        )
      : [];

    const firstAverage = average(
      firstWindow.map(record => record.value)
    );

    const lastAverage = average(
      lastWindow.map(record => record.value)
    );

    const separateWindows =
      firstDate &&
      latestDate &&
      dateNumber(latestDate) -
        dateNumber(firstDate) >= 13 * DAY_MS;

    const measurements = filterRecords(
      data.measurements,
      range
    ).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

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

    const measurementChanges = fields
      .map(field => {
        const records = measurements.filter(
          record => num(record[field]) > 0
        );

        if (!records.length) return null;

        const first = num(records[0][field]);

        const latest = num(
          records[records.length - 1][field]
        );

        return {
          measurement: field,
          unit: field === "bodyFat"
            ? "percent"
            : "inches",

          first,
          latest,

          change: records.length > 1
            ? round(latest - first, 2)
            : null,

          records: records.length
        };
      })
      .filter(Boolean);

    return {
      weighInDays: history.length,

      firstRecordedWeightLbs: round(
        stats?.first
      ),

      latestRecordedWeightLbs: round(
        stats?.latest
      ),

      firstSevenDayAverageLbs: round(
        firstAverage
      ),

      lastSevenDayAverageLbs: round(
        lastAverage
      ),

      firstWindowWeighIns: firstWindow.length,

      lastWindowWeighIns: lastWindow.length,

      sevenDayAverageChangeLbs:
        separateWindows &&
        firstAverage !== null &&
        lastAverage !== null
          ? round(lastAverage - firstAverage)
          : null,

      latestRollingAverageLbs: round(
        stats?.rollingAverage
      ),

      measurementChanges,

      weightHistory: history
    };
  }

  /* NUTRITION & HYDRATION */

  function nutritionReport(range) {
    const summary = analytics(
      "getNutritionAnalytics",
      range
    );

    return {
      currentTargets: {
        calories: num(data.settings.calories),
        protein: num(data.settings.protein),
        carbs: num(data.settings.carbs),
        fat: num(data.settings.fat)
      },

      summary,

      interpretation: [
        "Nutrition averages exclude today.",
        "Days without food logs are excluded.",
        "Partially logged days may distort averages.",
        "Historical adherence uses current targets.",
        "Calorie adherence means within 10% of target.",
        "Protein adherence means meeting or exceeding target."
      ]
    };
  }

  function hydrationReport(range) {
    const records = Object.entries(
      filterDateObject(data.water, range)
    ).filter(([date, amount]) =>
      date < today() &&
      num(amount) > 0
    );

    const values = records.map(
      ([, amount]) => num(amount)
    );

    const target = num(
      data.waterGoal || 100
    );

    const targetDays = values.filter(
      amount => amount >= target
    ).length;

    return {
      targetOz: target,
      loggedDays: values.length,

      averageOz: round(average(values)),

      totalOz: round(
        values.reduce((a, b) => a + b, 0)
      ),

      targetDays,

      adherencePercent: values.length
        ? round(
            targetDays / values.length * 100
          )
        : null
    };
  }

  /* ROUTINE ANALYTICS */

  function routineReport(range) {
    return {
      trackingStart:
        data.routineTrackingStart || null,

      summary: analytics(
        "getRoutineAnalytics",
        range
      ),

      interpretation: [
        "Routine adherence includes applicable morning and evening tasks.",
        "Scheduled workouts apply only during the active program.",
        "Nutrition and hydration do not affect routine completion.",
        "Unfinished tasks today do not break existing streaks.",
        "Streaks are calculated within the selected reporting period."
      ]
    };
  }

  function mobilityReport(range) {
    return {
      plannedMorningMinutes: 10,
      plannedEveningMinutes: 12,

      summary: analytics(
        "getMobilityAnalytics",
        range
      ),

      interpretation:
        "Completed and partial sessions are " +
        "reported separately. Time represents " +
        "recorded guided routine activity."
    };
  }

  function supplementReport(range) {
    const definitions = [
      {
        id: "creatine",
        name: "Creatine",
        defaultDose: "5 g",
        defaultTiming: "Morning"
      },
      {
        id: "vitamins",
        name: "Vitamins",
        defaultDose: "According to label",
        defaultTiming: "Evening"
      }
    ];

    return definitions.map(supplement => {
      const configured = Array.isArray(
        data.supplements
      )
        ? data.supplements.find(item =>
            item.id === supplement.id
          )
        : null;

      return {
        id: supplement.id,

        name:
          configured?.name ||
          supplement.name,

        dose:
          configured?.dose ||
          supplement.defaultDose,

        timing:
          configured?.timing ||
          supplement.defaultTiming,

        adherence:
          typeof window.getHabitAnalytics
            === "function"
            ? window.getHabitAnalytics(
                supplement.id,
                range
              )
            : null
      };
    });
  }

  /* PROGRAM INFORMATION */

  function programInformation() {
    const start = data.settings.startDate;
    const end = addDays(start, 83);

    const elapsedDays = Math.max(
      0,
      Math.min(
        84,
        Math.floor(
          (
            dateNumber(today()) -
            dateNumber(start)
          ) / DAY_MS
        ) + 1
      )
    );

    return {
      name: "12-Week Recomposition Program",

      startDate: start,
      endDate: end,

      plannedDays: 84,
      elapsedCalendarDays: elapsedDays,

      status:
        today() < start
          ? "Not started"
          : today() > end
            ? "Finished"
            : "Active",

      currentWeek:
        elapsedDays > 0
          ? Math.min(
              12,
              Math.ceil(elapsedDays / 7)
            )
          : null,

      plannedTrainingDays: 72,
      plannedRunningSessions: 48
    };
  }

  /* WEEKLY PROGRAM ASSESSMENTS */

  function weeklyAssessments(range) {
    const start = data.settings.startDate;

    return (data.weeklyReviews || [])
      .filter(review => {
        if (
          review.programStartDate &&
          review.programStartDate !== start
        ) return false;

        const week = Number(review.week);

        if (
          !Number.isInteger(week) ||
          week < 1 ||
          week > 12
        ) return false;

        const weekStart =
          review.weekStartDate ||
          addDays(start, (week - 1) * 7);

        const weekEnd =
          review.weekEndDate ||
          addDays(weekStart, 6);

        return (
          weekStart <= range.effectiveEnd &&
          weekEnd >= range.start
        );
      })
      .sort((a, b) =>
        Number(a.week) - Number(b.week)
      )
      .map(review => ({
        week: Number(review.week),
        date: review.date,

        strengthPerformance:
          review.strengthFeeling ?? null,

        runningPerformance:
          review.runningFeeling ?? null,

        workoutDifficulty:
          review.difficulty ?? null,

        nutritionConsistency:
          review.nutrition ?? null,

        hunger:
          review.hunger ?? null,

        pain: review.pain || "",
        wins: review.wins || "",
        challenges: review.challenges || "",
        notes: review.notes || ""
      }));
  }

  /* WEEK-BY-WEEK BREAKDOWN */

  function weeklyBreakdown(range) {
    const start = data.settings.startDate;

    const weeks = [];

    for (let week = 1; week <= 12; week++) {
      const weekStart = addDays(
        start,
        (week - 1) * 7
      );

      const weekEnd = addDays(
        weekStart,
        6
      );

      const effectiveStart = [
        weekStart,
        range.start
      ].sort().pop();

      const effectiveEnd = [
        weekEnd,
        range.effectiveEnd
      ].sort()[0];

      if (effectiveStart > effectiveEnd) {
        continue;
      }

      const weekRange = {
        type: "week",
        start: effectiveStart,
        end: effectiveEnd,
        effectiveEnd
      };

      const strength = analytics(
        "getStrengthAnalytics",
        weekRange
      );

      const running = analytics(
        "getRunningAnalytics",
        weekRange
      );

      const nutrition = analytics(
        "getNutritionAnalytics",
        weekRange
      );

      const bodyweight = analytics(
        "getBodyweightAnalytics",
        weekRange
      );

      const routine = analytics(
        "getRoutineAnalytics",
        weekRange
      );

      const mobility = analytics(
        "getMobilityAnalytics",
        weekRange
      );

      const consistency = analytics(
        "getProgramConsistency",
        weekRange
      );

      weeks.push({
        week,

        startDate: weekStart,
        endDate: weekEnd,

        includedFrom: effectiveStart,
        includedThrough: effectiveEnd,

        strengthTrainingDays:
          strength?.trainingDays ?? null,

        strengthSets:
          strength?.sets ?? null,

        independentWorkouts:
          strength?.independentSessions ?? null,

        runningSessions:
          running?.sessions ?? null,

        runningMiles: round(
          running?.miles,
          2
        ),

        runningMinutes: round(
          running?.minutes
        ),

        averageRunningPace:
          running?.averagePace ?? null,

        averageCalories: round(
          nutrition?.calories
        ),

        averageProteinGrams: round(
          nutrition?.protein
        ),

        averageWeightLbs: round(
          bodyweight?.average
        ),

        routineAdherencePercent:
          routine?.adherence ?? null,

        perfectRoutineDays:
          routine?.perfectDays ?? null,

        morningMobilitySessions:
          mobility?.morning?.completed ?? null,

        nightlyStretchingSessions:
          mobility?.evening?.completed ?? null,

        mobilityAndStretchingMinutes:
          mobility
            ? round(mobility.totalSeconds / 60)
            : null,

        scheduledTraining: consistency
      });
    }

    return weeks;
  }

  /* OPTIONAL INDIVIDUAL LOGS */

  function rawDataReport(range) {
    return {
      sets: filterRecords(
        data.sets,
        range
      ),

      runs: filterRecords(
        data.runs,
        range
      ),

      foods: filterRecords(
        data.foods,
        range
      ),

      weights: filterRecords(
        data.weights,
        range
      ),

      measurements: filterRecords(
        data.measurements,
        range
      ),

      mobilityLogs: filterRecords(
        data.mobilityLogs,
        range
      ),

      workoutSessions: filterRecords(
        data.workoutSessions,
        range
      ),

      supplementLogs: filterDatedData(
        data.supplementLogs,
        range
      ),

      water: filterDateObject(
        data.water,
        range
      ),

      sessionCompletion: filterDateObject(
        data.sessionCompletion,
        range
      ),

      weeklyReviews: weeklyAssessments(range)
    };
  }

  /* BUILD COMPLETE REPORT */

  function buildReport(
    raw = includeRawData
  ) {
    const range = getReportRange();

    const requiredAnalytics = [
      "getRoutineAnalytics",
      "getHabitAnalytics",
      "getMobilityAnalytics",
      "getStrengthAnalytics",
      "getRunningAnalytics",
      "getBodyweightAnalytics",
      "getNutritionAnalytics",
      "getProgramConsistency"
    ];

    const missingAnalytics =
      requiredAnalytics.filter(name =>
        typeof window[name] !== "function"
      );

    const report = {
      reportVersion: VERSION,

      generatedAt: new Date().toISOString(),

      reportType: range.type,
      reportName: range.name,

      dateRange: range,

      originalProfile: clone(BASELINE),

      program: programInformation(),

      currentSettings: clone(
        data.settings || {}
      ),

      strength: strengthReport(range),

      independentWorkouts:
        independentWorkoutReport(range),

      running: runningReport(range),

      bodyComposition:
        bodyCompositionReport(range),

      nutrition: nutritionReport(range),

      hydration: hydrationReport(range),

      routine: routineReport(range),

      mobility: mobilityReport(range),

      supplements: supplementReport(range),

      programConsistency: analytics(
        "getProgramConsistency",
        range
      ),

      weeklyBreakdown:
        weeklyBreakdown(range),

      weeklyAssessments:
        weeklyAssessments(range),

      dataQuality: {
        includesIndividualLogs: Boolean(raw),

        missingAnalytics,

        historicalRecoveryExcluded: true,

        appleHealthIntegrated: false,

        notes: [
          "Original fitness estimates are reference values, not verified test results.",
          "Estimated one-rep maximums are not actual tested maximums.",
          "Recorded weight conventions may differ between exercises.",
          "Missing logs do not necessarily mean an activity was skipped.",
          "Routine adherence depends on recorded completion.",
          "Nutrition averages may be affected by incomplete logging.",
          "Bodyweight changes alone cannot establish changes in body fat.",
          "Independent workouts contribute to lifetime performance.",
          "Daily recovery assessments are intentionally excluded.",
          "This performance report is not a restorable application backup."
        ]
      }
    };

    if (raw) {
      report.rawData = rawDataReport(range);
    }

    return report;
  }

  /* READABLE TEXT REPORT */

  function buildTextReport(report) {
    const lines = [];

    const add = (...items) => {
      lines.push(...items.map(String));
    };

    const heading = title => {
      add(
        "",
        title.toUpperCase(),
        "-".repeat(title.length)
      );
    };

    add(
      "FITNESS TRACKER PERFORMANCE REPORT",
      `Version: ${report.reportVersion}`,
      `Report: ${report.reportName}`,
      `Generated: ${report.generatedAt}`,
      "",
      `Start: ${report.dateRange.start}`,
      `End: ${report.dateRange.end}`,
      `Data through: ${report.dateRange.effectiveEnd}`,
      `Calendar days included: ${report.dateRange.totalDays}`
    );

    heading("Original Fitness Profile");

    add(
      `Goal: ${report.originalProfile.goal}`,
      `Starting reference weight: ${report.originalProfile.weightLbs} lbs`,
      `Height: ${report.originalProfile.heightInches} inches`,
      `Age at baseline: ${report.originalProfile.age}`,
      `Estimated starting bench: 150 lbs`,
      `Estimated starting squat: 135 lbs`,
      `Estimated starting deadlift: 150 lbs`
    );

    heading("Program Status");

    add(
      `Status: ${report.program.status}`,
      `Program start: ${report.program.startDate}`,
      `Program end: ${report.program.endDate}`,
      `Current week: ${display(report.program.currentWeek)}`
    );

    const consistency =
      report.programConsistency || {};

    add(
      `Scheduled strength: ${display(consistency.completedStrength)}/${display(consistency.plannedStrength)}`,
      `Scheduled runs: ${display(consistency.completedRuns)}/${display(consistency.plannedRuns)}`
    );

    heading("Strength Performance");

    const strength =
      report.strength.summary || {};

    add(
      `Training days: ${display(strength.trainingDays)}`,
      `Total sets: ${display(strength.sets)}`,
      `Recorded volume: ${display(strength.volume, " lbs")}`
    );

    report.strength.exercises.forEach(
      exercise => {
        add(
          "",
          exercise.exercise,
          `Training days: ${exercise.trainingDays}`,
          `Heaviest weight: ${exercise.heaviestWeightLbs} lbs`,
          `First estimated max: ${display(exercise.firstEstimatedMaxLbs, " lbs")}`,
          `Latest estimated max: ${display(exercise.latestEstimatedMaxLbs, " lbs")}`,
          `Best estimated max: ${display(exercise.bestEstimatedMaxLbs, " lbs")}`,
          `Estimated change: ${display(exercise.estimatedMaxChangePercent, "%")}`
        );
      }
    );

    heading("Lifetime Personal Records");

    report.strength.lifetimePersonalRecords
      .forEach(record => {
        add(
          `${record.exercise}: ` +
          (
            record.heaviest
              ? `${record.heaviest.weight} lbs × ${record.heaviest.reps}`
              : "Bodyweight exercise"
          ) +
          (
            record.estimatedMax !== null
              ? `; estimated 1RM ${round(record.estimatedMax)} lbs`
              : ""
          ) +
          (
            record.bestReps
              ? `; ${record.bestReps} BW reps`
              : ""
          ) +
          (
            record.bestHold
              ? `; ${record.bestHold} sec hold`
              : ""
          )
        );
      });

    heading("Independent Workouts");

    add(
      `Workouts: ${report.independentWorkouts.completedWorkouts}`,
      `Total training minutes: ${report.independentWorkouts.totalDurationMinutes}`,
      `Average workout minutes: ${display(report.independentWorkouts.averageDurationMinutes)}`,
      `Total sets: ${report.independentWorkouts.totalSets}`
    );

    heading("Running Performance");

    const running =
      report.running.summary || {};

    add(
      `Runs: ${display(running.sessions)}`,
      `Distance: ${display(round(running.miles, 2), " miles")}`,
      `Duration: ${display(round(running.minutes), " minutes")}`,
      `Average pace: ${display(running.averagePace)}`,
      `Fastest session pace: ${display(running.fastestPace)}`,
      `Longest run: ${display(round(running.longestRun, 2), " miles")}`,
      `Average logged HR: ${display(round(running.averageHeartRate), " bpm")}`,
      `Average RPE: ${display(report.running.averageRPE)}`
    );

    heading("Body Composition");

    const body = report.bodyComposition;

    add(
      `Weigh-in days: ${body.weighInDays}`,
      `First recorded weight: ${display(body.firstRecordedWeightLbs, " lbs")}`,
      `Latest recorded weight: ${display(body.latestRecordedWeightLbs, " lbs")}`,
      `First 7-day average: ${display(body.firstSevenDayAverageLbs, " lbs")}`,
      `Last 7-day average: ${display(body.lastSevenDayAverageLbs, " lbs")}`,
      `Average weight change: ${display(body.sevenDayAverageChangeLbs, " lbs")}`
    );

    body.measurementChanges.forEach(
      measurement => {
        add(
          `${measurement.measurement}: ` +
          `${measurement.first} to ` +
          `${measurement.latest} ` +
          `${measurement.unit}; change: ` +
          display(measurement.change)
        );
      }
    );

    heading("Nutrition");

    const nutrition =
      report.nutrition.summary || {};

    add(
      `Average calories: ${display(round(nutrition.calories))}`,
      `Average protein: ${display(round(nutrition.protein), " g")}`,
      `Average carbohydrates: ${display(round(nutrition.carbs), " g")}`,
      `Average fat: ${display(round(nutrition.fat), " g")}`,
      `Calorie adherence: ${percentLabel(nutrition.calorieAdherence)}`,
      `Protein adherence: ${percentLabel(nutrition.proteinAdherence)}`,
      `Days with food logged: ${display(nutrition.loggedDays)}`
    );

    heading("Hydration");

    add(
      `Average daily hydration: ${display(report.hydration.averageOz, " oz")}`,
      `Daily target: ${report.hydration.targetOz} oz`,
      `Logged days: ${report.hydration.loggedDays}`
    );

    heading("Daily Routine");

    const routine =
      report.routine.summary || {};

    add(
      `Overall adherence: ${percentLabel(routine.adherence)}`,
      `Perfect routine days: ${display(routine.perfectDays)}`,
      `Current streak: ${display(routine.currentStreak, " days")}`,
      `Longest streak: ${display(routine.longestStreak, " days")}`
    );

    (routine.habits || []).forEach(habit => {
      add(
        "",
        habit.name,
        `Completion rate: ${percentLabel(habit.adherence)}`,
        `Completed days: ${habit.completedDays}`,
        `Longest streak: ${habit.longestStreak} days`
      );
    });

    heading("Mobility and Stretching");

    const mobility =
      report.mobility.summary || {};

    add(
      `Morning sessions: ${display(mobility.morning?.completed)}`,
      `Morning partial sessions: ${display(mobility.morning?.partial)}`,
      `Nightly sessions: ${display(mobility.evening?.completed)}`,
      `Nightly partial sessions: ${display(mobility.evening?.partial)}`,
      `Combined minutes: ${
        mobility.totalSeconds !== undefined
          ? round(mobility.totalSeconds / 60)
          : "Not available"
      }`
    );

    heading("Supplements");

    report.supplements.forEach(item => {
      add(
        "",
        `${item.name}: ${item.dose}`,
        `Timing: ${item.timing}`,
        `Adherence: ${percentLabel(item.adherence?.adherence)}`,
        `Completed days: ${display(item.adherence?.completedDays)}`
      );
    });

    heading("Weekly Performance");

    report.weeklyBreakdown.forEach(week => {
      add(
        "",
        `Week ${week.week}: ${week.startDate} – ${week.endDate}`,
        `Strength sets: ${display(week.strengthSets)}`,
        `Running miles: ${display(week.runningMiles)}`,
        `Average weight: ${display(week.averageWeightLbs, " lbs")}`,
        `Average calories: ${display(week.averageCalories)}`,
        `Average protein: ${display(week.averageProteinGrams, " g")}`,
        `Routine adherence: ${percentLabel(week.routineAdherencePercent)}`,
        `Mobility sessions: ${display(week.morningMobilitySessions)}`,
        `Stretching sessions: ${display(week.nightlyStretchingSessions)}`
      );
    });

    heading("Weekly Assessments");

    report.weeklyAssessments.forEach(review => {
      add(
        "",
        `Week ${review.week}`,
        `Strength: ${display(review.strengthPerformance)}/5`,
        `Running: ${display(review.runningPerformance)}/5`,
        `Difficulty: ${display(review.workoutDifficulty)}/5`,
        `Nutrition: ${display(review.nutritionConsistency)}/5`,
        `Hunger: ${display(review.hunger)}/5`,
        `Pain: ${review.pain || "Not reported"}`,
        `Wins: ${review.wins || "Not reported"}`,
        `Challenges: ${review.challenges || "Not reported"}`,
        `Notes: ${review.notes || "None"}`
      );
    });

    heading("Data Quality and Interpretation");

    report.dataQuality.notes.forEach(
      note => add(`- ${note}`)
    );

    if (report.dataQuality.missingAnalytics.length) {
      add(
        "",
        "Unavailable analytics modules:",
        ...report.dataQuality.missingAnalytics
      );
    }

    return lines.join("\n");
  }

  /* FILE EXPORTS */

  function fileName(extension) {
    const range = getReportRange();

    return (
      `fitness-report-${range.type}-` +
      `${range.start}-to-` +
      `${range.effectiveEnd}.${extension}`
    );
  }

  function downloadFile(
    content,
    type,
    filename
  ) {
    const blob = new Blob(
      [content],
      { type }
    );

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

  function validateExportRange() {
    const range = getReportRange();

    if (range.totalDays <= 0) {
      notify(
        "There are no elapsed days " +
        "in this reporting period yet."
      );

      return false;
    }

    return true;
  }

  window.exportPerformanceJSON = function () {
    if (!validateExportRange()) return;

    try {
      const report = buildReport(
        includeRawData
      );

      downloadFile(
        JSON.stringify(report, null, 2),
        "application/json",
        fileName("json")
      );

      notify("Performance report prepared.");
    } catch (error) {
      console.error(error);

      notify("Unable to generate report.");
    }
  };

  window.exportPerformanceText = function () {
    if (!validateExportRange()) return;

    try {
      const report = buildReport(false);

      downloadFile(
        buildTextReport(report),
        "text/plain;charset=utf-8",
        fileName("txt")
      );

      notify("Readable report prepared.");
    } catch (error) {
      console.error(error);

      notify("Unable to generate report.");
    }
  };

  /* PRINTABLE REPORT */

  window.printPerformanceReport = function () {
    if (!validateExportRange()) return;

    const printWindow = window.open(
      "",
      "_blank"
    );

    if (!printWindow) {
      notify(
        "Printing is unavailable. " +
        "Try downloading the text report."
      );

      return;
    }

    try {
      const report = buildReport(false);

      const content = buildTextReport(report);

      printWindow.document.write(`
        <!doctype html>
        <html lang="en">

        <head>

          <meta charset="utf-8">

          <meta name="viewport"
                content="width=device-width,initial-scale=1">

          <title>Fitness Performance Report</title>

          <style>

            body {
              margin: 35px;
              color: #111827;
              background: white;
              font-family: Arial,sans-serif;
            }

            h1 {
              font-size: 24px;
            }

            pre {
              font-family: Arial,sans-serif;
              font-size: 12px;
              line-height: 1.6;
              white-space: pre-wrap;
              overflow-wrap: anywhere;
            }

            button {
              padding: 12px 20px;
              margin-bottom: 20px;
            }

            @media print {
              button {
                display: none;
              }

              body {
                margin: 0;
              }
            }

          </style>

        </head>

        <body>

          <button onclick="window.print()">
            Print / Save as PDF
          </button>

          <pre>${esc(content)}</pre>

        </body>

        </html>
      `);

      printWindow.document.close();

    } catch (error) {
      printWindow.close();

      console.error(error);

      notify("Unable to prepare printable report.");
    }
  };

  /* CHATGPT ANALYSIS PROMPT */

  function analysisPrompt() {
    return [
      "Analyze my attached Fitness Tracker performance report.",
      "",
      "My primary goal is body recomposition: increasing strength, reducing body fat, and maintaining athleticism and running ability.",
      "",
      "Please evaluate:",
      "",
      "1. Overall progress against my original fitness profile.",
      "2. Strength improvements by exercise, including estimated one-rep maximums, training volume, and RIR.",
      "3. Running performance, pace, endurance, and training consistency.",
      "4. Bodyweight trends and body measurements. Do not assume that weight changes alone represent fat loss or muscle gain.",
      "5. Calorie and macronutrient intake relative to my goals.",
      "6. Morning mobility and nightly stretching consistency.",
      "7. Creatine and vitamin adherence.",
      "8. Independent workouts and overall training workload.",
      "9. Weekly assessments, challenges, pain reports, and potential adjustments.",
      "10. Missing data, unreliable estimates, and limitations in the report.",
      "",
      "Identify what is working, what needs improvement, and whether my current calorie and macro targets should change.",
      "",
      "Recommend my next training block using the recorded results. Prioritize sustainable progression and balance lifting with running.",
      "",
      "Distinguish actual measured results from estimated performance and subjective assessments.",
      "",
      "Do not assume that missing logs mean missed activities.",
      "",
      "Daily recovery assessments are intentionally excluded because recovery is tracked separately.",
      "",
      "Provide specific recommendations, including exercises, sets, repetitions, starting weights, running prescriptions, and nutrition targets where supported by the data."
    ].join("\n");
  }

  window.copyPerformancePrompt =
    async function () {
      const prompt = analysisPrompt();

      try {
        await navigator.clipboard.writeText(
          prompt
        );

        notify("Analysis prompt copied.");

      } catch (error) {
        const input =
          document.createElement("textarea");

        input.value = prompt;

        input.style.position = "fixed";
        input.style.left = "-9999px";

        document.body.appendChild(input);

        input.select();

        let copied = false;

        try {
          copied = document.execCommand("copy");
        } catch (error) {
          copied = false;
        }

        input.remove();

        if (copied) {
          notify("Analysis prompt copied.");
        } else {
          window.prompt(
            "Copy your analysis prompt:",
            prompt
          );
        }
      }
    };

  /* REPORT NAVIGATION */

  window.openPerformanceReport = function () {
    navigate("progress");

    renderPerformanceReport();

    document.getElementById(
      "performanceReport"
    )?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* REPORT INTERFACE */

  function renderPerformanceReport() {
    const container = document.getElementById(
      "performanceReport"
    );

    if (!container) return;

    const range = getReportRange();

    const options = [
      ["program", "12-Week Program"],
      ["all", "Lifetime Report"],
      ["custom", "Custom Dates"]
    ];

    const included = [
      "Strength performance and personal records",
      "Running performance",
      "Independent workout history",
      "Bodyweight and body measurements",
      "Nutrition and hydration",
      "Morning mobility and nightly stretching",
      "Creatine and vitamin consistency",
      "Daily routine adherence and streaks",
      "Weekly program assessments"
    ];

    const sets = filterRecords(
      data.sets,
      range
    ).length;

    const runs = filterRecords(
      data.runs,
      range
    ).length;

    const mobility = filterRecords(
      data.mobilityLogs,
      range
    ).length;

    const workouts = filterRecords(
      data.workoutSessions,
      range
    ).length;

    container.innerHTML = `

      <div class="card report-main-card">

        <div class="report-eyebrow">
          PERFORMANCE REPORT
        </div>

        <h2>Export Your Progress</h2>

        <p class="muted">
          Generate a complete report of your
          fitness progress for personal review
          or analysis with ChatGPT.
        </p>

        <div class="report-period-options">

          ${options.map(([id, label]) => `
            <button

              class="report-period-button
                ${reportPeriod === id
                  ? "report-period-active"
                  : ""}"

              onclick="changeReportPeriod('${id}')">

              ${label}

            </button>
          `).join("")}

        </div>

        ${reportPeriod === "custom" ? `

          <div class="report-grid">

            <div>

              <label>Start date</label>

              <input
                id="reportStartDate"
                type="date"
                max="${today()}"
                value="${esc(range.start)}">

            </div>

            <div>

              <label>End date</label>

              <input
                id="reportEndDate"
                type="date"
                max="${today()}"
                value="${esc(range.end)}">

            </div>

          </div>

          <button
            class="secondary full"
            onclick="applyReportDates()">

            Apply Date Range

          </button>

        ` : ""}

        <div class="report-date-summary">

          <strong>${esc(range.name)}</strong>

          <div class="muted small">

            ${formatDate(range.start)}
            –
            ${formatDate(range.end)}

          </div>

          <div class="muted small">

            ${range.totalDays} elapsed days
            included in report

          </div>

        </div>

        ${range.totalDays === 0 ? `

          <div class="report-warning">

            This reporting period has not
            started yet. Select Lifetime Report
            to export existing activity.

          </div>

        ` : ""}

        <div class="report-grid">

          ${[
            ["Strength sets", sets],
            ["Runs", runs],
            ["Mobility sessions", mobility],
            ["Independent workouts", workouts]
          ].map(([label, value]) => `

            <div class="report-stat">

              <span class="muted small">
                ${label}
              </span>

              <strong>${value}</strong>

            </div>

          `).join("")}

        </div>

        <h3>Included in Your Report</h3>

        <div class="report-included">

          ${included.map(item => `

            <div class="report-included-row">

              <span class="report-check">
                ✓
              </span>

              <span>${esc(item)}</span>

            </div>

          `).join("")}

        </div>

        <label class="report-checkbox">

          <input
            type="checkbox"
            ${includeRawData ? "checked" : ""}
            onchange="toggleReportRawData(this.checked)">

          <span>

            <strong>
              Include individual activity logs
            </strong>

            <small class="muted">

              Recommended for detailed analysis.
              Includes recorded workouts, runs,
              nutrition and routine activity.

            </small>

          </span>

        </label>

        <button
          class="full"
          onclick="exportPerformanceJSON()"
          ${range.totalDays === 0 ? "disabled" : ""}>

          Export JSON for ChatGPT

        </button>

        <button
          class="secondary full"
          onclick="exportPerformanceText()"
          ${range.totalDays === 0 ? "disabled" : ""}>

          Download Readable Report

        </button>

        <button
          class="secondary full"
          onclick="printPerformanceReport()"
          ${range.totalDays === 0 ? "disabled" : ""}>

          Print / Save as PDF

        </button>

        <button
          class="secondary full"
          onclick="copyPerformancePrompt()">

          Copy AI Analysis Prompt

        </button>

        <p class="muted small">

          Your report is generated locally.
          Nothing is automatically uploaded
          or shared.

        </p>

      </div>

      <div class="card">

        <h2>How to Review Your Progress</h2>

        <div class="report-instructions">

          <p>

            <strong>1. Export your report.</strong>

            Select the 12-week program or
            another reporting period.

          </p>

          <p>

            <strong>2. Save the JSON file.</strong>

            Keep it in your iPhone Files app.

          </p>

          <p>

            <strong>3. Upload it to ChatGPT.</strong>

            Attach the file and paste the
            optional AI analysis prompt.

          </p>

          <p>

            <strong>4. Review your next steps.</strong>

            Use the results to adjust your
            training, nutrition and routine.

          </p>

        </div>

        <div class="report-privacy">

          <strong>Performance Report ≠ Backup</strong>

          <p class="muted small">

            This report is designed for analysis.
            To restore the application or move
            all your data to another device,
            use the full data backup in Settings.

          </p>

        </div>

      </div>

    `;
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #performanceReport {
      scroll-margin-top: 20px;
    }

    .report-main-card {
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color: #28523b;
    }

    .report-eyebrow {
      font-size: 11px;
      letter-spacing: 1.2px;
      color: #4ade80;
      font-weight: 700;
      margin-bottom: 8px;
    }

    .report-period-options {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin: 15px 0;
    }

    .report-period-button {
      flex: 1;
      background: #303844;
      color: #cbd5e1;
      border: 1px solid transparent;
      border-radius: 9px;
      font-size: 12px;
      padding: 11px 8px;
      margin: 0;
    }

    .report-period-active {
      background: #254735;
      border-color: #4ade80;
      color: #86efac;
    }

    .report-date-summary {
      padding: 15px;
      background: #11161d;
      border-radius: 12px;
      margin: 15px 0;
    }

    .report-date-summary > div {
      margin-top: 6px;
    }

    .report-grid {
      display: grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap: 10px;
      margin: 15px 0;
    }

    .report-stat {
      background: #11161d;
      border-radius: 11px;
      padding: 13px;
    }

    .report-stat strong {
      display: block;
      color: #4ade80;
      font-size: 23px;
      margin-top: 7px;
    }

    .report-included {
      margin: 15px 0;
    }

    .report-included-row {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      padding: 7px 0;
    }

    .report-check {
      color: #4ade80;
      font-weight: 700;
    }

    .report-checkbox {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      background: #11161d;
      border-radius: 12px;
      padding: 15px;
      margin: 20px 0;
      cursor: pointer;
    }

    .report-checkbox input {
      flex: 0 0 auto;
      width: 20px;
      height: 20px;
      accent-color: #4ade80;
      margin: 2px 0 0;
    }

    .report-checkbox small {
      display: block;
      margin-top: 6px;
      line-height: 1.5;
    }

    .report-warning {
      background: #30271b;
      border: 1px solid #785b28;
      border-radius: 10px;
      padding: 12px;
      color: #fbbf24;
      font-size: 13px;
      margin: 12px 0;
    }

    .report-privacy {
      background: #11161d;
      border: 1px solid #303844;
      border-radius: 12px;
      padding: 15px;
      margin-top: 15px;
    }

    .report-instructions p {
      font-size: 14px;
      line-height: 1.6;
      margin: 14px 0;
    }

    .report-instructions strong {
      display: block;
    }

    #performanceReport input[type="date"] {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      font-size: 14px;
    }

    #performanceReport button:disabled {
      opacity: .45;
      cursor: default;
    }

  `;

  document.head.appendChild(style);

  /* MODULE INSTALLATION */

  function installReport() {
    const progressPage =
      document.getElementById("progress");

    const settingsPage =
      document.getElementById("settings");

    if (
      progressPage &&
      !document.getElementById(
        "performanceReport"
      )
    ) {
      const container =
        document.createElement("div");

      container.id = "performanceReport";

      const anchor =
        document.getElementById(
          "recoveryDashboard"
        ) ||
        document.getElementById(
          "advancedProgress"
        );

      if (anchor) {
        anchor.after(container);
      } else {
        progressPage.appendChild(container);
      }
    }

    if (
      progressPage &&
      !document.getElementById(
        "performanceReportShortcut"
      )
    ) {
      const shortcut =
        document.createElement("div");

      shortcut.id =
        "performanceReportShortcut";

      shortcut.innerHTML = `

        <button
          class="secondary full"
          style="margin-bottom:15px"
          onclick="openPerformanceReport()">

          Export Performance Report

        </button>

      `;

      const anchor =
        document.getElementById(
          "weeklyReviewShortcut"
        ) ||
        progressPage.querySelector("h1");

      if (anchor) {
        anchor.after(shortcut);
      } else {
        progressPage.prepend(shortcut);
      }
    }

    if (
      settingsPage &&
      !document.getElementById(
        "reportSettingsShortcut"
      )
    ) {
      const shortcut =
        document.createElement("div");

      shortcut.id =
        "reportSettingsShortcut";

      shortcut.className = "card";

      shortcut.innerHTML = `

        <h2>Performance Reports</h2>

        <p class="muted small">

          Export your program or lifetime
          fitness data for detailed analysis.

        </p>

        <button
          class="secondary full"
          onclick="openPerformanceReport()">

          Open Performance Reports

        </button>

      `;

      settingsPage.appendChild(shortcut);
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this, args);

      const container =
        document.getElementById(
          "performanceReport"
        );

      if (
        !container?.contains(
          document.activeElement
        )
      ) {
        renderPerformanceReport();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "progress") {
        renderPerformanceReport();
      }
    };

    renderPerformanceReport();
  }

  /* PUBLIC FUNCTIONS */

  window.buildPerformanceReport =
    buildReport;

  window.buildPerformanceTextReport =
    buildTextReport;

  window.getReportRange =
    getReportRange;

  window.renderPerformanceReport =
    renderPerformanceReport;

  window.getPerformanceAnalysisPrompt =
    analysisPrompt;

  installReport();

})();
