/** @typedef {{ minutes: number, seconds: number }} Duration */

const STORAGE_KEY = "presentation-timer-duration";
const WARNING_KEY = "presentation-timer-warning";
const MUTE_KEY = "presentation-timer-muted";
const STATE_KEY = "presentation-timer-state";
const VIEW_PARAM = "view";
const VIEW_PUBLIC = "public";
const VIEW_PRESENTER = "presenter";
const DEFAULT_DURATION = { minutes: 5, seconds: 0 };
const DEFAULT_WARNING = { minutes: 1, seconds: 0 };
const storage = window.localStorage;

/**
 * @param {number} minutes
 * @param {number} seconds
 * @returns {boolean}
 */
function isValidDuration(minutes, seconds) {
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return false;
  }
  if (!Number.isInteger(minutes) || !Number.isInteger(seconds)) {
    return false;
  }
  if (minutes < 0 || seconds < 0) {
    return false;
  }
  if (seconds > 59) {
    return false;
  }
  return true;
}

/**
 * @param {Duration} duration
 * @returns {string}
 */
function formatDuration(duration) {
  const totalSeconds = duration.minutes * 60 + duration.seconds;
  const safeMinutes = Math.floor(totalSeconds / 60);
  const safeSeconds = totalSeconds % 60;
  return `${String(safeMinutes).padStart(2, "0")}:${String(safeSeconds).padStart(2, "0")}`;
}

/**
 * @param {Duration} duration
 * @returns {number}
 */
function toTotalSeconds(duration) {
  return duration.minutes * 60 + duration.seconds;
}

/**
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatTotalSeconds(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return formatDuration({ minutes, seconds });
}

/**
 * @param {string} key
 * @param {Duration} fallback
 * @returns {Duration}
 */
function loadStoredDuration(key, fallback) {
  let stored = null;
  try {
    stored = storage.getItem(key);
  } catch (error) {
    console.warn("Failed to read stored duration", error);
  }
  if (!stored) {
    return fallback;
  }

  try {
    /** @type {unknown} */
    const parsed = JSON.parse(stored);
    /** @type {{ minutes?: unknown; seconds?: unknown } | null} */
    const candidate =
      parsed && typeof parsed === "object" ? parsed : null;
    if (candidate && candidate.minutes !== undefined && candidate.seconds !== undefined) {
      const minutes = Number(candidate.minutes);
      const seconds = Number(candidate.seconds);
      if (isValidDuration(minutes, seconds)) {
        return { minutes, seconds };
      }
    }
  } catch (error) {
    console.warn("Failed to parse stored duration", error);
  }

  return fallback;
}

/**
 * @param {string} key
 * @param {Duration} duration
 */
function saveStoredDuration(key, duration) {
  try {
    storage.setItem(key, JSON.stringify(duration));
  } catch (error) {
    console.warn("Failed to store duration", error);
  }
}

/**
 * @returns {boolean}
 */
function loadMuted() {
  try {
    return storage.getItem(MUTE_KEY) === "true";
  } catch (error) {
    console.warn("Failed to read mute state", error);
    return false;
  }
}

/**
 * @param {boolean} muted
 */
function saveMuted(muted) {
  try {
    storage.setItem(MUTE_KEY, String(muted));
  } catch (error) {
    console.warn("Failed to store mute state", error);
  }
}

/**
 * @param {unknown} value
 * @returns {Duration | null}
 */
function parseDuration(value) {
  if (!value || typeof value !== "object") {
    return null;
  }
  const minutes = Number(value.minutes);
  const seconds = Number(value.seconds);
  if (!isValidDuration(minutes, seconds)) {
    return null;
  }
  return { minutes, seconds };
}

/**
 * @returns {{
 *   currentDuration: Duration,
 *   warningThreshold: Duration,
 *   remainingSeconds: number,
 *   isRunning: boolean,
 *   isMuted: boolean
 * } | null}
 */
