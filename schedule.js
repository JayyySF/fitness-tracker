
/* =====================================================
   FITNESS TRACKER V8.3
   Program Schedule & Unified Daily Routine
   ===================================================== */

(function () {
  "use strict";

  const PROGRAM_LENGTH = 84;
  const DAY_MS = 86400000;

  const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
  ];

  const PREPARATION_ITEMS = [
    ["weight", "Record starting bodyweight"],
    ["measurements", "Record starting measurements"],
    ["photos", "Take baseline progress photos"],
    ["nutrition", "Review nutrition targets"],
    ["equipment", "Prepare workout equipment"],
    ["schedule", "Review the training program"],
    ["backup", "Create a fitness data backup"]
  ];

  let lastDate = today();

  /* DATA INITIALIZATION */

  function initializeSchedule() {
    if (
      !data.preparationChecklist ||
      typeof data.preparationChecklist !== "object"
    ) {
      data.preparationChecklist = {};
    }

    if (
      !data.sessionCompletion ||
      typeof data.sessionCompletion !== "object"
    ) {
      data.sessionCompletion = {};
    }

    if (!data.routineTrackingStart) {
      data.routineTrackingStart = today();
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

  function formatDate(date, includeYear = false) {
    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        ...(includeYear ? { year: "numeric" } : {})
      });
  }

  function weekday(date) {
    return new Date(
      date + "T12:00:00"
    ).getDay();
  }

  /* PROGRAM STATUS */

  function programStatus(date = today()) {
    const start = data.settings.startDate;

    const elapsed = Math.floor(
      (dateNumber(date) - dateNumber(start)) /
      DAY_MS
    );

    const before = elapsed < 0;

    const active =
      elapsed >= 0 &&
      elapsed < PROGRAM_LENGTH;

    const finished =
      elapsed >= PROGRAM_LENGTH;

    return {
      start,
      end: addDays(start, PROGRAM_LENGTH - 1),
      elapsed,
      before,
      active,
      finished,
      daysUntil: before ? -elapsed : 0,
      day: before
        ? 0
        : Math.min(PROGRAM_LENGTH, elapsed + 1),
      week: before
        ? 0
        : Math.min(
            12,
            Math.floor(elapsed / 7) + 1
          ),
      percent: Math.max(
        0,
        Math.min(
          100,
          elapsed / PROGRAM_LENGTH * 100
        )
      )
    };
  }

  function isProgramDate(date) {
    return programStatus(date).active;
  }

  /* RUNNING PRESCRIPTIONS */

  function runPrescription(day, week = 1) {
    if (day === 1 || day === 5) {
      return {
        type: "easy",
        name: "Easy Treadmill Run",
        minutes: 15,
        intensity: "Conversational effort",
        speed: "3.5–5.5 mph",
        incline: "0–1%",
        description:
          "Comfortable aerobic running after lifting.",
        stages: [
          { name: "Warm-up walk", minutes: 3 },
          { name: "Easy run", minutes: 10 },
          { name: "Cool-down walk", minutes: 2 }
        ]
      };
    }

    if (day === 3) {
      if ([4, 8, 12].includes(week)) {
        return {
          type: "intervals",
          name: week === 12
            ? "Controlled Assessment Run"
            : "Deload Treadmill Run",
          minutes: 40,
          intensity: "Comfortable aerobic effort",
          speed: "Adjust to comfortable pace",
          incline: "0–1%",
          description:
            "Reduce intensity and focus on controlled running.",
          stages: [
            { name: "Warm-up", minutes: 5 },
            { name: "Easy aerobic run", minutes: 30 },
            { name: "Cool-down", minutes: 5 }
          ]
        };
      }

      let intervalDescription =
        "6 × 2 min hard / 2 min easy";

      if (week >= 5 && week <= 7) {
        intervalDescription =
          "6 × 3 min hard / 1 min easy";
      }

      if (week >= 9 && week <= 11) {
        intervalDescription =
          "4 × 4 min hard / 2 min easy";
      }

      return {
        type: "intervals",
        name: "Treadmill Intervals",
        minutes: 40,
        intensity: "Controlled hard efforts",
        speed: "4.5–7.5 mph starting guidance",
        incline: "0–1%",
        description: intervalDescription,
        stages: [
          { name: "Warm-up walk", minutes: 4 },
          { name: "Warm-up jog", minutes: 4 },
          { name: intervalDescription, minutes: 24 },
          { name: "Cool-down jog", minutes: 4 },
          { name: "Cool-down walk", minutes: 4 }
        ]
      };
    }

    if (day === 6) {
      return {
        type: "zone2",
        name: "Zone 2 Treadmill Run",
        minutes: 40,
        intensity: "Comfortable conversational effort",
        speed: "Adjust to aerobic effort",
        incline: "0–1%",
        description:
          "Build aerobic endurance without excessive fatigue.",
        stages: [
          { name: "Warm-up", minutes: 5 },
          { name: "Zone 2 run", minutes: 30 },
          { name: "Cool-down", minutes: 5 }
        ]
      };
    }

    return null;
  }

  /* PROGRAM COMPLETION */

  function completionFor(date = today()) {
    initializeSchedule();

    return data.sessionCompletion[date] || {};
  }

  function strengthComplete(date = today()) {
    const status = programStatus(date);

    if (!status.active) return false;

    const day = weekday(date);
    const workout = PROGRAM[day];

    if (!workout?.exercises?.length) {
      return false;
    }

    const completion = completionFor(date);

    if (typeof completion.strength === "boolean") {
      return completion.strength;
    }

    return workout.exercises.every(exercise => {
      const required =
        typeof plannedSets === "function"
          ? plannedSets(exercise, status.week)
          : exercise[1];

      const logged = (data.sets || []).filter(set =>
        set.date === date &&
        set.exercise === exercise[0] &&
        set.guided === true &&
        set.officialProgram !== false &&
        Number(set.programDay) === day
      ).length;

      return logged >= required;
    });
  }

  function runningComplete(date = today()) {
    const status = programStatus(date);

    if (!status.active) return false;

    const prescription = runPrescription(
      weekday(date),
      status.week
    );

    if (!prescription) return false;

    const completion = completionFor(date);

    if (typeof completion.running === "boolean") {
      return completion.running;
    }

    return (data.runs || []).some(run =>
      run.date === date &&
      run.officialProgram !== false &&
      String(run.type).toLowerCase() ===
        prescription.type &&
      Number(run.minutes) >=
        prescription.minutes
    );
  }

  window.toggleSessionCompletion = function (type) {
    initializeSchedule();

    if (!["strength", "running"].includes(type)) {
      return;
    }

    const date = today();

    if (!programStatus(date).active) {
      return;
    }

    const day = weekday(date);

    if (
      type === "strength" &&
      !PROGRAM[day]?.exercises?.length
    ) return;

    if (
      type === "running" &&
      !runPrescription(
        day,
        programStatus(date).week
      )
    ) return;

    const original =
      data.sessionCompletion[date]
        ? { ...data.sessionCompletion[date] }
        : null;

    const current = type === "strength"
      ? strengthComplete(date)
      : runningComplete(date);

    data.sessionCompletion[date] = {
      ...completionFor(date),
      [type]: !current
    };

    if (!save()) {
      if (original) {
        data.sessionCompletion[date] = original;
      } else {
        delete data.sessionCompletion[date];
      }

      notify("Unable to update completion.");
      return;
    }

    render();

    notify(
      current
        ? "Completion removed."
        : "Workout marked complete."
    );
  };

  window.clearSessionCompletionOverride = function (type) {
    const date = today();
    const completion = completionFor(date);

    if (!(type in completion)) return;

    const original = { ...completion };

    delete completion[type];

    if (!Object.keys(completion).length) {
      delete data.sessionCompletion[date];
    }

    if (!save()) {
      data.sessionCompletion[date] = original;
      return;
    }

    render();
    notify("Automatic tracking restored.");
  };

  /* PRE-PROGRAM PREPARATION */

  window.togglePreparation = function (key) {
    initializeSchedule();

    if (!PREPARATION_ITEMS.some(
      item => item[0] === key
    )) return;

    const original =
      Boolean(data.preparationChecklist[key]);

    data.preparationChecklist[key] = !original;

    if (!save()) {
      data.preparationChecklist[key] = original;
      return;
    }

    renderSchedule();
  };

  /* NAVIGATION SHORTCUTS */

  function scrollToElement(id) {
    document.getElementById(id)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  }

  window.openScheduledStrength = function () {
    if (!programStatus().active) {
      notify("No active scheduled workout.");
      return;
    }

    navigate("train");

    if (typeof selectProgramDay === "function") {
      selectProgramDay(weekday(today()));
    }

    scrollToElement("guidedWorkout");
  };

  window.previewFirstWorkout = function () {
    navigate("train");

    if (typeof selectProgramDay === "function") {
      selectProgramDay(
        weekday(data.settings.startDate)
      );
    }

    scrollToElement("guidedWorkout");
  };

  window.openScheduledRun = function () {
    const status = programStatus();

    if (!status.active) return;

    const prescription = runPrescription(
      weekday(today()),
      status.week
    );

    if (!prescription) return;

    navigate("train");

    if (typeof window.loadScheduledRun === "function") {
      window.loadScheduledRun(
        prescription.type
      );
    }

    scrollToElement("runningCoach");
  };

  window.openRoutineMobility = function (type) {
    if (typeof window.openMobilityRoutine === "function") {
      window.openMobilityRoutine(type);
    } else {
      notify("Mobility module is unavailable.");
    }
  };

  window.openRoutineSupplement = function (id) {
    if (typeof window.toggleSupplement === "function") {
      window.toggleSupplement(id);
    }
  };

  window.openRoutineWeight = function () {
    navigate("progress");

    const progressPage =
      document.getElementById("progress");

    if (!progressPage) return;

    const inputs = [
      "bodyWeight",
      "bodyweight",
      "weightInput",
      "weightValue",
      "logWeight",
      "weight"
    ];

    let input = inputs
      .map(id => document.getElementById(id))
      .find(element =>
        element &&
        element.tagName === "INPUT" &&
        progressPage.contains(element)
      );

    if (!input) {
      input = Array.from(
        progressPage.querySelectorAll("input")
      ).find(element =>
        /body.?weight|weight.*lbs/i.test(
          element.placeholder || ""
        )
      );
    }

    if (input) {
      input.closest(".card")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

      input.focus({ preventScroll: true });

      return;
    }

    const card = Array.from(
      progressPage.querySelectorAll(".card")
    ).find(element =>
      /log.*weight|record.*weight/i.test(
        element.querySelector("h2,h3")
          ?.textContent || ""
      )
    );

    card?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  };

  window.openRoutineFood = function () {
    navigate("nutrition");
  };

  window.openRoutineIndependent = function () {
    navigate("train");

    if (
      typeof window.startIndependentWorkout ===
      "function"
    ) {
      window.startIndependentWorkout();
    } else {
      scrollToElement("independentWorkouts");
    }
  };

  window.openRoutineRun = function () {
    navigate("train");
    scrollToElement("runningCoach");
  };

  /* DAILY ROUTINE DATA */

  function weightCompleted(date = today()) {
    return (data.weights || []).some(record => {
      const weight = Number(
        record.weight ??
        record.value ??
        record.lbs
      );

      return record.date === date &&
        Number.isFinite(weight) &&
        weight > 0;
    });
  }

  function latestWeight(date = today()) {
    const records = (data.weights || [])
      .filter(record => record.date === date);

    if (!records.length) return null;

    const record = records[records.length - 1];

    const weight = Number(
      record.weight ??
      record.value ??
      record.lbs
    );

    return Number.isFinite(weight) &&
      weight > 0
        ? weight
        : null;
  }

  function mobilityCompleted(type, date) {
    if (
      typeof window.mobilityRoutineCompleted ===
      "function"
    ) {
      return window.mobilityRoutineCompleted(
        type,
        date
      );
    }

    return (data.mobilityLogs || []).some(log =>
      log.type === type &&
      log.date === date &&
      log.completed === true
    );
  }

  function supplementCompleted(id, date) {
    if (
      typeof window.isSupplementCompleted ===
      "function"
    ) {
      return window.isSupplementCompleted(
        id,
        date
      );
    }

    return Array.isArray(
      data.supplementLogs?.[date]
    ) &&
      data.supplementLogs[date].includes(id);
  }

  function dailyRoutineItems(date = today()) {
    const status = programStatus(date);
    const day = weekday(date);

    const weight = latestWeight(date);

    const morning = [
      {
        id: "weight",
        name: "Record Bodyweight",
        description: weight !== null
          ? `${weight} lbs recorded`
          : "Morning weigh-in",
        icon: "⚖",
        completed: weightCompleted(date),
        action: "openRoutineWeight()",
        button: weight !== null ? "View" : "Log"
      },
      {
        id: "morningMobility",
        name: "Morning Mobility",
        description: "10 min · Guided routine",
        icon: "☀",
        completed: mobilityCompleted(
          "morning",
          date
        ),
        action: "openRoutineMobility('morning')",
        button: "Start"
      }
    ];

    const evening = [];

    if (status.active) {
      const workout = PROGRAM[day];

      if (workout?.exercises?.length) {
        morning.push({
          id: "strength",
          name: workout.name,
          description:
            `${workout.exercises.length} exercises` +
            " · Scheduled training",
          icon: "🏋",
          completed: strengthComplete(date),
          action: "openScheduledStrength()",
          button: "Start",
          override: "strength"
        });
      }

      const run = runPrescription(
        day,
        status.week
      );

      if (run) {
        morning.push({
          id: "running",
          name: run.name,
          description:
            `${run.minutes} min · ${run.intensity}`,
          icon: "🏃",
          completed: runningComplete(date),
          action: "openScheduledRun()",
          button: "Start",
          override: "running",
          prescription: run
        });
      }
    }

    const supplements =
      typeof window.getDailySupplements === "function"
        ? window.getDailySupplements()
        : [
            {
              id: "creatine",
              name: "Creatine Monohydrate",
              dose: "5 g",
              timing: "With breakfast",
              period: "morning"
            },
            {
              id: "vitamins",
              name: "Daily Vitamins",
              dose: "Follow product label",
              timing: "With dinner",
              period: "evening"
            }
          ];

    supplements.forEach(supplement => {
      if (!["creatine", "vitamins"].includes(
        supplement.id
      )) return;

      const item = {
        id: supplement.id,
        name: supplement.name,
        description:
          `${supplement.dose} · ${supplement.timing}`,
        icon: supplement.id === "creatine"
          ? "🥄"
          : "💊",
        completed: supplementCompleted(
          supplement.id,
          date
        ),
        manual: true,
        action:
          `openRoutineSupplement('${supplement.id}')`
      };

      if (supplement.period === "evening") {
        evening.push(item);
      } else {
        morning.push(item);
      }
    });

    evening.push({
      id: "nightlyStretching",
      name: "Nightly Stretching",
      description: "12 min · Guided routine",
      icon: "☾",
      completed: mobilityCompleted(
        "evening",
        date
      ),
      action: "openRoutineMobility('evening')",
      button: "Start"
    });

    return { morning, evening };
  }

  function dailyRoutineStats(date = today()) {
    const routine = dailyRoutineItems(date);

    const items = [
      ...routine.morning,
      ...routine.evening
    ];

    const completed = items.filter(
      item => item.completed
    ).length;

    return {
      date,
      total: items.length,
      completed,
      percent: items.length
        ? Math.round(completed / items.length * 100)
        : 0,
      allComplete:
        items.length > 0 &&
        completed === items.length,
      morning: routine.morning,
      evening: routine.evening
    };
  }

  /* PROGRAM STATUS CARDS */

  function preparationHTML(status) {
    const completed = PREPARATION_ITEMS.filter(
      ([key]) => data.preparationChecklist[key]
    ).length;

    return `
      <div class="card routine-program-card">

        <div class="routine-eyebrow">
          UPCOMING PROGRAM
        </div>

        <h2>12-Week Recomposition</h2>

        <div class="routine-countdown">
          ${status.daysUntil}
          <span>
            ${status.daysUntil === 1 ? "day" : "days"}
            until start
          </span>
        </div>

        <p class="muted">
          Starts ${DAY_NAMES[weekday(status.start)]},
          ${formatDate(status.start, true)}
        </p>

        <button class="full"
                onclick="previewFirstWorkout()">
          Preview First Workout
        </button>

        <details style="margin-top:16px">

          <summary>
            Preparation Checklist
            (${completed}/${PREPARATION_ITEMS.length})
          </summary>

          ${PREPARATION_ITEMS.map(([key, label]) => `
            <label class="routine-prep-item">

              <input type="checkbox"
                     ${data.preparationChecklist[key]
                       ? "checked" : ""}
                     onchange="togglePreparation('${key}')">

              <span>${esc(label)}</span>

            </label>
          `).join("")}

        </details>

        <p class="muted small">
          Your daily routines and independent
          training are available now.
        </p>

      </div>
    `;
  }

  function activeProgramHTML(status) {
    const phase =
      typeof trainingPhase === "function"
        ? trainingPhase(status.week)
        : "Training";

    return `
      <div class="card routine-program-card">

        <div class="routine-eyebrow">
          12-WEEK RECOMPOSITION
        </div>

        <div class="routine-row">

          <h2>Week ${status.week} of 12</h2>

          <span class="routine-phase">
            ${esc(phase)}
          </span>

        </div>

        <div class="muted small">
          Day ${status.day} of ${PROGRAM_LENGTH}
        </div>

        <div class="routine-track">
          <div style="width:${status.percent}%"></div>
        </div>

        <div class="routine-row muted small">

          <span>${formatDate(status.start)}</span>

          <span>${formatDate(status.end)}</span>

        </div>

        ${weekday(today()) === 0 ? `
          <p class="muted small">
            Recovery day · Optional recreational
            soccer, walking or complete rest.
          </p>
        ` : ""}

      </div>
    `;
  }

  function completedProgramHTML(status) {
    return `
      <div class="card routine-program-card">

        <div class="routine-eyebrow">
          PROGRAM COMPLETED
        </div>

        <h2>12-Week Recomposition</h2>

        <p class="muted">
          ${formatDate(status.start)} –
          ${formatDate(status.end, true)}
        </p>

        <div class="routine-track">
          <div style="width:100%"></div>
        </div>

        <button class="full"
                onclick="navigate('progress');
                  document.getElementById('performanceReport')
                  ?.scrollIntoView({behavior:'smooth'})">
          Review Program Results
        </button>

        <p class="muted small">
          Continue your daily routines,
          independent workouts and lifetime tracking.
        </p>

      </div>
    `;
  }

  /* ROUTINE ITEM INTERFACE */

  function runDetailsHTML(prescription) {
    if (!prescription) return "";

    return `
      <details class="routine-run-details">

        <summary>View Run Details</summary>

        <div class="routine-run-info">

          <div>
            <span class="muted small">Duration</span>
            <strong>${prescription.minutes} min</strong>
          </div>

          <div>
            <span class="muted small">Speed</span>
            <strong>${esc(prescription.speed)}</strong>
          </div>

          <div>
            <span class="muted small">Incline</span>
            <strong>${esc(prescription.incline)}</strong>
          </div>

        </div>

        <p class="muted small">
          ${esc(prescription.description)}
        </p>

        ${prescription.stages.map(stage => `
          <div class="routine-stage-row">
            <span>${esc(stage.name)}</span>
            <span class="muted small">
              ${stage.minutes} min
            </span>
          </div>
        `).join("")}

      </details>
    `;
  }

  function routineItemHTML(item) {
    const completed = item.completed;

    return `
      <div class="routine-item
        ${completed ? "routine-item-done" : ""}
        ${item.id === "running" ? "routine-running" : ""}">

        <div class="routine-item-main">

          ${item.manual ? `
            <button class="routine-check
                    ${completed ? "checked" : ""}"
                    aria-label="Toggle ${esc(item.name)}"
                    aria-pressed="${completed}"
                    onclick="${item.action}">
              ${completed ? "✓" : ""}
            </button>
          ` : `
            <span class="routine-check
                  ${completed ? "checked" : ""}"
                  aria-label="${
                    completed ? "Completed" : "Pending"
                  }">
              ${completed ? "✓" : ""}
            </span>
          `}

          <div class="routine-item-text">

            <strong>${esc(item.name)}</strong>

            <span class="muted small">
              ${esc(item.description)}
            </span>

          </div>

          ${!item.manual ? `
            <button class="routine-action"
                    onclick="${item.action}">
              ${completed && item.button !== "View"
                ? "View"
                : esc(item.button || "Open")}
            </button>
          ` : ""}

        </div>

        ${item.prescription
          ? runDetailsHTML(item.prescription)
          : ""}

        ${item.override ? `
          <details class="routine-override">

            <summary>Completion Options</summary>

            <button class="secondary full small"
                    onclick="toggleSessionCompletion(
                      '${item.override}'
                    )">
              ${completed
                ? "Mark Incomplete"
                : "Mark Complete Manually"}
            </button>

            ${typeof completionFor()[item.override]
              === "boolean" ? `
                <button class="secondary full small"
                        onclick="clearSessionCompletionOverride(
                          '${item.override}'
                        )">
                  Restore Automatic Tracking
                </button>
              ` : ""}

          </details>
        ` : ""}

      </div>
    `;
  }

  function routineSectionHTML(
    title,
    icon,
    color,
    items
  ) {
    const completed = items.filter(
      item => item.completed
    ).length;

    return `
      <div class="card routine-section"
           style="--routine-accent:${color}">

        <div class="routine-row">

          <div class="routine-section-heading">

            <span class="routine-section-icon">
              ${icon}
            </span>

            <h2>${title}</h2>

          </div>

          <span class="muted small">
            ${completed}/${items.length}
          </span>

        </div>

        ${items.map(routineItemHTML).join("")}

      </div>
    `;
  }

  /* DAILY COMPLETION CARD */

  function routineProgressHTML(stats) {
    return `
      <div class="card routine-progress-card">

        <div class="routine-row">

          <div>
            <h2>Daily Routine</h2>

            <div class="muted small">
              ${stats.completed} of ${stats.total}
              activities completed
            </div>
          </div>

          <strong class="routine-percentage">
            ${stats.percent}%
          </strong>

        </div>

        <div class="routine-track">
          <div style="width:${stats.percent}%"></div>
        </div>

        ${stats.allComplete ? `
          <div class="routine-success">
            ✓ All daily activities completed!
          </div>
        ` : ""}

      </div>
    `;
  }

  /* QUICK ACTIONS */

  function quickActionsHTML() {
    const actions = [
      ["⚖", "Log Weight", "openRoutineWeight()"],
      ["🍴", "Log Food", "openRoutineFood()"],
      ["🏋", "Start Workout", "openRoutineIndependent()"],
      ["🏃", "Start Run", "openRoutineRun()"]
    ];

    return `
      <div class="card">

        <h2>Quick Actions</h2>

        <div class="routine-quick-grid">

          ${actions.map(([icon, label, action]) => `
            <button class="routine-quick-button"
                    onclick="${action}">

              <span>${icon}</span>

              <strong>${label}</strong>

            </button>
          `).join("")}

        </div>

      </div>
    `;
  }

  /* WEEKLY ASSESSMENT REMINDER */

  function weeklyReminderHTML(status) {
    if (
      !status.active ||
      weekday(today()) !== 0
    ) return "";

    const completed = (data.weeklyReviews || [])
      .some(review =>
        Number(review.week) === status.week &&
        (
          !review.programStartDate ||
          review.programStartDate === status.start
        )
      );

    return `
      <div class="card">

        <div class="routine-eyebrow">
          SUNDAY CHECK-IN
        </div>

        <h2>Weekly Review</h2>

        <p class="muted small">
          Review your training, nutrition and
          progress for Week ${status.week}.
        </p>

        <button class="full secondary"
                onclick="navigate('progress');
                  if(typeof window.openWeeklyAssessment
                    === 'function'){
                    window.openWeeklyAssessment();
                  }else{
                    document.getElementById('recoveryDashboard')
                    ?.scrollIntoView({behavior:'smooth'});
                  }">
          ${completed
            ? "View Weekly Review"
            : "Complete Weekly Review"}
        </button>

      </div>
    `;
  }

  /* INDEPENDENT ACTIVITY SUMMARY */

  function independentTodayHTML() {
    const date = today();

    const sessions = (data.workoutSessions || [])
      .filter(workout => workout.date === date);

    const manualSets = (data.sets || [])
      .filter(set =>
        set.date === date &&
        set.guided !== true &&
        !set.sessionId
      );

    const runs = (data.runs || [])
      .filter(run => run.date === date);

    if (
      !sessions.length &&
      !manualSets.length &&
      !runs.length
    ) return "";

    const minutes = sessions.reduce(
      (total, workout) =>
        total +
        Number(workout.durationSeconds || 0) / 60,
      0
    );

    const miles = runs.reduce(
      (total, run) =>
        total + Number(run.miles || 0),
      0
    );

    return `
      <div class="card">

        <h2>Additional Activity Today</h2>

        <div class="routine-activity-grid">

          <div>
            <span class="muted small">
              Independent workouts
            </span>
            <strong>${sessions.length}</strong>
          </div>

          <div>
            <span class="muted small">
              Independent training time
            </span>
            <strong>${Math.round(minutes)} min</strong>
          </div>

          <div>
            <span class="muted small">
              Manual strength sets
            </span>
            <strong>${manualSets.length}</strong>
          </div>

          <div>
            <span class="muted small">
              Total running distance
            </span>
            <strong>${miles.toFixed(2)} mi</strong>
          </div>

        </div>

        <p class="muted small">
          Additional activity contributes to your
          lifetime fitness history without adding
          extra daily routine requirements.
        </p>

      </div>
    `;
  }

  /* TODAY DASHBOARD */

  function renderSchedule() {
    initializeSchedule();

    const container = document.getElementById(
      "scheduleDashboard"
    );

    if (!container) return;

    const status = programStatus();
    const stats = dailyRoutineStats();

    container.innerHTML = `

      <div class="routine-date">
        ${DAY_NAMES[weekday(today())]},
        ${formatDate(today())}
      </div>

      ${status.before
        ? preparationHTML(status)
        : status.active
          ? activeProgramHTML(status)
          : completedProgramHTML(status)}

      ${routineProgressHTML(stats)}

      ${routineSectionHTML(
        "Morning Routine",
        "☀",
        "#fbbf24",
        stats.morning
      )}

      ${routineSectionHTML(
        "Evening Routine",
        "☾",
        "#a78bfa",
        stats.evening
      )}

      ${weeklyReminderHTML(status)}

      ${quickActionsHTML()}

      ${independentTodayHTML()}

    `;

    hideDuplicateTodayCards();

    renderWeeklyRunningSchedule();
  }

  /* WEEKLY RUNNING SCHEDULE */

  function renderWeeklyRunningSchedule() {
    const container = document.getElementById(
      "scheduleWeeklyRunning"
    );

    if (!container) return;

    const status = programStatus();

    if (status.finished) {
      container.innerHTML = "";
      return;
    }

    const week = status.active
      ? status.week
      : 1;

    const days = [1, 2, 3, 4, 5, 6, 0];

    container.innerHTML = `
      <div class="card">

        <div class="routine-eyebrow">
          ${status.before
            ? "PROGRAM PREVIEW"
            : `WEEK ${week} RUNNING`}
        </div>

        <h2>Weekly Running Schedule</h2>

        ${days.map(day => {
          const run = runPrescription(day, week);

          const current =
            status.active &&
            weekday(today()) === day;

          return `
            <div class="routine-week-row
                 ${current ? "routine-current-day" : ""}">

              <strong>${DAY_NAMES[day]}</strong>

              <div style="text-align:right">

                <span class="${
                  run ? "routine-blue" : "muted"
                }">

                  ${run
                    ? esc(run.name)
                    : day === 0
                      ? "Optional activity"
                      : "No scheduled run"}

                </span>

                ${run ? `
                  <div class="muted small">
                    ${run.minutes} min
                  </div>
                ` : ""}

              </div>

            </div>
          `;
        }).join("")}

      </div>
    `;
  }

  /* HIDE DUPLICATE DASHBOARD ELEMENTS */

  function hideDuplicateTodayCards() {
    const todayPage =
      document.getElementById("today");

    if (!todayPage) return;

    [
      "todayNutritionUpgrade",
      "todayRecovery",
      "mobilityToday"
    ].forEach(id => {
      const element =
        document.getElementById(id);

      if (element) {
        element.style.display = "none";
      }
    });

    const oldWorkout =
      document.getElementById("todayWorkout")
        ?.closest(".card");

    if (
      oldWorkout &&
      !oldWorkout.contains(
        document.getElementById("scheduleDashboard")
      )
    ) {
      oldWorkout.style.display = "none";
    }

    /*
      Hide legacy duplicate cards only when their
      headings identify them unambiguously.

      Do not hide nutrition logging, progress
      records, settings or backup reminders.
    */

    Array.from(
      todayPage.querySelectorAll(".card")
    ).forEach(card => {
      if (
        card.closest("#scheduleDashboard") ||
        card.closest("#pwaBackupReminder") ||
        card.closest("#pwaUpdateBanner")
      ) return;

      const heading = card.querySelector(
        "h2,h3"
      )?.textContent.trim().toLowerCase();

      if (!heading) return;

      const duplicateHeadings = [
        "today's workout",
        "today’s workout",
        "daily recovery",
        "daily recovery assessment",
        "daily mobility & stretching",
        "daily supplements",
        "daily meals",
        "daily hydration"
      ];

      if (duplicateHeadings.includes(heading)) {
        card.style.display = "none";
      }
    });
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    #scheduleDashboard {
      scroll-margin-top: 20px;
    }

    .routine-date {
      font-size: 13px;
      color: var(--muted,#94a3b8);
      margin: 8px 0 16px;
    }

    .routine-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .routine-eyebrow {
      color: #4ade80;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.3px;
      margin-bottom: 8px;
    }

    .routine-program-card {
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
      border-color: #28523b;
    }

    .routine-countdown {
      font-size: 52px;
      font-weight: 800;
      color: #4ade80;
      margin: 15px 0;
      line-height: 1;
    }

    .routine-countdown span {
      font-size: 15px;
      font-weight: 500;
      color: #a7b8ad;
      display: block;
      margin-top: 8px;
    }

    .routine-phase {
      font-size: 11px;
      color: #86efac;
      background: #254735;
      padding: 6px 9px;
      border-radius: 7px;
      text-transform: capitalize;
      text-align: center;
    }

    .routine-track {
      background: #303844;
      height: 8px;
      border-radius: 20px;
      overflow: hidden;
      margin: 15px 0;
    }

    .routine-track > div {
      height: 100%;
      border-radius: 20px;
      background: #4ade80;
      transition: width .25s ease;
    }

    .routine-percentage {
      color: #4ade80;
      font-size: 30px;
      font-variant-numeric: tabular-nums;
    }

    .routine-success {
      color: #4ade80;
      font-size: 13px;
      font-weight: 600;
    }

    .routine-section-heading {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .routine-section-heading h2 {
      margin: 0;
    }

    .routine-section-icon {
      color: var(--routine-accent);
      font-size: 26px;
      line-height: 1;
    }

    .routine-item {
      border-bottom: 1px solid
        var(--border,#303844);
      padding: 15px 0;
    }

    .routine-item:last-child {
      border-bottom: none;
      padding-bottom: 4px;
    }

    .routine-item-main {
      display: flex;
      align-items: center;
      gap: 11px;
    }

    .routine-item-text {
      display: flex;
      flex-direction: column;
      gap: 5px;
      flex: 1;
      min-width: 0;
    }

    .routine-item-text strong {
      font-size: 14px;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .routine-item-text .small {
      font-size: 12px;
      line-height: 1.5;
    }

    .routine-check {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 25px;
      height: 25px;
      min-width: 25px;
      padding: 0 !important;
      border-radius: 7px;
      border: 2px solid #64748b;
      color: transparent;
      background: transparent;
      box-sizing: border-box;
      font-size: 16px;
    }

    .routine-check.checked {
      color: #102419;
      background: #4ade80;
      border-color: #4ade80;
    }

    .routine-action {
      background: #303844;
      color: #f1f5f9;
      padding: 10px 12px;
      border: none;
      border-radius: 9px;
      font-size: 12px;
      min-width: 56px;
      margin: 0;
    }

    .routine-item-done .routine-item-text strong {
      color: #86efac;
    }

    .routine-running .routine-action {
      background: #233b56;
      color: #93c5fd;
    }

    .routine-running:not(.routine-item-done)
      .routine-item-text strong {
      color: #93c5fd;
    }

    .routine-run-details,
    .routine-override {
      margin: 10px 0 0 36px;
      font-size: 12px;
      color: var(--muted,#94a3b8);
    }

    .routine-run-details summary,
    .routine-override summary {
      cursor: pointer;
    }

    .routine-run-info {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 12px;
    }

    .routine-run-info > div {
      padding: 10px;
      background: #11161d;
      border-radius: 8px;
    }

    .routine-run-info strong {
      display: block;
      color: #93c5fd;
      margin-top: 5px;
      font-size: 13px;
    }

    .routine-stage-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid #303844;
    }

    .routine-override button {
      margin-top: 10px;
    }

    .routine-prep-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      padding: 10px 0;
    }

    .routine-prep-item input {
      width: 20px !important;
      height: 20px !important;
      flex-shrink: 0;
      accent-color: #4ade80;
      margin: 0;
    }

    .routine-quick-grid,
    .routine-activity-grid {
      display: grid;
      grid-template-columns:
        repeat(2,minmax(0,1fr));
      gap: 10px;
      margin-top: 12px;
    }

    .routine-quick-button {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 85px;
      padding: 15px 8px;
      background: #303844;
      color: #f1f5f9;
      border-radius: 12px;
      border: none;
      margin: 0;
    }

    .routine-quick-button span {
      font-size: 24px;
    }

    .routine-quick-button strong {
      font-size: 13px;
    }

    .routine-activity-grid > div {
      padding: 12px;
      border-radius: 10px;
      background: #11161d;
    }

    .routine-activity-grid strong {
      display: block;
      font-size: 20px;
      color: #4ade80;
      margin-top: 7px;
    }

    .routine-week-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 13px 6px;
      border-bottom: 1px solid #303844;
      font-size: 13px;
    }

    .routine-current-day {
      background: rgba(74,222,128,.07);
      border-radius: 8px;
    }

    .routine-blue {
      color: #93c5fd;
    }

    #todayNutritionUpgrade,
    #todayRecovery,
    #mobilityToday {
      display: none !important;
    }

  `;

  document.head.appendChild(style);

  /* MODULE INSTALLATION */

  function installSchedule() {
    initializeSchedule();

    const todayPage =
      document.getElementById("today");

    const trainPage =
      document.getElementById("train");

    if (
      todayPage &&
      !document.getElementById("scheduleDashboard")
    ) {
      const container =
        document.createElement("div");

      container.id = "scheduleDashboard";

      const oldWorkout =
        document.getElementById("todayWorkout")
          ?.closest(".card");

      if (oldWorkout) {
        oldWorkout.before(container);
        oldWorkout.style.display = "none";
      } else {
        const heading =
          todayPage.querySelector("h1");

        if (heading) {
          heading.after(container);
        } else {
          todayPage.prepend(container);
        }
      }
    }

    if (
      trainPage &&
      !document.getElementById(
        "scheduleWeeklyRunning"
      )
    ) {
      const container =
        document.createElement("div");

      container.id = "scheduleWeeklyRunning";

      const guided =
        document.getElementById("guidedWorkout");

      if (guided) {
        guided.before(container);
      } else {
        trainPage.appendChild(container);
      }
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this, args);

      initializeSchedule();
      renderSchedule();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (
        page === "today" ||
        page === "train"
      ) {
        renderSchedule();
      }
    };

    save();

    renderSchedule();
  }

  /* AUTOMATIC DATE REFRESH */

  function checkDateChange() {
    const currentDate = today();

    if (currentDate === lastDate) return;

    lastDate = currentDate;

    render();
  }

  setInterval(checkDateChange, 30000);

  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "visible") {
        checkDateChange();
        renderSchedule();
      }
    }
  );

  /* SHARED MODULE FUNCTIONS */

  window.programStatus = programStatus;

  window.isProgramDate = isProgramDate;

  window.runPrescription = runPrescription;

  window.strengthComplete = strengthComplete;

  window.runningComplete = runningComplete;

  window.getDailyRoutineItems = dailyRoutineItems;

  window.getDailyRoutineStats = dailyRoutineStats;

  window.renderSchedule = renderSchedule;

  installSchedule();

})();
