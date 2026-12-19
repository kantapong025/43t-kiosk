/* ==========================================================================
   NEW YEAR LIVE POLAROID PHOTO WALL CONTROLLER (4K NON-TOUCH DISPLAY)
   - Auto-scales 1080×1920 -> 2160×3840 (2× GPU)
   - Offline QR Code auto-generated from current host/origin
   - Real-time SSE stream + fallback polling + Spotlight arrival queue
   ========================================================================== */

(function () {
  'use strict';

  const STAGE_W = 1080;
  const STAGE_H = 1920;
  const PAGE_SIZE = 6;
  const PAGE_CYCLE_MS = 10000;
  const SPOTLIGHT_MS = 7000;

  /* Sample New Year Cards shown before real customer selfies fill the wall */
  const SAMPLE_POSTS = [
    {
      id: 'sample-1',
      name: 'Welcome 2027',
      message: 'สแกน QR ด้านล่าง ส่งรูปเซลฟี่และคำอวยพรขึ้นจอยักษ์ได้เลย!',
      frame: 'gold',
      emoji: '🎆',
      imageUrl: null,
      isSample: true
    },
    {
      id: 'sample-2',
      name: 'New Year Wish',
      message: 'ขอให้ปี 2027 เต็มไปด้วยรอยยิ้ม ความสุข และความสำเร็จ',
      frame: 'crimson',
      emoji: '🥂',
      imageUrl: null,
      isSample: true
    },
    {
      id: 'sample-3',
      name: 'Lucky Star',
      message: 'ขอให้สุขภาพแข็งแรง การงานก้าวหน้า เงินทองไหลมาเทมา',
      frame: 'midnight',
      emoji: '💰',
      imageUrl: null,
      isSample: true
    },
    {
      id: 'sample-4',
      name: 'Happy Moment',
      message: 'ถ่ายเซลฟี่กับเพื่อนหรือครอบครัว แล้วมาโชว์บนจอนี้กัน!',
      frame: 'rose',
      emoji: '❤️',
      imageUrl: null,
      isSample: true
    },
    {
      id: 'sample-5',
      name: 'Dream Big',
      message: 'ปีใหม่นี้ขอให้ทุกความฝันที่ตั้งใจไว้กลายเป็นจริง ✨',
      frame: 'gold',
      emoji: '🌟',
      imageUrl: null,
      isSample: true
    },
    {
      id: 'sample-6',
      name: 'Cheers 2027',
      message: 'ขอบคุณทุกเรื่องราวดีๆ และพร้อมเริ่มต้นปีใหม่อย่างสดใส!',
      frame: 'midnight',
      emoji: '🎉',
      imageUrl: null,
      isSample: true
    }
  ];

  /* DOM Elements */
  const stage = document.getElementById('stage');
  const photoCountEl = document.getElementById('photoCount');
  const polaroidGrid = document.getElementById('polaroidGrid');
  const pageDots = document.getElementById('pageDots');
  const qrCanvas = document.getElementById('qrCanvas');

  const spotlightOverlay = document.getElementById('spotlightOverlay');
  const spotlightBurst = document.getElementById('spotlightBurst');
  const spotlightCard = document.getElementById('spotlightCard');
  const spPhotoWrap = document.getElementById('spPhotoWrap');
  const spImg = document.getElementById('spImg');
  const spEmoji = document.getElementById('spEmoji');
  const spMessage = document.getElementById('spMessage');
  const spName = document.getElementById('spName');

  /* State */
  let approvedPosts = [];
  let knownIds = new Set();
  let lastPostsSignature = '';
  let sseConnected = false;
  let resizeRaf = 0;
  let currentPage = 0;
  let pageTimer = null;
  let spotlightQueue = [];
  let isSpotlighting = false;

  /* ========================================================================
     1. STAGE AUTO-SCALE & OFFLINE QR CODE GENERATION
     ======================================================================== */
  function updateStageScale() {
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    stage.style.transform = `scale(${scale})`;
  }

  function scheduleStageScale() {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      updateStageScale();
    });
  }

  function renderQrCode() {
    // Dynamically point QR to /ScanQR/send.html on whatever LAN IP or Tailscale domain is active!
    const sendUrl = new URL('send.html', window.location.href).href;

    try {
      window.OfflineQR.drawToCanvas(qrCanvas, sendUrl, {
        dark: '#0B1120',
        light: '#FFFFFF',
        quietZone: 2
      });
    } catch (e) {
      // Ignore QR render errors
    }
  }

  /* ========================================================================
     2. BUILD PURE CSS GPU CONFETTI POOL FOR SPOTLIGHT
     ======================================================================== */
  function buildSpotlightBurstPool() {
    spotlightBurst.innerHTML = '';
    const colors = ['#FDE047', '#FFFBEB', '#F43F5E', '#38BDF8', '#C084FC', '#34D399'];
    const total = 20;
    for (let i = 0; i < total; i++) {
      const el = document.createElement('div');
      const angle = (Math.PI * 2 * i) / total;
      const dist = 340 + (i % 4) * 90;
      el.className = 'sb-piece';
      el.style.backgroundColor = colors[i % colors.length];
      el.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      el.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
      el.style.setProperty('--rot', `${(i % 2 === 0 ? 1 : -1) * (180 + i * 25)}deg`);
      spotlightBurst.appendChild(el);
    }
  }

  function fireSpotlightBurst() {
    spotlightBurst.classList.remove('firing');
    void spotlightBurst.offsetWidth;
    spotlightBurst.classList.add('firing');
  }

  /* ========================================================================
     3. RENDER POLAROID GRID & AUTO-CYCLE PAGES
     ======================================================================== */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getDisplayList() {
    if (approvedPosts.length >= PAGE_SIZE) {
      return approvedPosts;
    }
    // Mix real customer photos first, fill empty slots with sample cards
    const needed = PAGE_SIZE - approvedPosts.length;
    return [...approvedPosts, ...SAMPLE_POSTS.slice(0, needed)];
  }

  function renderPolaroidPage(pageIdx, withFade = false) {
    const list = getDisplayList();
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    currentPage = ((pageIdx % totalPages) + totalPages) % totalPages;

    const start = currentPage * PAGE_SIZE;
    let slice = list.slice(start, start + PAGE_SIZE);
    // Keep 6-slot grid balanced on the final page if needed
    if (slice.length < PAGE_SIZE && list.length >= PAGE_SIZE) {
      slice = [...slice, ...list.slice(0, PAGE_SIZE - slice.length)];
    }

    const paint = () => {
      const gridFrag = document.createDocumentFragment();
      slice.forEach((post) => {
        const card = document.createElement('article');
        const frameClass = `frame-${post.frame || 'gold'}`;
        card.className = `polaroid-card ${frameClass}`;

        const photoContent = post.imageUrl
          ? `<img src="${escapeHtml(post.imageUrl)}" alt="New Year Photo" loading="eager" decoding="async" />`
          : `<div class="pol-text-hero">
               <div class="pol-text-hero-emoji">${escapeHtml(post.emoji || '🎆')}</div>
               <div class="pol-text-hero-tag">HAPPY NEW YEAR 2027</div>
             </div>`;

        card.innerHTML = `
          <div class="pol-photo-box">
            ${photoContent}
            <div class="pol-emoji-tag">${escapeHtml(post.emoji || '🎆')}</div>
          </div>
          <div class="pol-body">
            <p class="pol-message">${escapeHtml(post.message)}</p>
            <div class="pol-footer">
              <span>— ${escapeHtml(post.name)}</span>
              <span>HNY 2027</span>
            </div>
          </div>
        `;
        gridFrag.appendChild(card);
      });
      polaroidGrid.replaceChildren(gridFrag);

      // Render page indicator dots
      const dotsFrag = document.createDocumentFragment();
      if (totalPages > 1) {
        for (let i = 0; i < totalPages; i++) {
          const dot = document.createElement('span');
          dot.className = `pdot${i === currentPage ? ' active' : ''}`;
          dotsFrag.appendChild(dot);
        }
      }
      pageDots.replaceChildren(dotsFrag);

      // Silently preload next page's images for instant page transitions
      if (totalPages > 1) {
        const nextPage = (currentPage + 1) % totalPages;
        const nextStart = nextPage * PAGE_SIZE;
        list.slice(nextStart, nextStart + PAGE_SIZE).forEach((p) => {
          if (p.imageUrl) {
            const preload = new Image();
            preload.decoding = 'async';
            preload.src = p.imageUrl;
          }
        });
      }
    };

    if (withFade) {
      polaroidGrid.classList.add('is-fading');
      setTimeout(() => {
        paint();
        polaroidGrid.classList.remove('is-fading');
      }, 280);
    } else {
      paint();
    }
  }

  function startPageCycle() {
    if (pageTimer) clearInterval(pageTimer);
    pageTimer = setInterval(() => {
      if (isSpotlighting || document.hidden) return;
      const list = getDisplayList();
      if (list.length > PAGE_SIZE) {
        renderPolaroidPage(currentPage + 1, true);
      }
    }, PAGE_CYCLE_MS);
  }

  /* ========================================================================
     4. LIVE HERO SPOTLIGHT QUEUE
     ======================================================================== */
  function queueSpotlight(post) {
    if (!post) return;
    spotlightQueue.push(post);
    if (!isSpotlighting) {
      processNextSpotlight();
    }
  }

  function processNextSpotlight() {
    if (spotlightQueue.length === 0) {
      isSpotlighting = false;
      return;
    }

    isSpotlighting = true;
    const post = spotlightQueue.shift();

    spotlightCard.className = `spotlight-polaroid frame-${post.frame || 'gold'}`;
    spEmoji.textContent = post.emoji || '🎆';
    spMessage.textContent = post.message || '';
    spName.textContent = `— ${post.name || 'ผู้ร่วมงานปีใหม่'}`;

    if (post.imageUrl) {
      spPhotoWrap.innerHTML = `<img src="${escapeHtml(post.imageUrl)}" alt="New Year Selfie" /><div class="sp-emoji-badge">${escapeHtml(post.emoji || '🎆')}</div>`;
    } else {
      spPhotoWrap.innerHTML = `
        <div class="pol-text-hero">
          <div class="pol-text-hero-emoji" style="font-size:150px">${escapeHtml(post.emoji || '🎆')}</div>
          <div class="pol-text-hero-tag" style="font-size:28px">HAPPY NEW YEAR 2027</div>
        </div>
        <div class="sp-emoji-badge">${escapeHtml(post.emoji || '🎆')}</div>
      `;
    }

    spotlightOverlay.classList.add('show');
    spotlightOverlay.setAttribute('aria-hidden', 'false');
    fireSpotlightBurst();

    setTimeout(() => {
      spotlightOverlay.classList.remove('show');
      spotlightOverlay.setAttribute('aria-hidden', 'true');
      // Always jump to page 0 after spotlight so the brand-new photo is visible immediately on the grid!
      renderPolaroidPage(0, false);
      setTimeout(() => {
        processNextSpotlight();
      }, 450);
    }, SPOTLIGHT_MS);
  }

  /* ========================================================================
     5. REAL-TIME SYNC (SSE + FALLBACK POLLING)
     ======================================================================== */
  async function fetchApprovedPosts(isInitial = false) {
    try {
      const res = await fetch('/api/scanqr/posts?scope=approved', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const incoming = Array.isArray(data.posts) ? data.posts : [];

      const signature = incoming.map((p) => `${p.id}:${p.status}:${p.imageUrl || ''}`).join('|');

      // Detect newly approved posts on fallback polling
      if (!isInitial) {
        const newlyArrived = incoming.filter((p) => !knownIds.has(p.id));
        newlyArrived.reverse().forEach((p) => queueSpotlight(p));
      }

      approvedPosts = incoming;
      knownIds = new Set(incoming.map((p) => p.id));
      photoCountEl.textContent = String(approvedPosts.length);

      // Avoid pointless DOM rebuilds when nothing changed
      if (isInitial || signature !== lastPostsSignature) {
        lastPostsSignature = signature;
        renderPolaroidPage(isInitial ? 0 : currentPage, false);
      }
    } catch (e) {
      // Keep rendering existing posts cleanly if temporarily offline
    }
  }

  function connectLiveStream() {
    if (typeof EventSource === 'undefined') return;
    try {
      const es = new EventSource('/api/scanqr/stream');

      es.addEventListener('open', () => {
        sseConnected = true;
      });

      es.addEventListener('error', () => {
        sseConnected = false;
      });

      es.addEventListener('new_approved', (ev) => {
        try {
          const { post } = JSON.parse(ev.data);
          if (!post) return;
          const exists = approvedPosts.some((p) => p.id === post.id);
          if (!exists) {
            approvedPosts.unshift(post);
          }
          knownIds.add(post.id);
          lastPostsSignature = approvedPosts.map((p) => `${p.id}:${p.status}:${p.imageUrl || ''}`).join('|');
          photoCountEl.textContent = String(approvedPosts.length);
          renderPolaroidPage(0, false);
          queueSpotlight(post);
        } catch (e) {}
      });

      es.addEventListener('spotlight', (ev) => {
        try {
          const { post } = JSON.parse(ev.data);
          if (!post) return;
          if (!approvedPosts.some((p) => p.id === post.id)) {
            approvedPosts.unshift(post);
            knownIds.add(post.id);
            lastPostsSignature = approvedPosts.map((p) => `${p.id}:${p.status}:${p.imageUrl || ''}`).join('|');
            photoCountEl.textContent = String(approvedPosts.length);
          }
          queueSpotlight(post);
        } catch (e) {}
      });

      es.addEventListener('sync_required', () => {
        lastPostsSignature = '';
        fetchApprovedPosts(true);
      });
    } catch (e) {
      sseConnected = false;
    }
  }

  window.addEventListener('resize', scheduleStageScale, { passive: true });
  window.addEventListener('orientationchange', scheduleStageScale, { passive: true });

  /* ========================================================================
     INITIALIZE PHOTO WALL
     ======================================================================== */
  updateStageScale();
  renderQrCode();
  buildSpotlightBurstPool();
  renderPolaroidPage(0, false);
  fetchApprovedPosts(true);
  connectLiveStream();
  startPageCycle();

  // Smart fallback sync: 10s when SSE is down, 45s safety check when SSE is connected
  let pollTicks = 0;
  setInterval(() => {
    if (document.hidden) return;
    pollTicks += 1;
    if (!sseConnected || pollTicks % 4 === 0) {
      fetchApprovedPosts(false);
    }
  }, 10000);
})();
