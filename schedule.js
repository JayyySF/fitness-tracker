
/* Fitness Tracker — Schedule & Dashboard V8.2 */

(function () {
  "use strict";

  const PROGRAM_LENGTH = 84;
  const DAY_MS = 86400000;

  const DAY_NAMES = [
    "Sunday", "Monday", "Tuesday",
    "Wednesday", "Thursday", "Friday", "Saturday"
  ];

  const PREPARATION = [
    ["weight", "Record starting weight"],
    ["measurements", "Record body measurements"],
    ["photos", "Take baseline progress photos"],
    ["nutrition", "Confirm calorie and macro targets"],
    ["equipment", "Confirm gym equipment"],
    ["schedule", "Review training schedule"],
    ["backup", "Create initial data backup"]
  ];

  /* PROGRAM STATUS */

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
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      });
  }

  function programStatus(date = today()) {
    const start = data.settings.startDate;

    const elapsed = Math.floor(
      (dateNumber(date) - dateNumber(start)) / DAY_MS
    );

    const end = addDays(start, PROGRAM_LENGTH - 1);

    return {
      start,
      end,
      elapsed,
      before: elapsed < 0,
      active: elapsed >= 0 && elapsed < PROGRAM_LENGTH,
      finished: elapsed >= PROGRAM_LENGTH,
      daysUntil: Math.max(0, -elapsed),
      day: Math.max(0, Math.min(84, elapsed + 1)),
      week: elapsed < 0
        ? 0
        : Math.min(12, Math.floor(elapsed / 7) + 1),
      percent: Math.max(
        0,
        Math.min(100, elapsed / PROGRAM_LENGTH * 100)
      )
    };
  }

  function isProgramDate(date) {
    return programStatus(date).active;
  }

  function initializeSchedule() {
    if (!data.preparationChecklist) {
      data.preparationChecklist = {};
    }

    if (!data.sessionCompletion) {
      data.sessionCompletion = {};
    }
  }

  /* DAILY RUN PRESCRIPTIONS */

  function runPrescription(day, week) {
    const deload = week === 4 || week === 8;

    if (day === 1 || day === 5) {
      return {
        type: "easy",
        name: "Easy Run",
        minutes: 15,
        intensity: "Easy",
        speed: "5.5 mph",
        incline: "1% while running",
        description:
          "Maintain a comfortable, conversational pace.",
        stages: [
          ["Warm-up walk", 3],
          ["Easy run", 10],
          ["Cooldown walk", 2]
        ]
      };
    }

    if (day === 3) {
      if (deload || week === 12) {
        return {
          type: "intervals",
          name: deload
            ? "Deload — Easy Run"
            : "Controlled Assessment Run",
          minutes: 40,
          intensity: "Controlled",
          speed: "5.5 mph suggested",
          incline: "1% while running",
          description: deload
            ? "Keep the effort comfortable during your recovery week."
            : "Compare pace, heart rate and effort with your earlier runs.",
          stages: [
            ["Warm-up", 5],
            ["Controlled running", 30],
            ["Cooldown", 5]
          ]
        };
      }

      const rounds = week <= 7 ? 6 : 4;
      const hard = week <= 3 ? 2 : week <= 7 ? 3 : 4;
      const easy = week <= 3 ? 2 : week <= 7 ? 1 : 2;

      return {
        type: "intervals",
        name: "Treadmill Intervals",
        minutes: 40,
        intensity: "Hard / Easy",
        speed: "7.5 mph hard",
        incline: "1% during hard efforts",
        description:
          "Hard efforts should be challenging but controlled. " +
          "Adjust speed to your current fitness.",
        stages: [
          ["Warm-up walk", 4],
          ["Warm-up jog", 4],
          [`${rounds} × ${hard} min hard / ${easy} min easy`, 24],
          ["Cooldown jog", 4],
          ["Cooldown walk", 4]
        ]
      };
    }

    if (day === 6) {
      return {
        type: "zone2",
        name: "Zone 2 Endurance Run",
        minutes: 40,
        intensity: "Zone 2",
        speed: "5.5 mph suggested",
        incline: "1% while running",
        description:
          "Maintain conversational effort. Reduce speed or walk " +
          "if necessary to keep your effort easy.",
        stages: [
          ["Warm-up", 5],
          ["Zone 2 running", 30],
          ["Cooldown", 5]
        ]
      };
    }

    return null;
  }

  /* WORKOUT COMPLETION */

  function completionFor(date = today()) {
    initializeSchedule();

    return data.sessionCompletion[date] || {};
  }

  function strengthComplete(date = today()) {
    const completion = completionFor(date);

    if (completion.strength !== undefined) {
      return completion.strength;
    }

    const status = programStatus(date);

    if (!status.active) return false;

    const day = new Date(date + "T12:00:00").getDay();
    const workout = PROGRAM[day];

    if (!workout || !workout.exercises.length) {
      return false;
    }

    return workout.exercises.every(exercise => {
      const count = data.sets.filter(set =>
        set.date === date &&
        set.exercise === exercise[0] &&
        set.guided === true &&
        set.programDay === day
      ).length;

      return count >= plannedSets(exercise, status.week);
    });
  }

  function runningComplete(date = today()) {
    const completion = completionFor(date);

    if (completion.running !== undefined) {
      return completion.running;
    }

    const status = programStatus(date);

    if (!status.active) return false;

    const day = new Date(date + "T12:00:00").getDay();
    const prescription = runPrescription(day, status.week);

    if (!prescription) return false;

    return data.runs.some(run =>
      run.date === date &&
      String(run.type).toLowerCase() === prescription.type &&
      Number(run.minutes) >= prescription.minutes
    );
  }

  window.toggleSessionCompletion = function (type) {
    if (!programStatus().active) {
      return notify("Your official program is not active.");
    }

    initializeSchedule();

    const date = today();

    const current = type === "strength"
      ? strengthComplete(date)
      : runningComplete(date);

    data.sessionCompletion[date] = {
      ...completionFor(date),
      [type]: !current
    };

    commit(
      current
        ? "Completion status updated"
        : "Session marked complete"
    );
  };

  /* PREPARATION CHECKLIST */

  window.togglePreparation = function (key) {
    initializeSchedule();

    const previous = data.preparationChecklist[key];

    data.preparationChecklist[key] = !previous;

    if (save() === false) {
      data.preparationChecklist[key] = previous;
      return;
    }

    renderSchedule();
  };

  /* NAVIGATION */

  window.openScheduledStrength = function () {
    navigate("train");

    selectProgramDay(new Date().getDay());

    $("guidedWorkout")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  window.previewFirstWorkout = function () {
    const status = programStatus();

    const firstDay = new Date(
      status.start + "T12:00:00"
    ).getDay();

    navigate("train");

    selectProgramDay(firstDay);

    $("guidedWorkout")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  window.openScheduledRun = function () {
    const status = programStatus();

    if (!status.active) {
      return notify("Your official program is not active.");
    }

    const prescription = runPrescription(
      new Date().getDay(),
      status.week
    );

    if (!prescription) {
      return notify("No running scheduled today.");
    }

    navigate("train");

    if (typeof window.loadScheduledRun === "function") {
      window.loadScheduledRun(prescription.type);
    } else {
      const selector = $("coachRunType");

      if (selector && !selector.disabled) {
        selector.value = prescription.type;

        selector.dispatchEvent(
          new Event("change", { bubbles: true })
        );
      }
    }

    $("runningCoach")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  /* PRE-PROGRAM DASHBOARD */

  function preparationDashboard(status) {
    const firstDay = new Date(
      status.start + "T12:00:00"
    ).getDay();

    const firstWorkout = PROGRAM[firstDay];

    const completed = PREPARATION.filter(
      item => data.preparationChecklist[item[0]]
    ).length;

    const percentage =
      completed / PREPARATION.length * 100;

    return `
      <div class="card schedule-countdown">

        <div class="schedule-eyebrow green">
          YOUR PROGRAM STARTS SOON
        </div>

        <div class="schedule-countdown-number">
          ${status.daysUntil}
        </div>

        <h2>
          ${status.daysUntil === 1 ? "Day" : "Days"} to go
        </h2>

        <p class="muted">
          ${formatDate(status.start)}
        </p>

        <div class="schedule-divider"></div>

        <div class="schedule-eyebrow">
          YOUR FIRST WORKOUT
        </div>

        <h2>${firstWorkout.name}</h2>

        <p class="muted">
          ${firstWorkout.run || "Strength training"}
        </p>

        <button class="full secondary"
          onclick="previewFirstWorkout()">
          Preview First Workout
        </button>

      </div>

      <div class="card">

        <div class="row">
          <h2>Pre-Program Preparation</h2>
          <strong class="green">
            ${completed}/${PREPARATION.length}
          </strong>
        </div>

        <div class="schedule-progress">
          <div style="width:${percentage}%"></div>
        </div>

        ${PREPARATION.map(([key, label]) => `
          <label class="schedule-checklist-item">

            <input type="checkbox"
              ${data.preparationChecklist[key] ? "checked" : ""}
              onchange="togglePreparation('${key}')">

            <span class="${
              data.preparationChecklist[key]
                ? "schedule-checked"
                : ""
            }">
              ${label}
            </span>

          </label>
        `).join("")}

        <p class="muted">
          You can log nutrition, recovery and practice workouts
          before your official start date.
        </p>

      </div>
    `;
  }

  /* PROGRAM PROGRESS CARD */

  function programProgressCard(status) {
    return `
      <div class="card">

        <div class="row">
          <strong class="green">
            Week ${status.week} of 12
          </strong>

          <span class="muted">
            ${trainingPhase(status.week)}
          </span>
        </div>

        <div class="schedule-progress">
          <div style="width:${status.percent}%"></div>
        </div>

        <div class="row">
          <span class="muted">
            Day ${status.day} of 84
          </span>

          <span class="muted">
            ${Math.floor(status.percent)}% elapsed
          </span>
        </div>

      </div>
    `;
  }

  /* STRENGTH CARD */

  function strengthCard(day, status) {
    const workout = PROGRAM[day];

    if (!workout.exercises.length) {
      return `
        <div class="card schedule-strength">

          <div class="schedule-eyebrow green">
            TODAY'S STRENGTH TRAINING
          </div>

          <h2>Recovery Day</h2>

          <p class="muted">
            No strength workout scheduled.
            Enjoy your rest or recreational activity.
          </p>

        </div>
      `;
    }

    const complete = strengthComplete();

    const duration =
      day === 1 || day === 5 ? 45 :
      day === 3 || day === 6 ? 20 : 60;

    const sets = workout.exercises.reduce(
      (total, exercise) =>
        total + plannedSets(exercise, status.week),
      0
    );

    return `
      <div class="card schedule-strength">

        <div class="row">

          <div class="schedule-eyebrow green">
            TODAY'S STRENGTH TRAINING
          </div>

          ${complete
            ? '<span class="schedule-complete">✓ Complete</span>'
            : ""}

        </div>

        <h2>${workout.name}</h2>

        <div class="schedule-metrics">

          <div>
            <span>Duration</span>
            <strong>~${duration} min</strong>
          </div>

          <div>
            <span>Exercises</span>
            <strong>${workout.exercises.length}</strong>
          </div>

          <div>
            <span>Working sets</span>
            <strong>${sets}</strong>
          </div>

        </div>

        <button class="full schedule-green-button"
          onclick="openScheduledStrength()">
          ${complete ? "Review Workout" : "Start Strength Workout"}
        </button>

        <button class="full secondary"
          onclick="toggleSessionCompletion('strength')">
          ${complete ? "Undo Completion" : "Mark Strength Complete"}
        </button>

      </div>
    `;
  }

  /* RUNNING CARD */

  function runningCard(day, status) {
    const run = runPrescription(day, status.week);

    if (!run) {
      return `
        <div class="card schedule-running">

          <div class="schedule-eyebrow schedule-blue">
            TODAY'S RUN
          </div>

          <h2>
            ${day === 0
              ? "Optional Recreation"
              : "No Running Scheduled"}
          </h2>

          <p class="muted">
            ${day === 0
              ? "Soccer, walking, stretching or complete rest."
              : "Focus on strength training and recovery today."}
          </p>

        </div>
      `;
    }

    const complete = runningComplete();

    return `
      <div class="card schedule-running">

        <div class="row">

          <div class="schedule-eyebrow schedule-blue">
            TODAY'S RUN
          </div>

          ${complete
            ? '<span class="schedule-complete">✓ Complete</span>'
            : ""}

        </div>

        <h2>${run.name}</h2>

        <div class="schedule-metrics">

          <div>
            <span>Duration</span>
            <strong>${run.minutes} min</strong>
          </div>

          <div>
            <span>Intensity</span>
            <strong>${run.intensity}</strong>
          </div>

          <div>
            <span>Speed</span>
            <strong>${run.speed}</strong>
          </div>

          <div>
            <span>Incline</span>
            <strong>${run.incline}</strong>
          </div>

        </div>

        <div class="schedule-divider"></div>

        <strong>Run Breakdown</strong>

        ${run.stages.map(([name, minutes]) => `
          <div class="schedule-run-stage">

            <div class="row">
              <span>${name}</span>
              <strong>${minutes} min</strong>
            </div>

            <div class="schedule-progress blue">
              <div style="width:${
                minutes / run.minutes * 100
              }%"></div>
            </div>

          </div>
        `).join("")}

        <p class="muted">
          ${run.description}
        </p>

        <button class="full schedule-blue-button"
          onclick="openScheduledRun()">
          ${complete ? "Open Running Coach" : "Start Guided Run"}
        </button>

        <button class="full secondary"
          onclick="toggleSessionCompletion('running')">
          ${complete ? "Undo Completion" : "Mark Run Complete"}
        </button>

      </div>
    `;
  }

  /* WEEKLY RUNNING SCHEDULE */

  function weeklyRunningSchedule(status) {
    const week = status.before ? 1 : status.week;
    const currentDay = new Date().getDay();

    return `
      <div class="card schedule-running">

        <div class="schedule-eyebrow schedule-blue">
          RUNNING PROGRAM
        </div>

        <h2>Weekly Running Schedule</h2>

        <p class="muted">
          Week ${week} · ${trainingPhase(week)}
          ${status.before ? " · Preview" : ""}
        </p>

        ${[1,2,3,4,5,6,0].map(day => {
          const run = runPrescription(day, week);
          const isToday = status.active && day === currentDay;

          return `
            <div class="schedule-week-row
              ${isToday ? "current" : ""}">

              <div>

                <strong>
                  ${DAY_NAMES[day]}
                  ${isToday
                    ? '<span class="schedule-today-label">TODAY</span>'
                    : ""}
                </strong>

                <div class="${run ? "schedule-blue" : "muted"}">
                  ${run
                    ? run.name
                    : day === 0
                      ? "Optional recreation"
                      : "No running"}
                </div>

              </div>

              <strong>
                ${run ? run.minutes + " min" : "—"}
              </strong>

            </div>
          `;
        }).join("")}

      </div>
    `;
  }

  /* COMPLETED PROGRAM */

  function finishedDashboard(status) {
    return `
      <div class="card schedule-countdown">

        <div class="schedule-eyebrow green">
          PROGRAM FINISHED
        </div>

        <div class="schedule-countdown-number">12</div>

        <h2>Weeks Completed</h2>

        <p class="muted">
          Your scheduled training period ended on
          ${formatDate(status.end)}.
        </p>

        <div class="schedule-divider"></div>

        <p>
          Review your strength, running, body composition
          and nutrition results before planning your
          next training cycle.
        </p>

        <button class="full schedule-green-button"
          onclick="navigate('progress')">
          Review My Progress
        </button>

        <p class="muted">
          Your existing records are preserved.
          You can continue logging workouts and nutrition.
        </p>

      </div>
    `;
  }

  /* DASHBOARD RENDERING */

  function renderSchedule() {
    initializeSchedule();

    const status = programStatus();
    const dashboard = $("scheduleDashboard");
    const weekly = $("scheduleWeeklyRunning");

    if (!dashboard || !weekly) return;

    if (status.before) {
      dashboard.innerHTML = preparationDashboard(status);
    } else if (status.finished) {
      dashboard.innerHTML = finishedDashboard(status);
    } else {
      const day = new Date().getDay();

      dashboard.innerHTML =
        programProgressCard(status) +
        strengthCard(day, status) +
        runningCard(day, status);
    }

    weekly.innerHTML = status.finished
      ? ""
      : weeklyRunningSchedule(status);
  }

  /* STYLING */

  const scheduleStyle = document.createElement("style");

  scheduleStyle.textContent = `

    #scheduleDashboard .card,
    #scheduleWeeklyRunning .card {
      margin-bottom: 16px;
    }

    #scheduleDashboard h2,
    #scheduleWeeklyRunning h2 {
      margin-top: 10px;
      margin-bottom: 12px;
    }

    .schedule-eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.2px;
      color: var(--muted, #94a3b8);
    }

    .schedule-blue {
      color: #60a5fa !important;
    }

    .schedule-strength {
      border-top: 3px solid #4ade80 !important;
    }

    .schedule-running {
      border-top: 3px solid #60a5fa !important;
    }

    .schedule-countdown {
      text-align: center;
      border-top: 3px solid #4ade80 !important;
    }

    .schedule-countdown-number {
      font-size: 76px;
      line-height: 1.15;
      font-weight: 800;
      color: #4ade80;
      margin-top: 16px;
    }

    .schedule-divider {
      height: 1px;
      background: var(--border, #303844);
      margin: 18px 0;
    }

    .schedule-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin: 16px 0;
    }

    .schedule-metrics > div {
      background: rgba(148, 163, 184, 0.07);
      border-radius: 10px;
      padding: 12px;
    }

    .schedule-metrics span {
      display: block;
      font-size: 11px;
      color: var(--muted, #94a3b8);
      margin-bottom: 5px;
    }

    .schedule-metrics strong {
      font-size: 16px;
      line-height: 1.4;
    }

    .schedule-progress {
      height: 6px;
      border-radius: 20px;
      background: #303844;
      overflow: hidden;
      margin: 10px 0;
    }

    .schedule-progress > div {
      height: 100%;
      background: #4ade80;
      border-radius: 20px;
      transition: width .25s ease;
    }

    .schedule-progress.blue > div {
      background: #60a5fa;
    }

    .schedule-run-stage {
      margin: 15px 0;
      font-size: 13px;
    }

    .schedule-green-button {
      background: #4ade80 !important;
      color: #102419 !important;
      font-weight: 700;
    }

    .schedule-blue-button {
      background: #60a5fa !important;
      color: #101318 !important;
      font-weight: 700;
    }

    #scheduleDashboard button {
      margin-top: 8px;
    }

    .schedule-complete {
      color: #4ade80;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }

    .schedule-checklist-item {
      display: flex !important;
      align-items: center;
      gap: 12px;
      padding: 13px 0;
      border-bottom: 1px solid var(--border, #303844);
      cursor: pointer;
      font-size: 14px;
    }

    .schedule-checklist-item input {
      width: 20px !important;
      height: 20px !important;
      flex: 0 0 20px;
      accent-color: #4ade80;
      margin: 0;
    }

    .schedule-checked {
      text-decoration: line-through;
      color: var(--muted, #94a3b8);
    }

    .schedule-week-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 14px 10px;
      border-bottom: 1px solid var(--border, #303844);
      font-size: 13px;
    }

    .schedule-week-row:last-child {
      border-bottom: none;
    }

    .schedule-week-row.current {
      background: rgba(96, 165, 250, 0.09);
      border-radius: 10px;
    }

    .schedule-week-row > div > div {
      margin-top: 4px;
      font-size: 12px;
    }

    .schedule-today-label {
      font-size: 9px;
      color: #60a5fa;
      margin-left: 6px;
      letter-spacing: .5px;
    }

  `;

  document.head.appendChild(scheduleStyle);

  /* INITIALIZATION */

  function installSchedule() {
    initializeSchedule();

    const todayPage = $("today");
    const trainPage = $("train");

    if (!todayPage || !trainPage) return;

    const dashboard = document.createElement("div");
    dashboard.id = "scheduleDashboard";

    const oldWorkout = $("todayWorkout")?.closest(".card");

    if (oldWorkout) {
      oldWorkout.before(dashboard);
      oldWorkout.style.display = "none";
    } else {
      todayPage.querySelector("h1")?.after(dashboard);
    }

    const weekly = document.createElement("div");
    weekly.id = "scheduleWeeklyRunning";

    const guided = $("guidedWorkout");

    if (guided) {
      guided.before(weekly);
    } else {
      trainPage.querySelector("h1")?.after(weekly);
    }

    const previousRender = render;

    render = function () {
      previousRender.apply(this, arguments);
      renderSchedule();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);
      renderSchedule();
    };

    document.addEventListener(
      "visibilitychange",
      function () {
        if (!document.hidden) {
          renderSchedule();
        }
      }
    );

    let lastDate = today();

    setInterval(function () {
      const currentDate = today();

      if (currentDate !== lastDate) {
        lastDate = currentDate;
        renderSchedule();
      }
    }, 30000);

    renderSchedule();
  }

  /* SHARED FUNCTIONS FOR OTHER MODULES */

  window.programStatus = programStatus;
  window.isProgramDate = isProgramDate;
  window.runPrescription = runPrescription;
  window.strengthComplete = strengthComplete;
  window.runningComplete = runningComplete;
  window.renderSchedule = renderSchedule;

  installSchedule();

})();
