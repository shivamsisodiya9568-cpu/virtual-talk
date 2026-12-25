/* Virtual Talk — Scandinavian / Japandi 3D Lounge & Calibrated Human Avatar Engine
 * Three.js 0.170.0 ES Module
 * - Sculpted RoundedBoxGeometry furniture, fluted tables, pleated curtains, warm oak slats
 * - World-space Mixamo bone solver so arms ALWAYS rest naturally at the sides (no raised hands)
 * - Native embedded Idle/Walk playback when available (Soldier), calibrated solver when absent (Michelle)
 * - 3 Graphics Quality Tiers: 'high' | 'balanced' | 'low'
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const ROOM_THEMES = {
  warm_nordic: {
    wall: 0xcfc7bc,
    wallAccent: 0xbcb2a4,
    wood: '#b69069',
    woodDark: '#6b4f38',
    trim: 0x3b3530,
    skyTop: '#2b3b59',
    skyBot: '#d9b193',
    ambient: 0xfff5e9,
    ambientInt: 0.72,
    hemiSky: 0xfff7ee,
    hemiGround: 0x6e5b4b,
    rimColor: 0x75e3f5,
    warmLight: 0xffe4c4,
    ledColor: 0xffd7a8,
    bg: 0x101218,
  },
  sunset_loft: {
    wall: 0x5c4f4f,
    wallAccent: 0x453a3d,
    wood: '#8c6244',
    woodDark: '#4f3524',
    trim: 0x262022,
    skyTop: '#1d243b',
    skyBot: '#c97b63',
    ambient: 0xffdfd0,
    ambientInt: 0.62,
    hemiSky: 0xffc6a8,
    hemiGround: 0x40312c,
    rimColor: 0x8b75ff,
    warmLight: 0xffb88c,
    ledColor: 0xffb184,
    bg: 0x0f0e14,
  },
  botanical_studio: {
    wall: 0x5d6b65,
    wallAccent: 0x47544f,
    wood: '#9d7c58',
    woodDark: '#59442e',
    trim: 0x2a3330,
    skyTop: '#243c4d',
    skyBot: '#9abca8',
    ambient: 0xe6f2ec,
    ambientInt: 0.68,
    hemiSky: 0xdff2ea,
    hemiGround: 0x465249,
    rimColor: 0x75e3f5,
    warmLight: 0xffebd1,
    ledColor: 0xffe2be,
    bg: 0x0d1212,
  },
  midnight_lounge: {
    wall: 0x202430,
    wallAccent: 0x171a24,
    wood: '#6d533f',
    woodDark: '#3c2d22',
    trim: 0x111318,
    skyTop: '#080b14',
    skyBot: '#243659',
    ambient: 0xbec9e8,
    ambientInt: 0.56,
    hemiSky: 0x7f9bd1,
    hemiGround: 0x232026,
    rimColor: 0x66a7ff,
    warmLight: 0xffd1a1,
    ledColor: 0x66a7ff,
    bg: 0x08090d,
  },
  sakura_tea: {
    wall: 0xc2b2ad,
    wallAccent: 0xa6938f,
    wood: '#ab8362',
    woodDark: '#634834',
    trim: 0x3b3130,
    skyTop: '#313457',
    skyBot: '#e3b8be',
    ambient: 0xfff0f0,
    ambientInt: 0.7,
    hemiSky: 0xffeef2,
    hemiGround: 0x63504c,
    rimColor: 0x8b75ff,
    warmLight: 0xffe0cc,
    ledColor: 0xffd3be,
    bg: 0x121016,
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
  const parsed = parseInt(hex.replace('#', ''), 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

/* ---------- Procedural PBR Textures (Oak, Limewash, Bouclé, Artwork, Sky) ---------- */
function makeOakTexture(baseHex = '#b69069') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let y = 0; y < 512; y += plankH) {
    const shade = (Math.random() - 0.5) * 14;
    ctx.fillStyle = shade > 0 ? `rgba(255,245,230,${shade / 255})` : `rgba(25,15,8,${-shade / 255})`;
    ctx.fillRect(0, y, 512, plankH - 2);
    // Plank seam
    ctx.fillStyle = 'rgba(20,12,6,0.22)';
    ctx.fillRect(0, y + plankH - 2, 512, 2);
    // Vertical plank butt-joint
    const jx = ((y / plankH) * 173 + 80) % 440 + 36;
    ctx.fillRect(jx, y, 1.5, plankH);
    // Organic wood grain
    for (let i = 0; i < 30; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(60,35,18,0.08)' : 'rgba(255,240,220,0.06)';
      ctx.lineWidth = 0.8 + Math.random() * 1.4;
      ctx.beginPath();
      const sy = y + Math.random() * (plankH - 4);
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(
        170, sy + (Math.random() - 0.5) * 12,
        340, sy + (Math.random() - 0.5) * 12,
        512, sy + (Math.random() - 0.5) * 8
      );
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

function makeLimewashTexture(hexInt = 0xcfc7bc) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${hexInt.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 24 + Math.random() * 90;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const bright = i % 2 === 0;
    grad.addColorStop(0, bright ? 'rgba(255,252,245,0.045)' : 'rgba(20,18,16,0.045)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBoucleTexture(baseHex = '#e6dfd5') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.11)' : 'rgba(40,34,28,0.075)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeJapandiArtTexture() {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe9df';
  ctx.fillRect(0, 0, 384, 512);
  // Minimalist warm organic arches
  ctx.fillStyle = '#c8b49b';
  ctx.beginPath();
  ctx.arc(192, 310, 120, Math.PI, 0);
  ctx.lineTo(312, 460);
  ctx.lineTo(72, 460);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#3a3430';
  ctx.beginPath();
  ctx.arc(192, 210, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#735f4d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(192, 310, 88, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkylineTexture(topHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 440;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 440);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 440);

  // Soft sun/moon atmospheric glow
  const glow = ctx.createRadialGradient(540, 260, 10, 540, 260, 220);
  glow.addColorStop(0, 'rgba(255, 244, 226, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 210, 175, 0.25)');
  glow.addColorStop(1, 'rgba(255, 210, 175, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(540, 260, 220, 0, Math.PI * 2);
  ctx.fill();

  // Distant rolling hills / skyline silhouette
  ctx.fillStyle = 'rgba(28, 30, 38, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.lineTo(0, 330);
  ctx.bezierCurveTo(180, 280, 320, 355, 500, 315);
  ctx.bezierCurveTo(640, 285, 720, 320, 768, 300);
  ctx.lineTo(768, 440);
  ctx.closePath();
  ctx.fill();

  // Soft tree silhouettes
  ctx.fillStyle = 'rgba(22, 26, 28, 0.8)';
  for (let i = 0; i < 14; i++) {
    const tx = 20 + i * 56 + (Math.random() - 0.5) * 18;
    const tr = 22 + Math.random() * 20;
    ctx.beginPath();
    ctx.arc(tx, 390 + (Math.random() - 0.5) * 18, tr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabelSprite(text, bgColor = 'rgba(17, 19, 24, 0.84)', textColor = '#F5F5F7') {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(16, 12, 328, 54, 27);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, sans-serif';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 22), 180, 39);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.scale.set(1.52, 0.34, 1);
  return sprite;
}

/* ---------- Fallback Procedural Avatar Rig (only if GLB fails to load) ---------- */
function buildFallbackClips() {
  const q = (x, y, z) => {
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    return [quat.x, quat.y, quat.z, quat.w];
  };
  return {
    idle: new THREE.AnimationClip('idle', 3.2, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 1.6, 3.2], [0, 0.54, 0, 0, 0.552, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('spine.quaternion', [0, 1.6, 3.2], [...q(0, 0, 0), ...q(0.02, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('head.quaternion', [0, 1.1, 2.2, 3.2], [...q(0, 0, 0), ...q(0.015, 0.06, 0), ...q(-0.01, -0.05, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 1.6, 3.2], [...q(0, 0, 0.06), ...q(0.02, 0, 0.08), ...q(0, 0, 0.06)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 1.6, 3.2], [...q(0, 0, -0.06), ...q(0.02, 0, -0.08), ...q(0, 0, -0.06)]),
    ]),
    walk: new THREE.AnimationClip('walk', 0.85, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 0.21, 0.42, 0.63, 0.85], [0, 0.54, 0, 0, 0.58, 0, 0, 0.54, 0, 0, 0.58, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('leftThigh.quaternion', [0, 0.21, 0.42, 0.63, 0.85], [...q(0, 0, 0), ...q(0.45, 0, 0), ...q(0, 0, 0), ...q(-0.45, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', [0, 0.21, 0.42, 0.63, 0.85], [...q(0, 0, 0), ...q(-0.45, 0, 0), ...q(0, 0, 0), ...q(0.45, 0, 0), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 0.21, 0.42, 0.63, 0.85], [...q(0, 0, 0.06), ...q(-0.35, 0, 0.06), ...q(0, 0, 0.06), ...q(0.35, 0, 0.06), ...q(0, 0, 0.06)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.21, 0.42, 0.63, 0.85], [...q(0, 0, -0.06), ...q(0.35, 0, -0.06), ...q(0, 0, -0.06), ...q(-0.35, 0, -0.06), ...q(0, 0, -0.06)]),
    ]),
    sit: new THREE.AnimationClip('sit', 2.4, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 2.4], [0, 0.34, 0, 0, 0.34, 0]),
      new THREE.QuaternionKeyframeTrack('leftThigh.quaternion', [0, 2.4], [...q(-1.35, 0, 0), ...q(-1.35, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('rightThigh.quaternion', [0, 2.4], [...q(-1.35, 0, 0), ...q(-1.35, 0, 0)]),
    ]),
    wave: new THREE.AnimationClip('wave', 1.4, [
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.3, 0.6, 0.9, 1.4], [...q(0, 0, -0.06), ...q(0, 0, -2.2), ...q(0, 0, -1.9), ...q(0, 0, -2.25), ...q(0, 0, -0.06)]),
    ]),
    dance: new THREE.AnimationClip('dance', 1.1, [
      new THREE.VectorKeyframeTrack('hips.position', [0, 0.27, 0.55, 0.82, 1.1], [0, 0.54, 0, 0, 0.61, 0, 0, 0.54, 0, 0, 0.61, 0, 0, 0.54, 0]),
      new THREE.QuaternionKeyframeTrack('spine.quaternion', [0, 0.27, 0.55, 0.82, 1.1], [...q(0, 0, 0), ...q(0, 0.16, 0.08), ...q(0, 0, 0), ...q(0, -0.16, -0.08), ...q(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack('leftArm.quaternion', [0, 0.27, 0.55, 0.82, 1.1], [...q(-0.3, 0, 0.35), ...q(-1.2, 0, 0.85), ...q(-0.3, 0, 0.35), ...q(-1.2, 0, 0.85), ...q(-0.3, 0, 0.35)]),
      new THREE.QuaternionKeyframeTrack('rightArm.quaternion', [0, 0.27, 0.55, 0.82, 1.1], [...q(-1.2, 0, -0.85), ...q(-0.3, 0, -0.35), ...q(-1.2, 0, -0.85), ...q(-0.3, 0, -0.35), ...q(-1.2, 0, -0.85)]),
    ]),
  };
}

const FALLBACK_CLIPS = buildFallbackClips();
const gltfLoader = new GLTFLoader();
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://unpkg.com/three@0.170.0/examples/jsm/libs/draco/');
gltfLoader.setDRACOLoader(dracoLoader);

/* ---------- World-Space Human Bone Solver ----------
 * Fixes Mixamo local-axis mismatches by aligning each bone's actual vector-to-child
 * directly to a desired direction in the avatar root's coordinate frame (+Y up, +Z forward, +X left).
 */
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDesired = new THREE.Vector3();
const _qParentWorld = new THREE.Quaternion();
const _qBoneWorld = new THREE.Quaternion();
const _qDeltaWorld = new THREE.Quaternion();
const _qTargetWorld = new THREE.Quaternion();

function createAvatarEntity(config = {}, displayName = 'Friend') {
  const root = new THREE.Group();
  const outfitColor = hexToInt(config.outfit_color, 0x66a7ff);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.30, 0.34, 48),
    new THREE.MeshBasicMaterial({ color: 0x75e3f5, side: THREE.DoubleSide, transparent: true, opacity: 0.48 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  root.add(ring);

  // Subtle lightweight placeholder while GLB downloads
  const placeholderGroup = new THREE.Group();
  const phMat = new THREE.MeshStandardMaterial({ color: 0x3b404c, roughness: 0.6 });
  const phBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.9, 8, 16), phMat);
  phBody.position.y = 0.72;
  phBody.castShadow = true;
  const phHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), phMat);
  phHead.position.y = 1.48;
  phHead.castShadow = true;
  placeholderGroup.add(phBody, phHead);
  root.add(placeholderGroup);

  const label = makeLabelSprite(displayName);
  label.position.set(0, 1.96, 0);
  root.add(label);

  let mixer = new THREE.AnimationMixer(placeholderGroup);
  let actions = {};
  let currentAnim = 'idle';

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
  let hasEmbeddedIdle = false;
  let hasEmbeddedWalk = false;
  let glbElapsed = Math.random() * 8;
  let restHipsY = 0;
  let hipScaleFactor = 1;
  const restQuats = {};
  const bones = {};

  function findBone(model, shortName) {
    return (
      model.getObjectByName(`mixamorig:${shortName}`) ||
      model.getObjectByName(`mixamorig${shortName}`) ||
      model.getObjectByName(shortName)
    );
  }

  // Aim a bone's vector-toward-child along a direction defined in avatar-root local space
  // (+Y up, +Z forward toward camera, +X is avatar's left side when facing +Z)
  function aimBone(boneName, childName, dirX, dirY, dirZ) {
    const bone = bones[boneName];
    const child = bones[childName];
    if (!bone || !child || !bone.parent || !glbModelRef) return;

    root.updateMatrixWorld(true);
    bone.getWorldPosition(_vA);
    child.getWorldPosition(_vB);
    _vB.sub(_vA);
    if (_vB.lengthSq() < 1e-6) return;
    _vB.normalize();

    // Transform desired avatar-local direction into world space using root's rotation
    _vDesired.set(dirX, dirY, dirZ).normalize();
    root.getWorldQuaternion(_qParentWorld);
    _vDesired.applyQuaternion(_qParentWorld);

    _qDeltaWorld.setFromUnitVectors(_vB, _vDesired);
    bone.getWorldQuaternion(_qBoneWorld);
    _qTargetWorld.copy(_qDeltaWorld).multiply(_qBoneWorld);

    bone.parent.getWorldQuaternion(_qParentWorld);
    bone.quaternion.copy(_qParentWorld.invert()).multiply(_qTargetWorld);
  }

  function resetRestBones() {
    Object.entries(restQuats).forEach(([bn, rq]) => {
      if (bones[bn]) bones[bn].quaternion.copy(rq);
    });
    if (bones.Hips) bones.Hips.position.y = restHipsY;
  }

  function applyProceduralPose(dt) {
    glbElapsed += dt;
    if (!glbModelRef) return;

    const activeClip = actions[currentAnim];
    if (activeClip && activeClip.isRunning()) {
      return;
    }

    // Start from clean TPose rest every frame so rotations never accumulate or twist!
    resetRestBones();

    const breath = Math.sin(glbElapsed * 1.75) * 0.018;
    const headYaw = Math.sin(glbElapsed * 0.55) * 0.07;
    const headPitch = Math.sin(glbElapsed * 0.42 + 1.2) * 0.025;

    if (currentAnim === 'walk' && !hasEmbeddedWalk) {
      const p = glbElapsed * 6.8;
      const s = Math.sin(p);
      const liftL = Math.max(0, Math.sin(p)) * 0.42;
      const liftR = Math.max(0, -Math.sin(p)) * 0.42;

      // Natural relaxed arms swinging gently opposite the legs
      aimBone('LeftArm', 'LeftForeArm', 0.14, -0.96, -s * 0.28);
      aimBone('RightArm', 'RightForeArm', -0.14, -0.96, s * 0.28);
      aimBone('LeftForeArm', 'LeftHand', 0.06, -0.92, 0.32 - s * 0.22);
      aimBone('RightForeArm', 'RightHand', -0.06, -0.92, 0.32 + s * 0.22);

      // Legs stride cleanly forward/back with natural knee bend
      aimBone('LeftUpLeg', 'LeftLeg', 0.04, -0.92, s * 0.38);
      aimBone('RightUpLeg', 'RightLeg', -0.04, -0.92, -s * 0.38);
      aimBone('LeftLeg', 'LeftFoot', 0.02, -0.96, s * 0.38 - liftL);
      aimBone('RightLeg', 'RightFoot', -0.02, -0.96, -s * 0.38 - liftR);

      if (bones.Hips) {
        bones.Hips.position.y = restHipsY + Math.abs(Math.cos(p)) * (0.02 / hipScaleFactor);
      }
      if (bones.Spine1 && restQuats.Spine1) {
        bones.Spine1.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, s * 0.04, 0)));
      }
    } else if (currentAnim === 'sit') {
      // Relaxed seated posture: thighs forward, shins down, hands resting comfortably on thighs
      aimBone('LeftUpLeg', 'LeftLeg', 0.08, -0.06, 0.99);
      aimBone('RightUpLeg', 'RightLeg', -0.08, -0.06, 0.99);
      aimBone('LeftLeg', 'LeftFoot', 0.04, -0.99, 0.08);
      aimBone('RightLeg', 'RightFoot', -0.04, -0.99, 0.08);

      aimBone('LeftArm', 'LeftForeArm', 0.20, -0.92, 0.30);
      aimBone('RightArm', 'RightForeArm', -0.20, -0.92, 0.30);
      aimBone('LeftForeArm', 'LeftHand', -0.14, -0.42, 0.88);
      aimBone('RightForeArm', 'RightHand', 0.14, -0.42, 0.88);

      if (bones.Hips) {
        // Drop hips to realistic sofa cushion height (~0.42m world)
        bones.Hips.position.y = restHipsY - (0.42 / hipScaleFactor);
      }
      if (bones.Spine1 && restQuats.Spine1) {
        bones.Spine1.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04 + breath * 0.4, 0, 0)));
      }
    } else if (currentAnim === 'wave') {
      const w = Math.sin(glbElapsed * 9.0) * 0.22;
      aimBone('LeftArm', 'LeftForeArm', 0.15, -0.98, 0.05);
      aimBone('LeftForeArm', 'LeftHand', 0.06, -0.96, 0.24);
      aimBone('RightArm', 'RightForeArm', -0.78, 0.56, 0.24);
      aimBone('RightForeArm', 'RightHand', -0.35 + w, 0.90, 0.22);
    } else if (currentAnim === 'dance') {
      const p = glbElapsed * 5.2;
      const s = Math.sin(p);
      aimBone('LeftArm', 'LeftForeArm', 0.45, -0.6 + s * 0.35, 0.45);
      aimBone('RightArm', 'RightForeArm', -0.45, -0.6 - s * 0.35, 0.45);
      aimBone('LeftForeArm', 'LeftHand', 0.2, 0.25 + s * 0.45, 0.7);
      aimBone('RightForeArm', 'RightHand', -0.2, 0.25 - s * 0.45, 0.7);
      if (bones.Spine1 && restQuats.Spine1) {
        bones.Spine1.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, s * 0.16, s * 0.08)));
      }
      if (bones.Hips) {
        bones.Hips.position.y = restHipsY - Math.abs(s) * (0.045 / hipScaleFactor);
      }
    } else {
      // NATURAL IDLE STANDING: arms relaxed comfortably at sides, slight natural elbow bend, subtle breathing & head glance
      aimBone('LeftArm', 'LeftForeArm', 0.14 + breath * 0.4, -0.985, 0.04);
      aimBone('RightArm', 'RightForeArm', -0.14 - breath * 0.4, -0.985, 0.04);
      aimBone('LeftForeArm', 'LeftHand', 0.06, -0.965, 0.24);
      aimBone('RightForeArm', 'RightHand', -0.06, -0.965, 0.24);

      if (bones.Spine1 && restQuats.Spine1) {
        bones.Spine1.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(breath * 0.7, 0, 0)));
      }
      if (bones.Head && restQuats.Head) {
        bones.Head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(headPitch, headYaw, 0)));
      }
    }
  }

  function safePlayAnim(name) {
    if (currentAnim === name) return;
    if (glbModelRef) {
      const prev = actions[currentAnim];
      const next = actions[name];
      if (prev && prev.isRunning()) prev.fadeOut(0.22);
      if (next) {
        next.reset().fadeIn(0.22).play();
      } else {
        mixer.stopAllAction();
        if (name === 'wave') {
          setTimeout(() => {
            if (currentAnim === 'wave') safePlayAnim('idle');
          }, 1500);
        }
      }
      currentAnim = name;
      return;
    }
    const target = actions[name] || actions.idle;
    if (!target) return;
    const prev = actions[currentAnim];
    target.reset().play();
    if (prev && prev !== target) prev.crossFadeTo(target, 0.22, true);
    currentAnim = name;
  }

  gltfLoader.load(
    glbUrl,
    (gltf) => {
      const model = gltf.scene;
      glbModelRef = model;
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material && obj.material.isMeshStandardMaterial) {
            obj.material.envMapIntensity = 0.75;
          }
        }
      });

      model.rotation.y = yawOffset;
      model.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(model);
      const h = rawBox.max.y - rawBox.min.y || 1;
      const scale = 1.72 / h;
      hipScaleFactor = scale;
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(model);
      model.position.y = -scaledBox.min.y;

      root.remove(placeholderGroup);
      root.add(model);

      mixer = new THREE.AnimationMixer(model);
      actions = {};
      const clips = gltf.animations || [];
      const pickClip = (keywords) =>
        clips.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));

      const idleClip = pickClip(['idle', 'stand']);
      const walkClip = pickClip(['walk']);
      const sitClip = pickClip(['sit']);
      const waveClip = pickClip(['wave', 'hello', 'greet']);
      const danceClip = pickClip(['dance', 'samba']);
      const tposeClip = pickClip(['tpose']);

      if (tposeClip && !idleClip) {
        const tAct = mixer.clipAction(tposeClip);
        tAct.play();
        mixer.update(0);
        tAct.stop();
      }

      [
        'Hips', 'Spine', 'Spine1', 'Head',
        'LeftShoulder', 'RightShoulder',
        'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand',
        'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot',
      ].forEach((bn) => {
        const b = findBone(model, bn);
        if (b) {
          bones[bn] = b;
          restQuats[bn] = b.quaternion.clone();
          if (bn === 'Hips') restHipsY = b.position.y;
        }
      });

      hasEmbeddedIdle = Boolean(idleClip);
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

      currentAnim = 'idle';
      if (actions.idle) {
        actions.idle.reset().play();
      } else {
        // Apply immediate natural resting pose on frame 0 so user never sees a T-pose flash
        applyProceduralPose(0);
      }

      mixer.addEventListener('finished', () => {
        if (currentAnim === 'wave') safePlayAnim('idle');
      });
    },
    undefined,
    () => {
      // Fallback only if GLB fails completely
      Object.entries(FALLBACK_CLIPS).forEach(([name, clip]) => {
        actions[name] = mixer.clipAction(clip);
      });
      if (actions.idle) actions.idle.play();
    }
  );

  root.userData = {
    updateMixer(dt) {
      mixer.update(dt);
      applyProceduralPose(dt);
    },
    playAnim: safePlayAnim,
    getAnim: () => currentAnim,
    label,
    ring,
  };
  return root;
}

