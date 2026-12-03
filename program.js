
const PROGRAM = {
  1: {
    name: "Upper Body Strength",
    exercises: [
      ["Bench Press", 3, 5, 95, 150, true],
      ["Dumbbell Row", 3, 8, 30, 90, true],
      ["Overhead Press", 3, 6, 45, 120, true],
      ["Lat Pulldown", 3, 8, 70, 90, false],
      ["Tricep Pushdown", 3, 12, 25, 60, false],
      ["Bicep Curl", 3, 12, 15, 60, false]
    ],
    run: "15-minute easy treadmill run at conversational effort."
  },
  2: {
    name: "Lower Body Strength",
    exercises: [
      ["Squat", 3, 5, 85, 150, true],
      ["Deadlift", 3, 5, 95, 150, true],
      ["Reverse Lunge", 3, 8, 15, 90, false],
      ["Leg Curl", 3, 12, 40, 60, false],
      ["Standing Calf Raise", 3, 15, 0, 60, false],
      ["Plank", 3, 45, 0, 60, false, "sec"]
    ]
  },
  3: {
    name: "Intervals + Core",
    exercises: [
      ["Dead Bug", 3, 10, 0, 45, false],
      ["Side Plank", 3, 30, 0, 45, false, "sec"],
      ["Bird Dog", 3, 10, 0, 45, false],
      ["Reverse Crunch", 3, 12, 0, 45, false]
    ],
    run: "40-minute treadmill interval session."
  },
  4: {
    name: "Lower Body Hypertrophy",
    exercises: [
      ["Goblet Squat", 3, 12, 30, 90, true],
      ["Romanian Deadlift", 3, 10, 65, 120, true],
      ["Bulgarian Split Squat", 3, 10, 15, 90, false],
      ["Leg Extension", 3, 12, 40, 60, false],
      ["Leg Curl", 3, 12, 40, 60, false],
      ["Standing Calf Raise", 3, 15, 0, 60, false]
    ]
  },
  5: {
    name: "Upper Body Hypertrophy",
    exercises: [
      ["Incline Dumbbell Press", 3, 10, 25, 90, true],
      ["Seated Cable Row", 3, 10, 60, 90, true],
      ["Lat Pulldown", 3, 12, 60, 90, false],
      ["Lateral Raise", 3, 15, 10, 60, false],
      ["Bicep Curl", 3, 12, 15, 60, false],
      ["Tricep Pushdown", 3, 12, 25, 60, false]
    ],
    run: "15-minute easy treadmill run at conversational effort."
  },
  6: {
    name: "Zone 2 + Stability",
    exercises: [
      ["Single Leg Balance", 2, 30, 0, 30, false, "sec"],
      ["Glute Bridge", 2, 15, 0, 45, false],
      ["Bird Dog", 2, 10, 0, 45, false],
      ["Side Plank", 2, 30, 0, 45, false, "sec"]
    ],
    run: "40-minute Zone 2 treadmill run. Maintain conversational effort."
  },
  0: {
    name: "Soccer / Recovery",
    exercises: [],
    run: "Optional recreational soccer, walking, stretching or complete rest."
  }
};

function trainingWeek(date = today()) {
  const elapsed = Math.floor(
    (Date.parse(date) - Date.parse(data.settings.startDate))
    / 86400000
  );
  return Math.max(1, Math.min(12, Math.floor(elapsed / 7) + 1));
}

function trainingPhase(week) {
  if (week === 4 || week === 8) return "Deload";
  if (week <= 3) return "Foundation";
  if (week <= 7) return "Build";
  if (week <= 11) return "Performance";
  return "Assessment";
}

function plannedSets(exercise, week) {
  if (week === 4 || week === 8) {
    return Math.max(1, Math.round(exercise[1] * 0.5));
  }
  if (week <= 2 && !exercise[5]) return 2;
  return exercise[1];
}

function recommendedWeight(exercise, week, day) {
  const [name, sets, reps, startingWeight] = exercise;

  if (startingWeight === 0) return 0;

  const history = data.sets.filter(s =>
    s.exercise === name &&
    s.date < today() &&
    s.guided === true &&
    s.programDay === day &&
    s.programWeek !== 4 &&
    s.programWeek !== 8
  );

  const latestDate = history
    .map(s => s.date)
    .sort()
    .at(-1);

  const lastSession = history.filter(s =>
    s.date === latestDate
  );

  let weight = startingWeight;

  if (lastSession.length) {
    weight = lastSession[0].weight;

    const completedAll =
      lastSession.length >=
        plannedSets(exercise, lastSession[0].programWeek) &&
      lastSession.every(s =>
        s.reps >= reps &&
        s.rir >= 2 &&
        s.weight === weight
      );

    if (completedAll) {
      const increment =
        name.includes("Dumbbell") ||
        name.includes("Curl") ||
        name.includes("Raise") ||
        name.includes("Lunge") ||
        name.includes("Split Squat")
          ? 2.5 : 5;

      weight += increment;
    }
  }

  if (week === 4 || week === 8) {
    weight *= 0.85;
  }

  return Math.round(weight / 2.5) * 2.5;
}

