/* ==========================================================================
   NEW YEAR SKY LANTERN WISHING WALL CONTROLLER (CHROMLONG)
   - Native 1080×1920 stage -> exact 2× GPU scale to 2160×3840
   - Smooth touch handwriting pad + Undo + Stickers + Quick New Year Presets
   - Tap any floating lantern to read & send hearts + localStorage persistence
   ========================================================================== */

(function () {
  'use strict';

  const STAGE_W = 1080;
  const STAGE_H = 1920;
  const STORAGE_WISHES_KEY = 'ny_lantern_wall_wishes_v1';
  const STORAGE_SETTINGS_KEY = 'ny_lantern_wall_settings_v1';
  const MAX_SAVED_CUSTOM_WISHES = 24;

  const DEFAULT_SETTINGS = {
    mainTitle: 'Happy New Year 2027',
    eventSub: 'NEW YEAR WISHING WALL'
  };

  /* Warm Seeded New Year Wishes so the night sky glows immediately */
  const SEED_WISHES = [
    { id: 'seed-1', color: 'gold',    text: 'สวัสดีปีใหม่ 2027 ขอให้รวยๆ เฮงๆ ตลอดปี!', hearts: 12, createdAt: Date.now() - 3600000 },
    { id: 'seed-2', color: 'crimson', text: 'ขอให้ครอบครัวแข็งแรง มีความสุขทุกวัน ❤️', hearts: 18, createdAt: Date.now() - 3100000 },
    { id: 'seed-3', color: 'rose',    text: 'ปีนี้ขอให้เจอแต่คนใจดีและเรื่องดีๆ ✨', hearts: 9, createdAt: Date.now() - 2700000 },
    { id: 'seed-4', color: 'gold',    text: 'การงานก้าวหน้า เงินทองไหลมาเทมา 💰', hearts: 15, createdAt: Date.now() - 2200000 },
    { id: 'seed-5', color: 'violet',  text: 'ขอให้สมหวังในทุกความฝันที่ตั้งใจ 🌟', hearts: 11, createdAt: Date.now() - 1800000 },
    { id: 'seed-6', color: 'gold',    text: 'สุขภาพแข็งแรง ไร้โรคภัย ยิ้มได้ทุกวัน 🍀', hearts: 14, createdAt: Date.now() - 1400000 },
    { id: 'seed-7', color: 'crimson', text: 'Happy New Year! ขอให้ปีนี้เป็นปีที่ดีที่สุด 🎆', hearts: 21, createdAt: Date.now() - 900000 },
    { id: 'seed-8', color: 'rose',    text: 'เดินทางปลอดภัย มีแต่เรื่องน่าประทับใจ 🎉', hearts: 7, createdAt: Date.now() - 600000 },
    { id: 'seed-9', color: 'gold',    text: 'คิดสิ่งใดขอให้สมปรารถนาทุกประการ ✨', hearts: 16, createdAt: Date.now() - 400000 },
    { id: 'seed-10', color: 'violet', text: 'ขอให้หัวใจเบาสบายและเต็มไปด้วยพลังบวก 🥂', hearts: 10, createdAt: Date.now() - 200000 }
  ];

  const COLOR_NAMES = {
    gold: '🏮 โคมทองอำพัน',
    crimson: '🏮 โคมแดงมงคล',
    rose: '🏮 โคมชมพูซากุระ',
    violet: '🏮 โคมม่วงราตรี'
  };

  /* DOM Elements */
  const stage = document.getElementById('stage');
  const skyCanvas = document.getElementById('skyCanvas');
  const mainTitleEl = document.getElementById('mainTitle');
  const eventSubtitleEl = document.getElementById('eventSubtitle');
  const lanternCountEl = document.getElementById('lanternCount');
  const launchToast = document.getElementById('launchToast');
  const launchToastText = document.getElementById('launchToastText');

  const btnSound = document.getElementById('btnSound');
  const iconSoundOn = document.getElementById('iconSoundOn');
  const iconSoundOff = document.getElementById('iconSoundOff');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnSettings = document.getElementById('btnSettings');
  const btnOpenComposer = document.getElementById('btnOpenComposer');

  /* Composer Elements */
  const composerModal = document.getElementById('composerModal');
  const btnCloseComposer = document.getElementById('btnCloseComposer');
  const btnCancelComposer = document.getElementById('btnCancelComposer');
  const btnLaunchLantern = document.getElementById('btnLaunchLantern');
  const lanternColorGroup = document.getElementById('lanternColorGroup');
  const padFrame = document.getElementById('padFrame');
  const padWatermark = document.getElementById('padWatermark');
  const drawCanvas = document.getElementById('drawCanvas');
  const drawCtx = drawCanvas.getContext('2d');
  const inkPalette = document.getElementById('inkPalette');
  const brushSizes = document.getElementById('brushSizes');
  const btnUndo = document.getElementById('btnUndo');
  const btnClearPad = document.getElementById('btnClearPad');
  const presetWishesRow = document.getElementById('presetWishesRow');
  const stickerRow = document.getElementById('stickerRow');
  const inputWishNote = document.getElementById('inputWishNote');

  /* Inspector Elements */
  const inspectModal = document.getElementById('inspectModal');
  const btnCloseInspect = document.getElementById('btnCloseInspect');
  const inspectBadge = document.getElementById('inspectBadge');
  const inspectImg = document.getElementById('inspectImg');
  const inspectText = document.getElementById('inspectText');
  const inspectMeta = document.getElementById('inspectMeta');
  const btnCheerLantern = document.getElementById('btnCheerLantern');
  const inspectHearts = document.getElementById('inspectHearts');

  /* Settings Elements */
  const settingsModal = document.getElementById('settingsModal');
  const btnCloseSettings = document.getElementById('btnCloseSettings');
  const btnCancelSettings = document.getElementById('btnCancelSettings');
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  const btnClearAllLanterns = document.getElementById('btnClearAllLanterns');
  const inputMainTitle = document.getElementById('inputMainTitle');
  const inputEventSub = document.getElementById('inputEventSub');

  /* State */
  let settings = loadSettings();
  let customWishes = loadCustomWishes();
  let selectedLanternColor = 'gold';
  let brushColor = '#24150E';
  let brushSize = 10;
  let isDrawing = false;
  let hasDrawnAnything = false;
  let lastPt = null;
  let midPt = null;
  let undoStack = [];
  let stickerCursor = 0;
  let inspectingWish = null;
  let toastTimer = null;
  let modalIdleTimer = null;

  /* Sky Engine */
  const sky = new window.SkyLanternEngine(skyCanvas);

  /* ========================================================================
     1. STAGE SCALING & STORAGE
     ======================================================================== */
  function updateStageScale() {
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    stage.style.transform = `scale(${scale})`;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const p = JSON.parse(raw);
      return {
        mainTitle: (p.mainTitle && p.mainTitle.trim()) || DEFAULT_SETTINGS.mainTitle,
        eventSub: (p.eventSub && p.eventSub.trim()) || DEFAULT_SETTINGS.eventSub
      };
    } catch (e) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  function loadCustomWishes() {
    try {
      const raw = localStorage.getItem(STORAGE_WISHES_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomWishes() {
    try {
      const trimmed = customWishes.slice(-MAX_SAVED_CUSTOM_WISHES);
      customWishes = trimmed;
      localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(customWishes));
    } catch (e) {
      // If storage is tight, trim older drawings
      try {
        customWishes = customWishes.slice(-10);
        localStorage.setItem(STORAGE_WISHES_KEY, JSON.stringify(customWishes));
      } catch (e2) {}
    }
  }

  function applySettingsToUI() {
    mainTitleEl.textContent = settings.mainTitle;
    eventSubtitleEl.textContent = settings.eventSub;
  }

  function updateCounter() {
    lanternCountEl.textContent = String(SEED_WISHES.length + customWishes.length);
  }

  function populateSkyFromStorage() {
    sky.clearLanterns();
    SEED_WISHES.forEach((w) => sky.addLantern(w, { launch: false }));
    customWishes.forEach((w) => sky.addLantern(w, { launch: false }));
    updateCounter();
  }

  function showToast(msg) {
    launchToastText.textContent = msg;
    launchToast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      launchToast.classList.remove('show');
    }, 3600);
  }

  /* ========================================================================
     2. SMOOTH FINGER DRAWING PAD + UNDO + STAMPS
     ======================================================================== */
  function getDrawCoords(e) {
    const rect = drawCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * drawCanvas.width,
      y: ((e.clientY - rect.top) / rect.height) * drawCanvas.height
    };
  }

  function pushUndoSnapshot() {
    if (undoStack.length >= 18) undoStack.shift();
    undoStack.push(drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height));
  }

  function setHasContent(flag) {
    hasDrawnAnything = flag;
    padWatermark.classList.toggle('hidden-wm', flag);
  }

  function clearDrawingPad() {
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    undoStack = [];
    stickerCursor = 0;
    setHasContent(false);
  }

  function undoDrawing() {
    if (undoStack.length === 0) {
      clearDrawingPad();
      return;
    }
    const prev = undoStack.pop();
    drawCtx.putImageData(prev, 0, 0);
    if (undoStack.length === 0) {
      // Check if canvas is completely empty
      setHasContent(false);
    }
  }

  function stampPresetWish(text) {
    pushUndoSnapshot();
    setHasContent(true);
    window.nyAudio.playSticker();

    drawCtx.save();
    drawCtx.fillStyle = brushColor;
    drawCtx.font = '700 44px Prompt, Sarabun, sans-serif';
    drawCtx.textAlign = 'center';
    drawCtx.textBaseline = 'middle';

    // Word-wrap nicely across 2 lines if long
    const maxW = drawCanvas.width - 110;
    if (drawCtx.measureText(text).width <= maxW) {
      drawCtx.fillText(text, drawCanvas.width * 0.5, drawCanvas.height * 0.48);
    } else {
      const mid = Math.ceil(text.length / 2);
      let splitIdx = text.lastIndexOf(' ', mid + 4);
      if (splitIdx < 4) splitIdx = mid;
      const line1 = text.slice(0, splitIdx).trim();
      const line2 = text.slice(splitIdx).trim();
      drawCtx.fillText(line1, drawCanvas.width * 0.5, drawCanvas.height * 0.42);
      drawCtx.fillText(line2, drawCanvas.width * 0.5, drawCanvas.height * 0.56);
    }
    drawCtx.restore();
    resetModalIdleTimer();
  }

  function stampSticker(emoji) {
    pushUndoSnapshot();
    setHasContent(true);
    window.nyAudio.playSticker();

    const spots = [
      [130, 120], [710, 120], [130, 440], [710, 440],
      [420, 105], [420, 455], [250, 200], [590, 200]
    ];
    const [sx, sy] = spots[stickerCursor % spots.length];
    stickerCursor++;

    drawCtx.save();
    drawCtx.font = '68px sans-serif';
    drawCtx.textAlign = 'center';
    drawCtx.textBaseline = 'middle';
    drawCtx.fillText(emoji, sx + (Math.random() - 0.5) * 28, sy + (Math.random() - 0.5) * 24);
    drawCtx.restore();
    resetModalIdleTimer();
  }

  drawCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    drawCanvas.setPointerCapture(e.pointerId);
    pushUndoSnapshot();
    setHasContent(true);
    resetModalIdleTimer();

    isDrawing = true;
    const pt = getDrawCoords(e);
    lastPt = pt;
    midPt = pt;

    // Immediate dot on tap
    drawCtx.fillStyle = brushColor;
    drawCtx.beginPath();
    drawCtx.arc(pt.x, pt.y, brushSize * 0.5, 0, Math.PI * 2);
    drawCtx.fill();
  });

  drawCanvas.addEventListener('pointermove', (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const pt = getDrawCoords(e);
    const newMid = {
      x: (lastPt.x + pt.x) * 0.5,
      y: (lastPt.y + pt.y) * 0.5
    };

    drawCtx.strokeStyle = brushColor;
    drawCtx.lineWidth = brushSize;
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';
    drawCtx.beginPath();
    drawCtx.moveTo(midPt.x, midPt.y);
    drawCtx.quadraticCurveTo(lastPt.x, lastPt.y, newMid.x, newMid.y);
    drawCtx.stroke();

    lastPt = pt;
    midPt = newMid;
  });

  function stopDrawing() {
    isDrawing = false;
    lastPt = null;
    midPt = null;
  }

  drawCanvas.addEventListener('pointerup', stopDrawing);
  drawCanvas.addEventListener('pointercancel', stopDrawing);

  /* Export compact crisp PNG of the drawing for lantern texture + storage */
  function exportCompactDrawing() {
    if (!hasDrawnAnything) return null;
    const out = document.createElement('canvas');
    out.width = 336;
    out.height = 224;
    const g = out.getContext('2d');
    g.drawImage(drawCanvas, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  }

  /* ========================================================================
     3. MODAL MANAGEMENT & IDLE AUTO-CLOSE
     ======================================================================== */
  function clearModalIdleTimer() {
    if (modalIdleTimer) {
      clearTimeout(modalIdleTimer);
      modalIdleTimer = null;
    }
  }

  function resetModalIdleTimer() {
    clearModalIdleTimer();
    modalIdleTimer = setTimeout(() => {
      closeAllModals();
    }, 50000); // 50s idle auto-return to floating night sky
  }

  function closeAllModals() {
    clearModalIdleTimer();
    composerModal.classList.remove('open');
    composerModal.setAttribute('aria-hidden', 'true');
    inspectModal.classList.remove('open');
    inspectModal.setAttribute('aria-hidden', 'true');
    settingsModal.classList.remove('open');
    settingsModal.setAttribute('aria-hidden', 'true');
    inspectingWish = null;
    sky.setPaused(false);
  }

  function openComposer() {
    closeAllModals();
    clearDrawingPad();
    inputWishNote.value = '';
    // Pause background sky while drawing for 0ms finger drawing latency on MagicPlayer
    sky.setPaused(true);
    composerModal.classList.add('open');
    composerModal.setAttribute('aria-hidden', 'false');
    window.nyAudio.playTap();
    resetModalIdleTimer();
  }

  function openInspector(wish) {
    if (!wish) return;
    closeAllModals();
    inspectingWish = wish;
    inspectBadge.textContent = COLOR_NAMES[wish.color] || COLOR_NAMES.gold;

    if (wish.drawingDataUrl) {
      inspectImg.src = wish.drawingDataUrl;
      inspectImg.classList.remove('hidden');
    } else {
      inspectImg.classList.add('hidden');
    }

    if (wish.text) {
      inspectText.textContent = wish.text;
      inspectText.classList.remove('hidden');
    } else {
      inspectText.classList.add('hidden');
    }

    const minsAgo = Math.max(1, Math.round((Date.now() - (wish.createdAt || Date.now())) / 60000));
    inspectMeta.textContent = minsAgo < 2
      ? '✨ ปล่อยขึ้นสู่ท้องฟ้าเมื่อสักครู่'
      : `✨ ปล่อยขึ้นสู่ท้องฟ้าเมื่อ ${minsAgo} นาทีที่แล้ว`;
    inspectHearts.textContent = String(wish.hearts || 0);

    inspectModal.classList.add('open');
    inspectModal.setAttribute('aria-hidden', 'false');
    window.nyAudio.playTap();
    resetModalIdleTimer();
  }

  function openSettings() {
    closeAllModals();
    inputMainTitle.value = settings.mainTitle;
    inputEventSub.value = settings.eventSub;
    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
  }

  /* ========================================================================
     4. LAUNCH LANTERN INTO NEW YEAR SKY
     ======================================================================== */
  function launchLantern() {
    const typedText = inputWishNote.value.trim();
    const drawingDataUrl = exportCompactDrawing();

    // Ensure every launched lantern carries a joyful New Year wish even if left blank
    const finalText = typedText || (drawingDataUrl ? '' : 'สวัสดีปีใหม่ 2027 ขอให้มีความสุขและสมหวังทุกประการ ✨');

    const newWish = {
      id: `wish-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      color: selectedLanternColor,
      text: finalText,
      drawingDataUrl: drawingDataUrl || null,
      hearts: 1,
      createdAt: Date.now()
    };

    customWishes.push(newWish);
    saveCustomWishes();
    updateCounter();

    closeAllModals();
    window.nyAudio.playLaunch();
    sky.addLantern(newWish, { launch: true });
    showToast('✨ โคมคำอธิษฐานปีใหม่ของคุณกำลังลอยขึ้นสู่ท้องฟ้าแล้ว!');
  }

  /* ========================================================================
     5. EVENT LISTENERS
     ======================================================================== */
  btnOpenComposer.addEventListener('click', openComposer);
  btnCloseComposer.addEventListener('click', closeAllModals);
  btnCancelComposer.addEventListener('click', closeAllModals);
  btnLaunchLantern.addEventListener('click', launchLantern);

  // Lantern color buttons
  lanternColorGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.lcolor-btn');
    if (!btn) return;
    selectedLanternColor = btn.dataset.lcolor;
    lanternColorGroup.querySelectorAll('.lcolor-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    padFrame.className = `pad-frame theme-${selectedLanternColor}`;
    window.nyAudio.playTap();
    resetModalIdleTimer();
  });

  // Ink color buttons
  inkPalette.addEventListener('click', (e) => {
    const btn = e.target.closest('.ink-btn');
    if (!btn) return;
    brushColor = btn.dataset.color;
    inkPalette.querySelectorAll('.ink-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    resetModalIdleTimer();
  });

  // Brush size buttons
  brushSizes.addEventListener('click', (e) => {
    const btn = e.target.closest('.size-btn');
    if (!btn) return;
    brushSize = Number(btn.dataset.size) || 10;
    brushSizes.querySelectorAll('.size-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    resetModalIdleTimer();
  });

  btnUndo.addEventListener('click', () => {
    undoDrawing();
    window.nyAudio.playTap();
    resetModalIdleTimer();
  });

  btnClearPad.addEventListener('click', () => {
    clearDrawingPad();
    window.nyAudio.playTap();
    resetModalIdleTimer();
  });

  // Preset New Year wish chips
  presetWishesRow.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    stampPresetWish(chip.dataset.text);
  });

  // Sticker stamps
  stickerRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.sticker-btn');
    if (!btn) return;
    stampSticker(btn.dataset.sticker);
  });

  inputWishNote.addEventListener('input', resetModalIdleTimer);

  // Tap floating lanterns on the sky canvas to inspect or spawn fireworks on empty sky!
  skyCanvas.addEventListener('pointerdown', (e) => {
    const rect = skyCanvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * skyCanvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * skyCanvas.height;

    const hitWish = sky.hitTestLantern(cx, cy);
    if (hitWish) {
      openInspector(hitWish);
    } else {
      // Delightful mini firework where user taps empty night sky!
      const colors = ['#FDE047', '#FB7185', '#38BDF8', '#C084FC'];
      sky.spawnFirework(cx, cy, colors[Math.floor(Math.random() * colors.length)]);
      window.nyAudio.playTap();
    }
  });

  // Inspector controls
  btnCloseInspect.addEventListener('click', closeAllModals);
  btnCheerLantern.addEventListener('click', () => {
    if (!inspectingWish) return;
    inspectingWish.hearts = (inspectingWish.hearts || 0) + 1;
    inspectHearts.textContent = String(inspectingWish.hearts);
    saveCustomWishes();
    window.nyAudio.playCheer();
    sky.spawnCheerBurstOnWish(inspectingWish.id);
    resetModalIdleTimer();
  });

  // Top Header Controls
  btnSound.addEventListener('click', () => {
    const nextMuted = !window.nyAudio.isMuted();
    window.nyAudio.setMuted(nextMuted);
    iconSoundOn.classList.toggle('hidden', nextMuted);
    iconSoundOff.classList.toggle('hidden', !nextMuted);
    if (!nextMuted) window.nyAudio.playTap();
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  btnSettings.addEventListener('click', openSettings);
  btnCloseSettings.addEventListener('click', closeAllModals);
  btnCancelSettings.addEventListener('click', closeAllModals);

  btnSaveSettings.addEventListener('click', () => {
    settings = {
      mainTitle: inputMainTitle.value.trim() || DEFAULT_SETTINGS.mainTitle,
      eventSub: inputEventSub.value.trim() || DEFAULT_SETTINGS.eventSub
    };
    saveSettings();
    applySettingsToUI();
    closeAllModals();
  });

  btnClearAllLanterns.addEventListener('click', () => {
    customWishes = [];
    saveCustomWishes();
    populateSkyFromStorage();
    closeAllModals();
    showToast('🗑️ ล้างโคมคำอธิษฐานของลูกค้าทั้งหมดแล้ว');
  });

  // Tap dark backdrop outside modals to dismiss
  [composerModal, inspectModal, settingsModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAllModals();
    });
  });

  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input')) e.preventDefault();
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
     INITIALIZE NEW YEAR LANTERN WALL
     ======================================================================== */
  updateStageScale();
  applySettingsToUI();
  populateSkyFromStorage();
})();
