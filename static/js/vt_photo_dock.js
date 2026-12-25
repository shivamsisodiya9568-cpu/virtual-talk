/* Virtual Talk Photo Dock — Vanilla JS recreation inspired by freedesignmd photo-dock
 * Smooth Gaussian pointer magnification, neighbor spacing, floating labels,
 * keyboard focus support, click hop animation, reduced-motion & touch safe.
 */
(function () {
  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchOnly = () =>
    window.matchMedia && window.matchMedia('(hover: none)').matches;

  function initPhotoDock(root) {
    if (!root || root.dataset.vtPdInit === '1') return;
    root.dataset.vtPdInit = '1';

    const bar = root.querySelector('.vt-pd-bar');
    const tiles = Array.from(root.querySelectorAll('.vt-pd-tile'));
    if (!bar || !tiles.length) return;

    const size = parseFloat(root.dataset.size || '54');
    const magnify = parseFloat(root.dataset.magnify || '1.68');
    const reach = parseFloat(root.dataset.reach || '128');
    const gap = parseFloat(getComputedStyle(root).getPropertyValue('--vt-pd-gap')) || 9;
    const pitch = size + gap;

    let pointerX = null;
    let focusedIdx = null;

    function resetTiles() {
      tiles.forEach((tile) => {
        tile.style.width = `${size}px`;
        tile.style.height = `${size}px`;
        tile.removeAttribute('data-active');
      });
    }

    function applyMagnification() {
      if (prefersReduced() || isTouchOnly()) {
        resetTiles();
        return;
      }
      const center =
        pointerX !== null
          ? pointerX
          : focusedIdx !== null
          ? 8 + focusedIdx * pitch + size / 2
          : null;

      if (center === null) {
        resetTiles();
        return;
      }

      let bestIdx = 0;
      let bestDist = Infinity;
      const sigma = reach / 2.2;
      const denom = 2 * sigma * sigma;

      tiles.forEach((tile, i) => {
        const tileCenter = 8 + i * pitch + size / 2;
        const d = center - tileCenter;
        const absD = Math.abs(d);
        if (absD < bestDist) {
          bestDist = absD;
          bestIdx = i;
        }
        const scale = 1 + (magnify - 1) * Math.exp(-(d * d) / denom);
        const dim = Math.round(size * scale * 10) / 10;
        tile.style.width = `${dim}px`;
        tile.style.height = `${dim}px`;
      });

      tiles.forEach((tile, i) => {
        if (i === bestIdx) tile.setAttribute('data-active', 'true');
        else tile.removeAttribute('data-active');
      });
    }

    resetTiles();

    bar.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = bar.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      applyMagnification();
    });

    bar.addEventListener('pointerleave', () => {
      pointerX = null;
      applyMagnification();
    });

    tiles.forEach((tile, i) => {
      tile.addEventListener('focus', () => {
        focusedIdx = i;
        applyMagnification();
      });
      tile.addEventListener('blur', () => {
        if (focusedIdx === i) focusedIdx = null;
        applyMagnification();
      });
      tile.addEventListener('click', () => {
        tile.removeAttribute('data-hit');
        void tile.offsetWidth;
        tile.setAttribute('data-hit', 'true');
      });
      tile.addEventListener('animationend', () => {
        tile.removeAttribute('data-hit');
      });
    });
  }

  window.vtInitPhotoDocks = function () {
    document.querySelectorAll('[data-vt-photo-dock]').forEach(initPhotoDock);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.vtInitPhotoDocks);
  } else {
    window.vtInitPhotoDocks();
  }
})();
