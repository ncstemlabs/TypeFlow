/* =========================================================
   TypeFlow — engine
   Sections: content, storage, state, chart, engine, modes,
   progress, palette, zen, results, events, init.
   ========================================================= */

(() => {
  "use strict";

  /* ---------------------------------------------------------
     Content and constants
     --------------------------------------------------------- */

  const CONTRACTIONS = [
    "don't", "it's", "we're", "can't", "won't", "isn't", "you're", "that's",
    "i've", "they're", "didn't", "doesn't", "let's", "couldn't", "shouldn't",
    "wasn't", "aren't", "haven't", "wouldn't", "there's", "what's", "you've",
  ];

  const THEMES = ["midnight", "daylight", "ember", "forest"];
  const MODES = ["time", "words", "quote", "story", "practice", "custom"];
  const DURATIONS = [15, 30, 60, 120];
  const COUNTS = [10, 25, 50, 100];
  const LENGTHS = ["short", "medium", "long"];
  const DIFFICULTIES = ["easy", "standard", "hard"];
  const CARETS = ["line", "block", "underline"];
  const SIZES = ["s", "m", "l"];

  const THEME_COLORS = {
    midnight: "#0a0e17",
    daylight: "#f4f7fb",
    ember: "#130b0a",
    forest: "#07110d",
  };

  const STORE_KEYS = {
    settings: "typeflow:settings",
    bests: "typeflow:bests",
    lifetime: "typeflow:lifetime",
    history: "typeflow:history",
    keys: "typeflow:keys",
    weak: "typeflow:weak",
  };

  const DEFAULT_SETTINGS = {
    mode: "time",
    duration: 30,
    customDuration: 45,
    count: 25,
    quoteLength: "medium",
    storyLength: "long",
    difficulty: "standard",
    punctuation: false,
    capitals: false,
    numbers: false,
    stopOnError: false,
    sound: false,
    liveChart: true,
    caret: "line",
    fontSize: "m",
    theme: "midnight",
    zen: false,
    customText: "",
  };

  const HEAT_ROWS = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm", ".,'?!:;-"];

  /* ---------------------------------------------------------
     Helpers
     --------------------------------------------------------- */

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const randInt = (max) => Math.floor(Math.random() * max);
  const pick = (list) => list[randInt(list.length)];
  const countWords = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const normalizeText = (text) => String(text).replace(/\s+/g, " ").trim();
  const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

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

  function removeStore(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* Nothing to do. */
    }
  }

  function loadSettings() {
    const saved = readStore(STORE_KEYS.settings, {});
    const merged = { ...DEFAULT_SETTINGS };

    Object.keys(DEFAULT_SETTINGS).forEach((key) => {
      if (has(saved, key)) merged[key] = saved[key];
    });

    // Older versions stored a "source" instead of a "mode".
    const legacyModes = { words: "time", quotes: "quote", stories: "story", custom: "custom" };
    if (!has(saved, "mode") && has(saved, "source") && legacyModes[saved.source]) {
      merged.mode = legacyModes[saved.source];
    }
    delete merged.source;

    if (!MODES.includes(merged.mode)) merged.mode = DEFAULT_SETTINGS.mode;

    const duration = Number(merged.duration);
    merged.duration =
      Number.isFinite(duration) && duration >= 5 && duration <= 600
        ? Math.round(duration)
        : DEFAULT_SETTINGS.duration;

    const customDuration = Number(merged.customDuration);
    merged.customDuration =
      Number.isFinite(customDuration) && customDuration >= 5 && customDuration <= 600
        ? Math.round(customDuration)
        : DEFAULT_SETTINGS.customDuration;

    const count = Number(merged.count);
    merged.count = COUNTS.includes(count) ? count : DEFAULT_SETTINGS.count;

    if (!LENGTHS.includes(merged.quoteLength)) merged.quoteLength = DEFAULT_SETTINGS.quoteLength;
    if (!LENGTHS.includes(merged.storyLength)) merged.storyLength = DEFAULT_SETTINGS.storyLength;
    if (!DIFFICULTIES.includes(merged.difficulty)) merged.difficulty = DEFAULT_SETTINGS.difficulty;
    if (!CARETS.includes(merged.caret)) merged.caret = DEFAULT_SETTINGS.caret;
    if (!SIZES.includes(merged.fontSize)) merged.fontSize = DEFAULT_SETTINGS.fontSize;
    if (!THEMES.includes(merged.theme)) merged.theme = DEFAULT_SETTINGS.theme;
    if (typeof merged.customText !== "string") merged.customText = "";

    ["punctuation", "capitals", "numbers", "sound", "liveChart", "stopOnError", "zen"].forEach((key) => {
      merged[key] = Boolean(merged[key]);
    });

    if (merged.mode === "custom" && countWords(merged.customText) === 0) merged.mode = "time";
    return merged;
  }

  /* ---------------------------------------------------------
     Elements
     --------------------------------------------------------- */

  const appShell = $(".app-shell");
  const modeTabs = $("#mode-tabs");
  const modeButtons = $$("#mode-tabs [data-mode]");
  const timeValues = $("#time-values");
  const wordValues = $("#word-values");
  const quoteValues = $("#quote-values");
  const storyValues = $("#story-values");
  const practiceValues = $("#practice-values");
  const practiceNote = $("#practice-note");
  const customValues = $("#custom-values");
  const editCustomBtn = $("#edit-custom-btn");
  const difficultyWrap = $("#difficulty-wrap");
  const difficultySelect = $("#difficulty");
  const customTimeWrap = $("#custom-time-wrap");
  const customDurationInput = $("#custom-duration");

  const settingsBtn = $("#settings-btn");
  const settingsPanel = $("#settings-panel");
  const closeSettingsBtn = $("#close-settings");
  const scrim = $("#scrim");

  const paletteBtn = $("#palette-btn");
  const paletteOverlay = $("#palette-overlay");
  const paletteInput = $("#palette-input");
  const paletteList = $("#palette-list");

  const statsBtn = $("#stats-btn");
  const statsOverlay = $("#stats-overlay");
  const statsCloseBtn = $("#stats-close");
  const statsPracticeBtn = $("#stats-practice");
  const clearHistoryBtn = $("#clear-history");
  const statsBadge = $("#stats-badge");
  const statTests = $("#stat-tests");
  const statBest = $("#stat-best");
  const statAvg = $("#stat-avg");
  const statStreak = $("#stat-streak");
  const statsNote = $("#stats-note");
  const historyChart = $("#history-chart");
  const historyEmpty = $("#history-empty");
  const heatmapEl = $("#heatmap");
  const heatmapNote = $("#heatmap-note");
  const achievementsEl = $("#achievements");
  const openStatsFromSettings = $("#open-stats-from-settings");

  const zenBtn = $("#zen-btn");
  const zenExitBtn = $("#zen-exit");

  const optionButtons = $$("[data-option]");
  const optionTitles = new Map(optionButtons.map((btn) => [btn, btn.title]));
  const settingInputs = $$("input[data-setting]");
  const themeButtons = $$(".theme-chip[data-theme]");
  const caretButtons = $$("#caret-group [data-caret]");
  const sizeButtons = $$("#size-group [data-size]");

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
  const capsPill = $("#caps-pill");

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
  const resultsPracticeBtn = $("#results-practice-btn");
  const resultsCopyBtn = $("#results-copy-btn");
  const resultsShareBtn = $("#results-share-btn");
  const resultsChart = $("#results-chart");
  const resultModeBadge = $("#result-mode-badge");
  const pbNote = $("#pb-note");

  const finalWpm = $("#final-wpm");
  const finalAccuracy = $("#final-accuracy");
  const finalRaw = $("#final-raw");
  const finalConsistency = $("#final-consistency");
  const finalPeak = $("#final-peak");
  const finalKeys = $("#final-keys");
  const finalCorrect = $("#final-correct");
  const finalErrors = $("#final-errors");
  const finalWords = $("#final-words");
  const finalTime = $("#final-time");

  const lifetimeStats = $("#lifetime-stats");
  const toastEl = $("#toast");
  const confettiCanvas = $("#confetti");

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
  let isTimed = settings.mode === "time";
  let isTextMode = !isTimed;
  let isSettingsOpen = false;
  let isStatsOpen = false;
  let isPaletteOpen = false;
  let accumulatedMs = 0;
  let segmentStart = 0;
  let timerId = null;
  let finishTimeout = null;
  let lastResults = null;
  let audioContext = null;
  let toastTimer = null;
  let shakeTimer = null;
  let confettiFrame = 0;
  let clearArmed = false;
  let clearTimer = null;
  let paletteIndex = 0;
  let paletteItems = [];
  let lastPassage = { quote: "", story: "" };

  let history = readStore(STORE_KEYS.history, []);
  if (!Array.isArray(history)) history = [];
  history = history.filter((run) => run && Number(run.wpm) >= 0).slice(0, 120);

  let keyMisses = readStore(STORE_KEYS.keys, {});
  if (!keyMisses || typeof keyMisses !== "object" || Array.isArray(keyMisses)) keyMisses = {};

  let weakWords = readStore(STORE_KEYS.weak, {});
  if (!weakWords || typeof weakWords !== "object" || Array.isArray(weakWords)) weakWords = {};

  /* ---------------------------------------------------------
     Content building
     --------------------------------------------------------- */

  const WORD_POOLS = {};

  function activeWordPool() {
    const level = settings.difficulty;
    if (WORD_POOLS[level]) return WORD_POOLS[level];

    const bank = typeof WORD_BANK !== "undefined" && Array.isArray(WORD_BANK) ? WORD_BANK : [];
    let pool = bank.slice();

    if (level === "easy") pool = pool.filter((word) => word.length <= 5);
    else if (level === "hard") pool = pool.filter((word) => word.length >= 7);
    if (pool.length < 24) pool = bank.slice();

    WORD_POOLS[level] = pool;
    return pool;
  }

  function getCustomTokens() {
    const text = normalizeText(settings.customText);
    return text ? text.split(" ").slice(0, 1500) : [];
  }

  function generateRandomWords(count) {
    const tokens = [];
    const pool = activeWordPool();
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
      } else if (usePunctuation && roll < 0.14 && CONTRACTIONS.length) {
        base = pick(CONTRACTIONS);
      } else {
        let candidate = pick(pool.length ? pool : ["the"]);
        let guard = 0;
        while (candidate === lastBase && guard < 6) {
          candidate = pick(pool.length ? pool : ["the"]);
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

  function passageBucket(kind) {
    const source = kind === "quote"
      ? (typeof QUOTES !== "undefined" && Array.isArray(QUOTES) ? QUOTES : [])
      : (typeof STORIES !== "undefined" && Array.isArray(STORIES) ? STORIES : []);
    if (!source.length) return [];

    const sorted = source.slice().sort((a, b) => a.length - b.length);
    const third = sorted.length / 3;
    const length = kind === "quote" ? settings.quoteLength : settings.storyLength;
    const start = length === "short" ? 0 : length === "medium" ? Math.floor(third) : Math.floor(third * 2);
    const end = length === "short" ? Math.floor(third) : length === "medium" ? Math.floor(third * 2) : sorted.length;
    const bucket = sorted.slice(start, Math.max(end, start + 1));
    return bucket.length ? bucket : sorted;
  }

  function pickPassage(kind) {
    const bucket = passageBucket(kind);
    if (!bucket.length) return "";
    let choice = pick(bucket);
    let guard = 0;
    while (choice === lastPassage[kind] && bucket.length > 1 && guard < 6) {
      choice = pick(bucket);
      guard += 1;
    }
    lastPassage[kind] = choice;
    return choice;
  }

  function weakList() {
    return Object.keys(weakWords)
      .filter((word) => Number(weakWords[word]) > 0)
      .sort((a, b) => Number(weakWords[b]) - Number(weakWords[a]));
  }

  function cleanWord(word) {
    return String(word)
      .replace(/^[^a-zA-Z0-9]+/, "")
      .replace(/[^a-zA-Z0-9']+$/, "")
      .toLowerCase();
  }

  function practiceTokens() {
    const missed = weakList().slice(0, 10);
    const pool = activeWordPool();
    const filler = pool.filter((word) => !missed.includes(word) && word.length >= 6);
    const fallbackFiller = filler.length ? filler : pool.filter((word) => !missed.includes(word));
    const tokens = [];

    // Drill each missed word three times, then fill the list with longer words.
    missed.forEach((word) => tokens.push(word, word, word));

    let index = 0;
    let guard = 0;
    while (tokens.length < 30 && fallbackFiller.length && guard < 300) {
      const word = fallbackFiller[index % fallbackFiller.length];
      if (tokens[tokens.length - 1] !== word) tokens.push(word);
      index += 1;
      guard += 1;
    }

    return tokens.length ? tokens.slice(0, 30) : generateRandomWords(30);
  }

  function buildContent() {
    switch (settings.mode) {
      case "words":
        return generateRandomWords(settings.count);
      case "quote": {
        const passage = pickPassage("quote");
        return passage ? passage.split(/\s+/) : generateRandomWords(settings.count);
      }
      case "story": {
        const passage = pickPassage("story");
        return passage ? passage.split(/\s+/) : generateRandomWords(settings.count);
      }
      case "practice":
        return practiceTokens();
      case "custom": {
        const tokens = getCustomTokens();
        return tokens.length ? tokens : generateRandomWords(50);
      }
      default:
        return generateRandomWords(clamp(Math.ceil(settings.duration * 3.4), 80, 3000));
    }
  }

  function appendMoreContent() {
    if (settings.mode !== "time" || words.length > 6000) return;
    const extra = generateRandomWords(100);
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
    const targetChars = Array.from(target);
    const typedChars = Array.from(currentTyped);
    wordEl.classList.add("active");
    wordEl.replaceChildren();

    const length = Math.max(targetChars.length, typedChars.length);
    let hasError = false;

    for (let i = 0; i < length; i += 1) {
      const letterEl = document.createElement("span");
      letterEl.className = "letter";

      if (i < targetChars.length) {
        letterEl.textContent = targetChars[i];
        if (i < typedChars.length) {
          if (typedChars[i] === targetChars[i]) {
            letterEl.classList.add("correct");
          } else {
            letterEl.classList.add("incorrect");
            hasError = true;
          }
        } else if (i === typedChars.length) {
          letterEl.classList.add("current");
        }
      } else {
        letterEl.textContent = typedChars[i];
        letterEl.classList.add("extra");
        hasError = true;
      }

      wordEl.appendChild(letterEl);
    }

    wordEl.classList.toggle("error-word", hasError);
    wordEl.classList.toggle("current-end", typedChars.length >= targetChars.length);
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
    if (isTimed) {
      testProgress.hidden = true;
      return;
    }

    testProgress.hidden = false;
    const percent = words.length ? clamp((currentWordIndex / words.length) * 100, 0, 100) : 0;
    progressFill.style.width = `${percent.toFixed(2)}%`;
    testProgress.setAttribute("aria-valuenow", String(Math.round(percent)));
  }

  /* ---------------------------------------------------------
     Stats and storage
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

  function optionSignature() {
    return `${settings.difficulty}:${settings.punctuation ? 1 : 0}${settings.capitals ? 1 : 0}${settings.numbers ? 1 : 0}`;
  }

  function bestKey() {
    switch (settings.mode) {
      case "time":
        return `time:${settings.duration}:${optionSignature()}`;
      case "words":
        return `words:${settings.count}:${optionSignature()}`;
      case "quote":
        return `quote:${settings.quoteLength}`;
      case "story":
        return `story:${settings.storyLength}`;
      case "practice":
        return null;
      default:
        return `custom:${customTextSignature(settings.customText)}`;
    }
  }

  function migrateBests() {
    const bests = readStore(STORE_KEYS.bests, {});
    let changed = false;

    DURATIONS.forEach((duration) => {
      const legacy = Number(bests[`words:${duration}`]) || 0;
      if (legacy > 0) {
        const current = Number(bests[`time:${duration}`]) || 0;
        if (legacy > current) bests[`time:${duration}`] = legacy;
        delete bests[`words:${duration}`];
        changed = true;
      }
      ["quotes", "stories"].forEach((source) => {
        if (has(bests, `${source}:${duration}`)) {
          delete bests[`${source}:${duration}`];
          changed = true;
        }
      });
    });

    // Personal bests now include the word difficulty and text options.
    const baseSignature = "standard:000";
    DURATIONS.forEach((duration) => {
      const oldKey = `time:${duration}`;
      const value = Number(bests[oldKey]) || 0;
      if (value > 0) {
        const newKey = `time:${duration}:${baseSignature}`;
        if (value > (Number(bests[newKey]) || 0)) bests[newKey] = value;
        delete bests[oldKey];
        changed = true;
      }
    });
    COUNTS.forEach((count) => {
      const oldKey = `words:${count}`;
      const value = Number(bests[oldKey]) || 0;
      if (value > 0) {
        const newKey = `words:${count}:${baseSignature}`;
        if (value > (Number(bests[newKey]) || 0)) bests[newKey] = value;
        delete bests[oldKey];
        changed = true;
      }
    });

    if (changed) writeStore(STORE_KEYS.bests, bests);
  }

  function renderBest() {
    const key = bestKey();
    if (!key) {
      hudBest.hidden = true;
      return;
    }
    const bests = readStore(STORE_KEYS.bests, {});
    const best = Number(bests[key]) || 0;
    hudBest.hidden = best <= 0;
    bestDisplay.textContent = best > 0 ? `${best} wpm` : "\u2014";
  }

  function updateBest(wpm) {
    const key = bestKey();
    if (!key) return false;
    const bests = readStore(STORE_KEYS.bests, {});
    const previous = Number(bests[key]) || 0;
    if (wpm <= previous) return false;
    bests[key] = wpm;
    return writeStore(STORE_KEYS.bests, bests);
  }

  function dayIndex(timestamp) {
    const date = new Date(timestamp);
    return Math.floor(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
    );
  }

  function computeStreak() {
    if (!history.length) return 0;
    const days = new Set(history.map((run) => dayIndex(run.t)));
    const today = dayIndex(Date.now());
    let cursor = days.has(today) ? today : days.has(today - 1) ? today - 1 : null;
    if (cursor === null) return 0;

    let streak = 0;
    while (days.has(cursor)) {
      streak += 1;
      cursor -= 1;
    }
    return streak;
  }

  function formatDuration(milliseconds) {
    const total = Math.round((Number(milliseconds) || 0) / 1000);
    if (total < 60) return `${total}s`;
    const minutes = Math.floor(total / 60);
    if (minutes < 60) return `${minutes}m ${total % 60}s`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  }

  function lifetimeData() {
    const life = readStore(STORE_KEYS.lifetime, {});
    return {
      tests: Number(life.tests) || 0,
      best: Number(life.best) || 0,
      chars: Number(life.chars) || 0,
      words: Number(life.words) || 0,
      ms: Number(life.ms) || 0,
    };
  }

  function overallBest() {
    let best = lifetimeData().best;
    const bests = readStore(STORE_KEYS.bests, {});
    Object.values(bests).forEach((value) => {
      const number = Number(value);
      if (Number.isFinite(number)) best = Math.max(best, number);
    });
    history.forEach((run) => {
      const number = Number(run.wpm);
      if (Number.isFinite(number)) best = Math.max(best, number);
    });
    return best;
  }

  function renderLifetime() {
    const life = lifetimeData();
    const tests = Math.max(life.tests, history.length);
    const best = overallBest();
    const streak = computeStreak();

    if (!tests) {
      lifetimeStats.textContent = "";
      return;
    }

    const parts = [`${plural(tests, "test")}`, `top ${best} wpm`];
    if (streak > 1) parts.push(`${streak}-day streak`);
    lifetimeStats.textContent = parts.join(" \u00b7 ");
  }

  function recordLifetime(stats, elapsed) {
    if (stats.wpm <= 0) return;
    const life = lifetimeData();
    life.tests += 1;
    life.best = Math.max(life.best, stats.wpm);
    life.chars += correctKeystrokes;
    life.words += wordsCompleted;
    life.ms += Math.round(elapsed * 1000);
    writeStore(STORE_KEYS.lifetime, life);
    renderLifetime();
  }

  function recordWeak(word) {
    if (settings.mode === "practice") return;
    const clean = cleanWord(word);
    if (!clean) return;
    weakWords[clean] = Math.min(99, (Number(weakWords[clean]) || 0) + 1);
    writeStore(STORE_KEYS.weak, weakWords);
  }

  function recordMiss(character) {
    if (!character) return;
    let key = character;
    if (/[A-Z]/.test(key)) key = key.toLowerCase();
    if (key.length !== 1 || key === " ") return;
    keyMisses[key] = Math.min(999, (Number(keyMisses[key]) || 0) + 1);
  }

  function saveTracking() {
    writeStore(STORE_KEYS.keys, keyMisses);
    writeStore(STORE_KEYS.weak, weakWords);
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
        hex = hex.split("").map((char) => char + char).join("");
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
      step = steps.find((candidate) => candidate >= maxTime / target) || Math.max(1, Math.round(maxTime / target));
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
    const minTime = Number(options.minTime) || 5;
    const maxTime = Math.max(Number(options.xMax) || 0, lastTime, minTime);
    const peak = points.reduce((max, point) => Math.max(max, point.wpm), 0);
    const wpmCeiling = Math.max(40, Math.ceil((peak * 1.12) / 20) * 20);

    const toX = (time) => padding.left + clamp(time / maxTime, 0, 1) * plotWidth;
    const toWpmY = (value) => padding.top + plotHeight - clamp(value / wpmCeiling, 0, 1) * plotHeight;
    const toAccY = (value) => padding.top + plotHeight - clamp(value / 100, 0, 1) * plotHeight;

    context.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";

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

    context.textAlign = "left";
    [0, 50, 100].forEach((value) => {
      context.fillStyle = colors.muted;
      context.fillText(`${value}%`, padding.left + plotWidth + 7, toAccY(value));
    });

    const suffix = options.xSuffix === undefined ? "s" : options.xSuffix;
    context.textAlign = "center";
    context.textBaseline = "top";
    timeAxisTicks(maxTime, compact).forEach((time) => {
      context.fillStyle = colors.muted;
      context.fillText(`${Math.round(time)}${suffix}`, toX(time), padding.top + plotHeight + 5);
    });
    context.textBaseline = "middle";

    if (!points.length) return;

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

  function drawHistoryChart() {
    if (!isStatsOpen) return;
    const runs = history.slice(0, 20).slice().reverse();
    const points = runs.map((run, index) => ({
      t: index + 1,
      wpm: Number(run.wpm) || 0,
      raw: Number(run.wpm) || 0,
      accuracy: Number(run.acc) || 0,
    }));

    historyEmpty.hidden = runs.length > 0;
    historyChart.setAttribute(
      "aria-label",
      runs.length
        ? `Words per minute trend over your last ${plural(runs.length, "test")}.`
        : "No test history yet.",
    );
    drawChart(historyChart, points, {
      xMax: Math.max(runs.length, 2),
      minTime: Math.max(runs.length, 2),
      xSuffix: "",
    });
  }

  /* ---------------------------------------------------------
     Sound, confetti and share card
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

  function launchConfetti() {
    if (!confettiCanvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const context = confettiCanvas.getContext("2d");
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    confettiCanvas.width = Math.round(width * ratio);
    confettiCanvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const colors = chartColors();
    const palette = [colors.accent, colors.accent2, "#fbbf24", "#f472b6"];
    const parts = Array.from({ length: 90 }, (_, index) => {
      const fromLeft = index % 2 === 0;
      return {
        x: fromLeft ? width * (0.06 + Math.random() * 0.24) : width * (0.7 + Math.random() * 0.24),
        y: -30 - Math.random() * 90,
        vx: fromLeft ? 1 + Math.random() * 3 : -1 - Math.random() * 3,
        vy: 2 + Math.random() * 4,
        size: 4 + Math.random() * 6,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.34,
        color: palette[randInt(palette.length)],
      };
    });

    const startedAt = performance.now();
    window.cancelAnimationFrame(confettiFrame);

    function frame(now) {
      const elapsed = now - startedAt;
      context.clearRect(0, 0, width, height);
      context.globalAlpha = Math.max(0, 1 - elapsed / 1900);

      parts.forEach((part) => {
        part.vy += 0.18;
        part.x += part.vx;
        part.y += part.vy;
        part.vx *= 0.995;
        part.rotation += part.spin;
        context.save();
        context.translate(part.x, part.y);
        context.rotate(part.rotation);
        context.fillStyle = part.color;
        context.fillRect(-part.size / 2, -part.size / 2, part.size, part.size * 0.62);
        context.restore();
      });

      if (elapsed < 2000) {
        confettiFrame = window.requestAnimationFrame(frame);
      } else {
        context.globalAlpha = 1;
        context.clearRect(0, 0, width, height);
      }
    }

    confettiFrame = window.requestAnimationFrame(frame);
  }

  function roundedRect(context, x, y, width, height, radius) {
    if (typeof context.roundRect === "function") {
      context.beginPath();
      context.roundRect(x, y, width, height, radius);
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + width, y, x + width, y + height, r);
    context.arcTo(x + width, y + height, x, y + height, r);
    context.arcTo(x, y + height, x, y, r);
    context.arcTo(x, y, x + width, y, r);
    context.closePath();
  }

  function saveResultImage() {
    try {
      const styles = getComputedStyle(document.body);
      const color = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
      const bg = color("--bg", "#0a0e17");
      const surface = color("--surface", "#101725");
      const accent = color("--accent", "#38bdf8");
      const accent2 = color("--accent-2", "#2dd4bf");
      const text = color("--text", "#e8eefb");
      const muted = color("--muted", "#7b8aa1");

      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const context = canvas.getContext("2d");
      const sans = (weight, size) =>
        `${weight} ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
      const mono = (weight, size) =>
        `${weight} ${size}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;

      context.fillStyle = bg;
      context.fillRect(0, 0, 1200, 630);

      const glow = context.createRadialGradient(980, 20, 20, 980, 20, 640);
      glow.addColorStop(0, withAlpha(accent, 0.22));
      glow.addColorStop(1, withAlpha(accent, 0));
      context.fillStyle = glow;
      context.fillRect(0, 0, 1200, 630);

      roundedRect(context, 64, 64, 1072, 502, 30);
      context.fillStyle = surface;
      context.fill();
      context.strokeStyle = withAlpha(text, 0.14);
      context.lineWidth = 2;
      context.stroke();

      const bar = context.createLinearGradient(64, 0, 1136, 0);
      bar.addColorStop(0, accent);
      bar.addColorStop(1, accent2);
      roundedRect(context, 64, 64, 1072, 8, 4);
      context.fillStyle = bar;
      context.fill();

      context.textBaseline = "alphabetic";
      context.font = sans(700, 30);
      context.fillStyle = text;
      context.fillText("type", 112, 152);
      const wordmarkWidth = context.measureText("type").width;
      context.fillStyle = accent;
      context.fillText("flow", 112 + wordmarkWidth, 152);

      const badge = resultModeBadge.textContent.toUpperCase();
      context.font = sans(600, 17);
      const badgeWidth = context.measureText(badge).width + 32;
      roundedRect(context, 1088 - badgeWidth, 122, badgeWidth, 34, 17);
      context.fillStyle = withAlpha(accent, 0.14);
      context.fill();
      context.fillStyle = accent;
      context.fillText(badge, 1088 - badgeWidth + 16, 146);

      const wpmText = finalWpm.textContent;
      context.fillStyle = accent;
      context.font = mono(700, 170);
      context.fillText(wpmText, 108, 346);
      const wpmWidth = context.measureText(wpmText).width;
      context.fillStyle = text;
      context.font = sans(700, 40);
      context.fillText("WPM", 108 + wpmWidth + 22, 342);

      context.fillStyle = muted;
      context.font = sans(500, 28);
      context.fillText("accuracy", 112, 412);
      const accuracyWidth = context.measureText("accuracy").width;
      context.fillStyle = accent2;
      context.font = mono(700, 34);
      context.fillText(finalAccuracy.textContent, 112 + accuracyWidth + 18, 412);

      context.strokeStyle = withAlpha(text, 0.12);
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(112, 454);
      context.lineTo(1088, 454);
      context.stroke();

      context.fillStyle = muted;
      context.font = sans(500, 24);
      context.fillText(
        `raw ${finalRaw.textContent}  \u00b7  consistency ${finalConsistency.textContent}  \u00b7  ${finalWords.textContent} words  \u00b7  ${finalTime.textContent}`,
        112,
        496,
      );

      context.font = sans(500, 17);
      context.fillText("TypeFlow \u2014 typing speed test", 112, 542);
      context.textAlign = "right";
      context.fillText(
        new Date().toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }),
        1088,
        542,
      );
      context.textAlign = "left";

      const save = (href, revoke) => {
        const link = document.createElement("a");
        link.href = href;
        link.download = `typeflow-${finalWpm.textContent}wpm.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (revoke) window.setTimeout(() => URL.revokeObjectURL(href), 4000);
        showToast("Image saved.");
      };

      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((blob) => {
          if (!blob) {
            save(canvas.toDataURL("image/png"), false);
            return;
          }
          save(URL.createObjectURL(blob), true);
        }, "image/png");
      } else {
        save(canvas.toDataURL("image/png"), false);
      }
    } catch {
      showToast("Could not save the image.");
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

    if (isTimed && elapsed >= settings.duration) {
      finishTest(settings.duration);
      return;
    }

    timerDisplay.textContent = isTextMode
      ? String(Math.floor(elapsed))
      : String(Math.max(0, Math.ceil(settings.duration - elapsed)));
    updateReadouts(elapsed);
    recordSample(elapsed);
  }

  function recordSample(elapsed) {
    const second = Math.floor(elapsed);
    if (second <= 0) return;

    const stats = computeStats(elapsed);
    const point = { t: second, wpm: stats.wpm, raw: stats.raw, accuracy: stats.accuracy };
    const last = samples[samples.length - 1];

    if (last && last.t === second) samples[samples.length - 1] = point;
    else samples.push(point);

    drawLiveChart();
  }

  function flashError() {
    typingWrapper.classList.remove("shake");
    void typingWrapper.offsetWidth;
    typingWrapper.classList.add("shake");
    window.clearTimeout(shakeTimer);
    shakeTimer = window.setTimeout(() => typingWrapper.classList.remove("shake"), 300);
  }

  function addCharacter(character) {
    if (isFinished) return;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    const targetChars = Array.from(words[currentWordIndex] ?? "");
    const index = Array.from(currentTyped).length;
    const correct = index < targetChars.length && character === targetChars[index];
    totalKeystrokes += 1;

    if (correct) {
      correctKeystrokes += 1;
      playKey("key");
    } else {
      recordMiss(targetChars[index] ?? character);
      playKey("error");
      if (settings.stopOnError) {
        flashError();
        return;
      }
    }

    currentTyped += character;
  }

  function commitWord() {
    if (isFinished || currentTyped.length === 0) return;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    const target = words[currentWordIndex] ?? "";
    const correct = currentTyped === target;

    if (settings.stopOnError && !correct) {
      recordMiss(target[currentTyped.length] ?? " ");
      playKey("error");
      flashError();
      return;
    }

    totalKeystrokes += 1;
    if (correct) correctKeystrokes += 1;
    else recordWeak(target);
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
    const finalPoint = { t: finalSecond, wpm: stats.wpm, raw: stats.raw, accuracy: stats.accuracy };
    const lastSample = samples[samples.length - 1];
    if (!lastSample || lastSample.t < finalSecond) samples.push(finalPoint);
    else if (lastSample.t === finalSecond) samples[samples.length - 1] = finalPoint;

    const consistency = computeConsistency();
    const peakWpm = samples.reduce((max, sample) => Math.max(max, sample.wpm), 0);
    const gotBest = stats.wpm > 0 && updateBest(stats.wpm);
    const errors = Math.max(0, totalKeystrokes - correctKeystrokes);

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

    resultModeBadge.textContent = modeLabel();
    finalWpm.textContent = String(stats.wpm);
    finalAccuracy.textContent = `${accuracy}%`;
    finalRaw.textContent = String(stats.raw);
    finalConsistency.textContent = `${consistency}%`;
    finalPeak.textContent = String(peakWpm);
    finalKeys.textContent = String(totalKeystrokes);
    finalCorrect.textContent = String(correctKeystrokes);
    finalErrors.textContent = String(errors);
    finalWords.textContent = String(wordsCompleted);
    finalTime.textContent = finalTimeText;
    pbNote.hidden = !gotBest;
    resultsPracticeBtn.hidden = weakList().length === 0;

    typingWrapper.classList.remove("running");
    typingWrapper.classList.add("finished");
    hiddenInput.blur();
    resultsChart.setAttribute(
      "aria-label",
      `Results graph: ${stats.wpm} words per minute and ${accuracy} percent accuracy. Peak ${peakWpm} words per minute.`,
    );

    if (stats.wpm > 0) {
      history.unshift({
        t: Date.now(),
        wpm: stats.wpm,
        acc: accuracy,
        raw: stats.raw,
        consistency,
        mode: settings.mode,
        words: wordsCompleted,
        errors,
        seconds: Math.round(elapsed),
      });
      if (history.length > 120) history.length = 120;
      writeStore(STORE_KEYS.history, history);
    }

    saveTracking();
    recordLifetime(stats, elapsed);
    renderBest();
    renderLifetime();
    writeStore(STORE_KEYS.settings, settings);

    resultsOverlay.classList.remove("hidden");
    syncInert();
    drawLiveChart();

    window.requestAnimationFrame(() => {
      drawResultsChart();
      resultsRestartBtn.focus({ preventScroll: true });
      if (gotBest) launchConfetti();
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

    if (settings.mode === "custom" && getCustomTokens().length === 0) {
      settings.mode = "time";
      saveSettings();
      applySettingsUI();
    }

    isTimed = settings.mode === "time";
    isTextMode = !isTimed;

    if (fresh || words.length === 0) words = buildContent();

    hiddenInput.value = "";
    resultsOverlay.classList.add("hidden");
    typingWrapper.classList.remove("running", "focused", "finished", "shake");
    chartEmpty.hidden = false;

    timerLabel.textContent = isTextMode ? "elapsed" : "time";
    timerDisplay.textContent = isTextMode ? "0" : String(settings.duration);
    wpmDisplay.textContent = "0";
    accuracyDisplay.textContent = "100%";

    testProgress.hidden = isTimed;
    progressFill.style.width = "0%";
    testProgress.setAttribute("aria-valuenow", "0");

    renderBest();
    renderWords();
    syncInert();

    window.requestAnimationFrame(() => {
      updateScroll();
      drawLiveChart();
    });

    if (!isSettingsOpen && !isStatsOpen && !isPaletteOpen) {
      window.requestAnimationFrame(focusTypingArea);
    }
  }

  function focusTypingArea() {
    if (isFinished || isSettingsOpen || isStatsOpen || isPaletteOpen) return;
    hiddenInput.focus({ preventScroll: true });
    typingWrapper.classList.add("focused");
  }

  function focusAfterModal() {
    if (isSettingsOpen || isStatsOpen || isPaletteOpen) return;
    if (settings.zen) {
      zenExitBtn.focus({ preventScroll: true });
      return;
    }
    if (isFinished) restartBtn.focus({ preventScroll: true });
    else focusTypingArea();
  }

  function modeLabel() {
    switch (settings.mode) {
      case "time":
        return `time \u00b7 ${settings.duration}s`;
      case "words":
        return `words \u00b7 ${settings.count}`;
      case "quote":
        return `quote \u00b7 ${settings.quoteLength}`;
      case "story":
        return `story \u00b7 ${settings.storyLength}`;
      case "practice":
        return "practice";
      default:
        return "custom text";
    }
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
     Modes and settings UI
     --------------------------------------------------------- */

  function saveSettings() {
    writeStore(STORE_KEYS.settings, settings);
  }

  function updateCustomCount() {
    const count = countWords(customTextInput.value);
    customWordCount.textContent = plural(count, "word");
  }

  function syncInert() {
    const modal =
      isSettingsOpen ||
      isStatsOpen ||
      isPaletteOpen ||
      !resultsOverlay.classList.contains("hidden");
    appShell.inert = modal;
    document.body.classList.toggle("modal-open", modal);
  }

  function applySettingsUI() {
    document.body.dataset.theme = settings.theme;
    document.body.dataset.caret = settings.caret;
    document.body.dataset.size = settings.fontSize;
    document.body.classList.toggle("zen", settings.zen);
    zenBtn.setAttribute("aria-pressed", String(settings.zen));

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLORS[settings.theme] || THEME_COLORS.midnight);

    const mode = settings.mode;

    modeButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    timeValues.hidden = mode !== "time";
    wordValues.hidden = mode !== "words";
    quoteValues.hidden = mode !== "quote";
    storyValues.hidden = mode !== "story";
    practiceValues.hidden = mode !== "practice";
    customValues.hidden = mode !== "custom";
    difficultyWrap.hidden = mode !== "time" && mode !== "words";

    $$("#time-values [data-time]").forEach((button) => {
      const active = mode === "time" && Number(button.dataset.time) === settings.duration;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    customTimeWrap.classList.toggle(
      "active",
      mode === "time" && !DURATIONS.includes(settings.duration),
    );
    if (document.activeElement !== customDurationInput) {
      customDurationInput.value = String(settings.customDuration);
    }

    $$("#word-values [data-count]").forEach((button) => {
      const active = mode === "words" && Number(button.dataset.count) === settings.count;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    $$("#quote-values [data-length]").forEach((button) => {
      const active = mode === "quote" && button.dataset.length === settings.quoteLength;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    $$("#story-values [data-length]").forEach((button) => {
      const active = mode === "story" && button.dataset.length === settings.storyLength;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    difficultySelect.value = settings.difficulty;

    const missed = weakList().length;
    practiceNote.textContent = missed
      ? `${plural(missed, "missed word")} ready to drill`
      : "no misses yet \u2014 long words instead";

    const wordsMode = mode === "time" || mode === "words";
    optionButtons.forEach((button) => {
      const active = Boolean(settings[button.dataset.option]);
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !wordsMode;
      button.title = wordsMode
        ? optionTitles.get(button) || ""
        : "Available for time and words modes";
    });

    const wordsOnlyKeys = ["punctuation", "capitals", "numbers"];
    settingInputs.forEach((input) => {
      const key = input.dataset.setting;
      input.checked = Boolean(settings[key]);
      if (wordsOnlyKeys.includes(key)) {
        input.disabled = !wordsMode;
        const row = input.closest(".switch-row");
        if (row) {
          row.classList.toggle("is-disabled", !wordsMode);
          row.title = wordsMode ? "" : "Available for time and words modes";
        }
      }
    });

    themeButtons.forEach((button) => {
      const active = button.dataset.theme === settings.theme;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    caretButtons.forEach((button) => {
      const active = button.dataset.caret === settings.caret;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    sizeButtons.forEach((button) => {
      const active = button.dataset.size === settings.fontSize;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    chartCard.hidden = !settings.liveChart;
    newTextBtn.hidden = mode === "custom";
    resultsNewBtn.hidden = mode === "custom";
    updateCustomCount();
  }

  function setMode(mode) {
    if (!MODES.includes(mode)) return;

    if (mode === "custom" && getCustomTokens().length === 0) {
      const draft = normalizeText(customTextInput.value);
      if (!draft) {
        openSettings();
        window.setTimeout(() => customTextInput.focus({ preventScroll: true }), 260);
        showToast("Add your own text first.");
        return;
      }
      settings.customText = draft;
    }

    settings.mode = mode;
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function setDuration(value) {
    const duration = clamp(Math.round(Number(value) || 0), 5, 600);
    if (!Number.isFinite(duration) || duration < 5) return;
    settings.duration = duration;
    settings.mode = "time";
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function setCount(value) {
    const count = Number(value);
    if (!COUNTS.includes(count)) return;
    settings.count = count;
    settings.mode = "words";
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function setLength(key, value) {
    if (!LENGTHS.includes(value)) return;
    settings[key] = value;
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function setTheme(theme) {
    if (!THEMES.includes(theme)) return;
    settings.theme = theme;
    saveSettings();
    applySettingsUI();
    window.requestAnimationFrame(() => {
      drawLiveChart();
      drawResultsChart();
      drawHistoryChart();
    });
  }

  function toggleSetting(key) {
    if (!(key in settings)) return;
    settings[key] = !settings[key];
    saveSettings();
    applySettingsUI();

    if (["punctuation", "capitals", "numbers", "stopOnError"].includes(key)) resetTest(true);
    if (key === "sound" && settings.sound) playKey("key");
    if (key === "liveChart" && settings.liveChart) window.requestAnimationFrame(drawLiveChart);

    const labels = {
      punctuation: "Punctuation",
      capitals: "Capital letters",
      numbers: "Numbers",
      stopOnError: "Stop on errors",
      sound: "Key sounds",
      liveChart: "Live graph",
    };
    showToast(`${labels[key] || key} ${settings[key] ? "on" : "off"}.`);
  }

  function applyCustomDuration() {
    const raw = Math.round(Number(customDurationInput.value) || 0);
    const value = Number.isFinite(raw) ? clamp(raw, 5, 600) : settings.customDuration;
    const changed = value !== settings.customDuration || settings.duration !== value || settings.mode !== "time";

    settings.customDuration = value;
    customDurationInput.value = String(value);

    if (!changed) {
      applySettingsUI();
      return;
    }

    settings.duration = value;
    settings.mode = "time";
    saveSettings();
    applySettingsUI();
    resetTest(true);
  }

  function setZen(on) {
    settings.zen = Boolean(on);
    saveSettings();
    applySettingsUI();

    if (settings.zen) {
      showToast("Zen mode. Press Ctrl + Shift + Z to leave.");
      window.requestAnimationFrame(focusTypingArea);
    } else {
      showToast("Zen mode off.");
      window.requestAnimationFrame(() => {
        updateScroll();
        drawLiveChart();
        focusTypingArea();
      });
    }
  }

  /* ---------------------------------------------------------
     Progress dashboard
     --------------------------------------------------------- */

  function maxAccuracyRun() {
    return history.reduce(
      (best, run) => {
        const accuracy = Number(run.acc) || 0;
        const wordsTyped = Number(run.words) || 0;
        if (wordsTyped >= 20 && accuracy > best.accuracy) return { accuracy, wordsTyped };
        return best;
      },
      { accuracy: 0, wordsTyped: 0 },
    );
  }

  function achievementList(tests, best, streak, life) {
    const clean = maxAccuracyRun();
    const modes = new Set(history.map((run) => run.mode));
    return [
      { name: "First steps", desc: "Finish one test", done: tests >= 1 },
      { name: "Warming up", desc: `Finish 10 tests \u00b7 ${Math.min(tests, 10)}/10`, done: tests >= 10 },
      { name: "Regular", desc: `Finish 50 tests \u00b7 ${Math.min(tests, 50)}/50`, done: tests >= 50 },
      { name: "Cruising", desc: `Reach 40 WPM \u00b7 best ${best}`, done: best >= 40 },
      { name: "Fast lane", desc: `Reach 70 WPM \u00b7 best ${best}`, done: best >= 70 },
      { name: "Triple digits", desc: `Reach 100 WPM \u00b7 best ${best}`, done: best >= 100 },
      {
        name: "Clean run",
        desc: `95% accuracy on 20+ words \u00b7 ${clean.accuracy}%`,
        done: clean.accuracy >= 95,
      },
      { name: "On a roll", desc: `3-day streak \u00b7 ${streak}`, done: streak >= 3 },
      { name: "Week strong", desc: `7-day streak \u00b7 ${streak}`, done: streak >= 7 },
      { name: "Wordsmith", desc: `Type 1,000 words \u00b7 ${life.words}`, done: life.words >= 1000 },
      { name: "Well read", desc: "Finish a quote", done: modes.has("quote") },
      { name: "Your own words", desc: "Finish a custom test", done: modes.has("custom") },
    ];
  }

  function renderHeatmap() {
    heatmapEl.replaceChildren();
    const counts = Object.values(keyMisses).map((value) => Number(value) || 0);
    const maximum = Math.max(1, ...counts);

    HEAT_ROWS.forEach((row) => {
      const rowEl = document.createElement("div");
      rowEl.className = "heat-row";
      for (const key of row) {
        const count = Number(keyMisses[key]) || 0;
        const keyEl = document.createElement("span");
        keyEl.className = "heat-key";
        keyEl.textContent = key;
        keyEl.title = count
          ? `${key}: ${count} missed`
          : `${key}: no misses`;
        if (count > 0) {
          keyEl.classList.add("has-miss");
          keyEl.style.background = `rgba(244, 63, 94, ${(0.12 + 0.5 * (count / maximum)).toFixed(2)})`;
        }
        rowEl.appendChild(keyEl);
      }
      heatmapEl.appendChild(rowEl);
    });

    const total = counts.reduce((sum, value) => sum + value, 0);
    heatmapNote.textContent = total
      ? `${total} ${total === 1 ? "miss" : "misses"} tracked. A stronger colour means more misses.`
      : "No misses tracked yet. Finish a test to fill this in.";
  }

  function renderAchievements(tests, best, streak, life) {
    achievementsEl.replaceChildren();
    const fragment = document.createDocumentFragment();

    achievementList(tests, best, streak, life).forEach((achievement) => {
      const badge = document.createElement("div");
      badge.className = `badge${achievement.done ? " unlocked" : ""}`;

      const icon = document.createElement("span");
      icon.className = "badge-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = achievement.done ? "\u2713" : "\u2013";

      const copy = document.createElement("span");
      copy.className = "badge-copy";
      const name = document.createElement("span");
      name.className = "badge-name";
      name.textContent = achievement.name;
      const desc = document.createElement("span");
      desc.className = "badge-desc";
      desc.textContent = achievement.desc;

      copy.append(name, desc);
      badge.append(icon, copy);
      if (!achievement.done) badge.title = "Locked";
      fragment.appendChild(badge);
    });

    achievementsEl.appendChild(fragment);
  }

  function renderStats() {
    const life = lifetimeData();
    const tests = Math.max(life.tests, history.length);
    const best = overallBest();
    const recent = history.slice(0, 10).filter((run) => Number(run.wpm) > 0);
    const average = recent.length
      ? Math.round(recent.reduce((sum, run) => sum + (Number(run.wpm) || 0), 0) / recent.length)
      : 0;
    const streak = computeStreak();

    statTests.textContent = String(tests);
    statBest.textContent = String(best);
    statAvg.textContent = String(average);
    statStreak.textContent = String(streak);
    statsBadge.textContent = tests ? `${plural(tests, "test")} \u00b7 all time` : "all time";

    if (statsNote) {
      const bits = [];
      if (life.ms > 0) bits.push(`${formatDuration(life.ms)} typed`);
      if (life.words > 0) bits.push(plural(life.words, "word"));
      if (life.chars > 0) bits.push(`${life.chars} correct keys`);
      statsNote.textContent = tests
        ? bits.join(" \u00b7 ") || "No totals yet."
        : "Finish a test to see your totals.";
    }

    renderHeatmap();
    renderAchievements(tests, best, streak, life);

    const missed = weakList().length;
    statsPracticeBtn.disabled = missed === 0;
    statsPracticeBtn.textContent = missed
      ? `Practice ${plural(missed, "missed word")}`
      : "No missed words yet";

    drawHistoryChart();
  }

  function resetClearButton() {
    clearArmed = false;
    window.clearTimeout(clearTimer);
    clearHistoryBtn.textContent = "Clear all progress";
    clearHistoryBtn.classList.remove("danger");
  }

  function clearProgress() {
    [STORE_KEYS.history, STORE_KEYS.bests, STORE_KEYS.lifetime, STORE_KEYS.keys, STORE_KEYS.weak]
      .forEach(removeStore);
    history = [];
    keyMisses = {};
    weakWords = {};
    applySettingsUI();
    renderBest();
    renderLifetime();
    renderStats();
    showToast("All progress cleared.");
  }

  /* ---------------------------------------------------------
     Dialog helpers
     --------------------------------------------------------- */

  function trapFocus(container, event) {
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]):not([hidden]):not([tabindex="-1"]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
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

  function openSettings() {
    if (isSettingsOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) return;
    if (isPaletteOpen) closePalette();
    if (isStatsOpen) closeStats();

    isSettingsOpen = true;
    settingsPanel.classList.add("open");
    settingsPanel.setAttribute("aria-hidden", "false");
    settingsBtn.setAttribute("aria-expanded", "true");
    scrim.hidden = false;
    document.body.classList.add("settings-open");
    syncInert();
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
    syncInert();
    focusAfterModal();
  }

  function openStats() {
    if (isStatsOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) return;
    if (isSettingsOpen) closeSettings();
    if (isPaletteOpen) closePalette();

    isStatsOpen = true;
    statsOverlay.classList.remove("hidden");
    syncInert();
    pauseTimer();
    hiddenInput.blur();
    resetClearButton();
    renderStats();
    window.requestAnimationFrame(() => {
      drawHistoryChart();
      statsCloseBtn.focus({ preventScroll: true });
    });
  }

  function closeStats() {
    if (!isStatsOpen) return;
    isStatsOpen = false;
    statsOverlay.classList.add("hidden");
    syncInert();
    resetClearButton();
    focusAfterModal();
  }

  function openPalette() {
    if (isPaletteOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) {
      showToast("Close your results first.");
      return;
    }
    if (isSettingsOpen) closeSettings();
    if (isStatsOpen) closeStats();

    isPaletteOpen = true;
    paletteInput.value = "";
    paletteIndex = 0;
    paletteOverlay.classList.remove("hidden");
    syncInert();
    pauseTimer();
    hiddenInput.blur();
    renderPalette();
    window.requestAnimationFrame(() => paletteInput.focus({ preventScroll: true }));
  }

  function closePalette() {
    if (!isPaletteOpen) return;
    isPaletteOpen = false;
    paletteOverlay.classList.add("hidden");
    syncInert();
    focusAfterModal();
  }

  function closeResults() {
    if (resultsOverlay.classList.contains("hidden")) return;
    resultsOverlay.classList.add("hidden");
    syncInert();
    focusAfterModal();
  }

  function updatePaletteActive() {
    Array.from(paletteList.children).forEach((element, index) => {
      const active = index === paletteIndex;
      element.classList.toggle("active", active);
      element.setAttribute("aria-selected", String(active));
    });

    const activeEl = paletteList.children[paletteIndex];
    if (activeEl) {
      paletteInput.setAttribute("aria-activedescendant", activeEl.id);
      activeEl.scrollIntoView({ block: "nearest" });
    } else {
      paletteInput.setAttribute("aria-activedescendant", "");
    }
  }

  function commandList() {
    const commands = [];

    commands.push({ label: "Restart test", hint: "esc", run: () => resetTest(false) });
    commands.push({ label: "New text", run: () => resetTest(true) });
    commands.push({ label: "Open progress", run: openStats });
    commands.push({ label: "Open settings", hint: "ctrl ,", run: openSettings });
    commands.push({
      label: settings.zen ? "Leave zen mode" : "Enter zen mode",
      hint: "ctrl \u21e7 z",
      run: () => setZen(!settings.zen),
    });

    MODES.forEach((mode) => {
      commands.push({ label: `Mode: ${mode}`, run: () => setMode(mode) });
    });

    DURATIONS.forEach((duration) => {
      commands.push({ label: `Time: ${duration}s`, run: () => setDuration(duration) });
    });

    COUNTS.forEach((count) => {
      commands.push({ label: `Words: ${count}`, run: () => setCount(count) });
    });

    LENGTHS.forEach((length) => {
      commands.push({
        label: `Quote length: ${length}`,
        run: () => {
          settings.mode = "quote";
          settings.quoteLength = length;
          saveSettings();
          applySettingsUI();
          resetTest(true);
        },
      });
      commands.push({
        label: `Story length: ${length}`,
        run: () => {
          settings.mode = "story";
          settings.storyLength = length;
          saveSettings();
          applySettingsUI();
          resetTest(true);
        },
      });
    });

    const toggles = [
      ["liveChart", "Live graph"],
      ["sound", "Key sounds"],
      ["stopOnError", "Stop on errors"],
      ["punctuation", "Punctuation"],
      ["capitals", "Capital letters"],
      ["numbers", "Numbers"],
    ];
    toggles.forEach(([key, label]) => {
      commands.push({
        label: `${label}: ${settings[key] ? "on" : "off"}`,
        run: () => toggleSetting(key),
      });
    });

    THEMES.forEach((theme) => {
      commands.push({ label: `Theme: ${theme}`, run: () => setTheme(theme) });
    });

    return commands;
  }

  function renderPalette() {
    const query = paletteInput.value.trim().toLowerCase();
    const all = commandList();
    paletteItems = query
      ? all.filter((command) => command.label.toLowerCase().includes(query))
      : all;
    paletteIndex = 0;
    paletteList.replaceChildren();

    if (!paletteItems.length) {
      const empty = document.createElement("div");
      empty.className = "palette-empty";
      empty.textContent = "No matching commands.";
      paletteList.appendChild(empty);
      paletteInput.setAttribute("aria-activedescendant", "");
      return;
    }

    const fragment = document.createDocumentFragment();
    paletteItems.forEach((command, index) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "palette-item";
      item.id = `palette-item-${index}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(index === paletteIndex));
      item.tabIndex = -1;

      const label = document.createElement("span");
      label.className = "palette-label";
      label.textContent = command.label;
      item.appendChild(label);

      if (command.hint) {
        const hint = document.createElement("span");
        hint.className = "palette-hint";
        hint.textContent = command.hint;
        item.appendChild(hint);
      }

      item.addEventListener("mousemove", () => {
        if (paletteIndex !== index) {
          paletteIndex = index;
          updatePaletteActive();
        }
      });
      item.addEventListener("click", () => runPaletteItem(index));
      fragment.appendChild(item);
    });

    paletteList.appendChild(fragment);
    updatePaletteActive();
  }

  function runPaletteItem(index) {
    const command = paletteItems[index];
    if (!command) return;
    closePalette();
    command.run();
  }

  /* ---------------------------------------------------------
     Copy and share
     --------------------------------------------------------- */

  async function copyResult() {
    const summary = [
      `TypeFlow \u2014 ${resultModeBadge.textContent}`,
      `${finalWpm.textContent} WPM \u00b7 ${finalAccuracy.textContent} accuracy`,
      `${finalRaw.textContent} raw \u00b7 ${finalConsistency.textContent} consistency \u00b7 peak ${finalPeak.textContent}`,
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

  function applyCustomText() {
    const text = normalizeText(customTextInput.value);
    if (!text) {
      showToast("Type or paste some text first.");
      customTextInput.focus({ preventScroll: true });
      return;
    }

    customTextInput.value = text;
    settings.customText = text;
    settings.mode = "custom";
    saveSettings();
    applySettingsUI();
    resetTest(true);
    closeSettings();

    showToast(`Custom text loaded: ${plural(countWords(text), "word")}.`);
  }

  function startPractice() {
    if (!weakList().length) {
      showToast("No missed words yet.");
      return;
    }
    const count = weakList().length;
    settings.mode = "practice";
    saveSettings();
    applySettingsUI();
    resetTest(true);
    showToast(`Practice started: ${plural(count, "missed word")}.`);
  }

  /* ---------------------------------------------------------
     Events
     --------------------------------------------------------- */

  paletteBtn.addEventListener("click", openPalette);
  statsBtn.addEventListener("click", openStats);
  zenBtn.addEventListener("click", () => setZen(!settings.zen));
  zenExitBtn.addEventListener("click", () => setZen(false));

  settingsBtn.addEventListener("click", openSettings);
  closeSettingsBtn.addEventListener("click", closeSettings);
  scrim.addEventListener("click", closeSettings);
  statsCloseBtn.addEventListener("click", closeStats);
  openStatsFromSettings.addEventListener("click", () => {
    closeSettings();
    openStats();
  });

  resultsCloseBtn.addEventListener("click", closeResults);
  resultsOverlay.addEventListener("click", (event) => {
    if (event.target === resultsOverlay) closeResults();
  });
  statsOverlay.addEventListener("click", (event) => {
    if (event.target === statsOverlay) closeStats();
  });
  paletteOverlay.addEventListener("click", (event) => {
    if (event.target === paletteOverlay) closePalette();
  });

  paletteInput.addEventListener("input", renderPalette);
  paletteInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!paletteItems.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      paletteIndex = (paletteIndex + direction + paletteItems.length) % paletteItems.length;
      updatePaletteActive();
    } else if (event.key === "Enter") {
      event.preventDefault();
      runPaletteItem(paletteIndex);
    }
  });

  modeTabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-mode]");
    if (button) setMode(button.dataset.mode);
  });

  timeValues.addEventListener("click", (event) => {
    const button = event.target.closest("[data-time]");
    if (button) setDuration(Number(button.dataset.time));
  });

  wordValues.addEventListener("click", (event) => {
    const button = event.target.closest("[data-count]");
    if (button) setCount(Number(button.dataset.count));
  });

  quoteValues.addEventListener("click", (event) => {
    const button = event.target.closest("[data-length]");
    if (button) setLength("quoteLength", button.dataset.length);
  });

  storyValues.addEventListener("click", (event) => {
    const button = event.target.closest("[data-length]");
    if (button) setLength("storyLength", button.dataset.length);
  });

  difficultySelect.addEventListener("change", () => {
    if (!DIFFICULTIES.includes(difficultySelect.value)) return;
    settings.difficulty = difficultySelect.value;
    saveSettings();
    applySettingsUI();
    if (settings.mode === "time" || settings.mode === "words") resetTest(true);
  });

  customDurationInput.addEventListener("change", applyCustomDuration);
  customDurationInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      applyCustomDuration();
      customDurationInput.blur();
    }
  });

  editCustomBtn.addEventListener("click", () => {
    openSettings();
    window.setTimeout(() => customTextInput.focus({ preventScroll: true }), 260);
  });

  optionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (button.disabled) return;
      toggleSetting(button.dataset.option);
    });
  });

  settingInputs.forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.setting;
      settings[key] = input.checked;
      saveSettings();
      applySettingsUI();

      if (["punctuation", "capitals", "numbers", "stopOnError"].includes(key)) {
        resetTest(true);
      }

      if (key === "liveChart" && settings.liveChart) {
        window.requestAnimationFrame(drawLiveChart);
      }

      if (key === "sound" && settings.sound) playKey("key");
    });
  });

  themeButtons.forEach((button) => {
    button.addEventListener("click", () => setTheme(button.dataset.theme));
  });

  caretButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (!CARETS.includes(button.dataset.caret)) return;
      settings.caret = button.dataset.caret;
      saveSettings();
      applySettingsUI();
    });
  });

  sizeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (!SIZES.includes(button.dataset.size)) return;
      settings.fontSize = button.dataset.size;
      saveSettings();
      applySettingsUI();
      window.requestAnimationFrame(updateScroll);
    });
  });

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
    if (isFinished || isSettingsOpen || isStatsOpen || isPaletteOpen) return;
    focusTypingArea();
  });

  typingWrapper.addEventListener("focus", focusTypingArea);

  restartBtn.addEventListener("click", () => resetTest(false));
  newTextBtn.addEventListener("click", () => resetTest(true));

  resultsRestartBtn.addEventListener("click", () => resetTest(false));
  resultsNewBtn.addEventListener("click", () => resetTest(true));
  resultsCopyBtn.addEventListener("click", copyResult);
  resultsShareBtn.addEventListener("click", saveResultImage);
  resultsPracticeBtn.addEventListener("click", startPractice);

  applyCustomBtn.addEventListener("click", applyCustomText);
  customTextInput.addEventListener("input", updateCustomCount);

  resetSettingsBtn.addEventListener("click", () => {
    settings = { ...DEFAULT_SETTINGS };
    customTextInput.value = "";
    saveSettings();
    applySettingsUI();
    resetTest(true);
    showToast("Settings reset to defaults.");
  });

  statsPracticeBtn.addEventListener("click", () => {
    closeStats();
    startPractice();
  });

  clearHistoryBtn.addEventListener("click", () => {
    if (!clearArmed) {
      clearArmed = true;
      clearHistoryBtn.textContent = "Click again to clear all progress";
      clearHistoryBtn.classList.add("danger");
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(resetClearButton, 4000);
      return;
    }
    resetClearButton();
    clearProgress();
  });

  settingsPanel.addEventListener("keydown", (event) => trapFocus(settingsPanel, event));
  resultsOverlay.addEventListener("keydown", (event) => trapFocus(resultsOverlay, event));
  statsOverlay.addEventListener("keydown", (event) => trapFocus(statsOverlay, event));
  paletteOverlay.addEventListener("keydown", (event) => trapFocus(paletteOverlay, event));

  document.addEventListener("keydown", (event) => {
    if (event.isComposing) return;

    if (event.key === "Escape") {
      event.preventDefault();
      if (isPaletteOpen) closePalette();
      else if (isStatsOpen) closeStats();
      else if (isSettingsOpen) closeSettings();
      else if (!resultsOverlay.classList.contains("hidden")) closeResults();
      else resetTest(false);
      return;
    }

    const targetEl = event.target;
    const editingField =
      targetEl &&
      (targetEl.tagName === "TEXTAREA" ||
        targetEl.isContentEditable ||
        (targetEl.tagName === "INPUT" &&
          targetEl !== hiddenInput &&
          targetEl !== paletteInput));

    if (editingField) return;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (isPaletteOpen) closePalette();
      else openPalette();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === ",") {
      event.preventDefault();
      if (isSettingsOpen) closeSettings();
      else openSettings();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      setZen(!settings.zen);
      return;
    }

    if (event.defaultPrevented) return;
    if (isSettingsOpen || isStatsOpen || isPaletteOpen || isFinished) return;
    if (!resultsOverlay.classList.contains("hidden")) return;
    if (document.activeElement === hiddenInput) return;

    const active = document.activeElement;
    if (active && (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(active.tagName) || active.isContentEditable)) {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;

    focusTypingArea();
    event.preventDefault();
    typeCharacter(event.key);
  });

  document.addEventListener("keydown", (event) => {
    if (!event.getModifierState) return;
    capsPill.hidden = !event.getModifierState("CapsLock");
  });
  document.addEventListener("keyup", (event) => {
    if (!event.getModifierState) return;
    capsPill.hidden = !event.getModifierState("CapsLock");
  });
  window.addEventListener("blur", () => {
    capsPill.hidden = true;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseTimer();
      saveTracking();
    }
  });

  window.addEventListener("pagehide", saveTracking);

  window.addEventListener("resize", () => {
    updateScroll();
    drawLiveChart();
    drawResultsChart();
    drawHistoryChart();
  });

  if ("ResizeObserver" in window) {
    const chartObserver = new ResizeObserver(() => {
      drawLiveChart();
      drawResultsChart();
      drawHistoryChart();
    });
    chartObserver.observe(liveChart);
    chartObserver.observe(resultsChart);
    chartObserver.observe(historyChart);
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */

  migrateBests();
  customTextInput.value = settings.customText;
  customDurationInput.value = String(settings.customDuration);
  applySettingsUI();
  updateCustomCount();
  renderLifetime();
  resetTest(true);
  syncInert();

  window.addEventListener("load", () => {
    updateScroll();
    drawLiveChart();
  });
})();
