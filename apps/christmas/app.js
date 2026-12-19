/* ==========================================================================
   MERRY CHRISTMAS KIOSK CONTROLLER — MAGICPLAYER 4K ULTRA-SMOOTH EDITION
   - Native 1080×1920 stage -> exact 2x GPU-scaled to 2160×3840
   - Zero SVG <pattern> tiling (direct crisp vector motifs)
   - Pre-mounted active gift boxes (0ms DOM/SVG parsing on tap!)
   - Pure CSS GPU Compositor confetti/star burst (zero JS frame contention)
   ========================================================================== */

(function () {
  'use strict';

  const STAGE_W = 1080;
  const STAGE_H = 1920;

  /* 6 Bespoke Luxury Christmas Gift Box Themes */
  const GIFT_THEMES = [
    {
      id: 'crimson',
      label: 'กล่องแดงกำมะหยี่',
      boxLight: '#E53549',
      boxMid: '#B8172B',
      boxDark: '#730A18',
      lidLight: '#F0485B',
      lidDark: '#8F0F20',
      ribbonLight: '#FFF2B8',
      ribbonMid: '#E6B752',
      ribbonDark: '#9A6918',
      motif: 'stripes',
      motifColor: 'rgba(255, 232, 165, 0.22)'
    },
    {
      id: 'emerald',
      label: 'กล่องมรกตดาวทอง',
      boxLight: '#288C5B',
      boxMid: '#14623E',
      boxDark: '#0A3B24',
      lidLight: '#33A06A',
      lidDark: '#0E4C2F',
      ribbonLight: '#FFE9A8',
      ribbonMid: '#DFAC47',
      ribbonDark: '#8F6014',
      motif: 'stars',
      motifColor: 'rgba(255, 234, 158, 0.36)'
    },
    {
      id: 'champagne',
      label: 'กล่องทองแชมเปญ',
      boxLight: '#F6DA8D',
      boxMid: '#D8A642',
      boxDark: '#946617',
      lidLight: '#FCE5A4',
      lidDark: '#B18024',
      ribbonLight: '#FF6B78',
      ribbonMid: '#C81D32',
      ribbonDark: '#7A0B1A',
      motif: 'diamonds',
      motifColor: 'rgba(255, 252, 235, 0.30)'
    },
    {
      id: 'sapphire',
      label: 'กล่องไพลินหิมะ',
      boxLight: '#2E629E',
      boxMid: '#183C6B',
      boxDark: '#0C2140',
      lidLight: '#3B74B5',
      lidDark: '#122E54',
      ribbonLight: '#FFFFFF',
      ribbonMid: '#D9E8F6',
      ribbonDark: '#8AA7C4',
      motif: 'snowflakes',
      motifColor: 'rgba(255, 255, 255, 0.36)'
    },
    {
      id: 'ivory',
      label: 'กล่องไข่มุกโบว์แดง',
      boxLight: '#FFFDF7',
      boxMid: '#EFE2C9',
      boxDark: '#C9B38F',
      lidLight: '#FFFFFF',
      lidDark: '#DCCAA8',
      ribbonLight: '#FF5B6B',
      ribbonMid: '#C41A2F',
      ribbonDark: '#750B18',
      motif: 'dots',
      motifColor: 'rgba(206, 154, 56, 0.34)'
    },
    {
      id: 'berry',
      label: 'กล่องเบอร์รี่โกลด์',
      boxLight: '#9C315D',
      boxMid: '#6E1B3E',
      boxDark: '#410C23',
      lidLight: '#B03D6D',
      lidDark: '#55122F',
      ribbonLight: '#FFF0C2',
      ribbonMid: '#E8B85B',
      ribbonDark: '#9A6B1E',
      motif: 'stars',
      motifColor: 'rgba(255, 224, 152, 0.30)'
    }
  ];

  /* DOM Elements */
  const stage = document.getElementById('stage');
  const bgCanvas = document.getElementById('bgCanvas');
  const giftGrid = document.getElementById('giftGrid');

  const revealOverlay = document.getElementById('revealOverlay');
  const activeGiftStage = document.getElementById('activeGiftStage');
  const cssBurstLayer = document.getElementById('cssBurstLayer');
  const tapRippleLayer = document.getElementById('tapRippleLayer');

  const cardEmblem = document.getElementById('cardEmblem');
  const cardCategory = document.getElementById('cardCategory');
  const blessingHeading = document.getElementById('blessingHeading');
  const cardMessageTh = document.getElementById('cardMessageTh');
  const cardMessageEn = document.getElementById('cardMessageEn');
  const cardCharm = document.getElementById('cardCharm');
  const cardSignature = document.getElementById('cardSignature');
  const btnPickAnother = document.getElementById('btnPickAnother');

  const autoResetWrap = document.getElementById('autoResetWrap');
  const autoResetSecondsEl = document.getElementById('autoResetSeconds');
  const autoResetBar = document.getElementById('autoResetBar');

  const brandNameDisplay = document.getElementById('brandNameDisplay');
  const btnSound = document.getElementById('btnSound');
  const iconSoundOn = document.getElementById('iconSoundOn');
  const iconSoundOff = document.getElementById('iconSoundOff');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnSettings = document.getElementById('btnSettings');

  const settingsModal = document.getElementById('settingsModal');
  const btnCloseSettings = document.getElementById('btnCloseSettings');
  const btnSaveSettings = document.getElementById('btnSaveSettings');
  const btnResetDefaults = document.getElementById('btnResetDefaults');
  const inputBrandName = document.getElementById('inputBrandName');
  const selectAutoReset = document.getElementById('selectAutoReset');
  const inputCustomBlessings = document.getElementById('inputCustomBlessings');

  /* App State */
  let state = 'idle'; // 'idle' | 'opening' | 'revealed' | 'closing'
  let settings = window.loadKioskSettings();
  let blessingDeck = [];
  let sequenceTimers = [];
  let autoResetTimer = null;
  let autoResetEnd = 0;
  let autoResetTotalMs = 20000;
  let nudgeInterval = null;
  let uidCounter = 1;
  const activeGiftUnits = {};

  /* Ultra-light Ambient Snow Engine */
  const particles = new window.ChristmasParticleEngine(bgCanvas);

  /* ========================================================================
     1. AUTO-SCALE 1080×1920 STAGE TO EXACT 2160×3840 (OR ANY SCREEN)
     ======================================================================== */
  function updateStageScale() {
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    stage.style.transform = `scale(${scale})`;
  }

  function clientToStageCoords(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * STAGE_W;
    const y = ((clientY - rect.top) / rect.height) * STAGE_H;
    return {
      x: Math.max(0, Math.min(STAGE_W, x)),
      y: Math.max(0, Math.min(STAGE_H, y))
    };
  }

  /* Lightweight CSS Touch Ripple */
  function spawnCssRipple(x, y) {
    const dot = document.createElement('div');
    dot.className = 'tap-ripple-dot';
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    tapRippleLayer.appendChild(dot);
    setTimeout(() => dot.remove(), 480);
  }

  /* ========================================================================
     2. FAST DIRECT-VECTOR GIFT BOX GENERATOR (ZERO SLOW SVG <pattern>!)
     ======================================================================== */
  function buildBoxMotifs(theme) {
    const c = theme.motifColor;
    if (theme.motif === 'stripes') {
      return `
        <g fill="${c}">
          <rect x="92" y="182" width="18" height="196" rx="4" />
          <rect x="136" y="182" width="18" height="196" rx="4" />
          <rect x="266" y="182" width="18" height="196" rx="4" />
          <rect x="310" y="182" width="18" height="196" rx="4" />
        </g>`;
    }
    if (theme.motif === 'stars') {
      const star = (cx, cy, r) =>
        `<path d="M${cx} ${cy - r} L${cx + r * 0.28} ${cy - r * 0.28} L${cx + r} ${cy} L${cx + r * 0.28} ${cy + r * 0.28} L${cx} ${cy + r} L${cx - r * 0.28} ${cy + r * 0.28} L${cx - r} ${cy} L${cx - r * 0.28} ${cy - r * 0.28} Z" />`;
      return `
        <g fill="${c}">
          ${star(106, 218, 14)}
          ${star(146, 342, 12)}
          ${star(306, 218, 14)}
          ${star(274, 342, 12)}
          <circle cx="102" cy="336" r="5" />
          <circle cx="318" cy="336" r="5" />
        </g>`;
    }
    if (theme.motif === 'diamonds') {
      return `
        <g fill="none" stroke="${c}" stroke-width="3">
          <polygon points="118,196 144,222 118,248 92,222" />
          <polygon points="302,196 328,222 302,248 276,222" />
          <polygon points="118,316 144,342 118,368 92,342" />
          <polygon points="302,316 328,342 302,368 276,342" />
        </g>`;
    }
    if (theme.motif === 'snowflakes') {
      const flake = (cx, cy, r) => `
        <line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" />
        <line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" />
        <line x1="${cx - r * 0.7}" y1="${cy - r * 0.7}" x2="${cx + r * 0.7}" y2="${cy + r * 0.7}" />
        <line x1="${cx + r * 0.7}" y1="${cy - r * 0.7}" x2="${cx - r * 0.7}" y2="${cy + r * 0.7}" />`;
      return `
        <g stroke="${c}" stroke-width="3" stroke-linecap="round">
          ${flake(116, 220, 15)}
          ${flake(304, 220, 15)}
          ${flake(116, 340, 14)}
          ${flake(304, 340, 14)}
        </g>`;
    }
    // dots
    return `
      <g fill="${c}">
        <circle cx="100" cy="212" r="7" />
        <circle cx="144" cy="232" r="6" />
        <circle cx="102" cy="336" r="7" />
        <circle cx="146" cy="354" r="6" />
        <circle cx="274" cy="212" r="6" />
        <circle cx="318" cy="232" r="7" />
        <circle cx="276" cy="354" r="6" />
        <circle cx="318" cy="336" r="7" />
      </g>`;
  }

  function createGridGiftSVG(theme) {
    const uid = `g${uidCounter++}_${theme.id}`;
    return `
      <svg class="gift-svg" viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="${uid}_b" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.boxLight}" />
            <stop offset="55%" stop-color="${theme.boxMid}" />
            <stop offset="100%" stop-color="${theme.boxDark}" />
          </linearGradient>
          <linearGradient id="${uid}_l" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${theme.lidLight}" />
            <stop offset="100%" stop-color="${theme.lidDark}" />
          </linearGradient>
          <linearGradient id="${uid}_r" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${theme.ribbonDark}" />
            <stop offset="32%" stop-color="${theme.ribbonLight}" />
            <stop offset="55%" stop-color="${theme.ribbonMid}" />
            <stop offset="100%" stop-color="${theme.ribbonDark}" />
          </linearGradient>
          <linearGradient id="${uid}_rv" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="${theme.ribbonLight}" />
            <stop offset="55%" stop-color="${theme.ribbonMid}" />
            <stop offset="100%" stop-color="${theme.ribbonDark}" />
          </linearGradient>
        </defs>

        <!-- Base -->
        <rect x="64" y="172" width="292" height="214" rx="20" fill="url(#${uid}_b)" />
        ${buildBoxMotifs(theme)}
        <rect x="64" y="172" width="56" height="214" rx="20" fill="#FFFFFF" opacity="0.11" />
        <rect x="296" y="172" width="60" height="214" rx="20" fill="#000000" opacity="0.15" />
        <rect x="64" y="256" width="292" height="44" fill="url(#${uid}_rv)" />
        <rect x="184" y="172" width="52" height="214" fill="url(#${uid}_r)" />
        <rect x="64" y="172" width="292" height="24" fill="#000000" opacity="0.26" />
        <rect x="65" y="173" width="290" height="212" rx="19" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />

        <!-- Lid & Bow -->
        <path d="M196 116 C174 148, 138 158, 114 148 C134 134, 152 120, 174 106 Z" fill="${theme.ribbonDark}" />
        <path d="M224 116 C246 148, 282 158, 306 148 C286 134, 268 120, 246 106 Z" fill="${theme.ribbonDark}" />
        <path d="M206 112 C164 40, 86 42, 92 94 C97 128, 154 130, 206 118 Z" fill="url(#${uid}_rv)" stroke="${theme.ribbonDark}" stroke-width="2.5" />
        <path d="M214 112 C256 40, 334 42, 328 94 C323 128, 266 130, 214 118 Z" fill="url(#${uid}_rv)" stroke="${theme.ribbonDark}" stroke-width="2.5" />
        <path d="M208 106 C188 46, 146 32, 150 66 C153 88, 180 100, 208 108 Z" fill="${theme.ribbonLight}" opacity="0.92" />
        <path d="M212 106 C232 46, 274 32, 270 66 C267 88, 240 100, 212 108 Z" fill="${theme.ribbonLight}" opacity="0.92" />
        <rect x="44" y="110" width="332" height="72" rx="18" fill="url(#${uid}_l)" />
        <rect x="52" y="114" width="316" height="16" rx="8" fill="#FFFFFF" opacity="0.22" />
        <rect x="180" y="110" width="60" height="72" fill="url(#${uid}_r)" />
        <rect x="45" y="111" width="330" height="70" rx="17" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2" />
        <rect x="186" y="88" width="48" height="38" rx="16" fill="url(#${uid}_r)" stroke="${theme.ribbonDark}" stroke-width="2" />
        <ellipse cx="204" cy="100" rx="11" ry="6" fill="#FFFFFF" opacity="0.48" />
        <path d="M342 86 L346 98 L358 102 L346 106 L342 118 L338 106 L326 102 L338 98 Z" fill="#FFF7D6" opacity="0.9" />
      </svg>
    `;
  }

  /* Pre-mount ALL 6 split active gift units once on startup (0ms parse/rasterize hitch on tap!) */
  function premountActiveGiftUnits() {
    activeGiftStage.innerHTML = '';

    GIFT_THEMES.forEach((theme) => {
      const uid = `act_${theme.id}`;
      const unit = document.createElement('div');
      unit.className = 'active-gift-unit';
      unit.dataset.themeId = theme.id;

      unit.innerHTML = `
        <div class="gift-layer gift-layer-glow">
          <svg viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <radialGradient id="${uid}_g" cx="50%" cy="85%" r="65%">
                <stop offset="0%" stop-color="#FFFCE0" stop-opacity="1" />
                <stop offset="48%" stop-color="#FFD466" stop-opacity="0.7" />
                <stop offset="100%" stop-color="#FFAE34" stop-opacity="0" />
              </radialGradient>
            </defs>
            <polygon points="90,175 330,175 405,5 15,5" fill="url(#${uid}_g)" />
            <ellipse cx="210" cy="175" rx="128" ry="32" fill="#FFF8CF" opacity="0.92" />
          </svg>
        </div>

        <div class="gift-layer gift-layer-base">
          <svg viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="${uid}_b" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${theme.boxLight}" />
                <stop offset="55%" stop-color="${theme.boxMid}" />
                <stop offset="100%" stop-color="${theme.boxDark}" />
              </linearGradient>
              <linearGradient id="${uid}_r" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${theme.ribbonDark}" />
                <stop offset="32%" stop-color="${theme.ribbonLight}" />
                <stop offset="55%" stop-color="${theme.ribbonMid}" />
                <stop offset="100%" stop-color="${theme.ribbonDark}" />
              </linearGradient>
              <linearGradient id="${uid}_rv" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="${theme.ribbonLight}" />
                <stop offset="55%" stop-color="${theme.ribbonMid}" />
                <stop offset="100%" stop-color="${theme.ribbonDark}" />
              </linearGradient>
            </defs>
            <rect x="64" y="172" width="292" height="214" rx="20" fill="url(#${uid}_b)" />
            ${buildBoxMotifs(theme)}
            <rect x="64" y="172" width="56" height="214" rx="20" fill="#FFFFFF" opacity="0.11" />
            <rect x="296" y="172" width="60" height="214" rx="20" fill="#000000" opacity="0.15" />
            <rect x="64" y="256" width="292" height="44" fill="url(#${uid}_rv)" />
            <rect x="184" y="172" width="52" height="214" fill="url(#${uid}_r)" />
            <rect x="64" y="172" width="292" height="24" fill="#000000" opacity="0.26" />
            <rect x="65" y="173" width="290" height="212" rx="19" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
          </svg>
        </div>

        <div class="gift-layer gift-layer-lid">
          <svg viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="${uid}_l" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${theme.lidLight}" />
                <stop offset="100%" stop-color="${theme.lidDark}" />
              </linearGradient>
              <linearGradient id="${uid}_rl" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${theme.ribbonDark}" />
                <stop offset="32%" stop-color="${theme.ribbonLight}" />
                <stop offset="55%" stop-color="${theme.ribbonMid}" />
                <stop offset="100%" stop-color="${theme.ribbonDark}" />
              </linearGradient>
              <linearGradient id="${uid}_rvl" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="${theme.ribbonLight}" />
                <stop offset="55%" stop-color="${theme.ribbonMid}" />
                <stop offset="100%" stop-color="${theme.ribbonDark}" />
              </linearGradient>
            </defs>
            <path d="M196 116 C174 148, 138 158, 114 148 C134 134, 152 120, 174 106 Z" fill="${theme.ribbonDark}" />
            <path d="M224 116 C246 148, 282 158, 306 148 C286 134, 268 120, 246 106 Z" fill="${theme.ribbonDark}" />
            <path d="M206 112 C164 40, 86 42, 92 94 C97 128, 154 130, 206 118 Z" fill="url(#${uid}_rvl)" stroke="${theme.ribbonDark}" stroke-width="2.5" />
            <path d="M214 112 C256 40, 334 42, 328 94 C323 128, 266 130, 214 118 Z" fill="url(#${uid}_rvl)" stroke="${theme.ribbonDark}" stroke-width="2.5" />
            <path d="M208 106 C188 46, 146 32, 150 66 C153 88, 180 100, 208 108 Z" fill="${theme.ribbonLight}" opacity="0.92" />
            <path d="M212 106 C232 46, 274 32, 270 66 C267 88, 240 100, 212 108 Z" fill="${theme.ribbonLight}" opacity="0.92" />
            <rect x="44" y="110" width="332" height="72" rx="18" fill="url(#${uid}_l)" />
            <rect x="52" y="114" width="316" height="16" rx="8" fill="#FFFFFF" opacity="0.22" />
            <rect x="180" y="110" width="60" height="72" fill="url(#${uid}_rl)" />
            <rect x="45" y="111" width="330" height="70" rx="17" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2" />
            <rect x="186" y="88" width="48" height="38" rx="16" fill="url(#${uid}_rl)" stroke="${theme.ribbonDark}" stroke-width="2" />
            <ellipse cx="204" cy="100" rx="11" ry="6" fill="#FFFFFF" opacity="0.48" />
          </svg>
        </div>
      `;

      activeGiftStage.appendChild(unit);
      activeGiftUnits[theme.id] = unit;
    });
  }

  /* ========================================================================
     3. PRE-ALLOCATED PURE CSS GPU BURST LAYER (18 PARTICLES + 1 RING)
     ======================================================================== */
  function buildCssBurstPool() {
    cssBurstLayer.innerHTML = '<div class="burst-ring"></div>';
    const colors = ['#FFD972', '#FFF3C4', '#E63946', '#FF6B78', '#2A9D6F', '#FFFFFF'];
    const total = 18;

    for (let i = 0; i < total; i++) {
      const el = document.createElement('div');
      const isStar = i % 3 === 0;
      const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
      const dist = isStar ? 240 + (i % 3) * 85 : 210 + (i % 4) * 75;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist - 90);
      const rot = ((i % 2 === 0 ? 1 : -1) * (160 + (i % 5) * 55)) + 'deg';
      const dur = (0.78 + (i % 4) * 0.11).toFixed(2) + 's';

      el.className = `burst-piece ${isStar ? 'star' : 'ribbon'}`;
      el.style.setProperty('--tx', `${tx}px`);
      el.style.setProperty('--ty', `${ty}px`);
      el.style.setProperty('--rot', rot);
      el.style.setProperty('--dur', dur);

      if (isStar) {
        el.textContent = '✦';
        el.style.color = colors[i % colors.length];
      } else {
        el.style.backgroundColor = colors[i % colors.length];
      }

      cssBurstLayer.appendChild(el);
    }
  }

  function triggerCssBurst() {
    cssBurstLayer.classList.remove('firing');
    void cssBurstLayer.offsetWidth;
    cssBurstLayer.classList.add('firing');
  }

  /* ========================================================================
     4. RENDER 6 INTERACTIVE GIFT BOXES
     ======================================================================== */
  function renderGiftGrid() {
    giftGrid.innerHTML = '';

    GIFT_THEMES.forEach((theme, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gift-slot';
      btn.dataset.themeId = theme.id;
      btn.setAttribute('aria-label', `เปิด${theme.label} กล่องที่ ${index + 1}`);

      btn.innerHTML = `
        <div class="gift-box-wrap">
          ${createGridGiftSVG(theme)}
        </div>
        <div class="gift-label-pill">
          <span class="gift-tag-num">0${index + 1}</span>
          <span>${theme.label}</span>
        </div>
      `;

      btn.addEventListener('pointerdown', (e) => {
        if (state !== 'idle') return;
        btn.classList.add('is-pressed');
        const pt = clientToStageCoords(e.clientX, e.clientY);
        spawnCssRipple(pt.x, pt.y);
      });

      const releasePress = () => btn.classList.remove('is-pressed');
      btn.addEventListener('pointerup', releasePress);
      btn.addEventListener('pointercancel', releasePress);
      btn.addEventListener('pointerleave', releasePress);

      btn.addEventListener('click', () => {
        if (state !== 'idle') return;
        openGiftBox(theme);
      });

      giftGrid.appendChild(btn);
    });
  }

  /* ========================================================================
     5. NON-REPEATING BLESSING SHUFFLE DECK
     ======================================================================== */
  function refillDeck() {
    const pool = window.getActiveBlessingPool(settings);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    blessingDeck = pool;
  }

  function drawNextBlessing() {
    if (blessingDeck.length === 0) refillDeck();
    return blessingDeck.pop();
  }

  /* ========================================================================
     6. ULTRA-SMOOTH GIFT OPENING SEQUENCE (100% COMPOSITOR THREAD)
     ======================================================================== */
  function clearSequenceTimers() {
    sequenceTimers.forEach((id) => clearTimeout(id));
    sequenceTimers = [];
  }

  function stopAutoReset() {
    if (autoResetTimer !== null) {
      clearInterval(autoResetTimer);
      autoResetTimer = null;
    }
  }

  function populateBlessingCard(blessing) {
    cardEmblem.textContent = blessing.emblem;
    cardCategory.textContent = blessing.category;
    blessingHeading.textContent = blessing.heading;
    cardMessageTh.textContent = blessing.th;
    cardMessageEn.textContent = blessing.en;
    cardCharm.textContent = blessing.charm;
    cardSignature.textContent = `With Warmest Wishes • ${settings.brandName}`;
  }

  function selectActiveGiftUnit(themeId) {
    Object.keys(activeGiftUnits).forEach((id) => {
      activeGiftUnits[id].classList.toggle('is-selected', id === themeId);
    });
  }

  function openGiftBox(theme) {
    if (state !== 'idle') return;
    state = 'opening';
    clearSequenceTimers();
    stopAutoReset();

    window.festiveAudio.playTap();
    particles.setAmbientPaused(true);

    // Prepare next blessing & switch pre-mounted gift unit (0ms DOM creation!)
    populateBlessingCard(drawNextBlessing());
    selectActiveGiftUnit(theme.id);
    cssBurstLayer.classList.remove('firing');

    revealOverlay.classList.remove('phase-enter', 'phase-glow', 'phase-open', 'phase-card');
    revealOverlay.classList.add('active');
    revealOverlay.setAttribute('aria-hidden', 'false');
    stage.classList.add('is-revealing');

    // Phase 1: Box glides smoothly to center
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        revealOverlay.classList.add('phase-enter');
      });
    });

    // Phase 2: Anticipation wiggle + warm glow
    sequenceTimers.push(setTimeout(() => {
      revealOverlay.classList.add('phase-glow');
      window.festiveAudio.playSuspense();
    }, 280));

    // Phase 3: Lid pops open + Pure CSS GPU burst!
    sequenceTimers.push(setTimeout(() => {
      revealOverlay.classList.add('phase-open');
      window.festiveAudio.playReveal();
      triggerCssBurst();
    }, 780));

    // Phase 4: Greeting card emerges smoothly above the opened box
    sequenceTimers.push(setTimeout(() => {
      revealOverlay.classList.add('phase-card');
      state = 'revealed';
      startAutoResetCountdown();
    }, 1080));
  }

  function closeRevealOverlay(playSound = true) {
    if (state !== 'revealed' && state !== 'opening') return;
    state = 'closing';
    clearSequenceTimers();
    stopAutoReset();

    if (playSound) {
      window.festiveAudio.playReset();
    }

    revealOverlay.classList.remove('phase-card', 'phase-open', 'phase-glow', 'phase-enter');
    cssBurstLayer.classList.remove('firing');

    sequenceTimers.push(setTimeout(() => {
      revealOverlay.classList.remove('active');
      revealOverlay.setAttribute('aria-hidden', 'true');
      stage.classList.remove('is-revealing');
      particles.setAmbientPaused(false);
      state = 'idle';
    }, 240));
  }

  /* ========================================================================
     7. AUTO-RESET COUNTDOWN (LIGHTWEIGHT 250ms TICK INSTEAD OF 60FPS RAF)
     ======================================================================== */
  function startAutoResetCountdown() {
    stopAutoReset();
    const totalSec = Number(settings.autoResetSeconds) || 0;

    if (totalSec <= 0) {
      autoResetWrap.classList.add('hidden');
      return;
    }

    autoResetWrap.classList.remove('hidden');
    autoResetTotalMs = totalSec * 1000;
    autoResetEnd = Date.now() + autoResetTotalMs;

    // Use pure CSS transition for smooth bar progress + light 250ms text countdown
    autoResetBar.style.transition = 'none';
    autoResetBar.style.transform = 'scaleX(1)';
    void autoResetBar.offsetWidth;
    autoResetBar.style.transition = `transform ${totalSec}s linear`;
    autoResetBar.style.transform = 'scaleX(0)';

    autoResetSecondsEl.textContent = String(totalSec);

    autoResetTimer = setInterval(() => {
      if (state !== 'revealed') {
        stopAutoReset();
        return;
      }
      const remaining = Math.max(0, autoResetEnd - Date.now());
      autoResetSecondsEl.textContent = String(Math.ceil(remaining / 1000));
      if (remaining <= 0) {
        stopAutoReset();
        closeRevealOverlay(false);
      }
    }, 250);
  }

  /* ========================================================================
     8. IDLE ATTENTION NUDGE
     ======================================================================== */
  function startIdleNudge() {
    if (nudgeInterval) clearInterval(nudgeInterval);
    nudgeInterval = setInterval(() => {
      if (state !== 'idle' || settingsModal.classList.contains('open')) return;
      const slots = giftGrid.querySelectorAll('.gift-slot');
      if (!slots.length) return;
      const pick = slots[Math.floor(Math.random() * slots.length)];
      pick.classList.remove('nudge');
      void pick.offsetWidth;
      pick.classList.add('nudge');
      setTimeout(() => pick.classList.remove('nudge'), 850);
    }, 3600);
  }

  /* ========================================================================
     9. SETTINGS PANEL & KIOSK CONTROLS
     ======================================================================== */
  function applySettingsToUI() {
    brandNameDisplay.textContent = settings.brandName;
    refillDeck();
  }

  function openSettings() {
    stopAutoReset();
    inputBrandName.value = settings.brandName;
    selectAutoReset.value = String(settings.autoResetSeconds);
    inputCustomBlessings.value = settings.customBlessingsText || '';
    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
  }

  function closeSettings() {
    settingsModal.classList.remove('open');
    settingsModal.setAttribute('aria-hidden', 'true');
    if (state === 'revealed') {
      startAutoResetCountdown();
    }
  }

  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextMuted = !window.festiveAudio.isMuted();
    window.festiveAudio.setMuted(nextMuted);
    iconSoundOn.classList.toggle('hidden', nextMuted);
    iconSoundOff.classList.toggle('hidden', !nextMuted);
    if (!nextMuted) window.festiveAudio.playTap();
  });

  btnFullscreen.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  btnSettings.addEventListener('click', (e) => {
    e.stopPropagation();
    openSettings();
  });

  btnCloseSettings.addEventListener('click', closeSettings);

  btnSaveSettings.addEventListener('click', () => {
    settings = {
      brandName: inputBrandName.value.trim() || window.DEFAULT_KIOSK_SETTINGS.brandName,
      autoResetSeconds: Number(selectAutoReset.value),
      customBlessingsText: inputCustomBlessings.value
    };
    window.saveKioskSettings(settings);
    applySettingsToUI();
    closeSettings();
  });

  btnResetDefaults.addEventListener('click', () => {
    settings = { ...window.DEFAULT_KIOSK_SETTINGS };
    window.saveKioskSettings(settings);
    inputBrandName.value = settings.brandName;
    selectAutoReset.value = String(settings.autoResetSeconds);
    inputCustomBlessings.value = '';
    applySettingsToUI();
  });

  btnPickAnother.addEventListener('click', (e) => {
    e.stopPropagation();
    const pt = clientToStageCoords(e.clientX, e.clientY);
    spawnCssRipple(pt.x, pt.y);
    closeRevealOverlay(true);
  });

  stage.addEventListener('pointerdown', (e) => {
    if (settingsModal.classList.contains('open')) return;
    if (e.target.closest('.gift-slot') || e.target.closest('.kiosk-controls')) return;
    const pt = clientToStageCoords(e.clientX, e.clientY);
    spawnCssRipple(pt.x, pt.y);
  });

  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('.settings-card')) {
      e.preventDefault();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (settingsModal.classList.contains('open')) closeSettings();
      else if (state === 'revealed') closeRevealOverlay(true);
    }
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
     INITIALIZE MAGICPLAYER 4K KIOSK
     ======================================================================== */
  updateStageScale();
  applySettingsToUI();
  renderGiftGrid();
  premountActiveGiftUnits();
  buildCssBurstPool();
  startIdleNudge();
})();
