
/* Fitness Tracker V7.0 — Comprehensive Performance Report */

(() => {
  "use strict";

  const VERSION = "7.0";

  const BASELINE = {
    age: 30,
    sex: "Male",
    heightInches: 70,
    weight: 162,
    goal: "Body recomposition",
    bench: 150,
    squat: 135,
    deadlift: 150,
    estimatedMileMinutes: 7.5,
    estimatedHalfMarathonMinutes: 150,
    plannedWorkoutsPerWeek: 6,
    plannedRunsPerWeek: 4,
    workoutMinutes: 60,
    calories: 2500,
    protein: 170,
    carbs: 286,
    fat: 75
  };

  const round = (n, d = 1) =>
    Number(Number(n).toFixed(d));

  const numeric = n =>
    n !== null &&
    n !== undefined &&
    n !== "" &&
    Number.isFinite(Number(n));

  const positive = n =>
    numeric(n) && Number(n) > 0;

  const sum = (items, fn) =>
    items.reduce(
      (total, item) => total + fn(item), 0
    );

  const avg = items => {
    const values = items
      .filter(numeric)
      .map(Number);

    return values.length
      ? sum(values, n => n) / values.length
      : null;
  };

  const esc = input => String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const collection = key =>
    Array.isArray(data[key]) ? data[key] : [];

  function addDays(date, days) {
    const d = new Date(date + "T12:00:00");
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  function daysBetween(a, b) {
    return Math.round(
      (
        new Date(b + "T12:00:00") -
        new Date(a + "T12:00:00")
      ) / 86400000
    );
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(
      date + "T12:00:00"
    ).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function signed(n, suffix = "") {
    if (!numeric(n)) return "—";

    return (Number(n) > 0 ? "+" : "") +
      round(n) + suffix;
  }

  function display(n, suffix = "", decimals = 1) {
    return numeric(n)
      ? round(n, decimals) + suffix
      : "—";
  }

  function percent(a, b) {
    return b > 0
      ? round(a / b * 100)
      : null;
  }

  function pace(minutes, miles) {
    if (!positive(minutes) || !positive(miles)) {
      return null;
    }

    const seconds = Math.round(
      minutes / miles * 60
    );

    return Math.floor(seconds / 60) + ":" +
      String(seconds % 60).padStart(2, "0");
  }

  function period() {
    const start =
      data.settings.startDate || today();

    const plannedEnd = addDays(start, 83);

    const end = today() < plannedEnd
      ? today()
      : plannedEnd;

    const elapsedDays = Math.max(
      0,
      Math.min(
        84,
        daysBetween(start, end) + 1
      )
    );

    return {
      start,
      end,
      plannedEnd,
      elapsedDays,
      elapsedWeeks: round(elapsedDays / 7, 2),
      complete: elapsedDays >= 84,
      calendarProgress: percent(elapsedDays, 84)
    };
  }

  function entryDate(entry) {
    return typeof entry === "string"
      ? entry.slice(0, 10)
      : entry?.date;
  }

  function inPeriod(entry, p) {
    const date = entryDate(entry);

    return Boolean(
      date &&
      date >= p.start &&
      date <= p.end
    );
  }

  function entries(key, p) {
    return collection(key)
      .filter(entry => inPeriod(entry, p));
  }

  function sorted(items) {
    return items.slice().sort(
      (a, b) =>
        String(entryDate(a)).localeCompare(
          String(entryDate(b))
        )
    );
  }

  function dailyValues(items, getter) {
    const grouped = {};

    items.forEach(item => {
      const val = getter(item);

      if (!numeric(val)) return;

      const date = entryDate(item);

      if (!grouped[date]) {
        grouped[date] = [];
      }

      grouped[date].push(Number(val));
    });

    return Object.entries(grouped)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, values]) => ({
        date,
        value: round(avg(values), 2)
      }));
  }

  function firstLast(points) {
    if (!points.length) {
      return {
        first: null,
        last: null,
        change: null,
        count: 0
      };
    }

    const first = points[0];
    const last = points[points.length - 1];

    return {
      first,
      last,
      change: round(last.value - first.value, 2),
      count: points.length
    };
  }

  function bodySummary(p) {
    const weights = dailyValues(
      entries("weights", p),
      w => w.weight ?? w.value
    ).filter(w => w.value > 0);

    const startingWeight = Number(
      data.settings.startWeight || BASELINE.weight
    );

    const latest = weights.length
      ? weights[weights.length - 1]
      : null;

    const firstWeek = weights.filter(w =>
      w.date <= addDays(p.start, 6)
    );

    const lastWeek = weights.filter(w =>
      w.date >= addDays(p.end, -6)
    );

    const firstAverage = avg(
      firstWeek.map(w => w.value)
    );

    const lastAverage = avg(
      lastWeek.map(w => w.value)
    );

    const measurementFields = [
      ["waist", "Waist"],
      ["chest", "Chest"],
      ["arm", "Arm"],
      ["arms", "Arms"],
      ["hips", "Hips"],
      ["thigh", "Thigh"],
      ["thighs", "Thighs"],
      ["bodyFat", "Body fat"],
      ["bodyFatPercent", "Body fat percentage"]
    ];

    const measurements = entries(
      "measurements", p
    );

    const trends = measurementFields
      .map(([key, label]) => {
        const points = dailyValues(
          measurements,
          m => m[key]
        ).filter(m => m.value > 0);

        return {
          key,
          label,
          unit: key.startsWith("bodyFat")
            ? "%"
            : "in",
          ...firstLast(points),
          points
        };
      })
      .filter(m => m.count > 0);

    return {
      startingWeight,
      latestWeight: latest?.value ?? null,
      latestWeightDate: latest?.date ?? null,
      changeFromStartingWeight: latest
        ? round(latest.value - startingWeight, 2)
        : null,
      firstSevenDayAverage: firstAverage === null
        ? null
        : round(firstAverage, 2),
      lastSevenDayAverage: lastAverage === null
        ? null
        : round(lastAverage, 2),
      averageWeightChange:
        firstAverage !== null &&
        lastAverage !== null &&
        p.elapsedDays >= 14
          ? round(lastAverage - firstAverage, 2)
          : null,
      firstWeekWeighIns: firstWeek.length,
      lastWeekWeighIns: lastWeek.length,
      totalWeighInDays: weights.length,
      weightHistory: weights,
      measurements: trends
    };
  }

  function exerciseName(s) {
    return String(
      s.exercise || s.name || "Unknown"
    ).trim();
  }

  function weightedSet(s) {
    const unit = String(
      s.unit || "lb"
    ).toLowerCase().trim();

    return positive(s.weight) &&
      positive(s.reps) &&
      [
        "lb", "lbs", "pound", "pounds",
        "kg", "kgs"
      ].includes(unit);
  }

  function weightLbs(s) {
    const unit = String(
      s.unit || "lb"
    ).toLowerCase();

    return Number(s.weight) *
      (["kg", "kgs"].includes(unit)
        ? 2.20462
        : 1);
  }

  function e1rm(s) {
    if (!weightedSet(s)) return null;

    const reps = Number(s.reps);
    const weight = weightLbs(s);

    if (reps < 1 || reps > 12) return null;

    return reps === 1
      ? weight
      : weight * (1 + reps / 30);
  }

  function mainLift(name) {
    const n = name.toLowerCase();

    if (
      /incline|decline|dumbbell|machine|smith|romanian|rdl|front squat|goblet|split squat|trap bar|sumo/.test(n) ||
      /\bdb\b/.test(n)
    ) return null;

    if (
      n === "bench" ||
      n.includes("bench press")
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

  function bestSet(items) {
    const valid = items
      .map(s => ({set: s, max: e1rm(s)}))
      .filter(s => s.max !== null)
      .sort((a, b) => b.max - a.max);

    if (!valid.length) return null;

    const best = valid[0];

    return {
      date: best.set.date,
      exercise: exerciseName(best.set),
      weight: round(weightLbs(best.set), 2),
      reps: Number(best.set.reps),
      estimated1RM: round(best.max, 2)
    };
  }

  function strengthSummary(p) {
    const all = entries("sets", p);
    const sets = all.filter(weightedSet);

    const names = [...new Set(
      sets.map(exerciseName)
    )].sort();

    const exercises = names.map(name => {
      const matching = sorted(
        sets.filter(s =>
          exerciseName(s) === name
        )
      );

      const firstDate = matching[0].date;
      const lastDate =
        matching[matching.length - 1].date;

      const first = bestSet(
        matching.filter(s =>
          s.date === firstDate
        )
      );

      const last = bestSet(
        matching.filter(s =>
          s.date === lastDate
        )
      );

      const best = bestSet(matching);

      return {
        exercise: name,
        sets: matching.length,
        sessions: new Set(
          matching.map(s => s.date)
        ).size,
        totalReps: sum(
          matching, s => Number(s.reps)
        ),
        volumeLbs: round(sum(
          matching,
          s => weightLbs(s) * Number(s.reps)
        )),
        firstSessionBest: first,
        latestSessionBest: last,
        personalBest: best,
        changeInEstimatedMax:
          first && last && firstDate !== lastDate
            ? round(
                last.estimated1RM -
                first.estimated1RM
              )
            : null
      };
    });

    const main = [
      ["bench", "Bench press"],
      ["squat", "Squat"],
      ["deadlift", "Deadlift"]
    ].map(([key, label]) => {
      const matching = sorted(
        sets.filter(s =>
          mainLift(exerciseName(s)) === key
        )
      );

      const best = bestSet(matching);

      const latestDate = matching.length
        ? matching[matching.length - 1].date
        : null;

      const latest = latestDate
        ? bestSet(
            matching.filter(s =>
              s.date === latestDate
            )
          )
        : null;

      const baseline = BASELINE[key];

      return {
        key,
        exercise: label,
        baselineEstimatedMax: baseline,
        latestEstimatedMax:
          latest?.estimated1RM ?? null,
        bestEstimatedMax:
          best?.estimated1RM ?? null,
        bestSet: best,
        latestSet: latest,
        bestChangeLbs: best
          ? round(best.estimated1RM - baseline)
          : null,
        bestChangePercent: best
          ? percent(
              best.estimated1RM - baseline,
              baseline
            )
          : null
      };
    });

    return {
      totalLoggedSets: all.length,
      weightedSets: sets.length,
      totalWeightedReps: sum(
        sets, s => Number(s.reps)
      ),
      totalVolumeLbs: round(sum(
        sets,
        s => weightLbs(s) * Number(s.reps)
      )),
      liftingDays: new Set(
        all.map(s => s.date)
      ).size,
      mainLifts: main,
      exercises
    };
  }

  function runTotals(runs) {
    const miles = sum(
      runs, r => Number(r.miles)
    );

    const minutes = sum(
      runs, r => Number(r.minutes)
    );

    return {
      sessions: runs.length,
      miles: round(miles, 2),
      minutes: round(minutes, 2),
      averagePace: pace(minutes, miles),
      averageHeartRate: avg(
        runs.map(r => r.heartRate)
          .filter(positive)
      ),
      averageRPE: avg(
        runs.map(r => r.rpe)
          .filter(positive)
      )
    };
  }

  function runningSummary(p) {
    const runs = sorted(
      entries("runs", p).filter(r =>
        positive(r.minutes) &&
        positive(r.miles)
      )
    );

    const types = [...new Set(
      runs.map(r => r.type || "Other")
    )].sort();

    const byType = types.map(type => {
      const matching = runs.filter(r =>
        (r.type || "Other") === type
      );

      const first = matching[0];
      const last = matching[matching.length - 1];

      return {
        type,
        ...runTotals(matching),
        firstRun: {
          date: first.date,
          minutes: first.minutes,
          miles: first.miles,
          pace: pace(first.minutes, first.miles),
          heartRate: first.heartRate ?? null,
          rpe: first.rpe ?? null
        },
        latestRun: {
          date: last.date,
          minutes: last.minutes,
          miles: last.miles,
          pace: pace(last.minutes, last.miles),
          heartRate: last.heartRate ?? null,
          rpe: last.rpe ?? null
        }
      };
    });

    return {
      ...runTotals(runs),
      guidedRuns: runs.filter(r => r.guided).length,
      runningDays: new Set(
        runs.map(r => r.date)
      ).size,
      byType
    };
  }

  function nutritionSummary(p) {
    const foods = entries("foods", p);

    const dates = [...new Set(
      foods.map(f => f.date)
    )].sort();

    const targets = {
      calories: Number(
        data.settings.calories || BASELINE.calories
      ),
      protein: Number(
        data.settings.protein || BASELINE.protein
      ),
      carbs: Number(
        data.settings.carbs || BASELINE.carbs
      ),
      fat: Number(
        data.settings.fat || BASELINE.fat
      )
    };

    const daily = dates.map(date => {
      const matching = foods.filter(
        f => f.date === date
      );

      return {
        date,
        calories: round(sum(
          matching,
          f => Number(f.calories ?? f.kcal) || 0
        )),
        protein: round(sum(
          matching,
          f => Number(f.protein) || 0
        )),
        carbs: round(sum(
          matching,
          f => Number(f.carbs) || 0
        )),
        fat: round(sum(
          matching,
          f => Number(f.fat) || 0
        ))
      };
    });

    // Exclude today because the food log
    // may still be incomplete.

    const previousDays = daily.filter(
      d => d.date < today()
    );

    const averages = {};

    Object.keys(targets).forEach(key => {
      const value = avg(
        previousDays.map(d => d[key])
      );

      averages[key] = value === null
        ? null
        : round(value);
    });

    const calorieDays = previousDays.filter(d =>
      d.calories >= targets.calories * 0.9 &&
      d.calories <= targets.calories * 1.1
    ).length;

    const proteinDays = previousDays.filter(d =>
      d.protein >= targets.protein
    ).length;

    const eligibleDays = Math.max(
      0,
      p.elapsedDays - (p.end === today() ? 1 : 0)
    );

    return {
      targets,
      averages,
      foodEntries: foods.length,
      loggedDays: daily.length,
      analyzedDays: previousDays.length,
      eligibleDays,
      loggingPercent: percent(
        previousDays.length,
        eligibleDays
      ),
      calorieTargetDays: calorieDays,
      calorieAdherencePercent: percent(
        calorieDays,
        previousDays.length
      ),
      proteinTargetDays: proteinDays,
      proteinAdherencePercent: percent(
        proteinDays,
        previousDays.length
      ),
      dailyTotals: daily,
      notes: [
        "Unlogged days are not counted as zero.",
        "Logged days may contain incomplete meals.",
        "Today is excluded from adherence averages.",
        "Current targets are applied retrospectively."
      ]
    };
  }

  function consistencySummary(p) {
    const completed = new Set(
      entries("completed", p)
        .map(entryDate)
    );

    const runs = new Set(
      entries("runs", p)
        .filter(r =>
          positive(r.minutes) &&
          positive(r.miles)
        )
        .map(r => r.date)
    );

    const plannedWorkouts = [];
    const plannedRuns = [];

    // Exclude today's incomplete schedule
    // from adherence calculations.

    const cutoff = p.end === today()
      ? addDays(p.end, -1)
      : p.end;

    for (
      let i = 0;
      i < p.elapsedDays;
      i++
    ) {
      const date = addDays(p.start, i);

      if (date > cutoff) break;

      const day = new Date(
        date + "T12:00:00"
      ).getDay();

      if (day !== 0) {
        plannedWorkouts.push(date);
      }

      if ([1, 3, 5, 6].includes(day)) {
        plannedRuns.push(date);
      }
    }

    const workoutsDone = plannedWorkouts.filter(
      d => completed.has(d)
    ).length;

    const runsDone = plannedRuns.filter(
      d => runs.has(d)
    ).length;

    return {
      plannedWorkouts: plannedWorkouts.length,
      completedScheduledWorkouts: workoutsDone,
      workoutAdherencePercent: percent(
        workoutsDone,
        plannedWorkouts.length
      ),
      plannedRuns: plannedRuns.length,
      completedScheduledRunDays: runsDone,
      runningAdherencePercent: percent(
        runsDone,
        plannedRuns.length
      ),
      allMarkedWorkoutDays: completed.size,
      notes: [
        "Monday through Saturday are training days.",
        "Monday, Wednesday, Friday and Saturday are running days.",
        "Sunday is optional recovery or recreation.",
        "Rescheduled sessions may not count toward scheduled-day adherence.",
        "Today's schedule is excluded."
      ]
    };
  }

  function recoverySummary(p) {
    const logs = sorted(
      entries("recoveryLogs", p)
    );

    const reviews = collection("weeklyReviews")
      .filter(r =>
        Number(r.week) >= 1 &&
        Number(r.week) <= 12
      )
      .slice()
      .sort((a, b) => a.week - b.week);

    const fields = [
      "sleepHours",
      "energy",
      "sleepQuality",
      "soreness",
      "stress",
      "motivation",
      "restingHR",
      "hrv",
      "recoveryScore"
    ];

    const averages = {};

    fields.forEach(key => {
      const val = avg(
        logs.map(l => l[key])
      );

      averages[key] = val === null
        ? null
        : round(val, 2);
    });

    return {
      dailyCheckIns: logs.length,
      weeklyAssessments: reviews.length,
      averages,
      lowRecoveryDays: logs.filter(l =>
        numeric(l.recoveryScore) &&
        Number(l.recoveryScore) < 60
      ).length,
      highRecoveryDays: logs.filter(l =>
        numeric(l.recoveryScore) &&
        Number(l.recoveryScore) >= 80
      ).length,
      weeklyReviews: reviews,
      notes: [
        "Recovery scores are subjective wellness heuristics.",
        "Optional HR and HRV values are manually entered.",
        "Weekly reviews are identified by program week."
      ]
    };
  }

  function hydrationSummary(p) {
    const water = data.water || {};

    const daily = Object.entries(water)
      .filter(([date]) =>
        date >= p.start &&
        date <= p.end
      )
      .map(([date, amount]) => ({
        date,
        ounces: numeric(amount)
          ? Number(amount)
          : Number(
              amount?.ounces ?? amount?.oz
            )
      }))
      .filter(w =>
        numeric(w.ounces) && w.ounces >= 0
      )
      .sort((a, b) =>
        a.date.localeCompare(b.date)
      );

    const target = Number(
      data.waterGoal ||
      data.settings.waterGoal ||
      100
    );

    const previousDays = daily.filter(
      d => d.date < today()
    );

    const average = avg(
      previousDays.map(d => d.ounces)
    );

    const hit = previousDays.filter(
      d => d.ounces >= target
    ).length;

    return {
      targetOunces: target,
      loggedDays: daily.length,
      averageOunces: average === null
        ? null
        : round(average),
      targetDays: hit,
      adherencePercent: percent(
        hit,
        previousDays.length
      ),
      daily
    };
  }

  function supplementSummary(p) {
    const logs = entries("supplementLogs", p);

    return {
      configuredSupplements:
        data.supplements || [],
      loggedEntries: logs.length,
      loggedDays: new Set(
        logs.map(l => l.date)
      ).size,
      logs
    };
  }

  function weeklyBreakdown(p) {
    const weeks = Math.min(
      12,
      Math.ceil(p.elapsedDays / 7)
    );

    return Array.from(
      {length: weeks},
      (_, i) => {
        const start = addDays(
          p.start, i * 7
        );

        const plannedEnd = addDays(start, 6);

        const end = plannedEnd > p.end
          ? p.end
          : plannedEnd;

        const weekPeriod = {
          start,
          end,
          elapsedDays: daysBetween(start, end) + 1
        };

        const sets = entries(
          "sets", weekPeriod
        ).filter(weightedSet);

        const runs = entries(
          "runs", weekPeriod
        ).filter(r =>
          positive(r.minutes) &&
          positive(r.miles)
        );

        const weights = dailyValues(
          entries("weights", weekPeriod),
          w => w.weight ?? w.value
        ).filter(w => w.value > 0);

        const nutrition =
          nutritionSummary(weekPeriod);

        const recovery =
          recoverySummary(weekPeriod);

        const consistency =
          consistencySummary(weekPeriod);

        return {
          week: i + 1,
          start,
          end,
          weightedSets: sets.length,
          liftingVolumeLbs: round(sum(
            sets,
            s => weightLbs(s) * Number(s.reps)
          )),
          workoutsCompleted:
            consistency.completedScheduledWorkouts,
          workoutsPlanned:
            consistency.plannedWorkouts,
          running: runTotals(runs),
          averageWeight: avg(
            weights.map(w => w.value)
          ),
          averageCalories:
            nutrition.averages.calories,
          averageProtein:
            nutrition.averages.protein,
          nutritionDays:
            nutrition.analyzedDays,
          averageSleep:
            recovery.averages.sleepHours,
          averageRecovery:
            recovery.averages.recoveryScore,
          recoveryDays:
            recovery.dailyCheckIns,
          weeklyAssessment:
            collection("weeklyReviews").find(
              r => Number(r.week) === i + 1
            ) || null
        };
      }
    );
  }

  function qualitySummary(report) {
    const issues = [];

    if (report.body.totalWeighInDays < 2) {
      issues.push(
        "Insufficient weight history to establish a trend."
      );
    }

    if (
      report.body.firstWeekWeighIns < 3 ||
      report.body.lastWeekWeighIns < 3
    ) {
      issues.push(
        "Limited first-week or last-week weigh-ins."
      );
    }

    if (!report.body.measurements.length) {
      issues.push(
        "No body measurements recorded."
      );
    }

    if (!report.strength.weightedSets) {
      issues.push(
        "No weighted lifting sets recorded."
      );
    }

    report.strength.mainLifts.forEach(lift => {
      if (lift.bestEstimatedMax === null) {
        issues.push(
          "No qualifying sets for " + lift.exercise + "."
        );
      }
    });

    if (!report.running.sessions) {
      issues.push(
        "No qualifying running sessions recorded."
      );
    }

    if (
      report.nutrition.loggingPercent === null ||
      report.nutrition.loggingPercent < 70
    ) {
      issues.push(
        "Nutrition logging coverage is limited."
      );
    }

    if (
      report.recovery.dailyCheckIns <
      report.period.elapsedDays / 2
    ) {
      issues.push(
        "Recovery data covers fewer than half of elapsed days."
      );
    }

    if (!report.period.complete) {
      issues.push(
        "This is an interim report; the 12-week period is not finished."
      );
    }

    return {
      issues,
      limitations: [
        "Initial strength benchmarks are self-reported estimates.",
        "Estimated 1RM uses the Epley formula for sets of 1–12 reps.",
        "Lifting volume uses weight as logged without doubling dumbbell weights.",
        "Running pace may include warm-up, recovery and cooldown stages.",
        "Nutrition adherence is based on logged intake, not verified consumption.",
        "Weight changes alone cannot establish fat loss or muscle gain.",
        "Weekly assessment snapshots are separate from regular measurement logs.",
        "Recovery scores are not clinically validated readiness measurements."
      ]
    };
  }

  function buildReport(includeRaw = true) {
    const p = period();

    const report = {
      reportType:
        "12-Week Fitness Performance Analysis",
      reportVersion: VERSION,
      generatedAt: new Date().toISOString(),
      profile: {
        ageAtProgramStart: BASELINE.age,
        sex: BASELINE.sex,
        heightInches: BASELINE.heightInches,
        goal: BASELINE.goal,
        startingActivity: "Mostly sedentary",
        liftingExperience: "Returning lifter",
        runningExperience: "Previous marathon finisher",
        workoutTime: "Morning before breakfast"
      },
      initialBenchmarks: {
        ...BASELINE,
        weight: Number(
          data.settings.startWeight ||
          BASELINE.weight
        )
      },
      period: p,
      currentSettings: {
        ...data.settings
      },
      body: bodySummary(p),
      strength: strengthSummary(p),
      running: runningSummary(p),
      nutrition: nutritionSummary(p),
      consistency: consistencySummary(p),
      recovery: recoverySummary(p),
      hydration: hydrationSummary(p),
      supplements: supplementSummary(p),
      weeklyBreakdown: weeklyBreakdown(p),
      analysisInstructions: [
        "Evaluate body recomposition using weight averages, waist measurements and strength trends together.",
        "Compare estimated strength changes while accounting for exercise selection and repetitions.",
        "Compare similar running workouts rather than treating all pace changes as fitness changes.",
        "Evaluate calorie and protein adherence and identify incomplete logging.",
        "Assess recovery, sleep, soreness, hunger and workout difficulty.",
        "Identify likely limiting factors without overstating causation.",
        "Recommend calorie and macro adjustments only when supported by the data.",
        "Build the next 12-week program around strength, athleticism and body recomposition.",
        "Retain a six-day schedule of approximately 60 minutes per workout unless changes are warranted.",
        "Explain the reasoning behind any proposed adjustments."
      ]
    };

    report.dataQuality = qualitySummary(report);

    if (includeRaw) {
      // Include all original records so that
      // analysis can independently verify
      // the calculated summaries.

      report.rawData = JSON.parse(
        JSON.stringify(data)
      );
    }

    return report;
  }

  function metric(label, value, detail = "") {
    return `
      <div class="rp-metric">
        <div class="rp-label">
          ${esc(label)}
        </div>

        <div class="rp-value">
          ${esc(value)}
        </div>

        ${detail
          ? `<div class="rp-detail">
              ${esc(detail)}
            </div>`
          : ""}
      </div>
    `;
  }

  function bar(label, value, detail) {
    const width = numeric(value)
      ? Math.max(0, Math.min(100, value))
      : 0;

    return `
      <div class="rp-bar-row">

        <div class="rp-between">
          <span>${esc(label)}</span>

          <strong>
            ${display(value, "%", 0)}
          </strong>
        </div>

        <div class="rp-track">
          <div class="rp-fill"
            style="width:${width}%">
          </div>
        </div>

        <div class="rp-label">
          ${esc(detail)}
        </div>

      </div>
    `;
  }

  function table(headers, rows) {
    if (!rows.length) {
      return `
        <div class="rp-empty">
          No records available yet.
        </div>
      `;
    }

    return `
      <div class="rp-table-wrap">
        <table class="rp-table">

          <thead>
            <tr>
              ${headers.map(h =>
                `<th>${esc(h)}</th>`
              ).join("")}
            </tr>
          </thead>

          <tbody>
            ${rows.map(row => `
              <tr>
                ${row.map(cell =>
                  `<td>${esc(cell)}</td>`
                ).join("")}
              </tr>
            `).join("")}
          </tbody>

        </table>
      </div>
    `;
  }

  function strengthBars(report) {
    const lifts = report.strength.mainLifts;

    const max = Math.max(
      1,
      ...lifts.flatMap(l => [
        l.baselineEstimatedMax,
        l.bestEstimatedMax || 0
      ])
    );

    return lifts.map(lift => `
      <div class="rp-lift">

        <div class="rp-between">
          <strong>${esc(lift.exercise)}</strong>

          <span class="rp-detail">
            ${signed(
              lift.bestChangePercent, "%"
            )}
          </span>
        </div>

        <div class="rp-lift-track">
          <div class="rp-lift-start"
            style="width:${
              lift.baselineEstimatedMax / max * 100
            }%">
            ${lift.baselineEstimatedMax} lbs
          </div>
        </div>

        <div class="rp-lift-track">
          ${lift.bestEstimatedMax !== null
            ? `
              <div class="rp-lift-best"
                style="width:${
                  lift.bestEstimatedMax / max * 100
                }%">
                ${round(lift.bestEstimatedMax)} lbs
              </div>
            `
            : `<span class="rp-label">
                No qualifying sets
              </span>`}
        </div>

      </div>
    `).join("");
  }

  function reportHTML(r) {
    const b = r.body;
    const s = r.strength;
    const n = r.nutrition;
    const run = r.running;
    const c = r.consistency;
    const rec = r.recovery;

    return `
      <div class="card rp-hero">

        <div class="rp-label">
          ${r.period.complete
            ? "FINAL PERFORMANCE REPORT"
            : "INTERIM PERFORMANCE REPORT"}
        </div>

        <h2>Your 12-Week Program</h2>

        <p class="rp-label">
          ${esc(formatDate(r.period.start))}
          –
          ${esc(formatDate(r.period.plannedEnd))}
        </p>

        ${bar(
          "Calendar progress",
          r.period.calendarProgress,
          r.period.elapsedDays + " of 84 days elapsed"
        )}

        <div class="rp-grid">
          ${metric(
            "Current weight",
            display(b.latestWeight, " lbs"),
            signed(
              b.changeFromStartingWeight,
              " lbs from start"
            )
          )}

          ${metric(
            "Workouts completed",
            c.allMarkedWorkoutDays
          )}

          ${metric(
            "Weighted sets",
            s.weightedSets
          )}

          ${metric(
            "Running distance",
            display(run.miles, " mi", 2)
          )}
        </div>

      </div>

      <div class="card">

        <h2>Body Recomposition</h2>

        <div class="rp-grid">
          ${metric(
            "Starting weight",
            display(b.startingWeight, " lbs")
          )}

          ${metric(
            "Latest weight",
            display(b.latestWeight, " lbs")
          )}

          ${metric(
            "First-week average",
            display(b.firstSevenDayAverage, " lbs"),
            b.firstWeekWeighIns + " weigh-ins"
          )}

          ${metric(
            "Latest 7-day average",
            display(b.lastSevenDayAverage, " lbs"),
            b.lastWeekWeighIns + " weigh-ins"
          )}
        </div>

        <h3>Body Measurements</h3>

        ${table(
          ["Measurement", "First", "Latest", "Change"],
          b.measurements.map(m => [
            m.label,
            display(m.first?.value, " " + m.unit),
            display(m.last?.value, " " + m.unit),
            m.count > 1
              ? signed(m.change, " " + m.unit)
              : "—"
          ])
        )}

        <p class="rp-label">
          Weight alone cannot distinguish fat
          loss from muscle gain. Evaluate these
          results alongside strength and waist
          measurements.
        </p>

      </div>

      <div class="card">

        <h2>Strength Transformation</h2>

        <div class="rp-legend">
          <span>
            <i style="background:#94a3b8"></i>
            Initial estimate
          </span>

          <span>
            <i style="background:#4ade80"></i>
            Best estimated maximum
          </span>
        </div>

        ${strengthBars(r)}

        <div class="rp-grid">
          ${metric(
            "Lifting volume",
            Math.round(s.totalVolumeLbs)
              .toLocaleString() + " lbs"
          )}

          ${metric(
            "Weighted repetitions",
            s.totalWeightedReps.toLocaleString()
          )}
        </div>

        <h3>Individual Exercise Results</h3>

        ${table(
          ["Exercise", "Sets", "First e1RM", "Best e1RM"],
          s.exercises.map(e => [
            e.exercise,
            e.sets,
            display(
              e.firstSessionBest?.estimated1RM,
              " lbs"
            ),
            display(
              e.personalBest?.estimated1RM,
              " lbs"
            )
          ])
        )}

        <p class="rp-label">
          Estimated maximums are calculated
          from qualifying working sets.
          They are not tested one-rep maximums.
        </p>

      </div>

      <div class="card">

        <h2>Running Performance</h2>

        <div class="rp-grid">
          ${metric(
            "Total mileage",
            display(run.miles, " mi", 2)
          )}

          ${metric(
            "Average pace",
            run.averagePace
              ? run.averagePace + "/mi"
              : "—"
          )}

          ${metric(
            "Running sessions",
            run.sessions
          )}

          ${metric(
            "Running time",
            display(run.minutes / 60, " hrs")
          )}
        </div>

        <h3>Performance by Workout Type</h3>

        ${table(
          ["Type", "Runs", "Miles", "Avg pace"],
          run.byType.map(t => [
            t.type,
            t.sessions,
            display(t.miles, "", 2),
            t.averagePace || "—"
          ])
        )}

        <h3>First vs Latest Run</h3>

        ${table(
          ["Type", "First pace", "Latest pace"],
          run.byType.map(t => [
            t.type,
            t.firstRun.pace || "—",
            t.latestRun.pace || "—"
          ])
        )}

        <p class="rp-label">
          Compare equivalent workouts,
          distances and effort levels.
          Faster overall pace is not always
          the objective of an easy run.
        </p>

      </div>

      <div class="card">

        <h2>Nutrition & Consistency</h2>

        <div class="rp-grid">
          ${metric(
            "Average calories",
            display(n.averages.calories, " kcal", 0),
            "Target: " + n.targets.calories
          )}

          ${metric(
            "Average protein",
            display(n.averages.protein, "g"),
            "Target: " + n.targets.protein + "g"
          )}

          ${metric(
            "Average carbs",
            display(n.averages.carbs, "g"),
            "Target: " + n.targets.carbs + "g"
          )}

          ${metric(
            "Average fat",
            display(n.averages.fat, "g"),
            "Target: " + n.targets.fat + "g"
          )}
        </div>

        ${bar(
          "Workout consistency",
          c.workoutAdherencePercent,
          c.completedScheduledWorkouts +
          " of " + c.plannedWorkouts +
          " scheduled workouts"
        )}

        ${bar(
          "Running consistency",
          c.runningAdherencePercent,
          c.completedScheduledRunDays +
          " of " + c.plannedRuns +
          " scheduled running days"
        )}

        ${bar(
          "Nutrition logging",
          n.loggingPercent,
          n.analyzedDays +
          " of " + n.eligibleDays +
          " eligible days"
        )}

        ${bar(
          "Calorie adherence",
          n.calorieAdherencePercent,
          "Logged days within 10% of target"
        )}

        ${bar(
          "Protein adherence",
          n.proteinAdherencePercent,
          "Logged days reaching protein target"
        )}

        <p class="rp-label">
          Adherence excludes today.
          Nutrition averages use logged days
          only, which may be incomplete.
        </p>

      </div>

      <div class="card">

        <h2>Recovery & Wellness</h2>

        <div class="rp-grid">
          ${metric(
            "Average sleep",
            display(rec.averages.sleepHours, " hrs")
          )}

          ${metric(
            "Average recovery",
            display(
              rec.averages.recoveryScore,
              "/100",
              0
            )
          )}

          ${metric(
            "Average energy",
            display(rec.averages.energy, "/5")
          )}

          ${metric(
            "Average soreness",
            display(rec.averages.soreness, "/5")
          )}

          ${metric(
            "Daily check-ins",
            rec.dailyCheckIns
          )}

          ${metric(
            "Weekly assessments",
            rec.weeklyAssessments + "/12"
          )}

          ${metric(
            "Average resting HR",
            display(rec.averages.restingHR, " bpm")
          )}

          ${metric(
            "Average HRV",
            display(rec.averages.hrv, " ms")
          )}
        </div>

        <h3>Hydration & Supplements</h3>

        <div class="rp-grid">
          ${metric(
            "Average water",
            display(r.hydration.averageOunces, " oz")
          )}

          ${metric(
            "Water target",
            display(r.hydration.targetOunces, " oz")
          )}

          ${metric(
            "Supplement entries",
            r.supplements.loggedEntries
          )}

          ${metric(
            "Supplement logging days",
            r.supplements.loggedDays
          )}
        </div>

      </div>

      <div class="card">

        <h2>Week-by-Week Results</h2>

        ${table(
          [
            "Week",
            "Weight",
            "Volume",
            "Miles",
            "Calories",
            "Protein",
            "Sleep"
          ],
          r.weeklyBreakdown.map(w => [
            "W" + w.week,
            display(w.averageWeight),
            Math.round(
              w.liftingVolumeLbs
            ).toLocaleString(),
            display(w.running.miles),
            display(w.averageCalories, "", 0),
            display(w.averageProtein, "g", 0),
            display(w.averageSleep, "h")
          ])
        )}

        <p class="rp-label">
          Weight and lifting volume are in
          pounds. Missing data is shown as —.
        </p>

      </div>

      <div class="card">

        <h2>Weekly Assessment Notes</h2>

        ${r.recovery.weeklyReviews.length
          ? r.recovery.weeklyReviews.map(w => `
              <div class="rp-review">

                <h3>Week ${esc(w.week)}</h3>

                <div class="rp-label">
                  ${esc(formatDate(w.date))}
                </div>

                ${table(
                  ["Rating", "Score"],
                  [
                    ["Energy", w.energy],
                    ["Sleep quality", w.sleepQuality],
                    ["Soreness", w.soreness],
                    ["Hunger", w.hunger],
                    ["Stress", w.stress],
                    ["Workout difficulty", w.difficulty],
                    ["Motivation", w.motivation],
                    ["Nutrition", w.nutrition]
                  ].map(([label, value]) => [
                    label,
                    display(value, "/5", 0)
                  ])
                )}

                ${w.wins
                  ? `<p><strong>Wins:</strong>
                      ${esc(w.wins)}</p>`
                  : ""}

                ${w.challenges
                  ? `<p><strong>Challenges:</strong>
                      ${esc(w.challenges)}</p>`
                  : ""}

                ${w.pain
                  ? `<p><strong>Pain:</strong>
                      ${esc(w.pain)}</p>`
                  : ""}

                ${w.notes
                  ? `<p><strong>Notes:</strong>
                      ${esc(w.notes)}</p>`
                  : ""}

              </div>
            `).join("")
          : `<div class="rp-empty">
              No weekly assessments recorded.
            </div>`}

      </div>

      <div class="card">

        <h2>Data Quality</h2>

        ${r.dataQuality.issues.length
          ? r.dataQuality.issues.map(issue => `
              <div class="rp-warning">
                ${esc(issue)}
              </div>
            `).join("")
          : `<p class="rp-detail">
              No major coverage issues flagged
              by the report's basic checks.
            </p>`}

        <h3>Analysis Limitations</h3>

        ${r.dataQuality.limitations.map(item => `
          <p class="rp-label">
            • ${esc(item)}
          </p>
        `).join("")}

      </div>
    `;
  }

  function readableReport(r) {
    const lines = [];

    const add = (...items) =>
      lines.push(...items);

    add(
      "# 12-WEEK FITNESS PERFORMANCE REPORT",
      "",
      "Generated: " + r.generatedAt,
      "Status: " + (
        r.period.complete
          ? "Final calendar period"
          : "Interim"
      ),
      "Period: " + r.period.start +
        " to " + r.period.end,
      "Elapsed days: " +
        r.period.elapsedDays + "/84",
      "",
      "## PROFILE",
      "Goal: " + r.profile.goal,
      "Age at start: " +
        r.profile.ageAtProgramStart,
      "Height: " +
        r.profile.heightInches + " inches",
      "Starting weight: " +
        r.body.startingWeight + " lbs",
      "",
      "## BODY RECOMPOSITION",
      "Latest weight: " +
        display(r.body.latestWeight, " lbs"),
      "Weight change: " +
        signed(
          r.body.changeFromStartingWeight,
          " lbs"
        ),
      "First-week average: " +
        display(
          r.body.firstSevenDayAverage,
          " lbs"
        ),
      "Last-week average: " +
        display(
          r.body.lastSevenDayAverage,
          " lbs"
        ),
      "Average weight change: " +
        signed(
          r.body.averageWeightChange,
          " lbs"
        ),
      "Weigh-in days: " +
        r.body.totalWeighInDays,
      ""
    );

    r.body.measurements.forEach(m => {
      add(
        m.label + ": " +
        display(m.first?.value, " " + m.unit) +
        " -> " +
        display(m.last?.value, " " + m.unit) +
        " (" +
        (
          m.count > 1
            ? signed(m.change, " " + m.unit)
            : "one measurement"
        ) +
        ")"
      );
    });

    add("", "## STRENGTH");

    r.strength.mainLifts.forEach(l => {
      add(
        l.exercise,
        "  Initial estimated max: " +
          l.baselineEstimatedMax + " lbs",
        "  Latest estimated max: " +
          display(l.latestEstimatedMax, " lbs"),
        "  Best estimated max: " +
          display(l.bestEstimatedMax, " lbs"),
        "  Best change: " +
          signed(l.bestChangeLbs, " lbs") +
          " / " +
          signed(l.bestChangePercent, "%"),
        ""
      );
    });

    add(
      "Total weighted sets: " +
        r.strength.weightedSets,
      "Total lifting volume: " +
        r.strength.totalVolumeLbs + " lbs",
      "",
      "### Individual exercises"
    );

    r.strength.exercises.forEach(e => {
      add(
        e.exercise +
        " | Sets: " + e.sets +
        " | First e1RM: " +
        display(
          e.firstSessionBest?.estimated1RM
        ) +
        " | Latest e1RM: " +
        display(
          e.latestSessionBest?.estimated1RM
        ) +
        " | Best e1RM: " +
        display(
          e.personalBest?.estimated1RM
        )
      );
    });

    add(
      "",
      "## RUNNING",
      "Total runs: " + r.running.sessions,
      "Total miles: " + r.running.miles,
      "Average pace: " +
        (r.running.averagePace || "—"),
      "Total minutes: " + r.running.minutes,
      ""
    );

    r.running.byType.forEach(t => {
      add(
        t.type +
        " | Sessions: " + t.sessions +
        " | Miles: " + t.miles +
        " | First pace: " +
        (t.firstRun.pace || "—") +
        " | Latest pace: " +
        (t.latestRun.pace || "—")
      );
    });

    add("", "## NUTRITION");

    Object.keys(r.nutrition.targets)
      .forEach(key => {
        add(
          key +
          ": Average " +
          display(r.nutrition.averages[key]) +
          " / Target " +
          r.nutrition.targets[key]
        );
      });

    add(
      "Calorie adherence: " +
        display(
          r.nutrition.calorieAdherencePercent,
          "%"
        ),
      "Protein adherence: " +
        display(
          r.nutrition.proteinAdherencePercent,
          "%"
        ),
      "Nutrition logging: " +
        display(r.nutrition.loggingPercent, "%"),
      "",
      "## CONSISTENCY",
      "Workout adherence: " +
        display(
          r.consistency.workoutAdherencePercent,
          "%"
        ),
      "Running adherence: " +
        display(
          r.consistency.runningAdherencePercent,
          "%"
        ),
      "",
      "## RECOVERY"
    );

    Object.entries(r.recovery.averages)
      .forEach(([key, value]) => {
        add(key + ": " + display(value));
      });

    add(
      "",
      "## HYDRATION AND SUPPLEMENTS",
      "Average water: " +
        display(r.hydration.averageOunces, " oz"),
      "Supplement entries: " +
        r.supplements.loggedEntries,
      "",
      "## WEEKLY BREAKDOWN"
    );

    r.weeklyBreakdown.forEach(w => {
      add(
        "Week " + w.week +
        " | Weight: " +
        display(w.averageWeight) +
        " | Lifting volume: " +
        w.liftingVolumeLbs +
        " | Miles: " +
        w.running.miles +
        " | Calories: " +
        display(w.averageCalories) +
        " | Protein: " +
        display(w.averageProtein) +
        " | Sleep: " +
        display(w.averageSleep) +
        " | Recovery: " +
        display(w.averageRecovery)
      );
    });

    add("", "## WEEKLY ASSESSMENTS");

    r.recovery.weeklyReviews.forEach(w => {
      add(
        "",
        "Week " + w.week,
        JSON.stringify(w, null, 2)
      );
    });

    add("", "## DATA QUALITY");

    r.dataQuality.issues.forEach(issue =>
      add("- " + issue)
    );

    r.dataQuality.limitations.forEach(item =>
      add("- " + item)
    );

    add("", "## REQUEST FOR NEXT PROGRAM");

    r.analysisInstructions.forEach(item =>
      add("- " + item)
    );

    return lines.join("\n");
  }

  function downloadFile(content, filename, type) {
    const blob = new Blob(
      [content],
      {type}
    );

    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = filename;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),
      60000
    );

    notify("Report prepared for download");
  }

  function exportAnalysis() {
    const includeRaw =
      $("rpIncludeRaw")?.checked ?? true;

    const report = buildReport(includeRaw);

    downloadFile(
      JSON.stringify(report, null, 2),
      "fitness-analysis-" + today() + ".json",
      "application/json"
    );
  }

  function exportReadable() {
    const report = buildReport(false);

    downloadFile(
      readableReport(report),
      "fitness-report-" + today() + ".txt",
      "text/plain;charset=utf-8"
    );
  }

  function printReport() {
    const report = buildReport(false);

    const printRoot =
      document.createElement("div");

    printRoot.id = "rpPrintRoot";

    printRoot.innerHTML = `
      <h1>12-Week Fitness Performance Report</h1>

      <p>
        Generated ${esc(formatDate(today()))}
      </p>

      ${reportHTML(report)}
    `;

    document.body.appendChild(printRoot);
    document.body.classList.add("rp-printing");

    const cleanup = () => {
      printRoot.remove();

      document.body.classList.remove(
        "rp-printing"
      );

      window.removeEventListener(
        "afterprint", cleanup
      );
    };

    window.addEventListener(
      "afterprint", cleanup
    );

    try {
      window.print();
    } catch (error) {
      cleanup();
      notify("Printing is unavailable");
    }
  }

  async function copyAnalysisPrompt() {
    const prompt = [
      "Attached is my fitness performance report.",
      "",
      "Analyze my progress throughout the program.",
      "My goals are body recomposition, strength and athleticism.",
      "",
      "Evaluate my body measurements, strength progression, running performance, nutrition adherence, recovery and training consistency.",
      "",
      "Identify what worked, what did not work, and any limitations in the data.",
      "",
      "Recommend adjustments to calories, macros, lifting, running and recovery.",
      "",
      "Build my next 12-week program around six approximately one-hour workouts per week."
    ].join("\n");

    try {
      await navigator.clipboard.writeText(prompt);
      notify("Analysis prompt copied");
    } catch (error) {
      window.prompt(
        "Copy this analysis prompt:",
        prompt
      );
    }
  }

  let reportExpanded = false;
  let includeRawData = true;

  function renderReport() {
    const root = $("performanceReport");

    if (!root) return;

    const r = buildReport(false);

    root.innerHTML = `
      <div class="rp-heading">

        <div>
          <div class="rp-label">
            PROGRAM EVALUATION
          </div>

          <h2>Performance Report</h2>
        </div>

        <span class="rp-version">
          V${VERSION}
        </span>

      </div>

      <div class="card rp-hero">

        <div class="rp-label">
          ${r.period.complete
            ? "FINAL REPORT AVAILABLE"
            : "INTERIM REPORT AVAILABLE"}
        </div>

        <h2>
          ${r.period.complete
            ? "Your 12-week results"
            : "Track your transformation"}
        </h2>

        <p class="rp-label">
          Export a complete performance report
          at any time. At the end of week 12,
          upload it to ChatGPT for analysis
          and your next training program.
        </p>

        ${bar(
          "Program calendar",
          r.period.calendarProgress,
          r.period.elapsedDays + " of 84 days"
        )}

        <div class="rp-grid">
          ${metric(
            "Lifting sets",
            r.strength.totalLoggedSets
          )}

          ${metric(
            "Running sessions",
            r.running.sessions
          )}

          ${metric(
            "Nutrition days",
            r.nutrition.loggedDays
          )}

          ${metric(
            "Weekly reviews",
            r.recovery.weeklyAssessments + "/12"
          )}
        </div>

      </div>

      <div class="card">

        <h2>Export Your Results</h2>

        <label class="rp-checkbox">
          <input
            type="checkbox"
            id="rpIncludeRaw"
            ${includeRawData ? "checked" : ""}>

          <span>
            Include complete raw logs
            in the analysis export
          </span>
        </label>

        <p class="rp-label">
          Recommended for deeper analysis.
          Raw logs may include personal notes,
          health metrics and records outside
          the current program.
        </p>

        <button
          type="button"
          class="full"
          id="rpExportJSON">
          Export for ChatGPT Analysis (.json)
        </button>

        <button
          type="button"
          class="secondary full"
          id="rpExportText">
          Export Readable Report (.txt)
        </button>

        <button
          type="button"
          class="secondary full"
          id="rpPrint">
          Print / Save as PDF
        </button>

        <button
          type="button"
          class="secondary full"
          id="rpCopyPrompt">
          Copy ChatGPT Analysis Prompt
        </button>

        <p class="rp-label">
          Reports are generated locally.
          Nothing is uploaded automatically.
          Review your export before sharing it.
        </p>

      </div>

      <button
        type="button"
        class="secondary full"
        id="rpToggleReport">

        ${reportExpanded
          ? "Hide Detailed Performance Report"
          : "View Detailed Performance Report"}

      </button>

      <div id="rpReportDetails"
        style="display:${
          reportExpanded ? "block" : "none"
        };margin-top:15px">

        ${reportExpanded ? reportHTML(r) : ""}

      </div>
    `;

    $("rpIncludeRaw").onchange = e => {
      includeRawData = e.target.checked;
    };

    $("rpExportJSON").onclick = exportAnalysis;
    $("rpExportText").onclick = exportReadable;
    $("rpPrint").onclick = printReport;
    $("rpCopyPrompt").onclick = copyAnalysisPrompt;

    $("rpToggleReport").onclick = () => {
      reportExpanded = !reportExpanded;
      renderReport();
    };
  }

  function openReport() {
    navigate("progress");
    renderReport();

    $("performanceReport")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  const style = document.createElement("style");

  style.textContent = `
    #performanceReport {
      margin:24px 0;
      scroll-margin-top:15px;
    }

    #performanceReport .card {
      margin-bottom:14px;
    }

    #performanceReport h2 {
      margin:0 0 12px;
    }

    #performanceReport h3 {
      font-size:15px;
      margin:22px 0 12px;
    }

    .rp-heading {
      display:flex;
      align-items:center;
      justify-content:space-between;
      margin:20px 0 14px;
    }

    .rp-heading h2 {
      font-size:25px;
      margin:5px 0 0 !important;
    }

    .rp-version {
      color:#9ca3af;
      font-size:11px;
      border:1px solid #303844;
      border-radius:8px;
      padding:5px 8px;
    }

    .rp-hero {
      background:linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color:#28523b;
    }

    .rp-label {
      font-size:11px;
      color:#9ca3af;
      line-height:1.6;
    }

    .rp-grid {
      display:grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap:9px;
      margin:12px 0;
    }

    .rp-metric {
      min-width:0;
      background:#11161d;
      border:1px solid #29323d;
      border-radius:12px;
      padding:13px;
    }

    .rp-value {
      font-size:clamp(18px,5vw,24px);
      font-weight:750;
      margin:6px 0;
      overflow-wrap:anywhere;
      font-variant-numeric:tabular-nums;
    }

    .rp-detail {
      color:#4ade80;
      font-size:11px;
      line-height:1.5;
    }

    .rp-between {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
    }

    .rp-track {
      height:7px;
      background:#303844;
      border-radius:8px;
      overflow:hidden;
      margin:9px 0;
    }

    .rp-fill {
      height:100%;
      background:#4ade80;
      border-radius:8px;
    }

    .rp-bar-row {
      font-size:13px;
      margin:17px 0;
    }

    .rp-bar-row strong {
      color:#4ade80;
    }

    .rp-lift {
      margin:18px 0;
      font-size:13px;
    }

    .rp-lift-track {
      margin:5px 0;
      min-height:21px;
    }

    .rp-lift-start,
    .rp-lift-best {
      min-width:48px;
      max-width:100%;
      box-sizing:border-box;
      border-radius:4px;
      padding:4px 7px;
      color:#102419;
      font-size:11px;
      font-weight:700;
      white-space:nowrap;
    }

    .rp-lift-start {
      background:#94a3b8;
    }

    .rp-lift-best {
      background:#4ade80;
    }

    .rp-legend {
      display:flex;
      flex-wrap:wrap;
      gap:12px;
      font-size:11px;
      color:#cbd5e1;
    }

    .rp-legend span {
      display:flex;
      align-items:center;
      gap:6px;
    }

    .rp-legend i {
      width:8px;
      height:8px;
      border-radius:2px;
      display:inline-block;
    }

    .rp-table-wrap {
      overflow-x:auto;
      -webkit-overflow-scrolling:touch;
      margin:12px 0;
    }

    .rp-table {
      width:100%;
      border-collapse:collapse;
      font-size:12px;
    }

    .rp-table th {
      color:#9ca3af;
      font-size:10px;
      font-weight:600;
      text-align:left;
    }

    .rp-table th,
    .rp-table td {
      padding:10px 8px;
      border-bottom:1px solid #303844;
      vertical-align:top;
    }

    .rp-table td:not(:first-child) {
      white-space:nowrap;
    }

    .rp-empty {
      border:1px dashed #303844;
      border-radius:12px;
      background:#11161d;
      color:#9ca3af;
      font-size:12px;
      text-align:center;
      padding:20px 12px;
    }

    .rp-warning {
      border-left:3px solid #fbbf24;
      background:#29251b;
      border-radius:0 8px 8px 0;
      color:#fcd34d;
      padding:12px;
      margin:10px 0;
      font-size:12px;
      line-height:1.5;
    }

    .rp-review {
      padding:12px 0;
      border-bottom:1px solid #303844;
      font-size:13px;
      line-height:1.6;
      overflow-wrap:anywhere;
    }

    .rp-checkbox {
      display:flex !important;
      align-items:center;
      gap:10px;
      font-size:13px;
      margin:12px 0;
    }

    .rp-checkbox input {
      width:20px !important;
      height:20px;
      flex-shrink:0;
      accent-color:#4ade80;
    }

    #rpExportJSON,
    #rpExportText,
    #rpPrint,
    #rpCopyPrompt {
      margin-top:10px;
      min-height:46px;
    }

    #rpPrintRoot {
      display:none;
    }

    @media print {
      body.rp-printing {
        background:white !important;
        color:black !important;
        margin:0 !important;
        padding:0 !important;
      }

      body.rp-printing > :not(#rpPrintRoot) {
        display:none !important;
      }

      body.rp-printing #rpPrintRoot {
        display:block !important;
        position:static !important;
        width:100% !important;
        color:black !important;
        background:white !important;
        font-family:Arial,sans-serif;
        font-size:11px;
      }

      #rpPrintRoot .card,
      #rpPrintRoot .rp-metric,
      #rpPrintRoot .rp-hero {
        background:white !important;
        color:black !important;
        border:1px solid #ddd !important;
        box-shadow:none !important;
        padding:12px;
        margin:10px 0;
      }

      #rpPrintRoot .rp-metric,
      #rpPrintRoot .rp-lift,
      #rpPrintRoot tr {
        break-inside:avoid;
      }

      #rpPrintRoot h1,
      #rpPrintRoot h2,
      #rpPrintRoot h3 {
        color:black !important;
        break-after:avoid;
      }

      #rpPrintRoot .rp-label,
      #rpPrintRoot .rp-detail,
      #rpPrintRoot .rp-legend {
        color:#444 !important;
      }

      #rpPrintRoot .rp-table-wrap {
        overflow:visible !important;
      }

      #rpPrintRoot .rp-table th,
      #rpPrintRoot .rp-table td {
        white-space:normal !important;
        border-color:#ddd !important;
        color:black !important;
      }

      #rpPrintRoot .rp-warning {
        background:#fff8e6 !important;
        color:#604600 !important;
      }

      #rpPrintRoot .rp-track,
      #rpPrintRoot .rp-fill,
      #rpPrintRoot .rp-lift-start,
      #rpPrintRoot .rp-lift-best {
        print-color-adjust:exact;
        -webkit-print-color-adjust:exact;
      }

      #rpPrintRoot .rp-empty {
        background:white !important;
        color:#555 !important;
      }
    }
  `;

  document.head.appendChild(style);

  const progressPage = $("progress");

  if (!progressPage) {
    console.warn("Performance report anchor not found.");
    return;
  }

  const reportRoot = document.createElement("div");

  reportRoot.id = "performanceReport";

  const recoveryRoot = $("recoveryDashboard");

  if (recoveryRoot) {
    recoveryRoot.after(reportRoot);
  } else {
    progressPage.appendChild(reportRoot);
  }

  // Quick access from the Progress page.

  const shortcut = document.createElement("button");

  shortcut.className = "secondary full";
  shortcut.style.margin = "10px 0";
  shortcut.textContent =
    "12-Week Performance Report";

  shortcut.onclick = openReport;

  const advancedProgress = $("advancedProgress");

  if (advancedProgress) {
    advancedProgress.before(shortcut);
  } else {
    progressPage.prepend(shortcut);
  }

  // Quick access from Settings.

  const settingsPage = $("settings");

  if (settingsPage) {
    const settingsCard =
      document.createElement("div");

    settingsCard.className = "card";

    settingsCard.innerHTML = `
      <h2>Performance Report</h2>

      <p class="muted">
        Export your results for evaluation
        and your next training program.
      </p>

      <button
        type="button"
        class="full"
        id="rpSettingsOpen">
        Open Performance Report
      </button>
    `;

    settingsPage.appendChild(settingsCard);

    $("rpSettingsOpen").onclick = openReport;
  }

  // Preserve existing application functionality.

  const previousRender = render;

  render = function (...args) {
    const result = previousRender.apply(
      this, args
    );

    try {
      renderReport();
    } catch (error) {
      console.error(
        "Performance report error:", error
      );
    }

    return result;
  };

  renderReport();

})();
