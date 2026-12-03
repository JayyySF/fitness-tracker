
/* =====================================================
   FITNESS TRACKER V8.3
   Independent Workouts & Reusable Templates
   ===================================================== */

(function () {
  "use strict";

  const DRAFT_KEY = "fitnessTrackerWorkoutDraft";

  const EXERCISES = {
    "Chest": [
      "Bench Press",
      "Incline Bench Press",
      "Dumbbell Bench Press",
      "Incline Dumbbell Press",
      "Dumbbell Fly",
      "Cable Fly",
      "Push-Up",
      "Chest Dip"
    ],

    "Back": [
      "Deadlift",
      "Dumbbell Row",
      "Barbell Row",
      "Seated Cable Row",
      "Lat Pulldown",
      "Pull-Up",
      "Chin-Up",
      "Straight Arm Pulldown"
    ],

    "Shoulders": [
      "Overhead Press",
      "Dumbbell Shoulder Press",
      "Arnold Press",
      "Lateral Raise",
      "Front Raise",
      "Rear Delt Fly",
      "Face Pull",
      "Shrug"
    ],

    "Arms": [
      "Bicep Curl",
      "Barbell Curl",
      "Hammer Curl",
      "Preacher Curl",
      "Cable Curl",
      "Tricep Pushdown",
      "Overhead Tricep Extension",
      "Skull Crusher",
      "Tricep Dip"
    ],

    "Legs": [
      "Squat",
      "Front Squat",
      "Goblet Squat",
      "Romanian Deadlift",
      "Bulgarian Split Squat",
      "Reverse Lunge",
      "Walking Lunge",
      "Step-Up",
      "Sliding Hamstring Curl",
      "Reverse Nordic Curl",
      "Standing Calf Raise",
      "Seated Calf Raise",
      "Glute Bridge",
      "Hip Thrust"
    ],

    "Core & Stability": [
      "Plank",
      "Side Plank",
      "Dead Bug",
      "Bird Dog",
      "Reverse Crunch",
      "Crunch",
      "Hanging Leg Raise",
      "Russian Twist",
      "Pallof Press",
      "Single Leg Balance",
      "Farmer Carry"
    ]
  };

  const TIMED_EXERCISES = [
    "Plank",
    "Side Plank",
    "Single Leg Balance",
    "Farmer Carry"
  ];

  const BODYWEIGHT_EXERCISES = [
    "Push-Up",
    "Pull-Up",
    "Chin-Up",
    "Chest Dip",
    "Tricep Dip",
    "Plank",
    "Side Plank",
    "Dead Bug",
    "Bird Dog",
    "Reverse Crunch",
    "Crunch",
    "Hanging Leg Raise",
    "Single Leg Balance",
    "Sliding Hamstring Curl",
    "Reverse Nordic Curl",
    "Glute Bridge"
  ];

  let activeWorkout = null;
  let workoutTimer = null;
  let restTimer = null;
  let restEnd = 0;
  let restDuration = 90;
  let audioContext = null;
  let selectedCategory = "All";
  let searchQuery = "";
  let exercisePickerOpen = false;
  let historyExpanded = false;
  let templateEditor = null;

  /* DATA INITIALIZATION */

  function initializeWorkouts() {
    if (!Array.isArray(data.workoutSessions)) {
      data.workoutSessions = [];
    }

    if (!Array.isArray(data.workoutTemplates)) {
      data.workoutTemplates = [];
    }

    if (!Array.isArray(data.customExercises)) {
      data.customExercises = [];
    }
  }

  function uid() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }

    return Date.now().toString(36) +
      Math.random().toString(36).slice(2, 10);
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatTime(seconds) {
    seconds = Math.max(0, Math.floor(seconds));

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;

    const result =
      String(minutes).padStart(2, "0") +
      ":" +
      String(remainder).padStart(2, "0");

    return hours > 0
      ? hours + ":" + result
      : result;
  }

  function displayDate(date) {
    return new Date(date + "T12:00:00")
      .toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
  }

  /* ACTIVE WORKOUT DRAFT */

  function saveDraft() {
    try {
      if (activeWorkout) {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify(activeWorkout)
        );
      } else {
        localStorage.removeItem(DRAFT_KEY);
      }

      return true;
    } catch (_) {
      notify("Unable to save workout draft.");
      return false;
    }
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);

      if (!raw) return;

      const draft = JSON.parse(raw);

      if (
        draft.id &&
        draft.startedAt &&
        Array.isArray(draft.exercises)
      ) {
        const alreadySaved = data.workoutSessions.some(
          item => item.id === draft.id
        );

        if (alreadySaved) {
          localStorage.removeItem(DRAFT_KEY);
          return;
        }

        activeWorkout = draft;
        startWorkoutClock();
      }
    } catch (_) {}
  }

  /* EXERCISE LIBRARY */

  function exerciseLibrary() {
    initializeWorkouts();

    const library = [];

    Object.entries(EXERCISES).forEach(
      ([category, exercises]) => {
        exercises.forEach(name => {
          library.push({
            name,
            category,
            unit: TIMED_EXERCISES.includes(name)
              ? "sec"
              : "reps",
            bodyweight: BODYWEIGHT_EXERCISES.includes(name)
          });
        });
      }
    );

    data.customExercises.forEach(exercise => {
      if (!library.some(item =>
        item.name.toLowerCase() ===
        exercise.name.toLowerCase()
      )) {
        library.push(exercise);
      }
    });

    (data.sets || []).forEach(set => {
      if (
        set.exercise &&
        !library.some(item =>
          item.name.toLowerCase() ===
          set.exercise.toLowerCase()
        )
      ) {
        library.push({
          name: set.exercise,
          category: "Other",
          unit: set.unit || "reps",
          bodyweight: false
        });
      }
    });

    return library.sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  function findExercise(name) {
    return exerciseLibrary().find(
      item => item.name.toLowerCase() === name.toLowerCase()
    ) || {
      name,
      category: "Other",
      unit: "reps",
      bodyweight: false
    };
  }

  function exerciseHistory(name, unit = "reps") {
    return (data.sets || [])
      .filter(set =>
        String(set.exercise).toLowerCase() ===
          name.toLowerCase() &&
        (set.unit || "reps") === unit
      )
      .sort((a, b) => {
        const first = a.time || a.date || "";
        const second = b.time || b.date || "";

        return second.localeCompare(first);
      });
  }

  function previousSets(name, unit) {
    const history = exerciseHistory(name, unit);

    if (!history.length) return [];

    const last = history[0];

    return history.filter(set =>
      last.sessionId
        ? set.sessionId === last.sessionId
        : set.date === last.date
    ).reverse();
  }

  function previousBest(name, unit) {
    const history = exerciseHistory(name, unit);

    if (!history.length) return null;

    return history.reduce((best, set) => {
      if (!best) return set;

      const weight = Number(set.weight) || 0;
      const bestWeight = Number(best.weight) || 0;

      if (weight > bestWeight) return set;

      if (
        weight === bestWeight &&
        Number(set.reps) > Number(best.reps)
      ) return set;

      return best;
    }, null);
  }

  /* WORKOUT TIMER */

  function elapsedWorkoutSeconds() {
    if (!activeWorkout) return 0;

    return Math.max(
      0,
      Math.floor(
        (Date.now() -
          Date.parse(activeWorkout.startedAt)) / 1000
      )
    );
  }

  function updateWorkoutClock() {
    const element =
      document.getElementById("independentWorkoutClock");

    if (element) {
      element.textContent =
        formatTime(elapsedWorkoutSeconds());
    }
  }

  function startWorkoutClock() {
    clearInterval(workoutTimer);

    workoutTimer = setInterval(
      updateWorkoutClock,
      1000
    );
  }

  function stopWorkoutClock() {
    clearInterval(workoutTimer);
    workoutTimer = null;
  }

  /* REST TIMER */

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

  function restBeep() {
    try {
      if (!audioContext) return;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.frequency.value = 850;

      gain.gain.setValueAtTime(
        0.15,
        audioContext.currentTime
      );

      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + 0.4
      );

      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.4);
    } catch (_) {}
  }

  function updateRestTimer() {
    const element =
      document.getElementById("independentRestClock");

    if (!restEnd) {
      if (element) element.textContent = "Ready";
      return;
    }

    const remaining = Math.max(
      0,
      Math.ceil((restEnd - Date.now()) / 1000)
    );

    if (element) {
      element.textContent = formatTime(remaining);
    }

    if (remaining <= 0) {
      clearInterval(restTimer);
      restTimer = null;
      restEnd = 0;

      restBeep();

      if (element) {
        element.textContent = "Rest Complete";
      }
    }
  }

  window.startIndependentRest = function (seconds) {
    initializeAudio();

    seconds = Number(seconds);

    if (!Number.isFinite(seconds) || seconds <= 0) {
      return;
    }

    clearInterval(restTimer);

    restDuration = seconds;
    restEnd = Date.now() + seconds * 1000;

    restTimer = setInterval(updateRestTimer, 250);

    updateRestTimer();
  };

  window.adjustIndependentRest = function (seconds) {
    if (!restEnd) return;

    restEnd += Number(seconds) * 1000;

    updateRestTimer();
  };

  window.skipIndependentRest = function () {
    clearInterval(restTimer);

    restTimer = null;
    restEnd = 0;

    updateRestTimer();
  };

  /* CREATE WORKOUT */

  function newSet(weight = 0, reps = 10, rir = 2) {
    return {
      id: uid(),
      weight,
      reps,
      rir,
      completed: false,
      completedAt: null
    };
  }

  function createExercise(name, options = {}) {
    const exercise = findExercise(name);
    const unit = options.unit || exercise.unit || "reps";

    const history = previousSets(name, unit);

    const setCount = Math.min(
      20,
      Math.max(
        1,
        Number(options.setCount) ||
        history.length ||
        3
      )
    );

    const sets = [];

    for (let i = 0; i < setCount; i++) {
      const previous =
        history[i] || history[history.length - 1];

      sets.push(
        newSet(
          previous?.weight ?? options.weight ?? 0,
          previous?.reps ??
            options.reps ??
            (unit === "sec" ? 30 : 10),
          previous?.rir ?? options.rir ?? 2
        )
      );
    }

    return {
      id: uid(),
      name,
      category: exercise.category,
      unit,
      bodyweight: exercise.bodyweight,
      rest: Number(options.rest) || 90,
      sets
    };
  }

  window.startIndependentWorkout = function (templateId = null) {
    initializeWorkouts();

    if (activeWorkout) {
      navigate("train");
      renderIndependentWorkouts();

      document.getElementById("independentWorkouts")
        ?.scrollIntoView({ behavior: "smooth" });

      return;
    }

    const template = data.workoutTemplates.find(
      item => item.id === templateId
    );

    activeWorkout = {
      id: uid(),
      date: today(),
      name: template?.name || "Independent Workout",
      startedAt: new Date().toISOString(),
      templateId: template?.id || null,
      notes: "",
      exercises: template
        ? template.exercises.map(exercise =>
            createExercise(exercise.name, exercise)
          )
        : []
    };

    exercisePickerOpen = !activeWorkout.exercises.length;

    saveDraft();
    startWorkoutClock();

    navigate("train");
    renderIndependentWorkouts();

    document.getElementById("independentWorkouts")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  window.renameIndependentWorkout = function (name) {
    if (!activeWorkout) return;

    activeWorkout.name = name;
    saveDraft();
  };

  window.updateIndependentNotes = function (notes) {
    if (!activeWorkout) return;

    activeWorkout.notes = notes;
    saveDraft();
  };

  /* EXERCISE PICKER */

  window.toggleExercisePicker = function () {
    exercisePickerOpen = !exercisePickerOpen;
    renderIndependentWorkouts();
  };

  window.searchIndependentExercises = function (query) {
    searchQuery = query;
    renderExerciseResults();
  };

  window.filterIndependentExercises = function (category) {
    selectedCategory = category;
    renderExerciseResults();
  };

  window.addIndependentExercise = function (name) {
    if (!activeWorkout) return;

    activeWorkout.exercises.push(
      createExercise(name)
    );

    exercisePickerOpen = false;
    searchQuery = "";
    selectedCategory = "All";

    saveDraft();
    renderIndependentWorkouts();
  };

  window.createCustomExercise = function () {
    initializeWorkouts();

    const name = document.getElementById(
      "customExerciseName"
    )?.value.trim();

    const category = document.getElementById(
      "customExerciseCategory"
    )?.value || "Other";

    const unit = document.getElementById(
      "customExerciseUnit"
    )?.value || "reps";

    if (!name) {
      notify("Enter an exercise name.");
      return;
    }

    if (exerciseLibrary().some(
      item => item.name.toLowerCase() === name.toLowerCase()
    )) {
      notify("This exercise already exists.");
      return;
    }

    const record = {
      name,
      category,
      unit,
      bodyweight: false
    };

    data.customExercises.push(record);

    if (!save()) {
      data.customExercises.pop();
      notify("Unable to save custom exercise.");
      return;
    }

    if (activeWorkout) {
      addIndependentExercise(name);
    } else {
      renderIndependentWorkouts();
    }

    notify("Custom exercise created.");
  };

  window.removeIndependentExercise = function (index) {
    if (!activeWorkout?.exercises[index]) return;

    if (!confirm("Remove this exercise and its sets?")) {
      return;
    }

    activeWorkout.exercises.splice(index, 1);

    saveDraft();
    renderIndependentWorkouts();
  };

  window.moveIndependentExercise = function (index, direction) {
    if (!activeWorkout) return;

    const destination = index + direction;
    const exercises = activeWorkout.exercises;

    if (
      destination < 0 ||
      destination >= exercises.length
    ) return;

    [exercises[index], exercises[destination]] =
      [exercises[destination], exercises[index]];

    saveDraft();
    renderIndependentWorkouts();
  };

  /* SET MANAGEMENT */

  window.addIndependentSet = function (exerciseIndex) {
    const exercise =
      activeWorkout?.exercises[exerciseIndex];

    if (!exercise) return;

    const last = exercise.sets[exercise.sets.length - 1];

    exercise.sets.push(
      newSet(
        last?.weight ?? 0,
        last?.reps ?? (exercise.unit === "sec" ? 30 : 10),
        last?.rir ?? 2
      )
    );

    saveDraft();
    renderIndependentWorkouts();
  };

  window.removeIndependentSet = function (
    exerciseIndex,
    setIndex
  ) {
    const exercise =
      activeWorkout?.exercises[exerciseIndex];

    if (!exercise?.sets[setIndex]) return;

    if (exercise.sets[setIndex].completed) {
      if (!confirm("Remove this completed set?")) return;
    }

    exercise.sets.splice(setIndex, 1);

    saveDraft();
    renderIndependentWorkouts();
  };

  window.updateIndependentSet = function (
    exerciseIndex,
    setIndex,
    field,
    value
  ) {
    const set =
      activeWorkout?.exercises[exerciseIndex]?.sets[setIndex];

    if (!set) return;

    if (!["weight", "reps", "rir"].includes(field)) return;

    if (set.completed) return;

    set[field] = value === "" ? "" : Number(value);

    saveDraft();
  };

  window.updateIndependentRest = function (
    exerciseIndex,
    seconds
  ) {
    const exercise =
      activeWorkout?.exercises[exerciseIndex];

    if (!exercise) return;

    exercise.rest = Number(seconds) || 90;

    saveDraft();
  };

  function validSet(set) {
    return (
      set.weight !== "" &&
      set.reps !== "" &&
      set.rir !== "" &&
      Number.isFinite(Number(set.weight)) &&
      Number(set.weight) >= 0 &&
      Number.isInteger(Number(set.reps)) &&
      Number(set.reps) > 0 &&
      Number.isInteger(Number(set.rir)) &&
      Number(set.rir) >= 0 &&
      Number(set.rir) <= 10
    );
  }

  window.completeIndependentSet = function (
    exerciseIndex,
    setIndex
  ) {
    const exercise =
      activeWorkout?.exercises[exerciseIndex];

    const set = exercise?.sets[setIndex];

    if (!set) return;

    if (set.completed) {
      set.completed = false;
      set.completedAt = null;

      saveDraft();
      renderIndependentWorkouts();

      return;
    }

    if (!validSet(set)) {
      notify("Enter valid weight, reps and RIR.");
      return;
    }

    set.completed = true;
    set.completedAt = new Date().toISOString();

    saveDraft();

    startIndependentRest(exercise.rest);

    renderIndependentWorkouts();
  };

  /* WORKOUT STATISTICS */

  function activeStatistics() {
    if (!activeWorkout) {
      return {
        sets: 0,
        totalSets: 0,
        volume: 0,
        exercises: 0
      };
    }

    let sets = 0;
    let totalSets = 0;
    let volume = 0;
    let exercises = 0;

    activeWorkout.exercises.forEach(exercise => {
      totalSets += exercise.sets.length;

      const completed = exercise.sets.filter(
        set => set.completed
      );

      if (completed.length) exercises++;

      completed.forEach(set => {
        sets++;

        if (exercise.unit !== "sec") {
          volume +=
            Number(set.weight) * Number(set.reps);
        }
      });
    });

    return {
      sets,
      totalSets,
      volume,
      exercises
    };
  }

  /* REUSABLE TEMPLATES */

  function buildTemplate(workout, name) {
    return {
      id: uid(),
      name,
      createdAt: new Date().toISOString(),
      exercises: workout.exercises.map(exercise => {
        const first = exercise.sets.find(
          set => set.completed
        ) || exercise.sets[0];

        return {
          name: exercise.name,
          unit: exercise.unit,
          setCount: Math.max(1, exercise.sets.length),
          weight: Number(first?.weight) || 0,
          reps: Number(first?.reps) ||
            (exercise.unit === "sec" ? 30 : 10),
          rir: Number(first?.rir ?? 2),
          rest: exercise.rest || 90
        };
      })
    };
  }

  window.saveActiveWorkoutTemplate = function () {
    if (!activeWorkout?.exercises.length) {
      notify("Add exercises before saving a template.");
      return;
    }

    const name = prompt(
      "Name your workout template:",
      activeWorkout.name
    )?.trim();

    if (!name) return;

    const template = buildTemplate(
      activeWorkout,
      name
    );

    data.workoutTemplates.push(template);

    if (!save()) {
      data.workoutTemplates.pop();
      notify("Unable to save template.");
      return;
    }

    notify("Workout template saved.");
  };

  window.renameWorkoutTemplate = function (id) {
    const template = data.workoutTemplates.find(
      item => item.id === id
    );

    if (!template) return;

    const name = prompt(
      "Rename template:",
      template.name
    )?.trim();

    if (!name) return;

    const oldName = template.name;
    template.name = name;

    if (!save()) {
      template.name = oldName;
      return;
    }

    renderIndependentWorkouts();
    notify("Template renamed.");
  };

  window.deleteWorkoutTemplate = function (id) {
    const index = data.workoutTemplates.findIndex(
      item => item.id === id
    );

    if (index < 0) return;

    if (!confirm("Delete this workout template?")) {
      return;
    }

    const removed =
      data.workoutTemplates.splice(index, 1)[0];

    if (!save()) {
      data.workoutTemplates.splice(index, 0, removed);
      return;
    }

    renderIndependentWorkouts();
    notify("Template deleted.");
  };

  window.editWorkoutTemplate = function (id) {
    const template = data.workoutTemplates.find(
      item => item.id === id
    );

    if (!template) return;

    templateEditor = JSON.parse(
      JSON.stringify(template)
    );

    renderIndependentWorkouts();
  };

  window.updateTemplateExercise = function (
    index,
    field,
    value
  ) {
    const exercise = templateEditor?.exercises[index];

    if (!exercise) return;

    if (
      !["setCount", "weight", "reps", "rir", "rest"]
        .includes(field)
    ) return;

    exercise[field] = value === "" ? "" : Number(value);
  };

  window.removeTemplateExercise = function (index) {
    if (!templateEditor) return;

    templateEditor.exercises.splice(index, 1);

    renderIndependentWorkouts();
  };

  window.addTemplateExercise = function () {
    if (!templateEditor) return;

    const name = document.getElementById(
      "templateExercisePicker"
    )?.value;

    if (!name) return;

    const exercise = findExercise(name);

    templateEditor.exercises.push({
      name,
      unit: exercise.unit,
      setCount: 3,
      weight: 0,
      reps: exercise.unit === "sec" ? 30 : 10,
      rir: 2,
      rest: 90
    });

    renderIndependentWorkouts();
  };

  window.saveTemplateEdits = function () {
    if (!templateEditor) return;

    if (!templateEditor.exercises.length) {
      notify("A template needs at least one exercise.");
      return;
    }

    const valid = templateEditor.exercises.every(exercise =>
      validSet(exercise) &&
      Number.isInteger(Number(exercise.setCount)) &&
      Number(exercise.setCount) >= 1 &&
      Number(exercise.setCount) <= 20 &&
      Number(exercise.rest) > 0
    );

    if (!valid) {
      notify("Check template sets, weights and reps.");
      return;
    }

    const index = data.workoutTemplates.findIndex(
      item => item.id === templateEditor.id
    );

    if (index < 0) return;

    const original = data.workoutTemplates[index];

    data.workoutTemplates[index] = templateEditor;

    if (!save()) {
      data.workoutTemplates[index] = original;
      return;
    }

    templateEditor = null;

    renderIndependentWorkouts();
    notify("Template updated.");
  };

  window.cancelTemplateEdits = function () {
    templateEditor = null;
    renderIndependentWorkouts();
  };

  /* FINISH WORKOUT */

  window.finishIndependentWorkout = function () {
    if (!activeWorkout) return;

    initializeWorkouts();

    const stats = activeStatistics();

    if (!stats.sets) {
      notify("Complete at least one set first.");
      return;
    }

    if (
      stats.sets < stats.totalSets &&
      !confirm(
        "Some sets are unfinished. Save only completed sets?"
      )
    ) return;

    const workout = activeWorkout;

    const name =
      workout.name.trim() || "Independent Workout";

    const finishedAt = new Date().toISOString();

    const completedExercises = workout.exercises
      .map(exercise => ({
        name: exercise.name,
        unit: exercise.unit,
        category: exercise.category,
        sets: exercise.sets
          .filter(set => set.completed)
          .map(set => ({
            weight: Number(set.weight),
            reps: Number(set.reps),
            rir: Number(set.rir),
            completedAt: set.completedAt
          }))
      }))
      .filter(exercise => exercise.sets.length);

    const sessionRecord = {
      id: workout.id,
      date: workout.date,
      name,
      startedAt: workout.startedAt,
      finishedAt,
      durationSeconds: elapsedWorkoutSeconds(),
      templateId: workout.templateId,
      type: "independent",
      officialProgram: false,
      totalSets: stats.sets,
      totalVolume: stats.volume,
      exerciseCount: stats.exercises,
      notes: workout.notes || "",
      exercises: completedExercises
    };

    const setRecords = [];

    completedExercises.forEach(exercise => {
      exercise.sets.forEach(set => {
        setRecords.push({
          date: workout.date,
          time: set.completedAt || finishedAt,
          exercise: exercise.name,
          weight: set.weight,
          reps: set.reps,
          rir: set.rir,
          unit: exercise.unit,
          guided: false,
          officialProgram: false,
          programWeek: null,
          sessionId: workout.id,
          workoutName: name
        });
      });
    });

    const saveAsTemplate =
      document.getElementById(
        "saveIndependentAsTemplate"
      )?.checked;

    const originalSetCount = data.sets.length;

    data.sets.push(...setRecords);
    data.workoutSessions.push(sessionRecord);

    if (saveAsTemplate) {
      data.workoutTemplates.push(
        buildTemplate(workout, name)
      );
    }

    if (!save()) {
      data.sets.splice(originalSetCount);
      data.workoutSessions.pop();

      if (saveAsTemplate) {
        data.workoutTemplates.pop();
      }

      notify("Unable to save workout. Please try again.");
      return;
    }

    activeWorkout = null;
    exercisePickerOpen = false;

    saveDraft();
    stopWorkoutClock();
    skipIndependentRest();

    render();
    renderIndependentWorkouts();

    notify("Workout saved successfully!");
  };

  window.discardIndependentWorkout = function () {
    if (!activeWorkout) return;

    if (!confirm("Discard this unsaved workout?")) {
      return;
    }

    activeWorkout = null;
    exercisePickerOpen = false;

    saveDraft();
    stopWorkoutClock();
    skipIndependentRest();

    renderIndependentWorkouts();

    notify("Workout discarded.");
  };

  /* WORKOUT HISTORY */

  window.toggleIndependentHistory = function () {
    historyExpanded = !historyExpanded;
    renderIndependentWorkouts();
  };

  window.repeatIndependentWorkout = function (id) {
    if (activeWorkout) {
      notify("Finish your current workout first.");
      return;
    }

    const record = data.workoutSessions.find(
      item => item.id === id
    );

    if (!record) return;

    activeWorkout = {
      id: uid(),
      date: today(),
      name: record.name,
      startedAt: new Date().toISOString(),
      templateId: record.templateId || null,
      notes: "",
      exercises: record.exercises.map(exercise => ({
        ...createExercise(exercise.name, {
          unit: exercise.unit,
          setCount: exercise.sets.length
        }),
        sets: exercise.sets.map(set =>
          newSet(set.weight, set.reps, set.rir)
        )
      }))
    };

    saveDraft();
    startWorkoutClock();

    renderIndependentWorkouts();
  };

  window.deleteIndependentWorkout = function (id) {
    const record = data.workoutSessions.find(
      item => item.id === id
    );

    if (!record) return;

    if (!confirm(
      "Delete this workout and its associated strength records?"
    )) return;

    const oldSessions = data.workoutSessions;
    const oldSets = data.sets;

    data.workoutSessions =
      data.workoutSessions.filter(item => item.id !== id);

    data.sets =
      data.sets.filter(set => set.sessionId !== id);

    if (!save()) {
      data.workoutSessions = oldSessions;
      data.sets = oldSets;
      return;
    }

    render();
    renderIndependentWorkouts();

    notify("Workout deleted.");
  };

  /* EXERCISE PICKER INTERFACE */

  function renderExerciseResults() {
    const container =
      document.getElementById("independentExerciseResults");

    if (!container) return;

    const query = searchQuery.toLowerCase().trim();

    const results = exerciseLibrary().filter(exercise =>
      (
        selectedCategory === "All" ||
        exercise.category === selectedCategory
      ) &&
      (
        !query ||
        exercise.name.toLowerCase().includes(query)
      )
    );

    container.innerHTML = results.length
      ? results.map(exercise => `
          <button class="iw-exercise-option"
                  data-add-exercise="${esc(exercise.name)}">
            <span>
              <strong>${esc(exercise.name)}</strong>
              <span class="muted small">
                ${esc(exercise.category)}
              </span>
            </span>
            <span class="green">＋</span>
          </button>
        `).join("")
      : `<p class="muted">No matching exercises.</p>`;
  }

  function exercisePickerHTML() {
    const categories = [
      "All",
      ...Object.keys(EXERCISES),
      "Other"
    ];

    return `
      <div class="iw-panel">

        <h3>Add Exercise</h3>

        <input type="search"
               placeholder="Search exercises..."
               value="${esc(searchQuery)}"
               oninput="searchIndependentExercises(this.value)">

        <select onchange="filterIndependentExercises(this.value)">
          ${categories.map(category => `
            <option value="${esc(category)}"
              ${selectedCategory === category ? "selected" : ""}>
              ${esc(category)}
            </option>
          `).join("")}
        </select>

        <div id="independentExerciseResults"
             class="iw-exercise-results"></div>

        <details>
          <summary>Create Custom Exercise</summary>

          <input id="customExerciseName"
                 placeholder="Exercise name"
                 maxlength="80">

          <select id="customExerciseCategory">
            ${categories
              .filter(category => category !== "All")
              .map(category => `
                <option>${esc(category)}</option>
              `).join("")}
          </select>

          <select id="customExerciseUnit">
            <option value="reps">Repetitions</option>
            <option value="sec">Timed exercise (seconds)</option>
          </select>

          <button class="full"
                  onclick="createCustomExercise()">
            Create & Add Exercise
          </button>
        </details>

        <button class="full secondary"
                onclick="toggleExercisePicker()">
          Close Exercise Library
        </button>

      </div>
    `;
  }

  /* ACTIVE EXERCISE INTERFACE */

  function exerciseHTML(exercise, index) {
    const best = previousBest(
      exercise.name,
      exercise.unit
    );

    const history = previousSets(
      exercise.name,
      exercise.unit
    );

    const completed = exercise.sets.filter(
      set => set.completed
    ).length;

    return `
      <div class="iw-panel">

        <div class="iw-row">
          <div style="flex:1">
            <h3>${esc(exercise.name)}</h3>
            <div class="muted small">
              ${completed} / ${exercise.sets.length} sets
            </div>
          </div>

          <button class="secondary small"
                  onclick="moveIndependentExercise(${index},-1)"
                  ${index === 0 ? "disabled" : ""}>
            ↑
          </button>

          <button class="secondary small"
                  onclick="moveIndependentExercise(${index},1)"
                  ${index === activeWorkout.exercises.length - 1
                    ? "disabled" : ""}>
            ↓
          </button>
        </div>

        ${best ? `
          <div class="iw-previous">
            Lifetime best:
            <strong>
              ${Number(best.weight) > 0
                ? esc(best.weight) + " lbs × "
                : "BW · "}
              ${esc(best.reps)}
              ${exercise.unit === "sec" ? "sec" : "reps"}
            </strong>
          </div>
        ` : `
          <div class="muted small">
            No previous records
          </div>
        `}

        <div class="iw-set-grid iw-set-header">
          <span>Set</span>
          <span>Previous</span>
          <span>Lbs</span>
          <span>${exercise.unit === "sec" ? "Sec" : "Reps"}</span>
          <span>RIR</span>
          <span>Done</span>
          <span></span>
        </div>

        ${exercise.sets.map((set, setIndex) => {
          const previous = history[setIndex];

          return `
            <div class="iw-set-grid
                 ${set.completed ? "iw-set-completed" : ""}">

              <span>${setIndex + 1}</span>

              <span class="muted iw-previous-set">
                ${previous
                  ? esc(previous.weight) +
                    " × " +
                    esc(previous.reps)
                  : "—"}
              </span>

              <input type="number"
                     min="0"
                     step="0.5"
                     inputmode="decimal"
                     aria-label="Weight in pounds"
                     value="${esc(set.weight)}"
                     ${set.completed ? "disabled" : ""}
                     oninput="updateIndependentSet(
                       ${index},${setIndex},'weight',this.value
                     )">

              <input type="number"
                     min="1"
                     step="1"
                     inputmode="numeric"
                     aria-label="Repetitions or seconds"
                     value="${esc(set.reps)}"
                     ${set.completed ? "disabled" : ""}
                     oninput="updateIndependentSet(
                       ${index},${setIndex},'reps',this.value
                     )">

              <input type="number"
                     min="0"
                     max="10"
                     step="1"
                     inputmode="numeric"
                     aria-label="Reps in reserve"
                     value="${esc(set.rir)}"
                     ${set.completed ? "disabled" : ""}
                     oninput="updateIndependentSet(
                       ${index},${setIndex},'rir',this.value
                     )">

              <button class="iw-complete-set
                      ${set.completed ? "checked" : ""}"
                      aria-label="Toggle set completion"
                      onclick="completeIndependentSet(
                        ${index},${setIndex}
                      )">
                ${set.completed ? "✓" : "○"}
              </button>

              <button class="iw-remove-set"
                      aria-label="Remove set"
                      onclick="removeIndependentSet(
                        ${index},${setIndex}
                      )">
                ×
              </button>

            </div>
          `;
        }).join("")}

        <button class="full secondary"
                onclick="addIndependentSet(${index})">
          + Add Set
        </button>

        <div class="iw-row" style="margin-top:12px">
          <label class="muted small">Rest timer</label>

          <select style="width:auto"
                  onchange="updateIndependentRest(
                    ${index},this.value
                  )">
            ${[30,45,60,90,120,150,180,240,300]
              .map(seconds => `
                <option value="${seconds}"
                  ${exercise.rest === seconds ? "selected" : ""}>
                  ${seconds} sec
                </option>
              `).join("")}
          </select>
        </div>

        <button class="iw-text-button"
                onclick="removeIndependentExercise(${index})">
          Remove Exercise
        </button>

      </div>
    `;
  }

  /* ACTIVE WORKOUT INTERFACE */

  function activeWorkoutHTML() {
    const stats = activeStatistics();

    return `
      <div class="card">

        <div class="iw-row">
          <span class="green small">
            INDEPENDENT WORKOUT
          </span>

          <strong id="independentWorkoutClock"
                  class="green">
            ${formatTime(elapsedWorkoutSeconds())}
          </strong>
        </div>

        <input class="iw-workout-name"
               value="${esc(activeWorkout.name)}"
               maxlength="80"
               placeholder="Workout name"
               oninput="renameIndependentWorkout(this.value)">

        <div class="iw-stat-grid">

          <div>
            <span class="muted small">Exercises</span>
            <strong>${activeWorkout.exercises.length}</strong>
          </div>

          <div>
            <span class="muted small">Sets</span>
            <strong>${stats.sets}/${stats.totalSets}</strong>
          </div>

          <div>
            <span class="muted small">Volume</span>
            <strong>${Math.round(stats.volume)
              .toLocaleString()} lbs</strong>
          </div>

        </div>

        <div class="iw-rest-panel">

          <div class="iw-row">
            <span class="muted small">REST TIMER</span>

            <strong id="independentRestClock">
              ${restEnd
                ? formatTime(
                    Math.max(0,(restEnd-Date.now())/1000)
                  )
                : "Ready"}
            </strong>
          </div>

          <div class="iw-rest-buttons">

            <button class="secondary"
                    onclick="adjustIndependentRest(-15)">
              −15s
            </button>

            <button class="secondary"
                    onclick="startIndependentRest(${restDuration})">
              Start
            </button>

            <button class="secondary"
                    onclick="adjustIndependentRest(15)">
              +15s
            </button>

            <button class="secondary"
                    onclick="skipIndependentRest()">
              Skip
            </button>

          </div>

        </div>

        ${activeWorkout.exercises
          .map(exerciseHTML)
          .join("")}

        <button class="full secondary"
                onclick="toggleExercisePicker()">
          + Add Exercise
        </button>

        ${exercisePickerOpen ? exercisePickerHTML() : ""}

        <label for="independentWorkoutNotes">
          Workout Notes
        </label>

        <textarea id="independentWorkoutNotes"
                  rows="3"
                  placeholder="Optional workout notes..."
                  oninput="updateIndependentNotes(this.value)">${esc(
                    activeWorkout.notes
                  )}</textarea>

        <label class="iw-checkbox">
          <input type="checkbox"
                 id="saveIndependentAsTemplate">
          Save as reusable workout template
        </label>

        <button class="full"
                onclick="finishIndependentWorkout()">
          Finish Workout
        </button>

        <button class="full secondary"
                onclick="saveActiveWorkoutTemplate()">
          Save Template Now
        </button>

        <button class="iw-text-button"
                onclick="discardIndependentWorkout()">
          Discard Workout
        </button>

        <p class="muted small">
          Completed sets are saved to lifetime strength
          history when you finish the workout.
          Your unfinished workout is stored as a local draft.
        </p>

      </div>
    `;
  }

  /* TEMPLATE EDITOR INTERFACE */

  function templateEditorHTML() {
    if (!templateEditor) return "";

    return `
      <div class="iw-panel">

        <h3>Edit ${esc(templateEditor.name)}</h3>

        ${templateEditor.exercises.map((exercise, index) => `
          <div class="iw-panel">

            <strong>${esc(exercise.name)}</strong>

            <div class="iw-template-fields">

              ${[
                ["setCount","Sets",1,20],
                ["weight","Lbs",0,10000],
                ["reps",exercise.unit === "sec"
                  ? "Seconds" : "Reps",1,3600],
                ["rir","RIR",0,10],
                ["rest","Rest (sec)",1,3600]
              ].map(([field,label,min,max]) => `
                <label>
                  <span class="muted small">${label}</span>
                  <input type="number"
                         min="${min}"
                         max="${max}"
                         step="${field === "weight" ? "0.5" : "1"}"
                         value="${esc(exercise[field])}"
                         oninput="updateTemplateExercise(
                           ${index},'${field}',this.value
                         )">
                </label>
              `).join("")}

            </div>

            <button class="iw-text-button"
                    onclick="removeTemplateExercise(${index})">
              Remove Exercise
            </button>

          </div>
        `).join("")}

        <select id="templateExercisePicker">
          ${exerciseLibrary().map(exercise => `
            <option value="${esc(exercise.name)}">
              ${esc(exercise.name)}
            </option>
          `).join("")}
        </select>

        <button class="full secondary"
                onclick="addTemplateExercise()">
          + Add Exercise
        </button>

        <button class="full"
                onclick="saveTemplateEdits()">
          Save Template
        </button>

        <button class="full secondary"
                onclick="cancelTemplateEdits()">
          Cancel
        </button>

      </div>
    `;
  }

  /* TEMPLATE LIBRARY */

  function templatesHTML() {
    return `
      <div class="card">

        <h2>Saved Workouts</h2>

        ${data.workoutTemplates.length
          ? data.workoutTemplates.map(template => `
              <div class="iw-panel">

                <div class="iw-row">
                  <div style="flex:1">
                    <strong>${esc(template.name)}</strong>

                    <div class="muted small">
                      ${template.exercises.length} exercises
                      · ${template.exercises.reduce(
                        (sum, exercise) =>
                          sum + Number(exercise.setCount || 0),
                        0
                      )} sets
                    </div>
                  </div>

                  <button data-start-template="${esc(template.id)}">
                    Start
                  </button>
                </div>

                <details>
                  <summary>View Exercises</summary>

                  ${template.exercises.map(exercise => `
                    <div class="iw-history-row">
                      <span>${esc(exercise.name)}</span>
                      <span class="muted small">
                        ${exercise.setCount} × ${exercise.reps}
                        ${exercise.unit === "sec" ? "sec" : ""}
                      </span>
                    </div>
                  `).join("")}
                </details>

                <div class="iw-template-actions">

                  <button class="secondary"
                          data-edit-template="${esc(template.id)}">
                    Edit
                  </button>

                  <button class="secondary"
                          data-rename-template="${esc(template.id)}">
                    Rename
                  </button>

                  <button class="secondary"
                          data-delete-template="${esc(template.id)}">
                    Delete
                  </button>

                </div>

              </div>
            `).join("")
          : `
            <p class="muted">
              No saved workouts yet. Build your first
              independent workout and save it as a template.
            </p>
          `}

        ${templateEditorHTML()}

      </div>
    `;
  }

  /* HISTORY INTERFACE */

  function historyHTML() {
    const sessions = [...data.workoutSessions]
      .sort((a, b) =>
        String(b.startedAt).localeCompare(
          String(a.startedAt)
        )
      );

    const visible = historyExpanded
      ? sessions
      : sessions.slice(0, 5);

    return `
      <div class="card">

        <h2>Independent Workout History</h2>

        ${visible.length
          ? visible.map(workout => `
              <div class="iw-panel">

                <div class="iw-row">
                  <div>
                    <strong>${esc(workout.name)}</strong>
                    <div class="muted small">
                      ${displayDate(workout.date)}
                    </div>
                  </div>

                  <span class="green small">
                    ${Math.round(
                      workout.durationSeconds / 60
                    )} min
                  </span>
                </div>

                <div class="muted small"
                     style="margin-top:8px">
                  ${workout.exerciseCount} exercises
                  · ${workout.totalSets} sets
                  · ${Math.round(workout.totalVolume)
                    .toLocaleString()} lbs volume
                </div>

                <details>
                  <summary>Workout Details</summary>

                  ${workout.exercises.map(exercise => `
                    <div class="iw-history-exercise">
                      <strong>${esc(exercise.name)}</strong>

                      ${exercise.sets.map((set, index) => `
                        <div class="iw-history-row">
                          <span>Set ${index + 1}</span>
                          <span class="muted small">
                            ${set.weight} lbs × ${set.reps}
                            ${exercise.unit === "sec"
                              ? "sec" : "reps"}
                            · RIR ${set.rir}
                          </span>
                        </div>
                      `).join("")}

                    </div>
                  `).join("")}

                  ${workout.notes ? `
                    <p class="muted small">
                      ${esc(workout.notes)}
                    </p>
                  ` : ""}

                </details>

                <div class="iw-template-actions">

                  <button class="secondary"
                          data-repeat-workout="${esc(workout.id)}">
                    Repeat Workout
                  </button>

                  <button class="secondary"
                          data-delete-workout="${esc(workout.id)}">
                    Delete
                  </button>

                </div>

              </div>
            `).join("")
          : `
            <p class="muted">
              Your completed independent workouts
              will appear here.
            </p>
          `}

        ${sessions.length > 5 ? `
          <button class="full secondary"
                  onclick="toggleIndependentHistory()">
            ${historyExpanded
              ? "Show Recent Workouts"
              : "View All Workouts"}
          </button>
        ` : ""}

      </div>
    `;
  }

  /* MAIN INTERFACE */

  function renderIndependentWorkouts() {
    initializeWorkouts();

    const container =
      document.getElementById("independentWorkouts");

    if (!container) return;

    container.innerHTML = activeWorkout
      ? activeWorkoutHTML()
      : `
        <div class="card">

          <h2>Independent Training</h2>

          <p class="muted small">
            Build your own workout, follow a saved
            template or repeat a previous session.
            Available with or without an active program.
          </p>

          <button class="full"
                  onclick="startIndependentWorkout()">
            + Start Empty Workout
          </button>

          <button class="full secondary"
                  onclick="navigate('train');
                    document.getElementById('runningCoach')
                    ?.scrollIntoView({behavior:'smooth'})">
            Start Guided Run
          </button>

          <button class="full secondary"
                  onclick="navigate('train');
                    document.getElementById('runType')
                    ?.scrollIntoView({behavior:'smooth'})">
            Log Completed Run
          </button>

        </div>

        ${templatesHTML()}
        ${historyHTML()}
      `;

    if (exercisePickerOpen && activeWorkout) {
      renderExerciseResults();
    }

    updateWorkoutClock();
    updateRestTimer();
  }

  /* LIFETIME STATISTICS FOR OTHER MODULES */

  function independentWorkoutStats(
    start = null,
    end = today()
  ) {
    initializeWorkouts();

    const sessions = data.workoutSessions.filter(
      workout =>
        (!start || workout.date >= start) &&
        workout.date <= end
    );

    return {
      sessions: sessions.length,
      trainingDays: new Set(
        sessions.map(workout => workout.date)
      ).size,
      totalSets: sessions.reduce(
        (sum, workout) =>
          sum + Number(workout.totalSets || 0),
        0
      ),
      totalVolume: sessions.reduce(
        (sum, workout) =>
          sum + Number(workout.totalVolume || 0),
        0
      ),
      totalMinutes: Math.round(
        sessions.reduce(
          (sum, workout) =>
            sum + Number(workout.durationSeconds || 0),
          0
        ) / 60
      ),
      templates: data.workoutTemplates.length
    };
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `
    #independentWorkouts {
      scroll-margin-top: 20px;
    }

    .iw-panel {
      background: rgba(255,255,255,.035);
      border: 1px solid var(--border,#303844);
      border-radius: 14px;
      padding: 13px;
      margin: 12px 0;
    }

    .iw-panel h3 {
      margin: 0 0 6px;
      font-size: 16px;
    }

    .iw-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .iw-workout-name {
      font-size: 20px !important;
      font-weight: 700;
      margin: 12px 0;
    }

    .iw-stat-grid {
      display: grid;
      grid-template-columns: repeat(3,1fr);
      gap: 8px;
      margin: 12px 0;
    }

    .iw-stat-grid > div {
      background: rgba(255,255,255,.04);
      border-radius: 10px;
      padding: 10px 5px;
      text-align: center;
    }

    .iw-stat-grid strong {
      display: block;
      font-size: 17px;
      margin-top: 5px;
    }

    .iw-rest-panel {
      position: sticky;
      top: calc(env(safe-area-inset-top,0px) + 8px);
      z-index: 5;
      background: var(--card,#1c222b);
      border: 1px solid #4ade8055;
      border-radius: 12px;
      padding: 12px;
      margin: 15px 0;
    }

    #independentRestClock {
      color: #4ade80;
      font-size: 22px;
      font-variant-numeric: tabular-nums;
    }

    .iw-rest-buttons {
      display: grid;
      grid-template-columns: repeat(4,1fr);
      gap: 5px;
      margin-top: 8px;
    }

    .iw-rest-buttons button {
      padding: 8px 3px;
      font-size: 12px;
    }

    .iw-previous {
      font-size: 12px;
      color: #94a3b8;
      margin: 10px 0;
    }

    .iw-set-grid {
      display: grid;
      grid-template-columns:
        20px minmax(36px,1fr)
        minmax(0,1fr) minmax(0,1fr)
        minmax(0,.7fr) 34px 20px;
      gap: 4px;
      align-items: center;
      text-align: center;
      margin: 5px 0;
      padding: 5px 2px;
      border-radius: 8px;
    }

    .iw-set-header {
      font-size: 10px;
      color: var(--muted,#94a3b8);
      margin-top: 14px;
    }

    .iw-set-grid input {
      width: 100%;
      min-width: 0;
      padding: 8px 2px !important;
      margin: 0 !important;
      font-size: 14px !important;
      text-align: center;
      box-sizing: border-box;
      appearance: textfield;
      -moz-appearance: textfield;
    }

    .iw-set-grid input::-webkit-inner-spin-button,
    .iw-set-grid input::-webkit-outer-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }

    .iw-set-completed {
      background: rgba(74,222,128,.10);
    }

    .iw-previous-set {
      font-size: 10px;
      overflow-wrap: anywhere;
    }

    .iw-complete-set {
      padding: 0 !important;
      width: 34px;
      height: 36px;
      font-size: 20px;
      border: 1px solid var(--border,#303844);
      background: transparent;
      color: #94a3b8;
      border-radius: 8px;
    }

    .iw-complete-set.checked {
      background: #4ade80;
      color: #102419;
      border-color: #4ade80;
    }

    .iw-remove-set {
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
      color: #f87171 !important;
      font-size: 20px;
    }

    .iw-text-button {
      display: block;
      background: transparent !important;
      color: #f87171 !important;
      border: none !important;
      padding: 10px 0;
      font-size: 12px;
    }

    .iw-exercise-results {
      max-height: 340px;
      overflow-y: auto;
      margin: 10px 0;
    }

    .iw-exercise-option {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-align: left;
      background: transparent !important;
      color: var(--text,#f1f5f9) !important;
      border: none;
      border-bottom: 1px solid var(--border,#303844);
      border-radius: 0;
      padding: 13px 5px;
    }

    .iw-exercise-option span span {
      display: block;
      margin-top: 4px;
    }

    .iw-template-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 12px;
    }

    .iw-template-actions button {
      flex: 1;
      font-size: 12px;
      padding: 9px 5px;
    }

    .iw-template-fields {
      display: grid;
      grid-template-columns: repeat(3,minmax(0,1fr));
      gap: 6px;
      margin-top: 10px;
    }

    .iw-template-fields input {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }

    .iw-history-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 8px 0;
      border-bottom: 1px solid var(--border,#303844);
      font-size: 13px;
    }

    .iw-history-exercise {
      margin: 12px 0;
    }

    .iw-checkbox {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 15px 0;
      font-size: 13px;
    }

    .iw-checkbox input {
      width: 20px !important;
      height: 20px !important;
      accent-color: #4ade80;
      flex-shrink: 0;
    }

    #independentWorkouts details {
      margin: 12px 0;
    }

    #independentWorkouts textarea {
      width: 100%;
      box-sizing: border-box;
    }
  `;

  document.head.appendChild(style);

  /* INSTALL MODULE */

  function installWorkouts() {
    initializeWorkouts();
    restoreDraft();

    const trainPage = document.getElementById("train");

    if (!trainPage) return;

    if (!document.getElementById("independentWorkouts")) {
      const container = document.createElement("div");

      container.id = "independentWorkouts";

      trainPage.appendChild(container);

      container.addEventListener("click", event => {
        const button = event.target.closest("button");

        if (!button) return;

        const actions = {
          addExercise: window.addIndependentExercise,
          startTemplate: window.startIndependentWorkout,
          editTemplate: window.editWorkoutTemplate,
          renameTemplate: window.renameWorkoutTemplate,
          deleteTemplate: window.deleteWorkoutTemplate,
          repeatWorkout: window.repeatIndependentWorkout,
          deleteWorkout: window.deleteIndependentWorkout
        };

        Object.entries(actions).some(([key, action]) => {
          if (button.dataset[key] === undefined) {
            return false;
          }

          action(button.dataset[key]);

          return true;
        });
      });
    }

    if (!document.getElementById("independentQuickLink")) {
      const shortcut = document.createElement("div");

      shortcut.id = "independentQuickLink";
      shortcut.className = "card";

      shortcut.innerHTML = `
        <button class="full secondary"
                onclick="document.getElementById(
                  'independentWorkouts'
                )?.scrollIntoView({behavior:'smooth'})">
          Independent Training & Saved Workouts
        </button>
      `;

      trainPage.querySelector("h1")?.after(shortcut);
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this,args);

      initializeWorkouts();

      if (!activeWorkout && !templateEditor) {
        renderIndependentWorkouts();
      }
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (page === "train") {
        renderIndependentWorkouts();
      }
    };

    renderIndependentWorkouts();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (activeWorkout) saveDraft();
    } else {
      updateWorkoutClock();
      updateRestTimer();
    }
  });

  window.addEventListener("pagehide", () => {
    if (activeWorkout) saveDraft();
  });

  /* SHARED V8.3 FUNCTIONS */

  window.getIndependentWorkoutStats =
    independentWorkoutStats;

  window.renderIndependentWorkouts =
    renderIndependentWorkouts;

  window.getActiveIndependentWorkout = function () {
    return activeWorkout;
  };

  window.clearIndependentWorkoutDraft = function () {
    activeWorkout = null;
    templateEditor = null;
    exercisePickerOpen = false;

    stopWorkoutClock();
    skipIndependentRest();

    localStorage.removeItem(DRAFT_KEY);

    renderIndependentWorkouts();
  };

  installWorkouts();

})();
