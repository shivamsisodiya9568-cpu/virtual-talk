/* Virtual Talk — Interactive 3D Hero Centerpiece (Three.js r170 ES Module)
 * Apple-inspired titanium, glass, cyan/blue/purple ambient lighting.
 */
import * as THREE from 'https://unpkg.com/three@0.170.0/build/three.module.js';
import { FontLoader } from 'https://unpkg.com/three@0.170.0/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'https://unpkg.com/three@0.170.0/examples/jsm/geometries/TextGeometry.js';
import { RoomEnvironment } from 'https://unpkg.com/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

(function initLanding3D() {
  const container = document.getElementById('vt-landing-3d');
  if (!container) return;

  let gl = null;
  try {
    const testCanvas = document.createElement('canvas');
    gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
  } catch (_) {}

  if (!gl) {
    container.innerHTML = `
      <div style="height:100%; display:grid; place-items:center; padding:24px; text-align:center;">
        <div>
          <h3 style="margin:0 0 6px;">Virtual Talk</h3>
          <p style="margin:0; color:var(--vt-muted); font-size:13px;">Interactive 3D spaces ready on WebGL-enabled browsers.</p>
        </div>
      </div>`;
    return;
  }

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 60);
  camera.position.set(0, 0.25, isMobile ? 9.2 : 7.5);

  const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new THREE.AmbientLight(0xd8e0f5, 0.52));
  const keyLight = new THREE.DirectionalLight(0xf5f5f7, 1.5);
  keyLight.position.set(4, 5, 5);
  const blueLight = new THREE.PointLight(0x66a7ff, 4.2, 16);
  blueLight.position.set(-3.2, 1.4, 3.2);
  const cyanLight = new THREE.PointLight(0x75e3f5, 3.2, 16);
  cyanLight.position.set(3.2, -1.2, 3.0);
  const purpleRim = new THREE.PointLight(0x8b75ff, 3.0, 14);
  purpleRim.position.set(0, 2.8, -2.5);
  scene.add(keyLight, blueLight, cyanLight, purpleRim);

  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Subtle architectural glass & brushed titanium orbital rings
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.024, 18, 110),
    new THREE.MeshPhysicalMaterial({
      color: 0x66a7ff,
      metalness: 0.55,
      roughness: 0.16,
      transmission: 0.25,
      transparent: true,
      opacity: 0.72,
    })
  );
  outerRing.rotation.x = 0.44;
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.12, 0.016, 16, 96),
    new THREE.MeshStandardMaterial({
      color: 0x75e3f5,
      metalness: 0.8,
      roughness: 0.18,
      emissive: 0x66a7ff,
      emissiveIntensity: 0.22,
    })
  );
  innerRing.rotation.x = -0.52;
  innerRing.rotation.y = 0.32;
  heroGroup.add(outerRing, innerRing);

  // Restrained ambient dust halo
  const pCount = isMobile ? 32 : 72;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const r = 2.4 + Math.random() * 2.1;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.5) * Math.PI;
    pPos[i * 3] = r * Math.cos(theta) * Math.cos(phi);
    pPos[i * 3 + 1] = r * Math.sin(phi) * 0.7;
    pPos[i * 3 + 2] = r * Math.sin(theta) * Math.cos(phi);
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const haloPoints = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ color: 0x75e3f5, size: 0.036, transparent: true, opacity: 0.55 })
  );
  heroGroup.add(haloPoints);

  const textGroup = new THREE.Group();
  heroGroup.add(textGroup);

  const textMat = new THREE.MeshPhysicalMaterial({
    color: 0xf5f5f7,
    metalness: 0.32,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    iridescence: 0.55,
    iridescenceIOR: 1.35,
  });

  const loader = new FontLoader();
  loader.load(
    'https://unpkg.com/three@0.170.0/examples/fonts/helvetiker_bold.typeface.json',
    (font) => {
      const topGeo = new TextGeometry('VIRTUAL', {
        font,
        size: 0.66,
        depth: 0.2,
        curveSegments: 10,
        bevelEnabled: true,
        bevelThickness: 0.026,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      topGeo.center();
      const topMesh = new THREE.Mesh(topGeo, textMat);
      topMesh.position.y = 0.44;

      const botGeo = new TextGeometry('TALK', {
        font,
        size: 0.62,
        depth: 0.2,
        curveSegments: 10,
        bevelEnabled: true,
        bevelThickness: 0.024,
        bevelSize: 0.018,
        bevelSegments: 4,
      });
      botGeo.center();
      const botMesh = new THREE.Mesh(
        botGeo,
        new THREE.MeshPhysicalMaterial({
          color: 0x89c4ff,
          metalness: 0.62,
          roughness: 0.16,
          clearcoat: 1.0,
          emissive: 0x264875,
          emissiveIntensity: 0.25,
        })
      );
      botMesh.position.y = -0.36;

      textGroup.add(topMesh, botMesh);
      if (!prefersReduced && window.gsap) {
        gsap.from(textGroup.scale, { x: 0.78, y: 0.78, z: 0.78, duration: 0.9, ease: 'power3.out' });
      }
    }
  );

  let targetRotX = 0;
  let targetRotY = 0;
  container.addEventListener('pointermove', (e) => {
    if (prefersReduced) return;
    const rect = container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    targetRotY = nx * 0.3;
    targetRotX = -ny * 0.2;
    blueLight.position.x = -3.2 + nx * 1.4;
    cyanLight.position.y = -1.2 - ny * 1.1;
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
      heroGroup.rotation.y += (targetRotY - heroGroup.rotation.y) * 0.055;
      heroGroup.rotation.x += (targetRotX - heroGroup.rotation.x) * 0.055;
      outerRing.rotation.z = t * 0.14;
      innerRing.rotation.z = -t * 0.19;
      haloPoints.rotation.y = t * 0.06;
      textGroup.position.y = Math.sin(t * 1.25) * 0.06;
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
