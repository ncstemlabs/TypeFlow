/* =========================================================
   TypeFlow — engine
   Sections: content, storage, chart, engine, settings, init.
   ========================================================= */

(() => {
  "use strict";

  /* ---------------------------------------------------------
     Content
     --------------------------------------------------------- */

  const CONTRACTIONS = [
    "don't", "it's", "we're", "can't", "won't", "isn't", "you're", "that's",
    "i've", "they're", "didn't", "doesn't", "let's", "couldn't", "shouldn't",
    "wasn't", "aren't", "haven't", "wouldn't", "there's", "what's", "you've",
  ];

  const THEMES = ["midnight", "daylight", "ember", "forest"];
  const SOURCES = ["words", "quotes", "stories", "custom"];
  const DURATIONS = [15, 30, 60, 120];
  const THEME_COLORS = {
    midnight: "#0a0e17",
    daylight: "#f4f7fb",
    ember: "#130b0a",
    forest: "#07110d",
  };

  const SETTINGS_KEY = "typeflow:settings";
  const BESTS_KEY = "typeflow:bests";
  const LIFETIME_KEY = "typeflow:lifetime";

  const DEFAULT_SETTINGS = {
    duration: 30,
    source: "words",
    punctuation: false,
    capitals: false,
    numbers: false,
    sound: false,
    liveChart: true,
    theme: "midnight",
    customText: "",
  };

  /* ---------------------------------------------------------
     Helpers
     --------------------------------------------------------- */

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const randInt = (max) => Math.floor(Math.random() * max);
  const pick = (list) => list[randInt(list.length)];
  const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

  function readStore(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      /* Storage can be blocked. The app still works. */
      return false;
    }
  }

  function loadSettings() {
    const saved = readStore(SETTINGS_KEY, {});
    const merged = { ...DEFAULT_SETTINGS };

    Object.keys(DEFAULT_SETTINGS).forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(saved, key)) merged[key] = saved[key];
    });

    if (!DURATIONS.includes(Number(merged.duration))) merged.duration = DEFAULT_SETTINGS.duration;
    if (!SOURCES.includes(merged.source)) merged.source = DEFAULT_SETTINGS.source;
    if (!THEMES.includes(merged.theme)) merged.theme = DEFAULT_SETTINGS.theme;
    if (typeof merged.customText !== "string") merged.customText = "";
    if (merged.source === "custom" && countWords(merged.customText) === 0) merged.source = "words";

    ["punctuation", "capitals", "numbers", "sound", "liveChart"].forEach((key) => {
      merged[key] = Boolean(merged[key]);
    });

    merged.duration = Number(merged.duration);
    return merged;
  }

  /* ---------------------------------------------------------
     Elements
     --------------------------------------------------------- */

  const appShell = $(".app-shell");
  const modeControls = $("#mode-controls");
  const modeButtons = $$(".mode-btn");
  const settingsBtn = $("#settings-btn");
  const settingsPanel = $("#settings-panel");
  const closeSettingsBtn = $("#close-settings");
  const scrim = $("#scrim");
  const sourceButtons = $$("[data-source]");
  const optionButtons = $$("[data-option]");
  const optionTitles = new Map(optionButtons.map((btn) => [btn, btn.title]));
  const settingInputs = $$("input[data-setting]");
  const themeButtons = $$(".theme-chip[data-theme]");

  const typingWrapper = $("#typing-wrapper");
  const hiddenInput = $("#hidden-input");
  const wordsTrack = $("#words-track");
  const wordsViewport = $("#words-viewport");
  const testProgress = $("#test-progress");
  const progressFill = $("#progress-fill");

  const timerLabel = $("#timer-label");
  const timerDisplay = $("#timer-display");
  const wpmDisplay = $("#wpm-display");
  const accuracyDisplay = $("#accuracy-display");
  const hudBest = $("#hud-best");
  const bestDisplay = $("#best-display");

  const restartBtn = $("#restart-btn");
  const newTextBtn = $("#new-text-btn");

  const chartCard = $("#chart-card");
  const liveChart = $("#live-chart");
  const chartEmpty = $("#chart-empty");

  const customTextInput = $("#custom-text");
  const customWordCount = $("#custom-count");
  const applyCustomBtn = $("#apply-custom");
  const resetSettingsBtn = $("#reset-settings");

  const resultsOverlay = $("#results-overlay");
  const resultsCloseBtn = $("#results-close");
  const resultsRestartBtn = $("#results-restart-btn");
  const resultsNewBtn = $("#results-new-btn");
  const resultsCopyBtn = $("#results-copy-btn");
  const resultsChart = $("#results-chart");
  const resultModeBadge = $("#result-mode-badge");
  const pbNote = $("#pb-note");

  const finalWpm = $("#final-wpm");
  const finalAccuracy = $("#final-accuracy");
  const finalRaw = $("#final-raw");
  const finalConsistency = $("#final-consistency");
  const finalCorrect = $("#final-correct");
  const finalErrors = $("#final-errors");
  const finalWords = $("#final-words");
  const finalTime = $("#final-time");

  const lifetimeStats = $("#lifetime-stats");
  const toastEl = $("#toast");

  /* ---------------------------------------------------------
     State
     --------------------------------------------------------- */

  let settings = loadSettings();

  let words = [];
  let currentWordIndex = 0;
  let currentTyped = "";
  let wordsCompleted = 0;
  let totalKeystrokes = 0;
  let correctKeystrokes = 0;
  let samples = [];
  let started = false;
  let isRunning = false;
  let isFinished = false;
  let isTextMode = false;
  let isSettingsOpen = false;
  let accumulatedMs = 0;
  let segmentStart = 0;
  let timerId = null;
  let finishTimeout = null;
  let lastResults = null;
  let audioContext = null;
  let toastTimer = null;

  /* ---------------------------------------------------------
     Content building
     --------------------------------------------------------- */

  function normalizeText(text) {
    return String(text).replace(/\s+/g, " ").trim();
  }

  function getCustomTokens() {
    const text = normalizeText(settings.customText);
    return text ? text.split(" ").slice(0, 1500) : [];
  }

  function generateRandomWords(count) {
    const tokens = [];
    const usePunctuation = settings.punctuation;
    const useCapitals = settings.capitals;
    const useNumbers = settings.numbers;
    let sentenceStart = true;
    let lastBase = "";

    for (let i = 0; i < count; i += 1) {
      let base;
      const roll = Math.random();

      if (useNumbers && roll < 0.055) {
        base = String(10 + randInt(990));
      } else if (usePunctuation && roll < 0.14) {
        base = pick(CONTRACTIONS);
      } else {
        let candidate = pick(WORD_BANK);
        let guard = 0;
        while (candidate === lastBase && guard < 6) {
          candidate = pick(WORD_BANK);
          guard += 1;
        }
        base = candidate;
      }
      lastBase = base;

      let token = base;
      let endsSentence = false;

      if (usePunctuation && i < count - 1) {
        const mark = Math.random();
        if (mark < 0.085) {
          token += ".";
          endsSentence = true;
        } else if (mark < 0.155) {
          token += ",";
        } else if (mark < 0.175) {
          token += "?";
          endsSentence = true;
        } else if (mark < 0.19) {
          token += "!";
          endsSentence = true;
        } else if (mark < 0.2) {
          token += ":";
        }
      }

      if (useCapitals && (sentenceStart || (!usePunctuation && i % 9 === 0))) {
        token = token.charAt(0).toUpperCase() + token.slice(1);
      }

      tokens.push(token);
      sentenceStart = endsSentence;
    }

    return tokens;
  }

  function makePassageTokens(count) {
    const pool = settings.source === "quotes" ? QUOTES : STORIES;
    const tokens = [];
    let previous = "";
    let guard = 0;

    while (tokens.length < count && guard < 60) {
      let passage = pick(pool);
      let retries = 0;
      while (passage === previous && retries < 4 && pool.length > 1) {
        passage = pick(pool);
        retries += 1;
      }
      previous = passage;
      tokens.push(...passage.split(/\s+/).filter(Boolean));
      guard += 1;
    }

    return tokens.slice(0, count);
  }

  function buildContent() {
    if (settings.source === "custom") {
      const tokens = getCustomTokens();
      return tokens.length ? tokens : generateRandomWords(100);
    }

    if (settings.source === "words") {
      return generateRandomWords(Math.max(80, Math.ceil(settings.duration * 3.4)));
    }

    return makePassageTokens(Math.max(80, Math.ceil(settings.duration * 3.4)));
  }

  function appendMoreContent() {
    const extra = settings.source === "words" ? generateRandomWords(100) : makePassageTokens(80);
    if (!extra.length) return;

    const startIndex = words.length;
    words.push(...extra);
    const fragment = document.createDocumentFragment();
    extra.forEach((word, offset) => {
      fragment.appendChild(createWordElement(word, startIndex + offset));
    });
    wordsTrack.appendChild(fragment);
  }

  /* ---------------------------------------------------------
     Rendering
     --------------------------------------------------------- */

  function createWordElement(text, index) {
    const wordEl = document.createElement("span");
    wordEl.className = "word";
    wordEl.dataset.index = String(index);
    for (const char of text) {
      const letterEl = document.createElement("span");
      letterEl.className = "letter";
      letterEl.textContent = char;
      wordEl.appendChild(letterEl);
    }
    return wordEl;
  }

  function renderWords() {
    const fragment = document.createDocumentFragment();
    words.forEach((word, index) => fragment.appendChild(createWordElement(word, index)));
    wordsTrack.replaceChildren(fragment);
    wordsTrack.style.transform = "translateY(0px)";
    renderActiveWord();
  }

  function renderActiveWord() {
    const previousActive = wordsTrack.querySelector(".word.active");
    if (previousActive) previousActive.classList.remove("active");

    const wordEl = wordsTrack.children[currentWordIndex];
    if (!wordEl) return;

    const target = words[currentWordIndex] ?? "";
    wordEl.classList.add("active");
    wordEl.replaceChildren();

    const length = Math.max(target.length, currentTyped.length);
    let hasError = false;

    for (let i = 0; i < length; i += 1) {
      const letterEl = document.createElement("span");
      letterEl.className = "letter";

      if (i < target.length) {
        letterEl.textContent = target[i];
        if (i < currentTyped.length) {
          if (currentTyped[i] === target[i]) {
            letterEl.classList.add("correct");
          } else {
            letterEl.classList.add("incorrect");
            hasError = true;
          }
        } else if (i === currentTyped.length) {
          letterEl.classList.add("current");
        }
      } else {
        letterEl.textContent = currentTyped[i];
        letterEl.classList.add("extra");
        hasError = true;
      }

      wordEl.appendChild(letterEl);
    }

    wordEl.classList.toggle("error-word", hasError);
    wordEl.classList.toggle("current-end", currentTyped.length >= target.length);
    updateScroll();
  }

  function markWordDone(index, correct) {
    const wordEl = wordsTrack.children[index];
    if (!wordEl) return;
    wordEl.classList.remove("active", "current-end");
    wordEl.classList.toggle("error-word", !correct);
    wordEl.querySelectorAll(".letter.current").forEach((letter) => letter.classList.remove("current"));
  }

  function updateScroll() {
    const activeWord = wordsTrack.children[currentWordIndex];
    if (!activeWord) return;

    const caret =
      activeWord.querySelector(".letter.current") ||
      activeWord.lastElementChild ||
      activeWord;
    const styles = getComputedStyle(wordsTrack);
    const lineHeight = parseFloat(styles.lineHeight) || 36;
    const rowGap = parseFloat(styles.rowGap) || 0;
    const desiredTop = lineHeight + rowGap;
    const viewportHeight = wordsViewport.clientHeight;
    const maxShift = Math.max(0, wordsTrack.scrollHeight - viewportHeight);
    const shift = clamp(caret.offsetTop - desiredTop, 0, maxShift);

    wordsTrack.style.transform = `translateY(-${shift}px)`;
  }

  function updateProgress() {
    if (!isTextMode) {
      testProgress.hidden = true;
      return;
    }

    testProgress.hidden = false;
    const percent = words.length ? clamp((currentWordIndex / words.length) * 100, 0, 100) : 0;
    progressFill.style.width = `${percent.toFixed(2)}%`;
    testProgress.setAttribute("aria-valuenow", String(Math.round(percent)));
  }

  /* ---------------------------------------------------------
     Stats
     --------------------------------------------------------- */

  function elapsedNow() {
    return (accumulatedMs + (isRunning ? performance.now() - segmentStart : 0)) / 1000;
  }

  function computeStats(elapsed) {
    const minutes = Math.max(elapsed, 0.5) / 60;
    const wpm = totalKeystrokes > 0 ? Math.round(correctKeystrokes / 5 / minutes) : 0;
    const raw = totalKeystrokes > 0 ? Math.round(totalKeystrokes / 5 / minutes) : 0;
    const accuracy =
      totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
    return { wpm, raw, accuracy };
  }

  function computeConsistency() {
    const values = samples.map((sample) => sample.raw).filter((value) => value > 0);
    if (values.length < 2) return values.length ? 100 : 0;

    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    if (mean <= 0) return 0;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
    const deviation = Math.sqrt(variance);
    return clamp(Math.round(100 - (deviation / mean) * 100), 0, 100);
  }

  function updateReadouts(elapsed = elapsedNow()) {
    const stats = computeStats(elapsed);
    wpmDisplay.textContent = String(stats.wpm);
    accuracyDisplay.textContent = `${stats.accuracy}%`;
  }

  function customTextSignature(text) {
    const normalized = normalizeText(text);
    let hash = 5381;
    for (let index = 0; index < normalized.length; index += 1) {
      hash = ((hash * 33) ^ normalized.charCodeAt(index)) >>> 0;
    }
    return `${normalized.length}-${hash.toString(36)}`;
  }

  function bestKey() {
    if (settings.source === "custom") return `custom:${customTextSignature(settings.customText)}`;
    return `${settings.source}:${settings.duration}`;
  }

  function renderBest() {
    const bests = readStore(BESTS_KEY, {});
    const best = Number(bests[bestKey()]) || 0;
    hudBest.hidden = best <= 0;
    bestDisplay.textContent = best > 0 ? `${best} wpm` : "\u2014";
  }

  function updateBest(wpm) {
    const bests = readStore(BESTS_KEY, {});
    const key = bestKey();
    const previous = Number(bests[key]) || 0;
    if (wpm <= previous) return false;
    bests[key] = wpm;
    return writeStore(BESTS_KEY, bests);
  }

  function renderLifetime() {
    const life = readStore(LIFETIME_KEY, { tests: 0, best: 0 });
    const tests = Number(life.tests) || 0;
    const best = Number(life.best) || 0;
    if (!tests) {
      lifetimeStats.textContent = "";
      return;
    }
    lifetimeStats.textContent = `${tests} ${tests === 1 ? "test" : "tests"} \u00b7 top ${best} wpm`;
  }

  function recordLifetime(wpm) {
    if (wpm <= 0) return;
    const life = readStore(LIFETIME_KEY, { tests: 0, best: 0 });
    life.tests = (Number(life.tests) || 0) + 1;
    life.best = Math.max(Number(life.best) || 0, wpm);
    writeStore(LIFETIME_KEY, life);
    renderLifetime();
  }

  /* ---------------------------------------------------------
     Chart
     --------------------------------------------------------- */

  function chartColors() {
    const styles = getComputedStyle(document.body);
    return {
      accent: styles.getPropertyValue("--accent").trim() || "#38bdf8",
      accent2: styles.getPropertyValue("--accent-2").trim() || "#2dd4bf",
      grid: styles.getPropertyValue("--chart-grid").trim() || "rgba(148,163,184,0.12)",
      muted: styles.getPropertyValue("--muted").trim() || "#64748b",
    };
  }

  function withAlpha(color, alpha) {
    if (color.startsWith("#")) {
      let hex = color.slice(1);
      if (hex.length === 3) {
        hex = hex
          .split("")
          .map((char) => char + char)
          .join("");
      }
      if (hex.length === 6) {
        const number = parseInt(hex, 16);
        const red = (number >> 16) & 255;
        const green = (number >> 8) & 255;
        const blue = number & 255;
        return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
      }
    }
    return color;
  }

  function timeAxisTicks(maxTime, compact) {
    const target = compact ? 3 : 4;
    const steps = [1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30, 40, 60, 90, 120, 180, 300];
    let step = 0;
    let bestDiff = Infinity;

    for (const candidate of steps) {
      if (maxTime % candidate !== 0) continue;
      const count = maxTime / candidate;
      if (count < 1 || count > 6) continue;
      const diff = Math.abs(count - target);
      if (diff <= bestDiff) {
        bestDiff = diff;
        step = candidate;
      }
    }

    if (!step) {
      step =
        steps.find((candidate) => candidate >= maxTime / target) ||
        Math.max(1, Math.round(maxTime / target));
    }

    const ticks = [];
    for (let time = 0; time < maxTime - 0.0001; time += step) ticks.push(time);
    ticks.push(maxTime);
    return ticks;
  }

  function drawChart(canvas, rawPoints, options = {}) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 24) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(rect.width * ratio);
    const pixelHeight = Math.round(rect.height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, rect.width, rect.height);

    const colors = chartColors();
    const compact = rect.width < 430;
    const padding = {
      top: 10,
      right: compact ? 28 : 34,
      bottom: 19,
      left: compact ? 27 : 33,
    };
    const plotWidth = rect.width - padding.left - padding.right;
    const plotHeight = rect.height - padding.top - padding.bottom;

    const points = rawPoints.filter((point) => point && point.t > 0);
    const lastTime = points.length ? points[points.length - 1].t : 0;
    const maxTime = Math.max(Number(options.xMax) || 0, lastTime, 5);
    const peak = points.reduce((max, point) => Math.max(max, point.wpm), 0);
    const wpmCeiling = Math.max(40, Math.ceil((peak * 1.12) / 20) * 20);

    const toX = (time) => padding.left + clamp(time / maxTime, 0, 1) * plotWidth;
    const toWpmY = (value) => padding.top + plotHeight - clamp(value / wpmCeiling, 0, 1) * plotHeight;
    const toAccY = (value) => padding.top + plotHeight - clamp(value / 100, 0, 1) * plotHeight;

    context.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";

    // Horizontal grid and left axis (wpm).
    const rows = 4;
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let i = 0; i <= rows; i += 1) {
      const value = (wpmCeiling / rows) * i;
      const y = toWpmY(value);
      context.strokeStyle = colors.grid;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(padding.left, Math.round(y) + 0.5);
      context.lineTo(padding.left + plotWidth, Math.round(y) + 0.5);
      context.stroke();
      context.fillStyle = colors.muted;
      context.fillText(String(Math.round(value)), padding.left - 7, y);
    }

    // Right axis (accuracy).
    context.textAlign = "left";
    [0, 50, 100].forEach((value) => {
      context.fillStyle = colors.muted;
      context.fillText(`${value}%`, padding.left + plotWidth + 7, toAccY(value));
    });

    // Bottom axis (time).
    context.textAlign = "center";
    context.textBaseline = "top";
    timeAxisTicks(maxTime, compact).forEach((time) => {
      context.fillStyle = colors.muted;
      context.fillText(`${Math.round(time)}s`, toX(time), padding.top + plotHeight + 5);
    });
    context.textBaseline = "middle";

    if (!points.length) return;

    // Soft area below the wpm line.
    const gradient = context.createLinearGradient(0, padding.top, 0, padding.top + plotHeight);
    gradient.addColorStop(0, withAlpha(colors.accent, 0.3));
    gradient.addColorStop(1, withAlpha(colors.accent, 0));
    context.beginPath();
    context.moveTo(toX(points[0].t), padding.top + plotHeight);
    points.forEach((point) => context.lineTo(toX(point.t), toWpmY(point.wpm)));
    context.lineTo(toX(points[points.length - 1].t), padding.top + plotHeight);
    context.closePath();
    context.fillStyle = gradient;
    context.fill();

    // WPM line.
    context.beginPath();
    points.forEach((point, index) => {
      const x = toX(point.t);
      const y = toWpmY(point.wpm);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = colors.accent;
    context.lineWidth = 2.2;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.stroke();

    // Accuracy line.
    context.beginPath();
    points.forEach((point, index) => {
      const x = toX(point.t);
      const y = toAccY(point.accuracy);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = colors.accent2;
    context.lineWidth = 1.7;
    context.setLineDash([4, 4]);
    context.stroke();
    context.setLineDash([]);

    // End markers.
    const last = points[points.length - 1];
    const endX = toX(last.t);
    context.beginPath();
    context.arc(endX, toWpmY(last.wpm), 2.6, 0, Math.PI * 2);
    context.fillStyle = colors.accent;
    context.fill();
    context.beginPath();
    context.arc(endX, toAccY(last.accuracy), 2.1, 0, Math.PI * 2);
    context.fillStyle = colors.accent2;
    context.fill();
  }

  function drawLiveChart() {
    if (chartCard.hidden) return;
    const xMax = isTextMode ? Math.max(10, Math.ceil(elapsedNow())) : settings.duration;
    drawChart(liveChart, samples, { xMax });
    chartEmpty.hidden = samples.length > 0;
  }

  function drawResultsChart() {
    if (!lastResults || resultsOverlay.classList.contains("hidden")) return;
    drawChart(resultsChart, lastResults.samples, { xMax: lastResults.xMax });
  }

  /* ---------------------------------------------------------
     Sound
     --------------------------------------------------------- */

  function playKey(kind) {
    if (!settings.sound) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === "suspended") audioContext.resume();

      const now = audioContext.currentTime;
      const isError = kind === "error";
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = isError ? "square" : "sine";
      oscillator.frequency.setValueAtTime(isError ? 180 : kind === "space" ? 430 : 620, now);

      const peak = isError ? 0.04 : 0.02;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (isError ? 0.08 : 0.05));

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.1);
    } catch {
      /* Sound is optional. */
    }
  }

  /* ---------------------------------------------------------
     Timer and typing engine
     --------------------------------------------------------- */

  function resumeTimer() {
    if (!started || isFinished || isRunning) return;
    segmentStart = performance.now();
    isRunning = true;
    typingWrapper.classList.add("running");
    window.clearInterval(timerId);
    timerId = window.setInterval(tick, 200);
    tick();
  }

  function pauseTimer() {
    if (!isRunning) return;
    accumulatedMs += performance.now() - segmentStart;
    isRunning = false;
    window.clearInterval(timerId);
    timerId = null;
    typingWrapper.classList.remove("running");
  }

  function startTest() {
    if (started || isFinished) return;
    started = true;
    accumulatedMs = 0;
    resumeTimer();
  }

  function tick() {
    if (!isRunning) return;
    const elapsed = elapsedNow();

    if (!isTextMode && elapsed >= settings.duration) {
      finishTest(settings.duration);
      return;
    }

    timerDisplay.textContent = String(
      isTextMode ? Math.floor(elapsed) : Math.max(0, Math.ceil(settings.duration - elapsed)),
    );
    updateReadouts(elapsed);
    recordSample(elapsed);
  }

  function recordSample(elapsed) {
    const second = Math.floor(elapsed);
    if (second <= 0) return;

    const stats = computeStats(elapsed);
    const point = { t: second, wpm: stats.wpm, raw: stats.raw, accuracy: stats.accuracy };
    const last = samples[samples.length - 1];

    if (last && last.t === second) {
      samples[samples.length - 1] = point;
    } else {
      samples.push(point);
    }

    drawLiveChart();
  }

  function addCharacter(character) {
    if (isFinished) return;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    const target = words[currentWordIndex] ?? "";
    const index = currentTyped.length;
    totalKeystrokes += 1;

    if (index < target.length && character === target[index]) {
      correctKeystrokes += 1;
      playKey("key");
    } else {
      playKey("error");
    }

    currentTyped += character;
  }

  function commitWord() {
    if (isFinished || currentTyped.length === 0) return;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    const target = words[currentWordIndex] ?? "";
    const correct = currentTyped === target;

    totalKeystrokes += 1;
    if (correct) correctKeystrokes += 1;
    playKey(correct ? "space" : "error");

    markWordDone(currentWordIndex, correct);
    wordsCompleted += 1;
    currentWordIndex += 1;
    currentTyped = "";

    if (currentWordIndex >= words.length) {
      if (isTextMode) {
        finishTest(elapsedNow());
        return;
      }
      appendMoreContent();
    }
  }

  function afterInput() {
    if (isFinished) {
      hiddenInput.value = "";
      return;
    }
    hiddenInput.value = currentTyped;
    renderActiveWord();
    updateReadouts();
    updateProgress();
    maybeFinishText();
  }

  function handleInput() {
    if (isFinished) {
      hiddenInput.value = "";
      return;
    }

    const value = hiddenInput.value.replace(/[\r\n\t]/g, "");
    if (value === currentTyped) {
      hiddenInput.value = currentTyped;
      return;
    }

    if (value.length < currentTyped.length || !value.startsWith(currentTyped)) {
      currentTyped = value;
      afterInput();
      return;
    }

    const additions = value.slice(currentTyped.length);
    for (const character of additions) {
      if (isFinished) break;
      if (character === " ") commitWord();
      else addCharacter(character);
    }

    afterInput();
  }

  function typeCharacter(character) {
    if (isFinished) return;
    if (character === " ") {
      if (currentTyped.length === 0) return;
      commitWord();
    } else {
      addCharacter(character);
    }
    afterInput();
  }

  function maybeFinishText() {
    if (!isTextMode || isFinished || !isRunning) return;
    const lastIndex = words.length - 1;
    if (currentWordIndex !== lastIndex) return;
    if (!currentTyped || currentTyped !== words[lastIndex]) return;
    if (finishTimeout) return;

    const captured = elapsedNow();
    finishTimeout = window.setTimeout(() => {
      finishTimeout = null;
      if (isFinished) return;
      if (currentWordIndex !== lastIndex || currentTyped !== words[lastIndex]) return;
      wordsCompleted += 1;
      finishTest(captured);
    }, 350);
  }

  function finishTest(elapsedArg) {
    if (isFinished) return;

    const elapsed = Math.max(0.4, Number.isFinite(elapsedArg) ? elapsedArg : elapsedNow());
    isFinished = true;
    isRunning = false;
    started = false;
    window.clearInterval(timerId);
    timerId = null;
    window.clearTimeout(finishTimeout);
    finishTimeout = null;
    accumulatedMs = elapsed * 1000;

    const stats = computeStats(elapsed);
    const accuracy = totalKeystrokes > 0 ? stats.accuracy : 0;
    const finalTimeText = isTextMode
      ? `${elapsed < 10 ? elapsed.toFixed(1) : Math.round(elapsed)}s`
      : `${settings.duration}s`;

    const finalSecond = Math.max(1, Math.round(elapsed));
    const lastSample = samples[samples.length - 1];
    if (!lastSample || lastSample.t < finalSecond) {
      samples.push({
        t: finalSecond,
        wpm: stats.wpm,
        raw: stats.raw,
        accuracy: stats.accuracy,
      });
    }

    const consistency = computeConsistency();
    const gotBest = stats.wpm > 0 && updateBest(stats.wpm);

    lastResults = {
      samples: samples.slice(),
      xMax: isTextMode ? Math.max(5, Math.ceil(elapsed)) : settings.duration,
    };

    timerDisplay.textContent = isTextMode ? String(Math.round(elapsed)) : "0";
    updateReadouts(elapsed);
    updateProgress();
    if (isTextMode) {
      progressFill.style.width = "100%";
      testProgress.setAttribute("aria-valuenow", "100");
    }

    resultModeBadge.textContent = isTextMode ? "custom text" : `${settings.duration}s ${settings.source}`;
    finalWpm.textContent = String(stats.wpm);
    finalAccuracy.textContent = `${accuracy}%`;
    finalRaw.textContent = String(stats.raw);
    finalConsistency.textContent = `${consistency}%`;
    finalCorrect.textContent = String(correctKeystrokes);
    finalErrors.textContent = String(Math.max(0, totalKeystrokes - correctKeystrokes));
    finalWords.textContent = String(wordsCompleted);
    finalTime.textContent = finalTimeText;
    pbNote.hidden = !gotBest;

    typingWrapper.classList.remove("running");
    typingWrapper.classList.add("finished");
    hiddenInput.blur();
    const peakWpm = samples.reduce((max, sample) => Math.max(max, sample.wpm), 0);
    resultsChart.setAttribute(
      "aria-label",
      `Results graph: ${stats.wpm} words per minute and ${accuracy} percent accuracy. Peak ${peakWpm} words per minute.`,
    );
    appShell.inert = true;
    resultsOverlay.classList.remove("hidden");

    recordLifetime(stats.wpm);
    renderBest();
    drawLiveChart();

    window.requestAnimationFrame(() => {
      drawResultsChart();
      resultsRestartBtn.focus({ preventScroll: true });
    });
  }

  function resetTest(fresh = true) {
    window.clearInterval(timerId);
    window.clearTimeout(finishTimeout);
    timerId = null;
    finishTimeout = null;

    isRunning = false;
    isFinished = false;
    started = false;
    accumulatedMs = 0;
    segmentStart = 0;
    lastResults = null;

    totalKeystrokes = 0;
    correctKeystrokes = 0;
    wordsCompleted = 0;
    currentWordIndex = 0;
    currentTyped = "";
    samples = [];

    if (settings.source === "custom" && getCustomTokens().length === 0) {
      settings.source = "words";
      saveSettings();
      applySettingsUI();
    }

    isTextMode = settings.source === "custom";

    if (fresh || words.length === 0) {
      words = buildContent();
    }

    hiddenInput.value = "";
    appShell.inert = false;
    resultsOverlay.classList.add("hidden");
    typingWrapper.classList.remove("running", "focused", "finished");
    chartEmpty.hidden = false;

    timerLabel.textContent = isTextMode ? "elapsed" : "time";
    timerDisplay.textContent = isTextMode ? "0" : String(settings.duration);
    wpmDisplay.textContent = "0";
    accuracyDisplay.textContent = "100%";

    testProgress.hidden = !isTextMode;
    progressFill.style.width = "0%";
    testProgress.setAttribute("aria-valuenow", "0");

    renderBest();
    renderWords();

    window.requestAnimationFrame(() => {
      updateScroll();
      drawLiveChart();
    });

    if (!isSettingsOpen) {
      window.requestAnimationFrame(focusTypingArea);
    }
  }

  function focusTypingArea() {
    if (isFinished || isSettingsOpen) return;
    hiddenInput.focus({ preventScroll: true });
    typingWrapper.classList.add("focused");
  }

  /* ---------------------------------------------------------
     Toasts
     --------------------------------------------------------- */

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2400);
  }

  /* ---------------------------------------------------------
     Settings UI
     --------------------------------------------------------- */

  function saveSettings() {
    writeStore(SETTINGS_KEY, settings);
  }

  function updateCustomCount() {
    const count = countWords(customTextInput.value);
    customWordCount.textContent = `${count} ${count === 1 ? "word" : "words"}`;
  }

  function applySettingsUI() {
    document.body.dataset.theme = settings.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLORS[settings.theme] || THEME_COLORS.midnight);

    const customMode = settings.source === "custom";

    modeButtons.forEach((button) => {
      const active = Number(button.dataset.time) === settings.duration;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = customMode;
    });
    modeControls.classList.toggle("is-disabled", customMode);

    sourceButtons.forEach((button) => {
      const active = button.dataset.source === settings.source;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    const wordsOnly = settings.source === "words";
    optionButtons.forEach((button) => {
      const active = Boolean(settings[button.dataset.option]);
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !wordsOnly;
      button.title = wordsOnly
        ? optionTitles.get(button) || ""
        : "Available for the random words source";
    });

    const wordsOnlyKeys = ["punctuation", "capitals", "numbers"];
    settingInputs.forEach((input) => {
      const key = input.dataset.setting;
      input.checked = Boolean(settings[key]);
      if (wordsOnlyKeys.includes(key)) {
        input.disabled = !wordsOnly;
        const row = input.closest(".switch-row");
        if (row) {
          row.classList.toggle("is-disabled", !wordsOnly);
          row.title = wordsOnly ? "" : "Available for the random words source";
        }
      }
    });

    themeButtons.forEach((button) => {
      const active = button.dataset.theme === settings.theme;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    chartCard.hidden = !settings.liveChart;
    newTextBtn.hidden = customMode;
    resultsNewBtn.hidden = customMode;
    updateCustomCount();
  }

  function openSettings() {
    if (isSettingsOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) return;
    isSettingsOpen = true;
    settingsPanel.classList.add("open");
    settingsPanel.setAttribute("aria-hidden", "false");
    settingsBtn.setAttribute("aria-expanded", "true");
    scrim.hidden = false;
    document.body.classList.add("settings-open");
    appShell.inert = true;
    pauseTimer();
    hiddenInput.blur();
    updateCustomCount();
    window.requestAnimationFrame(() => closeSettingsBtn.focus({ preventScroll: true }));
  }

  function closeSettings() {
    if (!isSettingsOpen) return;
    isSettingsOpen = false;
    settingsPanel.classList.remove("open");
    settingsPanel.setAttribute("aria-hidden", "true");
    settingsBtn.setAttribute("aria-expanded", "false");
    scrim.hidden = true;
    document.body.classList.remove("settings-open");
    appShell.inert = false;
    if (!isFinished) focusTypingArea();
    else restartBtn.focus({ preventScroll: true });
  }

  function closeResults() {
    if (resultsOverlay.classList.contains("hidden")) return;
    resultsOverlay.classList.add("hidden");
    appShell.inert = false;
    restartBtn.focus({ preventScroll: true });
  }

  function trapFocus(container, event) {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]):not([hidden]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.offsetWidth > 0 || element.offsetHeight > 0);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function setSource(source) {
    if (!SOURCES.includes(source)) return;

    if (source === "custom" && getCustomTokens().length === 0) {
      const draft = normalizeText(customTextInput.value);
      if (draft) {
        settings.customText = draft;
      } else {
        openSettings();
        window.setTimeout(() => customTextInput.focus({ preventScroll: true }), 260);
        showToast("Add your own text first.");
        return;
      }
    }

    settings.source = source;
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function applyCustomText() {
    const text = normalizeText(customTextInput.value);
    if (!text) {
      showToast("Type or paste some text first.");
      customTextInput.focus({ preventScroll: true });
      return;
    }

    customTextInput.value = text;
    settings.customText = text;
    settings.source = "custom";
    saveSettings();
    applySettingsUI();
    resetTest(true);
    closeSettings();

    const count = countWords(text);
    showToast(`Custom text loaded: ${count} ${count === 1 ? "word" : "words"}.`);
  }

  /* ---------------------------------------------------------
     Copy result
     --------------------------------------------------------- */

  async function copyResult() {
    const summary = [
      `TypeFlow \u2014 ${resultModeBadge.textContent}`,
      `${finalWpm.textContent} WPM \u00b7 ${finalAccuracy.textContent} accuracy`,
      `${finalRaw.textContent} raw \u00b7 ${finalConsistency.textContent} consistency`,
      `${finalWords.textContent} words \u00b7 ${finalErrors.textContent} errors \u00b7 ${finalTime.textContent}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      showToast("Result copied.");
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = summary;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        showToast(ok ? "Result copied." : "Copy did not work.");
      } catch {
        showToast("Copy did not work.");
      }
    }
  }

  /* ---------------------------------------------------------
     Events
     --------------------------------------------------------- */

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled) return;
      const duration = Number(button.dataset.time);
      if (!DURATIONS.includes(duration) || duration === settings.duration) return;
      settings.duration = duration;
      saveSettings();
      applySettingsUI();
      resetTest(true);
    });
  });

  sourceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setSource(button.dataset.source);
    });
  });

  optionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled) return;
      const key = button.dataset.option;
      settings[key] = !settings[key];
      saveSettings();
      applySettingsUI();
      resetTest(true);
    });
  });

  settingInputs.forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.setting;
      settings[key] = input.checked;
      saveSettings();
      applySettingsUI();

      if (key === "punctuation" || key === "capitals" || key === "numbers") {
        resetTest(true);
      }

      if (key === "liveChart") {
        if (settings.liveChart) {
          window.requestAnimationFrame(drawLiveChart);
        }
      }

      if (key === "sound" && settings.sound) {
        playKey("key");
      }
    });
  });

  themeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const theme = button.dataset.theme;
      if (!THEMES.includes(theme)) return;
      settings.theme = theme;
      saveSettings();
      applySettingsUI();
      window.requestAnimationFrame(() => {
        drawLiveChart();
        drawResultsChart();
      });
    });
  });

  settingsBtn.addEventListener("click", openSettings);
  closeSettingsBtn.addEventListener("click", closeSettings);
  scrim.addEventListener("click", closeSettings);

  hiddenInput.addEventListener("input", handleInput);

  hiddenInput.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
    }
  });

  hiddenInput.addEventListener("paste", (event) => event.preventDefault());
  hiddenInput.addEventListener("drop", (event) => event.preventDefault());

  hiddenInput.addEventListener("focus", () => {
    typingWrapper.classList.add("focused");
    if (started && !isFinished) resumeTimer();
  });

  hiddenInput.addEventListener("blur", () => {
    typingWrapper.classList.remove("focused");
    pauseTimer();
  });

  typingWrapper.addEventListener("click", () => {
    if (isFinished || isSettingsOpen) return;
    focusTypingArea();
  });

  typingWrapper.addEventListener("focus", focusTypingArea);

  restartBtn.addEventListener("click", () => resetTest(false));
  newTextBtn.addEventListener("click", () => resetTest(true));

  resultsRestartBtn.addEventListener("click", () => resetTest(false));
  resultsNewBtn.addEventListener("click", () => resetTest(true));
  resultsCopyBtn.addEventListener("click", copyResult);
  resultsCloseBtn.addEventListener("click", closeResults);
  settingsPanel.addEventListener("keydown", (event) => trapFocus(settingsPanel, event));
  resultsOverlay.addEventListener("keydown", (event) => trapFocus(resultsOverlay, event));

  applyCustomBtn.addEventListener("click", applyCustomText);
  customTextInput.addEventListener("input", updateCustomCount);

  resetSettingsBtn.addEventListener("click", () => {
    settings = { ...DEFAULT_SETTINGS };
    customTextInput.value = "";
    saveSettings();
    applySettingsUI();
    updateCustomCount();
    resetTest(true);
    showToast("Settings reset to defaults.");
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing) return;

    if (event.key === "Escape") {
      event.preventDefault();
      if (isSettingsOpen) closeSettings();
      else if (!resultsOverlay.classList.contains("hidden")) closeResults();
      else resetTest(false);
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === ",") {
      event.preventDefault();
      if (isSettingsOpen) closeSettings();
      else openSettings();
      return;
    }

    if (isSettingsOpen || isFinished) return;
    if (document.activeElement === hiddenInput) return;

    const active = document.activeElement;
    if (
      active &&
      (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(active.tagName) || active.isContentEditable)
    ) {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;

    focusTypingArea();
    if (event.key === " ") {
      event.preventDefault();
      if (currentTyped.length > 0) typeCharacter(" ");
    } else {
      event.preventDefault();
      typeCharacter(event.key);
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseTimer();
  });

  window.addEventListener("resize", () => {
    updateScroll();
    drawLiveChart();
    drawResultsChart();
  });

  if ("ResizeObserver" in window) {
    const chartObserver = new ResizeObserver(() => {
      drawLiveChart();
      drawResultsChart();
    });
    chartObserver.observe(liveChart);
    chartObserver.observe(resultsChart);
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */

  customTextInput.value = settings.customText;
  applySettingsUI();
  updateCustomCount();
  renderLifetime();
  resetTest(true);

  window.addEventListener("load", () => {
    updateScroll();
    drawLiveChart();
  });
})();