function intervalPlan(week) {
  if (week === 4 || week === 8) {
    return "40 minutes easy at conversational effort.";
  }

  if (week <= 3) {
    return "8 min warm-up • 6 rounds of 2 min hard / 2 min easy • 8 min cooldown.";
  }

  if (week <= 7) {
    return "8 min warm-up • 6 rounds of 3 min hard / 1 min easy • 8 min cooldown.";
  }

  if (week <= 11) {
    return "8 min warm-up • 4 rounds of 4 min hard / 2 min easy • 8 min cooldown.";
  }

  return "40-minute controlled run. Compare pace, heart rate and effort with Week 1.";
}

let selectedProgramDay = new Date().getDay();

function selectProgramDay(day) {
  selectedProgramDay = Number(day);
  renderGuidedWorkout();
}

function guidedSetCount(name, day) {
  return data.sets.filter(s =>
    s.date === today() &&
    s.exercise === name &&
    s.guided === true &&
    s.programDay === day
  ).length;
}

function saveGuidedSet(index) {
  const workout = PROGRAM[selectedProgramDay];
  const exercise = workout.exercises[index];

  const weightInput = $("guidedWeight" + index);
  const repsInput = $("guidedReps" + index);
  const rirInput = $("guidedRir" + index);

  const weight = Number(weightInput.value);
  const reps = Number(repsInput.value);
  const rir = Number(rirInput.value);

  if (
    weightInput.value === "" ||
    repsInput.value === "" ||
    !Number.isFinite(weight) ||
    !Number.isFinite(reps) ||
    weight < 0 ||
    reps <= 0 ||
    !Number.isInteger(reps)
  ) {
    return notify("Enter valid weight and reps");
  }

  const week = trainingWeek();

  if (
    guidedSetCount(exercise[0], selectedProgramDay) >=
    plannedSets(exercise, week)
  ) {
    return notify("All planned sets completed");
  }

  data.sets.push({
    date: today(),
    time: new Date().toISOString(),
    exercise: exercise[0],
    weight,
    reps,
    rir,
    unit: exercise[6] || "reps",
    guided: true,
    programDay: selectedProgramDay,
    programWeek: week
  });

  commit("Set completed");
  startTimer(exercise[4]);
  renderGuidedWorkout();
}

function renderGuidedWorkout() {
  const container = $("guidedWorkout");
  if (!container) return;

  const week = trainingWeek();
  const day = selectedProgramDay;
  const workout = PROGRAM[day];

  const days = [
    "Sunday", "Monday", "Tuesday",
    "Wednesday", "Thursday", "Friday", "Saturday"
  ];

  const totalSets = workout.exercises.reduce(
    (sum, exercise) => sum + plannedSets(exercise, week), 0
  );

  const completedSets = workout.exercises.reduce(
    (sum, exercise) => sum + Math.min(
      guidedSetCount(exercise[0], day),
      plannedSets(exercise, week)
    ), 0
  );

  const percent = totalSets
    ? Math.round(completedSets / totalSets * 100)
    : 0;

  const exerciseCards = workout.exercises.map((exercise, i) => {
    const [name, sets, reps, initialWeight, rest] = exercise;
    const targetSets = plannedSets(exercise, week);
    const completed = guidedSetCount(name, day);
    const finished = completed >= targetSets;
    const weight = recommendedWeight(exercise, week, day);
    const unit = exercise[6] || "reps";

    const latest = [...data.sets].reverse().find(s =>
      s.exercise === name &&
      s.date === today() &&
      s.guided &&
      s.programDay === day
    );

    const previous = [...data.sets].reverse().find(s =>
      s.exercise === name &&
      s.date < today()
    );

    const dots = Array.from(
      {length: targetSets},
      (_, j) => `
        <span class="set-dot ${j < completed ? "done" : ""}">
          ${j < completed ? "✓" : j + 1}
        </span>
      `
    ).join("");

    return `
      <div class="guided-exercise ${finished ? "finished" : ""}">
        <div class="row">
          <strong>${i + 1}. ${name}</strong>
          ${finished ? '<span class="green">✓</span>' : ""}
        </div>

        <p class="muted">
          ${targetSets} sets × ${reps} ${unit}
          · ${rest}s rest
        </p>

        <div class="set-dots">${dots}</div>

        <p class="muted">
          Suggested: ${weight ? weight + " lb" : "Bodyweight"}
          ${previous
            ? "<br>Previous: " + previous.weight +
              " lb × " + previous.reps
            : ""}
        </p>

        ${finished ? `
          <div class="green">Exercise complete</div>
        ` : `
          <div class="grid">
            <div>
              <label>Weight (lb)</label>
              <input
                id="guidedWeight${i}"
                type="number"
                min="0"
                step="0.5"
                value="${latest?.weight ?? weight}">
            </div>
            <div>
              <label>${unit === "sec" ? "Seconds" : "Reps"}</label>
              <input
                id="guidedReps${i}"
                type="number"
                min="1"
                value="${latest?.reps ?? reps}">
            </div>
          </div>

          <label>Reps in reserve / effort</label>
          <select id="guidedRir${i}">
            <option value="0">0 - Maximum effort</option>
            <option value="1">1 - Very hard</option>
            <option value="2" selected>2 - Challenging</option>
            <option value="3">3 - Comfortable</option>
            <option value="4">4+ - Easy</option>
          </select>

          <button class="full"
            onclick="saveGuidedSet(${i})">
            Complete Set ${completed + 1} of ${targetSets}
          </button>
        `}
      </div>
    `;
  }).join("");

  container.innerHTML = `
    <div class="card">
      <div class="muted">
        WEEK ${week} · ${trainingPhase(week).toUpperCase()}
      </div>

      <h2 style="margin-top:10px">Guided Workout</h2>

      <label>Training day</label>
      <select onchange="selectProgramDay(this.value)">
        ${[1,2,3,4,5,6,0].map(d => `
          <option value="${d}" ${d === day ? "selected" : ""}>
            ${days[d]} — ${PROGRAM[d].name}
          </option>
        `).join("")}
      </select>

      <h2>${workout.name}</h2>

      <div class="row">
        <span class="muted">Sets completed</span>
        <strong>${completedSets} / ${totalSets}</strong>
      </div>

      <div class="progress">
        <span style="width:${percent}%;background:#4ade80"></span>
      </div>

      ${week === 4 || week === 8 ? `
        <p class="muted">
          Deload week: reduce training volume and keep effort comfortable.
        </p>
      ` : ""}

      <div id="guidedTimer" class="guided-timer">
        Rest: 00:00
      </div>

      ${day === 3 ? `
        <div class="run-prescription">
          <strong>Treadmill intervals</strong>
          <p>${intervalPlan(week)}</p>
          <p class="muted">
            Hard intervals should feel challenging but controlled,
            not like an all-out sprint.
          </p>
        </div>
      ` : ""}

      ${exerciseCards}

      ${workout.run && day !== 3 ? `
        <div class="run-prescription">
          <strong>Cardio / Activity</strong>
          <p>${workout.run}</p>
        </div>
      ` : ""}

      <p class="muted">
        Dumbbell weights are per hand.
        Machine weights are estimates.
        Adjust all suggested weights to your equipment and ability.
        Warm up before working sets.
      </p>

      <button class="full secondary"
        onclick="document.getElementById('runType').scrollIntoView({behavior:'smooth'})">
        Go to Run Logger
      </button>
    </div>
  `;

  updateGuidedTimer();
}