/* ---------- Scandinavian / Japandi Furniture (RoundedBox, Lathe, Fluted, Layered) ---------- */
function createLoungeFurniture(item, boucleTex, woodTex, darkWoodMat) {
  const g = new THREE.Group();
  const color = hexToInt(item.color, 0xe8e1d7);
  const oakMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.48, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9b37a, metalness: 0.82, roughness: 0.24 });
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x222024, metalness: 0.35, roughness: 0.45 });
  const fabricMat = new THREE.MeshStandardMaterial({ map: boucleTex, color, roughness: 0.9 });

  let halfW = 0.5;
  let halfD = 0.5;
  let seatSpot = null;

  if (item.type === 'sofa') {
    halfW = 1.3;
    halfD = 0.58;
    const rot = item.rot || 0;
    seatSpot = {
      x: (item.x || 0) + Math.sin(rot) * 0.18,
      z: (item.z || 0) + Math.cos(rot) * 0.18,
      rot,
    };

    // Sculpted solid walnut plinth & tapered legs
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(2.54, 0.08, 1.04, 3, 0.02), darkWoodMat);
    plinth.position.y = 0.17;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);
    for (const [lx, lz] of [[-1.12, -0.4], [1.12, -0.4], [-1.12, 0.4], [1.12, 0.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.02, 0.17, 14), darkWoodMat);
      leg.position.set(lx, 0.085, lz);
      leg.castShadow = true;
      g.add(leg);
    }

    // Soft rounded bouclé seat & back cushions
    for (let i = -1; i <= 1; i++) {
      const seat = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.21, 0.84, 4, 0.07), fabricMat);
      seat.position.set(i * 0.77, 0.31, 0.06);
      seat.castShadow = true;
      seat.receiveShadow = true;

      const back = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.46, 0.24, 4, 0.09), fabricMat);
      back.position.set(i * 0.77, 0.58, -0.32);
      back.rotation.x = -0.14;
      back.castShadow = true;
      back.receiveShadow = true;
      g.add(seat, back);
    }

    // Curved pillowed armrests
    const armL = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.38, 0.98, 4, 0.08), fabricMat);
    armL.position.set(-1.19, 0.42, 0.02);
    armL.castShadow = true;
    const armR = armL.clone();
    armR.position.x = 1.19;
    g.add(armL, armR);

    // Accent lumbar pillows
    const p1 = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.34, 0.14, 4, 0.06),
      new THREE.MeshStandardMaterial({ map: boucleTex, color: 0x6f7b6e, roughness: 0.92 })
    );
    p1.position.set(-0.82, 0.54, -0.16);
    p1.rotation.set(-0.22, 0.28, -0.1);
    p1.castShadow = true;

    const p2 = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.32, 0.13, 4, 0.06),
      new THREE.MeshStandardMaterial({ map: boucleTex, color: 0x8d6e5a, roughness: 0.92 })
    );
    p2.position.set(0.84, 0.53, -0.15);
    p2.rotation.set(-0.2, -0.32, 0.08);
    p2.castShadow = true;
    g.add(p1, p2);

    // Woven throw blanket draped on right corner
    const throwMat = new THREE.MeshStandardMaterial({ map: boucleTex, color: 0x9aa4b2, roughness: 0.95 });
    const throwTop = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.04, 0.55, 3, 0.018), throwMat);
    throwTop.position.set(0.95, 0.425, 0.22);
    const throwDrop = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.24, 0.05, 3, 0.02), throwMat);
    throwDrop.position.set(0.95, 0.31, 0.49);
    g.add(throwTop, throwDrop);
  } else if (item.type === 'coffee_table') {
    halfW = 0.78;
    halfD = 0.56;
    // Organic oval travertine tabletop
    const topGeo = new THREE.CylinderGeometry(0.76, 0.74, 0.05, 48);
    const topMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6dfd3,
      roughness: 0.32,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    });
    const top = new THREE.Mesh(topGeo, topMat);
    top.scale.set(1.18, 1, 0.78);
    top.position.y = 0.39;
    top.castShadow = true;
    top.receiveShadow = true;

    // Fluted oak pedestal legs
    for (const lx of [-0.42, 0.42]) {
      const legGroup = new THREE.Group();
      legGroup.position.set(lx, 0.185, 0);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.37, 20), oakMat);
      core.castShadow = true;
      legGroup.add(core);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.36, 8), oakMat);
        flute.position.set(Math.cos(a) * 0.155, 0, Math.sin(a) * 0.155);
        legGroup.add(flute);
      }
      g.add(legGroup);
    }

    // Hardcover art books
    const b1 = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, 0.036, 0.24, 2, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x3b3836, roughness: 0.7 })
    );
    b1.position.set(-0.26, 0.433, 0.04);
    b1.rotation.y = 0.12;
    const b2 = new THREE.Mesh(
      new RoundedBoxGeometry(0.26, 0.028, 0.2, 2, 0.007),
      new THREE.MeshStandardMaterial({ color: 0xd9cfc2, roughness: 0.75 })
    );
    b2.position.set(-0.26, 0.465, 0.04);
    b2.rotation.y = 0.06;

    // Sculptural ceramic vessel with dried twigs
    const vasePts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.075, 0),
      new THREE.Vector2(0.11, 0.08),
      new THREE.Vector2(0.09, 0.17),
      new THREE.Vector2(0.038, 0.22),
      new THREE.Vector2(0.045, 0.24),
    ];
    const vase = new THREE.Mesh(
      new THREE.LatheGeometry(vasePts, 28),
      new THREE.MeshStandardMaterial({ color: 0xd5cbc0, roughness: 0.58 })
    );
    vase.position.set(0.18, 0.415, -0.05);
    vase.castShadow = true;

    for (let i = 0; i < 3; i++) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.18, 0.63, -0.05),
        new THREE.Vector3(0.18 + (i - 1) * 0.06, 0.80, -0.05 + (i % 2) * 0.05),
        new THREE.Vector3(0.18 + (i - 1) * 0.14, 0.96, -0.05 + (i - 1) * 0.04),
      ]);
      const twig = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.005, 5, false), darkWoodMat);
      g.add(twig);
    }

    // Warm amber candle
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.085, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xc97b3e, roughness: 0.2, transmission: 0.35, transparent: true, opacity: 0.92 })
    );
    candle.position.set(0.36, 0.457, 0.12);
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc773 })
    );
    flame.position.set(0.36, 0.51, 0.12);

    g.add(top, b1, b2, vase, candle, flame);
  } else if (item.type === 'plant') {
    halfW = 0.38;
    halfD = 0.38;
    const pts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.17, 0),
      new THREE.Vector2(0.24, 0.18),
      new THREE.Vector2(0.23, 0.38),
      new THREE.Vector2(0.19, 0.40),
    ];
    const pot = new THREE.Mesh(
      new THREE.LatheGeometry(pts, 28),
      new THREE.MeshStandardMaterial({ color: 0xcfc4b8, roughness: 0.68 })
    );
    pot.castShadow = true;
    pot.receiveShadow = true;
    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 20),
      new THREE.MeshStandardMaterial({ color: 0x2e231c, roughness: 0.95 })
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.38;
    g.add(pot, soil);

    const foliage = new THREE.Group();
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b5c43, roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x486e54, roughness: 0.48, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const height = 0.85 + (i % 3) * 0.22;
      const spread = 0.22 + (i % 2) * 0.12;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.36, 0),
        new THREE.Vector3(Math.cos(angle) * spread * 0.45, height * 0.65, Math.sin(angle) * spread * 0.45),
        new THREE.Vector3(Math.cos(angle) * spread, height, Math.sin(angle) * spread),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.011, 6, false), stemMat);
      const blade = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), leafMat);
      blade.scale.set(1.25, 0.16, 0.72);
      const tip = curve.getPoint(1);
      blade.position.copy(tip);
      blade.rotation.y = -angle;
      blade.rotation.z = 0.32;
      blade.castShadow = true;
      foliage.add(stem, blade);
    }
    g.add(foliage);
    g.userData.swayTarget = foliage;
  } else if (item.type === 'bookshelf') {
    halfW = 0.92;
    halfD = 0.28;
    // Low-to-tall architectural oak open shelving unit
    for (const sx of [-0.8, 0.8]) {
      const post = new THREE.Mesh(new RoundedBoxGeometry(0.05, 1.95, 0.36, 2, 0.01), oakMat);
      post.position.set(sx, 0.975, 0);
      post.castShadow = true;
      g.add(post);
    }
    for (let row = 0; row < 4; row++) {
      const shelf = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.04, 0.36, 2, 0.01), oakMat);
      shelf.position.set(0, 0.24 + row * 0.52, 0);
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      g.add(shelf);
    }
    const bookColors = [0xd8cfc2, 0x6f7b6e, 0x8d6e5a, 0x454954, 0xb8a38c];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 5; b++) {
        const bh = 0.24 + (b % 3) * 0.04;
        const bk = new THREE.Mesh(
          new RoundedBoxGeometry(0.06, bh, 0.22, 2, 0.008),
          new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.72 })
        );
        bk.position.set(-0.56 + b * 0.1, 0.26 + row * 0.52 + bh / 2, 0);
        g.add(bk);
      }
      // Small ceramic object on each shelf
      const obj = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 0.16, 18),
        new THREE.MeshStandardMaterial({ color: row % 2 === 0 ? 0xe6ded2 : 0x3b3530, roughness: 0.5 })
      );
      obj.position.set(0.45, 0.34 + row * 0.52, 0);
      g.add(obj);
    }
  } else if (item.type === 'floor_lamp') {
    halfW = 0.32;
    halfD = 0.32;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.035, 28), matteBlackMat);
    base.position.y = 0.0175;
    base.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.72, 14), brassMat);
    pole.position.y = 0.88;
    pole.castShadow = true;
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 28, 22),
      new THREE.MeshStandardMaterial({
        color: 0xfff3e2,
        emissive: 0xffd09b,
        emissiveIntensity: 0.78,
        roughness: 0.9,
      })
    );
    shade.scale.set(1.05, 0.92, 1.05);
    shade.position.y = 1.74;
    const glow = new THREE.PointLight(0xffd09b, 1.4, 8.5, 1.6);
    glow.position.y = 1.7;
    g.add(base, pole, shade, glow);
  } else if (item.type === 'rug') {
    halfW = 0;
    halfD = 0;
    const rug = new THREE.Mesh(
      new RoundedBoxGeometry(3.8, 0.022, 2.7, 3, 0.01),
      new THREE.MeshStandardMaterial({ map: boucleTex, color: 0xbeb5a8, roughness: 0.96 })
    );
    rug.position.y = 0.011;
    rug.receiveShadow = true;
    g.add(rug);
  } else if (item.type === 'easel') {
    halfW = 0.45;
    halfD = 0.45;
    const board = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.98, 0.04, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.5 }));
    board.position.set(0, 1.1, 0);
    board.rotation.x = -0.16;
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 1.56, 10), oakMat);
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

