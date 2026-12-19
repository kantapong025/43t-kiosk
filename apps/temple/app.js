/* ==========================================================================
   WAT ARUN SLOW AUTO-SLIDE EXHIBITION CONTROLLER
   - Native 1080×1920 stage -> exact 2× GPU scale on 4K portrait signage
   - Calm 10.5s per slide with 1.45s serene cross-fade + hairline progress
   - Supports touch swipe, dot tap, Space pause/resume, F fullscreen
   - Zero CPU usage when tab is hidden (visibilitychange pause)
   ========================================================================== */

(function () {
  'use strict';

  const STAGE_W = 1080;
  const STAGE_H = 1920;
  const SLIDE_DURATION_MS = 10500; // Slow, calm museum exhibition pace (~10.5s/slide)

  const stage = document.getElementById('stage');
  const progressFill = document.getElementById('progressFill');
  const footerNote = document.getElementById('footerNote');
  const pageCounter = document.getElementById('pageCounter');
  const pagerDots = document.getElementById('pagerDots');
  const pausePill = document.getElementById('pausePill');
  const slides = Array.from(document.querySelectorAll('.slide'));
  const dots = Array.from(pagerDots.querySelectorAll('.pdot'));

  let currentIndex = 0;
  let isPaused = false;
  let slideTimer = null;
  let pillTimer = null;
  let resizeRaf = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let lastTapTime = 0;

  /* ========================================================================
     1. GPU STAGE AUTO-SCALING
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

  /* ========================================================================
     2. SLOW PROGRESS BAR & AUTO-ADVANCE TIMER
     ======================================================================== */
  function restartProgressBar() {
    progressFill.style.transition = 'none';
    progressFill.style.transform = 'scaleX(0)';
    if (isPaused || document.hidden) return;
    // Trigger next animation frame so browser commits reset cleanly
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (isPaused || document.hidden) return;
        progressFill.style.transition = `transform ${SLIDE_DURATION_MS}ms linear`;
        progressFill.style.transform = 'scaleX(1)';
      });
    });
  }

  function clearAutoTimer() {
    if (slideTimer) {
      clearTimeout(slideTimer);
      slideTimer = null;
    }
  }

  function scheduleNextSlide() {
    clearAutoTimer();
    if (isPaused || document.hidden) return;
    restartProgressBar();
    slideTimer = setTimeout(() => {
      goToSlide(currentIndex + 1);
    }, SLIDE_DURATION_MS);
  }

  function showPill(text) {
    pausePill.textContent = text;
    pausePill.classList.add('show');
    clearTimeout(pillTimer);
    pillTimer = setTimeout(() => pausePill.classList.remove('show'), 1800);
  }

  /* ========================================================================
     3. SLIDE TRANSITION
     ======================================================================== */
  function goToSlide(targetIdx) {
    const total = slides.length;
    const nextIndex = ((targetIdx % total) + total) % total;

    if (nextIndex !== currentIndex) {
      const prevSlide = slides[currentIndex];
      prevSlide.classList.remove('is-active');
      prevSlide.classList.add('is-leaving');
      setTimeout(() => prevSlide.classList.remove('is-leaving'), 1550);
    }

    currentIndex = nextIndex;
    const activeSlide = slides[currentIndex];
    activeSlide.classList.remove('is-leaving');
    activeSlide.classList.add('is-active');

    // Apply matching theme palette smoothly
    const theme = activeSlide.dataset.theme || 'dark';
    stage.classList.remove('theme-dark', 'theme-light', 'theme-teal');
    stage.classList.add(`theme-${theme}`);

    // Update footer metadata & pager dots
    footerNote.textContent = activeSlide.dataset.footnote || 'ภาพวาดประกอบ';
    pageCounter.textContent = `${String(currentIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    dots.forEach((dot, i) => dot.classList.toggle('active', i === currentIndex));

    scheduleNextSlide();
  }

  function togglePause() {
    isPaused = !isPaused;
    if (isPaused) {
      clearAutoTimer();
      progressFill.style.transition = 'none';
      showPill('⏸ พักสไลด์ชั่วคราว (แตะ 2 ครั้งเพื่อเล่นต่อ)');
    } else {
      showPill('▶ เล่นสไลด์อัตโนมัติต่อ');
      scheduleNextSlide();
    }
  }

  /* ========================================================================
     4. INTERACTION (Dot Tap, Swipe, Keyboard, Visibility Pause)
     ======================================================================== */
  pagerDots.addEventListener('click', (e) => {
    const dot = e.target.closest('.pdot');
    if (!dot) return;
    const idx = Number(dot.dataset.slide);
    if (!Number.isNaN(idx)) {
      goToSlide(idx);
    }
  });

  stage.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  stage.addEventListener('touchend', (e) => {
    if (!e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) goToSlide(currentIndex + 1);
      else goToSlide(currentIndex - 1);
      return;
    }

    // Double-tap anywhere outside dots to pause/resume
    if (!e.target.closest('.pager-dots') && Math.abs(dx) < 16 && Math.abs(dy) < 16) {
      const now = Date.now();
      if (now - lastTapTime < 340) {
        togglePause();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    }
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      goToSlide(currentIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      goToSlide(currentIndex - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      togglePause();
    } else if (e.key === 'f' || e.key === 'F') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearAutoTimer();
      progressFill.style.transition = 'none';
    } else if (!isPaused) {
      scheduleNextSlide();
    }
  });

  window.addEventListener('resize', scheduleStageScale, { passive: true });
  window.addEventListener('orientationchange', scheduleStageScale, { passive: true });

  /* ========================================================================
     INITIALIZE EXHIBITION
     ======================================================================== */
  updateStageScale();
  goToSlide(0);
})();
