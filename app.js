// ==========================================================================
// 檢察事務官專攻・刑法＆刑事訴訟法雙科刷題系統 - 主邏輯 (app.js)
// ==========================================================================
(function () {
  "use strict";

  const ALL_LAWS = window.LAW_DATA || [];
  const STORAGE_KEY = "prosecutor_dual_exam_v1";

  const SUBJECT_META = {
    criminal: {
      name: "刑法實務",
      icon: "⚖️",
      subtitle: "ROC Criminal Law · 實體法特訓",
      badge: "檢察事務官・刑法實務專攻題庫",
      title: "刑法實務特訓：精準定罪、沒收追徵、競合判斷！",
      desc: "強化第10條立法解釋、沒收新制、想像競合、貪污瀆職、偽造文書準文書、妨害司法（偽證／湮滅證據）、加重詐欺與科技偵查電腦犯罪實務見解。",
      mascot: "⚖️🔍📂"
    },
    procedure: {
      name: "刑事訴訟法",
      icon: "🔍",
      subtitle: "Criminal Procedure · 偵查與證據特訓",
      badge: "檢察事務官・刑事訴訟法專攻題庫",
      title: "刑事訴訟法特訓：精通偵查職權、強制處分與傳聞法則！",
      desc: "強化檢察事務官職權（第196-1、230、231條）、拘提逮捕與附帶搜索、無令狀搜索、羈押要件與期間、證據排除與傳聞法則例外、起訴與緩起訴處分實務爭點。",
      mascot: "🔍⚖️📋"
    }
  };

  const state = {
    subject: "criminal", // "criminal" or "procedure"
    part: "all",
    chapter: "all",
    starredOnly: false,
    xp: 0,
    starredIds: new Set(),
    currentMode: "lobby",

    // Quiz
    quizList: [],
    quizIndex: 0,
    quizScore: 0,
    quizCombo: 0,
    quizCorrectCount: 0,
    quizMissed: [],
    quizLocked: false,

    // Blank
    blankList: [],
    blankIndex: 0,
    blankScore: 0,
    blankStreak: 0,
    blankCorrectCount: 0,
    blankMissed: [],
    blankLocked: false,

    // Match
    matchSelected: null,
    matchMatchedPairs: 0,
    matchTotalPairs: 6,
    matchStartTime: 0,
    matchTimerId: null,

    // Study
    fcIndex: 0,
    fcFlipped: false
  };

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved) {
        state.xp = Number(saved.xp) || 0;
        state.starredIds = new Set(saved.starredIds || []);
      }
    } catch (e) {
      console.warn("無法讀取本機存檔", e);
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          xp: state.xp,
          starredIds: Array.from(state.starredIds)
        })
      );
    } catch (e) {
      console.warn("無法寫入本機存檔", e);
    }
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function getSubjectLaws() {
    return ALL_LAWS.filter((item) => item.subject === state.subject);
  }

  function getActiveLaws() {
    const subjectPool = getSubjectLaws();
    if (state.starredOnly) {
      const starred = subjectPool.filter((item) => state.starredIds.has(item.id));
      if (starred.length > 0) return starred;
    }
    return subjectPool.filter((item) => {
      const matchPart = state.part === "all" || item.part === state.part;
      const matchChapter = state.chapter === "all" || item.chapter === state.chapter;
      return matchPart && matchChapter;
    });
  }

  function updateSubjectThemeAndBanner() {
    const meta = SUBJECT_META[state.subject];
    document.body.className = `theme-${state.subject}`;

    document.getElementById("brand-icon").textContent = meta.icon;
    document.getElementById("brand-subtitle").textContent = meta.subtitle;
    document.getElementById("hero-badge").textContent = `${meta.badge} (共 ${getSubjectLaws().length} 條)`;
    document.getElementById("hero-title").textContent = meta.title;
    document.getElementById("hero-desc").textContent = meta.desc;
    document.getElementById("hero-mascot").textContent = meta.mascot;

    document.querySelectorAll(".subject-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.subject === state.subject);
    });
  }

  function updateStatsUI() {
    document.getElementById("total-xp").textContent = state.xp;
    document.getElementById("count-criminal").textContent = ALL_LAWS.filter((l) => l.subject === "criminal").length;
    document.getElementById("count-procedure").textContent = ALL_LAWS.filter((l) => l.subject === "procedure").length;

    const subjectStarredCount = getSubjectLaws().filter((l) => state.starredIds.has(l.id)).length;
    document.getElementById("starred-count").textContent = subjectStarredCount;

    const level = Math.floor(state.xp / 200) + 1;
    const progressPct = ((state.xp % 200) / 200) * 100;
    const titles = [
      "候補檢察事務官",
      "偵查實務檢事官",
      "資深重案檢事官",
      "主任檢察事務官",
      "特偵組首席調查官",
      "司法神探大法官"
    ];
    const titleName = titles[Math.min(level - 1, titles.length - 1)];

    document.getElementById("player-title").textContent = `Lv.${level} ${titleName}`;
    document.getElementById("xp-bar").style.width = `${progressPct}%`;

    const starBtn = document.getElementById("btn-starred-mode");
    starBtn.classList.toggle("active", state.starredOnly);

    const laws = getActiveLaws();
    const subjName = SUBJECT_META[state.subject].name;
    const scopeEl = document.getElementById("scope-summary");
    if (state.starredOnly) {
      scopeEl.textContent = `⭐ ${subjName}・易錯條文特訓 (${laws.length} 條)`;
    } else {
      const pText = state.part === "all" ? "全部編別" : state.part;
      const cText = state.chapter === "all" ? "全部章節" : state.chapter;
      scopeEl.textContent = `${subjName} · ${pText} · ${cText} (${laws.length} 條)`;
    }
  }

  function addXP(amount) {
    state.xp += amount;
    saveProgress();
    updateStatsUI();
  }

  function toggleStar(lawId) {
    if (state.starredIds.has(lawId)) {
      state.starredIds.delete(lawId);
    } else {
      state.starredIds.add(lawId);
    }
    saveProgress();
    updateStatsUI();
  }

  function switchView(viewName) {
    if (state.matchTimerId) {
      clearInterval(state.matchTimerId);
      state.matchTimerId = null;
    }
    state.currentMode = viewName;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add("active");
  }

  function populatePartAndChapterSelectors() {
    const partSelect = document.getElementById("part-select");
    const chapterSelect = document.getElementById("chapter-select");
    const subjectPool = getSubjectLaws();

    const parts = [...new Set(subjectPool.map((l) => l.part))];
    partSelect.innerHTML =
      `<option value="all">全部編別</option>` +
      parts.map((p) => `<option value="${p}">${p}</option>`).join("");
    state.part = "all";

    function populateChapters(partVal) {
      const filtered = partVal === "all" ? subjectPool : subjectPool.filter((l) => l.part === partVal);
      const chapters = [...new Set(filtered.map((l) => l.chapter))];
      chapterSelect.innerHTML =
        `<option value="all">全部章節</option>` +
        chapters.map((c) => `<option value="${c}">${c}</option>`).join("");
      state.chapter = "all";
    }

    populateChapters("all");

    partSelect.onchange = () => {
      state.starredOnly = false;
      state.part = partSelect.value;
      populateChapters(state.part);
      updateStatsUI();
      refreshCurrentMode();
    };

    chapterSelect.onchange = () => {
      state.starredOnly = false;
      state.chapter = chapterSelect.value;
      updateStatsUI();
      refreshCurrentMode();
    };
  }

  function switchSubject(newSubject) {
    if (state.subject === newSubject) return;
    state.subject = newSubject;
    state.starredOnly = false;
    updateSubjectThemeAndBanner();
    populatePartAndChapterSelectors();
    updateStatsUI();
    refreshCurrentMode();
  }

  function refreshCurrentMode() {
    if (state.currentMode === "quiz") startQuiz();
    else if (state.currentMode === "blank") startBlank();
    else if (state.currentMode === "match") startMatch();
    else if (state.currentMode === "study") startStudy();
  }

  // ========================================================================
  // 模式一：快問快答 (Quiz)
  // ========================================================================
  function startQuiz() {
    const pool = getActiveLaws();
    if (pool.length === 0) return;
    state.quizList = shuffle(pool);
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizCombo = 0;
    state.quizCorrectCount = 0;
    state.quizMissed = [];
    switchView("quiz");
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const total = state.quizList.length;
    if (state.quizIndex >= total) {
      showResult("quiz", state.quizScore, Math.round((state.quizCorrectCount / total) * 100), state.quizMissed);
      return;
    }

    state.quizLocked = false;
    const current = state.quizList[state.quizIndex];

    document.getElementById("quiz-progress-text").textContent = `第 ${state.quizIndex + 1} / ${total} 題`;
    document.getElementById("quiz-progress-bar").style.width = `${(state.quizIndex / total) * 100}%`;
    document.getElementById("quiz-score").textContent = state.quizScore;

    const comboBadge = document.getElementById("quiz-combo-badge");
    if (state.quizCombo >= 2) {
      comboBadge.textContent = `🔥 ${state.quizCombo} Combo!`;
      comboBadge.classList.remove("hidden");
    } else {
      comboBadge.classList.add("hidden");
    }

    document.getElementById("quiz-chapter").textContent = `${current.part} · ${current.chapter}`;
    document.getElementById("quiz-pros").textContent = current.prosecution;
    document.getElementById("quiz-law-text").textContent = current.text;

    const starBtn = document.getElementById("quiz-star");
    const isStar = state.starredIds.has(current.id);
    starBtn.textContent = isStar ? "★" : "☆";
    starBtn.classList.toggle("starred", isStar);
    starBtn.onclick = () => {
      toggleStar(current.id);
      const nowStar = state.starredIds.has(current.id);
      starBtn.textContent = nowStar ? "★" : "☆";
      starBtn.classList.toggle("starred", nowStar);
    };

    const subjectPool = getSubjectLaws();
    const samePartDistractors = subjectPool.filter((l) => l.id !== current.id && l.part === current.part);
    const distractorPool = samePartDistractors.length >= 3 ? samePartDistractors : subjectPool.filter((l) => l.id !== current.id);
    const options = shuffle([current, ...shuffle(distractorPool).slice(0, 3)]);

    const optionsEl = document.getElementById("quiz-options");
    const feedbackEl = document.getElementById("quiz-feedback");
    feedbackEl.className = "feedback-banner hidden";

    optionsEl.innerHTML = "";
    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.textContent = `${opt.lawPrefix}${opt.article}（${opt.crime}）`;
      btn.onclick = () => handleQuizAnswer(btn, opt, current);
      optionsEl.appendChild(btn);
    });
  }

  function handleQuizAnswer(btnEl, selectedOpt, currentLaw) {
    if (state.quizLocked) return;
    state.quizLocked = true;

    const correctLabel = `${currentLaw.lawPrefix}${currentLaw.article}（${currentLaw.crime}）`;
    document.querySelectorAll("#quiz-options .option-btn").forEach((b) => {
      b.disabled = true;
      if (b.textContent === correctLabel) b.classList.add("correct");
    });

    const feedbackEl = document.getElementById("quiz-feedback");
    const kpText = currentLaw.keyPoints.join(" ｜ ");

    if (selectedOpt.id === currentLaw.id) {
      state.quizCombo += 1;
      state.quizCorrectCount += 1;
      const gained = 10 + Math.min(state.quizCombo * 2, 10);
      state.quizScore += gained;
      addXP(gained);

      feedbackEl.className = "feedback-banner success";
      feedbackEl.innerHTML = `
        <div>
          <strong>🎉 判斷精準！${currentLaw.lawPrefix}${currentLaw.article}【${currentLaw.crime}】(+${gained} 分)</strong>
          <div class="fb-detail">⚖️ 實務考點：${kpText}</div>
        </div>
        <button class="btn-primary btn-sm" id="btn-quiz-next">下一題 →</button>
      `;
    } else {
      btnEl.classList.add("wrong");
      state.quizCombo = 0;
      if (!state.quizMissed.some((m) => m.id === currentLaw.id)) {
        state.quizMissed.push(currentLaw);
        state.starredIds.add(currentLaw.id);
        saveProgress();
        updateStatsUI();
      }
      feedbackEl.className = "feedback-banner error";
      feedbackEl.innerHTML = `
        <div>
          <strong>❌ 正確條文：${currentLaw.lawPrefix}${currentLaw.article}【${currentLaw.crime}】</strong>
          <div class="fb-detail">⚖️ 實務考點：${kpText}</div>
        </div>
        <button class="btn-primary btn-sm" id="btn-quiz-next">下一題 →</button>
      `;
    }

    document.getElementById("quiz-score").textContent = state.quizScore;
    document.getElementById("btn-quiz-next").onclick = () => {
      state.quizIndex += 1;
      renderQuizQuestion();
    };
  }

  // ========================================================================
  // 模式二：條號＆核心要件克漏字 (Blank)
  // ========================================================================
  function startBlank() {
    const pool = getActiveLaws();
    if (pool.length === 0) return;
    state.blankList = shuffle(pool);
    state.blankIndex = 0;
    state.blankScore = 0;
    state.blankStreak = 0;
    state.blankCorrectCount = 0;
    state.blankMissed = [];
    switchView("blank");
    renderBlankQuestion();
  }

  function renderBlankQuestion() {
    const total = state.blankList.length;
    if (state.blankIndex >= total) {
      showResult("blank", state.blankScore, Math.round((state.blankCorrectCount / total) * 100), state.blankMissed);
      return;
    }

    state.blankLocked = false;
    const current = state.blankList[state.blankIndex];

    document.getElementById("blank-progress-text").textContent = `第 ${state.blankIndex + 1} / ${total} 題`;
    document.getElementById("blank-streak-text").textContent = `連續答對：${state.blankStreak}`;
    document.getElementById("blank-progress-bar").style.width = `${(state.blankIndex / total) * 100}%`;
    document.getElementById("blank-score").textContent = state.blankScore;

    document.getElementById("blank-chapter").textContent = `${current.part} · ${current.chapter}`;
    document.getElementById("blank-pros").textContent = current.crime;

    const starBtn = document.getElementById("blank-star");
    const isStar = state.starredIds.has(current.id);
    starBtn.textContent = isStar ? "★" : "☆";
    starBtn.classList.toggle("starred", isStar);
    starBtn.onclick = () => {
      toggleStar(current.id);
      const nowStar = state.starredIds.has(current.id);
      starBtn.textContent = nowStar ? "★" : "☆";
      starBtn.classList.toggle("starred", nowStar);
    };

    const subjectPool = getSubjectLaws();
    const askArticle = Math.random() < 0.45 || !current.text.includes(current.blankKeyword);
    const sentenceEl = document.getElementById("blank-sentence");
    const promptEl = document.getElementById("blank-prompt-label");
    let correctAnswer = "";
    let optionStrings = [];

    if (askArticle) {
      promptEl.textContent = `請選出【${current.crime}】所屬的正確${current.lawPrefix}條號：`;
      sentenceEl.innerHTML = `${current.lawPrefix} <span class="blank-slot-highlight">第 ？ 條</span>（${current.crime}）：${current.text}`;
      correctAnswer = current.article;

      const otherArticles = shuffle(subjectPool.filter((l) => l.article !== current.article))
        .slice(0, 3)
        .map((l) => l.article);
      optionStrings = shuffle([correctAnswer, ...otherArticles]);
    } else {
      promptEl.textContent = `請選出${current.lawPrefix}${current.article}【${current.crime}】條文中的關鍵要件：`;
      const masked = current.text.replace(
        current.blankKeyword,
        `<span class="blank-slot-highlight">（ ？ ）</span>`
      );
      sentenceEl.innerHTML = masked;
      correctAnswer = current.blankKeyword;

      const otherKeywords = shuffle(
        [...new Set(subjectPool.map((l) => l.blankKeyword).filter((k) => k && k !== correctAnswer))]
      ).slice(0, 3);
      optionStrings = shuffle([correctAnswer, ...otherKeywords]);
    }

    const optionsEl = document.getElementById("blank-options");
    const feedbackEl = document.getElementById("blank-feedback");
    feedbackEl.className = "feedback-banner hidden";
    optionsEl.innerHTML = "";

    optionStrings.forEach((optText) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.textContent = optText;
      btn.onclick = () => handleBlankAnswer(btn, optText, correctAnswer, current);
      optionsEl.appendChild(btn);
    });
  }

  function handleBlankAnswer(btnEl, selectedText, correctAnswer, currentLaw) {
    if (state.blankLocked) return;
    state.blankLocked = true;

    document.querySelectorAll("#blank-options .option-btn").forEach((b) => {
      b.disabled = true;
      if (b.textContent === correctAnswer) b.classList.add("correct");
    });

    const feedbackEl = document.getElementById("blank-feedback");
    if (selectedText === correctAnswer) {
      state.blankStreak += 1;
      state.blankCorrectCount += 1;
      const gained = 15;
      state.blankScore += gained;
      addXP(gained);

      feedbackEl.className = "feedback-banner success";
      feedbackEl.innerHTML = `
        <div>
          <strong>✍️ 填空完全正確！【${correctAnswer}】(+${gained} 分)</strong>
          <div class="fb-detail">完整條號：${currentLaw.lawPrefix}${currentLaw.article} ${currentLaw.crime}</div>
        </div>
        <button class="btn-primary btn-sm" id="btn-blank-next">下一題 →</button>
      `;
    } else {
      btnEl.classList.add("wrong");
      state.blankStreak = 0;
      if (!state.blankMissed.some((m) => m.id === currentLaw.id)) {
        state.blankMissed.push(currentLaw);
        state.starredIds.add(currentLaw.id);
        saveProgress();
        updateStatsUI();
      }
      feedbackEl.className = "feedback-banner error";
      feedbackEl.innerHTML = `
        <div>
          <strong>❌ 正確答案是：【${correctAnswer}】</strong>
          <div class="fb-detail">${currentLaw.lawPrefix}${currentLaw.article} ${currentLaw.crime}：${currentLaw.keyPoints.join("、")}</div>
        </div>
        <button class="btn-primary btn-sm" id="btn-blank-next">下一題 →</button>
      `;
    }

    document.getElementById("blank-score").textContent = state.blankScore;
    document.getElementById("btn-blank-next").onclick = () => {
      state.blankIndex += 1;
      renderBlankQuestion();
    };
  }

  // ========================================================================
  // 模式三：配對挑戰 (Match)
  // ========================================================================
  function startMatch() {
    const pool = shuffle(getActiveLaws()).slice(0, 6);
    if (pool.length === 0) return;
    state.matchTotalPairs = pool.length;
    state.matchMatchedPairs = 0;
    state.matchSelected = null;
    switchView("match");

    document.getElementById("match-pairs-count").textContent = `0 / ${state.matchTotalPairs}`;
    state.matchStartTime = performance.now();
    state.matchTimerId = setInterval(() => {
      const elapsed = ((performance.now() - state.matchStartTime) / 1000).toFixed(1);
      document.getElementById("match-timer").textContent = elapsed;
    }, 100);

    const cards = [];
    pool.forEach((item) => {
      cards.push({
        uid: `${item.id}-c`,
        lawObj: item,
        type: "crime",
        html: `${item.article}<br/>${item.crime}`
      });
      cards.push({
        uid: `${item.id}-i`,
        lawObj: item,
        type: "info",
        html: `【${item.prosecution}】<br/>${item.penalty}`
      });
    });

    const boardEl = document.getElementById("match-board");
    boardEl.innerHTML = "";

    shuffle(cards).forEach((card) => {
      const el = document.createElement("div");
      el.className = `match-card type-${card.type}`;
      el.innerHTML = card.html;
      el.onclick = () => handleMatchCardClick(el, card);
      boardEl.appendChild(el);
    });
  }

  function handleMatchCardClick(el, card) {
    if (el.classList.contains("matched") || el.classList.contains("selected")) return;

    if (!state.matchSelected) {
      state.matchSelected = { el, card };
      el.classList.add("selected");
      return;
    }

    const first = state.matchSelected;
    state.matchSelected = null;

    if (first.card.lawObj.id === card.lawObj.id && first.card.type !== card.type) {
      first.el.classList.remove("selected");
      first.el.classList.add("matched");
      el.classList.add("matched");
      state.matchMatchedPairs += 1;
      document.getElementById("match-pairs-count").textContent = `${state.matchMatchedPairs} / ${state.matchTotalPairs}`;

      if (state.matchMatchedPairs === state.matchTotalPairs) {
        const finalSec = ((performance.now() - state.matchStartTime) / 1000).toFixed(1);
        clearInterval(state.matchTimerId);
        state.matchTimerId = null;
        const gained = Math.max(30, Math.round(120 - Number(finalSec) * 1.2));
        addXP(gained);
        setTimeout(() => {
          showResult("match", gained, `${finalSec} 秒通關`, []);
        }, 400);
      }
    } else {
      first.el.classList.remove("selected");
      first.el.classList.add("wrong-flash");
      el.classList.add("wrong-flash");
      setTimeout(() => {
        first.el.classList.remove("wrong-flash");
        el.classList.remove("wrong-flash");
      }, 420);
    }
  }

  // ========================================================================
  // 模式四：隨身法典＆3D記憶卡 (Study)
  // ========================================================================
  function startStudy() {
    switchView("study");
    state.fcIndex = 0;
    state.fcFlipped = false;
    renderFlashcard();
    renderLawTable("");
  }

  function renderFlashcard() {
    const laws = getActiveLaws();
    if (laws.length === 0) return;
    if (state.fcIndex >= laws.length) state.fcIndex = 0;
    if (state.fcIndex < 0) state.fcIndex = laws.length - 1;

    const current = laws[state.fcIndex];
    const cardEl = document.getElementById("flashcard");
    state.fcFlipped = false;
    cardEl.classList.remove("flipped");

    document.getElementById("fc-chapter").textContent = `${current.part} · ${current.chapter}`;
    document.getElementById("fc-article").textContent = `${current.lawPrefix}${current.article}`;
    document.getElementById("fc-crime").textContent = current.crime;
    document.getElementById("fc-pros").textContent = current.prosecution;

    document.getElementById("fc-back-title").textContent = `${current.article} · ${current.crime}`;
    document.getElementById("fc-penalty").textContent = current.penalty;
    document.getElementById("fc-text").textContent = current.text;
    document.getElementById("fc-keypoints").innerHTML = current.keyPoints
      .map((kp) => `<span>✓ ${kp}</span>`)
      .join("");
    document.getElementById("fc-counter").textContent = `${state.fcIndex + 1} / ${laws.length}`;

    const starBtn = document.getElementById("fc-star");
    const isStar = state.starredIds.has(current.id);
    starBtn.textContent = isStar ? "★" : "☆";
    starBtn.classList.toggle("starred", isStar);

    starBtn.onclick = (e) => {
      e.stopPropagation();
      toggleStar(current.id);
      renderFlashcard();
      renderLawTable(document.getElementById("study-search").value);
    };
  }

  function renderLawTable(keyword) {
    const q = keyword.trim().toLowerCase();
    const subjectPool = getSubjectLaws();
    const list = q
      ? subjectPool.filter(
          (l) =>
            l.article.toLowerCase().includes(q) ||
            l.crime.toLowerCase().includes(q) ||
            l.text.toLowerCase().includes(q) ||
            l.chapter.toLowerCase().includes(q) ||
            l.keyPoints.some((kp) => kp.toLowerCase().includes(q))
        )
      : getActiveLaws();

    const tbody = document.getElementById("study-table-body");
    tbody.innerHTML = list
      .map((item) => {
        const isStar = state.starredIds.has(item.id);
        return `
          <tr>
            <td>
              <button class="btn-star-toggle ${isStar ? "starred" : ""}" style="width:32px;height:32px;font-size:1rem;margin:0" data-star-id="${item.id}">
                ${isStar ? "★" : "☆"}
              </button>
            </td>
            <td class="table-article">${item.article}</td>
            <td class="table-crime">${item.crime}</td>
            <td>${item.prosecution}</td>
            <td>
              <div>${item.text}</div>
              <div class="table-kp">⚖️ ${item.keyPoints.join(" ｜ ")}</div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("[data-star-id]").forEach((btn) => {
      btn.onclick = () => {
        toggleStar(btn.dataset.starId);
        renderLawTable(keyword);
        renderFlashcard();
      };
    });
  }

  // ========================================================================
  // 結算畫面
  // ========================================================================
  function showResult(mode, score, metricText, missedLaws) {
    switchView("result");
    document.getElementById("res-score").textContent = `+${score}`;
    document.getElementById("res-accuracy").textContent =
      typeof metricText === "number" ? `${metricText}%` : metricText;
    document.getElementById("res-missed").textContent = `${missedLaws.length} 條`;

    const missedBox = document.getElementById("res-missed-box");
    const missedTags = document.getElementById("res-missed-tags");
    if (missedLaws.length > 0) {
      missedBox.classList.remove("hidden");
      missedTags.innerHTML = missedLaws.map((l) => `<span>${l.article} ${l.crime}</span>`).join("");
    } else {
      missedBox.classList.add("hidden");
    }

    document.getElementById("btn-play-again").onclick = () => {
      if (mode === "quiz") startQuiz();
      else if (mode === "blank") startBlank();
      else if (mode === "match") startMatch();
    };
  }

  function bindEvents() {
    document.getElementById("btn-home").addEventListener("click", () => switchView("lobby"));
    document.querySelectorAll("[data-back]").forEach((btn) => {
      btn.addEventListener("click", () => switchView("lobby"));
    });

    // 雙科切換按鈕
    document.querySelectorAll(".subject-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchSubject(btn.dataset.subject);
      });
    });

    // 易錯條文切換
    document.getElementById("btn-starred-mode").addEventListener("click", () => {
      const subjectStarredCount = getSubjectLaws().filter((l) => state.starredIds.has(l.id)).length;
      if (!state.starredOnly && subjectStarredCount === 0) {
        alert(`目前【${SUBJECT_META[state.subject].name}】還沒有收藏任何易錯條文喔！在測驗或法條卡中點擊「☆」即可加入。`);
        return;
      }
      state.starredOnly = !state.starredOnly;
      updateStatsUI();
      refreshCurrentMode();
    });

    document.querySelectorAll(".mode-card").forEach((card) => {
      card.addEventListener("click", () => {
        const mode = card.dataset.mode;
        if (mode === "quiz") startQuiz();
        else if (mode === "blank") startBlank();
        else if (mode === "match") startMatch();
        else if (mode === "study") startStudy();
      });
    });

    document.getElementById("btn-match-restart").addEventListener("click", startMatch);

    document.querySelectorAll("[data-study-tab]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("[data-study-tab]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const targetPane = tab.dataset.studyTab;
        document.querySelectorAll(".study-pane").forEach((p) => p.classList.remove("active"));
        document.getElementById(`study-${targetPane}-pane`).classList.add("active");
      });
    });

    document.getElementById("flashcard").addEventListener("click", () => {
      state.fcFlipped = !state.fcFlipped;
      document.getElementById("flashcard").classList.toggle("flipped", state.fcFlipped);
    });

    document.getElementById("fc-prev").addEventListener("click", () => {
      state.fcIndex -= 1;
      renderFlashcard();
    });

    document.getElementById("fc-next").addEventListener("click", () => {
      state.fcIndex += 1;
      renderFlashcard();
    });

    document.getElementById("study-search").addEventListener("input", (e) => {
      renderLawTable(e.target.value);
    });
  }

  loadProgress();
  updateSubjectThemeAndBanner();
  populatePartAndChapterSelectors();
  bindEvents();
  updateStatsUI();
})();
