/* Virtual Talk — Hero Dotted Globe (Vanilla JS recreation of freedesignmd hero-climate-data)
 * Procedural Fibonacci-sphere continents, pulsing great-circle connection arcs,
 * spring-damped pointer tilt, off-screen/tab pause, and reduced-motion support.
 */
(function () {
  const NODES = [
    [51.5, -0.1], [48.8, 2.3], [40.4, -3.7], [37.7, -122.4], [40.7, -74.0],
    [34.0, -118.2], [43.6, -79.4], [-23.5, -46.6], [-33.8, 151.2], [35.6, 139.7],
    [1.35, 103.8], [25.2, 55.3], [28.6, 77.2], [19.0, 72.8], [59.3, 18.0],
    [52.5, 13.4], [37.5, 127.0], [-1.2, 36.8],
  ];
  const ARCS = [
    [0, 1], [1, 2], [0, 4], [4, 6], [4, 3], [3, 5], [3, 9], [9, 16],
    [16, 10], [10, 12], [12, 13], [13, 11], [11, 1], [14, 15], [15, 0],
    [7, 2], [8, 10], [11, 17],
  ];
  const BLOBS = [
    [50, 10, 22], [60, 60, 30], [45, 95, 28], [30, 110, 18], [22, 78, 12],
    [25, 45, 12], [8, 20, 22], [-12, 25, 20], [-28, 25, 10], [50, -100, 24],
    [60, -110, 18], [35, -95, 16], [68, -45, 10], [15, -90, 6], [-8, -60, 18],
    [-25, -60, 13], [-42, -68, 6], [-25, 134, 16], [0, 115, 6], [-4, 140, 5],
    [36, 138, 4], [64, 100, 16], [8, 0, 10],
  ];

  function hash(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function vnoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function isLand(lat, lon) {
    let v = 0;
    for (const [la, lo, r] of BLOBS) {
      let dl = lon - lo;
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      const d = Math.hypot((lat - la) * 1.1, dl * Math.cos((lat * Math.PI) / 180));
      v = Math.max(v, 1 - d / r);
    }
    v += (vnoise(lon / 9 + 20, lat / 9 + 20) - 0.5) * 0.7;
    return v > 0.12;
  }

  function initHeroGlobe() {
    const canvas = document.getElementById('vt-hero-globe');
    if (!canvas) return;
    const host = canvas.closest('[data-vt-globe-host]') || canvas.parentElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isLowPerf = document.documentElement.classList.contains('vt-low-perf');

    const N = isLowPerf ? 2600 : 4400;
    const pts = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * i;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      const lat = (Math.asin(y) * 180) / Math.PI;
      const lon = (Math.atan2(z, x) * 180) / Math.PI;
      const land = isLand(lat, lon);
      if (land || i % 6 === 0) pts.push({ x, y, z, land });
    }

    const toVec = (lat, lon) => {
      const la = (lat * Math.PI) / 180;
      const lo = (lon * Math.PI) / 180;
      return { x: Math.cos(la) * Math.cos(lo), y: Math.sin(la), z: Math.cos(la) * Math.sin(lo) };
    };
    const nv = NODES.map(([la, lo]) => toVec(la, lo));

    const arcs = ARCS.filter(([a, b]) => a < nv.length && b < nv.length).map(([a, b], k) => {
      const A = nv[a];
      const B = nv[b];
      const dot = Math.max(-1, Math.min(1, A.x * B.x + A.y * B.y + A.z * B.z));
      const om = Math.acos(dot);
      const seg = [];
      const S = 44;
      for (let i = 0; i <= S; i++) {
        const t = i / S;
        const s1 = Math.sin((1 - t) * om) / Math.sin(om || 1);
        const s2 = Math.sin(t * om) / Math.sin(om || 1);
        const lift = 1 + Math.sin(t * Math.PI) * (0.09 + om * 0.13);
        seg.push({
          x: (A.x * s1 + B.x * s2) * lift,
          y: (A.y * s1 + B.y * s2) * lift,
          z: (A.z * s1 + B.z * s2) * lift,
        });
      }
      return { seg, phase: (k * 0.37) % 1, speed: 0.18 + ((k * 13) % 7) * 0.024, colorIdx: k % 3 };
    });

    let W = 0;
    let H = 0;
    let dpr = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    resize();
    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(canvas);
    } else {
      window.addEventListener('resize', resize, { passive: true });
    }

    const sp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    if (host && !reduced) {
      host.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const r = host.getBoundingClientRect();
        sp.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        sp.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      }, { passive: true });
      host.addEventListener('pointerleave', () => {
        sp.tx = 0;
        sp.ty = 0;
      }, { passive: true });
    }

    let visible = true;
    if (window.IntersectionObserver && host) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
      }).observe(host);
    }

    const arcColors = ['#75E3F5', '#66A7FF', '#8B75FF'];
    const t0 = performance.now();
    let last = t0;

    function proj(p, cy, sy, cx, sx, R, ox, oy) {
      const x1 = p.x * cy + p.z * sy;
      const z1 = -p.x * sy + p.z * cy;
      const y2 = p.y * cx - z1 * sx;
      const z2 = p.y * sx + z1 * cx;
      return { x: ox + x1 * R, y: oy - y2 * R, z: z2 };
    }

    function drawFrame(now) {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (!reduced) {
        for (let i = 0; i < 2; i++) {
          const h = dt / 2;
          sp.vx += ((-380 * (sp.x - sp.tx) - 30 * sp.vx) / 4) * h;
          sp.vy += ((-380 * (sp.y - sp.ty) - 30 * sp.vy) / 4) * h;
          sp.x += sp.vx * h;
          sp.y += sp.vy * h;
        }
      }

      const t = reduced ? 0 : Math.max(0, (now - t0) / 1000);
      const rotY = 2.0 + t * 0.075 + sp.x * 0.38;
      const rotX = -0.28 + sp.y * 0.2;
      const cy = Math.cos(rotY);
      const sy = Math.sin(rotY);
      const cx = Math.cos(rotX);
      const sx = Math.sin(rotX);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const ox = W / 2;
      const oy = H / 2;
      const R = Math.min(W, H) * 0.41;

      // Soft atmospheric sphere glow
      const halo = ctx.createRadialGradient(ox, oy, R * 0.55, ox, oy, R * 1.24);
      halo.addColorStop(0, 'rgba(102, 167, 255, 0.14)');
      halo.addColorStop(0.65, 'rgba(139, 117, 255, 0.07)');
      halo.addColorStop(1, 'rgba(8, 9, 13, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(ox, oy, R * 1.24, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rim circle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox, oy, R, 0, Math.PI * 2);
      ctx.stroke();

      // Dotted continents & subtle ocean grid
      for (const p of pts) {
        const q = proj(p, cy, sy, cx, sx, R, ox, oy);
        if (q.z < -0.15) continue;
        const depth = Math.max(0, (q.z + 0.15) / 1.15);
        if (p.land) {
          ctx.fillStyle = `rgba(195, 224, 255, ${(0.18 + depth * 0.68).toFixed(2)})`;
          const sz = 1.0 + depth * 1.15;
          ctx.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz);
        } else {
          ctx.fillStyle = `rgba(102, 167, 255, ${(0.04 + depth * 0.10).toFixed(2)})`;
          ctx.fillRect(q.x - 0.6, q.y - 0.6, 1.2, 1.2);
        }
      }

      // Great-circle pulsing message arcs
      arcs.forEach((arc) => {
        const col = arcColors[arc.colorIdx];
        ctx.beginPath();
        let started = false;
        for (const s of arc.seg) {
          const q = proj(s, cy, sy, cx, sx, R, ox, oy);
          if (q.z < -0.05) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(q.x, q.y);
            started = true;
          } else {
            ctx.lineTo(q.x, q.y);
          }
        }
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Moving light pulse along arc
        const headIdx = Math.floor(((arc.phase + t * arc.speed) % 1) * (arc.seg.length - 1));
        const head = proj(arc.seg[headIdx], cy, sy, cx, sx, R, ox, oy);
        if (head.z > -0.02) {
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(head.x, head.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });

      // Glowing friend nodes
      nv.forEach((n, idx) => {
        const q = proj(n, cy, sy, cx, sx, R, ox, oy);
        if (q.z < 0) return;
        const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + idx);
        const col = arcColors[idx % 3];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.22 * pulse;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(q.x, q.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });
    }

    function loop(now) {
      if (visible && !document.hidden) {
        drawFrame(now);
      }
      if (!reduced) requestAnimationFrame(loop);
    }

    drawFrame(performance.now());
    if (!reduced) requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeroGlobe);
  } else {
    initHeroGlobe();
  }
})();
