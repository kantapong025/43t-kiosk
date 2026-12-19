/* ==========================================================================
   COMPANY HERITAGE & INTERACTIVE TIMELINE CONTROLLER (BEFORE)
   - Native 1080×1920 -> 2× GPU-scaled to 2160×3840 (MagicPlayer 60FPS Safe)
   - Touch swipe left/right, interactive golden timeline, Deep-Dive archive
   - Auto-Tour museum showcase with idle auto-resume + Staff Editor
   ========================================================================== */

(function () {
  'use strict';

  const STAGE_W = 1080;
  const STAGE_H = 1920;
  const STORAGE_KEY = 'company_heritage_timeline_v1';
  const AUTO_TOUR_MS = 9500;
  const IDLE_RESUME_MS = 26000;

  /* DOM Elements */
  const stage = document.getElementById('stage');
  const autoTourBar = document.getElementById('autoTourBar');

  const companyInitials = document.getElementById('companyInitials');
  const companyEyebrow = document.getElementById('companyEyebrow');
  const companyName = document.getElementById('companyName');
  const companyTagline = document.getElementById('companyTagline');

  const btnAutoTour = document.getElementById('btnAutoTour');
  const autoTourLabel = document.getElementById('autoTourLabel');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnSettings = document.getElementById('btnSettings');

  const storyStage = document.getElementById('storyStage');
  const storyCard = document.getElementById('storyCard');
  const eraWatermark = document.getElementById('eraWatermark');
  const chapterBadge = document.getElementById('chapterBadge');
  const eraTag = document.getElementById('eraTag');
  const sceneArt = document.getElementById('sceneArt');
  const sceneYearChip = document.getElementById('sceneYearChip');
  const storyTitle = document.getElementById('storyTitle');
  const storySubtitle = document.getElementById('storySubtitle');
  const storySummary = document.getElementById('storySummary');
  const eraMetrics = document.getElementById('eraMetrics');
  const founderQuoteText = document.getElementById('founderQuoteText');

  const btnPrevEra = document.getElementById('btnPrevEra');
  const btnNextEra = document.getElementById('btnNextEra');
  const btnDeepDive = document.getElementById('btnDeepDive');

  const timelineLineFill = document.getElementById('timelineLineFill');
  const timelineNodes = document.getElementById('timelineNodes');

  /* Deep-Dive Archive Modal */
  const deepDiveModal = document.getElementById('deepDiveModal');
  const btnCloseArchive = document.getElementById('btnCloseArchive');
  const btnArchiveClose = document.getElementById('btnArchiveClose');
  const btnArchivePrev = document.getElementById('btnArchivePrev');
  const btnArchiveNext = document.getElementById('btnArchiveNext');
  const archiveYear = document.getElementById('archiveYear');
  const archiveTitle = document.getElementById('archiveTitle');
  const archiveStoryFull = document.getElementById('archiveStoryFull');
  const archiveMilestones = document.getElementById('archiveMilestones');
  const archiveQuote = document.getElementById('archiveQuote');
  const archiveQuoteAuthor = document.getElementById('archiveQuoteAuthor');

  /* Staff Editor Modal */
  const settingsModal = document.getElementById('settingsModal');
  const btnCloseSettings = document.getElementById('btnCloseSettings');
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  const btnResetHistory = document.getElementById('btnResetHistory');
  const editingEraLabel = document.getElementById('editingEraLabel');
  const inputCompanyName = document.getElementById('inputCompanyName');
  const inputCompanyEyebrow = document.getElementById('inputCompanyEyebrow');
  const inputCompanyTagline = document.getElementById('inputCompanyTagline');
  const inputEraYear = document.getElementById('inputEraYear');
  const inputEraTitle = document.getElementById('inputEraTitle');
  const inputEraSummary = document.getElementById('inputEraSummary');
  const inputEraFullStory = document.getElementById('inputEraFullStory');

  /* State */
  let stateData = loadStateData();
  let currentIndex = 0;
  let autoTourEnabled = true;
  let autoTourTimer = null;
  let idleResumeTimer = null;
  let isTransitioning = false;

  /* ========================================================================
     1. STAGE AUTO-SCALING & PERSISTENCE
     ======================================================================== */
  function updateStageScale() {
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    stage.style.transform = `scale(${scale})`;
  }

  function cloneDefaults() {
    return {
      profile: { ...window.DEFAULT_COMPANY_PROFILE },
      eras: window.DEFAULT_HISTORY_ERAS.map((e) => ({
        ...e,
        milestones: e.milestones.slice(),
        metrics: e.metrics.map((m) => ({ ...m }))
      }))
    };
  }

  function loadStateData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.profile || !Array.isArray(parsed.eras) || parsed.eras.length === 0) {
        return cloneDefaults();
      }
      return parsed;
    } catch (e) {
      return cloneDefaults();
    }
  }

  function saveStateData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateData));
    } catch (e) {}
  }

  /* ========================================================================
     2. RENDER COMPANY HEADER, TIMELINE & ERA SHOWCASE
     ======================================================================== */
  function renderProfileHeader() {
    const p = stateData.profile;
    companyName.textContent = p.name;
    companyEyebrow.textContent = p.eyebrow;
    companyTagline.textContent = p.tagline;
    const firstChar = (p.name || 'E').trim().charAt(0).toUpperCase();
    companyInitials.textContent = firstChar || 'E';
  }

  function renderTimelineNodes() {
    timelineNodes.innerHTML = '';
    const eras = stateData.eras;

    eras.forEach((era, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tnode';
      if (idx < currentIndex) btn.classList.add('passed');
      if (idx === currentIndex) btn.classList.add('active');
      btn.innerHTML = `
        <span class="tnode-dot"></span>
        <span class="tnode-year">${era.year}</span>
        <span class="tnode-sub">${era.tag}</span>
      `;
      btn.addEventListener('click', () => {
        handleManualInteraction();
        const dir = idx >= currentIndex ? 'next' : 'prev';
        selectEra(idx, dir);
      });
      timelineNodes.appendChild(btn);
    });

    const pct = eras.length > 1 ? (currentIndex / (eras.length - 1)) * 100 : 100;
    timelineLineFill.style.width = `calc((100% - 112px) * ${(pct / 100).toFixed(4)})`;
  }

  function applyEraContent(era) {
    eraWatermark.textContent = era.year;
    chapterBadge.textContent = era.chapter;
    eraTag.textContent = era.tag;
    sceneArt.innerHTML = window.getEraArtworkSVG(era.artType);
    sceneYearChip.textContent = `${era.thaiYear} • ${era.year}`;
    storyTitle.textContent = era.title;
    storySubtitle.textContent = era.subtitle;
    storySummary.textContent = era.summary;
    founderQuoteText.textContent = era.quote;

    eraMetrics.innerHTML = '';
    (era.metrics || []).forEach((m) => {
      const box = document.createElement('div');
      box.className = 'metric-box';
      box.innerHTML = `
        <strong class="metric-val">${m.value}</strong>
        <span class="metric-label">${m.label}</span>
      `;
      eraMetrics.appendChild(box);
    });

    renderTimelineNodes();
  }

  function selectEra(index, direction = 'next', instant = false) {
    const total = stateData.eras.length;
    const targetIdx = ((index % total) + total) % total;

    if (instant) {
      currentIndex = targetIdx;
      applyEraContent(stateData.eras[currentIndex]);
      restartAutoTourProgress();
      return;
    }

    if (isTransitioning || targetIdx === currentIndex) {
      restartAutoTourProgress();
      return;
    }

    isTransitioning = true;
    const outClass = direction === 'prev' ? 'is-switching-prev' : 'is-switching-next';
    storyCard.classList.add(outClass);

    setTimeout(() => {
      currentIndex = targetIdx;
      applyEraContent(stateData.eras[currentIndex]);
      storyCard.classList.remove(outClass);
      isTransitioning = false;
      restartAutoTourProgress();
    }, 220);
  }

  /* ========================================================================
     3. AUTO-TOUR SHOWCASE & IDLE RESUME
     ======================================================================== */
  function stopAutoTourTimer() {
    if (autoTourTimer) {
      clearTimeout(autoTourTimer);
      autoTourTimer = null;
    }
    autoTourBar.style.transition = 'none';
    autoTourBar.style.transform = 'scaleX(0)';
  }

  function updateAutoTourButton() {
    btnAutoTour.classList.toggle('active', autoTourEnabled);
    autoTourLabel.textContent = autoTourEnabled ? 'นำชมอัตโนมัติ' : 'หยุดชั่วคราว';
  }

  function isAnyModalOpen() {
    return deepDiveModal.classList.contains('open') || settingsModal.classList.contains('open');
  }

  function restartAutoTourProgress() {
    stopAutoTourTimer();
    if (!autoTourEnabled || isAnyModalOpen()) return;

    autoTourBar.style.transition = 'none';
    autoTourBar.style.transform = 'scaleX(0)';
    void autoTourBar.offsetWidth;
    autoTourBar.style.transition = `transform ${AUTO_TOUR_MS}ms linear`;
    autoTourBar.style.transform = 'scaleX(1)';

    autoTourTimer = setTimeout(() => {
      if (autoTourEnabled && !isAnyModalOpen()) {
        selectEra(currentIndex + 1, 'next');
      }
    }, AUTO_TOUR_MS);
  }

  function handleManualInteraction() {
    if (idleResumeTimer) clearTimeout(idleResumeTimer);
    if (autoTourEnabled) {
      restartAutoTourProgress();
    } else {
      // If user paused manually or is reading, auto-resume after idle period for next lobby visitor
      idleResumeTimer = setTimeout(() => {
        closeAllModals();
        autoTourEnabled = true;
        updateAutoTourButton();
        restartAutoTourProgress();
      }, IDLE_RESUME_MS);
    }
  }

  /* ========================================================================
     4. DEEP-DIVE ARCHIVAL MODAL & STAFF EDITOR
     ======================================================================== */
  function populateDeepDive() {
    const era = stateData.eras[currentIndex];
    archiveYear.textContent = `${era.year} • ${era.thaiYear} • ${era.tag}`;
    archiveTitle.textContent = era.title;
    archiveStoryFull.textContent = era.fullStory;
    archiveQuote.textContent = `“${era.quote}”`;
    archiveQuoteAuthor.textContent = era.quoteAuthor || '— คณะผู้ก่อตั้ง';

    archiveMilestones.innerHTML = '';
    (era.milestones || []).forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      archiveMilestones.appendChild(li);
    });
  }

  function openDeepDive() {
    closeAllModals();
    stopAutoTourTimer();
    populateDeepDive();
    deepDiveModal.classList.add('open');
    deepDiveModal.setAttribute('aria-hidden', 'false');
    scheduleModalIdleClose();
  }

  function openSettings() {
    closeAllModals();
    stopAutoTourTimer();
    const era = stateData.eras[currentIndex];
    inputCompanyName.value = stateData.profile.name;
    inputCompanyEyebrow.value = stateData.profile.eyebrow;
    inputCompanyTagline.value = stateData.profile.tagline;

    editingEraLabel.textContent = `แก้ไขเนื้อหาของยุคที่เลือกอยู่ (${era.year} — ${era.chapter}):`;
    inputEraYear.value = era.year;
    inputEraTitle.value = era.title;
    inputEraSummary.value = era.summary;
    inputEraFullStory.value = era.fullStory;

    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
  }

  function closeAllModals() {
    deepDiveModal.classList.remove('open');
    deepDiveModal.setAttribute('aria-hidden', 'true');
    settingsModal.classList.remove('open');
    settingsModal.setAttribute('aria-hidden', 'true');
    if (idleResumeTimer) clearTimeout(idleResumeTimer);
    restartAutoTourProgress();
  }

  function scheduleModalIdleClose() {
    if (idleResumeTimer) clearTimeout(idleResumeTimer);
    idleResumeTimer = setTimeout(() => {
      closeAllModals();
    }, 45000);
  }

  /* ========================================================================
     5. TOUCH SWIPE NAVIGATION ON STORY STAGE
     ======================================================================== */
  let swipeStartX = 0;
  let swipeStartY = 0;
  let isSwiping = false;

  storyStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    isSwiping = true;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
  });

  storyStage.addEventListener('pointerup', (e) => {
    if (!isSwiping) return;
    isSwiping = false;
    const dx = e.clientX - swipeStartX;
    const dy = e.clientY - swipeStartY;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      handleManualInteraction();
      if (dx < 0) {
        selectEra(currentIndex + 1, 'next');
      } else {
        selectEra(currentIndex - 1, 'prev');
      }
    }
  });

  storyStage.addEventListener('pointercancel', () => {
    isSwiping = false;
  });

  /* ========================================================================
     6. BUTTON CONTROLS & EVENTS
     ======================================================================== */
  btnPrevEra.addEventListener('click', () => {
    handleManualInteraction();
    selectEra(currentIndex - 1, 'prev');
  });

  btnNextEra.addEventListener('click', () => {
    handleManualInteraction();
    selectEra(currentIndex + 1, 'next');
  });

  btnDeepDive.addEventListener('click', openDeepDive);
  btnCloseArchive.addEventListener('click', closeAllModals);
  btnArchiveClose.addEventListener('click', closeAllModals);

  btnArchivePrev.addEventListener('click', () => {
    selectEra(currentIndex - 1, 'prev', true);
    stopAutoTourTimer();
    populateDeepDive();
    scheduleModalIdleClose();
  });

  btnArchiveNext.addEventListener('click', () => {
    selectEra(currentIndex + 1, 'next', true);
    stopAutoTourTimer();
    populateDeepDive();
    scheduleModalIdleClose();
  });

  btnAutoTour.addEventListener('click', () => {
    autoTourEnabled = !autoTourEnabled;
    updateAutoTourButton();
    if (autoTourEnabled) {
      restartAutoTourProgress();
    } else {
      stopAutoTourTimer();
      handleManualInteraction();
    }
  });

  btnSettings.addEventListener('click', openSettings);
  btnCloseSettings.addEventListener('click', closeAllModals);

  btnSaveSettings.addEventListener('click', () => {
    stateData.profile.name = inputCompanyName.value.trim() || window.DEFAULT_COMPANY_PROFILE.name;
    stateData.profile.eyebrow = inputCompanyEyebrow.value.trim() || window.DEFAULT_COMPANY_PROFILE.eyebrow;
    stateData.profile.tagline = inputCompanyTagline.value.trim() || window.DEFAULT_COMPANY_PROFILE.tagline;

    const era = stateData.eras[currentIndex];
    era.year = inputEraYear.value.trim() || era.year;
    era.title = inputEraTitle.value.trim() || era.title;
    era.summary = inputEraSummary.value.trim() || era.summary;
    era.fullStory = inputEraFullStory.value.trim() || era.fullStory;

    saveStateData();
    renderProfileHeader();
    applyEraContent(era);
    closeAllModals();
  });

  btnResetHistory.addEventListener('click', () => {
    stateData = cloneDefaults();
    saveStateData();
    renderProfileHeader();
    selectEra(0, 'next', true);
    closeAllModals();
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  [deepDiveModal, settingsModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAllModals();
    });
  });

  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input') && !e.target.closest('textarea')) {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (isAnyModalOpen()) {
      if (e.key === 'Escape') closeAllModals();
      return;
    }
    if (e.key === 'ArrowRight') selectEra(currentIndex + 1, 'next');
    if (e.key === 'ArrowLeft') selectEra(currentIndex - 1, 'prev');
  });

  let resizeRaf = 0;
  function scheduleStageScale() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      updateStageScale();
    });
  }

  window.addEventListener('resize', scheduleStageScale, { passive: true });
  window.addEventListener('orientationchange', scheduleStageScale, { passive: true });

  /* ========================================================================
     INITIALIZE HERITAGE KIOSK
     ======================================================================== */
  updateStageScale();
  renderProfileHeader();
  updateAutoTourButton();
  selectEra(0, 'next', true);
})();