function loadStoredState() {
  let stored = null;
  try {
    stored = storage.getItem(STATE_KEY);
  } catch (error) {
    console.warn("Failed to read stored state", error);
  }
  if (!stored) {
    return null;
  }

  try {
    /** @type {unknown} */
    const parsed = JSON.parse(stored);
    /** @type {{ currentDuration?: unknown; warningThreshold?: unknown; remainingSeconds?: unknown; isRunning?: unknown; isMuted?: unknown } | null} */
    const candidate =
      parsed && typeof parsed === "object" ? parsed : null;
    if (!candidate) {
      return null;
    }

    const currentDuration = parseDuration(candidate.currentDuration);
    const warningThreshold = parseDuration(candidate.warningThreshold);
    if (!currentDuration || !warningThreshold) {
      return null;
    }

    const remainingSeconds = Number(candidate.remainingSeconds);
    const safeRemainingSeconds = Number.isFinite(remainingSeconds)
      ? Math.max(0, Math.floor(remainingSeconds))
      : toTotalSeconds(currentDuration);

    return {
      currentDuration,
      warningThreshold,
      remainingSeconds: safeRemainingSeconds,
      isRunning: Boolean(candidate.isRunning),
      isMuted: Boolean(candidate.isMuted),
    };
  } catch (error) {
    console.warn("Failed to parse stored state", error);
  }

  return null;
}

/**
 * @param {string} selector
 * @returns {HTMLFormElement}
 */
function getForm(selector) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLFormElement)) {
    throw new Error(`Missing form: ${selector}`);
  }
  return element;
}

/**
 * @param {string} selector
 * @returns {HTMLInputElement}
 */
function getInput(selector) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLInputElement)) {
    throw new Error(`Missing input: ${selector}`);
  }
  return element;
}

/**
 * @param {string} selector
 * @returns {HTMLButtonElement}
 */
function getButton(selector) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLButtonElement)) {
    throw new Error(`Missing button: ${selector}`);
  }
  return element;
}

/**
 * @param {string} selector
 * @returns {HTMLElement}
 */
