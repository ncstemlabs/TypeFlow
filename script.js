(() => {
  const WORD_BANK = [
    "the", "be", "to", "of", "and", "a", "in", "that", "have", "it",
    "for", "not", "on", "with", "as", "you", "do", "at", "this", "but",
    "his", "by", "from", "they", "we", "say", "her", "she", "or", "an",
    "will", "my", "one", "all", "would", "there", "their", "what", "so", "up",
    "out", "if", "about", "who", "get", "which", "go", "me", "when", "make",
    "can", "like", "time", "no", "just", "him", "know", "take", "people", "into",
    "year", "your", "good", "some", "could", "them", "see", "other", "than", "then",
    "now", "look", "only", "come", "its", "over", "think", "also", "back", "after",
    "use", "two", "how", "our", "work", "first", "well", "way", "even", "new",
    "want", "because", "any", "these", "give", "day", "most", "us", "is", "are",
    "was", "were", "been", "being", "has", "had", "did", "does", "may", "might",
    "must", "shall", "should", "through", "between", "under", "again", "further", "once", "here",
    "where", "why", "both", "each", "few", "more", "such", "own", "same", "too",
    "very", "still", "never", "always", "often", "sometimes", "every", "world", "life", "hand",
    "part", "child", "eye", "place", "case", "week", "company", "system", "program", "question",
    "number", "night", "point", "home", "water", "room", "mother", "area", "money", "story",
    "fact", "month", "right", "study", "book", "word", "business", "issue", "side", "kind",
    "head", "house", "service", "friend", "father", "power", "hour", "game", "line", "end",
    "member", "law", "car", "city", "community", "name", "team", "minute", "idea", "body",
    "information", "nothing", "ago", "lead", "social", "whether", "watch", "together", "follow", "around",
    "parent", "stop", "face", "anything", "create", "public", "already", "speak", "others", "read",
    "level", "allow", "add", "office", "spend", "door", "health", "person", "art", "sure",
    "history", "party", "within", "grow", "result", "open", "change", "morning", "walk", "reason",
    "low", "win", "research", "girl", "guy", "early", "food", "before", "moment", "himself",
    "air", "teacher", "force", "offer", "enough", "across", "although", "remember", "foot", "second",
    "boy", "maybe", "toward", "able", "age", "policy", "everything", "love", "process", "music",
    "including", "consider", "appear", "actually", "buy", "probably", "human", "wait", "serve", "market",
    "send", "expect", "home", "sense", "build", "stay", "fall", "nation", "plan", "cut",
    "college", "interest", "death", "course", "someone", "experience", "behind", "reach", "local", "kill",
    "six", "remain", "effect", "yeah", "suggest", "class", "control", "raise", "care", "perhaps",
    "little", "late", "hard", "field", "else", "pass", "former", "sell", "major", "sometimes",
    "require", "along", "development", "themselves", "report", "role", "better", "economic", "effort", "decide",
    "rate", "strong", "possible", "heart", "drug", "show", "leader", "light", "voice", "wife",
    "whole", "police", "mind", "finally", "pull", "return", "free", "military", "price", "less",
    "according", "decision", "explain", "hope", "develop", "view", "relationship", "carry", "town", "road",
    "drive", "arm", "true", "federal", "break", "difference", "thank", "receive", "value", "international",
    "building", "action", "full", "model", "join", "season", "society", "tax", "director", "position",
    "player", "agree", "record", "paper", "space", "ground", "form", "support", "event", "official",
    "whose", "matter", "everyone", "center", "couple", "site", "project", "hit", "base", "activity",
    "star", "table", "need", "court", "produce", "eat", "teach", "oil", "half", "situation",
    "easy", "cost", "industry", "figure", "street", "image", "itself", "phone", "either", "data",
    "cover", "quite", "picture", "clear", "practice", "piece", "land", "recent", "describe", "product",
    "doctor", "wall", "patient", "worker", "news", "test", "movie", "certain", "north", "personal",
    "simply", "third", "technology", "catch", "step", "baby", "computer", "type", "attention", "draw",
    "film", "tree", "source", "red", "nearly", "organization", "choose", "cause", "hair", "century",
    "evidence", "window", "difficult", "listen", "soon", "culture", "billion", "chance", "brother", "energy",
    "period", "summer", "realize", "hundred", "available", "plant", "likely", "opportunity", "term", "short",
    "letter", "condition", "choice", "single", "rule", "daughter", "administration", "south", "husband", "floor",
    "campaign", "material", "population", "call", "economy", "medical", "hospital", "church", "close", "thousand",
    "risk", "current", "fire", "future", "wrong", "involve", "defense", "anyone", "increase", "security"
  ];

  // DOM Elements
  const modeButtons = document.querySelectorAll(".mode-btn");
  const timerDisplay = document.getElementById("timer-display");
  const wpmDisplay = document.getElementById("wpm-display");
  const accuracyDisplay = document.getElementById("accuracy-display");

  const typingWrapper = document.getElementById("typing-wrapper");
  const hiddenInput = document.getElementById("hidden-input");
  const wordsTrack = document.getElementById("words-track");

  const restartBtn = document.getElementById("restart-btn");
  const resultsOverlay = document.getElementById("results-overlay");
  const resultsRestartBtn = document.getElementById("results-restart-btn");

  const resultModeBadge = document.getElementById("result-mode-badge");
  const finalWpm = document.getElementById("final-wpm");
  const finalAccuracy = document.getElementById("final-accuracy");
  const finalRaw = document.getElementById("final-raw");
  const finalCorrect = document.getElementById("final-correct");
  const finalErrors = document.getElementById("final-errors");
  const finalWords = document.getElementById("final-words");

  // State
  let selectedDuration = 30;
  let timeRemaining = selectedDuration;
  let timerInterval = null;
  let startTime = null;
  let isRunning = false;
  let isFinished = false;

  let words = [];
  let currentWordIndex = 0;
  let currentTyped = "";
  let completedWords = 0;

  // Keystroke tracking for accurate live & final stats
  let totalKeystrokes = 0;
  let correctKeystrokes = 0;
  let errorKeystrokes = 0;

  function generateWordList(count = 140) {
    const generated = [];
    let lastWord = "";
    for (let i = 0; i < count; i++) {
      let candidate = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
      while (candidate === lastWord) {
        candidate = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
      }
      lastWord = candidate;
      generated.push(candidate);
    }
    return generated;
  }

  function renderWords() {
    wordsTrack.innerHTML = "";
    wordsTrack.style.transform = "translateY(0px)";

    words.forEach((wordText, wordIdx) => {
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      wordEl.dataset.index = wordIdx;

      for (let charIdx = 0; charIdx < wordText.length; charIdx++) {
        const letterEl = document.createElement("span");
        letterEl.className = "letter";
        letterEl.textContent = wordText[charIdx];
        wordEl.appendChild(letterEl);
      }

      wordsTrack.appendChild(wordEl);
    });

    updateCaretAndScroll();
  }

  function appendMoreWords(count = 60) {
    const extraWords = generateWordList(count);
    const startIdx = words.length;
    words.push(...extraWords);

    extraWords.forEach((wordText, offset) => {
      const wordEl = document.createElement("span");
      wordEl.className = "word";
      wordEl.dataset.index = startIdx + offset;

      for (let charIdx = 0; charIdx < wordText.length; charIdx++) {
        const letterEl = document.createElement("span");
        letterEl.className = "letter";
        letterEl.textContent = wordText[charIdx];
        wordEl.appendChild(letterEl);
      }

      wordsTrack.appendChild(wordEl);
    });
  }

  function updateCaretAndScroll() {
    const prevCurrentLetter = wordsTrack.querySelector(".letter.current");
    if (prevCurrentLetter) prevCurrentLetter.classList.remove("current");

    const prevEndWord = wordsTrack.querySelector(".word.current-end");
    if (prevEndWord) prevEndWord.classList.remove("current-end");

    const activeWordEl = wordsTrack.children[currentWordIndex];
    if (!activeWordEl) return;

    const letters = activeWordEl.querySelectorAll(".letter");
    if (currentTyped.length < letters.length) {
      letters[currentTyped.length].classList.add("current");
    } else {
      activeWordEl.classList.add("current-end");
    }

    // Keep active line visible by scrolling track smoothly when moving past line 1
    const firstWordTop = wordsTrack.children[0].offsetTop;
    const activeWordTop = activeWordEl.offsetTop;
    const lineHeight = activeWordEl.offsetHeight + 10; // matches vertical gap

    if (activeWordTop - firstWordTop > lineHeight) {
      const shift = activeWordTop - firstWordTop - lineHeight;
      wordsTrack.style.transform = `translateY(-${shift}px)`;
    } else {
      wordsTrack.style.transform = "translateY(0px)";
    }
  }

  function syncActiveWordDOM() {
    const activeWordEl = wordsTrack.children[currentWordIndex];
    const targetWord = words[currentWordIndex];
    if (!activeWordEl || !targetWord) return;

    activeWordEl.innerHTML = "";

    const maxLen = Math.max(targetWord.length, currentTyped.length);
    let hasWordError = false;

    for (let i = 0; i < maxLen; i++) {
      const span = document.createElement("span");
      span.className = "letter";

      if (i < targetWord.length) {
        span.textContent = targetWord[i];
        if (i < currentTyped.length) {
          if (currentTyped[i] === targetWord[i]) {
            span.classList.add("correct");
          } else {
            span.classList.add("incorrect");
            hasWordError = true;
          }
        }
      } else {
        // Extra characters typed beyond target word length
        span.textContent = currentTyped[i];
        span.classList.add("extra");
        hasWordError = true;
      }

      activeWordEl.appendChild(span);
    }

    if (hasWordError) {
      activeWordEl.classList.add("error-word");
    } else {
      activeWordEl.classList.remove("error-word");
    }
  }

  function startTimer() {
    if (isRunning) return;
    isRunning = true;
    startTime = Date.now();
    typingWrapper.classList.add("running");

    timerInterval = setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
      timeRemaining = Math.max(0, selectedDuration - elapsedSeconds);
      timerDisplay.textContent = timeRemaining;

      updateLiveStats();

      if (timeRemaining <= 0) {
        finishTest();
      }
    }, 200);
  }

  function calculateStats() {
    const elapsedMinutes = startTime
      ? Math.max((Date.now() - startTime) / 60000, 1 / 60)
      : 1 / 60;

    // Standard typing metric: 5 characters = 1 word
    const netWpm = Math.max(0, Math.round((correctKeystrokes / 5) / elapsedMinutes));
    const rawWpm = Math.max(0, Math.round((totalKeystrokes / 5) / elapsedMinutes));
    const accuracy =
      totalKeystrokes > 0
        ? Math.round((correctKeystrokes / totalKeystrokes) * 100)
        : 100;

    return { netWpm, rawWpm, accuracy };
  }

  function updateLiveStats() {
    if (!isRunning) {
      wpmDisplay.textContent = "0";
      accuracyDisplay.textContent = "100%";
      return;
    }

    const { netWpm, accuracy } = calculateStats();
    wpmDisplay.textContent = netWpm;
    accuracyDisplay.textContent = `${accuracy}%`;
  }

  function finishTest() {
    clearInterval(timerInterval);
    timerInterval = null;
    isRunning = false;
    isFinished = true;
    typingWrapper.classList.remove("running");
    hiddenInput.blur();

    // Calculate final metrics based on full selected duration
    const durationMinutes = selectedDuration / 60;
    const netWpm = Math.max(0, Math.round((correctKeystrokes / 5) / durationMinutes));
    const rawWpm = Math.max(0, Math.round((totalKeystrokes / 5) / durationMinutes));
    const accuracy =
      totalKeystrokes > 0
        ? Math.round((correctKeystrokes / totalKeystrokes) * 100)
        : 100;

    resultModeBadge.textContent = `${selectedDuration}s test`;
    finalWpm.textContent = netWpm;
    finalAccuracy.textContent = `${accuracy}%`;
    finalRaw.textContent = rawWpm;
    finalCorrect.textContent = correctKeystrokes;
    finalErrors.textContent = errorKeystrokes;
    finalWords.textContent = completedWords;

    resultsOverlay.classList.remove("hidden");
    resultsRestartBtn.focus();
  }

  function resetTest() {
    clearInterval(timerInterval);
    timerInterval = null;
    startTime = null;
    isRunning = false;
    isFinished = false;

    timeRemaining = selectedDuration;
    currentWordIndex = 0;
    currentTyped = "";
    completedWords = 0;
    totalKeystrokes = 0;
    correctKeystrokes = 0;
    errorKeystrokes = 0;

    timerDisplay.textContent = selectedDuration;
    wpmDisplay.textContent = "0";
    accuracyDisplay.textContent = "100%";

    typingWrapper.classList.remove("running");
    resultsOverlay.classList.add("hidden");

    hiddenInput.value = "";
    words = generateWordList(140);
    renderWords();
    focusTypingArea();
  }

  function focusTypingArea() {
    if (isFinished) return;
    hiddenInput.focus();
    typingWrapper.classList.add("focused");
  }

  // Handle input events (supports desktop & mobile keyboards cleanly)
  hiddenInput.addEventListener("input", (e) => {
    if (isFinished) return;

    const val = hiddenInput.value;

    // Handle spacebar advancing to next word
    if (val.endsWith(" ")) {
      const trimmed = val.slice(0, -1);
      if (trimmed.length === 0) {
        hiddenInput.value = "";
        return;
      }

      if (!isRunning) startTimer();

      const targetWord = words[currentWordIndex];
      const activeWordEl = wordsTrack.children[currentWordIndex];

      // Count space keystroke
      totalKeystrokes++;
      if (trimmed === targetWord) {
        correctKeystrokes++;
        completedWords++;
      } else {
        errorKeystrokes++;
        if (activeWordEl) activeWordEl.classList.add("error-word");
      }

      currentWordIndex++;
      currentTyped = "";
      hiddenInput.value = "";

      if (words.length - currentWordIndex < 40) {
        appendMoreWords(60);
      }

      updateCaretAndScroll();
      updateLiveStats();
      return;
    }

    if (!isRunning && val.length > 0) {
      startTimer();
    }

    // Track newly added characters vs deletions
    if (val.length > currentTyped.length) {
      const addedChars = val.slice(currentTyped.length);
      const targetWord = words[currentWordIndex];

      for (let i = 0; i < addedChars.length; i++) {
        const charPosition = currentTyped.length + i;
        totalKeystrokes++;
        if (charPosition < targetWord.length && addedChars[i] === targetWord[charPosition]) {
          correctKeystrokes++;
        } else {
          errorKeystrokes++;
        }
      }
    }

    currentTyped = val;
    syncActiveWordDOM();
    updateCaretAndScroll();
    updateLiveStats();
  });

  // Prevent arrow keys / home / end from moving cursor inside hidden input
  hiddenInput.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
      e.preventDefault();
    }
  });

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      resetTest();
      return;
    }

    // Allow immediate typing if user starts pressing letters while wrapper isn't focused
    if (
      !isFinished &&
      document.activeElement !== hiddenInput &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      e.key.length === 1
    ) {
      focusTypingArea();
    }
  });

  // Focus management
  typingWrapper.addEventListener("click", focusTypingArea);
  typingWrapper.addEventListener("focus", focusTypingArea);

  hiddenInput.addEventListener("blur", () => {
    typingWrapper.classList.remove("focused");
  });

  // Duration selector buttons
  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const newDuration = Number(btn.dataset.time);
      if (!newDuration) return;

      modeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      selectedDuration = newDuration;
      resetTest();
    });
  });

  // Restart triggers
  restartBtn.addEventListener("click", resetTest);
  resultsRestartBtn.addEventListener("click", resetTest);

  // Initialize on load
  resetTest();
})();
