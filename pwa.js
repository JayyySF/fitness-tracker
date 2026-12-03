
/* =====================================================
   FITNESS TRACKER V8.3
   App Management, Offline Access & Data Protection
   ===================================================== */

(function () {
  "use strict";

  const VERSION = "8.3.0";

  const BACKUP_KEY = "fitnessTrackerLastBackup";

  const BACKUP_INTERVAL_DAYS = 7;

  const DAY_MS = 86400000;

  let registration = null;
  let deferredInstallPrompt = null;
  let updateAvailable = false;
  let applyingUpdate = false;
  let checkingUpdates = false;
  let resetExpanded = false;
  let backupPrepared = false;

  /* DATA COLLECTIONS */

  const ACTIVITY_COLLECTIONS = [
    "sets",
    "runs",
    "foods",
    "weights",
    "measurements",
    "checkIns",
    "completed",
    "recoveryLogs",
    "weeklyReviews",
    "mobilityLogs",
    "workoutSessions"
  ];

  const DATE_COLLECTIONS = [
    "water",
    "sessionCompletion",
    "supplementLogs"
  ];

  /* UTILITIES */

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeStorageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function safeStorageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.warn(error);
    }
  }

  function isInstalled() {
    return (
      window.matchMedia(
        "(display-mode: standalone)"
      ).matches ||
      navigator.standalone === true
    );
  }

  function isIOS() {
    return (
      /iPad|iPhone|iPod/i.test(
        navigator.userAgent
      ) ||
      (
        navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1
      )
    );
  }

  function isOfflineReady() {
    return Boolean(
      navigator.serviceWorker?.controller
    );
  }

  function formatDate(value) {
    if (!value) return "Never";

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      return "Unknown";
    }

    return date.toLocaleDateString(
      "en-US",
      {
        month: "short",
        day: "numeric",
        year: "numeric"
      }
    );
  }

  function collectionCount(collection) {
    if (Array.isArray(collection)) {
      return collection.length;
    }

    if (
      collection &&
      typeof collection === "object"
    ) {
      return Object.keys(collection).length;
    }

    return 0;
  }

  /* ACTIVITY SUMMARY */

  function activityCounts() {
    const counts = {};

    [
      ...ACTIVITY_COLLECTIONS,
      ...DATE_COLLECTIONS
    ].forEach(key => {
      counts[key] = collectionCount(
        data[key]
      );
    });

    counts.total = Object.values(counts)
      .reduce((a, b) => a + b, 0);

    return counts;
  }

  function templateCount() {
    return collectionCount(
      data.workoutTemplates
    );
  }

  function backupSize() {
    try {
      const bytes = new Blob([
        JSON.stringify(data)
      ]).size;

      if (bytes < 1024) {
        return `${bytes} bytes`;
      }

      if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
      }

      return (
        `${(bytes / 1024 / 1024).toFixed(2)} MB`
      );

    } catch (error) {
      return "Unknown";
    }
  }

  /* BACKUP MANAGEMENT */

  function lastBackup() {
    return safeStorageGet(BACKUP_KEY);
  }

  function daysSinceBackup() {
    const value = lastBackup();

    if (!value) return Infinity;

    const timestamp = Date.parse(value);

    if (!Number.isFinite(timestamp)) {
      return Infinity;
    }

    return Math.max(
      0,
      Math.floor(
        (Date.now() - timestamp) / DAY_MS
      )
    );
  }

  function backupDue() {
    return (
      activityCounts().total > 0 &&
      daysSinceBackup() >= BACKUP_INTERVAL_DAYS
    );
  }

  function downloadFile(
    content,
    filename,
    mimeType
  ) {
    const blob = new Blob(
      [content],
      { type: mimeType }
    );

    const url = URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 30000);
  }

  window.downloadFitnessBackup = function () {
    try {

      /*
        Export the entire data object rather
        than a fixed list of known collections.

        This preserves existing data and
        supports future application features.
      */

      const backup = JSON.stringify(
        data,
        null,
        2
      );

      downloadFile(
        backup,
        `fitness-backup-${today()}.json`,
        "application/json"
      );

      backupPrepared = true;

      renderPWA();

      notify(
        "Backup prepared. Confirm after saving."
      );

    } catch (error) {
      console.error(error);

      notify("Unable to prepare backup.");
    }
  };

  window.confirmFitnessBackup = function () {
    if (!backupPrepared) {
      notify("Download a backup first.");
      return;
    }

    if (!window.confirm(
      "Have you saved your backup file " +
      "somewhere you can access it later?"
    )) return;

    const saved = safeStorageSet(
      BACKUP_KEY,
      new Date().toISOString()
    );

    if (!saved) {
      notify(
        "Backup confirmation could not be stored."
      );
      return;
    }

    backupPrepared = false;

    renderPWA();

    notify("Backup marked as saved.");
  };

  window.openFitnessBackupSettings =
    function () {
      navigate("settings");

      renderPWA();

      document.getElementById(
        "pwaBackupCard"
      )?.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    };

  /* ACTIVITY RESET */

  window.toggleFitnessReset = function () {
    resetExpanded = !resetExpanded;

    renderPWA();

    if (resetExpanded) {
      document.getElementById(
        "fitnessResetConfirmation"
      )?.focus();
    }
  };

  window.resetFitnessActivity = function () {
    const confirmation =
      document.getElementById(
        "fitnessResetConfirmation"
      )?.value;

    if (confirmation !== "RESET") {
      notify("Type RESET to continue.");
      return;
    }

    const approved = window.confirm(
      "This will permanently clear all " +
      "recorded fitness activity on this device.\n\n" +

      "Your program settings, workout templates, " +
      "meal templates and preferences will remain.\n\n" +

      "Make sure you have a backup if you want " +
      "to retain your existing activity.\n\n" +

      "Continue?"
    );

    if (!approved) return;

    let snapshot;

    try {
      snapshot = JSON.stringify(data);

      /*
        Clear recorded activity, including
        historical manual recovery logs.
      */

      ACTIVITY_COLLECTIONS.forEach(key => {
        data[key] = [];
      });

      DATE_COLLECTIONS.forEach(key => {
        data[key] = Array.isArray(data[key])
          ? []
          : {};
      });

      data.preparationChecklist = {};

      /*
        Clear any stored routine completion
        overrides if present.
      */

      if ("routineCompletion" in data) {
        data.routineCompletion =
          Array.isArray(data.routineCompletion)
            ? []
            : {};
      }

      if ("routineLogs" in data) {
        data.routineLogs =
          Array.isArray(data.routineLogs)
            ? []
            : {};
      }

      /*
        Remove saved unfinished sessions
        without deleting workout templates.
      */

      [
        "activeWorkout",
        "activeWorkoutSession",
        "workoutDraft",
        "activeMobilitySession",
        "mobilityDraft",
        "activeRun"
      ].forEach(key => {
        if (key in data) {
          data[key] = null;
        }
      });

      /*
        Start fresh routine statistics
        on the day the reset is performed.
      */

      data.routineTrackingStart = today();

      data.supplementTrackingStart = today();

      if ("mobilityTrackingStart" in data) {
        data.mobilityTrackingStart = today();
      }

      /*
        The following are intentionally
        preserved:

        data.settings
        data.favorites
        data.mealTemplates
        data.supplements
        data.waterGoal
        data.workoutTemplates
        Custom exercise definitions
        Other non-activity preferences
      */

      const saved = save();

      if (saved === false) {
        throw new Error(
          "Activity reset could not be saved."
        );
      }

      safeStorageRemove(BACKUP_KEY);

      resetExpanded = false;
      backupPrepared = false;

      window.alert(
        "Activity data has been cleared. " +
        "Your program and preferences " +
        "have been preserved."
      );

      window.location.reload();

    } catch (error) {
      console.error(error);

      if (snapshot) {
        try {
          data = JSON.parse(snapshot);
          save();
        } catch (restoreError) {
          console.error(restoreError);
        }
      }

      notify(
        "Reset failed. Check your data " +
        "before attempting another reset."
      );
    }
  };

  /* INSTALLATION */

  window.addFitnessToHomeScreen =
    async function () {

      if (isInstalled()) {
        notify(
          "Fitness Tracker is already installed."
        );
        return;
      }

      if (deferredInstallPrompt) {
        try {
          await deferredInstallPrompt.prompt();

          await deferredInstallPrompt.userChoice;

          deferredInstallPrompt = null;

          renderPWA();

        } catch (error) {
          console.error(error);

          notify("Installation is unavailable.");
        }

        return;
      }

      if (isIOS()) {
        window.alert(
          "Install Fitness Tracker on your iPhone:\n\n" +

          "1. Open the website in Safari.\n" +
          "2. Tap the Share button.\n" +
          "3. Choose Add to Home Screen.\n" +
          "4. Tap Add.\n\n" +

          "Open Fitness Tracker using its new " +
          "Home Screen icon."
        );

        return;
      }

      window.alert(
        "Open your browser menu and choose " +
        "Install App or Add to Home Screen, " +
        "if available."
      );
    };

  window.addEventListener(
    "beforeinstallprompt",
    event => {
      event.preventDefault();

      deferredInstallPrompt = event;

      renderPWA();
    }
  );

  window.addEventListener(
    "appinstalled",
    () => {
      deferredInstallPrompt = null;

      renderPWA();
    }
  );

  /* SERVICE WORKER MANAGEMENT */

  function watchWorker(worker) {
    if (!worker) return;

    function checkState() {
      if (worker.state === "installed") {
        if (
          navigator.serviceWorker.controller
        ) {
          updateAvailable = true;
        }

        renderPWA();
      }

      if (worker.state === "activated") {
        renderPWA();
      }

      if (worker.state === "redundant") {
        if (!registration?.waiting) {
          updateAvailable = false;
        }

        renderPWA();
      }
    }

    worker.addEventListener(
      "statechange",
      checkState
    );

    checkState();
  }

  async function registerServiceWorker() {
    if (
      !("serviceWorker" in navigator)
    ) {
      renderPWA();
      return;
    }

    try {
      registration =
        await navigator.serviceWorker.register(
          "./sw.js",
          {
            scope: "./",
            updateViaCache: "none"
          }
        );

      if (
        registration.waiting &&
        navigator.serviceWorker.controller
      ) {
        updateAvailable = true;
      }

      if (registration.installing) {
        watchWorker(
          registration.installing
        );
      }

      registration.addEventListener(
        "updatefound",
        () => {
          watchWorker(
            registration.installing
          );
        }
      );

      renderPWA();

    } catch (error) {
      console.error(
        "Service worker registration failed:",
        error
      );

      renderPWA();
    }
  }

  window.checkFitnessUpdates =
    async function (silent = false) {

      if (checkingUpdates) return;

      if (!navigator.onLine) {
        if (!silent) {
          notify(
            "Connect to the internet " +
            "to check for updates."
          );
        }

        return;
      }

      if (!registration) {
        await registerServiceWorker();
      }

      if (!registration) {
        if (!silent) {
          notify(
            "Update service is unavailable."
          );
        }

        return;
      }

      checkingUpdates = true;

      renderPWA();

      try {
        await registration.update();

        if (registration.waiting) {
          updateAvailable = true;
        }

        if (!silent) {
          if (updateAvailable) {
            notify("An update is available.");
          } else if (registration.installing) {
            notify("Preparing your update.");
          } else {
            notify("No new update found.");
          }
        }

      } catch (error) {
        console.error(error);

        if (!silent) {
          notify("Unable to check for updates.");
        }

      } finally {
        checkingUpdates = false;

        renderPWA();
      }
    };

  window.applyFitnessUpdate = function () {
    if (!registration?.waiting) {
      notify(
        "The update is not ready yet."
      );

      return;
    }

    const approved = window.confirm(
      "Install the available update?\n\n" +

      "Finish and save any active workout, " +
      "run, mobility or stretching session " +
      "before continuing.\n\n" +

      "Your saved fitness data will remain."
    );

    if (!approved) return;

    applyingUpdate = true;

    registration.waiting.postMessage({
      type: "SKIP_WAITING"
    });

    renderPWA();

    /*
      Recover the update controls if the
      service worker does not activate.
    */

    setTimeout(() => {
      if (!applyingUpdate) return;

      applyingUpdate = false;

      renderPWA();

      notify(
        "Update is taking longer than expected. " +
        "Try checking again."
      );
    }, 15000);
  };

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        if (applyingUpdate) {
          applyingUpdate = false;

          window.location.reload();

          return;
        }

        renderPWA();
      }
    );
  }

  /* TODAY CONNECTION STATUS */

  function renderConnectionStatus() {
    const container =
      document.getElementById(
        "pwaConnectionStatus"
      );

    if (!container) return;

    const online = navigator.onLine;

    const offlineReady = isOfflineReady();

    container.innerHTML = `

      <div class="pwa-connection-line">

        <span class="pwa-status-dot"
              style="background:${
                online ? "#4ade80" : "#fbbf24"
              }">
        </span>

        <span>

          ${online ? "Online" : "Offline"}

        </span>

        <span>·</span>

        <span>

          ${offlineReady
            ? "Offline ready"
            : "Offline setup pending"}

        </span>

      </div>

    `;
  }

  /* UPDATE BANNER */

  function renderUpdateBanner() {
    const container =
      document.getElementById(
        "pwaUpdateBanner"
      );

    if (!container) return;

    if (!updateAvailable) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `

      <div class="card pwa-update-banner">

        <div class="pwa-eyebrow">
          APP UPDATE
        </div>

        <h3>A new version is available</h3>

        <p class="muted small">

          Save your active sessions before
          installing the latest update.

        </p>

        <button
          class="full"
          onclick="applyFitnessUpdate()"
          ${applyingUpdate ? "disabled" : ""}>

          ${applyingUpdate
            ? "Installing Update..."
            : "Install Available Update"}

        </button>

      </div>

    `;
  }

  /* BACKUP REMINDER */

  function renderBackupReminder() {
    const container =
      document.getElementById(
        "pwaBackupReminder"
      );

    if (!container) return;

    if (!backupDue()) {
      container.innerHTML = "";
      return;
    }

    const days = daysSinceBackup();

    container.innerHTML = `

      <div class="card pwa-backup-reminder">

        <div class="pwa-eyebrow">
          DATA PROTECTION
        </div>

        <h3>Time for a backup</h3>

        <p class="muted small">

          ${Number.isFinite(days)
            ? `Your last confirmed backup was ${days} days ago.`
            : "You haven't confirmed a saved backup yet."}

          Keep a copy of your progress in
          the iPhone Files app.

        </p>

        <button
          class="secondary full"
          onclick="openFitnessBackupSettings()">

          Back Up My Data

        </button>

      </div>

    `;
  }

  /* SETTINGS UI HELPERS */

  function settingsRow(
    label,
    value,
    color = ""
  ) {
    return `

      <div class="pwa-settings-row">

        <span class="muted">

          ${esc(label)}

        </span>

        <strong style="color:${color || "inherit"}">

          ${esc(value)}

        </strong>

      </div>

    `;
  }

  /* INSTALLATION SETTINGS */

  function installationHTML() {
    return `

      <div class="card">

        <div class="pwa-eyebrow">
          APPLICATION
        </div>

        <h2>App Installation</h2>

        ${settingsRow(
          "Installation",
          isInstalled()
            ? "Installed"
            : "Browser",
          isInstalled()
            ? "#4ade80"
            : ""
        )}

        <p class="muted small">

          Add Fitness Tracker to your
          Home Screen for an app-like
          experience and offline access.

        </p>

        ${!isInstalled() ? `

          <button
            class="secondary full"
            onclick="addFitnessToHomeScreen()">

            Add to Home Screen

          </button>

        ` : `

          <div class="pwa-success-message">

            ✓ Fitness Tracker is running
            as an installed app.

          </div>

        `}

      </div>

    `;
  }

  /* CONNECTION SETTINGS */

  function connectionHTML() {
    const online = navigator.onLine;

    const offlineReady = isOfflineReady();

    return `

      <div class="card">

        <h2>Connection & Updates</h2>

        ${settingsRow(
          "App version",
          `V${VERSION}`
        )}

        ${settingsRow(
          "Connection",
          online ? "Online" : "Offline",
          online ? "#4ade80" : "#fbbf24"
        )}

        ${settingsRow(
          "Offline access",
          offlineReady
            ? "Ready"
            : "Setup pending",
          offlineReady
            ? "#4ade80"
            : "#fbbf24"
        )}

        ${settingsRow(
          "Update status",
          applyingUpdate
            ? "Installing"
            : updateAvailable
              ? "Update available"
              : checkingUpdates
                ? "Checking"
                : "Ready"
        )}

        <button
          class="secondary full"
          onclick="checkFitnessUpdates()"
          ${
            checkingUpdates ||
            applyingUpdate ||
            !online
              ? "disabled"
              : ""
          }>

          ${checkingUpdates
            ? "Checking..."
            : "Check for Updates"}

        </button>

        ${updateAvailable ? `

          <button
            class="full"
            onclick="applyFitnessUpdate()"
            ${applyingUpdate ? "disabled" : ""}>

            ${applyingUpdate
              ? "Installing..."
              : "Install Available Update"}

          </button>

        ` : ""}

        <p class="muted small">

          Updates are downloaded when
          an internet connection is available.

          Saved activity remains on this device.

        </p>

      </div>

    `;
  }

  /* BACKUP SETTINGS */

  function backupHTML() {
    const counts = activityCounts();

    const included = [
      "Strength and running logs",
      "Independent workouts and workout templates",
      "Mobility and stretching sessions",
      "Nutrition and hydration records",
      "Supplement and routine history",
      "Bodyweight and body measurements",
      "Weekly program assessments",
      "Historical recovery records, if any",
      "Training program and app preferences"
    ];

    return `

      <div class="card" id="pwaBackupCard">

        <div class="pwa-eyebrow">
          PRIVATE LOCAL STORAGE
        </div>

        <h2>Data Protection</h2>

        ${settingsRow(
          "Last confirmed backup",
          formatDate(lastBackup())
        )}

        ${settingsRow(
          "Recorded activity entries",
          counts.total.toLocaleString()
        )}

        ${settingsRow(
          "Saved workout templates",
          templateCount()
        )}

        ${settingsRow(
          "Estimated backup size",
          backupSize()
        )}

        <h3>Full Backup Includes</h3>

        <div class="pwa-backup-list">

          ${included.map(item => `

            <div class="pwa-backup-list-row">

              <span style="color:#4ade80">
                ✓
              </span>

              <span>${esc(item)}</span>

            </div>

          `).join("")}

        </div>

        <button
          class="full"
          onclick="downloadFitnessBackup()">

          Download Full Backup

        </button>

        ${backupPrepared ? `

          <div class="pwa-success-message">

            Your backup has been prepared.
            Confirm after saving the file.

          </div>

        ` : ""}

        <button
          class="secondary full"
          onclick="confirmFitnessBackup()"
          ${!backupPrepared ? "disabled" : ""}>

          Confirm Backup Saved

        </button>

        <p class="muted small">

          Save your backup somewhere safe,
          such as the iPhone Files app.

          Use the existing Import Data
          feature in Settings to restore
          a compatible full backup.

        </p>

        <div class="pwa-privacy-note">

          <strong>Your data stays with you.</strong>

          <p class="muted small">

            Fitness data is stored locally.
            No external fitness integrations,
            automatic uploads or cloud
            database synchronization are used.

            Local storage and exported JSON
            files are not encrypted by this app.
            Clearing website data or removing
            the app may cause data loss.

          </p>

        </div>

      </div>

    `;
  }

  /* RESET SETTINGS */

  function resetHTML() {
    const counts = activityCounts();

    return `

      <div class="card pwa-reset-card">

        <h2>Reset Activity Data</h2>

        <p class="muted small">

          Clear recorded activity while
          keeping your program, workout
          templates, nutrition preferences
          and application settings.

        </p>

        ${settingsRow(
          "Strength sets",
          counts.sets
        )}

        ${settingsRow(
          "Running sessions",
          counts.runs
        )}

        ${settingsRow(
          "Independent workouts",
          counts.workoutSessions
        )}

        ${settingsRow(
          "Mobility and stretching",
          counts.mobilityLogs
        )}

        ${settingsRow(
          "Nutrition entries",
          counts.foods
        )}

        ${settingsRow(
          "Bodyweight entries",
          counts.weights
        )}

        ${settingsRow(
          "Weekly assessments",
          counts.weeklyReviews
        )}

        <button
          class="pwa-danger-outline full"
          onclick="toggleFitnessReset()">

          ${resetExpanded
            ? "Cancel Reset"
            : "Reset Activity Data"}

        </button>

        ${resetExpanded ? `

          <div class="pwa-reset-confirmation">

            <strong style="color:#f87171">

              This action is permanent.

            </strong>

            <p class="muted small">

              All recorded activity will
              be deleted, including supplement
              history, hydration, mobility,
              stretching, measurements and
              historical recovery assessments.

              Routine streaks will restart.

            </p>

            <p class="muted small">

              Your saved workout templates,
              program start date, macro targets,
              supplements and meal templates
              will remain.

            </p>

            <label>

              Type RESET to confirm

            </label>

            <input
              id="fitnessResetConfirmation"
              type="text"
              placeholder="RESET"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false">

            <button
              class="pwa-danger-button full"
              onclick="resetFitnessActivity()">

              Permanently Clear Activity

            </button>

          </div>

        ` : ""}

      </div>

    `;
  }

  /* ABOUT SETTINGS */

  function aboutHTML() {
    return `

      <div class="card">

        <div class="pwa-eyebrow">
          FITNESS TRACKER
        </div>

        <h2>About Your App</h2>

        ${settingsRow(
          "Version",
          VERSION
        )}

        ${settingsRow(
          "Tracking",
          "Lifetime"
        )}

        ${settingsRow(
          "Training program",
          "12 weeks"
        )}

        ${settingsRow(
          "Storage",
          "Local device"
        )}

        ${settingsRow(
          "Apple Health",
          "Not connected"
        )}

        ${settingsRow(
          "External database",
          "None"
        )}

        <h3>What's New in V8.3</h3>

        <div class="pwa-feature-list">

          ${[
            "Guided morning mobility",
            "Guided nightly stretching",
            "Independent workout builder",
            "Reusable workout templates",
            "Morning and evening routine dashboard",
            "Creatine and evening vitamins",
            "Simplified weekly assessments",
            "Lifetime routine statistics",
            "Habit adherence and streaks",
            "Expanded performance reports",
            "Updated backup and reset controls"
          ].map(feature => `

            <div class="pwa-backup-list-row">

              <span style="color:#4ade80">
                ✓
              </span>

              <span>${esc(feature)}</span>

            </div>

          `).join("")}

        </div>

        <p class="muted small">

          Built for long-term fitness tracking,
          with or without an active training
          program.

        </p>

      </div>

    `;
  }

  /* MAIN SETTINGS RENDER */

  function renderSettings() {
    const container =
      document.getElementById(
        "pwaSettings"
      );

    if (!container) return;

    /*
      Avoid replacing the confirmation
      input while the user is typing.
    */

    if (
      document.activeElement?.id ===
      "fitnessResetConfirmation"
    ) return;

    const resetValue =
      document.getElementById(
        "fitnessResetConfirmation"
      )?.value || "";

    container.innerHTML = `

      ${installationHTML()}

      ${connectionHTML()}

      ${backupHTML()}

      ${resetHTML()}

      ${aboutHTML()}

    `;

    const resetInput =
      document.getElementById(
        "fitnessResetConfirmation"
      );

    if (resetInput) {
      resetInput.value = resetValue;
    }
  }

  function renderPWA() {
    renderConnectionStatus();

    renderUpdateBanner();

    renderBackupReminder();

    renderSettings();
  }

  /* STYLING */

  const style = document.createElement("style");

  style.textContent = `

    html {
      overscroll-behavior-y: none;
    }

    body {
      -webkit-tap-highlight-color: transparent;
    }

    .pwa-connection-line {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      color: #94a3b8;
      margin: 5px 0 15px;
    }

    .pwa-status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      display: inline-block;
      flex-shrink: 0;
    }

    .pwa-eyebrow {
      font-size: 11px;
      letter-spacing: 1.1px;
      font-weight: 700;
      color: #4ade80;
      margin-bottom: 8px;
    }

    .pwa-settings-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 0;
      border-bottom: 1px solid #303844;
      font-size: 13px;
    }

    .pwa-settings-row strong {
      text-align: right;
      overflow-wrap: anywhere;
    }

    .pwa-settings-row:last-child {
      border-bottom: 0;
    }

    .pwa-update-banner {
      border-color: #4ade80;
      background: linear-gradient(
        145deg,#172c25,#1c222b
      );
    }

    .pwa-backup-reminder {
      border-color: #785b28;
      background: #24211d;
    }

    .pwa-backup-reminder .pwa-eyebrow {
      color: #fbbf24;
    }

    .pwa-success-message {
      padding: 12px;
      margin: 12px 0;
      border: 1px solid #28523b;
      border-radius: 10px;
      background: #172c25;
      color: #86efac;
      font-size: 13px;
      line-height: 1.5;
    }

    .pwa-backup-list,
    .pwa-feature-list {
      margin: 12px 0 18px;
    }

    .pwa-backup-list-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13px;
      line-height: 1.5;
      padding: 6px 0;
    }

    .pwa-privacy-note {
      padding: 15px;
      background: #11161d;
      border: 1px solid #303844;
      border-radius: 11px;
      margin-top: 16px;
    }

    .pwa-privacy-note p {
      margin-bottom: 0;
    }

    .pwa-reset-card {
      border-color: #613333;
    }

    .pwa-danger-outline {
      background: transparent !important;
      color: #f87171 !important;
      border: 1px solid #ef4444 !important;
      margin-top: 15px;
    }

    .pwa-danger-button {
      background: #b91c1c !important;
      color: white !important;
      border: 1px solid #ef4444 !important;
    }

    .pwa-reset-confirmation {
      margin-top: 15px;
      padding: 15px;
      background: #2d1b20;
      border: 1px solid #613333;
      border-radius: 11px;
    }

    #pwaSettings button:disabled {
      opacity: .45;
      cursor: default;
    }

    #pwaBackupCard {
      scroll-margin-top: 20px;
    }

  `;

  document.head.appendChild(style);

  /* MODULE INSTALLATION */

  function installPWA() {
    const todayPage =
      document.getElementById("today");

    const settingsPage =
      document.getElementById("settings");

    if (todayPage) {
      const heading =
        todayPage.querySelector("h1");

      if (
        !document.getElementById(
          "pwaConnectionStatus"
        )
      ) {
        const status =
          document.createElement("div");

        status.id = "pwaConnectionStatus";

        if (heading) {
          heading.after(status);
        } else {
          todayPage.prepend(status);
        }
      }

      if (
        !document.getElementById(
          "pwaUpdateBanner"
        )
      ) {
        const banner =
          document.createElement("div");

        banner.id = "pwaUpdateBanner";

        document.getElementById(
          "pwaConnectionStatus"
        ).after(banner);
      }

      if (
        !document.getElementById(
          "pwaBackupReminder"
        )
      ) {
        const reminder =
          document.createElement("div");

        reminder.id = "pwaBackupReminder";

        todayPage.appendChild(reminder);
      }
    }

    if (
      settingsPage &&
      !document.getElementById("pwaSettings")
    ) {
      const container =
        document.createElement("div");

      container.id = "pwaSettings";

      settingsPage.appendChild(container);
    }

    const previousRender = render;

    render = function (...args) {
      previousRender.apply(this, args);

      renderPWA();
    };

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate(page);

      if (
        page === "today" ||
        page === "settings"
      ) {
        renderPWA();
      }
    };

    renderPWA();

    registerServiceWorker();
  }

  /* CONNECTION EVENTS */

  window.addEventListener("online", () => {
    renderPWA();

    window.checkFitnessUpdates(true);
  });

  window.addEventListener("offline", () => {
    renderPWA();
  });

  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        document.visibilityState === "visible"
      ) {
        renderPWA();

        if (navigator.onLine) {
          window.checkFitnessUpdates(true);
        }
      }
    }
  );

  /* PUBLIC FUNCTIONS */

  window.renderPWA = renderPWA;

  window.getFitnessActivityCounts =
    activityCounts;

  window.getFitnessAppVersion =
    () => VERSION;

  installPWA();

})();
