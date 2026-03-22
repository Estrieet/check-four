/**
 * JARVIS ParticleEngine — Animated background particles.
 */
'use strict';

const ParticleEngine = (() => {
  function init() {
    const canvas = $id('pcanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W, H, pts = [];

    const resize = () => {
      W = canvas.width  = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };

    class Particle {
      constructor() { this.reset(); }
      reset() {
        this.x  = Math.random() * W;
        this.y  = Math.random() * H;
        this.sz = Math.random() * 1.5 + 0.3;
        this.vx = (Math.random() - 0.5) * 0.22;
        this.vy = (Math.random() - 0.5) * 0.22;
        this.lf = 0;
        this.mx = Math.random() * 280 + 120;
        this.op = Math.random() * 0.35 + 0.05;
      }
      update() {
        this.x += this.vx; this.y += this.vy; this.lf++;
        if (this.lf > this.mx || this.x < 0 || this.x > W || this.y < 0 || this.y > H)
          this.reset();
      }
      draw() {
        const f = Math.min(this.lf / 30, 1) * Math.min((this.mx - this.lf) / 30, 1);
        ctx.globalAlpha = this.op * f;
        ctx.fillStyle   = '#7fbbf0';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    resize();
    pts = Array.from({ length: 55 }, () => new Particle());
    window.addEventListener('resize', resize);

    (function loop() {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      pts.forEach(p => { p.update(); p.draw(); });
      ctx.globalAlpha = 1;
      requestAnimationFrame(loop);
    })();
  }

  return { init };
})();

window.ParticleEngine = ParticleEngine;
