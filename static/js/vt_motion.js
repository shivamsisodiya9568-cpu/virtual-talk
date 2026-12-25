/* Virtual Talk Liquid Glass Motion & Particle Engine (GSAP + Ambient Particles) */
(function () {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isLowPerf = document.documentElement.classList.contains('vt-low-perf');

  window.vtShowLoader = function (statusText) {
    const loader = document.getElementById('vt-loader');
    const statusEl = document.getElementById('vt-loader-status');
    if (!loader) return;
    if (statusEl) statusEl.textContent = statusText || '';
    loader.classList.remove('hidden');
  };

  window.vtHideLoader = function () {
    const loader = document.getElementById('vt-loader');
    if (loader) loader.classList.add('hidden');
  };

  // Hide page loader smoothly on load
  window.addEventListener('DOMContentLoaded', () => {
    const loader = document.getElementById('vt-loader');
    if (loader) {
      setTimeout(() => loader.classList.add('hidden'), prefersReduced ? 40 : 240);
    }

    if (!prefersReduced && window.gsap) {
      gsap.from('.vt-topbar', { y: -12, opacity: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform,opacity' });
      const cards = document.querySelectorAll('.vt-card:not(.vt-no-anim)');
      if (cards.length) {
        gsap.from(cards, {
          y: 18,
          opacity: 0,
          scale: 0.985,
          duration: 0.48,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
      const heroStage = document.querySelector('.vt-hero-3d-stage');
      if (heroStage) {
        gsap.from(heroStage, {
          scale: 0.96,
          opacity: 0,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }
    }

    // Subtle magnetic hover on primary & accent buttons (desktop pointer only)
    if (!prefersReduced && !isLowPerf && window.matchMedia('(pointer: fine)').matches) {
      document.querySelectorAll('.vt-btn-primary, .vt-btn-accent').forEach((btn) => {
        btn.addEventListener('mousemove', (e) => {
          const rect = btn.getBoundingClientRect();
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.1;
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.1;
          btn.style.transform = `translate(${dx}px, ${dy - 2}px)`;
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.transform = '';
        });
      });

      // Subtle cursor parallax on ambient aurora orbs
      const orbs = document.querySelectorAll('.vt-orb');
      if (orbs.length) {
        let rafId = null;
        window.addEventListener('mousemove', (e) => {
          if (rafId) return;
          rafId = requestAnimationFrame(() => {
            const nx = (e.clientX / window.innerWidth - 0.5) * 24;
            const ny = (e.clientY / window.innerHeight - 0.5) * 24;
            orbs.forEach((orb, idx) => {
              const factor = (idx + 1) * 0.45;
              orb.style.marginLeft = `${nx * factor}px`;
              orb.style.marginTop = `${ny * factor}px`;
            });
            rafId = null;
          });
        }, { passive: true });
      }
    }

    // Smooth branded transition for room & auth navigation
    document.querySelectorAll('a[data-vt-nav-loader]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        window.vtShowLoader(link.getAttribute('data-vt-nav-loader') || 'Entering world...');
      });
    });

    // Smooth branded transition on login/signup form submit
    document.querySelectorAll('form[data-vt-auth-form]').forEach((form) => {
      form.addEventListener('submit', () => {
        const msg = form.getAttribute('data-vt-auth-form') || 'Signing you in...';
        window.vtShowLoader(msg);
      });
    });
  });

  // Ensure back/forward cache restores without stuck loader
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) window.vtHideLoader();
  });

  // Lightweight floating ambient particles
  const canvas = document.getElementById('vt-particles-canvas');
  if (canvas && !prefersReduced) {
    const ctx = canvas.getContext('2d');
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const count = isLowPerf ? 14 : (window.innerWidth < 768 ? 20 : 38);
    const colors = ['rgba(118,87,255,0.42)', 'rgba(67,139,255,0.38)', 'rgba(214,91,255,0.3)'];

    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.1 + Math.random() * 2.0,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.14 - Math.random() * 0.22,
      color: colors[i % colors.length],
    }));

    window.addEventListener('resize', () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }, { passive: true });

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
