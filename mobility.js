
/* =====================================================
   FITNESS TRACKER V8.3
   Morning Mobility & Nightly Stretching
   ===================================================== */

(function () {
  "use strict";

  const ROUTINES = {
    morning: {
      name: "Morning Mobility",
      icon: "☀️",
      color: "#fbbf24",
      description: "Prepare your body for movement and training.",
      exercises: [
        {
          name: "Cat-Cow",
          seconds: 60,
          instructions: "Start on your hands and knees. Slowly alternate between rounding your back and gently arching your spine.",
          tip: "Move with your breathing."
        },
        {
          name: "Thoracic Spine Rotation",
          side: "Left",
          seconds: 30,
          instructions: "On hands and knees, place your left hand behind your head. Rotate your elbow toward the ceiling.",
          tip: "Keep your hips relatively still."
        },
        {
          name: "Thoracic Spine Rotation",
          side: "Right",
          seconds: 30,
          instructions: "Place your right hand behind your head. Rotate your elbow toward the ceiling and return slowly.",
          tip: "Rotate through your upper back."
        },
        {
          name: "90/90 Hip Switches",
          seconds: 60,
          instructions: "Sit with both knees bent. Slowly rotate your knees from one side to the other.",
          tip: "Use your hands for support if needed."
        },
        {
          name: "World's Greatest Stretch",
          side: "Left",
          seconds: 60,
          instructions: "Step your left foot into a long lunge. Place your right hand on the floor and rotate your left arm upward. Repeat slowly.",
          tip: "Do not force the rotation."
        },
        {
          name: "World's Greatest Stretch",
          side: "Right",
          seconds: 60,
          instructions: "Step your right foot into a long lunge. Place your left hand on the floor and rotate your right arm upward.",
          tip: "Keep the movement controlled."
        },
        {
          name: "Ankle Mobility Rocks",
          side: "Left",
          seconds: 30,
          instructions: "With your left foot planted, gently drive your knee forward over your toes and return.",
          tip: "Keep your heel on the floor."
        },
        {
          name: "Ankle Mobility Rocks",
          side: "Right",
          seconds: 30,
          instructions: "With your right foot planted, gently drive your knee forward over your toes and return.",
          tip: "Stay within a comfortable range."
        },
        {
          name: "Glute Bridges",
          seconds: 60,
          instructions: "Lie on your back with knees bent. Lift your hips, squeeze your glutes and lower slowly.",
          tip: "Avoid excessively arching your lower back."
        },
        {
          name: "Deep Squat Mobility",
          seconds: 60,
          instructions: "Lower into a comfortable squat. Hold a stable support if needed and gently shift your weight.",
          tip: "Depth is not the goal. Stay comfortable."
        },
        {
          name: "Arm Circles & Shoulder Rotations",
          seconds: 60,
          instructions: "Perform controlled arm circles, gradually increasing their size. Change directions halfway through.",
          tip: "Keep your shoulders relaxed."
        },
        {
          name: "Standing Leg Swings",
          side: "Left",
          seconds: 30,
          instructions: "Hold a stable support and gently swing your left leg forward and backward.",
          tip: "Avoid excessive momentum."
        },
        {
          name: "Standing Leg Swings",
          side: "Right",
          seconds: 30,
          instructions: "Hold a stable support and gently swing your right leg forward and backward.",
          tip: "Keep your torso upright."
        }
      ]
    },

    evening: {
      name: "Nightly Stretching",
      icon: "🌙",
      color: "#a78bfa",
      description: "Release tension and wind down for the evening.",
      exercises: [
        {
          name: "Half-Kneeling Hip Flexor Stretch",
          side: "Left",
          seconds: 60,
          instructions: "Kneel on your left knee with your right foot forward. Gently tuck your pelvis and shift forward.",
          tip: "Avoid arching your lower back."
        },
        {
          name: "Half-Kneeling Hip Flexor Stretch",
          side: "Right",
          seconds: 60,
          instructions: "Kneel on your right knee with your left foot forward. Gently tuck your pelvis and shift forward.",
          tip: "Feel the stretch at the front of your hip."
        },
        {
          name: "Seated Hamstring Stretch",
          side: "Left",
          seconds: 60,
          instructions: "Sit with your left leg extended and your right knee bent. Gently hinge forward at your hips.",
          tip: "Keep a slight bend in your knee if needed."
        },
        {
          name: "Seated Hamstring Stretch",
          side: "Right",
          seconds: 60,
          instructions: "Extend your right leg and gently hinge forward at your hips.",
          tip: "Do not force yourself to touch your toes."
        },
        {
          name: "Lying Figure-Four Stretch",
          side: "Left",
          seconds: 60,
          instructions: "Lie on your back. Cross your left ankle over your right thigh and gently draw your right leg toward you.",
          tip: "Keep your head and shoulders relaxed."
        },
        {
          name: "Lying Figure-Four Stretch",
          side: "Right",
          seconds: 60,
          instructions: "Cross your right ankle over your left thigh and gently draw your left leg toward you.",
          tip: "Avoid pulling directly on your knee."
        },
        {
          name: "Standing Calf Stretch",
          side: "Left",
          seconds: 60,
          instructions: "Face a wall with your left leg behind you. Keep your heel grounded and lean forward gently.",
          tip: "Keep your back foot facing forward."
        },
        {
          name: "Standing Calf Stretch",
          side: "Right",
          seconds: 60,
          instructions: "Place your right leg behind you. Keep your heel grounded and lean forward gently.",
          tip: "Maintain comfortable tension."
        },
        {
          name: "Doorway Chest Stretch",
          seconds: 60,
          instructions: "Place your forearms against a doorway and gently step forward until you feel a stretch across your chest.",
          tip: "Avoid pushing into shoulder pain."
        },
        {
          name: "Child's Pose",
          seconds: 60,
          instructions: "Kneel and gently sit your hips toward your heels while reaching your arms forward.",
          tip: "Breathe slowly and relax your shoulders."
        },
        {
          name: "Supine Spinal Twist",
          side: "Left",
          seconds: 30,
          instructions: "Lie on your back with knees bent. Gently lower your knees toward the left.",
          tip: "Do not force your shoulders to stay flat."
        },
        {
          name: "Supine Spinal Twist",
          side: "Right",
          seconds: 30,
          instructions: "Gently lower your knees toward the right while keeping your upper body relaxed.",
          tip: "Let gravity create the stretch."
        },
        {
          name: "Diaphragmatic Breathing",
          seconds: 60,
          instructions: "Lie comfortably on your back. Inhale slowly through your nose and exhale gently.",
          tip: "Relax your jaw, shoulders and abdomen."
        }
      ]
    }
  };

  let session = null;
  let timer = null;
  let wakeLock = null;
  let audioContext = null;
  let soundEnabled = true;

  /* DATA MANAGEMENT */

  function initializeMobility() {
    if (!Array.isArray(data.mobilityLogs)) {
      data.mobilityLogs = [];
    }
  }

  function routineSeconds(type) {
    return ROUTINES[type].exercises.reduce(
      (total, exercise) => total + exercise.seconds,
      0
    );
  }

  function formatTime(seconds) {
    seconds = Math.max(0, Math.ceil(seconds));

    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;

    return String(minutes).padStart(2, "0") +
      ":" +
      String(remainder).padStart(2, "0");
  }

  function routineCompleted(type, date = today()) {
    initializeMobility();

    return data.mobilityLogs.some(log =>
      log.date === date &&
      log.type === type &&
      log.completed === true
    );
  }

  /* AUDIO & SCREEN WAKE LOCK */

  function initializeAudio() {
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

  function beep(frequency = 650, duration = 0.15) {
    if (!soundEnabled || !audioContext) return;

    try {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;

      gain.gain.setValueAtTime(
        0.12,
        audioContext.currentTime
      );

      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
      );

      oscillator.start();
      oscillator.stop(
        audioContext.currentTime + duration
      );
    } catch (_) {}
  }

  async function acquireWakeLock() {
    try {
      if (
        "wakeLock" in navigator &&
        document.visibilityState === "visible" &&
        session?.running &&
        !wakeLock
      ) {
        const lock = await navigator.wakeLock.request("screen");

        if (!session?.running) {
          await lock.release();
          return;
        }

        wakeLock = lock;

        lock.addEventListener("release", () => {
          if (wakeLock === lock) wakeLock = null;
        });
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  }

  /* SESSION MANAGEMENT */

  window.openMobilityRoutine = function (type) {
    if (!ROUTINES[type]) return;

    initializeMobility();

    if (session && session.type !== type) {
      notify("Finish or discard your current routine first.");
      navigate("train");
      document.getElementById("mobilityCoach")
        ?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (!session) {
      const routine = ROUTINES[type];

      session = {
        type,
        date: today(),
        startedAt: null,
        index: 0,
        remaining: routine.exercises[0].seconds,
        elapsed: 0,
        stageElapsed: 0,
        running: false,
        started: false,
        finished: false,
        lastTick: null,
        lastCue: null,
        stages: []
      };
    }

    navigate("train");
    renderMobility();

    document.getElementById("mobilityCoach")
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
  };

  function currentExercise() {
    if (!session) return null;

    return ROUTINES[session.type]
      .exercises[session.index];
  }

  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }

  function recordStage(action) {
    if (!session) return;

    const exercise = currentExercise();

    session.stages.push({
      index: session.index,
      exercise: exercise.name,
      side: exercise.side || null,
      plannedSeconds: exercise.seconds,
      actualSeconds: Math.round(session.stageElapsed),
      action
    });
  }

  function loadStage(index) {
    session.index = index;
    session.remaining = currentExercise().seconds;
    session.stageElapsed = 0;
    session.lastCue = null;
    session.lastTick = Date.now();
  }

  function finishRoutine() {
    stopTimer();

    session.running = false;
    session.finished = true;

    releaseWakeLock();
    beep(950, 0.5);

    renderMobilityCoach();
  }

  function advanceStage(action = "completed") {
    if (!session || session.finished) return;

    recordStage(action);

    const exercises = ROUTINES[session.type].exercises;

    if (session.index >= exercises.length - 1) {
      finishRoutine();
      return;
    }

    loadStage(session.index + 1);

    beep(850, 0.3);
    renderMobilityCoach();
  }

  function tick() {
    if (!session?.running || session.finished) return;

    const now = Date.now();
    const delta = (now - session.lastTick) / 1000;

    session.lastTick = now;

    if (delta > 5) {
      pauseRoutine();
      notify("Routine paused while the app was inactive.");
      return;
    }

    const activeSeconds = Math.min(
      delta,
      session.remaining
    );

    session.remaining = Math.max(
      0,
      session.remaining - activeSeconds
    );

    session.elapsed += activeSeconds;
    session.stageElapsed += activeSeconds;

    const countdown = Math.ceil(session.remaining);

    if (
      countdown > 0 &&
      countdown <= 3 &&
      countdown !== session.lastCue
    ) {
      session.lastCue = countdown;
      beep(550, 0.12);
    }

    if (session.remaining <= 0) {
      advanceStage("completed");
      return;
    }

    updateTimerDisplay();
  }

  function pauseRoutine() {
    if (!session) return;

    session.running = false;

    stopTimer();
    releaseWakeLock();
    renderMobilityCoach();
  }

  window.toggleMobilityTimer = function () {
    if (!session || session.finished) return;

    if (session.running) {
      tick();

      if (!session.finished) {
        pauseRoutine();
      }

      return;
    }

    initializeAudio();

    if (!session.started) {
      session.startedAt = new Date().toISOString();
    }

    session.started = true;
    session.running = true;
    session.lastTick = Date.now();

    stopTimer();
    timer = setInterval(tick, 200);

    acquireWakeLock();
    beep(700, 0.15);

    renderMobilityCoach();
  };

  window.nextMobilityExercise = function () {
    if (!session || !session.started || session.finished) {
      return;
    }

    const originalIndex = session.index;

    if (session.running) tick();

    if (
      session.finished ||
      session.index !== originalIndex
    ) return;

    advanceStage("skipped");
  };

  window.previousMobilityExercise = function () {
    if (
      !session ||
      session.finished ||
      session.index === 0
    ) return;

    const originalIndex = session.index;

    if (session.running) tick();

    if (
      session.finished ||
      session.index !== originalIndex
    ) return;

    if (session.stageElapsed > 0) {
      recordStage("went_back");
    }

    loadStage(session.index - 1);

    beep(450, 0.2);
    renderMobilityCoach();
  };

  window.finishMobilityEarly = function () {
    if (!session?.started || session.finished) return;

    if (session.running) tick();
    if (session.finished) return;

    pauseRoutine();

    if (!confirm("Finish this routine early?")) return;

    if (session.stageElapsed > 0) {
      recordStage("finished_early");
    }

    finishRoutine();
  };

  window.discardMobilityRoutine = function () {
    if (!session) return;

    if (session.started && !session.finished) {
      pauseRoutine();
    }

    if (
      session.started &&
      !confirm("Discard this unsaved routine?")
    ) return;

    stopTimer();
    releaseWakeLock();

    session = null;
    renderMobility();
  };

  window.toggleMobilitySound = function () {
    soundEnabled = !soundEnabled;

    if (soundEnabled) {
      initializeAudio();
      beep();
    }

    renderMobilityCoach();
  };

  /* COMPLETION & SAVING */

  function completedStageCount() {
    if (!session) return 0;

    return new Set(
      session.stages
        .filter(stage => stage.action === "completed")
        .map(stage => stage.index)
    ).size;
  }

  function isFullCompletion() {
    if (!session) return false;

    return completedStageCount() ===
      ROUTINES[session.type].exercises.length;
  }

  window.saveMobilityRoutine = function () {
    if (!session?.finished) return;

    initializeMobility();

    const status =
      typeof window.programStatus === "function"
        ? window.programStatus(session.date)
        : null;

    const record = {
      id: Date.now().toString(),
      date: session.date,
      type: session.type,
      name: ROUTINES[session.type].name,
      startedAt: session.startedAt,
      finishedAt: new Date().toISOString(),
      plannedSeconds: routineSeconds(session.type),
      actualSeconds: Math.round(session.elapsed),
      completed: isFullCompletion(),
      completedStages: completedStageCount(),
      totalStages: ROUTINES[session.type].exercises.length,
      officialProgram: Boolean(status?.active),
      programWeek: status?.active ? status.week : null,
      notes: document.getElementById("mobilityNotes")
        ?.value.trim() || "",
      stages: session.stages.map(stage => ({ ...stage }))
    };

    data.mobilityLogs.push(record);

    if (!save()) {
      data.mobilityLogs.pop();
      notify("Unable to save routine. Please try again.");
      return;
    }

    session = null;

    render();
    renderMobility();

    notify(
      record.completed
        ? "Routine completed!"
        : "Partial routine saved."
    );
  };

  /* LIFETIME STATISTICS */

  function mobilityStats(type, start = null, end = today()) {
    initializeMobility();

    const records = data.mobilityLogs.filter(log =>
      log.type === type &&
      (!start || log.date >= start) &&
      log.date <= end
    );

    const completedDates = new Set(
      records
        .filter(log => log.completed)
        .map(log => log.date)
    );

    const completedSessions = records.filter(
      log => log.completed
    ).length;

    const seconds = records.reduce(
      (total, log) =>
        total + (Number(log.actualSeconds) || 0),
      0
    );

    return {
      sessions: records.length,
      completedSessions,
      completedDays: completedDates.size,
      partialSessions: records.length - completedSessions,
      minutes: Math.round(seconds / 60),
      dates: Array.from(completedDates).sort()
    };
  }

  function shiftDate(date, days) {
    const parsed = new Date(date + "T12:00:00Z");

    parsed.setUTCDate(parsed.getUTCDate() + days);

    return parsed.toISOString().slice(0, 10);
  }

  function mobilityStreak(type) {
    const dates = mobilityStats(type).dates;
    const completed = new Set(dates);

    let current = 0;
    let longest = 0;
    let running = 0;
    let previous = null;

    let cursor = completed.has(today())
      ? today()
      : shiftDate(today(), -1);

    while (completed.has(cursor)) {
      current++;
      cursor = shiftDate(cursor, -1);
    }

    dates.forEach(date => {
      running =
        previous && shiftDate(previous, 1) === date
          ? running + 1
          : 1;

      longest = Math.max(longest, running);
      previous = date;
    });

    return { current, longest };
  }

  /* TIMER DISPLAY */

  function updateTimerDisplay() {
    if (!session) return;

    const countdown =
      document.getElementById("mobilityCountdown");

    const progress =
      document.getElementById("mobilityStageProgress");

    const elapsed =
      document.getElementById("mobilityElapsed");

    if (countdown) {
      countdown.textContent = formatTime(session.remaining);
    }

    if (progress) {
      const duration = currentExercise().seconds;

      progress.style.width =
        ((duration - session.remaining) / duration * 100) + "%";
    }

    if (elapsed) {
      elapsed.textContent = formatTime(session.elapsed);
    }
  }

  /* USER INTERFACE */

  function routineCard(type) {
    const routine = ROUTINES[type];
    const completed = routineCompleted(type);
    const streak = mobilityStreak(type);

    const movements = new Set(
      routine.exercises.map(exercise => exercise.name)
    ).size;

    return `
      <div class="mobility-routine-card"
           style="--routine-color:${routine.color}">

        <div class="mobility-heading">
          <span class="mobility-icon">${routine.icon}</span>

          <div style="flex:1">
            <strong>${routine.name}</strong>
            <div class="muted small">
              ${routineSeconds(type) / 60} min
              · ${movements} movements
            </div>
          </div>

          <span class="mobility-status ${completed ? "done" : ""}">
            ${completed ? "✓ Done" : "Pending"}
          </span>
        </div>

        <p class="muted small">
          ${routine.description}
        </p>

        <button class="full mobility-primary"
                onclick="openMobilityRoutine('${type}')">
          ${completed ? "Repeat Routine" : "Start Routine"}
        </button>

        <div class="muted small" style="margin-top:10px">
          Current streak: ${streak.current} days
        </div>

      </div>
    `;
  }

  function renderMobilityToday() {
    const container =
      document.getElementById("mobilityToday");

    if (!container) return;

    container.innerHTML = `
      <div class="card">
        <h2>Daily Mobility & Stretching</h2>
        ${routineCard("morning")}
        ${routineCard("evening")}
      </div>
    `;
  }

  function renderMobilityCoach() {
    const container =
      document.getElementById("mobilityCoach");

    if (!container) return;

    if (!session) {
      container.innerHTML = `
        <div class="card">
          <h2>Mobility & Stretching</h2>
          ${routineCard("morning")}
          ${routineCard("evening")}
        </div>
      `;

      return;
    }

    const routine = ROUTINES[session.type];

    if (session.finished) {
      const complete = isFullCompletion();

      container.innerHTML = `
        <div class="card mobility-active"
             style="--routine-color:${routine.color}">

          <div class="mobility-center">
            <div style="font-size:42px">
              ${complete ? "✓" : routine.icon}
            </div>

            <h2>
              ${complete ? "Routine Complete!" : "Session Finished"}
            </h2>

            <p class="muted">${routine.name}</p>

            <div class="mobility-countdown">
              ${formatTime(session.elapsed)}
            </div>

            <p class="muted">
              ${completedStageCount()} of
              ${routine.exercises.length} stages completed
            </p>

            <p class="small">
              ${complete
                ? "This session will count toward your daily routine."
                : "This will be saved as a partial session."}
            </p>
          </div>

          <label for="mobilityNotes">Notes (optional)</label>

          <textarea id="mobilityNotes"
                    placeholder="How did your body feel?"
                    rows="3"></textarea>

          <button class="full mobility-primary"
                  onclick="saveMobilityRoutine()">
            Save Routine
          </button>

          <button class="full secondary"
                  onclick="discardMobilityRoutine()">
            Discard Session
          </button>

        </div>
      `;

      return;
    }

    const exercise = currentExercise();
    const next = routine.exercises[session.index + 1];

    const total = routine.exercises.length;

    const overallPercent =
      Math.min(100, completedStageCount() / total * 100);

    container.innerHTML = `
      <div class="card mobility-active"
           style="--routine-color:${routine.color}">

        <div class="mobility-heading">
          <span style="color:${routine.color}">
            ${routine.icon} ${routine.name}
          </span>

          <span class="muted small">
            Stage ${session.index + 1} / ${total}
          </span>
        </div>

        <div class="mobility-track">
          <div style="width:${overallPercent}%"></div>
        </div>

        <div class="mobility-center">

          <h2>${exercise.name}</h2>

          ${exercise.side ? `
            <div class="mobility-side">
              ${exercise.side.toUpperCase()} SIDE
            </div>
          ` : ""}

          <div id="mobilityCountdown"
               class="mobility-countdown">
            ${formatTime(session.remaining)}
          </div>

          <div class="mobility-track">
            <div id="mobilityStageProgress"
                 style="width:${
                   (exercise.seconds - session.remaining) /
                   exercise.seconds * 100
                 }%">
            </div>
          </div>

          <p class="muted">
            ${exercise.instructions}
          </p>

          <div class="mobility-tip">
            ${exercise.tip}
          </div>

        </div>

        <div class="mobility-controls">

          <button class="secondary"
                  onclick="previousMobilityExercise()"
                  ${session.index === 0 ? "disabled" : ""}>
            ◀ Previous
          </button>

          <button class="mobility-primary"
                  onclick="toggleMobilityTimer()">
            ${session.running
              ? "Pause"
              : session.started
                ? "Resume"
                : "Start"}
          </button>

          <button class="secondary"
                  onclick="nextMobilityExercise()"
                  ${!session.started ? "disabled" : ""}>
            Next ▶
          </button>

        </div>

        <div class="mobility-heading"
             style="margin-top:15px">

          <span class="muted small">
            Elapsed:
            <strong id="mobilityElapsed">
              ${formatTime(session.elapsed)}
            </strong>
          </span>

          <button class="secondary small"
                  onclick="toggleMobilitySound()">
            ${soundEnabled ? "🔊 Sound On" : "🔇 Sound Off"}
          </button>

        </div>

        <div class="mobility-next">
          <div class="muted small">UP NEXT</div>

          <strong>
            ${next
              ? next.name + (next.side ? " — " + next.side : "")
              : "Finish routine"}
          </strong>

          ${next ? `
            <div class="muted small">
              ${next.seconds} seconds
            </div>
          ` : ""}
        </div>

        <details style="margin-top:16px">
          <summary>View Full Routine</summary>

          <div class="mobility-timeline">
            ${routine.exercises.map((item, index) => {
              const done = session.stages.some(stage =>
                stage.index === index &&
                stage.action === "completed"
              );

              return `
                <div class="mobility-timeline-row
                     ${index === session.index ? "current" : ""}">

                  <span>
                    ${done ? "✓" : index === session.index ? "●" : "○"}
                  </span>

                  <div style="flex:1">
                    ${item.name}
                    ${item.side ? " — " + item.side : ""}
                  </div>

                  <span class="muted small">
                    ${formatTime(item.seconds)}
                  </span>

                </div>
              `;
            }).join("")}
          </div>
        </details>

        <button class="full secondary"
                style="margin-top:16px"
                onclick="finishMobilityEarly()"
                ${!session.started ? "disabled" : ""}>
          Finish Early
        </button>

        <button class="full secondary"
                onclick="discardMobilityRoutine()">
          Discard Routine
        </button>

        <p class="muted small">
          Move comfortably. Stop if you experience sharp
          pain, numbness or dizziness.
        </p>

      </div>
    `;
  }

  function renderMobility() {
    initializeMobility();
    renderMobilityToday();
    renderMobilityCoach();
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `
    #mobilityCoach {
      scroll-margin-top: 20px;
    }

    .mobility-routine-card {
      background: rgba(255,255,255,.035);
      border: 1px solid var(--border, #303844);
      border-radius: 14px;
      padding: 15px;
      margin-top: 12px;
    }

    .mobility-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .mobility-icon {
      font-size: 24px;
    }

    .mobility-status {
      font-size: 12px;
      color: var(--muted, #94a3b8);
      white-space: nowrap;
    }

    .mobility-status.done {
      color: #4ade80;
    }

    .mobility-primary {
      background: var(--routine-color, #4ade80) !important;
      color: #111827 !important;
      font-weight: 700;
      border: none;
    }

    .mobility-center {
      text-align: center;
      padding: 20px 0;
    }

    .mobility-countdown {
      font-size: clamp(48px, 15vw, 76px);
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--routine-color, #4ade80);
      line-height: 1.2;
      margin: 15px 0;
    }

    .mobility-side {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 1.5px;
      color: var(--routine-color, #4ade80);
    }

    .mobility-track {
      height: 7px;
      border-radius: 20px;
      overflow: hidden;
      background: #303844;
      margin: 12px 0;
    }

    .mobility-track > div {
      height: 100%;
      background: var(--routine-color, #4ade80);
      border-radius: 20px;
      transition: width .2s linear;
    }

    .mobility-tip {
      padding: 12px;
      border-radius: 10px;
      background: rgba(255,255,255,.045);
      font-size: 13px;
      color: var(--routine-color, #4ade80);
    }

    .mobility-controls {
      display: grid;
      grid-template-columns: 1fr 1.2fr 1fr;
      gap: 8px;
    }

    .mobility-controls button {
      min-height: 52px;
      padding: 8px 4px;
      font-size: 13px;
    }

    .mobility-next {
      padding: 15px;
      border: 1px solid var(--border, #303844);
      border-radius: 12px;
      margin-top: 15px;
    }

    .mobility-timeline {
      margin-top: 12px;
    }

    .mobility-timeline-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 8px;
      border-bottom: 1px solid var(--border, #303844);
      font-size: 13px;
    }

    .mobility-timeline-row.current {
      color: var(--routine-color, #4ade80);
      background: rgba(255,255,255,.045);
      border-radius: 8px;
    }

    .mobility-active textarea {
      width: 100%;
      box-sizing: border-box;
      margin: 10px 0;
    }
  `;

  document.head.appendChild(style);

  /* INSTALL MODULE */

  function installMobility() {
    initializeMobility();

    const todayPage = document.getElementById("today");
    const trainPage = document.getElementById("train");

    if (
      todayPage &&
      !document.getElementById("mobilityToday")
    ) {
      const container = document.createElement("div");
      container.id = "mobilityToday";
      todayPage.appendChild(container);
    }

    if (
      trainPage &&
      !document.getElementById("mobilityCoach")
    ) {
      const container = document.createElement("div");
      container.id = "mobilityCoach";
      trainPage.appendChild(container);
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this, args);
      renderMobilityToday();

      if (!session) {
        renderMobilityCoach();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "today") {
        renderMobilityToday();
      }

      if (page === "train" && !session?.finished) {
        renderMobilityCoach();
      }
    };

    renderMobility();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (session?.running) {
        tick();

        if (!session.finished) {
          pauseRoutine();
        }
      }
    } else {
      renderMobilityToday();
    }
  });

  /* SHARED FUNCTIONS FOR OTHER V8.3 MODULES */

  window.MOBILITY_ROUTINES = ROUTINES;
  window.mobilityRoutineCompleted = routineCompleted;
  window.getMobilityStats = mobilityStats;
  window.getMobilityStreak = mobilityStreak;
  window.renderMobility = renderMobility;

  installMobility();

})();
