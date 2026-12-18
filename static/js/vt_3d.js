/* Virtual Talk 2.0 — Three.js 0.170.0 ES Module Engine
 * Modern Social Lounge, PMREM Reflections, Interactive Seating, Adaptive Mobile Quality,
 * and GLTFLoader + AnimationMixer Avatar Rig Support
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const ROOM_THEMES = {
  warm_nordic: {
    wall: 0x262332,
    wood: '#9c7858',
    trim: 0x3b3448,
    skyTop: '#0d1024',
    skyBot: '#463768',
    ambient: 0xffeedd,
    ambientInt: 0.72,
    rimColor: 0x7657ff,
    warmLight: 0xffcfa0,
    ledColor: 0xffcfa0,
  },
  sunset_loft: {
    wall: 0x2b202e,
    wood: '#8a5d43',
    trim: 0x423045,
    skyTop: '#160d26',
    skyBot: '#6b334f',
    ambient: 0xffd6c2,
    ambientInt: 0.68,
    rimColor: 0xd65bff,
    warmLight: 0xffa675,
    ledColor: 0xd65bff,
  },
  botanical_studio: {
    wall: 0x1e2829,
    wood: '#8c6d4e',
    trim: 0x2d3b3c,
    skyTop: '#0a1622',
    skyBot: '#244b5a',
    ambient: 0xdff5ee,
    ambientInt: 0.74,
    rimColor: 0x438bff,
    warmLight: 0xffdab3,
    ledColor: 0x36d399,
  },
  midnight_lounge: {
    wall: 0x14182b,
    wood: '#5e493b',
    trim: 0x232945,
    skyTop: '#060814',
    skyBot: '#1f2654',
    ambient: 0xb0b8f0,
    ambientInt: 0.64,
    rimColor: 0x7657ff,
    warmLight: 0xffb884,
    ledColor: 0x7657ff,
  },
  sakura_tea: {
    wall: 0x291f2e,
    wood: '#946d58',
    trim: 0x3d2e45,
    skyTop: '#140c24',
    skyBot: '#562d61',
    ambient: 0xf7d9ed,
    ambientInt: 0.72,
    rimColor: 0xd65bff,
    warmLight: 0xffcfb3,
    ledColor: 0xd65bff,
  },
};

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (_) {
    return false;
  }
}

function hexToInt(hex, fallback) {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '');
  const parsed = parseInt(clean, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function makeOakTexture(baseHex = '#9c7858') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,245,230,0.06)' : 'rgba(20,10,5,0.08)';
    ctx.fillRect(0, y, 512, plankH - 2);
    ctx.fillStyle = 'rgba(20,10,5,0.22)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = 'rgba(255,230,200,0.055)';
      ctx.beginPath();
      ctx.moveTo(0, y + Math.random() * plankH);
      ctx.bezierCurveTo(170, y + Math.random() * plankH, 340, y + Math.random() * plankH, 512, y + Math.random() * plankH);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBoucleTexture(baseHex = '#ded8ce') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkylineTexture(topHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 380;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 380);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 380);

  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(245,244,255,${0.25 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 640, Math.random() * 240, 0.7 + Math.random() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const moonGrad = ctx.createRadialGradient(480, 90, 5, 480, 90, 72);
  moonGrad.addColorStop(0, 'rgba(255,248,235,0.95)');
  moonGrad.addColorStop(0.28, 'rgba(118,87,255,0.32)');
  moonGrad.addColorStop(1, 'rgba(118,87,255,0)');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(480, 90, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090b16';
  for (let x = 0; x < 640; x += 30) {
    const bh = 55 + Math.random() * 100;
    ctx.fillRect(x, 380 - bh, 27, bh);
    ctx.fillStyle = 'rgba(255, 207, 160, 0.45)';
    for (let wy = 380 - bh + 12; wy < 365; wy += 16) {
      if (Math.random() > 0.48) ctx.fillRect(x + 6, wy, 4, 6);
      if (Math.random() > 0.48) ctx.fillRect(x + 16, wy, 4, 6);
    }
    ctx.fillStyle = '#090b16';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabelSprite(text, bgColor = 'rgba(11, 14, 30, 0.9)', textColor = '#F5F4FF') {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 84;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = 'rgba(118, 87, 255, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(14, 12, 332, 58, 29);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 24px Inter, sans-serif';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 22), 180, 41);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.65, 0.39, 1);
  return sprite;
}

/* ---------- Skeletal Fallback Clips (used when external GLB is not present) ---------- */
function buildFallbackClips() {
  const q = (x, y, z) => {
    const e = new THREE.Euler(x, y, z);
    const quat = new THREE.Quaternion().setFromEuler(e);
    return [quat.x, quat.y, quat.z, quat.w];
  };
  return {
    idle: new THREE.AnimationClip('idle', 3.0, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 1.5, 3.0], [0, 0.54, 0, 0, 0.555, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('spine.quaternion', [0, 1.5, 3.0], [...q(0, 0, 0), ...q(0.03, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('head.quaternion', [0, 1.0, 2.0, 3.0], [...q(0, 0, 0), ...q(0.02, 0.08, 0), ...q(-0.02, -0.06, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 1.5, 3.0], [...q(0, 0, 0.14), ...q(0.04, 0, 0.18), ...q(0, 0, 0.14)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 1.5, 3.0], [...q(0, 0, -0.14), ...q(0.04, 0, -0.18), ...q(0, 0, -0.14)]),
      new THREE.QuaternionKeyframeTrack('leftThigh.quaternion', [0, 3.0], [...q(0, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', [0, 3.0], [...q(0, 0, 0), ...q(0, 0, 0)]),
    ]),
    walk: new THREE.AnimationClip('walk', 0.8, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 0.2, 0.4, 0.6, 0.8], [0, 0.54, 0, 0, 0.59, 0, 0, 0.54, 0, 0, 0.59, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('leftThigh.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...q(0, 0, 0), ...q(0.55, 0, 0), ...q(0, 0, 0), ...q(-0.55, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...q(0, 0, 0), ...q(-0.55, 0, 0), ...q(0, 0, 0), ...q(0.55, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...q(0, 0, 0.14), ...q(-0.48, 0, 0.14), ...q(0, 0, 0.14), ...q(0.48, 0, 0.14), ...q(0, 0, 0.14)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.2, 0.4, 0.6, 0.8], [...q(0, 0, -0.14), ...q(0.48, 0, -0.14), ...q(0, 0, -0.14), ...q(-0.48, 0, -0.14), ...q(0, 0, -0.14)]),
    ]),
    sit: new THREE.AnimationClip('sit', 2.4, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 1.2, 2.4], [0, 0.34, 0, 0, 0.35, 0, 0, 0.34, 0]),
      new THREE.QuaternionKeyframeTrack('leftThigh.quaternion', [0, 2.4], [...q(-1.35, 0, 0), ...q(-1.35, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', [0, 2.4], [...q(-1.35, 0, 0), ...q(-1.35, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 1.2, 2.4], [...q(-0.45, 0, 0.2), ...q(-0.4, 0, 0.22), ...q(-0.45, 0, 0.2)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 1.2, 2.4], [...q(-0.45, 0, -0.2), ...q(-0.4, 0, -0.22), ...q(-0.45, 0, -0.2)]),
    ]),
    wave: new THREE.AnimationClip('wave', 1.2, [
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.25, 0.55, 0.85, 1.2], [...q(0, 0, -0.2), ...q(0, 0, -2.4), ...q(0, 0, -2.05), ...q(0, 0, -2.45), ...q(0, 0, -0.2)]),
      new THREE.QuaternionKeyframeTrack('head.quaternion', [0, 0.4, 1.2], [...q(0, 0, 0), ...q(0, 0, 0.14), ...q(0, 0, 0)]),
    ]),
    dance: new THREE.AnimationClip('dance', 1.0, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 0.25, 0.5, 0.75, 1.0], [0, 0.54, 0, 0, 0.64, 0, 0, 0.54, 0, 0, 0.64, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('spine.quaternion', [0, 0.25, 0.5, 0.75, 1.0], [...q(0, 0, 0), ...q(0, 0.2, 0.12), ...q(0, 0, 0), ...q(0, -0.2, -0.12), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 0.25, 0.5, 0.75, 1.0], [...q(-0.4, 0, 0.6), ...q(-1.6, 0, 1.4), ...q(-0.4, 0, 0.6), ...q(-1.6, 0, 1.4), ...q(-0.4, 0, 0.6)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.25, 0.5, 0.75, 1.0], [...q(-1.6, 0, -1.4), ...q(-0.4, 0, -0.6), ...q(-1.6, 0, -1.4), ...q(-0.4, 0, -0.6), ...q(-1.6, 0, -1.4)]),
    ]),
    heart: new THREE.AnimationClip('heart', 1.5, [
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 0.4, 1.1, 1.5], [...q(0, 0, 0.14), ...q(-0.6, 0, 2.1), ...q(-0.6, 0, 2.1), ...q(0, 0, 0.14)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.4, 1.1, 1.5], [...q(0, 0, -0.14), ...q(-0.6, 0, -2.1), ...q(-0.6, 0, -2.1), ...q(0, 0, -0.14)]),
    ]),
  };
}

const FALLBACK_CLIPS = buildFallbackClips();

// Shared GLTFLoader + DRACOLoader instance for Stage 5 GLB human models
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/');
gltfLoader.setDRACOLoader(dracoLoader);

function createAvatarEntity(config = {}, displayName = 'Friend') {
  const root = new THREE.Group();

  const skinColor = hexToInt(config.skin_tone, 0xf1c27d);
  const hairColor = hexToInt(config.hair_color, 0x2c222b);
  const outfitColor = hexToInt(config.outfit_color, 0x7657ff);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.5 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.62 });
  const outfitMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1c2038, roughness: 0.72 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf5f4ff, roughness: 0.4 });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.39, 36),
    new THREE.MeshBasicMaterial({ color: 0x7657ff, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.015;
  root.add(ring);

  const rigGroup = new THREE.Group();
  root.add(rigGroup);

  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, 0.54, 0);
  rigGroup.add(hips);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.14, 16), pantsMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.48, 18), outfitMat);
  torso.position.y = 0.24;
  torso.castShadow = true;
  spine.add(torso);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.54, 0);
  spine.add(head);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 12), skinMat);
  neckMesh.position.y = 0.03;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 20), skinMat);
  headMesh.position.y = 0.22;
  headMesh.castShadow = true;
  head.add(neckMesh, headMesh);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11152b });
  const eyeGeo = new THREE.SphereGeometry(0.025, 10, 10);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.075, 0.24, 0.195);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.075, 0.24, 0.195);
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.011, 8, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xb55a5a })
  );
  smile.position.set(0, 0.16, 0.195);
  smile.rotation.z = Math.PI;
  head.add(eyeL, eyeR, smile);

  const hairStyle = config.hair_style || 'short_wave';
  if (hairStyle === 'short_wave') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    cap.position.y = 0.24;
    head.add(cap);
  } else if (hairStyle === 'long_straight') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    cap.position.y = 0.24;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.16), hairMat);
    back.position.set(0, 0.08, -0.13);
    head.add(cap, back);
  } else if (hairStyle === 'curly_bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 16), hairMat);
    cap.position.set(0, 0.27, -0.04);
    cap.scale.set(1.05, 0.92, 1.0);
    head.add(cap);
  } else if (hairStyle === 'bun_updo') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    cap.position.y = 0.24;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), hairMat);
    bun.position.set(0, 0.48, -0.07);
    head.add(cap, bun);
  }

  const acc = config.accessory || 'none';
  if (acc === 'glasses') {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xf5f4ff, metalness: 0.6, roughness: 0.25 });
    const rGeo = new THREE.TorusGeometry(0.048, 0.008, 8, 18);
    const gL = new THREE.Mesh(rGeo, frameMat);
    gL.position.set(-0.075, 0.24, 0.215);
    const gR = new THREE.Mesh(rGeo, frameMat);
    gR.position.set(0.075, 0.24, 0.215);
    head.add(gL, gR);
  } else if (acc === 'headphones') {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0x438bff, roughness: 0.35, metalness: 0.3 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 10, 24, Math.PI), hpMat);
    band.position.y = 0.26;
    const cL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.045, 14), hpMat);
    cL.rotation.z = Math.PI / 2;
    cL.position.set(-0.24, 0.22, 0);
    const cR = cL.clone();
    cR.position.x = 0.24;
    head.add(band, cL, cR);
  } else if (acc === 'scarf') {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.15, 0.05, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xd65bff, roughness: 0.7 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.49;
    spine.add(scarf);
  }

  const leftArm = new THREE.Bone();
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.24, 0.44, 0);
  spine.add(leftArm);
  const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.44, 12), outfitMat);
  lArmMesh.position.y = -0.2;
  lArmMesh.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
  lHand.position.y = -0.44;
  leftArm.add(lArmMesh, lHand);

  const rightArm = new THREE.Bone();
  rightArm.name = 'rightArm';
  rightArm.position.set(0.24, 0.44, 0);
  spine.add(rightArm);
  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.44, 12), outfitMat);
  rArmMesh.position.y = -0.2;
  rArmMesh.castShadow = true;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
  rHand.position.y = -0.44;
  rightArm.add(rArmMesh, rHand);

  const leftThigh = new THREE.Bone();
  leftThigh.name = 'leftThigh';
  leftThigh.position.set(-0.1, -0.04, 0);
  hips.add(leftThigh);
  const lLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.46, 12), pantsMat);
  lLegMesh.position.y = -0.23;
  lLegMesh.castShadow = true;
  const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.2), shoeMat);
  lShoe.position.set(0, -0.47, 0.03);
  leftThigh.add(lLegMesh, lShoe);

  const rightThigh = new THREE.Bone();
  rightThigh.name = 'rightThigh';
  rightThigh.position.set(0.1, -0.04, 0);
  hips.add(rightThigh);
  const rLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.46, 12), pantsMat);
  rLegMesh.position.y = -0.23;
  rLegMesh.castShadow = true;
  const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.2), shoeMat);
  rShoe.position.set(0, -0.47, 0.03);
  rightThigh.add(rLegMesh, rShoe);

  const label = makeLabelSprite(displayName);
  label.position.set(0, 1.98, 0);
  root.add(label);

  let mixer = new THREE.AnimationMixer(rigGroup);
  let actions = {};
  Object.entries(FALLBACK_CLIPS).forEach(([name, clip]) => {
    const act = mixer.clipAction(clip);
    if (name === 'wave' || name === 'heart') {
      act.setLoop(THREE.LoopOnce);
      act.clampWhenFinished = true;
    }
    actions[name] = act;
  });
  actions.idle.play();

  let currentAnim = 'idle';
  function playAnim(name) {
    const target = actions[name] || actions.idle;
    if (!target || currentAnim === name) return;
    const prev = actions[currentAnim];
    target.reset();
    target.play();
    if (prev && prev !== target) prev.crossFadeTo(target, 0.24, true);
    currentAnim = name;
  }

  mixer.addEventListener('finished', () => {
    if (currentAnim === 'wave' || currentAnim === 'heart') playAnim('idle');
  });

  // Load realistic GLB human character model (no robot/mannequin models)
  const GLB_MODEL_MAP = {
    michelle: { url: '/static/models/human_michelle.glb', yawOffset: 0 },
    soldier: { url: '/static/models/human_soldier.glb', yawOffset: Math.PI },
  };
  const modelKey = config.glb_model || (config.gender === 'male' ? 'soldier' : 'michelle');
  const modelSpec = GLB_MODEL_MAP[modelKey] || GLB_MODEL_MAP.michelle;
  const glbUrl = config.glb_url || modelSpec.url;
  const yawOffset = config.glb_url ? 0 : modelSpec.yawOffset;
  ring.material.color.setHex(outfitColor);

  let glbModelRef = null;
  let hasEmbeddedWalk = false;
  let glbElapsed = Math.random() * 10;
  const restQuats = {};
  let restHipsY = 0;

  function findBone(model, shortName) {
    return (
      model.getObjectByName(`mixamorig:${shortName}`) ||
      model.getObjectByName(`mixamorig${shortName}`) ||
      model.getObjectByName(shortName)
    );
  }

  if (glbUrl) {
    gltfLoader.load(
      glbUrl,
      (gltf) => {
        const model = gltf.scene;
        glbModelRef = model;
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        // Fix root forward orientation (e.g. Soldier faces -Z -> rotate PI to face +Z)
        model.rotation.y = yawOffset;
        model.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(model);
        const h = rawBox.max.y - rawBox.min.y || 1;
        const scale = 1.72 / h;
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);

        // Align feet flush with floor y = 0
        const scaledBox = new THREE.Box3().setFromObject(model);
        model.position.y = -scaledBox.min.y;

        root.remove(rigGroup);
        root.add(model);

        mixer = new THREE.AnimationMixer(model);
        actions = {};
        const clips = gltf.animations || [];
        const pickClip = (keywords) =>
          clips.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));

        // Strictly avoid picking dance/samba/tpose clips as idle or walk
        const idleClip = pickClip(['idle', 'stand']);
        const walkClip = pickClip(['walk', 'run']);
        const sitClip = pickClip(['sit']);
        const waveClip = pickClip(['wave', 'hello', 'greet']);
        const danceClip = pickClip(['dance', 'samba']);
        const tposeClip = pickClip(['tpose']);

        // If model has a TPose clip (e.g. Michelle), sample it once to capture clean rest quaternions
        if (tposeClip && !idleClip) {
          const tAct = mixer.clipAction(tposeClip);
          tAct.play();
          mixer.update(0);
          tAct.stop();
        }

        ['Hips', 'Spine', 'Spine1', 'Head', 'LeftArm', 'RightArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].forEach((bn) => {
          const b = findBone(model, bn);
          if (b) {
            restQuats[bn] = b.quaternion.clone();
            if (bn === 'Hips') restHipsY = b.position.y;
          }
        });

        hasEmbeddedWalk = Boolean(walkClip);

        if (idleClip) actions.idle = mixer.clipAction(idleClip);
        if (walkClip) actions.walk = mixer.clipAction(walkClip);
        if (sitClip) actions.sit = mixer.clipAction(sitClip);
        if (waveClip) {
          actions.wave = mixer.clipAction(waveClip);
          actions.wave.setLoop(THREE.LoopOnce);
          actions.wave.clampWhenFinished = true;
        }
        if (danceClip) actions.dance = mixer.clipAction(danceClip);

        // Default to IDLE — never auto-play dance
        currentAnim = 'idle';
        if (actions.idle) {
          actions.idle.reset().play();
        }
        mixer.addEventListener('finished', () => {
          if (currentAnim === 'wave' || currentAnim === 'heart') safePlayAnim('idle');
        });
      },
      undefined,
      () => {}
    );
  }

  const _tmpEuler = new THREE.Euler();
  const _tmpQuat = new THREE.Quaternion();
  function setBoneOffset(shortName, rx, ry, rz) {
    const b = findBone(glbModelRef, shortName);
    const rq = restQuats[shortName];
    if (!b || !rq) return;
    _tmpEuler.set(rx, ry, rz);
    _tmpQuat.setFromEuler(_tmpEuler);
    b.quaternion.copy(rq).multiply(_tmpQuat);
  }

  function applyNaturalGlbPose(dt) {
    glbElapsed += dt;
    if (!glbModelRef) return;
    const activeClipRunning = actions[currentAnim] && actions[currentAnim].isRunning();
    if (activeClipRunning) return;

    const hipsB = findBone(glbModelRef, 'Hips');

    if (currentAnim === 'walk' && !hasEmbeddedWalk) {
      const s = Math.sin(glbElapsed * 7.2);
      setBoneOffset('LeftArm', s * 0.38, 0, 1.18);
      setBoneOffset('RightArm', -s * 0.38, 0, -1.18);
      setBoneOffset('LeftUpLeg', -s * 0.42, 0, 0);
      setBoneOffset('RightUpLeg', s * 0.42, 0, 0);
      setBoneOffset('LeftLeg', Math.max(0, s * 0.48), 0, 0);
      setBoneOffset('RightLeg', Math.max(0, -s * 0.48), 0, 0);
      setBoneOffset('Spine1', 0.04, 0, 0);
      setBoneOffset('Head', 0, 0, 0);
      if (hipsB) hipsB.position.y = restHipsY + Math.abs(Math.cos(glbElapsed * 7.2)) * 2.5;
    } else if (currentAnim === 'sit') {
      setBoneOffset('LeftArm', -0.45, 0, 1.15);
      setBoneOffset('RightArm', -0.45, 0, -1.15);
      setBoneOffset('LeftUpLeg', -1.32, 0, 0);
      setBoneOffset('RightUpLeg', -1.32, 0, 0);
      setBoneOffset('LeftLeg', 1.35, 0, 0);
      setBoneOffset('RightLeg', 1.35, 0, 0);
      setBoneOffset('Spine1', -0.05, 0, 0);
      if (hipsB) hipsB.position.y = restHipsY - 26;
    } else if (currentAnim === 'wave' || currentAnim === 'heart') {
      const w = Math.sin(glbElapsed * 8.0) * 0.25;
      setBoneOffset('RightArm', 0, 0, -0.3 + w);
      setBoneOffset('LeftArm', 0, 0, currentAnim === 'heart' ? 0.3 - w : 1.22);
      setBoneOffset('LeftUpLeg', 0, 0, 0);
      setBoneOffset('RightUpLeg', 0, 0, 0);
      setBoneOffset('LeftLeg', 0, 0, 0);
      setBoneOffset('RightLeg', 0, 0, 0);
      if (hipsB) hipsB.position.y = restHipsY;
    } else {
      // Natural IDLE standing: relaxed arms down at sides, straight forward legs/feet, subtle breathing & head glance
      const breath = Math.sin(glbElapsed * 1.8) * 0.02;
      setBoneOffset('LeftArm', 0.04, 0, 1.22 + breath);
      setBoneOffset('RightArm', 0.04, 0, -1.22 - breath);
      setBoneOffset('LeftUpLeg', 0, 0, 0);
      setBoneOffset('RightUpLeg', 0, 0, 0);
      setBoneOffset('LeftLeg', 0, 0, 0);
      setBoneOffset('RightLeg', 0, 0, 0);
      setBoneOffset('Spine1', breath * 0.8, 0, 0);
      setBoneOffset('Head', 0, Math.sin(glbElapsed * 0.65) * 0.08, 0);
      if (hipsB) hipsB.position.y = restHipsY;
    }
  }

  function safePlayAnim(name) {
    if (currentAnim === name) return;
    if (glbModelRef) {
      const prev = actions[currentAnim];
      const next = actions[name];
      if (prev && prev.isRunning()) prev.fadeOut(0.2);
      if (next) {
        next.reset().fadeIn(0.2).play();
      } else {
        mixer.stopAllAction();
        if (name === 'wave' || name === 'heart') {
          setTimeout(() => {
            if (currentAnim === name) safePlayAnim('idle');
          }, 1500);
        }
      }
      currentAnim = name;
      return;
    }
    playAnim(name);
  }

  root.userData = {
    updateMixer(dt) {
      mixer.update(dt);
      applyNaturalGlbPose(dt);
    },
    playAnim: safePlayAnim,
    getAnim: () => currentAnim,
    label,
    ring,
  };
  return root;
}

