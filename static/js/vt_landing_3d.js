/* Virtual Talk 2.0 — Interactive 3D Typography & Architectural Hero (Three.js r170 ES Module) */
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
import { FontLoader } from 'https://unpkg.com/three@0.170.0/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'https://unpkg.com/three@0.170.0/examples/jsm/geometries/TextGeometry.js';
import { RoomEnvironment } from 'https://unpkg.com/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

(function initLanding3D() {
  const container = document.getElementById('vt-landing-3d');
  if (!container) return;

  // WebGL capability detection + graceful fallback
  let gl = null;
  try {
    const testCanvas = document.createElement('canvas');
    gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  } catch (_) {}

  if (!gl) {
    container.innerHTML = `
      <div style="height:100%; display:grid; place-items:center; padding:24px; text-align:center;">
        <div>
          <div class="vt-logo-mark" style="width:64px; height:64px; font-size:24px; margin:0 auto 14px;">VT</div>
          <h3 style="margin:0 0 6px;">Virtual Talk 2.0</h3>
          <p style="margin:0; color:var(--vt-muted); font-size:13px;">Interactive 3D spaces ready on WebGL-enabled browsers.</p>
        </div>
      </div>`;
    return;
  }

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 60);
  camera.position.set(0, 0.35, isMobile ? 9.2 : 7.4);

  const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  container.appendChild(renderer.domElement);

  // Environment reflections via PMREMGenerator
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // Cinematic 3-point + interactive mouse light
  scene.add(new THREE.AmbientLight(0x9aa4e8, 0.55));
  const keyLight = new THREE.DirectionalLight(0xf5f4ff, 1.4);
  keyLight.position.set(4, 5, 5);
  const purpleLight = new THREE.PointLight(0x7657ff, 4.5, 16);
  purpleLight.position.set(-3.2, 1.5, 3.2);
  const blueLight = new THREE.PointLight(0x438bff, 4.0, 16);
  blueLight.position.set(3.2, -1.2, 3.2);
  const magentaLight = new THREE.PointLight(0xd65bff, 3.2, 14);
  magentaLight.position.set(0, 2.8, -2.5);
  scene.add(keyLight, purpleLight, blueLight, magentaLight);

  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Architectural orbiting glass & metallic rings
  const ringMat = new THREE.MeshPhysicalMaterial({
    color: 0x7657ff,
    metalness: 0.4,
    roughness: 0.15,
    transmission: 0.35,
    transparent: true,
    opacity: 0.78,
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.032, 16, 96), ringMat);
  outerRing.rotation.x = 0.42;
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.022, 16, 84),
    new THREE.MeshStandardMaterial({ color: 0x438bff, metalness: 0.75, roughness: 0.2, emissive: 0x438bff, emissiveIntensity: 0.35 })
  );
  innerRing.rotation.x = -0.55;
  innerRing.rotation.y = 0.35;
  heroGroup.add(outerRing, innerRing);

  // Subtle particle halo
  const pCount = isMobile ? 45 : 95;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const r = 2.4 + Math.random() * 2.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.5) * Math.PI;
    pPos[i * 3] = r * Math.cos(theta) * Math.cos(phi);
    pPos[i * 3 + 1] = r * Math.sin(phi) * 0.75;
    pPos[i * 3 + 2] = r * Math.sin(theta) * Math.cos(phi);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const haloPoints = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0xd65bff, size: 0.045, transparent: true, opacity: 0.75 })
  );
  heroGroup.add(haloPoints);

  // Load 3D Font & Sculpted Typography ("VIRTUAL / TALK") with custom iridescent physical shader
  let textGroup = new THREE.Group();
  heroGroup.add(textGroup);

  const textMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f4ff,
    metalness: 0.28,
    roughness: 0.16,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    iridescence: 0.85,
    iridescenceIOR: 1.4,
    emissive: 0x241654,
    emissiveIntensity: 0.35,
  });

  const loader = new FontLoader();
  loader.load(
    'https://unpkg.com/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json',
    (font) => {
      const topGeo = new TextGeometry('VIRTUAL', {
        font,
        size: 0.68,
        depth: 0.22,
        curveSegments: 10,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.02,
        bevelSegments: 4,
      });
      topGeo.center();
      const topMesh = new THREE.Mesh(topGeo, textMat);
      topMesh.position.y = 0.48;

      const botGeo = new TextGeometry('TALK 2.0', {
        font,
        size: 0.56,
        depth: 0.2,
        curveSegments: 10,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      botGeo.center();
      const botMesh = new THREE.Mesh(
        botGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0x8fa8ff,
          metalness: 0.55,
          roughness: 0.18,
          clearcoat: 1.0,
          emissive: 0x7657ff,
          emissiveIntensity: 0.32,
        })
      );
      botMesh.position.y = -0.34;

      textGroup.add(topMesh, botMesh);
      if (!prefersReduced && window.gsap) {
        gsap.from(textGroup.scale, { x: 0.72, y: 0.72, z: 0.72, duration: 1.0, ease: 'power3.out' });
      }
    }
  );

  // Mouse parallax tracking
  let targetRotX = 0;
  let targetRotY = 0;
  container.addEventListener('pointermove', (e) => {
    if (prefersReduced) return;
    const rect = container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetRotY = nx * 0.34;
    targetRotX = -ny * 0.22;
    purpleLight.position.x = -3.2 + nx * 1.5;
    blueLight.position.y = -1.2 - ny * 1.2;
  });

  container.addEventListener('pointerleave', () => {
    targetRotX = 0;
    targetRotY = 0;
  });

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    if (!prefersReduced) {
      heroGroup.rotation.y += (targetRotY - heroGroup.rotation.y) * 0.06;
      heroGroup.rotation.x += (targetRotX - heroGroup.rotation.x) * 0.06;
      outerRing.rotation.z = t * 0.18;
      innerRing.rotation.z = -t * 0.24;
      haloPoints.rotation.y = t * 0.08;
      textGroup.position.y = Math.sin(t * 1.4) * 0.07;
    }
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    if (!container.clientWidth) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
})();
