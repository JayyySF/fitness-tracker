
/* Fitness Tracker V8.0 — App Installation & Offline Support */

(() => {
  "use strict";

  const VERSION = "8.0.0";
  const BACKUP_KEY = "fitnessTrackerLastBackup";
  const BACKUP_INTERVAL = 7;

  let registration = null;
  let installPrompt = null;
  let updateAvailable = false;
  let offlineReady = false;
  let applyingUpdate = false;
  let registrationError = false;

  function isInstalled() {
    return (
      window.matchMedia(
        "(display-mode: standalone)"
      ).matches ||
      window.navigator.standalone === true
    );
  }

  function isIOS() {
    return (
      /iPad|iPhone|iPod/.test(
        navigator.userAgent
      ) ||
      (
        navigator.platform === "MacIntel" &&
        navigator.maxTouchPoints > 1
      )
    );
  }

  function lastBackup() {
    try {
      return localStorage.getItem(
        BACKUP_KEY
      );
    } catch {
      return null;
    }
  }

  function daysSinceBackup() {
    const last = lastBackup();

    if (!last) return null;

    const timestamp = new Date(last).getTime();

    if (!Number.isFinite(timestamp)) {
      return null;
    }

    return Math.max(
      0,
      Math.floor(
        (Date.now() - timestamp) / 86400000
      )
    );
  }

  function backupDue() {
    const days = daysSinceBackup();

    return days === null ||
      days >= BACKUP_INTERVAL;
  }

  function backupLabel() {
    const days = daysSinceBackup();

    if (days === null) {
      return "No backup confirmed";
    }

    if (days === 0) {
      return "Backed up today";
    }

    if (days === 1) {
      return "Backed up yesterday";
    }

    return days + " days since backup";
  }

  function markBackup() {
    try {
      localStorage.setItem(
        BACKUP_KEY,
        new Date().toISOString()
      );

      renderPWA();

      notify("Backup date recorded");
    } catch {
      notify("Unable to record backup date");
    }
  }

  function createBackup() {
    try {
      const content = JSON.stringify(
        data,
        null,
        2
      );

      const blob = new Blob(
        [content],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);

      const link =
        document.createElement("a");

      link.href = url;

      link.download =
        "fitness-backup-" +
        today() +
        ".json";

      document.body.appendChild(link);

      link.click();
      link.remove();

      setTimeout(
        () => URL.revokeObjectURL(url),
        60000
      );

      notify("Backup prepared. Save it to Files.");

      if (
        confirm(
          "After verifying your backup is saved, confirm to record today's backup date."
        )
      ) {
        markBackup();
      }
    } catch (error) {
      console.error(error);

      notify("Unable to create backup");
    }
  }

  function statusRow(
    label,
    value,
    color = "#94a3b8"
  ) {
    return `
      <div class="pwa-status-row">
        <span>${label}</span>

        <strong style="color:${color}">
          ${value}
        </strong>
      </div>
    `;
  }

  function installationInstructions() {
    if (isInstalled()) {
      return `
        <div class="pwa-success-box">
          <strong>App installed</strong>

          <p>
            You are running Fitness Tracker
            in standalone app mode.
          </p>
        </div>
      `;
    }

    if (installPrompt) {
      return `
        <button
          type="button"
          class="full"
          id="pwaInstallButton">
          Install Fitness Tracker
        </button>
      `;
    }

    if (isIOS()) {
      return `
        <div class="pwa-instructions">

          <strong>
            Install on your iPhone
          </strong>

          <div class="pwa-step">
            <span>1</span>
            Open Fitness Tracker in Safari.
          </div>

          <div class="pwa-step">
            <span>2</span>
            Tap the Share button.
          </div>

          <div class="pwa-step">
            <span>3</span>
            Select Add to Home Screen.
          </div>

          <div class="pwa-step">
            <span>4</span>
            Enable Open as Web App if shown,
            then tap Add.
          </div>

          <div class="pwa-step">
            <span>5</span>
            Launch Fitness from your
            home screen.
          </div>

        </div>
      `;
    }

    return `
      <p class="pwa-muted">
        Use your browser's Install App
        or Add to Home Screen option,
        if available.
      </p>
    `;
  }

  async function installApp() {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch (error) {
      console.error(error);
    }

    installPrompt = null;

    renderPWA();
  }

  async function checkForUpdates(
    showMessage = false
  ) {
    if (!navigator.onLine) {
      if (showMessage) {
        notify("Connect to the internet to check for updates");
      }

      return;
    }

    if (!registration) {
      if (showMessage) {
        notify("Offline support is not initialized");
      }

      return;
    }

    try {
      await registration.update();

      if (registration.waiting) {
        updateAvailable = true;
      }

      renderPWA();

      if (showMessage) {
        notify(
          updateAvailable
            ? "An update is ready"
            : "Update check complete"
        );
      }
    } catch (error) {
      if (showMessage) {
        notify("Unable to check for updates");
      }
    }
  }

  function applyUpdate() {
    if (!registration?.waiting) {
      return notify(
        "No update is currently ready"
      );
    }

    if (
      !confirm(
        "Finish your workout and save any unsaved entries before updating. Reload the app now?"
      )
    ) return;

    applyingUpdate = true;

    registration.waiting.postMessage({
      type: "SKIP_WAITING"
    });
  }

  function renderConnectionStatus() {
    const root = $("pwaConnectionStatus");

    if (!root) return;

    const online = navigator.onLine;

    root.innerHTML = `
      <span class="pwa-dot"
        style="background:${
          online ? "#4ade80" : "#fbbf24"
        }">
      </span>

      <span>
        ${online ? "Online" : "Offline"}
      </span>

      <span class="pwa-status-divider">
        ·
      </span>

      <span>
        ${
          offlineReady
            ? "Offline ready"
            : registrationError
              ? "Offline setup unavailable"
              : "Preparing offline support"
        }
      </span>
    `;
  }

  function renderUpdateBanner() {
    const root = $("pwaUpdateBanner");

    if (!root) return;

    root.hidden = !updateAvailable;

    if (!updateAvailable) {
      root.innerHTML = "";
      return;
    }

    root.innerHTML = `
      <div class="pwa-update-card">

        <div>
          <strong>
            App update available
          </strong>

          <p>
            Update when you have finished
            your workout.
          </p>
        </div>

        <button
          type="button"
          id="pwaUpdateNow">
          Update
        </button>

      </div>
    `;

    $("pwaUpdateNow").onclick =
      applyUpdate;
  }

  function renderBackupReminder() {
    const root = $("pwaBackupReminder");

    if (!root) return;

    root.hidden = !backupDue();

    if (!backupDue()) {
      root.innerHTML = "";
      return;
    }

    root.innerHTML = `
      <div class="card pwa-backup-card">

        <div class="pwa-eyebrow">
          PROTECT YOUR PROGRESS
        </div>

        <h2>Backup Reminder</h2>

        <p class="pwa-muted">
          ${backupLabel()}.
          Keep a copy of your fitness data
          in case your phone or browser
          storage is reset.
        </p>

        <button
          type="button"
          class="secondary full"
          id="pwaQuickBackup">
          Download Backup
        </button>

      </div>
    `;

    $("pwaQuickBackup").onclick =
      createBackup;
  }

  function renderSettings() {
    const root = $("pwaSettings");

    if (!root) return;

    const online = navigator.onLine;

    root.innerHTML = `
      <div class="card">

        <div class="pwa-eyebrow">
          APPLICATION
        </div>

        <h2>App Installation</h2>

        <div class="pwa-app-identity">

          <img
            src="./icon.svg"
            alt="Fitness Tracker icon">

          <div>
            <strong>Fitness Tracker</strong>

            <div class="pwa-muted">
              Version ${VERSION}
            </div>

            <div class="pwa-muted">
              Private fitness companion
            </div>
          </div>

        </div>

        ${installationInstructions()}

      </div>

      <div class="card">

        <h2>Connection & Updates</h2>

        ${statusRow(
          "Connection",
          online ? "Online" : "Offline",
          online ? "#4ade80" : "#fbbf24"
        )}

        ${statusRow(
          "Offline support",
          offlineReady
            ? "Ready"
            : registrationError
              ? "Unavailable"
              : "Preparing",
          offlineReady
            ? "#4ade80"
            : "#fbbf24"
        )}

        ${statusRow(
          "App mode",
          isInstalled()
            ? "Installed"
            : "Browser"
        )}

        ${statusRow(
          "Application version",
          VERSION
        )}

        ${statusRow(
          "Update status",
          updateAvailable
            ? "Update available"
            : "No pending update",
          updateAvailable
            ? "#fbbf24"
            : "#94a3b8"
        )}

        <button
          type="button"
          class="secondary full"
          id="pwaCheckUpdates">
          Check for Updates
        </button>

        ${
          updateAvailable
            ? `
              <button
                type="button"
                class="full"
                id="pwaApplyUpdate">
                Install Available Update
              </button>
            `
            : ""
        }

        <p class="pwa-muted">
          Updates are checked when you open
          the app or return to it online.
          They are not intentionally applied
          during an active session.
        </p>

      </div>

      <div class="card">

        <h2>Data Protection</h2>

        ${statusRow(
          "Storage",
          "Local device",
          "#4ade80"
        )}

        ${statusRow(
          "Cloud synchronization",
          "Disabled"
        )}

        ${statusRow(
          "Health integrations",
          "Disabled"
        )}

        ${statusRow(
          "Backup status",
          backupLabel(),
          backupDue()
            ? "#fbbf24"
            : "#4ade80"
        )}

        <button
          type="button"
          class="full"
          id="pwaBackup">
          Download Complete Backup
        </button>

        <button
          type="button"
          class="secondary full"
          id="pwaConfirmBackup">
          Confirm Backup Saved
        </button>

        <p class="pwa-muted">
          A backup reminder appears every
          seven days until you confirm
          that a backup has been saved.
        </p>

        <div class="pwa-warning-box">

          <strong>
            Important storage information
          </strong>

          <p>
            Your fitness records are stored
            on this device. They are not
            automatically uploaded or
            synchronized.
          </p>

          <p>
            Clearing browser data, removing
            the app, changing devices or
            operating system storage cleanup
            may result in lost records.
          </p>

          <p>
            Keep regular JSON backups.
          </p>

        </div>

      </div>

      <div class="card">

        <h2>Fitness Tracker</h2>

        <p class="pwa-muted">
          Your complete 12-week strength,
          running, nutrition and recovery
          program.
        </p>

        <div class="pwa-feature">
          Core fitness tracking
        </div>

        <div class="pwa-feature">
          Guided lifting program
        </div>

        <div class="pwa-feature">
          Nutrition and supplements
        </div>

        <div class="pwa-feature">
          Interactive treadmill coach
        </div>

        <div class="pwa-feature">
          Advanced progress dashboard
        </div>

        <div class="pwa-feature">
          Recovery and weekly assessments
        </div>

        <div class="pwa-feature">
          Comprehensive performance report
        </div>

        <div class="pwa-feature">
          Offline support and installation
        </div>

        <p class="pwa-footer">
          FITNESS TRACKER · V${VERSION}
        </p>

      </div>
    `;

    $("pwaCheckUpdates").onclick =
      () => checkForUpdates(true);

    $("pwaBackup").onclick =
      createBackup;

    $("pwaConfirmBackup").onclick =
      markBackup;

    if ($("pwaInstallButton")) {
      $("pwaInstallButton").onclick =
        installApp;
    }

    if ($("pwaApplyUpdate")) {
      $("pwaApplyUpdate").onclick =
        applyUpdate;
    }
  }

  function renderPWA() {
    renderConnectionStatus();
    renderUpdateBanner();
    renderBackupReminder();
    renderSettings();
  }

  const style = document.createElement("style");

  style.textContent = `
    html {
      overscroll-behavior-y:none;
    }

    body {
      -webkit-tap-highlight-color:transparent;
    }

    #pwaSettings {
      margin:24px 0;
    }

    #pwaSettings .card {
      margin-bottom:14px;
    }

    #pwaSettings h2 {
      margin:0 0 14px;
    }

    #pwaSettings button {
      min-height:46px;
      margin-top:10px;
    }

    .pwa-eyebrow {
      font-size:10px;
      font-weight:700;
      letter-spacing:1.1px;
      color:#4ade80;
      margin-bottom:8px;
    }

    .pwa-muted {
      font-size:12px;
      line-height:1.65;
      color:#9ca3af;
    }

    .pwa-app-identity {
      display:flex;
      align-items:center;
      gap:15px;
      padding:12px 0 18px;
    }

    .pwa-app-identity img {
      width:68px;
      height:68px;
      border-radius:16px;
      border:1px solid #303844;
    }

    .pwa-app-identity strong {
      font-size:18px;
    }

    .pwa-status-row {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:13px 0;
      border-bottom:1px solid #303844;
      font-size:12px;
    }

    .pwa-status-row strong {
      text-align:right;
      font-size:12px;
    }

    .pwa-instructions {
      background:#11161d;
      border:1px solid #303844;
      border-radius:12px;
      padding:15px;
    }

    .pwa-step {
      display:flex;
      align-items:center;
      gap:12px;
      font-size:13px;
      line-height:1.5;
      margin-top:16px;
    }

    .pwa-step span {
      display:flex;
      align-items:center;
      justify-content:center;
      width:26px;
      height:26px;
      flex-shrink:0;
      border-radius:50%;
      background:#193b2a;
      color:#4ade80;
      font-weight:700;
    }

    .pwa-success-box {
      background:#14291e;
      border:1px solid #28523b;
      border-radius:12px;
      padding:14px;
      color:#4ade80;
      font-size:13px;
    }

    .pwa-success-box p {
      color:#b8d6c3;
      font-size:12px;
      line-height:1.5;
      margin-bottom:0;
    }

    .pwa-warning-box {
      border-left:3px solid #fbbf24;
      background:#29251b;
      padding:14px;
      margin-top:18px;
      border-radius:0 10px 10px 0;
      font-size:12px;
      color:#fcd34d;
      line-height:1.65;
    }

    .pwa-warning-box p {
      color:#d6c7a1;
      margin-bottom:8px;
    }

    .pwa-feature {
      display:flex;
      align-items:center;
      gap:10px;
      padding:10px 0;
      border-bottom:1px solid #303844;
      font-size:13px;
    }

    .pwa-feature::before {
      content:"✓";
      color:#4ade80;
      font-weight:700;
    }

    .pwa-footer {
      font-size:10px;
      letter-spacing:1.4px;
      text-align:center;
      color:#64748b;
      margin-top:25px;
    }

    #pwaConnectionStatus {
      display:flex;
      align-items:center;
      gap:6px;
      font-size:10px;
      color:#94a3b8;
      margin:8px 0 15px;
      flex-wrap:wrap;
    }

    .pwa-dot {
      display:inline-block;
      width:7px;
      height:7px;
      border-radius:50%;
    }

    .pwa-status-divider {
      color:#536071;
      margin:0 2px;
    }

    .pwa-update-card {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      background:#193b2a;
      border:1px solid #28523b;
      padding:14px;
      border-radius:12px;
      margin:12px 0;
    }

    .pwa-update-card strong {
      color:#4ade80;
      font-size:13px;
    }

    .pwa-update-card p {
      color:#b8d6c3;
      font-size:11px;
      line-height:1.5;
      margin:5px 0 0;
    }

    .pwa-update-card button {
      flex-shrink:0;
      min-height:42px;
    }

    .pwa-backup-card {
      border-color:#65532b;
    }

    .pwa-backup-card .pwa-eyebrow {
      color:#fbbf24;
    }

    #pwaUpdateBanner[hidden],
    #pwaBackupReminder[hidden] {
      display:none !important;
    }
  `;

  document.head.appendChild(style);

  const settingsPage = $("settings");
  const todayPage = $("today");

  if (settingsPage) {
    const settingsRoot =
      document.createElement("div");

    settingsRoot.id = "pwaSettings";

    settingsPage.appendChild(settingsRoot);
  }

  if (todayPage) {
    const connection =
      document.createElement("div");

    connection.id = "pwaConnectionStatus";

    const update =
      document.createElement("div");

    update.id = "pwaUpdateBanner";

    const reminder =
      document.createElement("div");

    reminder.id = "pwaBackupReminder";

    const heading =
      todayPage.querySelector("h1");

    if (heading) {
      heading.after(connection);
    } else {
      todayPage.prepend(connection);
    }

    connection.after(update);

    todayPage.appendChild(reminder);
  }

  window.addEventListener(
    "beforeinstallprompt",
    event => {
      event.preventDefault();

      installPrompt = event;

      renderPWA();
    }
  );

  window.addEventListener(
    "appinstalled",
    () => {
      installPrompt = null;

      renderPWA();

      notify("Fitness Tracker installed");
    }
  );

  window.addEventListener(
    "online",
    () => {
      renderPWA();

      checkForUpdates();
    }
  );

  window.addEventListener(
    "offline",
    renderPWA
  );

  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        document.visibilityState === "visible"
      ) {
        renderPWA();

        checkForUpdates();
      }
    }
  );

  async function initializeServiceWorker() {
    if (!("serviceWorker" in navigator)) {
      registrationError = true;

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

      function watchWorker(worker) {
        if (!worker) return;

        worker.addEventListener(
          "statechange",
          () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              updateAvailable = true;
            }

            if (
              worker.state === "redundant" &&
              !registration.active
            ) {
              registrationError = true;
            }

            renderPWA();
          }
        );
      }

      watchWorker(registration.installing);

      if (registration.waiting) {
        updateAvailable = true;
      }

      registration.addEventListener(
        "updatefound",
        () => {
          watchWorker(
            registration.installing
          );
        }
      );

      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          offlineReady = Boolean(
            navigator.serviceWorker.controller
          );

          if (applyingUpdate) {
            window.location.reload();
          } else {
            renderPWA();
          }
        }
      );

      navigator.serviceWorker.ready.then(
        () => {
          offlineReady = Boolean(
            navigator.serviceWorker.controller
          );

          renderPWA();
        }
      );

      offlineReady = Boolean(
        navigator.serviceWorker.controller
      );

      renderPWA();

      checkForUpdates();

    } catch (error) {
      console.error(
        "Service worker registration failed:",
        error
      );

      registrationError = true;

      renderPWA();
    }
  }

  renderPWA();

  initializeServiceWorker();

})();
