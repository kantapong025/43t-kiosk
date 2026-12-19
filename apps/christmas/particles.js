/* ==========================================================================
   ULTRA-LIGHT AMBIENT SNOW ENGINE FOR MAGICPLAYER 4K SIGNAGE
   - 270x480 backing buffer (64x fewer pixels than 4K!)
   - Smooth 30fps ambient cap + auto-pause during box opening
   - Cached offscreen sprites (zero per-frame gradient allocations)
   ========================================================================== */

class ChristmasParticleEngine {
  constructor(bgCanvas) {
    this.bgCanvas = bgCanvas;
    this.bgW = bgCanvas.width || 270;
    this.bgH = bgCanvas.height || 480;
    this.bgCtx = bgCanvas.getContext('2d', { alpha: true });

    this.snowflakes = [];
    this.bokehOrbs = [];
    this.ambientPaused = false;

    this.sprites = this.buildSprites();
    this.lastRender = performance.now();
    this.time = 0;

    this.initAmbient();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  buildSprites() {
    const makeGlow = (size, inner, mid) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const half = size / 2;
      const grad = g.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, inner);
      grad.addColorStop(0.48, mid);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      return c;
    };

    return {
      snow: makeGlow(16, 'rgba(255,252,245,0.95)', 'rgba(255,252,245,0.45)'),
      bokehGold: makeGlow(64, 'rgba(255,226,142,0.22)', 'rgba(244,194,92,0.08)'),
      bokehRuby: makeGlow(64, 'rgba(255,135,140,0.13)', 'rgba(220,75,90,0.04)')
    };
  }

  initAmbient() {
    for (let i = 0; i < 42; i++) {
      const layer = Math.random();
      const size = layer < 0.6 ? 2 + Math.random() * 1.6 : 3.8 + Math.random() * 2.8;
      this.snowflakes.push({
        x: Math.random() * this.bgW,
        y: Math.random() * this.bgH,
        size,
        speedY: 9 + size * 2.5 + Math.random() * 6,
        driftAmp: 3 + Math.random() * 7,
        driftFreq: 0.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + (size / 7) * 0.6
      });
    }

    for (let i = 0; i < 8; i++) {
      this.bokehOrbs.push({
        x: Math.random() * this.bgW,
        y: Math.random() * this.bgH,
        size: 24 + Math.random() * 34,
        speedY: -2.5 - Math.random() * 4.5,
        phase: Math.random() * Math.PI * 2,
        sprite: i % 3 === 0 ? this.sprites.bokehRuby : this.sprites.bokehGold
      });
    }
  }

  setAmbientPaused(isPaused) {
    this.ambientPaused = !!isPaused;
  }

  renderFrame(dt) {
    const ctx = this.bgCtx;
    ctx.clearRect(0, 0, this.bgW, this.bgH);

    for (let i = 0; i < this.bokehOrbs.length; i++) {
      const b = this.bokehOrbs[i];
      b.y += b.speedY * dt;
      if (b.y < -b.size) {
        b.y = this.bgH + b.size;
        b.x = Math.random() * this.bgW;
      }
      ctx.globalAlpha = 0.72 + 0.28 * Math.sin(this.time + b.phase);
      const half = b.size * 0.5;
      ctx.drawImage(b.sprite, b.x - half, b.y - half, b.size, b.size);
    }

    const snowSprite = this.sprites.snow;
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      f.y += f.speedY * dt;
      const drawX = f.x + Math.sin(this.time * f.driftFreq + f.phase) * f.driftAmp;
      if (f.y > this.bgH + f.size) {
        f.y = -f.size;
        f.x = Math.random() * this.bgW;
      }
      ctx.globalAlpha = f.alpha;
      const half = f.size * 0.5;
      ctx.drawImage(snowSprite, drawX - half, f.y - half, f.size, f.size);
    }

    ctx.globalAlpha = 1;
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    if (this.ambientPaused || document.hidden) {
      this.lastRender = now;
      return;
    }

    // Smooth ~30fps ambient snow cap saves 50% CPU/GPU on Raspberry Pi & MagicPlayer SoCs
    const elapsed = now - this.lastRender;
    if (elapsed < 32) return;

    const dt = Math.min(0.08, elapsed / 1000);
    this.lastRender = now;
    this.time += dt;
    this.renderFrame(dt);
  }
}

window.ChristmasParticleEngine = ChristmasParticleEngine;
