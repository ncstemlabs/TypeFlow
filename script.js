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

  const BASE_THEMES = ["midnight", "daylight", "ember", "forest"];
  const THEME_SHOP = {
    ocean: { name: "Ocean", price: 400, note: "deep water blues" },
    sakura: { name: "Sakura", price: 550, note: "ink and blossom" },
    terminal: { name: "Terminal", price: 650, note: "phosphor green" },
    candy: { name: "Candy", price: 800, note: "neon pink and violet" },
  };
  const THEMES = [...BASE_THEMES, ...Object.keys(THEME_SHOP)];
  const SOUND_PACKS = {
    soft: { name: "Soft", note: "a gentle click", price: 0, wave: "sine", key: 620, space: 500, error: 180, peak: 0.022, length: 0.05 },
    mechanical: { name: "Mechanical", note: "crisp key clacks", price: 220, wave: "square", key: 330, space: 290, error: 130, peak: 0.028, length: 0.045 },
    bubble: { name: "Bubble", note: "light rounded pops", price: 340, wave: "sine", key: 900, space: 760, error: 240, peak: 0.026, length: 0.06 },
    retro: { name: "Retro", note: "8-bit blips", price: 480, wave: "triangle", key: 520, space: 430, error: 160, peak: 0.03, length: 0.07 },
  };
  const MODES = ["time", "words", "challenge", "quote", "story", "practice", "custom"];
  const CHALLENGE_SECONDS = 60;
  const CHALLENGE_STEPS = [
    { at: 0, name: "short words" },
    { at: 12, name: "longer words" },
    { at: 26, name: "long words" },
    { at: 44, name: "long + capitals" },
    { at: 64, name: "long + punctuation" },
    { at: 88, name: "everything" },
  ];
  const IDLE_PAUSE_MS = 12000;
  const FREEZE_REFILL_DAYS = 15;
  const MAX_FREEZES = 2;
  const START_COINS = 120;
  const DAY_MS = 86400000;
  const DURATIONS = [15, 30, 60, 120];
  const COUNTS = [10, 25, 50, 100];
  const LENGTHS = ["short", "medium", "long"];
  const DIFFICULTIES = ["easy", "standard", "hard"];
  const CARETS = ["line", "block", "underline"];
  const SIZES = ["s", "m", "l"];
  const AHEAD_LINES = [1, 2, 3];
  const ABOVE_LINES = [0, 1, 2];
  const MAX_CUSTOM_WORDS = 1500;
  const BASE_TITLE = document.title || "TypeFlow";

  const THEME_COLORS = {
    midnight: "#0a0e17",
    daylight: "#f4f7fb",
    ember: "#130b0a",
    forest: "#07110d",
    ocean: "#06131c",
    sakura: "#150b12",
    terminal: "#050a06",
    candy: "#100a1c",
  };

  const STORE_KEYS = {
    settings: "typeflow:settings",
    bests: "typeflow:bests",
    lifetime: "typeflow:lifetime",
    history: "typeflow:history",
    keys: "typeflow:keys",
    weak: "typeflow:weak",
    coins: "typeflow:coins",
    unlocks: "typeflow:unlocks",
    streak: "typeflow:streak",
    daily: "typeflow:daily",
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
    readAhead: 2,
    linesAbove: 1,
    highlightLine: true,
    dimPast: true,
    smoothScroll: true,
    caretBlink: true,
    theme: "midnight",
    lastDarkTheme: "midnight",
    soundPack: "soft",
    autoPause: true,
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
  const toNumberStrict = (value) =>
    typeof value === "number" || (typeof value === "string" && value.trim() !== "")
      ? Number(value)
      : NaN;

  function readNumber(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      const value = Number(JSON.parse(raw));
      return Number.isFinite(value) ? value : fallback;
    } catch {
      return fallback;
    }
  }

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
    const readAhead = toNumberStrict(merged.readAhead);
    merged.readAhead = AHEAD_LINES.includes(readAhead) ? readAhead : DEFAULT_SETTINGS.readAhead;
    const linesAbove = toNumberStrict(merged.linesAbove);
    merged.linesAbove = ABOVE_LINES.includes(linesAbove) ? linesAbove : DEFAULT_SETTINGS.linesAbove;
    if (!THEMES.includes(merged.theme)) merged.theme = DEFAULT_SETTINGS.theme;
    if (!THEMES.includes(merged.lastDarkTheme)) merged.lastDarkTheme = DEFAULT_SETTINGS.lastDarkTheme;
    if (!has(SOUND_PACKS, merged.soundPack)) merged.soundPack = DEFAULT_SETTINGS.soundPack;
    if (typeof merged.customText !== "string") merged.customText = "";

    ["punctuation", "capitals", "numbers", "sound", "liveChart", "stopOnError", "zen", "autoPause", "highlightLine", "dimPast", "smoothScroll", "caretBlink"].forEach((key) => {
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
  const challengeValues = $("#challenge-values");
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
  const aheadButtons = $$("#ahead-group [data-ahead]");
  const aboveButtons = $$("#above-group [data-above]");

  const typingWrapper = $("#typing-wrapper");
  const hiddenInput = $("#hidden-input");
  const wordsViewport = $("#words-viewport");
  const activeLineBand = $("#active-line-band");
  const wordsTrack = $("#words-track");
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
  const pauseBtn = $("#pause-btn");
  const pauseLabel = $("#pause-label");
  const pauseIconPath = $("#pause-icon-path");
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

  const themeToggleBtn = $("#theme-toggle");
  const themeIconPath = $("#theme-icon-path");
  const shopBtn = $("#shop-btn");
  const coinCountEls = $$("[data-coin-count]");
  const shopOverlay = $("#shop-overlay");
  const shopCloseBtn = $("#shop-close");
  const shopGrid = $("#shop-grid");
  const shopBalance = $("#shop-balance");
  const settingsCoins = $("#settings-coins");
  const openShopFromSettings = $("#open-shop-from-settings");
  const statsShopBtn = $("#stats-shop");

  const dailyGoalEl = $("#daily-goal");
  const dailyProgressEl = $("#daily-progress");
  const dailyFillEl = $("#daily-fill");
  const dailyRewardEl = $("#daily-reward");
  const streakLineEl = $("#streak-line");
  const freezeLineEl = $("#freeze-line");
  const dailyOpenBtn = $("#daily-open");
  const statsDailyGoal = $("#stats-daily-goal");
  const statsDailyProgress = $("#stats-daily-progress");
  const statsDailyFill = $("#stats-daily-fill");
  const statsDailyReward = $("#stats-daily-reward");
  const statsDailyStatus = $("#stats-daily-status");

  const comboDisplay = $("#combo-display");
  const challengePill = $("#challenge-pill");
  const pauseNote = $("#pause-note");
  const resultCoins = $("#result-coins");
  const resultWord = $("#result-word");
  const resultCompare = $("#result-compare");
  const statWordWpm = $("#stat-word-wpm");
  const statWordName = $("#stat-word-name");
  const statAccuracy = $("#stat-accuracy");
  const statBestAccuracy = $("#stat-best-accuracy");
  const statPerfect = $("#stat-perfect");
  const statCombo = $("#stat-combo");
  const statKeys = $("#stat-keys");
  const statTime = $("#stat-time");
  const statCoins = $("#stat-coins");
  const fastestWordsEl = $("#fastest-words");
  const streakNote = $("#streak-note");
  const recentRunsEl = $("#recent-runs");

  /* ---------------------------------------------------------
     State
     --------------------------------------------------------- */

  let settings = loadSettings();

  let unlocks = readStore(STORE_KEYS.unlocks, []);
  if (!Array.isArray(unlocks)) unlocks = [];
  unlocks = unlocks.filter((id) => typeof id === "string");

  let coinBalance = Math.max(0, Math.round(readNumber(STORE_KEYS.coins, START_COINS)));

  let streakState = readStore(STORE_KEYS.streak, null);
  if (!streakState || typeof streakState !== "object" || Array.isArray(streakState)) {
    streakState = { count: 0, lastDay: null, freezes: MAX_FREEZES, lastFreezeAt: Date.now() };
  }

  let dailyState = readStore(STORE_KEYS.daily, null);

  if (!isThemeUnlocked(settings.theme)) settings.theme = "midnight";

  let isShopOpen = false;
  let runCoins = 0;
  let combo = 0;
  let bestComboRun = 0;
  let comboMilestones = new Set();
  let wordStartedAt = 0;
  let runBestWordWpm = 0;
  let runBestWord = "";
  let runWordSpeeds = [];
  let lastActivityAt = 0;
  let pauseReason = "";
  let coinBumpTimer = null;
  let coinsDirty = false;
  let keyPulseTimer = null;
  let lastChallengeLevel = 0;
  let runBestTarget = 0;
  let runStartAchievements = null;
  let lastSeenDay = 0;
  let pauseClickRunning = false;
  let inputComposing = false;
  let lastTitle = "";

  let words = [];
  let currentWordIndex = 0;
  let pastLineEnd = 0;
  let currentTyped = "";
  let wordsCompleted = 0;
  let totalKeystrokes = 0;
  let correctKeystrokes = 0;
  let samples = [];
  let started = false;
  let isRunning = false;
  let isFinished = false;
  let isTimed = settings.mode === "time" || settings.mode === "challenge";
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
    return text ? text.split(" ").slice(0, MAX_CUSTOM_WORDS) : [];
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

  const CHALLENGE_POOLS = {};

  function challengePools() {
    if (CHALLENGE_POOLS.short) return CHALLENGE_POOLS;
    const bank = typeof WORD_BANK !== "undefined" && Array.isArray(WORD_BANK) ? WORD_BANK : ["the"];
    CHALLENGE_POOLS.short = bank.filter((word) => word.length <= 4);
    CHALLENGE_POOLS.mid = bank.filter((word) => word.length === 5 || word.length === 6);
    CHALLENGE_POOLS.long = bank.filter((word) => word.length >= 7);
    if (!CHALLENGE_POOLS.short.length) CHALLENGE_POOLS.short = bank.slice();
    if (!CHALLENGE_POOLS.mid.length) CHALLENGE_POOLS.mid = bank.slice();
    if (!CHALLENGE_POOLS.long.length) CHALLENGE_POOLS.long = bank.slice();
    return CHALLENGE_POOLS;
  }

  function challengeLevelIndex(wordsDone) {
    let level = 0;
    CHALLENGE_STEPS.forEach((step, index) => {
      if (wordsDone >= step.at) level = index;
    });
    return level;
  }

  function challengeInfo(wordsDone) {
    const level = challengeLevelIndex(wordsDone);
    return { level: level + 1, name: CHALLENGE_STEPS[level].name, index: level };
  }

  function challengeTokens(count, start = 0) {
    const pools = challengePools();
    const bank = typeof WORD_BANK !== "undefined" && Array.isArray(WORD_BANK) ? WORD_BANK : ["the"];
    const tokens = [];
    const punctuation = ["!", "?", ",", "."];

    for (let index = 0; index < count; index += 1) {
      const level = challengeLevelIndex(start + index);
      const pool = level === 0 ? pools.short : level === 1 ? pools.mid : pools.long;
      let word = pick(pool.length ? pool : bank);

      if (level >= 3 && Math.random() < 0.6) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      if (level >= 4 && Math.random() < 0.2) {
        word += pick(punctuation);
      }
      if (level >= 5 && Math.random() < 0.07) {
        word = String(10 + randInt(990));
      }

      tokens.push(word);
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
      if (tokens[tokens.length - 1] !== word || fallbackFiller.length === 1) tokens.push(word);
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
      case "challenge":
        return challengeTokens(320, 0);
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

  function appendWords(extra) {
    if (!extra.length || words.length > 10000) return;
    const startIndex = words.length;
    words.push(...extra);
    const fragment = document.createDocumentFragment();
    extra.forEach((word, offset) => {
      fragment.appendChild(createWordElement(word, startIndex + offset));
    });
    wordsTrack.appendChild(fragment);
  }

  function appendMoreContent() {
    if (!isTimed) return;
    const extra =
      settings.mode === "challenge"
        ? challengeTokens(140, words.length)
        : generateRandomWords(140);
    appendWords(extra);
    window.requestAnimationFrame(updateScroll);
  }

  // Keep several lines of words ready, so the text never runs out mid-run.
  function ensureContentBuffer() {
    if (!isTimed || isFinished) return;
    if (words.length - currentWordIndex >= 80) return;
    appendMoreContent();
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
    pastLineEnd = 0;
    wordsViewport.classList.add("no-anim");
    wordsTrack.replaceChildren(fragment);
    wordsTrack.style.transform = "translateY(0px)";
    renderActiveWord();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => wordsViewport.classList.remove("no-anim"));
    });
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

  function hideLineBand() {
    activeLineBand.classList.remove("is-visible");
  }

  function placeLineBand(top, height) {
    activeLineBand.style.transform = `translateY(${top.toFixed(2)}px)`;
    activeLineBand.style.height = `${Math.max(0, height).toFixed(2)}px`;
    activeLineBand.classList.add("is-visible");
  }

  // Fade lines that are already fully typed. Words before the active line start
  // are on past lines. Resizing can move words between lines, so both directions
  // are handled. The ahead lines stay at full brightness for easy reading.
  function markPastLines(items, activeStart) {
    const target = Math.max(0, activeStart);
    if (pastLineEnd > target) {
      for (let i = target; i < pastLineEnd; i += 1) {
        if (items[i]) items[i].classList.remove("line-past");
      }
    } else {
      for (let i = pastLineEnd; i < target; i += 1) {
        if (items[i]) items[i].classList.add("line-past");
      }
    }
    pastLineEnd = target;
  }

  function lineBounds(items, index) {
    const top = items[index].offsetTop;
    let start = index;
    while (start > 0 && items[start - 1].offsetTop === top) start -= 1;
    let end = index;
    const count = items.length;
    while (end < count - 1 && items[end + 1].offsetTop === top) end += 1;
    return { start, end };
  }

  function updateScroll() {
    const items = wordsTrack.children;
    const count = items.length;
    const activeIndex = clamp(currentWordIndex, 0, count - 1);
    const activeWord = items[activeIndex];

    // Fixed tests show the full text. No clipping, no scroll.
    if (!isTimed) {
      wordsViewport.style.height = "";
      wordsTrack.style.transform = "translateY(0px)";
      if (activeWord) {
        const bounds = lineBounds(items, activeIndex);
        markPastLines(items, bounds.start);
        const top =
          activeWord.getBoundingClientRect().top -
          wordsViewport.getBoundingClientRect().top;
        placeLineBand(top, activeWord.offsetHeight);
      } else {
        markPastLines(items, 0);
        hideLineBand();
      }
      return;
    }

    if (!activeWord || count === 0) {
      markPastLines(items, 0);
      hideLineBand();
      return;
    }

    // Measurements are relative to the first word, so the track shift cancels out.
    // Only the active line and the visible lines around it are scanned, not every word.
    const baseTop = items[0].getBoundingClientRect().top;
    const topOf = (el) => el.getBoundingClientRect().top - baseTop;
    const bottomOf = (el) => el.getBoundingClientRect().bottom - baseTop;
    const rowGap = parseFloat(getComputedStyle(wordsTrack).rowGap) || 0;

    // Find the full visual line that holds the active word.
    const bounds = lineBounds(items, activeIndex);
    const activeStart = bounds.start;
    const activeEnd = bounds.end;
    markPastLines(items, activeStart);

    // Walk back over the requested number of full context lines above the active line.
    const linesAbove = ABOVE_LINES.includes(settings.linesAbove) ? settings.linesAbove : 1;
    let contextStart = activeStart;
    let shownAbove = 0;
    let cursorBack = activeStart;
    while (shownAbove < linesAbove && cursorBack > 0) {
      const prevTop = items[cursorBack - 1].offsetTop;
      let start = cursorBack - 1;
      while (start > 0 && items[start - 1].offsetTop === prevTop) start -= 1;
      contextStart = start;
      cursorBack = start;
      shownAbove += 1;
    }

    // The top visible line sits on row 1. The active line is right below the context lines.
    const shift = topOf(items[contextStart]);
    const activeLineTop = topOf(items[activeStart]);

    // Measure the active line with the next line's top when it exists, so a long
    // word that wraps inside its own line is covered in full.
    const hasNextLine = activeEnd < count - 1;
    const activeLineBottom = hasNextLine
      ? topOf(items[activeEnd + 1]) - rowGap
      : bottomOf(items[count - 1]);

    // Fit whole lines from the top context line through the read-ahead lines.
    // Missing context lines near the start become extra lines ahead, so the
    // window keeps the same height. Zen mode gets one extra line.
    const aheadLines =
      settings.readAhead + (linesAbove - shownAbove) + (settings.zen ? 1 : 0);
    let bottomEdge = activeLineBottom;
    let cursor = activeEnd + 1;
    let remaining = aheadLines;
    while (cursor < count && remaining > 0) {
      const lineTop = items[cursor].offsetTop;
      let next = cursor + 1;
      while (next < count && items[next].offsetTop === lineTop) next += 1;
      remaining -= 1;
      if (remaining === 0) {
        bottomEdge = next < count ? topOf(items[next]) - rowGap : bottomOf(items[next - 1]);
        break;
      }
      cursor = next;
    }
    if (cursor >= count && remaining > 0) {
      bottomEdge = bottomOf(items[count - 1]);
    }

    wordsViewport.style.height = `${Math.max(0, bottomEdge - shift).toFixed(2)}px`;
    wordsTrack.style.transform = `translateY(-${shift.toFixed(2)}px)`;
    placeLineBand(activeLineTop - shift, activeLineBottom - activeLineTop);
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
    const beatingBest = started && !isFinished && runBestTarget > 0 && stats.wpm > runBestTarget;
    wpmDisplay.classList.toggle("live-pb", beatingBest);
    hudBest.classList.toggle("beating", beatingBest);
  }

  function updateTitle(elapsed = elapsedNow()) {
    let title = BASE_TITLE;
    if (started && !isFinished && resultsOverlay.classList.contains("hidden")) {
      const wpm = computeStats(elapsed).wpm;
      const timeText = isTextMode
        ? `${Math.floor(elapsed)}s`
        : `${Math.max(0, Math.ceil(activeDuration() - elapsed))}s left`;
      title = `${isRunning ? "" : "Paused \u00b7 "}${wpm} wpm \u00b7 ${timeText} \u2014 TypeFlow`;
    }
    if (title !== lastTitle) {
      document.title = title;
      lastTitle = title;
    }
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
      case "challenge":
        return `challenge:${CHALLENGE_SECONDS}`;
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
    const count = Math.max(0, Math.floor(Number(streakState.count) || 0));
    if (!count) return 0;
    const rawLast = streakState.lastDay;
    const last = rawLast === null || rawLast === undefined || rawLast === "" ? NaN : Number(rawLast);
    if (!Number.isFinite(last) || last <= 0) return 0;
    const today = dayIndex(Date.now());
    if (last >= today || today - last === 1) return count;
    const missed = today - last - 1;
    const freezes = clamp(Math.floor(Number(streakState.freezes) || 0), 0, MAX_FREEZES);
    return missed <= freezes ? count : 0;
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
      keys: Number(life.keys) || 0,
      bestWordWpm: Number(life.bestWordWpm) || 0,
      bestWord: typeof life.bestWord === "string" ? life.bestWord : "",
      topWords: Array.isArray(life.topWords) ? life.topWords : [],
      perfectRuns: Number(life.perfectRuns) || 0,
      bestAccuracy: Number(life.bestAccuracy) || 0,
      bestCombo: Number(life.bestCombo) || 0,
      dailies: Number(life.dailies) || 0,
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

  function recordLifetime(stats, elapsed, accuracy) {
    if (stats.wpm <= 0) return;
    const life = lifetimeData();
    life.tests += 1;
    life.best = Math.max(life.best, stats.wpm);
    life.chars += correctKeystrokes;
    life.keys += totalKeystrokes;
    life.words += wordsCompleted;
    life.ms += Math.round(elapsed * 1000);
    life.bestCombo = Math.max(life.bestCombo, bestComboRun);
    if (wordsCompleted >= 10) life.bestAccuracy = Math.max(life.bestAccuracy, accuracy);
    if (accuracy === 100 && wordsCompleted >= 10) life.perfectRuns += 1;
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

  function updatePracticeNote() {
    if (!practiceNote) return;
    const missed = weakList().length;
    practiceNote.textContent = missed
      ? `${plural(missed, "missed word")} ready to drill`
      : "no misses yet \u2014 long words instead";
  }

  function weanWeakWord(word) {
    const clean = cleanWord(word);
    if (!clean || !has(weakWords, clean)) return;
    const left = Math.max(0, Math.floor(Number(weakWords[clean]) || 0) - 1);
    if (left > 0) weakWords[clean] = left;
    else delete weakWords[clean];
    writeStore(STORE_KEYS.weak, weakWords);
    updatePracticeNote();
    if (!weakList().length) showToast("All missed words cleared.");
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
     Coins and unlocks
     --------------------------------------------------------- */

  function isThemeUnlocked(theme) {
    return BASE_THEMES.includes(theme) || unlocks.includes(`theme:${theme}`);
  }

  function isSoundUnlocked(pack) {
    return !SOUND_PACKS[pack] || SOUND_PACKS[pack].price === 0 || unlocks.includes(`sound:${pack}`);
  }

  function updateCoinUI(bump = false) {
    const text = String(Math.max(0, Math.round(coinBalance)));
    coinCountEls.forEach((element) => {
      element.textContent = text;
    });
    if (shopBalance) shopBalance.textContent = `${text} coins`;
    if (settingsCoins) settingsCoins.textContent = text;
    if (statCoins) statCoins.textContent = text;
    if (shopBtn) {
      shopBtn.setAttribute("aria-label", `Open rewards. You have ${text} coins.`);
      if (bump) {
        shopBtn.classList.remove("bump");
        void shopBtn.offsetWidth;
        shopBtn.classList.add("bump");
        window.clearTimeout(coinBumpTimer);
        coinBumpTimer = window.setTimeout(() => shopBtn.classList.remove("bump"), 420);
      }
    }
  }

  function flushCoins() {
    if (!coinsDirty) return;
    writeStore(STORE_KEYS.coins, Math.max(0, Math.round(coinBalance)));
    coinsDirty = false;
  }

  function addCoins(amount, options = {}) {
    const value = Math.max(0, Math.round(Number(amount) || 0));
    if (!value) return;
    coinBalance += value;
    coinsDirty = true;
    updateCoinUI(options.bump !== false);
    if (options.save) flushCoins();
  }

  function spendCoins(amount) {
    const price = Math.max(0, Math.round(Number(amount) || 0));
    if (coinBalance < price) return false;
    coinBalance -= price;
    coinsDirty = true;
    flushCoins();
    updateCoinUI(false);
    return true;
  }

  function updateThemeToggle() {
    if (!themeToggleBtn) return;
    const light = settings.theme === "daylight";
    themeToggleBtn.setAttribute("aria-pressed", String(light));
    themeToggleBtn.title = light ? "Switch to dark theme (Alt + D)" : "Switch to light theme (Alt + D)";
    themeToggleBtn.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
    if (themeIconPath) {
      themeIconPath.setAttribute(
        "d",
        light
          ? "M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z"
          : "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
      );
    }
  }

  function toggleDayNight() {
    if (settings.theme === "daylight") {
      const dark = isThemeUnlocked(settings.lastDarkTheme) ? settings.lastDarkTheme : "midnight";
      setTheme(dark);
      showToast(`${dark.charAt(0).toUpperCase() + dark.slice(1)} theme on.`);
      return;
    }
    settings.lastDarkTheme = settings.theme;
    setTheme("daylight");
    showToast("Light theme on.");
  }

  function recordWordSpeed(word, wpm) {
    const speed = Math.max(0, Math.round(Number(wpm) || 0));
    if (speed <= 0) return;
    const clean = cleanWord(word) || word;
    if (!clean) return;

    const life = lifetimeData();
    let changed = false;
    if (speed > life.bestWordWpm) {
      life.bestWordWpm = speed;
      life.bestWord = clean;
      changed = true;
    }

    const top = Array.isArray(life.topWords) ? life.topWords.filter((entry) => entry && entry.w) : [];
    const existing = top.find((entry) => entry.w === clean);
    if (!existing || speed > (Number(existing.v) || 0)) {
      const filtered = top.filter((entry) => entry.w !== clean);
      filtered.push({ w: clean, v: speed });
      filtered.sort((a, b) => b.v - a.v);
      life.topWords = filtered.slice(0, 6);
      changed = true;
    }

    if (changed) writeStore(STORE_KEYS.lifetime, life);
  }

  function showFastWord(index, wpm) {
    const wordEl = wordsTrack.children[index];
    if (!wordEl || wpm <= 125) return;
    const label = document.createElement("span");
    label.className = "word-speed";
    label.textContent = `${Math.round(wpm)}!`;
    label.setAttribute("aria-hidden", "true");
    wordEl.appendChild(label);
    wordEl.classList.add("has-speed");
    window.setTimeout(() => {
      label.remove();
      wordEl.classList.remove("has-speed");
    }, 2600);
  }

  /* ---------------------------------------------------------
     Streak and freezes
     --------------------------------------------------------- */

  function saveStreak() {
    writeStore(STORE_KEYS.streak, streakState);
  }

  function refillFreezes(now = Date.now()) {
    streakState.count = Math.max(0, Math.floor(Number(streakState.count) || 0));
    streakState.freezes = clamp(Math.floor(Number(streakState.freezes) || 0), 0, MAX_FREEZES);
    const rawLastDay = streakState.lastDay;
    const lastDay = rawLastDay === null || rawLastDay === undefined || rawLastDay === "" ? NaN : Number(rawLastDay);
    streakState.lastDay = Number.isFinite(lastDay) && lastDay > 0 ? lastDay : null;
    let lastFreeze = Number(streakState.lastFreezeAt);
    if (!Number.isFinite(lastFreeze)) lastFreeze = now;

    if (streakState.freezes >= MAX_FREEZES) {
      // A full tank has nothing to refill. Start the timer when one is used.
      streakState.lastFreezeAt = now;
      return false;
    }

    let changed = false;
    while (streakState.freezes < MAX_FREEZES && now - lastFreeze >= FREEZE_REFILL_DAYS * DAY_MS) {
      streakState.freezes += 1;
      lastFreeze += FREEZE_REFILL_DAYS * DAY_MS;
      changed = true;
    }
    streakState.lastFreezeAt = lastFreeze;
    return changed;
  }

  function freezeDaysLeft() {
    if (streakState.freezes >= MAX_FREEZES) return 0;
    const lastFreeze = Number(streakState.lastFreezeAt) || Date.now();
    const left = lastFreeze + FREEZE_REFILL_DAYS * DAY_MS - Date.now();
    return Math.max(1, Math.ceil(left / DAY_MS));
  }

  function streakFreezeText() {
    const freezes = streakState.freezes;
    if (freezes >= MAX_FREEZES) return `${MAX_FREEZES} freezes ready`;
    const days = freezeDaysLeft();
    return `${plural(freezes, "freeze")} \u00b7 next in ${plural(days, "day")}`;
  }

  function renderStreakUI() {
    const count = computeStreak();
    if (streakLineEl) {
      streakLineEl.textContent = count ? `${count}-day streak` : "No streak yet";
      streakLineEl.classList.toggle("hot", count >= 3);
    }
    if (freezeLineEl) freezeLineEl.textContent = streakFreezeText();
    if (statStreak) statStreak.textContent = String(count);
    if (streakNote) {
      streakNote.textContent =
        `${streakFreezeText()}. A freeze saves a missed day. You get one refill every ${FREEZE_REFILL_DAYS} days.`;
    }
  }

  function registerStreakDay() {
    refillFreezes();
    const today = dayIndex(Date.now());
    const previous = streakState.lastDay === null ? null : Number(streakState.lastDay);

    if (previous === today) {
      renderStreakUI();
      return { already: true, count: streakState.count, used: 0, bonus: 0 };
    }

    let used = 0;
    if (previous === null || !Number.isFinite(previous) || previous <= 0) {
      streakState.count = 1;
    } else {
      const gap = today - previous;
      if (gap <= 0) {
        streakState.count = Math.max(1, streakState.count);
      } else if (gap === 1) {
        streakState.count += 1;
      } else {
        const missed = gap - 1;
        used = Math.min(missed, streakState.freezes);
        streakState.freezes -= used;
        streakState.count = used === missed ? streakState.count + 1 : 1;
      }
    }

    streakState.lastDay = today;
    if (used > 0) streakState.lastFreezeAt = Date.now();
    saveStreak();
    renderStreakUI();

    const bonus = 10 + Math.min(streakState.count, 8) * 2;
    addCoins(bonus, { save: true, bump: true });

    return { already: false, count: streakState.count, used, bonus };
  }

  function bootstrapStreakFromHistory() {
    if (streakState.count > 0 || !history.length) return;
    const days = new Set(history.map((run) => dayIndex(run.t)));
    const today = dayIndex(Date.now());
    let cursor = days.has(today) ? today : days.has(today - 1) ? today - 1 : null;
    if (cursor === null) return;

    let count = 0;
    while (days.has(cursor)) {
      count += 1;
      cursor -= 1;
    }
    if (!count) return;

    const sorted = Array.from(days).sort((a, b) => b - a);
    streakState.count = count;
    streakState.lastDay = sorted[0];
    streakState.freezes = MAX_FREEZES;
    streakState.lastFreezeAt = Date.now();
    saveStreak();
  }

  /* ---------------------------------------------------------
     Daily challenge
     --------------------------------------------------------- */

  const DAILY_TEMPLATES = [
    { kind: "chars", targets: [300, 500, 800], unit: "chars", reward: 50, goal: (n) => `Type ${n} characters today` },
    { kind: "words", targets: [80, 120, 180], unit: "words", reward: 55, goal: (n) => `Type ${n} words today` },
    { kind: "tests", targets: [2, 3, 4], unit: "tests", reward: 60, goal: (n) => `Finish ${n} tests today` },
    { kind: "wpm", targets: [40, 60, 80], unit: "wpm", reward: 70, goal: (n) => `Hit ${n} WPM in one test` },
    { kind: "accuracy", targets: [95, 97], unit: "%", reward: 75, goal: (n) => `Finish a 20+ word test at ${n}% accuracy` },
    { kind: "quote", targets: [1], unit: "quote", reward: 60, goal: () => "Finish a quote today" },
    { kind: "perfect", targets: [1], unit: "run", reward: 80, goal: () => "Finish a 10+ word test at 100% accuracy" },
  ];

  function todayStamp() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function seedFrom(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function makeDaily(dateStamp) {
    const seed = seedFrom(dateStamp);
    const template = DAILY_TEMPLATES[seed % DAILY_TEMPLATES.length];
    const target = template.targets[(seed >>> 8) % template.targets.length];
    const reward = template.reward + (seed % 3) * 10;
    return {
      date: dateStamp,
      kind: template.kind,
      target,
      reward,
      unit: template.unit,
      goal: template.goal(target),
      progress: 0,
      done: false,
    };
  }

  function ensureDaily() {
    const date = todayStamp();
    if (
      dailyState &&
      dailyState.date === date &&
      typeof dailyState.kind === "string" &&
      typeof dailyState.goal === "string" &&
      Number(dailyState.target) > 0 &&
      typeof dailyState.unit === "string"
    ) {
      return false;
    }
    dailyState = makeDaily(date);
    writeStore(STORE_KEYS.daily, dailyState);
    return true;
  }

  function dailyProgressLabel() {
    if (!dailyState) return "0";
    if (dailyState.done) return "done";
    const progress = Math.max(0, Number(dailyState.progress) || 0);
    if (dailyState.unit === "%") return `${progress} / ${dailyState.target}%`;
    if (dailyState.unit === "quote" || dailyState.unit === "run") return `${progress} / ${dailyState.target}`;
    return `${progress} / ${dailyState.target} ${dailyState.unit}`;
  }

  function renderDaily() {
    if (!dailyState) return;
    const progress = Math.max(0, Math.min(Number(dailyState.target) || 0, Number(dailyState.progress) || 0));
    const percent = dailyState.target ? (dailyState.done ? 100 : (progress / dailyState.target) * 100) : 0;

    if (dailyGoalEl) dailyGoalEl.textContent = dailyState.goal;
    if (dailyProgressEl) dailyProgressEl.textContent = dailyProgressLabel();
    if (dailyFillEl) dailyFillEl.style.width = `${clamp(percent, 0, 100).toFixed(1)}%`;
    if (dailyRewardEl) dailyRewardEl.textContent = dailyState.done ? `+${dailyState.reward} claimed` : `+${dailyState.reward} coins`;
    if (dailyGoalEl) dailyGoalEl.classList.toggle("done", Boolean(dailyState.done));

    if (statsDailyGoal) statsDailyGoal.textContent = dailyState.goal;
    if (statsDailyProgress) statsDailyProgress.textContent = dailyProgressLabel();
    if (statsDailyFill) statsDailyFill.style.width = `${clamp(percent, 0, 100).toFixed(1)}%`;
    if (statsDailyReward) {
      statsDailyReward.textContent = dailyState.done ? `+${dailyState.reward} claimed` : `+${dailyState.reward} coins`;
    }
    if (statsDailyStatus) {
      statsDailyStatus.textContent = dailyState.done ? "Complete \u00b7 coins claimed" : "Not finished yet";
      statsDailyStatus.classList.toggle("done", Boolean(dailyState.done));
    }
  }

  const REWARD_MIN_WORDS = 5;
  const REWARD_MIN_KEYS = 15;

  function isRewardRun(run) {
    return (
      Boolean(run) &&
      (Number(run.words) || 0) >= REWARD_MIN_WORDS &&
      (Number(run.correct) || 0) >= REWARD_MIN_KEYS
    );
  }

  function isDailyTestRun(run) {
    return (
      Boolean(run) &&
      (Number(run.words) || 0) >= 10 &&
      (Number(run.correct) || 0) >= 20
    );
  }

  function updateDailyForRun(run) {
    ensureDaily();
    if (!dailyState || dailyState.done) {
      return { done: true, completed: false, reward: Number(dailyState?.reward) || 0 };
    }

    let completedNow = false;
    let progress = Number(dailyState.progress) || 0;
    switch (dailyState.kind) {
      case "chars":
        progress += Number(run.correct) || 0;
        break;
      case "words":
        progress += Number(run.words) || 0;
        break;
      case "tests":
        if (isDailyTestRun(run)) progress += 1;
        break;
      case "wpm":
        if ((Number(run.words) || 0) >= 10) progress = Math.max(progress, Number(run.wpm) || 0);
        break;
      case "accuracy":
        if ((Number(run.words) || 0) >= 20) progress = Math.max(progress, Number(run.accuracy) || 0);
        break;
      case "quote":
        if (run.mode === "quote") progress = 1;
        break;
      case "perfect":
        if ((Number(run.words) || 0) >= 10 && (Number(run.accuracy) || 0) === 100) progress = 1;
        break;
      default:
        break;
    }

    if (dailyState.target && progress >= dailyState.target) {
      dailyState.progress = dailyState.target;
      dailyState.done = true;
      completedNow = true;
      addCoins(dailyState.reward, { save: true, bump: true });
      const life = lifetimeData();
      life.dailies += 1;
      writeStore(STORE_KEYS.lifetime, life);
    } else {
      dailyState.progress = progress;
    }

    writeStore(STORE_KEYS.daily, dailyState);
    renderDaily();
    return { done: Boolean(dailyState.done), completed: completedNow, reward: Number(dailyState.reward) || 0 };
  }

  /* ---------------------------------------------------------
     Rewards shop
     --------------------------------------------------------- */

  function shopSection(title) {
    const section = document.createElement("section");
    section.className = "shop-section";
    const heading = document.createElement("h3");
    heading.textContent = title;
    section.appendChild(heading);
    return section;
  }

  function shopItem(config) {
    const row = document.createElement("div");
    row.className = "shop-item";
    const owned = config.owned;
    const active = config.active;
    row.classList.toggle("owned", owned);
    row.classList.toggle("active", active);

    if (config.swatch) {
      const swatch = document.createElement("span");
      swatch.className = `shop-swatch swatch-${config.key}`;
      swatch.setAttribute("aria-hidden", "true");
      row.appendChild(swatch);
    } else {
      const icon = document.createElement("span");
      icon.className = "shop-sound-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "\u266a";
      row.appendChild(icon);
    }

    const copy = document.createElement("div");
    copy.className = "shop-copy";
    const name = document.createElement("span");
    name.className = "shop-name";
    name.textContent = config.name;
    const note = document.createElement("span");
    note.className = "shop-note";
    note.textContent = owned ? config.note : `${config.note} \u00b7 ${config.price} coins`;
    copy.append(name, note);
    row.appendChild(copy);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "small-btn shop-buy";
    button.dataset.shopId = config.id;
    button.textContent = active ? "Equipped" : owned ? "Use" : `Unlock ${config.price}`;
    if (active) button.disabled = true;
    row.appendChild(button);

    return row;
  }

  function renderShop() {
    if (!shopGrid) return;
    updateCoinUI(false);
    shopGrid.replaceChildren();

    const themesSection = shopSection("Color themes");
    Object.entries(THEME_SHOP).forEach(([key, meta]) => {
      const id = `theme:${key}`;
      themesSection.appendChild(
        shopItem({
          id,
          key,
          swatch: true,
          name: meta.name,
          note: meta.note,
          price: meta.price,
          owned: isThemeUnlocked(key),
          active: settings.theme === key,
        }),
      );
    });

    const soundsSection = shopSection("Typing sounds");
    Object.entries(SOUND_PACKS).forEach(([key, meta]) => {
      const id = `sound:${key}`;
      soundsSection.appendChild(
        shopItem({
          id,
          key,
          swatch: false,
          name: meta.name,
          note: meta.note,
          price: meta.price,
          owned: isSoundUnlocked(key),
          active: settings.sound && settings.soundPack === key,
        }),
      );
    });

    shopGrid.append(themesSection, soundsSection);
  }

  function buyShopItem(id) {
    const [kind, key] = String(id).split(":");
    if (kind === "theme" && THEME_SHOP[key]) {
      const meta = THEME_SHOP[key];
      if (!isThemeUnlocked(key)) {
        if (!spendCoins(meta.price)) {
          showToast(`Need ${meta.price - coinBalance} more coins.`);
          return;
        }
        unlocks.push(id);
        writeStore(STORE_KEYS.unlocks, unlocks);
        showToast(`Unlocked ${meta.name}.`);
      }
      setTheme(key);
      renderShop();
      return;
    }

    if (kind === "sound" && SOUND_PACKS[key]) {
      const meta = SOUND_PACKS[key];
      if (!isSoundUnlocked(key)) {
        if (!spendCoins(meta.price)) {
          showToast(`Need ${meta.price - coinBalance} more coins.`);
          return;
        }
        unlocks.push(id);
        writeStore(STORE_KEYS.unlocks, unlocks);
        showToast(`Unlocked ${meta.name} sounds.`);
      }
      settings.soundPack = key;
      settings.sound = true;
      saveSettings();
      applySettingsUI();
      playKey("key");
      renderShop();
      return;
    }
  }

  function openShop() {
    if (isShopOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) {
      showToast("Close your results first.");
      return;
    }
    if (isSettingsOpen) closeSettings();
    if (isStatsOpen) closeStats();
    if (isPaletteOpen) closePalette();

    isShopOpen = true;
    shopOverlay.classList.remove("hidden");
    syncInert();
    pauseTimer("modal");
    hiddenInput.blur();
    renderShop();
    window.requestAnimationFrame(() => shopCloseBtn.focus({ preventScroll: true }));
  }

  function closeShop() {
    if (!isShopOpen) return;
    isShopOpen = false;
    shopOverlay.classList.add("hidden");
    syncInert();
    syncPauseUI();
    focusAfterModal();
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
    const xMax = isTextMode ? Math.max(10, Math.ceil(elapsedNow())) : activeDuration();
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

      const pack = isSoundUnlocked(settings.soundPack) ? SOUND_PACKS[settings.soundPack] : SOUND_PACKS.soft;
      const now = audioContext.currentTime;
      const isError = kind === "error";
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = isError ? "square" : pack.wave;
      const frequency = isError ? pack.error : kind === "space" ? pack.space : pack.key;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (!isError && pack.wave !== "square") {
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.06, now + pack.length);
      }

      const peak = isError ? pack.peak * 1.7 : pack.peak;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (isError ? 0.09 : pack.length));

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.12);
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

  function activeDuration() {
    return settings.mode === "challenge" ? CHALLENGE_SECONDS : settings.duration;
  }

  function syncPauseButton() {
    if (!pauseBtn) return;
    const paused = started && !isFinished && !isRunning;
    if (pauseLabel) pauseLabel.textContent = paused ? "Resume" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
    pauseBtn.title = paused ? "Resume test (Ctrl + Space)" : "Pause test (Ctrl + Space)";
    pauseBtn.setAttribute("aria-label", paused ? "Resume test" : "Pause test");
    pauseBtn.disabled = isFinished;
    if (pauseIconPath) {
      pauseIconPath.setAttribute("d", paused ? "M8 5l11 7-11 7z" : "M9 5v14M15 5v14");
    }
  }

  function modalOpen() {
    return isSettingsOpen || isStatsOpen || isPaletteOpen || isShopOpen;
  }

  function overlayOpen() {
    return modalOpen() || !resultsOverlay.classList.contains("hidden");
  }

  function syncPauseUI() {
    const paused = started && !isRunning && !isFinished && !overlayOpen();
    typingWrapper.classList.toggle("paused", paused);
    if (pauseNote) {
      pauseNote.hidden = !paused;
      if (paused) {
        pauseNote.textContent =
          pauseReason === "idle" ? "paused \u00b7 keep typing to resume" : "paused \u00b7 keep typing or click to resume";
      }
    }
    syncPauseButton();
    updateTitle();
  }

  function resumeTimer() {
    if (!started || isFinished || isRunning) return;
    segmentStart = performance.now();
    isRunning = true;
    lastActivityAt = performance.now();
    pauseReason = "";
    typingWrapper.classList.add("running");
    typingWrapper.classList.remove("paused");
    if (pauseNote) pauseNote.hidden = true;
    window.clearInterval(timerId);
    timerId = window.setInterval(tick, 200);
    syncPauseButton();
    tick();
  }

  function pauseTimer(reason = "manual") {
    if (isRunning) {
      accumulatedMs += performance.now() - segmentStart;
      isRunning = false;
      window.clearInterval(timerId);
      timerId = null;
      typingWrapper.classList.remove("running");
      pauseReason = reason;
    } else if (started && !isFinished && reason === "manual") {
      pauseReason = reason;
    }
    syncPauseUI();
  }

  function startTest() {
    if (started || isFinished) return;
    started = true;
    accumulatedMs = 0;
    lastActivityAt = performance.now();
    resumeTimer();
  }

  function tick() {
    if (!isRunning) return;
    const elapsed = elapsedNow();

    if (isTimed && elapsed >= activeDuration()) {
      finishTest(activeDuration());
      return;
    }

    timerDisplay.textContent = isTextMode
      ? String(Math.floor(elapsed))
      : String(Math.max(0, Math.ceil(activeDuration() - elapsed)));
    updateReadouts(elapsed);
    updateTitle(elapsed);
    recordSample(elapsed);
  }

  function updateComboUI() {
    if (!comboDisplay) return;
    comboDisplay.textContent = `x${combo}`;
    comboDisplay.classList.toggle("hot", combo >= 10);
    comboDisplay.classList.toggle("blazing", combo >= 50);
  }

  function pulseKey() {
    typingWrapper.classList.remove("key-hit");
    void typingWrapper.offsetWidth;
    typingWrapper.classList.add("key-hit");
    window.clearTimeout(keyPulseTimer);
    keyPulseTimer = window.setTimeout(() => typingWrapper.classList.remove("key-hit"), 150);
  }

  function bumpCombo() {
    const milestones = { 10: 10, 25: 20, 50: 35, 100: 60 };
    if (!milestones[combo] || comboMilestones.has(combo)) return;
    comboMilestones.add(combo);
    const bonus = milestones[combo];
    addCoins(bonus, { bump: true });
    runCoins += bonus;
    if (comboDisplay) {
      comboDisplay.classList.remove("pop");
      void comboDisplay.offsetWidth;
      comboDisplay.classList.add("pop");
    }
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
    if (isFinished) return false;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    lastActivityAt = performance.now();
    if (!currentTyped) wordStartedAt = performance.now();

    const targetChars = Array.from(words[currentWordIndex] ?? "");
    const index = Array.from(currentTyped).length;
    const correct = index < targetChars.length && character === targetChars[index];
    totalKeystrokes += 1;

    if (correct) {
      correctKeystrokes += 1;
      combo += 1;
      bestComboRun = Math.max(bestComboRun, combo);
      addCoins(1, { bump: false });
      runCoins += 1;
      bumpCombo();
      updateComboUI();
      pulseKey();
      playKey("key");
    } else {
      combo = 0;
      updateComboUI();
      recordMiss(targetChars[index] ?? character);
      playKey("error");
      if (settings.stopOnError) {
        flashError();
        return false;
      }
    }

    currentTyped += character;
    return true;
  }

  function commitWord() {
    if (isFinished || currentTyped.length === 0) return;
    if (!started) startTest();
    else if (!isRunning) resumeTimer();

    lastActivityAt = performance.now();
    const target = words[currentWordIndex] ?? "";
    const correct = currentTyped === target;

    if (settings.stopOnError && !correct) {
      totalKeystrokes += 1;
      combo = 0;
      updateComboUI();
      playKey("error");
      flashError();
      return false;
    }

    const wordMs = wordStartedAt ? performance.now() - wordStartedAt : 0;
    const wordChars = Array.from(target).length + 1;
    const wordWpm = wordMs > 60 ? Math.round((wordChars / 5) / (wordMs / 60000)) : 0;

    totalKeystrokes += 1;
    if (correct) {
      correctKeystrokes += 1;
      combo += 1;
      bestComboRun = Math.max(bestComboRun, combo);
      addCoins(3 + Math.min(5, Math.floor(combo / 10)), { bump: false });
      runCoins += 3 + Math.min(5, Math.floor(combo / 10));
      bumpCombo();
      if (wordWpm > 0) {
        runWordSpeeds.push({ word: target, wpm: wordWpm });
        if (wordWpm > runBestWordWpm) {
          runBestWordWpm = wordWpm;
          runBestWord = cleanWord(target) || target;
        }
      }
    } else {
      combo = 0;
      recordWeak(target);
    }
    if (settings.mode === "practice" && correct) weanWeakWord(target);
    updateComboUI();
    playKey(correct ? "space" : "error");

    markWordDone(currentWordIndex, correct);
    if (correct && wordWpm > 125) showFastWord(currentWordIndex, wordWpm);
    wordsCompleted += 1;
    currentWordIndex += 1;
    currentTyped = "";
    wordStartedAt = 0;
    flushCoins();

    if (settings.mode === "challenge") {
      const info = challengeInfo(wordsCompleted);
      if (info.index > lastChallengeLevel) {
        lastChallengeLevel = info.index;
        addCoins(15, { bump: true });
        runCoins += 15;
        showToast(`Level ${info.level} \u00b7 ${info.name}`);
      }
      if (challengePill) challengePill.textContent = `lvl ${info.level} \u00b7 ${info.name}`;
    }

    ensureContentBuffer();
    if (currentWordIndex >= words.length) {
      if (isTextMode) {
        finishTest(elapsedNow());
        return true;
      }
      appendMoreContent();
    }
    return true;
  }

  function afterInput() {
    if (isFinished) {
      hiddenInput.value = "";
      return;
    }
    hiddenInput.value = currentTyped;
    renderActiveWord();
    updateReadouts();
    updateTitle();
    updateProgress();
    maybeFinishText();
  }

  function handleInput(event) {
    if (isFinished) {
      hiddenInput.value = "";
      return;
    }

    lastActivityAt = performance.now();
    if (inputComposing || (event && event.isComposing)) {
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
      if (character === " ") {
        if (commitWord() === false) break;
      } else if (addCharacter(character) === false) {
        break;
      }
    }

    afterInput();
  }

  function typeCharacter(character) {
    if (isFinished) return;
    lastActivityAt = performance.now();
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
    if (isSettingsOpen) closeSettings();
    if (isStatsOpen) closeStats();
    if (isShopOpen) closeShop();
    if (isPaletteOpen) closePalette();

    const stats = computeStats(elapsed);
    const accuracy = totalKeystrokes > 0 ? stats.accuracy : 0;
    const finalTimeText = isTextMode
      ? `${elapsed < 10 ? elapsed.toFixed(1) : Math.round(elapsed)}s`
      : `${activeDuration()}s`;

    const finalSecond = Math.max(1, Math.round(elapsed));
    const finalPoint = { t: finalSecond, wpm: stats.wpm, raw: stats.raw, accuracy: stats.accuracy };
    const lastSample = samples[samples.length - 1];
    if (!lastSample || lastSample.t < finalSecond) samples.push(finalPoint);
    else if (lastSample.t === finalSecond) samples[samples.length - 1] = finalPoint;

    const consistency = computeConsistency();
    const peakWpm = samples.reduce((max, sample) => Math.max(max, sample.wpm), 0);
    const rewardRun = { words: wordsCompleted, correct: correctKeystrokes };
    const qualifies = isRewardRun(rewardRun);
    const bestKeyForRun = bestKey();
    const previousBest = bestKeyForRun ? Number(readStore(STORE_KEYS.bests, {})[bestKeyForRun]) || 0 : 0;
    const priorRuns = history.slice(0, 10).filter((run) => Number(run.wpm) > 0);
    const priorAverage = priorRuns.length
      ? priorRuns.reduce((sum, run) => sum + (Number(run.wpm) || 0), 0) / priorRuns.length
      : 0;
    const gotBest = qualifies && stats.wpm > 0 && updateBest(stats.wpm);
    const errors = Math.max(0, totalKeystrokes - correctKeystrokes);

    lastResults = {
      samples: samples.slice(),
      xMax: isTextMode ? Math.max(5, Math.ceil(elapsed)) : activeDuration(),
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

    const testBonus = qualifies
      ? 10 + Math.min(30, Math.floor(stats.wpm / 5)) + (accuracy === 100 ? 25 : 0)
      : 0;
    if (testBonus > 0) {
      addCoins(testBonus, { save: true, bump: true });
      runCoins += testBonus;
    }
    if (resultCoins) {
      resultCoins.hidden = runCoins <= 0;
      resultCoins.textContent = `+${runCoins} coins`;
    }
    if (resultWord) {
      resultWord.hidden = runBestWordWpm <= 0;
      resultWord.textContent = runBestWordWpm > 0
        ? `fastest word \u00b7 ${runBestWord} \u00b7 ${runBestWordWpm} wpm`
        : "";
    }
    if (resultCompare) {
      let compareText = "";
      if (!qualifies) {
        compareText = `not saved \u00b7 finish ${REWARD_MIN_WORDS}+ words and ${REWARD_MIN_KEYS}+ correct keys to record a run`;
      } else {
        if (gotBest) {
          compareText = previousBest > 0
            ? `new best \u00b7 +${stats.wpm - previousBest} wpm over your previous ${previousBest}`
            : "first best for this mode";
        } else if (previousBest > 0 && stats.wpm > 0) {
          compareText = `${Math.max(0, previousBest - stats.wpm)} wpm from your ${previousBest} best`;
        }
        if (priorAverage > 0 && stats.wpm > 0) {
          const diff = Math.round(stats.wpm - priorAverage);
          const avgText = `${diff > 0 ? "+" : ""}${diff} wpm vs last ${plural(priorRuns.length, "run")} avg ${Math.round(priorAverage)}`;
          compareText = compareText ? `${compareText} \u00b7 ${avgText}` : avgText;
        }
        if (!compareText) compareText = "first recorded run for this mode";
      }
      resultCompare.hidden = !compareText;
      resultCompare.textContent = compareText;
    }

    typingWrapper.classList.remove("running", "paused");
    typingWrapper.classList.add("finished");
    if (pauseNote) pauseNote.hidden = true;
    syncPauseButton();
    updateTitle();
    hiddenInput.blur();
    resultsChart.setAttribute(
      "aria-label",
      `Results graph: ${stats.wpm} words per minute and ${accuracy} percent accuracy. Peak ${peakWpm} words per minute.`,
    );

    if (qualifies && stats.wpm > 0) {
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
    if (qualifies) {
      runWordSpeeds.forEach((entry) => recordWordSpeed(entry.word, entry.wpm));
      recordLifetime(stats, elapsed, accuracy);
    }
    renderBest();
    renderLifetime();
    writeStore(STORE_KEYS.settings, settings);
    flushCoins();

    const streakResult = qualifies ? registerStreakDay() : null;
    const dailyResult = qualifies
      ? updateDailyForRun({
          mode: settings.mode,
          words: wordsCompleted,
          accuracy,
          wpm: stats.wpm,
          correct: correctKeystrokes,
        })
      : { done: Boolean(dailyState && dailyState.done), completed: false, reward: 0 };
    renderStreakUI();
    renderDaily();
    updateCoinUI(false);

    let unlockedAchievements = [];
    const currentAchievements = currentAchievementNames();
    if (runStartAchievements && qualifies) {
      unlockedAchievements = Array.from(currentAchievements).filter((name) => !runStartAchievements.has(name));
    }
    runStartAchievements = currentAchievements;

    let finishToast = "";
    if (streakResult && !streakResult.already) {
      finishToast = streakResult.used > 0
        ? `Streak saved \u00b7 day ${streakResult.count} \u00b7 +${streakResult.bonus} coins`
        : `Day ${streakResult.count} streak \u00b7 +${streakResult.bonus} coins`;
    }
    if (dailyResult.completed) {
      finishToast = finishToast
        ? `${finishToast} \u00b7 Daily +${dailyResult.reward} coins`
        : `Daily challenge complete \u00b7 +${dailyResult.reward} coins`;
    }
    if (unlockedAchievements.length) {
      const names = unlockedAchievements.slice(0, 2).join(", ");
      const extra = unlockedAchievements.length > 2 ? ` +${unlockedAchievements.length - 2} more` : "";
      const achToast = `${unlockedAchievements.length > 1 ? "Achievements" : "Achievement"} unlocked: ${names}${extra}`;
      finishToast = finishToast ? `${finishToast} \u00b7 ${achToast}` : achToast;
    }
    if (finishToast) showToast(`${finishToast}.`);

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

    flushCoins();
    totalKeystrokes = 0;
    correctKeystrokes = 0;
    wordsCompleted = 0;
    currentWordIndex = 0;
    currentTyped = "";
    samples = [];
    runCoins = 0;
    combo = 0;
    bestComboRun = 0;
    comboMilestones = new Set();
        wordStartedAt = 0;
    runBestWordWpm = 0;
    runBestWord = "";
    runWordSpeeds = [];

    lastChallengeLevel = 0;
    lastActivityAt = 0;
    pauseReason = "";
    updateComboUI();
    if (resultCoins) resultCoins.hidden = true;
    if (resultWord) resultWord.hidden = true;
    if (resultCompare) resultCompare.hidden = true;

    if (settings.mode === "custom" && getCustomTokens().length === 0) {
      settings.mode = "time";
      saveSettings();
      applySettingsUI();
    }

    isTimed = settings.mode === "time" || settings.mode === "challenge";
    isTextMode = !isTimed;
    typingWrapper.classList.toggle("auto-scroll", isTimed);

    if (fresh || words.length === 0) words = buildContent();

    hiddenInput.value = "";
    resultsOverlay.classList.add("hidden");
    typingWrapper.classList.remove("running", "focused", "finished", "shake", "paused", "key-hit");
    if (pauseNote) pauseNote.hidden = true;
    chartEmpty.hidden = false;

    timerLabel.textContent = isTextMode ? "elapsed" : settings.mode === "challenge" ? "challenge" : "time";
    timerDisplay.textContent = isTextMode ? "0" : String(activeDuration());
    wpmDisplay.textContent = "0";
    accuracyDisplay.textContent = "100%";
    wpmDisplay.classList.remove("live-pb");
    hudBest.classList.remove("beating");

    testProgress.hidden = isTimed;
    progressFill.style.width = "0%";
    testProgress.setAttribute("aria-valuenow", "0");

    const bestForRun = bestKey();
    runBestTarget = bestForRun ? Number(readStore(STORE_KEYS.bests, {})[bestForRun]) || 0 : 0;
    runStartAchievements = currentAchievementNames();
    renderBest();
    renderWords();
    syncInert();
    syncPauseButton();
    updateTitle();

    window.requestAnimationFrame(() => {
      updateScroll();
      drawLiveChart();
    });

    if (challengePill) {
      challengePill.hidden = settings.mode !== "challenge";
      if (settings.mode === "challenge") {
        const info = challengeInfo(0);
        challengePill.textContent = `lvl ${info.level} \u00b7 ${info.name}`;
      }
    }

    if (!modalOpen()) {
      window.requestAnimationFrame(focusTypingArea);
    }
  }

  function focusTypingArea() {
    if (isFinished || modalOpen()) return;
    hiddenInput.focus({ preventScroll: true });
    typingWrapper.classList.add("focused");
  }

  function focusAfterModal() {
    if (modalOpen()) return;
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
      case "challenge":
        return `challenge \u00b7 lvl ${challengeInfo(wordsCompleted).level}`;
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
    const duration = clamp(1800 + String(message).length * 32, 2400, 4600);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), duration);
  }

  /* ---------------------------------------------------------
     Modes and settings UI
     --------------------------------------------------------- */

  function saveSettings() {
    writeStore(STORE_KEYS.settings, settings);
  }

  function updateCustomCount() {
    const count = countWords(customTextInput.value);
    customWordCount.textContent =
      count > MAX_CUSTOM_WORDS
        ? `${count} words \u00b7 first ${MAX_CUSTOM_WORDS} used`
        : plural(count, "word");
  }

  function syncInert() {
    const modal = overlayOpen();
    appShell.inert = modal;
    document.body.classList.toggle("modal-open", modal);
  }

  function applySettingsUI() {
    document.body.dataset.theme = settings.theme;
    document.body.dataset.caret = settings.caret;
    document.body.dataset.size = settings.fontSize;
    document.body.classList.toggle("zen", settings.zen);
    document.body.classList.toggle("line-highlight", settings.highlightLine);
    document.body.classList.toggle("dim-past", settings.dimPast);
    document.body.classList.toggle("no-smooth-scroll", !settings.smoothScroll);
    document.body.classList.toggle("no-caret-blink", !settings.caretBlink);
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
    if (challengeValues) challengeValues.hidden = mode !== "challenge";
    quoteValues.hidden = mode !== "quote";
    storyValues.hidden = mode !== "story";
    practiceValues.hidden = mode !== "practice";
    customValues.hidden = mode !== "custom";
    difficultyWrap.hidden = mode !== "time" && mode !== "words";

    if (challengePill) {
      challengePill.hidden = mode !== "challenge";
      if (mode === "challenge") {
        const info = challengeInfo(wordsCompleted);
        challengePill.textContent = `lvl ${info.level} \u00b7 ${info.name}`;
      }
    }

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

    updatePracticeNote();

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

    const timedMode = mode === "time" || mode === "challenge";
    aheadButtons.forEach((button) => {
      const active = Number(button.dataset.ahead) === settings.readAhead;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !timedMode;
    });
    aboveButtons.forEach((button) => {
      const active = Number(button.dataset.above) === settings.linesAbove;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = !timedMode;
    });

    chartCard.hidden = !settings.liveChart;
    newTextBtn.hidden = mode === "custom";
    resultsNewBtn.hidden = mode === "custom";
    if (!isSoundUnlocked(settings.soundPack)) settings.soundPack = "soft";
    updateThemeToggle();
    updateCoinUI(false);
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

  function setDifficulty(value) {
    if (!DIFFICULTIES.includes(value)) return;
    settings.difficulty = value;
    saveSettings();
    applySettingsUI();
    if (settings.mode === "time" || settings.mode === "words" || settings.mode === "practice") {
      resetTest(true);
    }
  }

  function applyScrollSetting(key, value) {
    settings[key] = value;
    saveSettings();
    applySettingsUI();
    window.requestAnimationFrame(updateScroll);
  }

  function setReadAhead(value) {
    const lines = Number(value);
    if (!AHEAD_LINES.includes(lines)) return;
    applyScrollSetting("readAhead", lines);
  }

  function setLinesAbove(value) {
    const lines = Number(value);
    if (!ABOVE_LINES.includes(lines)) return;
    applyScrollSetting("linesAbove", lines);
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
    if (!isThemeUnlocked(theme)) {
      showToast("Unlock this theme in Rewards.");
      openShop();
      return;
    }
    if (theme !== "daylight") settings.lastDarkTheme = theme;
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
    if (key === "highlightLine") window.requestAnimationFrame(updateScroll);

    const labels = {
      punctuation: "Punctuation",
      capitals: "Capital letters",
      numbers: "Numbers",
      stopOnError: "Stop on errors",
      sound: "Key sounds",
      liveChart: "Live graph",
      autoPause: "Auto pause",
      highlightLine: "Line highlight",
      dimPast: "Dim past lines",
      smoothScroll: "Smooth scrolling",
      caretBlink: "Blinking caret",
    };
    showToast(`${labels[key] || key} ${settings[key] ? "on" : "off"}.`);
  }

  function applyCustomDuration() {
    const trimmed = customDurationInput.value.trim();
    const parsed = trimmed === "" ? NaN : Number(trimmed);
    if (!Number.isFinite(parsed)) {
      customDurationInput.value = String(settings.customDuration);
      return;
    }
    const value = clamp(Math.round(parsed), 5, 600);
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
      window.requestAnimationFrame(() => {
        updateScroll();
        focusTypingArea();
      });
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
      { name: "Word rocket", desc: `One word at 150 WPM \u00b7 best ${life.bestWordWpm}`, done: life.bestWordWpm >= 150 },
      { name: "Combo king", desc: `Reach a 50 combo \u00b7 best ${life.bestCombo}`, done: life.bestCombo >= 50 },
      { name: "Challenge climber", desc: "Finish a challenge run", done: modes.has("challenge") },
      { name: "Daily habit", desc: `Finish 5 daily challenges \u00b7 ${life.dailies}`, done: life.dailies >= 5 },
      { name: "Collector", desc: `Unlock 2 rewards \u00b7 ${unlocks.length}`, done: unlocks.length >= 2 },
    ];
  }

  function currentAchievementNames() {
    const life = lifetimeData();
    const tests = Math.max(life.tests, history.length);
    return new Set(
      achievementList(tests, overallBest(), computeStreak(), life)
        .filter((achievement) => achievement.done)
        .map((achievement) => achievement.name),
    );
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

  function formatRunWhen(timestamp) {
    const value = Number(timestamp);
    if (!Number.isFinite(value) || value <= 0) return "";
    const date = new Date(value);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return `today ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
    }
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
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

    const overallAccuracy = life.keys > 0 ? Math.round((life.chars / life.keys) * 100) : 0;
    if (statWordWpm) statWordWpm.textContent = life.bestWordWpm ? `${life.bestWordWpm} wpm` : "\u2014";
    if (statWordName) statWordName.textContent = life.bestWord || "no words yet";
    if (statAccuracy) statAccuracy.textContent = life.keys > 0 ? `${overallAccuracy}%` : "\u2014";
    if (statBestAccuracy) statBestAccuracy.textContent = life.bestAccuracy ? `${life.bestAccuracy}%` : "\u2014";
    if (statPerfect) statPerfect.textContent = String(life.perfectRuns);
    if (statCombo) statCombo.textContent = `x${life.bestCombo}`;
    if (statKeys) statKeys.textContent = String(life.keys);
    if (statTime) statTime.textContent = life.ms > 0 ? formatDuration(life.ms) : "\u2014";
    if (statCoins) statCoins.textContent = String(coinBalance);

    if (fastestWordsEl) {
      fastestWordsEl.replaceChildren();
      const top = Array.isArray(life.topWords) ? life.topWords.slice(0, 6) : [];
      if (!top.length) {
        const empty = document.createElement("span");
        empty.className = "settings-note";
        empty.textContent = "No word records yet. Finish a test to set one.";
        fastestWordsEl.appendChild(empty);
      } else {
        top.forEach((entry) => {
          const chip = document.createElement("span");
          chip.className = "fast-word";
          chip.textContent = `${entry.w} \u00b7 ${entry.v} wpm`;
          fastestWordsEl.appendChild(chip);
        });
      }
    }

    if (recentRunsEl) {
      recentRunsEl.replaceChildren();
      const recentRuns = history.slice(0, 6);
      if (!recentRuns.length) {
        const empty = document.createElement("span");
        empty.className = "settings-note";
        empty.textContent = "No saved runs yet. Finish a test with at least 5 words.";
        recentRunsEl.appendChild(empty);
      } else {
        recentRuns.forEach((run) => {
          const row = document.createElement("div");
          row.className = "recent-run";
          row.setAttribute("role", "listitem");
          const wpmValue = Number(run.wpm) || 0;
          const accValue = Number(run.acc) || 0;
          const mode = typeof run.mode === "string" && run.mode ? run.mode : "test";
          const seconds = Number(run.seconds);
          const details = [
            mode,
            Number.isFinite(seconds) && seconds > 0 ? `${Math.round(seconds)}s` : "",
            formatRunWhen(run.t),
          ]
            .filter(Boolean)
            .join(" \u00b7 ");
          row.setAttribute(
            "aria-label",
            `${wpmValue} words per minute, ${accValue} percent accuracy, ${details}`,
          );
          const wpm = document.createElement("span");
          wpm.className = "recent-run-wpm";
          wpm.textContent = `${wpmValue} wpm`;
          const acc = document.createElement("span");
          acc.className = "recent-run-acc";
          acc.textContent = `${accValue}%`;
          const meta = document.createElement("span");
          meta.className = "recent-run-meta";
          meta.textContent = details;
          row.append(wpm, acc, meta);
          recentRunsEl.appendChild(row);
        });
      }
    }

    renderDaily();
    renderStreakUI();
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
    clearHistoryBtn.textContent = "Clear stats and streak";
    clearHistoryBtn.classList.remove("danger");
  }

  function clearProgress() {
    const dailyDoneToday = Boolean(dailyState && dailyState.done && dailyState.date === todayStamp());
    const keys = [STORE_KEYS.history, STORE_KEYS.bests, STORE_KEYS.lifetime, STORE_KEYS.keys, STORE_KEYS.weak, STORE_KEYS.streak];
    if (!dailyDoneToday) keys.push(STORE_KEYS.daily);
    keys.forEach(removeStore);
    history = [];
    keyMisses = {};
    weakWords = {};
    streakState = { count: 0, lastDay: null, freezes: MAX_FREEZES, lastFreezeAt: Date.now() };
    saveStreak();
    if (!dailyDoneToday) {
      dailyState = null;
      ensureDaily();
    }
    applySettingsUI();
    runStartAchievements = currentAchievementNames();
    runBestTarget = 0;
    wpmDisplay.classList.remove("live-pb");
    hudBest.classList.remove("beating");
    renderBest();
    renderLifetime();
    renderStreakUI();
    renderDaily();
    renderStats();
    showToast("Progress cleared. Coins and unlocks stay.");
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
    if (isShopOpen) closeShop();

    isSettingsOpen = true;
    settingsPanel.classList.add("open");
    settingsPanel.setAttribute("aria-hidden", "false");
    settingsBtn.setAttribute("aria-expanded", "true");
    scrim.hidden = false;
    document.body.classList.add("settings-open");
    syncInert();
    pauseTimer("modal");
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
    syncPauseUI();
    focusAfterModal();
  }

  function openStats() {
    if (isStatsOpen) return;
    if (!resultsOverlay.classList.contains("hidden")) return;
    if (isSettingsOpen) closeSettings();
    if (isPaletteOpen) closePalette();
    if (isShopOpen) closeShop();

    isStatsOpen = true;
    statsOverlay.classList.remove("hidden");
    syncInert();
    pauseTimer("modal");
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
    syncPauseUI();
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
    if (isShopOpen) closeShop();

    isPaletteOpen = true;
    paletteInput.value = "";
    paletteIndex = 0;
    paletteOverlay.classList.remove("hidden");
    syncInert();
    pauseTimer("modal");
    hiddenInput.blur();
    renderPalette();
    window.requestAnimationFrame(() => paletteInput.focus({ preventScroll: true }));
  }

  function closePalette() {
    if (!isPaletteOpen) return;
    isPaletteOpen = false;
    paletteOverlay.classList.add("hidden");
    syncInert();
    syncPauseUI();
    focusAfterModal();
  }

  function closeResults() {
    if (resultsOverlay.classList.contains("hidden")) return;
    resultsOverlay.classList.add("hidden");
    syncInert();
    // A fresh run is ready as soon as the results are dismissed.
    if (isFinished) resetTest(true);
    else focusAfterModal();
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
    commands.push({ label: "New text", hint: "alt n", run: () => resetTest(true) });
    commands.push({ label: "Open progress", run: openStats });
    commands.push({ label: "Open rewards", run: openShop });
    commands.push({ label: "Practice missed words", run: startPractice });
    commands.push({ label: "Open settings", hint: "ctrl ,", run: openSettings });
    commands.push({
      label: settings.theme === "daylight" ? "Switch to dark theme" : "Switch to light theme",
      hint: "alt d",
      run: toggleDayNight,
    });
    commands.push({
      label: isRunning ? "Pause test" : "Resume test",
      hint: "ctrl space",
      run: () => {
        if (isRunning) pauseTimer("manual");
        else if (started && !isFinished) resumeTimer();
        else focusTypingArea();
      },
    });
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

    AHEAD_LINES.forEach((lines) => {
      commands.push({ label: `Lines ahead: ${lines}`, run: () => setReadAhead(lines) });
    });

    ABOVE_LINES.forEach((lines) => {
      commands.push({ label: `Lines above: ${lines}`, run: () => setLinesAbove(lines) });
    });

    DIFFICULTIES.forEach((difficulty) => {
      commands.push({ label: `Difficulty: ${difficulty}`, run: () => setDifficulty(difficulty) });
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
      ["autoPause", "Auto pause"],
      ["highlightLine", "Line highlight"],
      ["dimPast", "Dim past lines"],
      ["smoothScroll", "Smooth scrolling"],
      ["caretBlink", "Blinking caret"],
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

    THEMES.filter((theme) => isThemeUnlocked(theme)).forEach((theme) => {
      commands.push({ label: `Theme: ${theme}`, run: () => setTheme(theme) });
    });

    return commands;
  }

  function renderPalette() {
    const query = paletteInput.value.trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    const all = commandList();
    paletteItems = tokens.length
      ? all.filter((command) => {
          const label = command.label.toLowerCase();
          return tokens.every((token) => label.includes(token));
        })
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

    const totalWords = countWords(text);
    showToast(
      totalWords > MAX_CUSTOM_WORDS
        ? `Custom text loaded: first ${MAX_CUSTOM_WORDS} of ${totalWords} words.`
        : `Custom text loaded: ${plural(totalWords, "word")}.`,
    );
  }

  function startPractice() {
    if (!weakList().length) {
      showToast("No missed words yet.");
      return;
    }
    const count = Math.min(weakList().length, 10);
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
  themeToggleBtn.addEventListener("click", toggleDayNight);
  shopBtn.addEventListener("click", openShop);

  shopCloseBtn.addEventListener("click", closeShop);
  shopOverlay.addEventListener("click", (event) => {
    if (event.target === shopOverlay) closeShop();
  });
  shopGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-shop-id]");
    if (button) buyShopItem(button.dataset.shopId);
  });
  openShopFromSettings.addEventListener("click", () => {
    closeSettings();
    openShop();
  });
  statsShopBtn.addEventListener("click", () => {
    closeStats();
    openShop();
  });
  dailyOpenBtn.addEventListener("click", openStats);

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
    setDifficulty(difficultySelect.value);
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

      if (key === "highlightLine") {
        window.requestAnimationFrame(updateScroll);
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

  aheadButtons.forEach((button) => {
    button.addEventListener("click", () => setReadAhead(button.dataset.ahead));
  });

  aboveButtons.forEach((button) => {
    button.addEventListener("click", () => setLinesAbove(button.dataset.above));
  });

  hiddenInput.addEventListener("input", handleInput);

  hiddenInput.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
    }
  });

  hiddenInput.addEventListener("compositionstart", () => {
    inputComposing = true;
  });

  hiddenInput.addEventListener("compositionend", () => {
    inputComposing = false;
    handleInput();
  });

  hiddenInput.addEventListener("paste", (event) => event.preventDefault());
  hiddenInput.addEventListener("drop", (event) => event.preventDefault());

  hiddenInput.addEventListener("focus", () => {
    typingWrapper.classList.add("focused");
    if (started && !isFinished && !isRunning && ["focus", "modal", "hidden"].includes(pauseReason)) {
      resumeTimer();
    }
  });

  hiddenInput.addEventListener("blur", (event) => {
    inputComposing = false;
    typingWrapper.classList.remove("focused");
    if (event.relatedTarget === pauseBtn) return;
    pauseTimer("focus");
  });

  typingWrapper.addEventListener("click", () => {
    if (isFinished || modalOpen()) return;
    if (started && !isFinished && !isRunning) resumeTimer();
    focusTypingArea();
  });

  pauseBtn.addEventListener("pointerdown", () => {
    pauseClickRunning = isRunning;
  });
  pauseBtn.addEventListener("click", () => {
    if (isFinished || overlayOpen()) return;
    const wasRunning = pauseClickRunning || isRunning;
    pauseClickRunning = false;
    if (wasRunning) pauseTimer("manual");
    else if (started) resumeTimer();
    else {
      focusTypingArea();
      return;
    }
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
      clearHistoryBtn.textContent = "Click again to clear stats and streak";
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
  shopOverlay.addEventListener("keydown", (event) => trapFocus(shopOverlay, event));

  document.addEventListener("keydown", (event) => {
    if (event.isComposing) return;

    if (event.key === "Escape") {
      event.preventDefault();
      if (isPaletteOpen) closePalette();
      else if (isShopOpen) closeShop();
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
      if (event.repeat) return;
      if (isPaletteOpen) closePalette();
      else openPalette();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === ",") {
      event.preventDefault();
      if (event.repeat) return;
      if (isSettingsOpen) closeSettings();
      else openSettings();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.code === "Space") {
      event.preventDefault();
      if (event.repeat || overlayOpen()) return;
      if (isRunning) pauseTimer("manual");
      else if (started && !isFinished) resumeTimer();
      else focusTypingArea();
      return;
    }

    const altOnly = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (
      !event.repeat &&
      event.altKey &&
      (event.key.toLowerCase() === "d" || (altOnly && event.code === "KeyD" && event.key !== "Dead"))
    ) {
      event.preventDefault();
      toggleDayNight();
      return;
    }

    if (altOnly && !event.repeat && event.key.toLowerCase() === "n") {
      if (overlayOpen()) return;
      event.preventDefault();
      resetTest(true);
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "z") {
      if (overlayOpen()) return;
      event.preventDefault();
      if (event.repeat) return;
      setZen(!settings.zen);
      return;
    }

    if (event.defaultPrevented) return;
    if (overlayOpen() || isFinished) return;
    if (document.activeElement === hiddenInput) return;

    const active = document.activeElement;
    const buttonFocused = Boolean(active && (active.tagName === "BUTTON" || active.tagName === "A"));
    if (active && (/^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable)) {
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.length !== 1) return;
    if (buttonFocused && event.key === " ") return;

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
    if (started && !isFinished) pauseTimer("focus");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pauseTimer("hidden");
      saveTracking();
      flushCoins();
    } else {
      lastSeenDay = dayIndex(Date.now());
      syncPauseUI();
      if (ensureDaily()) renderDaily();
      if (refillFreezes()) saveStreak();
      renderStreakUI();
    }
  });

  window.addEventListener("pagehide", () => {
    saveTracking();
    flushCoins();
    saveStreak();
    if (dailyState) writeStore(STORE_KEYS.daily, dailyState);
  });

  window.setInterval(() => {
    if (
      settings.autoPause &&
      started &&
      isRunning &&
      !isFinished &&
      !document.hidden &&
      performance.now() - lastActivityAt >= IDLE_PAUSE_MS
    ) {
      pauseTimer("idle");
    }
    const today = dayIndex(Date.now());
    if (today !== lastSeenDay) {
      lastSeenDay = today;
      ensureDaily();
      renderDaily();
      renderStreakUI();
      renderLifetime();
    }
    if (ensureDaily()) renderDaily();
    if (refillFreezes()) {
      saveStreak();
      renderStreakUI();
    }
  }, 1000);

  window.addEventListener("resize", () => {
    updateScroll();
    drawLiveChart();
    drawResultsChart();
    drawHistoryChart();
  });

  // The mobile keyboard changes the visible area without a window resize.
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      updateScroll();
    });
  }

  if ("ResizeObserver" in window) {
    const chartObserver = new ResizeObserver(() => {
      drawLiveChart();
      drawResultsChart();
      drawHistoryChart();
    });
    chartObserver.observe(liveChart);
    chartObserver.observe(resultsChart);
    chartObserver.observe(historyChart);

    // Re-align the scroll window when the text wraps again after a size or width change.
    let scrollFrame = 0;
    const trackObserver = new ResizeObserver(() => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        updateScroll();
      });
    });
    trackObserver.observe(wordsTrack);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateScroll()).catch(() => {});
  }

  /* ---------------------------------------------------------
     Init
     --------------------------------------------------------- */

  migrateBests();
  bootstrapStreakFromHistory();
  refillFreezes();
  saveStreak();
  ensureDaily();
  lastSeenDay = dayIndex(Date.now());
  writeStore(STORE_KEYS.coins, Math.max(0, Math.round(coinBalance)));
  customTextInput.value = settings.customText;
  customDurationInput.value = String(settings.customDuration);
  applySettingsUI();
  updateCustomCount();
  renderLifetime();
  renderStreakUI();
  renderDaily();
  updateCoinUI(false);
  resetTest(true);
  syncInert();

  window.addEventListener("load", () => {
    updateScroll();
    drawLiveChart();
  });
})();