/* ---------- Avatar Studio Preview ---------- */
export function initAvatarPreview(containerId, initialConfig) {
  const container = document.getElementById(containerId);
  if (!container) return null;
  if (!hasWebGL()) {
    container.innerHTML = '<div style="height:100%;display:grid;place-items:center;color:var(--vt-muted);">WebGL unavailable for 3D preview.</div>';
    return { updateConfig() {} };
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f1116);

  const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 50);
  camera.position.set(0, 1.25, 3.1);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.92, 0);
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 4.6;

  scene.add(new THREE.HemisphereLight(0xfff6eb, 0x2a2d38, 0.8));
  const key = new THREE.DirectionalLight(0xffe6cc, 1.35);
  key.position.set(2.5, 4, 3);
  key.castShadow = true;
  const rim = new THREE.PointLight(0x66a7ff, 1.2, 8);
  rim.position.set(-2, 2.2, -1.5);
  scene.add(key, rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 48),
    new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.55, metalness: 0.12 })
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

/* ---------- Main Japandi 3D Social Room ---------- */
export function initRoomScene(options) {
  const container = document.getElementById(options.containerId);
  if (!container) return null;

  if (!hasWebGL()) {
    container.innerHTML = '<div style="height:100%;display:grid;place-items:center;color:var(--vt-muted);padding:24px;text-align:center;">3D Room requires WebGL. Chat, notes, memories, and quizzes remain available.</div>';
    return {
      upsertOccupant() {}, removeOccupant() {}, moveOccupant() {}, playAvatarAnim() {},
      showChatBubble() {}, sitOnNearestSofa() {}, setFollowCamera() {}, setQualityTier() {},
      getFurniture() { return options.furniture || []; },
      addFurnitureItem() { return options.furniture || []; },
      removeLastFurniture() { return options.furniture || []; },
    };
  }

  const isMobile = window.innerWidth < 768;
  let qualityTier = isMobile ? 'balanced' : 'high';

  const themeCfg = ROOM_THEMES[options.theme] || ROOM_THEMES.warm_nordic;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(themeCfg.bg);
  scene.fog = new THREE.FogExp2(themeCfg.bg, 0.018);

  const camera = new THREE.PerspectiveCamera(44, container.clientWidth / container.clientHeight, 0.1, 100);
  camera.position.set(1.8, 5.2, 9.4);

  const renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(container.clientWidth, container.clientHeight),
    0.16,
    0.45,
    0.92
  );
  composer.addPass(bloomPass);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.9, -0.3);
  controls.maxPolarAngle = Math.PI / 2.08;
  controls.minDistance = 3.0;
  controls.maxDistance = 12.0;
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;

  if (window.gsap) {
    gsap.to(camera.position, { x: 0.4, y: 3.9, z: 7.4, duration: 1.25, ease: 'power3.out' });
  } else {
    camera.position.set(0.4, 3.9, 7.4);
  }

  // Balanced Scandinavian architectural lighting
  scene.add(new THREE.HemisphereLight(themeCfg.hemiSky, themeCfg.hemiGround, 0.72));
  scene.add(new THREE.AmbientLight(themeCfg.ambient, themeCfg.ambientInt * 0.45));

  const keyLight = new THREE.DirectionalLight(themeCfg.warmLight, 1.35);
  keyLight.position.set(4.8, 7.2, 5.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = isMobile ? 512 : 1024;
  keyLight.shadow.mapSize.height = isMobile ? 512 : 1024;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(themeCfg.rimColor, 0.75, 14);
  rimLight.position.set(-4.0, 3.4, -3.6);
  scene.add(rimLight);

  const woodTex = makeOakTexture(themeCfg.wood);
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: themeCfg.woodDark, roughness: 0.5 });
  const limewashTex = makeLimewashTexture(themeCfg.wall);
  const boucleTex = makeBoucleTexture('#e6dfd5');

  // Wide-plank oak floor
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(11.0, 0.22, 9.8),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.46, metalness: 0.05 })
  );
  floor.position.y = -0.11;
  floor.receiveShadow = true;
  scene.add(floor);

  // Limewash plaster walls + baseboard trim
  const wallMat = new THREE.MeshStandardMaterial({ map: limewashTex, roughness: 0.9 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.0, 4.4, 0.24), wallMat);
  backWall.position.set(0, 2.2, -4.8);
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 9.8), wallMat);
  leftWall.position.set(-5.4, 2.2, 0);
  leftWall.receiveShadow = true;
  scene.add(backWall, leftWall);

  const baseTrimMat = new THREE.MeshStandardMaterial({ color: themeCfg.trim, roughness: 0.55 });
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.14, 0.06), baseTrimMat);
  backTrim.position.set(0, 0.07, -4.65);
  const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 9.6), baseTrimMat);
  leftTrim.position.set(-5.25, 0.07, 0);
  scene.add(backTrim, leftTrim);

  // Recessed warm architectural cove light along top of back wall
  const coveLight = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.04, 0.06),
    new THREE.MeshBasicMaterial({ color: themeCfg.ledColor })
  );
  coveLight.position.set(0, 4.28, -4.62);
  scene.add(coveLight);

  // Acoustic vertical oak slat feature wall (Japandi signature detail)
  const slatBacking = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 4.0, 2.9),
    new THREE.MeshStandardMaterial({ color: 0x221f1c, roughness: 0.95 })
  );
  slatBacking.position.set(-5.25, 2.0, -2.5);
  scene.add(slatBacking);
  const slatMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 });
  for (let s = 0; s < 14; s++) {
    const slat = new THREE.Mesh(new RoundedBoxGeometry(0.055, 4.0, 0.095, 2, 0.01), slatMat);
    slat.position.set(-5.18, 2.0, -3.8 + s * 0.2);
    slat.castShadow = true;
    slat.receiveShadow = true;
    scene.add(slat);
  }

  // Panoramic floor-to-ceiling window with slim mullions
  const skyTex = makeSkylineTexture(themeCfg.skyTop, themeCfg.skyBot);
  const windowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 3.1, 0.22),
    baseTrimMat
  );
  windowFrame.position.set(0.7, 2.05, -4.72);
  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(4.56, 2.86),
    new THREE.MeshBasicMaterial({ map: skyTex })
  );
  windowGlass.position.set(0.7, 2.05, -4.59);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.9, 0.08), baseTrimMat);
  mullionV.position.set(0.7, 2.05, -4.57);
  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 0.08), baseTrimMat);
  mullionH.position.set(0.7, 2.85, -4.57);
  scene.add(windowFrame, windowGlass, mullionV, mullionH);

  // Soft pleated linen curtains (multi-fold draped geometry)
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xeae2d6,
    roughness: 0.94,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  function makePleatedCurtain(xPos) {
    const geo = new THREE.PlaneGeometry(0.95, 3.25, 22, 10);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(x * 16.0) * 0.06);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, curtainMat);
    mesh.position.set(xPos, 2.02, -4.46);
    mesh.castShadow = true;
    return mesh;
  }
  const curtainL = makePleatedCurtain(-1.25);
  const curtainR = makePleatedCurtain(2.65);
  scene.add(curtainL, curtainR);

  // Low-profile slatted oak credenza on left wall + framed Japandi art above
  const credenza = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.62, 2.1, 3, 0.02), darkWoodMat);
  credenza.position.set(-4.95, 0.31, 1.4);
  credenza.castShadow = true;
  credenza.receiveShadow = true;
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0.01, 0), new THREE.Vector2(0.11, 0.02), new THREE.Vector2(0.18, 0.09)], 24),
    new THREE.MeshStandardMaterial({ color: 0xe6ded2, roughness: 0.55 })
  );
  bowl.position.set(-4.95, 0.62, 1.4);
  scene.add(credenza, bowl);

  // Framed Japandi gallery canvas on back wall
  const artFrame = new THREE.Mesh(
    new RoundedBoxGeometry(1.18, 1.52, 0.06, 2, 0.01),
    darkWoodMat
  );
  artFrame.position.set(-3.35, 2.25, -4.64);
  artFrame.castShadow = true;
  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 1.38),
    new THREE.MeshStandardMaterial({ map: makeJapandiArtTexture(), roughness: 0.72 })
  );
  artCanvas.position.set(-3.35, 2.25, -4.6);
  scene.add(artFrame, artCanvas);

  // Render user furniture list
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
      const mesh = createLoungeFurniture(item, boucleTex, woodTex, darkWoodMat);
      furnitureGroup.add(mesh);
      if (mesh.userData.collider) colliders.push(mesh.userData.collider);
      if (mesh.userData.swayTarget) swayTargets.push(mesh.userData.swayTarget);
      if (mesh.userData.seatSpot) seatSpots.push(mesh.userData.seatSpot);
    });
  }
  renderFurniture();

  function resolveCollision(x, z) {
    let nx = Math.max(-4.6, Math.min(4.6, x));
    let nz = Math.max(-4.1, Math.min(4.2, z));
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
    mesh.position.set(occ.x || 0, 0, occ.z || 1.6);
    scene.add(mesh);
    avatars[occ.user_id] = {
      mesh,
      x: occ.x || 0,
      z: occ.z || 1.6,
      targetX: occ.x || 0,
      targetZ: occ.z || 1.6,
      pendingSitRot: null,
      displayName: occ.display_name,
      chatSprite: null,
      chatTimer: null,
    };
    if (occ.anim && occ.anim !== 'dance') mesh.userData.playAnim(occ.anim);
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
    const bubble = makeLabelSprite(text, 'rgba(102, 167, 255, 0.94)', '#FFFFFF');
    bubble.position.set(0, 2.38, 0);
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
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    swayTargets.forEach((st, idx) => {
      st.rotation.z = Math.sin(elapsed * 1.15 + idx) * 0.028;
    });

    const me = avatars[options.myUserId];
    const nearbyNames = [];

    Object.entries(avatars).forEach(([uid, av]) => {
      av.mesh.userData.updateMixer(dt);
      const dx = av.targetX - av.x;
      const dz = av.targetZ - av.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.04) {
        av.x += dx * Math.min(1, dt * 6.0);
        av.z += dz * Math.min(1, dt * 6.0);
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
      controls.target.lerp(new THREE.Vector3(me.x, 0.95, me.z), 0.08);
    }

    if (options.onProximityChange) options.onProximityChange(nearbyNames);
    controls.update();
    if (qualityTier === 'high') {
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

  function setQualityTier(tier) {
    if (typeof tier === 'boolean') tier = tier ? 'high' : 'low';
    qualityTier = tier === 'high' || tier === 'balanced' || tier === 'low' ? tier : 'balanced';
    renderer.shadowMap.enabled = qualityTier !== 'low';
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, qualityTier === 'high' ? 2 : qualityTier === 'balanced' ? 1.5 : 1)
    );
  }

  return {
    upsertOccupant,
    removeOccupant,
    moveOccupant,
    playAvatarAnim,
    showChatBubble,
    sitOnNearestSofa,
    setFollowCamera(val) { followCamera = Boolean(val); },
    setQualityTier,
    getQualityTier() { return qualityTier; },
    getFurniture() { return furnitureList; },
    addFurnitureItem(type, color) {
      furnitureList.push({
        id: `${type}_${Date.now()}`,
        type,
        x: Number((Math.random() * 4 - 2).toFixed(2)),
        z: Number((Math.random() * 3 - 1.5).toFixed(2)),
        rot: 0,
        color: color || '#e8e1d7',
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