let guidedRestEnd = 0;
let guidedRestInterval;

function updateGuidedTimer() {
  const display = $("guidedTimer");
  if (!display) return;

  const remaining = Math.max(
    0, Math.ceil((guidedRestEnd - Date.now()) / 1000)
  );

  const minutes = String(
    Math.floor(remaining / 60)
  ).padStart(2, "0");

  const seconds = String(
    remaining % 60
  ).padStart(2, "0");

  display.textContent = remaining
    ? `Rest: ${minutes}:${seconds}`
    : guidedRestEnd
      ? "Rest complete!"
      : "Rest: 00:00";
}

const originalStartTimer = startTimer;

startTimer = function(seconds) {
  originalStartTimer(seconds);

  guidedRestEnd = Date.now() + seconds * 1000;

  clearInterval(guidedRestInterval);
  updateGuidedTimer();

  guidedRestInterval = setInterval(() => {
    updateGuidedTimer();
    if (Date.now() >= guidedRestEnd) {
      clearInterval(guidedRestInterval);
    }
  }, 250);
};

const guidedStyle = document.createElement("style");

guidedStyle.textContent = `
  .guided-exercise {
    padding: 18px 0;
    border-top: 1px solid var(--border);
  }

  .guided-exercise.finished {
    opacity: 0.7;
  }

  .set-dots {
    display: flex;
    gap: 8px;
    margin: 12px 0;
  }

  .set-dot {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #303844;
    color: #9ca3af;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    font-weight: 700;
  }

  .set-dot.done {
    background: #4ade80;
    color: #102419;
  }

  .guided-timer {
    position: sticky;
    top: 8px;
    z-index: 5;
    background: #303844;
    border: 1px solid #4ade80;
    border-radius: 12px;
    text-align: center;
    padding: 14px;
    margin: 14px 0;
    font-size: 20px;
    font-weight: 700;
    color: #4ade80;
  }

  .run-prescription {
    background: #172c25;
    border: 1px solid #28523b;
    padding: 15px;
    border-radius: 12px;
    margin: 15px 0;
  }
`;

document.head.appendChild(guidedStyle);

const guidedContainer = document.createElement("div");
guidedContainer.id = "guidedWorkout";

const trainingPage = $("train");
trainingPage.querySelector("h1").after(guidedContainer);

const originalNavigate = navigate;

navigate = function(page) {
  originalNavigate(page);

  if (page === "train") {
    renderGuidedWorkout();
  }
};

renderGuidedWorkout();
