/* Virtual Talk Motion & Particle Engine (GSAP + Ambient Particles) */
(function () {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Hide page loader smoothly
  window.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('vt-loader');
    if (loader) {
      setTimeout(() => loader.classList.add('hidden'), 120);
    }

    if (!prefersReduced && window.gsap) {
      gsap.from('.vt-topbar', { y: -14, opacity: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity' });
      const cards = document.querySelectorAll('.vt-card');
      if (cards.length) {
        gsap.from(cards, {
          y: 20,
          opacity: 0,
          duration: 0.5,
          stagger: 0.055,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    }

    // Subtle magnetic hover on primary buttons
    if (!prefersReduced) {
      document.querySelectorAll('.vt-btn-primary, .vt-btn-accent').forEach((btn) => {
        btn.addEventListener('mousemove', (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.12;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.12;
          btn.style.transform = `translate(${dx}px, ${dy - 2}px)`;
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.transform = '';
        });
      });
    }
  });

  // Lightweight floating ambient particles
  const canvas = document.getElementById('vt-particles-canvas');
  if (canvas && !prefersReduced) {
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const count = window.innerWidth < 768 ? 22 : 42;
    const colors = ['rgba(118,87,255,0.45)', 'rgba(67,139,255,0.4)', 'rgba(214,91,255,0.35)'];

    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.2,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.25,
      color: colors[i % colors.length],
    }));

    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }
})();
