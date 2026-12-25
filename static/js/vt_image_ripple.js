/* Virtual Talk — WebGL Image Ripple (Vanilla JS recreation of freedesignmd image-ripple)
 * Ping-pong 16-bit RGBA8 wave simulation with chromatic refraction & wet sheen.
 * Sleeps automatically when settled. Supports image URLs or procedural glass themes.
 */
(function () {
  const HEAD = (gl2) =>
    (gl2 ? '#version 300 es\n' : '') +
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    (gl2 ? '#define texture2D texture\n#define gl_FragColor fdOut\nout vec4 fdOut;\n' : '');

  const CODEC = `
float dec(vec2 c){ vec2 b = floor(c * 255. + .5); return (b.x * 256. + b.y) / 65535. * 2. - 1.; }
vec2 enc(float v){ float x = floor(clamp(v * .5 + .5, 0., 1.) * 65535. + .5); float hi = floor(x / 256.); return vec2(hi, x - hi * 256.) / 255.; }
`;

  const SIM = `
uniform sampler2D uState;
uniform vec2 uSimRes;
uniform vec4 uDrops[4];
uniform float uDamp;
${CODEC}
void main(){
  vec2 t = 1. / uSimRes;
  vec2 uv = gl_FragCoord.xy * t;
  vec4 c = texture2D(uState, uv);
  float h = dec(c.rg);
  float p = dec(c.ba);
  float n = dec(texture2D(uState, uv + vec2(t.x, 0.)).rg) + dec(texture2D(uState, uv - vec2(t.x, 0.)).rg)
          + dec(texture2D(uState, uv + vec2(0., t.y)).rg) + dec(texture2D(uState, uv - vec2(0., t.y)).rg);
  float nh = (n * .5 - p) * uDamp;
  for (int i = 0; i < 4; i++) {
    vec4 d = uDrops[i];
    if (d.w == 0.) continue;
    float r = length(gl_FragCoord.xy - d.xy) / d.z;
    if (r < 1.) nh += d.w * (.5 + .5 * cos(3.14159 * r));
  }
  gl_FragColor = vec4(enc(nh), enc(h));
}
`;

  const DRAW = `
uniform sampler2D uState;
uniform sampler2D uImg;
uniform vec2 uRes;
uniform vec2 uSimRes;
uniform vec2 uImgSize;
uniform float uStrength;
uniform float uChroma;
${CODEC}
float hAt(vec2 uv){
  vec2 p = uv * uSimRes - .5;
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 t = 1. / uSimRes;
  float a = dec(texture2D(uState, (i + vec2(.5, .5)) * t).rg);
  float b = dec(texture2D(uState, (i + vec2(1.5, .5)) * t).rg);
  float c = dec(texture2D(uState, (i + vec2(.5, 1.5)) * t).rg);
  float d = dec(texture2D(uState, (i + vec2(1.5, 1.5)) * t).rg);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
vec2 cover(vec2 uv){
  float ra = uRes.x / uRes.y;
  float ia = uImgSize.x / uImgSize.y;
  vec2 s = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.);
  return (uv - .5) * s + .5;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 e = 1. / uSimRes;
  float gx = hAt(uv + vec2(e.x, 0.)) - hAt(uv - vec2(e.x, 0.));
  float gy = hAt(uv + vec2(0., e.y)) - hAt(uv - vec2(0., e.y));
  vec2 g = vec2(gx, gy);
  vec2 off = g * .055 * uStrength;
  float ch = uChroma * .24;
  vec3 col;
  col.r = texture2D(uImg, cover(uv + off * (1. + ch))).r;
  col.g = texture2D(uImg, cover(uv + off)).g;
  col.b = texture2D(uImg, cover(uv + off * (1. - ch))).b;
  vec3 n = normalize(vec3(-g * 9., 1.));
  vec3 H = normalize(vec3(-.35, .55, 1.));
  float base = pow(H.z / length(H), 90.);
  float spec = max(pow(max(dot(n, H), 0.), 90.) - base, 0.);
  col += spec * .45;
  col *= 1. + (gy - gx) * 1.2;
  gl_FragColor = vec4(col, 1.);
}
`;

  const BLIT_VS = (gl2) =>
    (gl2 ? '#version 300 es\nin vec2 aP;' : 'attribute vec2 aP;') + 'void main(){gl_Position=vec4(aP,0.,1.);}';

  function drawProceduralArt(theme, w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    if (theme === 'lounge') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#10141c');
      g.addColorStop(0.55, '#1d222c');
      g.addColorStop(1, '#2f2924');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const r1 = ctx.createRadialGradient(w * 0.72, h * 0.25, 10, w * 0.72, h * 0.25, w * 0.6);
      r1.addColorStop(0, 'rgba(255, 212, 168, 0.34)');
      r1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, w, h);
      // Architectural arches
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.beginPath();
      ctx.arc(w * 0.35, h * 0.62, w * 0.28, Math.PI, 0);
      ctx.lineTo(w * 0.63, h);
      ctx.lineTo(w * 0.07, h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w * 0.35, h * 0.62, w * 0.28, Math.PI, 0);
      ctx.stroke();
    } else if (theme === 'chat') {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#0a0f1c');
      g.addColorStop(0.5, '#121d33');
      g.addColorStop(1, '#102430');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const r1 = ctx.createRadialGradient(w * 0.28, h * 0.3, 10, w * 0.28, h * 0.3, w * 0.62);
      r1.addColorStop(0, 'rgba(102, 167, 255, 0.36)');
      r1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, w, h);
      const r2 = ctx.createRadialGradient(w * 0.78, h * 0.68, 10, w * 0.78, h * 0.68, w * 0.55);
      r2.addColorStop(0, 'rgba(117, 227, 245, 0.28)');
      r2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = r2;
      ctx.fillRect(0, 0, w, h);
      // Translucent concentric rings
      ctx.strokeStyle = 'rgba(117, 227, 245, 0.16)';
      ctx.lineWidth = 1.6;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(w * 0.52, h * 0.48, i * (w * 0.11), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#100e1c');
      g.addColorStop(0.55, '#191530');
      g.addColorStop(1, '#111624');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const r1 = ctx.createRadialGradient(w * 0.65, h * 0.35, 10, w * 0.65, h * 0.35, w * 0.6);
      r1.addColorStop(0, 'rgba(139, 117, 255, 0.38)');
      r1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = r1;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.roundRect(w * (0.1 + i * 0.12), h * (0.18 + (i % 3) * 0.12), w * 0.32, h * 0.42, 24);
        ctx.fill();
      }
    }
    return c;
  }

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    return sh;
  }
  function link(gl, vsSrc, fsSrc) {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }
  function makeTex(gl, w, h, data) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return tex;
  }

  function initRipple(el) {
    if (!el || el.dataset.vtRippleInit === '1') return;
    el.dataset.vtRippleInit = '1';

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const theme = el.dataset.rippleTheme || 'chat';
    const srcUrl = el.dataset.rippleSrc || '';

    const canvas = document.createElement('canvas');
    canvas.className = 'vt-ripple-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);

    const artCanvas = drawProceduralArt(theme, 640, 480);

    // Static fallback for reduced motion or no WebGL
    const gl2 = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false });
    const gl = gl2 || canvas.getContext('webgl', { antialias: false, alpha: false, depth: false });
    if (!gl || reduced) {
      canvas.style.backgroundImage = `url(${srcUrl || artCanvas.toDataURL()})`;
      canvas.style.backgroundSize = 'cover';
      canvas.style.backgroundPosition = 'center';
      return;
    }

    const isGl2 = Boolean(gl2);
    const simProg = link(gl, BLIT_VS(isGl2), HEAD(isGl2) + SIM);
    const drawProg = link(gl, BLIT_VS(isGl2), HEAD(isGl2) + DRAW);
    if (!simProg || !drawProg) return;

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const simRes = [160, 120];
    const zero = new Uint8Array(simRes[0] * simRes[1] * 4);
    for (let i = 0; i < zero.length; i += 4) {
      zero[i] = 128; zero[i + 1] = 0; zero[i + 2] = 128; zero[i + 3] = 0;
    }
    let texA = makeTex(gl, simRes[0], simRes[1], zero);
    let texB = makeTex(gl, simRes[0], simRes[1], zero);
    const fboA = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboA);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texA, 0);
    const fboB = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB, 0);

    const imgTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    let imgSize = [artCanvas.width, artCanvas.height];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, artCanvas);

    if (srcUrl) {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, imgTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        imgSize = [im.naturalWidth || 1, im.naturalHeight || 1];
        wake();
      };
      im.src = srcUrl;
    }

    const uSim = {
      state: gl.getUniformLocation(simProg, 'uState'),
      res: gl.getUniformLocation(simProg, 'uSimRes'),
      drops: gl.getUniformLocation(simProg, 'uDrops[0]'),
      damp: gl.getUniformLocation(simProg, 'uDamp'),
    };
    const uDraw = {
      state: gl.getUniformLocation(drawProg, 'uState'),
      img: gl.getUniformLocation(drawProg, 'uImg'),
      res: gl.getUniformLocation(drawProg, 'uRes'),
      simRes: gl.getUniformLocation(drawProg, 'uSimRes'),
      imgSize: gl.getUniformLocation(drawProg, 'uImgSize'),
      strength: gl.getUniformLocation(drawProg, 'uStrength'),
      chroma: gl.getUniformLocation(drawProg, 'uChroma'),
    };

    const drops = [];
    let rafId = null;
    let energy = 0;

    function resize() {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      render();
    }

    function bindQuad(prog) {
      const loc = gl.getAttribLocation(prog, 'aP');
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }

    function step() {
      const packed = new Float32Array(16);
      for (let i = 0; i < 4; i++) {
        const d = drops.shift();
        if (d) {
          packed[i * 4] = d.x;
          packed[i * 4 + 1] = d.y;
          packed[i * 4 + 2] = d.r;
          packed[i * 4 + 3] = d.s;
        }
      }
      gl.useProgram(simProg);
      bindQuad(simProg);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
      gl.viewport(0, 0, simRes[0], simRes[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.uniform1i(uSim.state, 0);
      gl.uniform2f(uSim.res, simRes[0], simRes[1]);
      gl.uniform4fv(uSim.drops, packed);
      gl.uniform1f(uSim.damp, 0.984);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const tmp = texA; texA = texB; texB = tmp;
      const tmpF = fboA;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboA);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texA, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB, 0);
      void tmpF;
    }

    function render() {
      gl.useProgram(drawProg);
      bindQuad(drawProg);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texA);
      gl.uniform1i(uDraw.state, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.uniform1i(uDraw.img, 1);
      gl.uniform2f(uDraw.res, canvas.width, canvas.height);
      gl.uniform2f(uDraw.simRes, simRes[0], simRes[1]);
      gl.uniform2f(uDraw.imgSize, imgSize[0], imgSize[1]);
      gl.uniform1f(uDraw.strength, 0.95);
      gl.uniform1f(uDraw.chroma, 0.6);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function tick() {
      step();
      render();
      energy *= 0.965;
      if (energy > 0.015 || drops.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    function wake() {
      energy = Math.max(energy, 1.0);
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    function pushDrop(clientX, clientY, strength) {
      const r = el.getBoundingClientRect();
      const nx = (clientX - r.left) / r.width;
      const ny = 1 - (clientY - r.top) / r.height;
      drops.push({ x: nx * simRes[0], y: ny * simRes[1], r: 10, s: strength });
      wake();
    }

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      pushDrop(e.clientX, e.clientY, 0.14);
    }, { passive: true });
    el.addEventListener('pointerdown', (e) => {
      pushDrop(e.clientX, e.clientY, 0.34);
    }, { passive: true });

    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(el);
    else window.addEventListener('resize', resize, { passive: true });
    // Gentle entrance ripple
    drops.push({ x: simRes[0] * 0.5, y: simRes[1] * 0.5, r: 14, s: 0.22 });
    wake();
  }

  window.vtInitRipples = function () {
    document.querySelectorAll('[data-vt-ripple]').forEach(initRipple);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.vtInitRipples);
  } else {
    window.vtInitRipples();
  }
})();