function getElement(selector) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing element: ${selector}`);
  }
  return element;
}

/**
 * @returns {"presenter" | "public"}
 */
function getViewMode() {
  const params = new URLSearchParams(window.location.search);
  return params.get(VIEW_PARAM) === VIEW_PUBLIC ? VIEW_PUBLIC : VIEW_PRESENTER;
}

/**
 * @returns {string}
 */
function getPublicViewUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set(VIEW_PARAM, VIEW_PUBLIC);
  return url.toString();
}

/**
 * @returns {Element | null}
 */
function getFullscreenElement() {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.webkitCurrentFullScreenElement ||
    null
  );
}

/**
 * @returns {boolean}
 */
function isFullscreenSupported() {
  if (typeof document.fullscreenEnabled === "boolean") {
    return document.fullscreenEnabled;
  }
  if (typeof document.webkitFullscreenEnabled === "boolean") {
    return document.webkitFullscreenEnabled;
  }
  if (typeof document.webkitFullScreenEnabled === "boolean") {
    return document.webkitFullScreenEnabled;
  }
  const root = document.documentElement;
  return Boolean(
    root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.webkitRequestFullScreen
  );
}

/**
 * @param {Element} element
 */
function requestFullscreen(element) {
  const request =
    element.requestFullscreen ||
    element.webkitRequestFullscreen ||
    element.webkitRequestFullScreen;
  if (!request) {
    console.warn("Fullscreen API not supported");
    return;
  }

  try {
    const result = request.call(element);
    if (result && typeof result.catch === "function") {
      result.catch((error) => {
        console.warn("Failed to enter full screen", error);
      });
    }
  } catch (error) {
    console.warn("Failed to enter full screen", error);
  }
}

function exitFullscreen() {
  const exit =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.webkitCancelFullScreen;
  if (!exit) {
    console.warn("Fullscreen exit not supported");
    return;
  }

  try {
    const result = exit.call(document);
    if (result && typeof result.catch === "function") {
      result.catch((error) => {
        console.warn("Failed to exit full screen", error);
      });
    }
  } catch (error) {
    console.warn("Failed to exit full screen", error);
  }
}

const viewMode = getViewMode();
const isPresenterView = viewMode === VIEW_PRESENTER;
document.body.dataset.view = viewMode;

const form = getForm("#durationForm");
const minutesInput = getInput("#minutesInput");
const secondsInput = getInput("#secondsInput");
const errorMessage = getElement("#formError");
const statusNote = getElement("#statusNote");
const alertForm = getForm("#alertForm");
const warningMinutesInput = getInput("#warningMinutesInput");
const warningSecondsInput = getInput("#warningSecondsInput");
const alertError = getElement("#alertError");
const alertNote = getElement("#alertNote");
const countdownDisplay = getElement("#countdownDisplay");
const alertBanner = getElement("#alertBanner");
const sessionValue = getElement("#sessionValue");
const startButton = getButton("#startButton");
const pauseButton = getButton("#pauseButton");
const resetButton = getButton("#resetButton");
const resetConfirm = getElement("#resetConfirm");
const confirmResetButton = getButton("#confirmResetButton");
const cancelResetButton = getButton("#cancelResetButton");
const controlStatus = getElement("#controlStatus");
const muteToggle = getButton("#muteToggle");
const soundStatus = getElement("#soundStatus");
const stagePanel = getElement("#stagePanel");
const publicViewButton = getButton("#publicViewButton");
const fullScreenButton = getButton("#fullscreenButton");
const viewPill = getElement("#viewPill");

let currentDuration = loadStoredDuration(STORAGE_KEY, DEFAULT_DURATION);
let warningThreshold = loadStoredDuration(WARNING_KEY, DEFAULT_WARNING);
let remainingSeconds = toTotalSeconds(currentDuration);
/** @type {number | null} */
let countdownInterval = null;
let isRunning = false;
let warningTriggered = false;
let finalTriggered = false;
let isMuted = isPresenterView ? loadMuted() : true;
/** @type {AudioContext | null} */
let audioContext = null;
/** @type {Window & { webkitAudioContext?: typeof AudioContext }} */
const audioWindow = window;
const AudioContextConstructor =
  typeof AudioContext === "undefined" ? audioWindow.webkitAudioContext : AudioContext;

minutesInput.value = String(currentDuration.minutes);
secondsInput.value = String(currentDuration.seconds).padStart(2, "0");
warningMinutesInput.value = String(warningThreshold.minutes);
warningSecondsInput.value = String(warningThreshold.seconds).padStart(2, "0");
updateSessionValue(currentDuration);
updateCountdownDisplay(remainingSeconds);
updateAlertNote();
updateAlertState();
updateControlState();
updateFullscreenButton();
updateMuteToggle();
viewPill.textContent = isPresenterView ? "Presenter view" : "Public view";
publicViewButton.hidden = !isPresenterView;
fullScreenButton.hidden = isPresenterView;

if (!isPresenterView) {
  const storedState = loadStoredState();
  if (storedState) {
    applyRemoteState(storedState);
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== STATE_KEY || !event.newValue) {
      return;
    }
    const nextState = loadStoredState();
    if (nextState) {
      applyRemoteState(nextState);
    }
  });
} else {
  persistState();
}

/**
 * @param {Duration} duration
 */
function updateSessionValue(duration) {
  sessionValue.textContent = formatDuration(duration);
}

/**
 * @param {number} totalSeconds
 */
function updateCountdownDisplay(totalSeconds) {
  countdownDisplay.textContent = formatTotalSeconds(totalSeconds);
}

function updateAlertNote() {
  alertNote.textContent = `Warning plays at ${formatDuration(warningThreshold)} remaining.`;
}

function updateMuteToggle() {
  muteToggle.setAttribute("aria-pressed", String(isMuted));
  muteToggle.textContent = isMuted ? "Sound muted" : "Sound on";
  soundStatus.textContent = isMuted ? "Alerts muted." : "Alerts audible.";
}

function persistState() {
  if (!isPresenterView) {
    return;
  }
  const snapshot = {
    currentDuration,
    warningThreshold,
    remainingSeconds,
    isRunning,
    isMuted,
    updatedAt: Date.now(),
  };
  try {
    storage.setItem(STATE_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.warn("Failed to store timer state", error);
  }
}

/**
 * @param {{
 *   currentDuration: Duration,
 *   warningThreshold: Duration,
 *   remainingSeconds: number,
 *   isRunning: boolean,
 *   isMuted: boolean
 * }} snapshot
 */
function applyRemoteState(snapshot) {
  currentDuration = snapshot.currentDuration;
  warningThreshold = snapshot.warningThreshold;
  remainingSeconds = snapshot.remainingSeconds;
  isRunning = snapshot.isRunning;
  isMuted = isPresenterView ? snapshot.isMuted : true;

  minutesInput.value = String(currentDuration.minutes);
  secondsInput.value = String(currentDuration.seconds).padStart(2, "0");
  warningMinutesInput.value = String(warningThreshold.minutes);
  warningSecondsInput.value = String(warningThreshold.seconds).padStart(2, "0");

  updateSessionValue(currentDuration);
  updateCountdownDisplay(remainingSeconds);
  updateAlertNote();
  updateAlertState();
  updateMuteToggle();
  updateControlState();
}

/**
 * @returns {number}
 */
function getWarningThresholdSeconds() {
  return toTotalSeconds(warningThreshold);
}

function updateAlertState() {
  const thresholdSeconds = getWarningThresholdSeconds();
  const isFinal = remainingSeconds === 0;
  const isWarning =
    !isFinal && thresholdSeconds > 0 && remainingSeconds > 0 && remainingSeconds <= thresholdSeconds;

  stagePanel.classList.toggle("stage-warning", isWarning);
  stagePanel.classList.toggle("stage-final", isFinal);
  countdownDisplay.classList.toggle("timer-warning", isWarning);
  countdownDisplay.classList.toggle("timer-final", isFinal);

  if (isFinal) {
    alertBanner.textContent = "Time is up.";
  } else if (isWarning) {
    alertBanner.textContent = `Warning: ${formatTotalSeconds(remainingSeconds)} remaining.`;
  } else {
    alertBanner.textContent = "";
  }
}

/**
 * @returns {AudioContext | null}
 */
function getAudioContext() {
  if (!AudioContextConstructor) {
    return null;
  }
  if (!audioContext) {
    audioContext = new AudioContextConstructor();
  }
  return audioContext;
}

/**
 * @param {AudioContext} context
 * @param {number} startTime
 * @param {number} frequency
 * @param {number} duration
 */
function scheduleTone(context, startTime, frequency, duration) {
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, startTime);
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.exponentialRampToValueAtTime(0.18, startTime + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
}

/**
 * @param {"warning" | "final"} type
 */
function playAlertTone(type) {
  if (!isPresenterView || isMuted) {
    return;
  }
  const context = getAudioContext();
  if (!context) {
    return;
  }
  if (context.state === "suspended") {
    void context.resume().catch((error) => {
      console.warn("Failed to resume audio context", error);
    });
  }

  const startTime = context.currentTime + 0.04;
  if (type === "warning") {
    scheduleTone(context, startTime, 880, 0.12);
    scheduleTone(context, startTime + 0.2, 880, 0.12);
    return;
  }

  scheduleTone(context, startTime, 520, 0.3);
  scheduleTone(context, startTime + 0.36, 520, 0.4);
}

function maybeTriggerAlerts() {
  const thresholdSeconds = getWarningThresholdSeconds();
  if (
    !warningTriggered &&
    thresholdSeconds > 0 &&
    remainingSeconds > 0 &&
    remainingSeconds <= thresholdSeconds
  ) {
    warningTriggered = true;
    playAlertTone("warning");
  }

  if (!finalTriggered && remainingSeconds === 0) {
    finalTriggered = true;
    playAlertTone("final");
  }
}

function updateFullscreenButton() {
  const isFullscreen = Boolean(getFullscreenElement());
  fullScreenButton.textContent = isFullscreen ? "Exit full screen" : "Enter full screen";
  fullScreenButton.setAttribute("aria-pressed", String(isFullscreen));

  if (!isFullscreenSupported()) {
    fullScreenButton.disabled = true;
    fullScreenButton.textContent = "Full screen unavailable";
  } else {
    fullScreenButton.disabled = false;
  }
}

/**
 * @param {number} totalSeconds
 */
function setCountdown(totalSeconds) {
  remainingSeconds = Math.max(0, Math.floor(totalSeconds));
  updateCountdownDisplay(remainingSeconds);
  updateAlertState();
  persistState();
}

function resetAlertTriggers() {
  warningTriggered = false;
  finalTriggered = false;
}

function updateControlState() {
  const configuredSeconds = toTotalSeconds(currentDuration);

  if (isRunning) {
    startButton.disabled = true;
    pauseButton.disabled = false;
    resetButton.disabled = false;
    controlStatus.textContent = "Counting down...";
    return;
  }

  hideResetConfirm();
  startButton.disabled = configuredSeconds === 0;
  pauseButton.disabled = true;

  if (remainingSeconds === 0) {
    resetButton.disabled = configuredSeconds === 0;
    controlStatus.textContent =
      configuredSeconds === 0 ? "Set a duration to begin." : "Time's up. Reset to run again.";
    return;
  }

  if (remainingSeconds === configuredSeconds) {
    resetButton.disabled = true;
    controlStatus.textContent =
      configuredSeconds === 0 ? "Set a duration to begin." : "Ready to start.";
    return;
  }

  resetButton.disabled = false;
  controlStatus.textContent = "Paused.";
}

function stopCountdown() {
  if (countdownInterval !== null) {
    window.clearInterval(countdownInterval);
    countdownInterval = null;
  }
  isRunning = false;
  persistState();
}

function startCountdown() {
  if (isRunning) {
    return;
  }

  if (toTotalSeconds(currentDuration) === 0) {
    updateControlState();
    return;
  }

  if (remainingSeconds <= 0) {
    resetAlertTriggers();
    setCountdown(toTotalSeconds(currentDuration));
  }

  isRunning = true;
  updateControlState();
  maybeTriggerAlerts();
  persistState();

  countdownInterval = window.setInterval(() => {
    setCountdown(remainingSeconds - 1);
    maybeTriggerAlerts();

    if (remainingSeconds === 0) {
      stopCountdown();
      updateControlState();
    }
  }, 1000);
}

function pauseCountdown() {
  if (!isRunning) {
    return;
  }
  stopCountdown();
  updateControlState();
  persistState();
}

function resetCountdown() {
  stopCountdown();
  resetAlertTriggers();
  setCountdown(toTotalSeconds(currentDuration));
  hideResetConfirm();
  updateControlState();
}

function requestReset() {
  if (isRunning) {
    showResetConfirm();
    return;
  }
  resetCountdown();
}

function showResetConfirm() {
  resetConfirm.hidden = false;
  confirmResetButton.focus();
}

function hideResetConfirm() {
  resetConfirm.hidden = true;
}

/**
 * @param {EventTarget | null} target
 * @returns {boolean}
 */
function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

/**
 * @param {boolean} isInvalid
 */
function setInvalidState(isInvalid) {
  minutesInput.setAttribute("aria-invalid", String(isInvalid));
  secondsInput.setAttribute("aria-invalid", String(isInvalid));
}

function clearError() {
  errorMessage.textContent = "";
  setInvalidState(false);
}

/**
 * @param {string} message
 */
function showError(message) {
  errorMessage.textContent = message;
  setInvalidState(true);
}

/**
 * @param {boolean} isInvalid
 */
function setAlertInvalidState(isInvalid) {
  warningMinutesInput.setAttribute("aria-invalid", String(isInvalid));
  warningSecondsInput.setAttribute("aria-invalid", String(isInvalid));
}

function clearAlertError() {
  alertError.textContent = "";
  setAlertInvalidState(false);
}

/**
 * @param {string} message
 */
function showAlertError(message) {
  alertError.textContent = message;
  setAlertInvalidState(true);
}

if (isPresenterView) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearError();

    const minutesValue = minutesInput.value.trim();
    const secondsValue = secondsInput.value.trim();

    if (minutesValue === "" || secondsValue === "") {
      showError("Enter minutes and seconds to set the session duration.");
      return;
    }

    const minutes = Number(minutesValue);
    const seconds = Number(secondsValue);

    if (!isValidDuration(minutes, seconds)) {
      showError("Use non-negative whole numbers. Seconds must be between 0 and 59.");
      return;
    }

    currentDuration = { minutes, seconds };
    saveStoredDuration(STORAGE_KEY, currentDuration);
    updateSessionValue(currentDuration);
    persistState();

    if (!isRunning) {
      resetAlertTriggers();
      setCountdown(toTotalSeconds(currentDuration));
      updateControlState();
      statusNote.textContent = "Duration saved for this session.";
    } else {
      statusNote.textContent = "Duration saved. Reset to apply to the countdown.";
    }
  });

  alertForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearAlertError();

    const minutesValue = warningMinutesInput.value.trim();
    const secondsValue = warningSecondsInput.value.trim();

    if (minutesValue === "" || secondsValue === "") {
      showAlertError("Enter minutes and seconds for the warning threshold.");
      return;
    }

    const minutes = Number(minutesValue);
    const seconds = Number(secondsValue);

    if (!isValidDuration(minutes, seconds)) {
      showAlertError("Use non-negative whole numbers. Seconds must be between 0 and 59.");
      return;
    }

    warningThreshold = { minutes, seconds };
    saveStoredDuration(WARNING_KEY, warningThreshold);
    updateAlertState();
    maybeTriggerAlerts();
    persistState();
    alertNote.textContent = `Warning threshold saved. Alerts trigger at ${formatDuration(
      warningThreshold
    )} remaining.`;
  });

  startButton.addEventListener("click", () => {
    startCountdown();
  });

  pauseButton.addEventListener("click", () => {
    pauseCountdown();
  });

  resetButton.addEventListener("click", () => {
    requestReset();
  });

  confirmResetButton.addEventListener("click", () => {
    resetCountdown();
  });

  cancelResetButton.addEventListener("click", () => {
    hideResetConfirm();
  });

  muteToggle.addEventListener("click", () => {
    isMuted = !isMuted;
    saveMuted(isMuted);
    updateMuteToggle();
    persistState();
  });

  publicViewButton.addEventListener("click", () => {
    window.open(getPublicViewUrl(), "_blank", "noopener");
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (isTypingTarget(event.target)) {
      return;
    }
    if (event.key.toLowerCase() !== "r") {
      return;
    }

    event.preventDefault();
    requestReset();
  });
}

fullScreenButton.addEventListener("click", () => {
  if (!isFullscreenSupported()) {
    updateFullscreenButton();
    return;
  }

  if (getFullscreenElement()) {
    exitFullscreen();
    return;
  }

  const target = isPresenterView ? stagePanel : document.documentElement;
  requestFullscreen(target);
});

const handleFullscreenChange = () => {
  updateFullscreenButton();
};

document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
