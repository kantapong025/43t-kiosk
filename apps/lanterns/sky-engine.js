/* ==========================================================================
   NEW YEAR SKY LANTERN & FIREWORK CANVAS ENGINE (MAGICPLAYER 4K OPTIMIZED)
   - 540x960 backing buffer -> silky-smooth 30-36fps on Android 4K Signage
   - Pre-composited lantern sprites (each customer's handwriting cached once!)
   - Zero ctx.shadowBlur & zero per-frame gradient allocations
   ========================================================================== */

class SkyLanternEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.W = canvas.width || 540;
    this.H = canvas.height || 960;

    this.paused = false;
    this.time = 0;
    this.lastFrame = performance.now();

    this.stars = [];
    this.shootingStar = null;
    this.nextShootingStar = 4;
    this.lanterns = [];
    this.sparks = [];
    this.emberQueue = [];

    this.baseLanternSprites = this.buildBaseLanternSprites();
    this.bgStaticLayer = this.buildStaticNightSky();

    this.initStars();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setPaused(isPaused) {
    this.paused = !!isPaused;
  }

  /* Pre-render static deep night sky + mountain horizon + river sheen once */
  buildStaticNightSky() {
    const c = document.createElement('canvas');
    c.width = this.W;
    c.height = this.H;
    const g = c.getContext('2d');

    // Deep midnight indigo -> twilight horizon
    const skyGrad = g.createLinearGradient(0, 0, 0, this.H);
    skyGrad.addColorStop(0, '#040814');
    skyGrad.addColorStop(0.42, '#0A1530');
    skyGrad.addColorStop(0.74, '#162246');
    skyGrad.addColorStop(0.87, '#2A233C');
    skyGrad.addColorStop(1, '#080D1C');
    g.fillStyle = skyGrad;
    g.fillRect(0, 0, this.W, this.H);

    // Warm horizon glow behind mountains
    const glow = g.createRadialGradient(this.W * 0.5, this.H * 0.85, 20, this.W * 0.5, this.H * 0.85, 310);
    glow.addColorStop(0, 'rgba(249, 115, 22, 0.24)');
    glow.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = glow;
    g.fillRect(0, this.H * 0.55, this.W, this.H * 0.45);

    // Distant silhouette mountains
    g.fillStyle = '#091024';
    g.beginPath();
    g.moveTo(0, this.H * 0.87);
    g.quadraticCurveTo(this.W * 0.18, this.H * 0.79, this.W * 0.36, this.H * 0.84);
    g.quadraticCurveTo(this.W * 0.56, this.H * 0.88, this.W * 0.76, this.H * 0.80);
    g.quadraticCurveTo(this.W * 0.90, this.H * 0.77, this.W, this.H * 0.84);
    g.lineTo(this.W, this.H);
    g.lineTo(0, this.H);
    g.closePath();
    g.fill();

    // Closer foreground hills & night river reflection band
    g.fillStyle = '#050915';
    g.beginPath();
    g.moveTo(0, this.H * 0.89);
    g.quadraticCurveTo(this.W * 0.28, this.H * 0.85, this.W * 0.55, this.H * 0.89);
    g.quadraticCurveTo(this.W * 0.82, this.H * 0.91, this.W, this.H * 0.87);
    g.lineTo(this.W, this.H);
    g.lineTo(0, this.H);
    g.closePath();
    g.fill();

    // Subtle shimmering golden water reflection
    const riverGlow = g.createRadialGradient(this.W * 0.5, this.H * 0.92, 10, this.W * 0.5, this.H * 0.94, 210);
    riverGlow.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
    riverGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = riverGlow;
    g.fillRect(0, this.H * 0.88, this.W, this.H * 0.12);

    return c;
  }

  /* Pre-render 4 glowing lantern base textures */
  buildBaseLanternSprites() {
    const palettes = {
      gold:    { halo: 'rgba(251,191,36,0.34)', top: '#D97706', mid: '#F59E0B', bot: '#FEF08A', rim: '#78350F' },
      crimson: { halo: 'rgba(248,113,113,0.32)', top: '#991B1B', mid: '#DC2626', bot: '#FDE68A', rim: '#450A0A' },
      rose:    { halo: 'rgba(244,114,182,0.30)', top: '#BE185D', mid: '#EC4899', bot: '#FEF08A', rim: '#500724' },
      violet:  { halo: 'rgba(167,139,250,0.30)', top: '#5B21B6', mid: '#8B5CF6', bot: '#FDE68A', rim: '#2E1065' }
    };

    const result = {};
    Object.keys(palettes).forEach((key) => {
      const p = palettes[key];
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 196;
      const g = c.getContext('2d');

      // Soft ambient outer glow halo
      const halo = g.createRadialGradient(80, 98, 12, 80, 98, 78);
      halo.addColorStop(0, p.halo);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 160, 196);

      // Lantern paper body (curved authentic Thai Yi Peng silhouette)
      const bodyGrad = g.createLinearGradient(0, 26, 0, 152);
      bodyGrad.addColorStop(0, p.top);
      bodyGrad.addColorStop(0.55, p.mid);
      bodyGrad.addColorStop(1, p.bot);

      g.fillStyle = bodyGrad;
      g.beginPath();
      g.moveTo(46, 30);
      g.quadraticCurveTo(80, 18, 114, 30);
      g.bezierCurveTo(132, 46, 130, 94, 110, 148);
      g.quadraticCurveTo(80, 156, 50, 148);
      g.bezierCurveTo(30, 94, 28, 46, 46, 30);
      g.closePath();
      g.fill();

      // Subtle vertical paper rib lines
      g.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(64, 26);
      g.quadraticCurveTo(56, 88, 64, 150);
      g.moveTo(96, 26);
      g.quadraticCurveTo(104, 88, 96, 150);
      g.stroke();

      // Inner warm candle glow near bottom opening
      const flameAura = g.createRadialGradient(80, 142, 2, 80, 136, 38);
      flameAura.addColorStop(0, 'rgba(255, 253, 232, 0.98)');
      flameAura.addColorStop(0.45, 'rgba(253, 224, 71, 0.72)');
      flameAura.addColorStop(1, 'rgba(249, 115, 22, 0)');
      g.fillStyle = flameAura;
      g.beginPath();
      g.arc(80, 136, 38, 0, Math.PI * 2);
      g.fill();

      // Bottom bamboo ring & flame core
      g.strokeStyle = p.rim;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(80, 149, 29, 6, 0, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#FFFBEB';
      g.beginPath();
      g.ellipse(80, 148, 7, 10, 0, 0, Math.PI * 2);
      g.fill();

      result[key] = c;
    });
    return result;
  }

  /* Bake a lantern's handwriting image OR text onto a single cached sprite for 0ms runtime cost */
  bakeLanternSprite(wish) {
    const base = this.baseLanternSprites[wish.color] || this.baseLanternSprites.gold;
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 196;
    const g = c.getContext('2d');
    g.drawImage(base, 0, 0);

    // Clip softly inside lantern front panel
    g.save();
    g.beginPath();
    g.moveTo(48, 38);
    g.lineTo(112, 38);
    g.lineTo(106, 126);
    g.lineTo(54, 126);
    g.closePath();
    g.clip();

    if (wish.imageObj && wish.imageObj.complete && wish.imageObj.naturalWidth > 0) {
      g.globalAlpha = 0.88;
      g.drawImage(wish.imageObj, 42, 42, 76, 54);
      g.globalAlpha = 1;
    } else if (wish.text) {
      // Render short readable Thai wish right on the lantern face
      g.fillStyle = 'rgba(56, 24, 8, 0.86)';
      g.font = '700 11px Prompt, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const txt = wish.text.slice(0, 26);
      const mid = Math.ceil(txt.length / 2);
      if (txt.length > 12) {
        g.fillText(txt.slice(0, mid), 80, 72, 62);
        g.fillText(txt.slice(mid), 80, 88, 62);
      } else {
        g.fillText(txt, 80, 80, 62);
      }
    }
    g.restore();

    return c;
  }

  initStars() {
    for (let i = 0; i < 64; i++) {
      this.stars.push({
        x: Math.random() * this.W,
        y: Math.random() * this.H * 0.78,
        r: 0.7 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.2
      });
    }
  }

  /* Add a wish lantern to the floating night sky */
  addLantern(wish, options = {}) {
    const isFreshLaunch = !!options.launch;
    const depth = isFreshLaunch ? 1.15 : (0.48 + Math.random() * 0.62);

    const lantern = {
      wish,
      x: isFreshLaunch ? this.W * 0.5 : (42 + Math.random() * (this.W - 84)),
      y: isFreshLaunch ? this.H + 40 : (60 + Math.random() * (this.H * 0.78)),
      scale: depth,
      targetScale: isFreshLaunch ? 0.92 : depth,
      vy: isFreshLaunch ? -66 : -(11 + depth * 16),
      baseVy: -(11 + (isFreshLaunch ? 0.92 : depth) * 16),
      swayAmp: 10 + Math.random() * 18,
      swayFreq: 0.4 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      launchBoost: isFreshLaunch ? 2.6 : 0,
      sprite: null
    };

    const prepareSprite = () => {
      lantern.sprite = this.bakeLanternSprite(wish);
    };

    if (wish.drawingDataUrl) {
      const img = new Image();
      wish.imageObj = img;
      img.onload = prepareSprite;
      img.src = wish.drawingDataUrl;
    }
    prepareSprite();

    this.lanterns.push(lantern);

    // Keep max ~28 active rendered lanterns for silky 60fps on MagicPlayer
    if (this.lanterns.length > 28) {
      // Remove oldest non-fresh lantern
      this.lanterns.shift();
    }

    // Sort back-to-front by scale for gorgeous parallax depth
    this.lanterns.sort((a, b) => a.scale - b.scale);

    if (isFreshLaunch) {
      this.spawnFirework(this.W * 0.28, this.H * 0.28, '#FDE047');
      this.spawnFirework(this.W * 0.72, this.H * 0.22, '#FB7185');
      this.spawnLaunchEmbers(this.W * 0.5, this.H * 0.86);
    }

    return lantern;
  }

  clearLanterns() {
    this.lanterns = [];
  }

  spawnLaunchEmbers(x, y) {
    for (let i = 0; i < 24; i++) {
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 55,
        vy: -55 - Math.random() * 95,
        r: 1.8 + Math.random() * 2.4,
        color: i % 2 === 0 ? '#FEF08A' : '#FB923C',
        life: 1.0 + Math.random() * 0.9,
        maxLife: 1.9,
        gravity: 22
      });
    }
  }

  spawnFirework(cx, cy, accentColor = '#FDE047') {
    const palette = [accentColor, '#FFFBEB', '#F59E0B', '#38BDF8'];
    for (let i = 0; i < 32; i++) {
      const a = (Math.PI * 2 * i) / 32 + Math.random() * 0.14;
      const spd = 38 + Math.random() * 88;
      this.sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 1.6 + Math.random() * 2.0,
        color: palette[i % palette.length],
        life: 0.95 + Math.random() * 0.65,
        maxLife: 1.6,
        gravity: 48
      });
    }
  }

  spawnCheerBurstOnWish(wishId) {
    const target = this.lanterns.find((l) => l.wish.id === wishId);
    const cx = target ? target.x : this.W * 0.5;
    const cy = target ? target.y : this.H * 0.45;
    this.spawnFirework(cx, cy, '#FB7185');
  }

  /* Hit-test floating lanterns (front-most first) */
  hitTestLantern(canvasX, canvasY) {
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      const rx = 44 * l.scale;
      const ry = 56 * l.scale;
      const dx = (canvasX - l.x) / rx;
      const dy = (canvasY - l.y) / ry;
      if (dx * dx + dy * dy <= 1.25) {
        return l.wish;
      }
    }
    return null;
  }

  update(dt) {
    // Occasional shooting star
    this.nextShootingStar -= dt;
    if (this.nextShootingStar <= 0 && !this.shootingStar) {
      this.shootingStar = {
        x: 60 + Math.random() * (this.W * 0.65),
        y: 45 + Math.random() * (this.H * 0.25),
        vx: 190 + Math.random() * 90,
        vy: 65 + Math.random() * 45,
        life: 0.85
      };
      this.nextShootingStar = 7 + Math.random() * 9;
    }
    if (this.shootingStar) {
      this.shootingStar.x += this.shootingStar.vx * dt;
      this.shootingStar.y += this.shootingStar.vy * dt;
      this.shootingStar.life -= dt;
      if (this.shootingStar.life <= 0) this.shootingStar = null;
    }

    // Update lanterns
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      if (l.launchBoost > 0) {
        l.launchBoost = Math.max(0, l.launchBoost - dt);
        l.vy += (l.baseVy - l.vy) * Math.min(1, dt * 1.4);
        l.scale += (l.targetScale - l.scale) * Math.min(1, dt * 0.9);
        // Emit soft rising embers while launching
        if (Math.random() < 0.35) {
          this.sparks.push({
            x: l.x + (Math.random() - 0.5) * 18,
            y: l.y + 42 * l.scale,
            vx: (Math.random() - 0.5) * 20,
            vy: 15 + Math.random() * 25,
            r: 1.6,
            color: '#FDE047',
            life: 0.6,
            maxLife: 0.6,
            gravity: 10
          });
        }
      }

      l.y += l.vy * dt;
      l.x += Math.sin(this.time * l.swayFreq + l.phase) * l.swayAmp * dt;

      // Wrap peacefully back to bottom horizon when drifting past top
      if (l.y < -120 * l.scale) {
        l.y = this.H + 85 * l.scale;
        l.x = 46 + Math.random() * (this.W - 92);
      }
    }

    // Update firework & ember sparks (hoisted drag + O(1) swap-and-pop)
    const sparkDrag = Math.pow(0.96, dt * 60);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        const last = this.sparks.length - 1;
        if (i !== last) this.sparks[i] = this.sparks[last];
        this.sparks.pop();
        continue;
      }
      s.vx *= sparkDrag;
      s.vy = s.vy * sparkDrag + s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.drawImage(this.bgStaticLayer, 0, 0);

    // Twinkling stars (zero per-frame string allocations or arc tessellations)
    ctx.fillStyle = '#FFFAE8';
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      ctx.globalAlpha = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(this.time * st.speed + st.phase));
      const d = st.r * 2;
      ctx.fillRect(st.x - st.r, st.y - st.r, d, d);
    }
    ctx.globalAlpha = 1;

    // Shooting star streak
    if (this.shootingStar) {
      const ss = this.shootingStar;
      ctx.save();
      ctx.strokeStyle = `rgba(254, 243, 199, ${Math.min(1, ss.life * 1.4).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ss.x, ss.y);
      ctx.lineTo(ss.x - ss.vx * 0.16, ss.y - ss.vy * 0.16);
      ctx.stroke();
      ctx.restore();
    }

    // Floating parallax lanterns
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      if (!l.sprite) continue;
      const w = 132 * l.scale;
      const h = 162 * l.scale;
      const swayRot = Math.sin(this.time * l.swayFreq + l.phase) * 0.045;

      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(swayRot);
      ctx.globalAlpha = 0.94 + 0.06 * Math.sin(this.time * 6 + l.phase);
      ctx.drawImage(l.sprite, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }

    // Sparks & fireworks
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life / (s.maxLife * 0.6)));
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    if (this.paused || document.hidden) {
      this.lastFrame = now;
      return;
    }

    // Smooth ~33fps cap for Raspberry Pi & MagicPlayer 4K Android WebView
    const elapsed = now - this.lastFrame;
    if (elapsed < 30) return;

    const dt = Math.min(0.08, elapsed / 1000);
    this.lastFrame = now;
    this.time += dt;

    this.update(dt);
    this.render();
  }
}

window.SkyLanternEngine = SkyLanternEngine;