/* ---------- Modern Lounge Furniture & Interactive Seating ---------- */
function createLoungeFurniture(item, boucleTex, woodTex) {
  const g = new THREE.Group();
  const color = hexToInt(item.color, 0xd8d2c7);
  const oakMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb88e68, roughness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6bc7a, metalness: 0.72, roughness: 0.22 });
  const fabricMat = new THREE.MeshStandardMaterial({ map: boucleTex, color, roughness: 0.88 });

  let halfW = 0.5;
  let halfD = 0.5;
  let seatSpot = null;

  if (item.type === 'sofa') {
    halfW = 1.25;
    halfD = 0.55;
    const rot = item.rot || 0;
    seatSpot = {
      x: (item.x || 0) + Math.sin(rot) * 0.2,
      z: (item.z || 0) + Math.cos(rot) * 0.2,
      rot,
    };
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 1.02), oakMat);
    plinth.position.y = 0.16;
    plinth.castShadow = true;
    g.add(plinth);
    for (const [lx, lz] of [[-1.12, -0.42], [1.12, -0.42], [-1.12, 0.42], [1.12, 0.42]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.022, 0.16, 10), oakMat);
      leg.position.set(lx, 0.08, lz);
      g.add(leg);
    }
    for (let i = -1; i <= 1; i++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.2, 0.86), fabricMat);
      seat.position.set(i * 0.78, 0.3, 0.04);
      seat.castShadow = true;
      seat.receiveShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.22), fabricMat);
      back.position.set(i * 0.78, 0.56, -0.35);
      back.rotation.x = -0.1;
      back.castShadow = true;
      g.add(seat, back);
    }
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.98), fabricMat);
    armL.position.set(-1.18, 0.39, 0);
    armL.castShadow = true;
    const armR = armL.clone();
    armR.position.x = 1.18;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 14), new THREE.MeshStandardMaterial({ color: 0x7657ff, roughness: 0.82 }));
    p1.rotation.z = Math.PI / 2;
    p1.position.set(-0.85, 0.48, -0.16);
    const p2 = p1.clone();
    p2.material = new THREE.MeshStandardMaterial({ color: 0xe8a87c, roughness: 0.82 });
    p2.position.set(0.85, 0.48, -0.16);
    g.add(armL, armR, p1, p2);
  } else if (item.type === 'coffee_table') {
    halfW = 0.72;
    halfD = 0.72;
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.74, 0.055, 40),
      new THREE.MeshPhysicalMaterial({ color: 0xebe6dc, roughness: 0.28, clearcoat: 0.4 })
    );
    top.position.y = 0.4;
    top.castShadow = true;
    top.receiveShadow = true;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.38, 24), oakMat);
    ped.position.y = 0.19;
    ped.castShadow = true;
    const pot = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.01, 0), new THREE.Vector2(0.09, 0.04), new THREE.Vector2(0.08, 0.11), new THREE.Vector2(0.04, 0.14)], 18),
      new THREE.MeshStandardMaterial({ color: 0x3b3448, roughness: 0.28 })
    );
    pot.position.set(-0.18, 0.43, 0.06);
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xffd2a6, emissive: 0xff944d, emissiveIntensity: 0.9 })
    );
    candle.position.set(0.2, 0.48, -0.05);
    g.add(top, ped, pot, candle);
  } else if (item.type === 'plant') {
    halfW = 0.36;
    halfD = 0.36;
    const pts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.18, 0), new THREE.Vector2(0.25, 0.22), new THREE.Vector2(0.22, 0.4), new THREE.Vector2(0.19, 0.4)];
    const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ color: 0xd8cfc4, roughness: 0.5 }));
    pot.castShadow = true;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.19, 18), new THREE.MeshStandardMaterial({ color: 0x2b211a }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.38;
    g.add(pot, soil);

    const foliage = new THREE.Group();
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x389e72, roughness: 0.45, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.36, 0),
        new THREE.Vector3(Math.cos(angle) * 0.12, 0.72, Math.sin(angle) * 0.12),
        new THREE.Vector3(Math.cos(angle) * 0.3, 0.96 + (i % 2) * 0.14, Math.sin(angle) * 0.3),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.014, 6, false), leafMat);
      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), leafMat);
      blade.scale.set(1.2, 0.25, 0.8);
      const tip = curve.getPoint(1);
      blade.position.copy(tip);
      blade.rotation.y = -angle;
      blade.rotation.z = 0.35;
      blade.castShadow = true;
      foliage.add(stem, blade);
    }
    g.add(foliage);
    g.userData.swayTarget = foliage;
  } else if (item.type === 'bookshelf') {
    halfW = 0.85;
    halfD = 0.26;
    for (const sx of [-0.74, 0.74]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.05, 0.38), oakMat);
      post.position.set(sx, 1.025, 0);
      post.castShadow = true;
      g.add(post);
    }
    for (let row = 0; row < 4; row++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.045, 0.38), oakMat);
      shelf.position.set(0, 0.22 + row * 0.54, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      g.add(shelf);
    }
    const bookColors = [0x7657ff, 0x438bff, 0xe8a87c, 0x36d399, 0xd8d2c7];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 5; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.28 + (b % 2) * 0.05, 0.24),
          new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.55 })
        );
        bk.position.set(-0.5 + b * 0.16, 0.38 + row * 0.54, 0);
        g.add(bk);
      }
    }
  } else if (item.type === 'floor_lamp') {
    halfW = 0.3;
    halfD = 0.3;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 24), brassMat);
    base.position.y = 0.02;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.75, 12), brassMat);
    pole.position.y = 0.9;
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 22, 18),
      new THREE.MeshStandardMaterial({ color: 0xfff0dd, emissive: 0xffc38a, emissiveIntensity: 0.72, roughness: 0.9 })
    );
    shade.scale.set(1.0, 1.15, 1.0);
    shade.position.y = 1.74;
    const glow = new THREE.PointLight(0xffc38a, 1.25, 8);
    glow.position.y = 1.68;
    glow.castShadow = true;
    g.add(base, pole, shade, glow);
  } else if (item.type === 'rug') {
    halfW = 0;
    halfD = 0;
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.75, 0.022, 44),
      new THREE.MeshStandardMaterial({ map: boucleTex, color: 0x343046, roughness: 0.95 })
    );
    rug.position.y = 0.011;
    rug.receiveShadow = true;
    g.add(rug);
  } else if (item.type === 'easel') {
    halfW = 0.45;
    halfD = 0.45;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.96, 0.045), new THREE.MeshStandardMaterial({ color: 0xf5f4ff, roughness: 0.4 }));
    board.position.set(0, 1.1, 0);
    board.rotation.x = -0.18;
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 8), oakMat);
    leg1.position.set(-0.26, 0.74, 0.12);
    const leg2 = leg1.clone();
    leg2.position.x = 0.26;
    g.add(board, leg1, leg2);
  }

  g.position.set(item.x || 0, 0, item.z || 0);
  g.rotation.y = item.rot || 0;
  g.userData.collider = halfW > 0 ? { x: item.x || 0, z: item.z || 0, hw: halfW, hd: halfD } : null;
  g.userData.seatSpot = seatSpot;
  return g;
}

