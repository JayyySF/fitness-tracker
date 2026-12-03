
/* Fitness Tracker V4.1 — Treadmill Coach */

(() => {
  "use strict";

  const runState = {
    stages: [],
    index: 0,
    remaining: 0,
    elapsed: 0,
    distance: 0,
    running: false,
    started: false,
    finished: false,
    lastTick: 0,
    type: "Intervals",
    week: 1,
    date: null,
    speedOffset: 0,
    stageLogs: [],
    stageElapsed: 0,
    stageDistance: 0
  };

  let wakeLock = null;
  let audioContext = null;
  let soundEnabled = true;
  let timerInterval = null;

  const fmtTime = seconds => {
    seconds = Math.max(0, Math.ceil(seconds));
    return Math.floor(seconds / 60) + ":" +
      String(seconds % 60).padStart(2, "0");
  };

  const round = (n, decimals = 2) =>
    Number(n.toFixed(decimals));

  function stage(name, minutes, speed, incline, effort) {
    return {
      name,
      duration: minutes * 60,
      speed,
      incline,
      effort
    };
  }

  function buildRun(type, week) {
    const stages = [];
    const deload = week === 4 || week === 8;

    if (type === "Easy Run") {
      return [
        stage("Warm-up", 3, 3.5, 0, "Easy walking"),
        stage("Easy run", 10, 5.5, 1, "Conversational"),
        stage("Cooldown", 2, 3.5, 0, "Easy walking")
      ];
    }

    if (type === "Zone 2") {
      return [
        stage("Warm-up", 5, 3.5, 0, "Easy walking"),
        stage("Zone 2", 30, 5.5, 1, "Conversational"),
        stage("Cooldown", 5, 3.5, 0, "Easy walking")
      ];
    }

    if (type === "Tempo") {
      return [
        stage("Warm-up", 8, 4.5, 0, "Comfortable"),
        stage("Tempo run", 20, 6.5, 1, "Controlled effort"),
        stage("Easy run", 7, 5, 1, "Conversational"),
        stage("Cooldown", 5, 3.5, 0, "Easy walking")
      ];
    }

    if (deload || week === 12) {
      return [
        stage("Warm-up", 5, 3.5, 0, "Easy walking"),
        stage("Controlled run", 30, 5.5, 1, "Conversational"),
        stage("Cooldown", 5, 3.5, 0, "Easy walking")
      ];
    }

    let rounds = 6;
    let hardMinutes = 2;
    let easyMinutes = 2;
    let hardSpeed = 7.5;

    if (week >= 5 && week <= 7) {
      hardMinutes = 3;
      easyMinutes = 1;
    }

    if (week >= 9 && week <= 11) {
      rounds = 4;
      hardMinutes = 4;
      easyMinutes = 2;
    }

    stages.push(
      stage("Warm-up", 4, 3.5, 0, "Easy walking"),
      stage("Warm-up jog", 4, 5, 1, "Comfortable")
    );

    for (let i = 1; i <= rounds; i++) {
      stages.push(
        stage(
          "Hard run " + i + " of " + rounds,
          hardMinutes,
          hardSpeed,
          1,
          "Challenging, not all-out"
        ),
        stage(
          "Recovery " + i + " of " + rounds,
          easyMinutes,
          4.5,
          0,
          "Recover your breathing"
        )
      );
    }

    stages.push(
      stage("Easy jog", 4, 4.5, 0, "Comfortable"),
      stage("Cooldown", 4, 3.5, 0, "Easy walking")
    );

    return stages;
  }

  function defaultRunType() {
    const day = new Date().getDay();

    if (day === 3) return "Intervals";
    if (day === 6) return "Zone 2";

    return "Easy Run";
  }

  function prepareRun(type) {
    if (
      runState.started &&
      !runState.finished &&
      !confirm("Discard the current run?")
    ) {
      $("coachRunType").value = runState.type;
      return;
    }

    stopClock();
    releaseWakeLock();

    const week = trainingWeek();
    const stages = buildRun(type, week);

    Object.assign(runState, {
      stages,
      index: 0,
      remaining: stages[0].duration,
      elapsed: 0,
      distance: 0,
      running: false,
      started: false,
      finished: false,
      lastTick: 0,
      type,
      week,
      date: null,
      speedOffset: 0,
      stageLogs: [],
      stageElapsed: 0,
      stageDistance: 0
    });

    $("coachRunType").value = type;
    $("coachSummary").innerHTML = "";
    $("coachSummary").style.display = "none";

    renderCoach();
  }

  function currentStage() {
    return runState.stages[runState.index];
  }

  function currentSpeed() {
    return Math.max(
      0,
      Math.min(12, currentStage().speed + runState.speedOffset)
    );
  }

  async function requestWakeLock() {
    try {
      if (
        "wakeLock" in navigator &&
        document.visibilityState === "visible"
      ) {
        const lock = await navigator.wakeLock.request("screen");

        if (!runState.running) {
          await lock.release();
          return;
        }

        wakeLock = lock;
      }
    } catch (error) {
      // Continue normally if unavailable.
    }
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  }

  function initializeAudio() {
    try {
      const AudioClass =
        window.AudioContext || window.webkitAudioContext;

      if (!audioContext && AudioClass) {
        audioContext = new AudioClass();
      }

      if (audioContext?.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
    } catch (error) {}
  }

  function playCue(finished = false) {
    if (!soundEnabled) return;

    try {
      if (navigator.vibrate) {
        navigator.vibrate(
          finished ? [150, 100, 150] : 150
        );
      }

      if (!audioContext) return;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.frequency.value = finished ? 880 : 660;

      const now = audioContext.currentTime;

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(
        0.001, now + 0.3
      );

      oscillator.start(now);
      oscillator.stop(now + 0.3);
    } catch (error) {}
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;

    $("coachSound").textContent =
      soundEnabled ? "Sound: On" : "Sound: Off";

    if (soundEnabled) initializeAudio();
  }

  function stopClock() {
    clearInterval(timerInterval);
    timerInterval = null;
    runState.running = false;
  }

  function toggleRun() {
    if (runState.finished) return;

    if (runState.running) {
      tickRun();

      if (runState.finished) return;

      stopClock();
      releaseWakeLock();
      renderCoach();
      return;
    }

    initializeAudio();

    if (!runState.started) {
      runState.date = today();
    }

    runState.started = true;
    runState.running = true;
    runState.lastTick = Date.now();

    requestWakeLock();

    clearInterval(timerInterval);
    timerInterval = setInterval(tickRun, 200);

    renderCoach();
  }

  function tickRun() {
    if (!runState.running) return;

    const now = Date.now();

    let delta = Math.max(
      0,
      (now - runState.lastTick) / 1000
    );

    runState.lastTick = now;

    // Pause if the browser was suspended.
    if (delta > 5) {
      stopClock();
      releaseWakeLock();
      renderCoach();
      notify("Timer paused after interruption");
      return;
    }

    while (delta > 0 && !runState.finished) {
      const used = Math.min(
        delta,
        runState.remaining
      );

      const miles = currentSpeed() * used / 3600;

      runState.remaining -= used;
      runState.elapsed += used;
      runState.distance += miles;
      runState.stageElapsed += used;
      runState.stageDistance += miles;

      delta -= used;

      if (runState.remaining <= 0.001) {
        advanceStage(false);
      }
    }

    renderCoach();
  }

  function recordStage(skipped, action = null) {
    runState.stageLogs.push({
      stageIndex: runState.index,
      name: currentStage().name,
      plannedSeconds: currentStage().duration,
      actualSeconds: round(runState.stageElapsed, 1),
      estimatedMiles: round(runState.stageDistance, 3),
      skipped,
      action: action || (skipped ? "skipped" : "completed")
    });

    runState.stageElapsed = 0;
    runState.stageDistance = 0;
  }

  function advanceStage(skipped = false) {
    recordStage(skipped);

    if (runState.index >= runState.stages.length - 1) {
      finishRun();
      return;
    }

    runState.index++;
    runState.remaining = currentStage().duration;
    runState.speedOffset = 0;

    playCue();
    renderCoach();
  }

  function skipStage() {
    if (!runState.started || runState.finished) return;

    const originalIndex = runState.index;

    if (runState.running) tickRun();

    if (
      !runState.finished &&
      runState.index === originalIndex
    ) {
      advanceStage(true);
    }
  }

  // NEW: Return to the previous stage.
  // Preserve accumulated workout time and distance.

  function previousStage() {
    if (!runState.started) return;

    if (runState.finished) {
      returnToLastStage();
      return;
    }

    if (runState.running) tickRun();

    if (runState.finished) {
      returnToLastStage();
      return;
    }

    if (runState.index === 0) return;

    if (runState.stageElapsed > 0) {
      recordStage(true, "went_back");
    }

    runState.index--;
    runState.remaining = currentStage().duration;
    runState.speedOffset = 0;
    runState.stageElapsed = 0;
    runState.stageDistance = 0;
    runState.lastTick = Date.now();

    playCue();
    renderCoach();
  }

  // NEW: Recover from accidentally skipping
  // the final stage or finishing early.

  function returnToLastStage() {
    if (!runState.finished) return;

    stopClock();

    runState.finished = false;
    runState.remaining = currentStage().duration;
    runState.speedOffset = 0;
    runState.stageElapsed = 0;
    runState.stageDistance = 0;
    runState.lastTick = Date.now();

    $("coachSummary").innerHTML = "";
    $("coachSummary").style.display = "none";

    renderCoach();

    $("runningCoach").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    notify("Stage restored. Tap Resume to continue.");
  }

  function adjustSpeed(amount) {
    if (runState.finished) return;

    if (runState.running) tickRun();

    if (runState.finished) return;

    const speed = Math.max(
      0,
      Math.min(12, currentSpeed() + amount)
    );

    runState.speedOffset = round(
      speed - currentStage().speed, 1
    );

    renderCoach();
  }

  function endRunEarly() {
    if (!runState.started || runState.finished) return;

    if (!confirm("Finish and review your run so far?")) return;

    if (runState.running) tickRun();

    if (runState.finished) return;

    recordStage(true, "finished_early");
    finishRun();
  }

  function finishRun() {
    stopClock();

    runState.finished = true;

    releaseWakeLock();
    playCue(true);
    renderCoach();
    showRunSummary();
  }

  function showRunSummary() {
    const summary = $("coachSummary");

    summary.style.display = "block";

    summary.innerHTML = `
      <h2>Run Summary</h2>

      <div class="grid">
        <div>
          <div class="muted">Active time</div>
          <div class="stat green">
            ${fmtTime(runState.elapsed)}
          </div>
        </div>

        <div>
          <div class="muted">Estimated distance</div>
          <div class="stat green">
            ${runState.distance.toFixed(2)} mi
          </div>
        </div>
      </div>

      <p class="muted">
        Estimated distance is based on your selected
        speeds. Enter the actual treadmill readings
        below for accurate tracking.
      </p>

      <label>Actual duration (minutes)</label>
      <input id="coachActualMinutes"
        type="number" min="0.1" step="0.1"
        value="${round(runState.elapsed / 60, 1)}">

      <label>Actual distance (miles)</label>
      <input id="coachActualMiles"
        type="number" min="0.01" step="0.01"
        value="${runState.distance.toFixed(2)}">

      <label>Average heart rate (optional)</label>
      <input id="coachActualHR"
        type="number" min="1" max="250"
        placeholder="Leave blank if unknown">

      <label>Overall effort</label>
      <select id="coachRPE">
        <option value="1">1 - Extremely easy</option>
        <option value="2">2 - Very easy</option>
        <option value="3">3 - Easy</option>
        <option value="4">4 - Comfortable</option>
        <option value="5" selected>5 - Moderate</option>
        <option value="6">6 - Challenging</option>
        <option value="7">7 - Hard</option>
        <option value="8">8 - Very hard</option>
        <option value="9">9 - Near maximum</option>
        <option value="10">10 - Maximum</option>
      </select>

      <label>Notes</label>
      <textarea id="coachRunNotes" rows="3"
        placeholder="How did the run feel?"></textarea>

      <button class="full" id="coachSaveRun">
        Save Run
      </button>

      <button class="secondary full"
        style="margin-top:10px"
        id="coachContinueRun">
        Return to Workout
      </button>

      <button class="secondary full"
        style="margin-top:10px"
        id="coachDiscardRun">
        Discard Run
      </button>
    `;

    $("coachSaveRun").onclick = saveCoachedRun;

    $("coachContinueRun").onclick = returnToLastStage;

    $("coachDiscardRun").onclick = () => {
      if (confirm("Discard this unsaved run?")) {
        prepareRun(runState.type);
      }
    };

    summary.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function saveCoachedRun() {
    if (!runState.finished) return;

    if (
      !validNumber("coachActualMinutes", 0.1) ||
      !validNumber("coachActualMiles", 0.01)
    ) {
      return notify("Enter actual duration and distance");
    }

    const hr = value("coachActualHR");

    if (hr && (
      !validNumber("coachActualHR", 1) ||
      number("coachActualHR") > 250
    )) {
      return notify("Enter a valid heart rate");
    }

    const entry = {
      date: runState.date || today(),
      time: new Date().toISOString(),
      type: runState.type,
      minutes: number("coachActualMinutes"),
      miles: number("coachActualMiles"),
      heartRate: hr ? number("coachActualHR") : null,
      rpe: number("coachRPE"),
      notes: value("coachRunNotes"),
      guided: true,
      programWeek: runState.week,
      estimatedMiles: round(runState.distance, 3),
      timerSeconds: round(runState.elapsed, 1),
      plannedSeconds: runState.stages.reduce(
        (sum, s) => sum + s.duration, 0
      ),
      stages: runState.stageLogs.map(s => ({...s}))
    };

    $("coachSaveRun").disabled = true;

    data.runs.push(entry);

    if (!save()) {
      data.runs.pop();
      $("coachSaveRun").disabled = false;
      return;
    }

    render();
    prepareRun(runState.type);
    notify("Run saved successfully");
  }

  function renderCoach() {
    if (!runState.stages.length) return;

    const s = currentStage();
    const next = runState.stages[runState.index + 1];

    const planned = runState.stages.reduce(
      (sum, item) => sum + item.duration, 0
    );

    $("coachWeek").textContent =
      "WEEK " + runState.week + " · " +
      trainingPhase(runState.week).toUpperCase();

    $("coachStageNumber").textContent =
      "STAGE " + (runState.index + 1) +
      " OF " + runState.stages.length;

    $("coachStageName").textContent =
      runState.finished
        ? "RUN COMPLETE"
        : s.name.toUpperCase();

    $("coachClock").textContent =
      fmtTime(runState.finished ? 0 : runState.remaining);

    $("coachEffort").textContent =
      runState.finished
        ? "Review your run below"
        : runState.started && !runState.running
          ? "Paused · " + s.effort
          : s.effort;

    $("coachSpeed").textContent =
      currentSpeed().toFixed(1);

    $("coachIncline").textContent =
      s.incline + "%";

    $("coachElapsed").textContent =
      fmtTime(runState.elapsed);

    $("coachDistance").textContent =
      runState.distance.toFixed(2) + " mi";

    $("coachNext").textContent = next
      ? next.name + " · " +
        fmtTime(next.duration) + " · " +
        next.speed.toFixed(1) + " mph"
      : "Finish workout";

    $("coachTotal").textContent =
      Math.round(planned / 60) + " min";

    const circumference = 2 * Math.PI * 98;

    const fraction = runState.finished
      ? 0
      : Math.max(
          0,
          runState.remaining / s.duration
        );

    $("coachArc").setAttribute(
      "stroke-dasharray",
      (circumference * fraction) +
      " " + circumference
    );

    $("coachStart").textContent =
      runState.finished
        ? "Run Complete"
        : runState.running
          ? "Pause"
          : runState.started
            ? "Resume"
            : "Start Run";

    $("coachStart").disabled = runState.finished;

    $("coachSkip").disabled =
      !runState.started || runState.finished;

    $("coachRestart").disabled =
      !runState.started ||
      (!runState.finished && runState.index === 0);

    $("coachRestart").textContent =
      runState.finished
        ? "Return to Stage"
        : "Previous Stage";

    $("coachFinish").disabled =
      !runState.started || runState.finished;

    $("coachRunType").disabled =
      runState.started;

    $("coachSlower").disabled = runState.finished;
    $("coachFaster").disabled = runState.finished;

    $("coachTimeline").innerHTML =
      runState.stages.map((item, i) => `
        <div class="coach-segment"
          title="${item.name}"
          style="
            flex:${item.duration};
            background:${
              i === runState.index && !runState.finished
                ? "#ffffff"
                : runState.stageLogs.some(log =>
                    log.stageIndex === i &&
                    !log.skipped
                  )
                  ? "#4ade80"
                  : runState.stageLogs.some(log =>
                      log.stageIndex === i &&
                      log.skipped
                    )
                    ? "#b7791f"
                    : item.name.includes("Hard")
                      ? "#28523b"
                      : "#536071"
            }">
        </div>
      `).join("");
  }

  const coachStyle = document.createElement("style");

  coachStyle.textContent = `
    .coach-main {
      background: linear-gradient(
        145deg, #172c25, #1c222b
      );
      border-color: #28523b;
    }

    .coach-display {
      text-align: center;
      padding: 16px 0;
    }

    .coach-ring {
      width: 220px;
      height: 220px;
      position: relative;
      margin: 15px auto;
    }

    .coach-ring svg {
      width: 100%;
      height: 100%;
      transform: rotate(-90deg);
    }

    .coach-clock-wrap {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-direction: column;
    }

    .coach-clock {
      font-size: 48px;
      font-weight: 750;
      font-variant-numeric: tabular-nums;
    }

    .coach-stage {
      font-size: 21px;
      color: #4ade80;
      font-weight: 700;
      margin-top: 10px;
    }

    .coach-speed-controls {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }

    .coach-speed-controls button {
      background: #303844;
      color: white;
      padding: 8px 13px;
    }

    .coach-speed-value {
      font-size: 29px;
      font-weight: 700;
    }

    .coach-controls {
      display: grid;
      grid-template-columns: 1fr 1.6fr 1fr;
      gap: 8px;
      margin: 15px 0;
    }

    .coach-controls button {
      font-size: 13px;
      min-height: 52px;
    }

    .coach-timeline {
      display: flex;
      gap: 3px;
      margin: 12px 0;
    }

    .coach-segment {
      height: 10px;
      border-radius: 3px;
    }

    #runningCoach button:disabled {
      opacity: 0.4;
      cursor: default;
    }

    .coach-metric {
      background: #11161d;
      border-radius: 12px;
      padding: 14px;
    }

    .coach-metric .stat {
      font-variant-numeric: tabular-nums;
      font-size: 24px;
    }

    .coach-legend {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
      font-size: 10px;
      color: #9ca3af;
      margin: 8px 0;
    }

    .coach-legend span {
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .coach-legend i {
      width: 8px;
      height: 8px;
      display: inline-block;
      border-radius: 2px;
    }
  `;

  document.head.appendChild(coachStyle);

  const coach = document.createElement("div");

  coach.id = "runningCoach";

  coach.innerHTML = `
    <div class="card coach-main">
      <div class="row">
        <div class="muted" id="coachWeek"></div>

        <button class="secondary small"
          id="coachSound">Sound: On</button>
      </div>

      <h2 style="margin-top:12px">
        Treadmill Coach
      </h2>

      <label>Workout type</label>
      <select id="coachRunType">
        <option>Intervals</option>
        <option>Easy Run</option>
        <option>Zone 2</option>
        <option>Tempo</option>
      </select>

      <div class="coach-display">
        <div class="muted" id="coachStageNumber"></div>

        <div class="coach-stage"
          id="coachStageName"></div>

        <div class="coach-ring">
          <svg viewBox="0 0 220 220">
            <circle cx="110" cy="110" r="98"
              stroke="#303844"
              stroke-width="9"
              fill="none"/>

            <circle id="coachArc"
              cx="110" cy="110" r="98"
              stroke="#4ade80"
              stroke-width="9"
              stroke-linecap="round"
              fill="none"/>
          </svg>

          <div class="coach-clock-wrap">
            <div class="coach-clock"
              id="coachClock">0:00</div>

            <div class="muted">TIME REMAINING</div>
          </div>
        </div>

        <p class="muted" id="coachEffort"></p>

        <div class="grid">
          <div>
            <div class="muted">TARGET SPEED</div>

            <div class="coach-speed-controls">
              <button id="coachSlower"
                aria-label="Decrease speed">−</button>

              <div class="coach-speed-value"
                id="coachSpeed">0.0</div>

              <button id="coachFaster"
                aria-label="Increase speed">+</button>
            </div>

            <div class="muted">MPH</div>
          </div>

          <div>
            <div class="muted">TARGET INCLINE</div>
            <div class="coach-speed-value"
              id="coachIncline">0%</div>
          </div>
        </div>
      </div>

      <div class="grid">
        <div class="coach-metric">
          <div class="muted">Elapsed time</div>
          <div class="stat" id="coachElapsed">0:00</div>
        </div>

        <div class="coach-metric">
          <div class="muted">Estimated distance</div>
          <div class="stat" id="coachDistance">0.00 mi</div>
        </div>
      </div>

      <div class="coach-controls">
        <button class="secondary"
          id="coachRestart">Previous Stage</button>

        <button id="coachStart">Start Run</button>

        <button class="secondary"
          id="coachSkip">Skip Stage</button>
      </div>

      <div class="muted">UP NEXT</div>

      <p id="coachNext"></p>

      <div class="coach-timeline"
        id="coachTimeline"></div>

      <div class="row">
        <span class="muted">0 min</span>
        <span class="muted" id="coachTotal"></span>
      </div>

      <div class="coach-legend">
        <span>
          <i style="background:#4ade80"></i>
          Completed
        </span>
        <span>
          <i style="background:#ffffff"></i>
          Current
        </span>
        <span>
          <i style="background:#b7791f"></i>
          Skipped
        </span>
        <span>
          <i style="background:#536071"></i>
          Upcoming
        </span>
      </div>

      <button class="secondary full"
        style="margin-top:18px"
        id="coachFinish">
        Finish Run Early
      </button>

      <p class="muted">
        Adjust your treadmill manually.
        Speeds and inclines are suggestions.
        Reduce speed if the effort feels excessive.
        Keep the app visible during your workout.
      </p>
    </div>

    <div class="card" id="coachSummary"
      style="display:none"></div>
  `;

  // Insert the coach before the original run logger.

  $("runType").closest(".card").before(coach);

  $("coachStart").onclick = toggleRun;
  $("coachSkip").onclick = skipStage;
  $("coachRestart").onclick = previousStage;
  $("coachFinish").onclick = endRunEarly;
  $("coachSound").onclick = toggleSound;

  $("coachSlower").onclick = () => adjustSpeed(-0.1);
  $("coachFaster").onclick = () => adjustSpeed(0.1);

  $("coachRunType").onchange = event =>
    prepareRun(event.target.value);

  // Add a quick link to the guided workout.

  const coachLink = document.createElement("button");

  coachLink.className = "full";
  coachLink.style.margin = "10px 0";
  coachLink.textContent = "Open Treadmill Coach";

  coachLink.onclick = () => {
    if (!runState.started) {
      const day = selectedProgramDay;

      const type = day === 3
        ? "Intervals"
        : day === 6
          ? "Zone 2"
          : "Easy Run";

      $("coachRunType").value = type;
      prepareRun(type);
    }

    coach.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const guidedWorkout = $("guidedWorkout");

  if (guidedWorkout) {
    guidedWorkout.after(coachLink);
  }

  // Add a shortcut to the Today screen.

  const todayRunLink = document.createElement("button");

  todayRunLink.className = "secondary full";
  todayRunLink.style.marginTop = "10px";
  todayRunLink.textContent = "Open Running Coach";

  todayRunLink.onclick = () => {
    navigate("train");

    coach.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  const todayWorkout = $("todayWorkout");

  if (todayWorkout?.closest(".card")) {
    todayWorkout.closest(".card")
      .appendChild(todayRunLink);
  }

  // Pause safely when the app is backgrounded.

  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        document.visibilityState === "hidden" &&
        runState.running
      ) {
        tickRun();
        stopClock();
        releaseWakeLock();
        renderCoach();
      }
    }
  );

  // Warn before leaving an unsaved workout,
  // where the browser supports this behavior.

  window.addEventListener("beforeunload", event => {
    if (runState.started) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  $("coachRunType").value = defaultRunType();

  prepareRun(defaultRunType());

})();
