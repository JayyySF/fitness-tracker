
/* Fitness Tracker — Guided Running Coach V8.2 */

(function () {
  "use strict";

  let runState = null;
  let timer = null;
  let wakeLock = null;
  let audioContext = null;

  const RUN_TYPES = {
    easy: "Easy Run",
    intervals: "Treadmill Intervals",
    zone2: "Zone 2 Endurance Run",
    tempo: "Tempo Run"
  };

  function stage(name, minutes, speed, incline, intensity) {
    return {
      name,
      seconds: minutes * 60,
      speed,
      incline,
      intensity
    };
  }

  /* RUN PRESCRIPTIONS */

  function buildRun(type, week) {
    if (type === "easy") {
      return [
        stage("Warm-up Walk", 3, 3.5, 0, "warmup"),
        stage("Easy Run", 10, 5.5, 1, "easy"),
        stage("Cooldown Walk", 2, 3.5, 0, "cooldown")
      ];
    }

    if (type === "zone2") {
      return [
        stage("Warm-up Walk", 5, 3.5, 0, "warmup"),
        stage("Zone 2 Run", 30, 5.5, 1, "easy"),
        stage("Cooldown Walk", 5, 3.5, 0, "cooldown")
      ];
    }

    if (type === "tempo") {
      return [
        stage("Warm-up Jog", 8, 5.0, 1, "warmup"),
        stage("Tempo Run", 20, 6.5, 1, "hard"),
        stage("Easy Jog", 7, 5.0, 1, "easy"),
        stage("Cooldown Walk", 5, 3.5, 0, "cooldown")
      ];
    }

    if (week === 4 || week === 8 || week === 12) {
      return [
        stage("Warm-up Walk", 5, 3.5, 0, "warmup"),
        stage(
          week === 12 ? "Controlled Assessment" : "Deload Run",
          30, 5.5, 1, "easy"
        ),
        stage("Cooldown Walk", 5, 3.5, 0, "cooldown")
      ];
    }

    const rounds = week <= 7 ? 6 : 4;
    const hardMinutes = week <= 3 ? 2 : week <= 7 ? 3 : 4;
    const easyMinutes = week <= 3 ? 2 : week <= 7 ? 1 : 2;

    const stages = [
      stage("Warm-up Walk", 4, 3.5, 0, "warmup"),
      stage("Warm-up Jog", 4, 5.0, 1, "warmup")
    ];

    for (let i = 1; i <= rounds; i++) {
      stages.push(
        stage(
          `Interval ${i} of ${rounds}`,
          hardMinutes, 7.5, 1, "hard"
        )
      );

      stages.push(
        stage(
          `Recovery ${i} of ${rounds}`,
          easyMinutes, 4.5, 0, "easy"
        )
      );
    }

    stages.push(
      stage("Cooldown Jog", 4, 5.0, 0, "cooldown"),
      stage("Cooldown Walk", 4, 3.5, 0, "cooldown")
    );

    return stages;
  }

  /* SCHEDULE INTEGRATION */

  function currentProgramStatus() {
    if (typeof window.programStatus === "function") {
      return window.programStatus();
    }

    const date = today();
    const start = data.settings.startDate;

    const elapsed = Math.floor(
      (Date.parse(date) - Date.parse(start)) / 86400000
    );

    return {
      active: elapsed >= 0 && elapsed < 84,
      before: elapsed < 0,
      finished: elapsed >= 84,
      week: Math.max(
        1,
        Math.min(12, Math.floor(elapsed / 7) + 1)
      )
    };
  }

  function scheduledRun() {
    const status = currentProgramStatus();

    if (!status.active) return null;

    const day = new Date().getDay();

    if (typeof window.runPrescription === "function") {
      return window.runPrescription(day, status.week);
    }

    if (day === 1 || day === 5) {
      return { type: "easy", name: "Easy Run", minutes: 15 };
    }

    if (day === 3) {
      return {
        type: "intervals",
        name: "Treadmill Intervals",
        minutes: 40
      };
    }

    if (day === 6) {
      return {
        type: "zone2",
        name: "Zone 2 Endurance Run",
        minutes: 40
      };
    }

    return null;
  }

  function defaultRunType() {
    return scheduledRun()?.type || "easy";
  }

  function runName(type, week) {
    if (type === "intervals") {
      if (week === 4 || week === 8) {
        return "Deload — Easy Run";
      }

      if (week === 12) {
        return "Controlled Assessment Run";
      }
    }

    return RUN_TYPES[type] || "Custom Run";
  }

  /* FORMATTING */

  function formatTime(seconds) {
    seconds = Math.max(0, Math.ceil(seconds));

    const minutes = String(
      Math.floor(seconds / 60)
    ).padStart(2, "0");

    const remaining = String(
      seconds % 60
    ).padStart(2, "0");

    return `${minutes}:${remaining}`;
  }

  function currentStage() {
    return runState?.stages[runState.index];
  }

  function currentSpeed() {
    if (!currentStage()) return 0;

    return Math.max(
      0,
      Math.round(
        (currentStage().speed + runState.speedOffset) * 10
      ) / 10
    );
  }

  /* AUDIO AND SCREEN WAKE LOCK */

  function enableAudio() {
    try {
      const AudioClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioClass) return;

      if (!audioContext) {
        audioContext = new AudioClass();
      }

      if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
    } catch (_) {}
  }

  function playCue() {
    try {
      if (audioContext &&
          audioContext.state === "running") {

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.frequency.value = 850;
        gain.gain.value = 0.12;

        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.2);
      }

      if (navigator.vibrate) {
        navigator.vibrate([150, 80, 150]);
      }
    } catch (_) {}
  }

  async function acquireWakeLock() {
    try {
      if (
        navigator.wakeLock &&
        !document.hidden &&
        runState?.running
      ) {
        const lock = await navigator.wakeLock.request("screen");

        if (runState?.running) {
          wakeLock = lock;
        } else {
          await lock.release();
        }
      }
    } catch (_) {}
  }

  async function releaseWakeLock() {
    const lock = wakeLock;
    wakeLock = null;

    if (lock) {
      try {
        await lock.release();
      } catch (_) {}
    }
  }

  /* PREPARE RUN */

  function prepareRun(type = defaultRunType()) {
    if (!RUN_TYPES[type]) type = "easy";

    clearInterval(timer);
    releaseWakeLock();

    const status = currentProgramStatus();
    const week = status.before ? 1 : status.week;
    const stages = buildRun(type, week);

    runState = {
      type,
      week,
      date: today(),
      official: status.active,
      stages,
      index: 0,
      remaining: stages[0].seconds,
      elapsed: 0,
      distance: 0,
      stageElapsed: 0,
      stageDistance: 0,
      speedOffset: 0,
      stageLogs: [],
      started: false,
      running: false,
      finished: false,
      lastTick: 0
    };

    renderCoach();
  }

  window.loadScheduledRun = function (type) {
    if (runState?.started && !runState.finished) {
      notify("Your current run is already in progress.");
      return;
    }

    if (runState?.finished) {
      notify("Save or discard your current run first.");
      return;
    }

    prepareRun(type || defaultRunType());
  };

  window.changeCoachRunType = function (type) {
    if (runState?.started) return;

    prepareRun(type);
  };

  /* STAGE LOGGING */

  function recordStage(skipped, action) {
    const s = currentStage();

    if (!s) return;

    runState.stageLogs.push({
      stageIndex: runState.index,
      name: s.name,
      plannedSeconds: s.seconds,
      actualSeconds: Math.round(runState.stageElapsed),
      estimatedMiles: Number(
        runState.stageDistance.toFixed(4)
      ),
      skipped: Boolean(skipped),
      action: action || (skipped ? "skipped" : "completed")
    });
  }

  function resetStage() {
    runState.remaining = currentStage().seconds;
    runState.stageElapsed = 0;
    runState.stageDistance = 0;
    runState.speedOffset = 0;
    runState.lastTick = Date.now();
  }

  function advanceStage(skipped = false) {
    recordStage(skipped);

    if (runState.index >= runState.stages.length - 1) {
      finishRun();
      return;
    }

    runState.index++;
    resetStage();
    playCue();
    renderCoach();
  }

  /* TIMER */

  function tick() {
    if (!runState?.running) return;

    const now = Date.now();

    const delta = Math.max(
      0,
      (now - runState.lastTick) / 1000
    );

    runState.lastTick = now;

    if (delta > 5) {
      pauseRun(false);
      notify("Run paused while the app was inactive.");
      return;
    }

    let remainingDelta = delta;

    while (
      remainingDelta > 0 &&
      runState.running &&
      !runState.finished
    ) {
      const elapsed = Math.min(
        remainingDelta,
        runState.remaining
      );

      const miles =
        currentSpeed() * elapsed / 3600;

      runState.remaining -= elapsed;
      runState.elapsed += elapsed;
      runState.stageElapsed += elapsed;
      runState.distance += miles;
      runState.stageDistance += miles;

      remainingDelta -= elapsed;

      if (runState.remaining <= 0.001) {
        runState.remaining = 0;
        advanceStage(false);
      }
    }

    updateTimerDisplay();
  }

  function pauseRun(update = true) {
    if (!runState?.running) return;

    if (update) tick();

    runState.running = false;

    clearInterval(timer);
    releaseWakeLock();
    renderCoach();
  }

  window.toggleCoachTimer = function () {
    if (!runState || runState.finished) return;

    if (runState.running) {
      pauseRun();
      return;
    }

    enableAudio();

    if (!runState.started) {
      runState.started = true;
      runState.date = today();
      runState.official = currentProgramStatus().active;
    }

    runState.running = true;
    runState.lastTick = Date.now();

    clearInterval(timer);
    timer = setInterval(tick, 200);

    acquireWakeLock();
    renderCoach();
  };

  /* SPEED ADJUSTMENT */

  window.adjustCoachSpeed = function (amount) {
    if (!runState || runState.finished) return;

    if (runState.running) tick();

    if (runState.finished) return;

    const newSpeed = Math.max(
      0,
      Math.min(15, currentSpeed() + Number(amount))
    );

    runState.speedOffset = Number(
      (newSpeed - currentStage().speed).toFixed(1)
    );

    renderCoach();
  };

  /* PREVIOUS AND NEXT STAGES */

  window.skipCoachStage = function () {
    if (!runState?.started || runState.finished) return;

    const previousIndex = runState.index;

    if (runState.running) tick();

    if (
      runState.finished ||
      previousIndex !== runState.index
    ) return;

    advanceStage(true);
  };

  window.previousCoachStage = function () {
    if (!runState?.started) return;

    if (runState.finished) {
      runState.finished = false;
      runState.running = false;

      resetStage();

      $("coachSummary").hidden = true;

      renderCoach();

      notify("Returned to the final stage.");
      return;
    }

    if (runState.running) tick();

    if (runState.finished || runState.index === 0) return;

    if (runState.stageElapsed > 0) {
      recordStage(false, "went_back");
    }

    runState.index--;
    resetStage();
    playCue();
    renderCoach();
  };

  /* FINISH RUN */

  function finishRun() {
    runState.running = false;
    runState.finished = true;

    clearInterval(timer);
    releaseWakeLock();

    playCue();
    renderCoach();
    renderSummary();
  }

  window.finishCoachEarly = function () {
    if (!runState?.started || runState.finished) return;

    if (!confirm("Finish this run and review your results?")) {
      return;
    }

    if (runState.running) tick();

    if (runState.finished) return;

    recordStage(false, "finished_early");
    finishRun();
  };

  window.resetCoachRun = function () {
    if (runState?.started) {
      if (!confirm("Discard this unsaved run?")) return;
    }

    prepareRun(defaultRunType());
  };

  /* SAVE RUN */

  window.saveCoachedRun = function () {
    if (!runState?.finished) return;

    const minutes = Number($("coachActualMinutes").value);
    const miles = Number($("coachActualMiles").value);
    const hrValue = $("coachActualHR").value;
    const heartRate = hrValue === "" ? null : Number(hrValue);
    const rpe = Number($("coachRPE").value);
    const notes = $("coachNotes").value.trim();

    if (
      $("coachActualMinutes").value === "" ||
      $("coachActualMiles").value === "" ||
      !Number.isFinite(minutes) ||
      !Number.isFinite(miles) ||
      minutes <= 0 ||
      miles < 0
    ) {
      return notify("Enter valid duration and distance.");
    }

    if (
      heartRate !== null &&
      (!Number.isFinite(heartRate) || heartRate <= 0)
    ) {
      return notify("Enter a valid heart rate.");
    }

    const plannedSeconds = runState.stages.reduce(
      (sum, s) => sum + s.seconds, 0
    );

    const official =
      typeof window.isProgramDate === "function"
        ? window.isProgramDate(runState.date)
        : runState.official;

    const entry = {
      date: runState.date,
      time: new Date().toISOString(),
      type: runState.type,
      minutes,
      miles,
      heartRate,
      rpe,
      notes,
      guided: true,
      officialProgram: official,
      programWeek: official ? runState.week : null,
      estimatedMiles: Number(runState.distance.toFixed(3)),
      timerSeconds: Math.round(runState.elapsed),
      plannedSeconds,
      stages: [...runState.stageLogs]
    };

    data.runs.push(entry);

    if (save() === false) {
      data.runs.pop();
      return;
    }

    prepareRun(defaultRunType());
    render();

    if (typeof window.renderSchedule === "function") {
      window.renderSchedule();
    }

    notify("Run saved successfully.");
  };

  /* RUN SUMMARY */

  function renderSummary() {
    const summary = $("coachSummary");

    if (!summary || !runState.finished) return;

    summary.hidden = false;

    summary.innerHTML = `
      <div class="coach-divider"></div>

      <h2>Run Summary</h2>

      <div class="coach-metrics">

        <div>
          <span>Timer duration</span>
          <strong>${formatTime(runState.elapsed)}</strong>
        </div>

        <div>
          <span>Estimated distance</span>
          <strong>${runState.distance.toFixed(2)} mi</strong>
        </div>

      </div>

      <p class="muted">
        Confirm your actual treadmill results before saving.
        Distance calculated by this coach is only an estimate.
      </p>

      <label>Actual duration (minutes)</label>
      <input id="coachActualMinutes"
        type="number" min="0.1" step="0.01"
        value="${(runState.elapsed / 60).toFixed(2)}">

      <label>Actual distance (miles)</label>
      <input id="coachActualMiles"
        type="number" min="0" step="0.01"
        value="${runState.distance.toFixed(2)}">

      <label>Average heart rate (optional)</label>
      <input id="coachActualHR"
        type="number" min="1"
        placeholder="BPM">

      <label>Perceived effort (RPE)</label>
      <select id="coachRPE">
        ${Array.from({length: 10}, (_, i) => `
          <option value="${i + 1}"
            ${i === 5 ? "selected" : ""}>
            ${i + 1} / 10
          </option>
        `).join("")}
      </select>

      <label>Run notes</label>
      <textarea id="coachNotes" rows="3"
        placeholder="How did the run feel?"></textarea>

      <button class="full coach-primary"
        onclick="saveCoachedRun()">
        Save Run
      </button>

      <button class="full secondary"
        onclick="previousCoachStage()">
        Return to Last Stage
      </button>

      <button class="full secondary"
        onclick="resetCoachRun()">
        Discard Run
      </button>
    `;
  }

  /* TIMER DISPLAY */

  function updateTimerDisplay() {
    if (!runState) return;

    const current = currentStage();

    const total = runState.stages.reduce(
      (sum, s) => sum + s.seconds, 0
    );

    const percent = Math.min(
      100,
      runState.elapsed / total * 100
    );

    if ($("coachCountdown")) {
      $("coachCountdown").textContent =
        formatTime(runState.remaining);
    }

    if ($("coachElapsed")) {
      $("coachElapsed").textContent =
        formatTime(runState.elapsed);
    }

    if ($("coachDistance")) {
      $("coachDistance").textContent =
        runState.distance.toFixed(2) + " mi";
    }

    if ($("coachSpeed")) {
      $("coachSpeed").textContent =
        currentSpeed().toFixed(1) + " mph";
    }

    if ($("coachOverallProgress")) {
      $("coachOverallProgress").style.width =
        percent + "%";
    }

    if ($("coachStageProgress")) {
      $("coachStageProgress").style.width =
        Math.max(
          0,
          Math.min(
            100,
            (1 - runState.remaining / current.seconds) * 100
          )
        ) + "%";
    }
  }

  /* TIMELINE */

  function renderTimeline() {
    return runState.stages.map((s, index) => {
      const logs = runState.stageLogs.filter(
        log => log.stageIndex === index
      );

      const latest = logs[logs.length - 1];

      let state = "";
      let label = "";

      if (
        index === runState.index &&
        !runState.finished
      ) {
        state = "current";
        label = "CURRENT";
      } else if (latest?.action === "completed") {
        state = "done";
        label = "✓";
      } else if (latest?.skipped) {
        state = "skipped";
        label = "SKIPPED";
      } else if (latest) {
        state = "partial";
        label = "PARTIAL";
      }

      return `
        <div class="coach-timeline-row ${state}">

          <div>
            <strong>${s.name}</strong>

            <div class="muted">
              ${formatTime(s.seconds)}
              · ${s.speed.toFixed(1)} mph
              · ${s.incline}% incline
            </div>
          </div>

          <span class="coach-stage-label">
            ${label}
          </span>

        </div>
      `;
    }).join("");
  }

  /* RUNNING COACH INTERFACE */

  function renderCoach() {
    const container = $("runningCoach");

    if (!container || !runState) return;

    const current = currentStage();
    const status = currentProgramStatus();
    const scheduled = scheduledRun();

    const total = runState.stages.reduce(
      (sum, s) => sum + s.seconds, 0
    );

    const isScheduled =
      scheduled && scheduled.type === runState.type;

    let scheduleLabel;

    if (status.before) {
      scheduleLabel =
        "Practice run — your official program has not started.";
    } else if (status.finished) {
      scheduleLabel =
        "Independent run — your 12-week program has ended.";
    } else if (!scheduled) {
      scheduleLabel =
        "No running scheduled today. Manual runs are optional.";
    } else if (isScheduled) {
      scheduleLabel =
        "Today's prescribed run · Week " + status.week;
    } else {
      scheduleLabel =
        "Manual run · Today's schedule: " + scheduled.name;
    }

    const intensityLabels = {
      warmup: "WARM-UP",
      easy: "EASY / CONTROLLED",
      hard: "HARD EFFORT",
      cooldown: "COOLDOWN"
    };

    container.innerHTML = `
      <div class="card coach-card">

        <div class="coach-eyebrow">
          GUIDED TREADMILL WORKOUT
        </div>

        <h2>Running Coach</h2>

        <div class="coach-schedule-note">
          ${scheduleLabel}
        </div>

        ${scheduled && !runState.started ? `
          <button class="full coach-primary"
            onclick="loadScheduledRun()">
            Load Today's Scheduled Run
          </button>
        ` : ""}

        <label>Run type</label>

        <select id="coachRunType"
          ${runState.started ? "disabled" : ""}
          onchange="changeCoachRunType(this.value)">

          ${Object.entries(RUN_TYPES).map(([key, name]) => `
            <option value="${key}"
              ${key === runState.type ? "selected" : ""}>
              ${name}
            </option>
          `).join("")}

        </select>

        <h2>${runName(runState.type, runState.week)}</h2>

        <div class="row">
          <span class="muted">Planned duration</span>
          <strong>${Math.round(total / 60)} min</strong>
        </div>

        <div class="coach-progress">
          <div id="coachOverallProgress"></div>
        </div>

        <div class="coach-active-stage ${current.intensity}">

          <div class="coach-eyebrow">
            ${runState.finished
              ? "RUN FINISHED"
              : intensityLabels[current.intensity]}
          </div>

          <h2>
            ${runState.finished
              ? "Workout Complete"
              : current.name}
          </h2>

          <div class="muted">
            Stage ${runState.index + 1}
            of ${runState.stages.length}
          </div>

          <div id="coachCountdown"
            class="coach-countdown">
            ${formatTime(runState.remaining)}
          </div>

          <div class="coach-progress">
            <div id="coachStageProgress"></div>
          </div>

          <div class="coach-metrics">

            <div>
              <span>Target speed</span>
              <strong id="coachSpeed">
                ${currentSpeed().toFixed(1)} mph
              </strong>
            </div>

            <div>
              <span>Incline</span>
              <strong>${current.incline}%</strong>
            </div>

          </div>

          ${!runState.finished ? `
            <div class="coach-controls">

              <button class="secondary"
                onclick="adjustCoachSpeed(-0.1)">
                − 0.1 mph
              </button>

              <button class="secondary"
                onclick="adjustCoachSpeed(0.1)">
                + 0.1 mph
              </button>

            </div>

            <button class="full coach-primary"
              onclick="toggleCoachTimer()">

              ${runState.running
                ? "Pause Run"
                : runState.started
                  ? "Resume Run"
                  : "Start Run"}

            </button>

            <div class="coach-controls">

              <button class="secondary"
                ${!runState.started || runState.index === 0
                  ? "disabled" : ""}
                onclick="previousCoachStage()">
                ← Previous Stage
              </button>

              <button class="secondary"
                ${!runState.started ? "disabled" : ""}
                onclick="skipCoachStage()">
                Next Stage →
              </button>

            </div>
          ` : ""}

        </div>

        <div class="coach-metrics">

          <div>
            <span>Total elapsed</span>
            <strong id="coachElapsed">
              ${formatTime(runState.elapsed)}
            </strong>
          </div>

          <div>
            <span>Estimated distance</span>
            <strong id="coachDistance">
              ${runState.distance.toFixed(2)} mi
            </strong>
          </div>

        </div>

        <div id="coachSummary"
          ${runState.finished ? "" : "hidden"}>
        </div>

        ${!runState.finished ? `
          <details class="coach-timeline" open>

            <summary>Complete Run Breakdown</summary>

            ${renderTimeline()}

          </details>

          ${runState.started ? `
            <button class="full secondary"
              onclick="finishCoachEarly()">
              Finish Run Early
            </button>

            <button class="full secondary"
              onclick="resetCoachRun()">
              Discard Run
            </button>
          ` : ""}
        ` : ""}

        <p class="muted coach-disclaimer">
          Adjust your treadmill manually to match the
          displayed settings. Suggested speeds are starting
          points, not mandatory targets. Keep easy runs
          conversational and hard intervals controlled.
          The timer pauses if the app goes into the background.
        </p>

      </div>
    `;

    updateTimerDisplay();

    if (runState.finished) {
      renderSummary();
    }
  }

  /* STYLING */

  const coachStyle = document.createElement("style");

  coachStyle.textContent = `

    .coach-card {
      border-top: 3px solid #60a5fa !important;
    }

    .coach-eyebrow {
      color: #60a5fa;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1px;
    }

    .coach-schedule-note {
      background: rgba(96,165,250,.09);
      border: 1px solid rgba(96,165,250,.25);
      border-radius: 10px;
      padding: 12px;
      margin: 12px 0;
      font-size: 13px;
      color: #93c5fd;
      line-height: 1.5;
    }

    .coach-primary {
      background: #60a5fa !important;
      color: #101318 !important;
      font-weight: 700;
    }

    .coach-active-stage {
      text-align: center;
      background: rgba(96,165,250,.07);
      border: 1px solid rgba(96,165,250,.30);
      border-radius: 15px;
      padding: 18px 12px;
      margin: 16px 0;
    }

    .coach-active-stage.hard {
      background: rgba(251,146,60,.08);
      border-color: rgba(251,146,60,.45);
    }

    .coach-active-stage.hard .coach-eyebrow,
    .coach-active-stage.hard .coach-countdown {
      color: #fb923c;
    }

    .coach-active-stage.cooldown,
    .coach-active-stage.warmup {
      background: rgba(148,163,184,.06);
      border-color: rgba(148,163,184,.25);
    }

    .coach-countdown {
      font-size: clamp(48px, 15vw, 76px);
      font-weight: 800;
      color: #60a5fa;
      font-variant-numeric: tabular-nums;
      line-height: 1.3;
      margin: 12px 0;
    }

    .coach-progress {
      height: 6px;
      background: #303844;
      border-radius: 20px;
      overflow: hidden;
      margin: 12px 0;
    }

    .coach-progress > div {
      height: 100%;
      width: 0%;
      background: #60a5fa;
      border-radius: 20px;
    }

    .coach-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0,1fr));
      gap: 10px;
      margin: 12px 0;
    }

    .coach-metrics > div {
      background: rgba(148,163,184,.07);
      border-radius: 10px;
      padding: 12px 8px;
    }

    .coach-metrics span {
      display: block;
      font-size: 11px;
      color: var(--muted, #94a3b8);
      margin-bottom: 6px;
    }

    .coach-metrics strong {
      font-size: 20px;
      font-variant-numeric: tabular-nums;
    }

    .coach-controls {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin: 10px 0;
    }

    .coach-controls button {
      width: 100%;
      font-size: 12px;
      padding: 12px 5px;
    }

    .coach-controls button:disabled {
      opacity: .35;
    }

    .coach-timeline {
      margin: 20px 0;
    }

    .coach-timeline summary {
      color: #60a5fa;
      font-weight: 700;
      cursor: pointer;
      margin-bottom: 10px;
    }

    .coach-timeline-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 12px 10px;
      margin: 5px 0;
      border-left: 3px solid #303844;
      border-radius: 6px;
      font-size: 13px;
    }

    .coach-timeline-row .muted {
      font-size: 11px;
      margin-top: 5px;
    }

    .coach-timeline-row.current {
      background: rgba(96,165,250,.10);
      border-left-color: #60a5fa;
    }

    .coach-timeline-row.done {
      border-left-color: #4ade80;
      color: #4ade80;
    }

    .coach-timeline-row.skipped,
    .coach-timeline-row.partial {
      border-left-color: #fbbf24;
      color: #fbbf24;
    }

    .coach-stage-label {
      font-size: 10px;
      font-weight: 700;
      white-space: nowrap;
    }

    .coach-divider {
      height: 1px;
      background: var(--border, #303844);
      margin: 20px 0;
    }

    .coach-disclaimer {
      font-size: 11px;
      line-height: 1.6;
      margin-top: 15px;
    }

    #coachSummary[hidden] {
      display: none !important;
    }

    #runningCoach button.full {
      margin-top: 8px;
    }

    #coachNotes {
      width: 100%;
      box-sizing: border-box;
      margin-bottom: 10px;
    }

  `;

  document.head.appendChild(coachStyle);

  /* INSTALL RUNNING COACH */

  function installRunningCoach() {
    const runLogger = $("runType")?.closest(".card");
    const trainPage = $("train");

    if (!trainPage) return;

    const container = document.createElement("div");
    container.id = "runningCoach";

    if (runLogger) {
      runLogger.before(container);
    } else {
      trainPage.appendChild(container);
    }

    const guided = $("guidedWorkout");

    if (guided) {
      const shortcut = document.createElement("button");

      shortcut.className = "full secondary";
      shortcut.style.marginBottom = "15px";
      shortcut.textContent = "Open Guided Running Coach";

      shortcut.onclick = function () {
        if (!runState?.started) {
          prepareRun(defaultRunType());
        }

        container.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      };

      guided.after(shortcut);
    }

    prepareRun(defaultRunType());

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate.apply(this, arguments);

      if (page === "train" && !runState?.started) {
        prepareRun(defaultRunType());
      }
    };

    document.addEventListener(
      "visibilitychange",
      function () {
        if (document.hidden && runState?.running) {
          pauseRun(false);
        } else if (!document.hidden && !runState?.started) {
          prepareRun(defaultRunType());
        }
      }
    );

    let lastDate = today();

    setInterval(function () {
      if (today() !== lastDate) {
        lastDate = today();

        if (!runState?.started) {
          prepareRun(defaultRunType());
        }
      }
    }, 30000);
  }

  installRunningCoach();

})();