export function initAvatarPreview(containerId, initialConfig) {
  const container = document.getElementById(containerId);
  if (!container) return null;
  if (!hasWebGL()) {
    container.innerHTML = '<div style="height:100%;display:grid;place-items:center;color:var(--vt-muted);">WebGL unavailable for 3D preview.</div>';
    return { updateConfig() {} };
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0e1e);

  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 50);
  camera.position.set(0, 1.35, 3.15);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.0, 0);
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 4.6;

  scene.add(new THREE.AmbientLight(0x9aa4e8, 0.7));
  const key = new THREE.DirectionalLight(0xffe0c4, 1.1);
  key.position.set(2.5, 4, 3);
  key.castShadow = true;
  const rim = new THREE.PointLight(0x7657ff, 1.6, 8);
  rim.position.set(-2, 2.2, -1.5);
  scene.add(key, rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 36),
    new THREE.MeshStandardMaterial({ color: 0x161b36, roughness: 0.5, metalness: 0.2 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  let avatar = createAvatarEntity(initialConfig, 'Preview');
  scene.add(avatar);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    avatar.userData.updateMixer(dt);
    avatar.rotation.y += 0.004;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    if (!container.clientWidth) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  return {
    updateConfig(cfg) {
      const rot = avatar.rotation.y;
      scene.remove(avatar);
      avatar = createAvatarEntity(cfg, 'Preview');
      avatar.rotation.y = rot;
      scene.add(avatar);
    },
  };
}

export function initRoomScene(options) {
  const container = document.getElementById(options.containerId);
  if (!container) return null;

  if (!hasWebGL()) {
    container.innerHTML = '<div style="height:100%;display:grid;place-items:center;color:var(--vt-muted);padding:24px;text-align:center;">3D Room requires WebGL. Your room chat, notes, memories, and quizzes remain fully available below.</div>';
    return {
      upsertOccupant() {},
      removeOccupant() {},
      moveOccupant() {},
      playAvatarAnim() {},
      showChatBubble() {},
      sitOnNearestSofa() {},
      setFollowCamera() {},
      setQualityTier() {},
      getFurniture() { return options.furniture || []; },
      addFurnitureItem() { return options.furniture || []; },
      removeLastFurniture() { return options.furniture || []; },
    };
  }

  const isMobile = window.innerWidth < 768;
  let highQuality = !isMobile;

  const themeCfg = ROOM_THEMES[options.theme] || ROOM_THEMES.warm_nordic;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070914);
  scene.fog = new THREE.FogExp2(0x070914, 0.022);

  const camera = new THREE.PerspectiveCamera(46, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(1.2, 6.8, 10.2);

  const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // Post-processing (subtle bloom on high quality)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(container.clientWidth, container.clientHeight),
    0.22,
    0.55,
    0.88
  );
  composer.addPass(bloomPass);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.9, 0);
  controls.maxPolarAngle = Math.PI / 2.12;
  controls.minDistance = 3.2;
  controls.maxDistance = 12.5;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;

  if (window.gsap) {
    gsap.to(camera.position, { x: 0, y: 4.9, z: 7.2, duration: 1.35, ease: 'power3.out' });
  } else {
    camera.position.set(0, 4.9, 7.2);
  }

  scene.add(new THREE.AmbientLight(themeCfg.ambient, themeCfg.ambientInt));
  const keyLight = new THREE.DirectionalLight(themeCfg.warmLight, 0.95);
  keyLight.position.set(4.5, 7.5, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = isMobile ? 512 : 1024;
  keyLight.shadow.mapSize.height = isMobile ? 512 : 1024;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(themeCfg.rimColor, 1.3, 14);
  rimLight.position.set(-3.8, 3.2, -3.5);
  scene.add(rimLight);

  const woodTex = makeOakTexture(themeCfg.wood);
  const boucleTex = makeBoucleTexture('#ded8ce');

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.2, 9.6),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.52, metalness: 0.08 })
  );
  floor.position.y = -0.1;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: themeCfg.wall, roughness: 0.85 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.5, 0.22), wallMat);
  backWall.position.set(0, 2.25, -4.7);
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.5, 9.6), wallMat);
  leftWall.position.set(-5.2, 2.25, 0);
  leftWall.receiveShadow = true;
  scene.add(backWall, leftWall);

  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 0.05, 0.08),
    new THREE.MeshBasicMaterial({ color: themeCfg.ledColor })
  );
  ledStrip.position.set(0, 4.35, -4.56);
  scene.add(ledStrip);

  const slatMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xa67c58, roughness: 0.6 });
  for (let s = 0; s < 10; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.8, 0.1), slatMat);
    slat.position.set(-5.04, 1.95, -3.5 + s * 0.24);
    scene.add(slat);
  }

  const hearthBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.0, 1.6),
    new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.4, metalness: 0.2 })
  );
  hearthBox.position.set(-4.95, 0.5, 1.8);
  const fireGlowMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.36, 0.9),
    new THREE.MeshBasicMaterial({ color: 0xff8c42 })
  );
  fireGlowMesh.position.set(-4.8, 0.35, 1.8);
  const fireLight = new THREE.PointLight(0xff8c42, 1.35, 6.5);
  fireLight.position.set(-4.4, 0.6, 1.8);
  scene.add(hearthBox, fireGlowMesh, fireLight);

  const skyTex = makeSkylineTexture(themeCfg.skyTop, themeCfg.skyBot);
  const windowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.7, 0.26),
    new THREE.MeshStandardMaterial({ color: themeCfg.trim, roughness: 0.4, metalness: 0.25 })
  );
  windowFrame.position.set(0.6, 2.35, -4.65);
  const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.45), new THREE.MeshBasicMaterial({ map: skyTex }));
  windowGlass.position.set(0.6, 2.35, -4.5);
  scene.add(windowFrame, windowGlass);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xeae4dc,
    roughness: 0.92,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const curtainL = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.6, 12, 12), curtainMat);
  curtainL.position.set(-1.15, 2.35, -4.42);
  const curtainR = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.6, 12, 12), curtainMat);
  curtainR.position.set(2.35, 2.35, -4.42);
  scene.add(curtainL, curtainR);

  const artFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.4, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x2a2438, roughness: 0.4 })
  );
  artFrame.position.set(-3.2, 2.35, -4.56);
  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.22),
    new THREE.MeshStandardMaterial({ color: 0x7657ff, emissive: 0x438bff, emissiveIntensity: 0.18 })
  );
  artCanvas.position.set(-3.2, 2.35, -4.52);
  scene.add(artFrame, artCanvas);

  const moteGeo = new THREE.BufferGeometry();
  const moteCount = isMobile ? 30 : 65;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 9.5;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 3.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 8.5;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffcfa0, size: 0.042, transparent: true, opacity: 0.55 })
  );
  scene.add(motes);

  const furnitureGroup = new THREE.Group();
  scene.add(furnitureGroup);
  let furnitureList = Array.isArray(options.furniture) ? [...options.furniture] : [];
  let colliders = [];
  let swayTargets = [];
  let seatSpots = [];

  function renderFurniture() {
    while (furnitureGroup.children.length > 0) furnitureGroup.remove(furnitureGroup.children[0]);
    colliders = [];
    swayTargets = [];
    seatSpots = [];
    furnitureList.forEach((item) => {
      const mesh = createLoungeFurniture(item, boucleTex, woodTex);
      furnitureGroup.add(mesh);
      if (mesh.userData.collider) colliders.push(mesh.userData.collider);
      if (mesh.userData.swayTarget) swayTargets.push(mesh.userData.swayTarget);
      if (mesh.userData.seatSpot) seatSpots.push(mesh.userData.seatSpot);
    });
  }
  renderFurniture();

  function resolveCollision(x, z) {
    let nx = Math.max(-4.5, Math.min(4.5, x));
    let nz = Math.max(-4.1, Math.min(4.1, z));
    const r = 0.34;
    for (const c of colliders) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const ox = c.hw + r - Math.abs(dx);
      const oz = c.hd + r - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) nx += dx > 0 ? ox : -ox;
        else nz += dz > 0 ? oz : -oz;
      }
    }
    return { x: nx, z: nz };
  }

  const avatars = {};
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let followCamera = false;

  function upsertOccupant(occ) {
    if (avatars[occ.user_id]) {
      avatars[occ.user_id].targetX = occ.x;
      avatars[occ.user_id].targetZ = occ.z;
      return;
    }
    const mesh = createAvatarEntity(occ.avatar_config, occ.display_name);
    mesh.position.set(occ.x || 0, 0, occ.z || 1.5);
    scene.add(mesh);
    avatars[occ.user_id] = {
      mesh,
      x: occ.x || 0,
      z: occ.z || 1.5,
      targetX: occ.x || 0,
      targetZ: occ.z || 1.5,
      pendingSitRot: null,
      displayName: occ.display_name,
      chatSprite: null,
      chatTimer: null,
    };
    if (occ.anim) mesh.userData.playAnim(occ.anim);
  }

  function removeOccupant(userId) {
    if (avatars[userId]) {
      scene.remove(avatars[userId].mesh);
      delete avatars[userId];
    }
  }

  function moveOccupant(userId, x, z, skipCollision = false) {
    if (avatars[userId]) {
      const safe = skipCollision ? { x, z } : resolveCollision(x, z);
      avatars[userId].targetX = safe.x;
      avatars[userId].targetZ = safe.z;
      avatars[userId].pendingSitRot = null;
    }
  }

  function playAvatarAnim(userId, anim) {
    if (avatars[userId]) avatars[userId].mesh.userData.playAnim(anim);
  }

  function sitOnNearestSofa() {
    const me = avatars[options.myUserId];
    if (!me || seatSpots.length === 0) {
      playAvatarAnim(options.myUserId, 'sit');
      return;
    }
    let best = seatSpots[0];
    let bestDist = Infinity;
    for (const s of seatSpots) {
      const d = Math.hypot(s.x - me.x, s.z - me.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    me.targetX = best.x;
    me.targetZ = best.z;
    me.pendingSitRot = best.rot;
    if (options.onMove) options.onMove(best.x, best.z, best.rot);
  }

  function showChatBubble(userId, text) {
    const av = avatars[userId];
    if (!av) return;
    if (av.chatSprite) av.mesh.remove(av.chatSprite);
    if (av.chatTimer) clearTimeout(av.chatTimer);
    const bubble = makeLabelSprite(text, 'rgba(118, 87, 255, 0.94)', '#FFFFFF');
    bubble.position.set(0, 2.42, 0);
    av.mesh.add(bubble);
    av.chatSprite = bubble;
    av.chatTimer = setTimeout(() => {
      if (av.chatSprite) {
        av.mesh.remove(av.chatSprite);
        av.chatSprite = null;
      }
    }, 4500);
  }

  renderer.domElement.addEventListener('click', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(floor);
    if (hits.length > 0) {
      const pt = hits[0].point;
      const safe = resolveCollision(pt.x, pt.z);
      moveOccupant(options.myUserId, safe.x, safe.z);
      if (options.onMove) options.onMove(safe.x, safe.z, 0);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    const me = avatars[options.myUserId];
    if (!me) return;
    let dx = 0;
    let dz = 0;
    if (e.key === 'w' || e.key === 'ArrowUp') dz = -0.45;
    if (e.key === 's' || e.key === 'ArrowDown') dz = 0.45;
    if (e.key === 'a' || e.key === 'ArrowLeft') dx = -0.45;
    if (e.key === 'd' || e.key === 'ArrowRight') dx = 0.45;
    if (dx !== 0 || dz !== 0) {
      e.preventDefault();
      const safe = resolveCollision(me.targetX + dx, me.targetZ + dz);
      moveOccupant(options.myUserId, safe.x, safe.z);
      if (options.onMove) options.onMove(safe.x, safe.z, 0);
    }
  });

  const clock = new THREE.Clock();
  let elapsed = 0;
  function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    elapsed += dt;

    for (const cur of [curtainL, curtainR]) {
      const pos = cur.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        pos.setZ(i, Math.sin(elapsed * 1.4 + y * 2.2) * 0.035);
      }
      pos.needsUpdate = true;
    }
    swayTargets.forEach((st, idx) => {
      st.rotation.z = Math.sin(elapsed * 1.2 + idx) * 0.035;
    });
    fireLight.intensity = 1.2 + Math.sin(elapsed * 9.5) * 0.22 + Math.cos(elapsed * 14) * 0.1;
    motes.rotation.y += dt * 0.03;

    const me = avatars[options.myUserId];
    const nearbyNames = [];

    Object.entries(avatars).forEach(([uid, av]) => {
      av.mesh.userData.updateMixer(dt);
      const dx = av.targetX - av.x;
      const dz = av.targetZ - av.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.04) {
        av.x += dx * Math.min(1, dt * 6.5);
        av.z += dz * Math.min(1, dt * 6.5);
        av.mesh.position.set(av.x, 0, av.z);
        av.mesh.rotation.y = Math.atan2(dx, dz);
        av.mesh.userData.playAnim('walk');
      } else if (av.pendingSitRot !== null) {
        av.mesh.rotation.y = av.pendingSitRot;
        av.mesh.userData.playAnim('sit');
        av.pendingSitRot = null;
        if (Number(uid) === options.myUserId && options.onAnimChange) options.onAnimChange('sit');
      } else if (av.mesh.userData.getAnim() === 'walk') {
        av.mesh.userData.playAnim('idle');
      }

      if (me && Number(uid) !== options.myUserId) {
        if (Math.hypot(av.x - me.x, av.z - me.z) < 2.2) nearbyNames.push(av.displayName);
      }
    });

    if (followCamera && me) {
      controls.target.lerp(new THREE.Vector3(me.x, 1.0, me.z), 0.08);
    }

    if (options.onProximityChange) options.onProximityChange(nearbyNames);
    controls.update();
    if (highQuality) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }
  animate();

  window.addEventListener('resize', () => {
    if (!container.clientWidth) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
    composer.setSize(container.clientWidth, container.clientHeight);
  });

  return {
    upsertOccupant,
    removeOccupant,
    moveOccupant,
    playAvatarAnim,
    showChatBubble,
    sitOnNearestSofa,
    setFollowCamera(val) { followCamera = Boolean(val); },
    setQualityTier(isHigh) {
      highQuality = Boolean(isHigh);
      renderer.shadowMap.enabled = highQuality;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, highQuality ? 2 : 1.25));
    },
    getFurniture() { return furnitureList; },
    addFurnitureItem(type, color) {
      furnitureList.push({
        id: `${type}_${Date.now()}`,
        type,
        x: Number((Math.random() * 4 - 2).toFixed(2)),
        z: Number((Math.random() * 3 - 1.5).toFixed(2)),
        rot: 0,
        color: color || '#d8d2c7',
      });
      renderFurniture();
      return furnitureList;
    },
    removeLastFurniture() {
      if (furnitureList.length > 0) furnitureList.pop();
      renderFurniture();
      return furnitureList;
    },
  };
}

window.VT3D = { initAvatarPreview, initRoomScene };
