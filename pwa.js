
/* Fitness Tracker — App Management V8.2 */

(function () {
  "use strict";

  const VERSION = "8.2.0";
  const BACKUP_KEY = "fitnessTrackerLastBackup";
  const BACKUP_INTERVAL = 7 * 86400000;

  let registration = null;
  let deferredInstallPrompt = null;
  let updateAvailable = false;
  let applyingUpdate = false;
  let checkingUpdates = false;
  let resetExpanded = false;
  let connectionMessage = "";

  /* APP STATUS */

  function isInstalled() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone === true
    );
  }

  function offlineReady() {
    return Boolean(
      navigator.serviceWorker &&
      navigator.serviceWorker.controller
    );
  }

  function safe(value) {
    return escapeHTML(String(value ?? ""));
  }

  function getLastBackup() {
    try {
      return localStorage.getItem(BACKUP_KEY);
    } catch (_) {
      return null;
    }
  }

  function backupIsDue() {
    const last = getLastBackup();

    if (!last) return true;

    const timestamp = Date.parse(last);

    return !Number.isFinite(timestamp) ||
      Date.now() - timestamp >= BACKUP_INTERVAL;
  }

  function formatBackupDate(date) {
    if (!date) return "Not confirmed yet";

    const parsed = new Date(date);

    if (!Number.isFinite(parsed.getTime())) {
      return "Unknown";
    }

    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  /* INSTALLATION */

  window.addEventListener(
    "beforeinstallprompt",
    function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      renderPWA();
    }
  );

  window.addEventListener(
    "appinstalled",
    function () {
      deferredInstallPrompt = null;
      renderPWA();
      notify("Fitness Tracker installed.");
    }
  );

  window.installFitnessApp = async function () {
    if (isInstalled()) {
      return notify("Fitness Tracker is already installed.");
    }

    if (deferredInstallPrompt) {
      try {
        await deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;

        deferredInstallPrompt = null;
        renderPWA();

      } catch (_) {
        notify("Use your browser's installation menu.");
      }

      return;
    }

    alert(
      "To install Fitness Tracker on your iPhone:\n\n" +
      "1. Open the app in Safari.\n" +
      "2. Tap the Share button.\n" +
      "3. Select Add to Home Screen.\n" +
      "4. Tap Add.\n\n" +
      "Open Fitness Tracker from your Home Screen."
    );
  };

  /* LOCAL BACKUPS */

  window.downloadFitnessBackup = function () {
    try {
      const backup = JSON.stringify(data, null, 2);

      const blob = new Blob(
        [backup],
        {type: "application/json"}
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;
      link.download =
        "fitness-tracker-backup-" + today() + ".json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        30000
      );

      notify("Backup prepared. Save it to your Files app.");

    } catch (_) {
      notify("Unable to prepare backup.");
    }
  };

  window.confirmFitnessBackup = function () {
    const confirmed = confirm(
      "Have you successfully saved your backup file " +
      "somewhere you can access it later?"
    );

    if (!confirmed) return;

    try {
      localStorage.setItem(
        BACKUP_KEY,
        new Date().toISOString()
      );

      renderPWA();
      notify("Backup date recorded.");

    } catch (_) {
      notify("Unable to record backup date.");
    }
  };

  /* ACTIVITY RECORD COUNTS */

  function countRecords(key) {
    return Array.isArray(data[key])
      ? data[key].length
      : 0;
  }

  function activityCounts() {
    return {
      sets: countRecords("sets"),
      runs: countRecords("runs"),
      foods: countRecords("foods"),
      weights: countRecords("weights"),
      measurements: countRecords("measurements"),
      recovery: countRecords("recoveryLogs"),
      reviews: countRecords("weeklyReviews"),
      checkIns: countRecords("checkIns"),
      supplements: countRecords("supplementLogs"),
      completed: countRecords("completed"),
      hydration: Object.keys(data.water || {}).length,
      sessions: Object.keys(
        data.sessionCompletion || {}
      ).length
    };
  }

  function totalActivityRecords() {
    return Object.values(activityCounts()).reduce(
      (total, count) => total + count,
      0
    );
  }

  /* RESET ACTIVITY DATA */

  window.toggleFitnessReset = function () {
    resetExpanded = !resetExpanded;
    renderPWA();
  };

  window.resetFitnessActivity = function () {
    const input = $("fitnessResetConfirmation");

    if (
      !input ||
      input.value.trim() !== "RESET"
    ) {
      return notify(
        "Type RESET to confirm permanent deletion."
      );
    }

    const confirmed = confirm(
      "This will permanently delete ALL recorded fitness " +
      "activity from this device.\n\n" +
      "Your settings, saved meals, supplements and " +
      "training program will be preserved.\n\n" +
      "This cannot be undone without a backup.\n\n" +
      "Continue?"
    );

    if (!confirmed) return;

    let previousData;

    try {
      previousData = JSON.parse(JSON.stringify(data));
    } catch (_) {
      return notify(
        "Unable to prepare a safe reset. No data was deleted."
      );
    }

    const activityCollections = [
      "sets",
      "runs",
      "foods",
      "weights",
      "measurements",
      "checkIns",
      "completed",
      "recoveryLogs",
      "weeklyReviews",
      "supplementLogs"
    ];

    activityCollections.forEach(key => {
      data[key] = [];
    });

    data.water = {};
    data.sessionCompletion = {};
    data.preparationChecklist = {};

    try {
      if (save() === false) {
        throw new Error("Storage write failed");
      }
    } catch (_) {
      data = previousData;

      return notify(
        "Reset could not be saved. Your records were restored in memory."
      );
    }

    try {
      localStorage.removeItem(BACKUP_KEY);
    } catch (_) {}

    resetExpanded = false;

    alert(
      "Activity data has been cleared.\n\n" +
      "Your training program, saved meals and app " +
      "settings have been preserved.\n\n" +
      "The app will now reload."
    );

    window.location.reload();
  };

  /* SERVICE WORKER */

  function watchWorker(worker) {
    if (!worker) return;

    worker.addEventListener(
      "statechange",
      function () {
        if (
          worker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          updateAvailable = true;
          connectionMessage =
            "A new app version is ready.";

          renderPWA();
        }

        if (worker.state === "activated") {
          renderPWA();
        }

        if (worker.state === "redundant") {
          connectionMessage =
            "The update could not be installed.";

          renderPWA();
        }
      }
    );
  }

  async function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) {
      connectionMessage =
        "Offline installation is not supported by this browser.";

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
        watchWorker(registration.installing);
      }

      registration.addEventListener(
        "updatefound",
        function () {
          watchWorker(registration.installing);
        }
      );

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        function () {
          if (applyingUpdate) {
            window.location.reload();
          } else {
            renderPWA();
          }
        }
      );

      renderPWA();

    } catch (_) {
      connectionMessage =
        "Offline setup could not be completed.";

      renderPWA();
    }
  }

  window.checkFitnessUpdates = async function (
    silent = false
  ) {
    if (checkingUpdates) return;

    if (!navigator.onLine) {
      if (!silent) {
        notify("Connect to the internet to check for updates.");
      }

      return;
    }

    if (!registration) {
      if (!silent) {
        notify("Offline service is not ready yet.");
      }

      return;
    }

    checkingUpdates = true;
    connectionMessage = "Checking for updates...";

    renderPWA();

    try {
      await registration.update();

      if (
        registration.waiting &&
        navigator.serviceWorker.controller
      ) {
        updateAvailable = true;
        connectionMessage =
          "A new app version is ready.";

      } else if (registration.installing) {
        connectionMessage =
          "Downloading app update...";

      } else {
        connectionMessage =
          "No new update detected.";

        if (!silent) {
          notify("No new update detected.");
        }
      }

    } catch (_) {
      connectionMessage =
        "Unable to check for updates.";

      if (!silent) {
        notify("Update check failed. Try again later.");
      }

    } finally {
      checkingUpdates = false;
      renderPWA();
    }
  };

  window.applyFitnessUpdate = function () {
    if (!registration || !registration.waiting) {
      return notify("No update is ready to install.");
    }

    const confirmed = confirm(
      "Finish and save any active workout, run or " +
      "unsaved assessment before installing.\n\n" +
      "Your saved activity data will be preserved.\n\n" +
      "Install the update now?"
    );

    if (!confirmed) return;

    applyingUpdate = true;
    connectionMessage = "Installing update...";

    renderPWA();

    registration.waiting.postMessage({
      type: "SKIP_WAITING"
    });
  };

  /* TODAY CONNECTION STATUS */

  function renderConnectionStatus() {
    const container = $("pwaConnectionStatus");

    if (!container) return;

    const online = navigator.onLine;

    container.innerHTML = `
      <div class="pwa-status">

        <span
          class="pwa-status-dot"
          style="background:${
            online ? "#4ade80" : "#fbbf24"
          }">
        </span>

        <span>
          ${online ? "Online" : "Offline"}
        </span>

        <span>·</span>

        <span>
          ${offlineReady()
            ? "Offline ready"
            : "Offline setup pending"}
        </span>

      </div>
    `;
  }

  /* UPDATE NOTIFICATION */

  function renderUpdateBanner() {
    const container = $("pwaUpdateBanner");

    if (!container) return;

    if (!updateAvailable) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `
      <div class="card pwa-update-card">

        <div class="pwa-eyebrow">
          APP UPDATE AVAILABLE
        </div>

        <h2>Fitness Tracker Update</h2>

        <p class="muted">
          A new version is ready to install.
          Save your current activity before updating.
        </p>

        <button
          class="full pwa-primary"
          onclick="applyFitnessUpdate()">

          Install Available Update

        </button>

      </div>
    `;
  }

  /* BACKUP REMINDER */

  function renderBackupReminder() {
    const container = $("pwaBackupReminder");

    if (!container) return;

    if (
      !backupIsDue() ||
      totalActivityRecords() === 0
    ) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = `
      <div class="card pwa-backup-reminder">

        <div class="pwa-eyebrow pwa-amber">
          PROTECT YOUR PROGRESS
        </div>

        <h2>Back Up Your Fitness Data</h2>

        <p class="muted">
          Your fitness history is stored on this device.
          Save a backup regularly to protect your records.
        </p>

        <button
          class="full secondary"
          onclick="downloadFitnessBackup()">

          Download Full Backup

        </button>

        <button
          class="full secondary"
          onclick="confirmFitnessBackup()">

          I've Saved My Backup

        </button>

      </div>
    `;
  }

  /* SETTINGS CARDS */

  function installationCard() {
    return `
      <div class="card">

        <div class="pwa-eyebrow">
          APP INSTALLATION
        </div>

        <h2>Fitness Tracker App</h2>

        <div class="pwa-detail-row">

          <span>Installation</span>

          <strong style="color:#4ade80">

            ${isInstalled()
              ? "Installed"
              : "Browser mode"}

          </strong>

        </div>

        <p class="muted">

          ${isInstalled()
            ? "Fitness Tracker is running as a standalone app."
            : "Install Fitness Tracker on your Home Screen for a more app-like experience."}

        </p>

        ${!isInstalled() ? `
          <button
            class="full pwa-primary"
            onclick="installFitnessApp()">

            Install Fitness Tracker

          </button>
        ` : ""}

      </div>
    `;
  }

  function connectionCard() {
    return `
      <div class="card">

        <div class="pwa-eyebrow">
          APP MANAGEMENT
        </div>

        <h2>Connection & Updates</h2>

        <div class="pwa-detail-row">

          <span>Internet connection</span>

          <strong style="color:${
            navigator.onLine ? "#4ade80" : "#fbbf24"
          }">

            ${navigator.onLine ? "Online" : "Offline"}

          </strong>

        </div>

        <div class="pwa-detail-row">

          <span>Offline functionality</span>

          <strong>

            ${offlineReady()
              ? "Ready"
              : "Pending"}

          </strong>

        </div>

        <div class="pwa-detail-row">

          <span>App version</span>

          <strong>V${VERSION}</strong>

        </div>

        ${connectionMessage ? `
          <div class="pwa-context">

            ${safe(connectionMessage)}

          </div>
        ` : ""}

        <button
          class="full secondary"
          ${checkingUpdates ? "disabled" : ""}
          onclick="checkFitnessUpdates()">

          ${checkingUpdates
            ? "Checking..."
            : "Check for Updates"}

        </button>

        ${updateAvailable ? `
          <button
            class="full pwa-primary"
            onclick="applyFitnessUpdate()">

            Install Available Update

          </button>
        ` : ""}

      </div>
    `;
  }

  function backupCard() {
    return `
      <div class="card">

        <div class="pwa-eyebrow">
          DATA PROTECTION
        </div>

        <h2>Backup & Privacy</h2>

        <div class="pwa-detail-row">

          <span>Data storage</span>

          <strong>Local device</strong>

        </div>

        <div class="pwa-detail-row">

          <span>External integrations</span>

          <strong>None</strong>

        </div>

        <div class="pwa-detail-row">

          <span>Last confirmed backup</span>

          <strong>

            ${safe(formatBackupDate(getLastBackup()))}

          </strong>

        </div>

        <p class="muted">

          Your fitness data is stored locally in this
          app's browser storage. There is no account,
          cloud database or automatic data sharing.

        </p>

        <button
          class="full pwa-primary"
          onclick="downloadFitnessBackup()">

          Download Full Backup

        </button>

        <button
          class="full secondary"
          onclick="confirmFitnessBackup()">

          I've Saved My Backup

        </button>

        <p class="pwa-note">

          Full backups contain your settings and activity
          history. Use the existing import function in
          Settings to restore a compatible backup.

          Clearing browser or app storage may permanently
          remove your records. Local storage and exported
          backup files are not encrypted by this app.

        </p>

      </div>
    `;
  }

  /* RESET SETTINGS CARD */

  function resetCard() {
    const counts = activityCounts();

    const rows = [
      ["Strength sets", counts.sets],
      ["Running sessions", counts.runs],
      ["Food entries", counts.foods],
      ["Weight entries", counts.weights],
      ["Body measurements", counts.measurements],
      ["Recovery assessments", counts.recovery],
      ["Weekly reviews", counts.reviews],
      ["Supplement logs", counts.supplements],
      ["Hydration days", counts.hydration]
    ];

    return `
      <div class="card pwa-reset-card">

        <div class="pwa-eyebrow pwa-red">
          DATA MANAGEMENT
        </div>

        <h2>Reset Activity Data</h2>

        <p class="muted">

          Clear your recorded activity while keeping
          your training program and app configuration.

        </p>

        <div class="pwa-context">

          <strong>
            ${totalActivityRecords()} stored activity records
          </strong>

          <p>
            Includes workouts, nutrition, recovery
            and other tracking records.
          </p>

        </div>

        <button
          class="full pwa-danger-outline"
          onclick="toggleFitnessReset()">

          ${resetExpanded
            ? "Cancel Reset"
            : "Review Reset Options"}

        </button>

        ${resetExpanded ? `

          <div class="pwa-reset-details">

            <h3>Records to be deleted</h3>

            ${rows.map(([label, count]) => `
              <div class="pwa-detail-row">

                <span>${safe(label)}</span>

                <strong>${count}</strong>

              </div>
            `).join("")}

            <h3>Configuration to be preserved</h3>

            <ul class="pwa-preserved-list">

              <li>Training program and start date</li>
              <li>Calorie and macro targets</li>
              <li>Configured starting weight</li>
              <li>Saved meals and food favorites</li>
              <li>Supplement configuration</li>
              <li>Hydration goal</li>
              <li>App installation and offline setup</li>

            </ul>

            <div class="pwa-warning">

              This deletes all activity history,
              not just the current training program.
              Download a backup first if you want
              to retain any existing records.

            </div>

            <button
              class="full secondary"
              onclick="downloadFitnessBackup()">

              Download Backup Before Reset

            </button>

            <label>

              Type RESET to confirm

            </label>

            <input
              id="fitnessResetConfirmation"
              type="text"
              autocomplete="off"
              autocorrect="off"
              spellcheck="false"
              placeholder="RESET">

            <button
              class="full pwa-danger"
              onclick="resetFitnessActivity()">

              Permanently Reset Activity Data

            </button>

          </div>

        ` : ""}

      </div>
    `;
  }

  /* ABOUT CARD */

  function aboutCard() {
    return `
      <div class="card">

        <div class="pwa-eyebrow">
          ABOUT
        </div>

        <h2>Fitness Tracker</h2>

        <div class="pwa-version">
          Version ${VERSION}
        </div>

        <p class="muted">

          Your personal lifetime fitness tracker,
          built around structured training programs,
          independent workouts and continuous improvement.

        </p>

        <div class="pwa-feature-list">

          <span>✓ Lifetime workout tracking</span>
          <span>✓ Guided training programs</span>
          <span>✓ Treadmill running coach</span>
          <span>✓ Nutrition and supplement tracking</span>
          <span>✓ Recovery assessments</span>
          <span>✓ Lifetime personal records</span>
          <span>✓ Program and lifetime reports</span>
          <span>✓ Local data storage</span>
          <span>✓ Offline-capable app</span>

        </div>

        <p class="pwa-note">

          Training programs are temporary.
          Your fitness history continues with you.

        </p>

      </div>
    `;
  }

  /* MAIN SETTINGS RENDER */

  function renderSettings() {
    const container = $("pwaSettings");

    if (!container) return;

    // Preserve the confirmation field while typing.
    const confirmation = $("fitnessResetConfirmation");

    const confirmationValue =
      confirmation ? confirmation.value : "";

    const wasFocused =
      confirmation &&
      document.activeElement === confirmation;

    container.innerHTML =
      installationCard() +
      connectionCard() +
      backupCard() +
      resetCard() +
      aboutCard();

    const newConfirmation = $("fitnessResetConfirmation");

    if (newConfirmation) {
      newConfirmation.value = confirmationValue;

      if (wasFocused) {
        newConfirmation.focus();
      }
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

    #pwaSettings .card {
      margin-bottom: 16px;
    }

    #pwaSettings h2 {
      margin: 10px 0 15px;
    }

    #pwaSettings h3 {
      font-size: 14px;
      margin: 20px 0 12px;
    }

    #pwaSettings button.full,
    #pwaBackupReminder button.full,
    #pwaUpdateBanner button.full {
      margin-top: 9px;
    }

    .pwa-status {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11px;
      color: var(--muted, #94a3b8);
      margin: 8px 0 15px;
    }

    .pwa-status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .pwa-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1.1px;
      color: #4ade80;
    }

    .pwa-amber {
      color: #fbbf24;
    }

    .pwa-red {
      color: #f87171;
    }

    .pwa-primary {
      background: #4ade80 !important;
      color: #102419 !important;
      font-weight: 700;
    }

    .pwa-danger {
      background: #dc2626 !important;
      color: #ffffff !important;
      font-weight: 700;
    }

    .pwa-danger-outline {
      background: rgba(248,113,113,.07) !important;
      border: 1px solid rgba(248,113,113,.35) !important;
      color: #f87171 !important;
    }

    .pwa-reset-card {
      border-top: 3px solid #f87171 !important;
    }

    .pwa-update-card {
      border-top: 3px solid #4ade80 !important;
    }

    .pwa-backup-reminder {
      border-top: 3px solid #fbbf24 !important;
    }

    .pwa-detail-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 0;
      border-bottom: 1px solid var(--border, #303844);
      font-size: 12px;
    }

    .pwa-detail-row span {
      color: var(--muted, #94a3b8);
    }

    .pwa-detail-row strong {
      text-align: right;
      overflow-wrap: anywhere;
    }

    .pwa-context {
      background: rgba(148,163,184,.07);
      border-radius: 10px;
      padding: 13px;
      margin: 14px 0;
      font-size: 12px;
      line-height: 1.6;
    }

    .pwa-context p {
      margin: 6px 0 0;
      color: var(--muted, #94a3b8);
    }

    .pwa-warning {
      border: 1px solid rgba(248,113,113,.30);
      background: rgba(248,113,113,.08);
      color: #fca5a5;
      border-radius: 10px;
      padding: 14px;
      margin: 18px 0;
      font-size: 12px;
      line-height: 1.7;
    }

    .pwa-reset-details {
      margin-top: 20px;
    }

    .pwa-reset-details label {
      display: block;
      margin-top: 20px;
      margin-bottom: 8px;
      font-size: 12px;
      font-weight: 600;
    }

    .pwa-preserved-list {
      padding-left: 20px;
      font-size: 12px;
      line-height: 2;
      color: var(--muted, #94a3b8);
    }

    .pwa-note {
      font-size: 11px;
      color: var(--muted, #94a3b8);
      line-height: 1.7;
      margin-top: 14px;
    }

    .pwa-version {
      display: inline-block;
      background: rgba(74,222,128,.10);
      color: #4ade80;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12px;
      font-weight: 700;
    }

    .pwa-feature-list {
      display: grid;
      gap: 11px;
      font-size: 12px;
      margin: 20px 0;
      color: #4ade80;
    }

  `;

  document.head.appendChild(style);

  /* INSTALL APP MANAGEMENT */

  function installPWA() {
    const todayPage = $("today");
    const settingsPage = $("settings");

    if (!todayPage || !settingsPage) return;

    if (!$("pwaConnectionStatus")) {
      const status = document.createElement("div");

      status.id = "pwaConnectionStatus";

      const heading = todayPage.querySelector("h1");

      if (heading) {
        heading.after(status);
      } else {
        todayPage.prepend(status);
      }
    }

    if (!$("pwaUpdateBanner")) {
      const banner = document.createElement("div");

      banner.id = "pwaUpdateBanner";

      $("pwaConnectionStatus").after(banner);
    }

    if (!$("pwaBackupReminder")) {
      const reminder = document.createElement("div");

      reminder.id = "pwaBackupReminder";

      todayPage.appendChild(reminder);
    }

    if (!$("pwaSettings")) {
      const settings = document.createElement("div");

      settings.id = "pwaSettings";

      settingsPage.appendChild(settings);
    }

    const previousNavigate = navigate;

    navigate = function (page) {
      previousNavigate.apply(this, arguments);

      if (page === "settings" || page === "today") {
        renderPWA();
      }
    };

    window.addEventListener("online", function () {
      renderPWA();
      window.checkFitnessUpdates(true);
    });

    window.addEventListener("offline", function () {
      renderPWA();
    });

    document.addEventListener(
      "visibilitychange",
      function () {
        if (document.visibilityState === "visible") {
          renderPWA();

          if (navigator.onLine) {
            window.checkFitnessUpdates(true);
          }
        }
      }
    );

    renderPWA();
    registerServiceWorker();
  }

  window.renderPWA = renderPWA;

  installPWA();

})();
