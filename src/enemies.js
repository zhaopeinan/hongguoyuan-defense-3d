import * as THREE from '../vendor/three.module.js';
import { ENEMY_TYPES } from './tuning.js';
import {
  clamp,
  makeCanvasTexture,
  makeLabelTexture,
  makeRadialTexture,
  mergeGeometryList,
} from './utils.js';

const matCache = new Map();

function material(key, color, options = {}) {
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness: 0.82,
      metalness: 0.02,
      ...options,
    }));
  }
  return matCache.get(key);
}

function mergeParts(parts) {
  const geometries = parts.map((part) => {
    const rotation = new THREE.Quaternion();
    if (part.rotation) rotation.setFromEuler(new THREE.Euler(...part.rotation));
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...(part.position || [0, 0, 0])),
      rotation,
      new THREE.Vector3(...(part.scale || [1, 1, 1])),
    );
    return part.geometry.clone().applyMatrix4(matrix);
  });
  return mergeGeometryList(geometries);
}

// ------------------------------------------------------------------ assets
const hpBgMaterial = new THREE.SpriteMaterial({
  color: '#102432',
  depthTest: false,
  depthWrite: false,
  transparent: false,
});
hpBgMaterial.opacity = 1;

const bossLabelTexture = makeLabelTexture('期末周', {
  width: 384,
  height: 120,
  background: 'rgba(30,18,42,0.94)',
  border: 'rgba(226,101,85,0.95)',
  color: '#ffe8c9',
  font: '600 64px "Noto Serif SC","Songti SC","Noto Sans SC",serif',
  radius: 22,
  borderWidth: 5,
  padding: 24,
});

const bossLabelMaterial = new THREE.SpriteMaterial({
  map: bossLabelTexture,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});

const graduationLabelTexture = makeLabelTexture('毕业设计', {
  width: 384,
  height: 120,
  background: 'rgba(42,22,30,0.95)',
  border: 'rgba(232,182,76,0.95)',
  color: '#ffe8c9',
  font: '600 60px "Noto Serif SC","Songti SC","Noto Sans SC",serif',
  radius: 22,
  borderWidth: 5,
  padding: 24,
});
const delayTrainLabelTexture = makeLabelTexture('晚点列车', {
  width: 384,
  height: 120,
  background: 'rgba(45,20,18,0.95)',
  border: 'rgba(232,182,76,0.95)',
  color: '#ffe8c9',
  font: '600 60px "Noto Serif SC","Songti SC","Noto Sans SC",serif',
  radius: 22,
  borderWidth: 5,
  padding: 24,
});
const delayTrainLabelMaterial = new THREE.SpriteMaterial({
  map: delayTrainLabelTexture,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});

const graduationLabelMaterial = new THREE.SpriteMaterial({
  map: graduationLabelTexture,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});

const blobTexture = makeRadialTexture('rgba(10, 23, 32, 0.58)', 'rgba(10, 23, 32, 0)');
const blobMaterial = new THREE.MeshBasicMaterial({
  map: blobTexture,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
});
const blobGeometry = new THREE.CircleGeometry(1, 18);
blobGeometry.rotateX(-Math.PI / 2);

const paperSheetTexture = makeCanvasTexture(128, 160, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#f8f4e8';
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.strokeStyle = 'rgba(80, 105, 125, 0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(18, 30 + i * 15);
    ctx.lineTo(w - 18 - (i % 3) * 12, 30 + i * 15);
    ctx.stroke();
  }
});

const paperSheetMaterial = new THREE.MeshBasicMaterial({
  map: paperSheetTexture,
  transparent: true,
  side: THREE.DoubleSide,
  toneMapped: false,
});

const bossClockTexture = makeCanvasTexture(256, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
  ctx.fillStyle = '#efe4c8';
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#2b1b38';
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.sin(a) * (w / 2 - 30), h / 2 - Math.cos(a) * (w / 2 - 30));
    ctx.lineTo(w / 2 + Math.sin(a) * (w / 2 - 44), h / 2 - Math.cos(a) * (w / 2 - 44));
    ctx.stroke();
  }
  ctx.strokeStyle = '#b93224';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(w / 2, h / 2);
  ctx.lineTo(w / 2 - 32, h / 2 + 10);
  ctx.stroke();
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(w / 2, h / 2);
  ctx.lineTo(w / 2 + 4, h / 2 - 58);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#b93224';
  ctx.fill();
});

const shieldGeometry = new THREE.SphereGeometry(1, 14, 10);
const shieldMaterial = new THREE.MeshBasicMaterial({
  color: '#8fe3ff',
  transparent: true,
  opacity: 0.16,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false,
});

const bossClockMaterial = new THREE.MeshBasicMaterial({
  map: bossClockTexture,
  transparent: true,
  toneMapped: false,
});

const smogEyeMaterial = new THREE.MeshStandardMaterial({
  color: '#ffe082',
  emissive: '#f7b500',
  emissiveIntensity: 1.4,
  toneMapped: false,
});
const bossEyeMaterial = new THREE.MeshStandardMaterial({
  color: '#ffdf8a',
  emissive: '#e23b2a',
  emissiveIntensity: 1.8,
  toneMapped: false,
});

// ---------------------------------------------------------------- builders
function buildLateStudent() {
  const group = new THREE.Group();
  const hoodie = material('hoodie', '#4d7f9e', { roughness: 0.9 });
  const skin = material('skin', '#f0c9a1', { roughness: 0.9 });
  const hair = material('hair', '#33302f', { roughness: 0.95 });
  const pants = material('pants', '#40556b', { roughness: 0.92 });
  const backpack = material('backpack', '#c46851', { roughness: 0.85 });
  const dark = material('lateDark', '#22303a');

  const legs = [];
  for (const x of [-0.11, 0.11]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.44, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.4, 6), pants);
    leg.position.y = -0.2;
    pivot.add(leg);
    group.add(pivot);
    legs.push(pivot);
  }

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), hoodie);
  body.position.y = 0.78;
  body.scale.z = 0.85;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8), skin);
  head.position.y = 1.19;
  group.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.193, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hair,
  );
  hairCap.position.y = 1.21;
  group.add(hairCap);

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.4, 0.17), backpack);
  bag.position.set(0, 0.83, -0.22);
  group.add(bag);

  const eyeGeometry = mergeParts([-0.07, 0.07].map((x) => ({
    geometry: new THREE.SphereGeometry(0.018, 6, 5),
    position: [x, 1.22, 0.17],
  })));
  group.add(new THREE.Mesh(eyeGeometry, dark));

  const arms = [];
  for (const x of [-0.26, 0.26]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.96, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.36, 6), hoodie);
    arm.position.y = -0.18;
    pivot.add(arm);
    group.add(pivot);
    arms.push(pivot);
  }

  return { group, anim: { legs, arms, body, head, hairCap } };
}

function buildEarlyZombie() {
  const group = new THREE.Group();
  const hoodie = material('earlyHoodie', '#6f9a6a', { roughness: 0.92 });
  const pants = material('earlyPants', '#536b49', { roughness: 0.94 });
  const skin = material('earlySkin', '#d4d8ad', { roughness: 0.9 });
  const hair = material('earlyHair', '#3c4035', { roughness: 0.95 });
  const dark = material('earlyEye', '#26302a');

  const legs = [];
  for (const x of [-0.11, 0.11]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.44, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.4, 6), pants);
    leg.position.y = -0.2;
    pivot.add(leg);
    group.add(pivot);
    legs.push(pivot);
  }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), hoodie);
  body.position.y = 0.78;
  body.scale.z = 0.85;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8), skin);
  head.position.y = 1.19;
  group.add(head);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.193, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    hair,
  );
  hairCap.position.y = 1.22;
  group.add(hairCap);
  const eyeGeometry = mergeParts([-0.07, 0.07].map((x) => ({
    geometry: new THREE.SphereGeometry(0.021, 6, 5),
    position: [x, 1.22, 0.17],
  })));
  group.add(new THREE.Mesh(eyeGeometry, dark));
  const arms = [];
  for (const x of [-0.26, 0.26]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.96, 0);
    pivot.rotation.x = -1.05;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.36, 6), hoodie);
    arm.position.y = -0.18;
    pivot.add(arm);
    group.add(pivot);
    arms.push(pivot);
  }
  return { group, anim: { legs, arms, body, head, hairCap } };
}

function buildTrain() {
  const group = new THREE.Group();
  const red = material('trainRed', '#b9543f', { roughness: 0.65, metalness: 0.12 });
  const redDark = material('trainRedDark', '#8f3c2d', { roughness: 0.7 });
  const cream = material('trainCream', '#efe2c4', { roughness: 0.75 });
  const steel = material('trainSteel', '#4f5d68', { roughness: 0.55, metalness: 0.3 });
  const glass = material('trainGlass', '#5f8ba3', { roughness: 0.25, metalness: 0.2, emissive: '#183340', emissiveIntensity: 0.3 });
  const lamp = material('trainLamp', '#ffe6a6', { emissive: '#ffb62e', emissiveIntensity: 2, toneMapped: false });

  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 1.05), red);
  bodyMesh.position.y = 0.52;
  group.add(bodyMesh);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.08, 1.06), cream);
  stripe.position.y = 0.39;
  group.add(stripe);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.34), redDark);
  cab.position.set(0, 0.78, 0.3);
  group.add(cab);
  const cabWindow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.03), glass);
  cabWindow.position.set(0, 0.82, 0.48);
  group.add(cabWindow);
  const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lamp);
  headlight.position.set(0, 0.48, 0.54);
  group.add(headlight);

  const steelGeometry = mergeParts([
    { geometry: new THREE.BoxGeometry(0.58, 0.06, 1.1), position: [0, 0.92, 0] },
    { geometry: new THREE.CylinderGeometry(0.065, 0.085, 0.28, 8), position: [0, 0.98, 0.1] },
    { geometry: new THREE.BoxGeometry(0.5, 0.13, 0.1), position: [0, 0.25, 0.55] },
  ]);
  group.add(new THREE.Mesh(steelGeometry, steel));

  const wheels = [];
  const wheelGeometry = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10);
  wheelGeometry.rotateZ(Math.PI / 2);
  for (const z of [-0.33, 0.3]) {
    const pair = mergeParts([
      { geometry: wheelGeometry, position: [-0.3, 0, 0] },
      { geometry: wheelGeometry, position: [0.3, 0, 0] },
    ]);
    const axle = new THREE.Mesh(pair, steel);
    axle.position.set(0, 0.24, z);
    group.add(axle);
    wheels.push(axle);
  }

  return { group, anim: { wheels } };
}

function buildDelivery() {
  const group = new THREE.Group();
  const yellow = material('deliveryYellow', '#d9a33c', { roughness: 0.7, metalness: 0.08 });
  const blue = material('deliveryBlue', '#3d7ea6', { roughness: 0.72 });
  const tire = material('deliveryTire', '#30383e', { roughness: 0.9 });
  const skin = material('deliverySkin', '#e8c29b', { roughness: 0.9 });
  const jacket = material('deliveryJacket', '#5a7791', { roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.72), yellow);
  body.position.y = 0.48;
  group.add(body);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.36), blue);
  box.position.set(0, 0.72, -0.23);
  group.add(box);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 6), tire);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.84, 0.28);
  group.add(handle);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.04), tire);
  front.position.set(0, 0.66, 0.34);
  group.add(front);

  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.25, 3, 7), jacket);
  rider.position.set(0, 0.92, 0.02);
  group.add(rider);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 7), skin);
  head.position.set(0, 1.2, 0.04);
  group.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), yellow);
  helmet.position.set(0, 1.21, 0.04);
  group.add(helmet);

  const wheelGeometry = new THREE.CylinderGeometry(0.14, 0.14, 0.07, 10);
  wheelGeometry.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const z of [-0.3, 0.3]) {
    const wheel = new THREE.Mesh(wheelGeometry, tire);
    wheel.position.set(0, 0.22, z);
    group.add(wheel);
    wheels.push(wheel);
  }
  return { group, anim: { wheels } };
}

function buildPaper() {
  const group = new THREE.Group();
  const paper = material('paper', '#f2ecde', { roughness: 0.95 });
  const paperShade = material('paperShade', '#ded5c2', { roughness: 0.95 });
  const ink = material('ink', '#425b6d', { roughness: 0.9 });
  const cover = material('paperCover', '#b95242', { roughness: 0.85 });
  const dark = material('paperDark', '#2f3b44');

  const stack = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.13, 0.56),
      i === 3 ? cover : i % 2 === 0 ? paper : paperShade,
    );
    sheet.position.set((i % 2 ? 0.025 : -0.02), 0.12 + i * 0.14, (i % 2 ? -0.02 : 0.015));
    sheet.rotation.y = (i - 1.5) * 0.04;
    stack.add(sheet);
  }
  group.add(stack);

  const lineGeometry = mergeParts(Array.from({ length: 5 }, (_, i) => ({
    geometry: new THREE.BoxGeometry(0.42, 0.025, 0.012),
    position: [0, 0.18 + i * 0.1, 0.292],
  })));
  group.add(new THREE.Mesh(lineGeometry, ink));

  const faceParts = [];
  for (const x of [-0.1, 0.1]) {
    faceParts.push({
      geometry: new THREE.SphereGeometry(0.026, 6, 5),
      position: [x, 0.7, 0.295],
    });
  }
  faceParts.push({
    geometry: new THREE.BoxGeometry(0.14, 0.022, 0.012),
    position: [0, 0.62, 0.295],
  });
  group.add(new THREE.Mesh(mergeParts(faceParts), dark));

  const topSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.4), paperSheetMaterial);
  topSheet.rotation.x = -Math.PI / 2 + 0.2;
  topSheet.position.set(0, 0.85, 0.16);
  group.add(topSheet);

  group.scale.setScalar(0.9);
  return { group, anim: { stack, topSheet } };
}

function buildSmog() {
  const group = new THREE.Group();
  const light = material('smogLight', '#9aa7ad', { roughness: 1, flatShading: true });
  const dark = material('smogDark', '#77858c', { roughness: 1, flatShading: true });
  const mouthMaterial = material('smogMouth', '#3c4a50');

  const puffGeo = new THREE.IcosahedronGeometry(1, 0);
  const lightGeometry = mergeParts([
    { geometry: puffGeo, position: [0, 1.05, 0], scale: [0.46, 0.46, 0.46] },
    { geometry: puffGeo, position: [0.12, 1.25, 0.1], scale: [0.28, 0.28, 0.28] },
    { geometry: puffGeo, position: [-0.15, 1.17, -0.16], scale: [0.3, 0.3, 0.3] },
  ]);
  group.add(new THREE.Mesh(lightGeometry, light));
  const darkGeometry = mergeParts([
    { geometry: puffGeo, position: [0.4, 0.97, 0.08], scale: [0.32, 0.32, 0.32] },
    { geometry: puffGeo, position: [-0.4, 0.99, -0.02], scale: [0.34, 0.34, 0.34] },
  ]);
  group.add(new THREE.Mesh(darkGeometry, dark));

  const eyeGeometry = mergeParts([-0.16, 0.16].map((x) => ({
    geometry: new THREE.SphereGeometry(0.065, 8, 6),
    position: [x, 1.03, 0.39],
  })));
  group.add(new THREE.Mesh(eyeGeometry, smogEyeMaterial));
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.02), mouthMaterial);
  mouth.position.set(0, 0.92, 0.44);
  group.add(mouth);

  return { group, anim: { eyeMat: smogEyeMaterial } };
}

function buildBoss() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#553a72',
    roughness: 0.7,
    metalness: 0.1,
    flatShading: true,
    emissive: '#2a123d',
    emissiveIntensity: 0.4,
  });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), bodyMat);
  body.position.y = 1.55;
  body.scale.set(1.05, 1.25, 0.95);
  group.add(body);

  const shoulderMat = material('bossShoulder', '#3c2950', { flatShading: true, roughness: 0.8 });
  const shoulderParts = [];
  for (const x of [-0.8, 0.8]) {
    shoulderParts.push({
      geometry: new THREE.IcosahedronGeometry(0.35, 0),
      position: [x, 1.85, 0],
    });
    shoulderParts.push({
      geometry: new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6),
      position: [x * 1.15, 1.38, 0.05],
      rotation: [0, 0, x > 0 ? -0.45 : 0.45],
    });
  }
  group.add(new THREE.Mesh(mergeParts(shoulderParts), shoulderMat));

  const crownMat = material('bossCrown', '#c9a352', {
    metalness: 0.45,
    roughness: 0.45,
    emissive: '#5a3c0a',
    emissiveIntensity: 0.4,
  });
  const crown = new THREE.Group();
  crown.position.y = 2.52;
  const crownParts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    crownParts.push({
      geometry: new THREE.ConeGeometry(0.11, 0.42, 5),
      position: [Math.cos(a) * 0.4, 0.15, Math.sin(a) * 0.4],
      rotation: [-Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3],
    });
  }
  crown.add(new THREE.Mesh(mergeParts(crownParts), crownMat));
  group.add(crown);

  const eyeGeometry = mergeParts([-0.27, 0.27].map((x) => ({
    geometry: new THREE.SphereGeometry(0.115, 10, 8),
    position: [x, 1.75, 0.76],
  })));
  group.add(new THREE.Mesh(eyeGeometry, bossEyeMaterial));

  const browMat = material('bossBrow', '#24132f');
  const browGeometry = mergeParts([-0.29, 0.29].map((x) => ({
    geometry: new THREE.BoxGeometry(0.3, 0.07, 0.06),
    position: [x, 1.93, 0.72],
    rotation: [0, 0, x > 0 ? -0.35 : 0.35],
  })));
  group.add(new THREE.Mesh(browGeometry, browMat));

  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28), bossClockMaterial);
  clock.position.set(0, 1.32, 0.88);
  group.add(clock);

  const papers = new THREE.Group();
  papers.position.y = 1.6;
  const paperParts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    paperParts.push({
      geometry: new THREE.PlaneGeometry(0.38, 0.5),
      position: [Math.cos(a) * 1.25, Math.sin(a * 2) * 0.4, Math.sin(a) * 1.25],
      rotation: [0.2, -a, 0.15],
    });
  }
  papers.add(new THREE.Mesh(mergeParts(paperParts), paperSheetMaterial));
  group.add(papers);

  return { group, anim: { papers, crown, eyeMat: bossEyeMaterial, body } };
}

function buildBike() {
  const group = new THREE.Group();
  const frame = material('bikeFrame', '#5f9e7a', { roughness: 0.6, metalness: 0.2 });
  const tire = material('bikeTire', '#2f373b', { roughness: 0.9 });
  const seat = material('bikeSeat', '#2f4747', { roughness: 0.9 });
  const shirt = material('bikeShirt', '#d9b35c', { roughness: 0.86 });
  const skin = material('bikeSkin', '#e6c19a', { roughness: 0.9 });
  const dark = material('bikeDark', '#31444a', { roughness: 0.8 });
  const wheels = [];
  for (const z of [-0.38, 0.38]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14), tire);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0.23, z);
    group.add(wheel);
    wheels.push(wheel);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.74), frame);
  bar.position.set(0, 0.4, 0);
  group.add(bar);
  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.38, 6), dark);
  seatPost.position.set(0, 0.56, -0.18);
  group.add(seatPost);
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.26), seat);
  saddle.position.set(0, 0.76, -0.18);
  group.add(saddle);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.04), dark);
  handle.position.set(0, 0.7, 0.33);
  group.add(handle);
  const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.25, 3, 7), shirt);
  rider.position.set(0, 0.88, -0.02);
  group.add(rider);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 7), skin);
  head.position.set(0, 1.22, -0.02);
  group.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), dark);
  cap.position.set(0, 1.27, -0.02);
  group.add(cap);
  return { group, anim: { wheels } };
}

function buildPlagiarism() {
  const base = buildPaper();
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#e26555',
    emissive: '#b3312b',
    emissiveIntensity: 0.8,
    roughness: 0.4,
    toneMapped: false,
  });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), eyeMat);
  eye.position.set(0, 0.88, 0.31);
  base.group.add(eye);
  const stamp = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.025, 5, 16),
    new THREE.MeshBasicMaterial({ color: '#e26555', toneMapped: false }),
  );
  stamp.rotation.x = Math.PI / 2;
  stamp.position.set(0, 0.96, 0.31);
  base.group.add(stamp);
  base.anim.eye = eye;
  base.anim.eyeMat = eyeMat;
  base.anim.stamp = stamp;
  return base;
}

function buildDrone() {
  const group = new THREE.Group();
  const shell = material('droneShell', '#4f7f92', { roughness: 0.5, metalness: 0.25 });
  const dark = material('droneDark', '#24313a', { roughness: 0.7 });
  const rotor = material('droneRotor', '#b8d8df', { roughness: 0.4, metalness: 0.3 });
  const lens = new THREE.MeshStandardMaterial({
    color: '#8ef0c3',
    emissive: '#37a87d',
    emissiveIntensity: 1.2,
    toneMapped: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), shell);
  body.position.y = 0.72;
  group.add(body);
  const rotors = [];
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), dark);
    arm.position.set(x * 0.65, 0.8, z * 0.65);
    group.add(arm);
    const hub = new THREE.Group();
    hub.position.set(x, 0.86, z);
    for (let i = 0; i < 2; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.05), rotor);
      blade.rotation.y = i * Math.PI / 2;
      hub.add(blade);
    }
    group.add(hub);
    rotors.push(hub);
  }
  const camera = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), dark);
  camera.position.set(0, 0.6, 0.2);
  group.add(camera);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), lens);
  eye.position.set(0, 0.6, 0.285);
  group.add(eye);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.26), material('droneParcel', '#d9a33c', { roughness: 0.8 }));
  parcel.position.set(0, 0.48, -0.02);
  group.add(parcel);
  return { group, anim: { rotors } };
}

function buildMedic() {
  const group = new THREE.Group();
  const white = material('medicWhite', '#f1eee4', { roughness: 0.7 });
  const red = material('medicRed', '#c84b47', { roughness: 0.55 });
  const dark = material('medicDark', '#31414b', { roughness: 0.7 });
  const glass = material('medicGlass', '#89b9c8', { roughness: 0.28, metalness: 0.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.52, 1.35), white);
  body.position.y = 0.56;
  group.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.34, 0.5), white);
  cabin.position.set(0, 0.92, 0.5);
  group.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.03), glass);
  windshield.position.set(0, 0.94, 0.77);
  group.add(windshield);
  const crossA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.03), red);
  crossA.position.set(0, 0.55, 0.69);
  const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.03), red);
  crossB.position.set(0, 0.55, 0.69);
  group.add(crossA, crossB);
  const lights = [];
  for (const [x, color] of [[-0.22, '#e65b57'], [0.22, '#6fc4d8']]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.09, 0.1),
      material('medicLight' + x, color, { emissive: color, emissiveIntensity: 1.1, toneMapped: false }),
    );
    light.position.set(x, 1.05, 0.47);
    group.add(light);
    lights.push(light);
  }
  for (const z of [-0.42, 0.44]) {
    for (const x of [-0.47, 0.47]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.28, z);
      group.add(wheel);
    }
  }
  return { group, anim: { lights } };
}

function buildJammer() {
  const group = new THREE.Group();
  const bodyMat = material('jamBody', '#4d4370', { roughness: 0.72, metalness: 0.08 });
  const darkMat = material('jamDark', '#29233f', { roughness: 0.8 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#c9a7ff',
    emissive: '#8a5cff',
    emissiveIntensity: 1.6,
    toneMapped: false,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.38), darkMat);
  base.position.y = 0.27;
  group.add(base);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.34), bodyMat);
  shell.position.y = 0.5;
  group.add(shell);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), glowMat);
  screen.position.set(0, 0.52, 0.172);
  group.add(screen);
  const lights = [];
  for (const x of [-0.18, 0.18]) {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 5), darkMat);
    antenna.position.set(x, 0.9, 0);
    antenna.rotation.z = x > 0 ? -0.3 : 0.3;
    group.add(antenna);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glowMat);
    tip.position.set(x + (x > 0 ? -0.15 : 0.15), 1.15, 0);
    group.add(tip);
    lights.push(tip);
  }
  for (const x of [-0.2, 0, 0.2]) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), glowMat);
    led.position.set(x, 0.37, 0.2);
    group.add(led);
  }
  for (const x of [-0.22, 0.22]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), darkMat);
    foot.position.set(x, 0.18, 0);
    group.add(foot);
  }
  return { group, anim: { lights } };
}

function buildSpeaker() {
  const group = new THREE.Group();
  const poleMat = material('speakerPole', '#5e6b78', { roughness: 0.55, metalness: 0.35 });
  const bodyMat = material('speakerBody', '#c98a48', { roughness: 0.7 });
  const darkMat = material('speakerDark', '#3a3330', { roughness: 0.8 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#ffd79a',
    emissive: '#ff9c3a',
    emissiveIntensity: 1.3,
    toneMapped: false,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.12, 10), darkMat);
  base.position.y = 0.26;
  group.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 6), poleMat);
  pole.position.y = 0.75;
  group.add(pole);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.32), bodyMat);
  body.position.y = 1.24;
  group.add(body);
  const lights = [];
  for (const x of [-0.16, 0.16]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 10, 1, true), darkMat);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(x, 1.24, 0.3);
    group.add(horn);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), glowMat);
    cap.position.set(x, 1.24, 0.48);
    group.add(cap);
    lights.push(cap);
  }
  return { group, anim: { lights } };
}

function buildCard() {
  const group = new THREE.Group();
  const cardMat = material('cardBody', '#f2d27a', { roughness: 0.55, metalness: 0.15 });
  const stripeMat = material('cardStripe', '#234a6b', { roughness: 0.6 });
  const darkMat = material('cardDark', '#2c3742', { roughness: 0.7 });
  const chipMat = material('cardChip', '#e8b64c', { roughness: 0.35, metalness: 0.45 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.04), cardMat);
  body.position.y = 0.78;
  group.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.045), stripeMat);
  stripe.position.set(0, 0.6, 0.01);
  group.add(stripe);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.05), chipMat);
  chip.position.set(-0.08, 0.82, 0.015);
  group.add(chip);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.15), darkMat);
  photo.position.set(0.1, 0.88, 0.026);
  group.add(photo);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.05), darkMat);
  line.position.set(0, 0.7, 0.015);
  group.add(line);
  group.rotation.z = 0.12;
  return { group, anim: {} };
}

function buildUmbrella() {
  const group = new THREE.Group();
  const canopyMat = material('umbrellaCanopy', '#7f9bd6', { roughness: 0.6, metalness: 0.08 });
  const poleMat = material('umbrellaPole', '#4b4f63', { roughness: 0.55, metalness: 0.3 });
  const bodyMat = material('umbrellaBody', '#3f587a', { roughness: 0.85 });
  const skinMat = material('umbrellaSkin', '#e8c9a8', { roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 4, 8), bodyMat);
  body.position.y = 0.55;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skinMat);
  head.position.y = 0.92;
  group.add(head);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), poleMat);
  pole.position.set(0, 1.12, 0.05);
  group.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.26, 12, 1, true), canopyMat);
  canopy.position.set(0, 1.45, 0.05);
  group.add(canopy);
  for (const angle of [-0.9, 0, 0.9]) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), poleMat);
    rib.position.set(Math.sin(angle) * 0.22, 1.36, 0.05 + Math.cos(angle) * 0.22);
    rib.rotation.z = angle * 0.55;
    group.add(rib);
  }
  return { group, anim: {} };
}

function buildParcel() {
  const group = new THREE.Group();
  const boxMat = material('parcelBox', '#c3905c', { roughness: 0.9 });
  const boxDark = material('parcelBoxDark', '#a9784b', { roughness: 0.92 });
  const tapeMat = material('parcelTape', '#e8d8b8', { roughness: 0.7 });
  const labelMat = material('parcelLabel', '#f5efe2', { roughness: 0.8 });
  const boxes = [
    { w: 0.62, h: 0.34, d: 0.52, x: 0, y: 0.45, mat: boxMat },
    { w: 0.5, h: 0.28, d: 0.42, x: -0.05, y: 0.76, mat: boxDark },
    { w: 0.36, h: 0.22, d: 0.32, x: 0.08, y: 1.0, mat: boxMat },
  ];
  for (const box of boxes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), box.mat);
    mesh.position.set(box.x, box.y, 0);
    group.add(mesh);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(box.w * 0.16, box.h + 0.01, box.d + 0.01), tapeMat);
    tape.position.set(box.x, box.y, 0);
    group.add(tape);
  }
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.12), labelMat);
  label.position.set(-0.05, 0.78, 0.215);
  group.add(label);
  return { group, anim: {} };
}

function buildExamBell() {
  const group = new THREE.Group();
  const poleMat = material('examPole', '#4c5566', { roughness: 0.55, metalness: 0.3 });
  const bellMat = material('examBell', '#d4a64a', { roughness: 0.4, metalness: 0.35 });
  const darkMat = material('examDark', '#2c3742', { roughness: 0.75 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 6), poleMat);
  pole.position.y = 0.62;
  group.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 10), darkMat);
  base.position.y = 0.12;
  group.add(base);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 12, 1, true), bellMat);
  bell.position.y = 1.08;
  group.add(bell);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), darkMat);
  clapper.position.y = 0.94;
  group.add(clapper);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bellMat);
  top.position.y = 1.28;
  group.add(top);
  return { group, anim: {} };
}

function buildMorningWind() {
  const group = new THREE.Group();
  const windMat = material('windBody', '#8fd3c7', { roughness: 0.5, transparent: true, opacity: 0.55 });
  const leafMat = material('windLeaf', '#e8c96a', { roughness: 0.8 });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 18), windMat);
  ring1.rotation.x = Math.PI / 2;
  ring1.position.y = 0.55;
  group.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 16), windMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.9;
  group.add(ring2);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 8, 1, true), windMat);
  core.position.y = 0.65;
  group.add(core);
  const leaves = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.18), leafMat);
    leaf.position.set(Math.cos(i * 1.6) * 0.36, 0.5 + i * 0.14, Math.sin(i * 1.6) * 0.36);
    leaves.add(leaf);
  }
  group.add(leaves);
  return { group, anim: { leaves } };
}

function buildWardServer() {
  const group = new THREE.Group();
  const rackMat = material('wardRack', '#3d4d5c', { roughness: 0.7, metalness: 0.15 });
  const panelMat = material('wardPanel', '#20303d', { roughness: 0.6 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#8fe3ff',
    emissive: '#3fb6e8',
    emissiveIntensity: 1.2,
    toneMapped: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.0, 0.4), rackMat);
  body.position.y = 0.68;
  group.add(body);
  for (let i = 0; i < 3; i++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.02), panelMat);
    panel.position.set(0, 0.4 + i * 0.27, 0.21);
    group.add(panel);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), glowMat);
    led.position.set(0.15, 0.44 + i * 0.27, 0.23);
    group.add(led);
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6), rackMat);
  top.position.y = 1.3;
  group.add(top);
  return { group, anim: {} };
}

function buildCampusBus() {
  const group = new THREE.Group();
  const bodyMat = material('busBody', '#e0b84e', { roughness: 0.55, metalness: 0.12 });
  const glassMat = material('busGlass', '#2e4d63', { roughness: 0.3, metalness: 0.2 });
  const wheelMat = material('busWheel', '#2c2f36', { roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.66, 0.68), bodyMat);
  body.position.y = 0.62;
  group.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.6), bodyMat);
  roof.position.y = 0.98;
  group.add(roof);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.5), glassMat);
  windshield.position.set(0.66, 0.72, 0);
  group.add(windshield);
  for (const z of [-0.36, 0.36]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.02), glassMat);
    sideGlass.position.set(0, 0.72, z);
    group.add(sideGlass);
  }
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.38, 0.38]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.22, z);
      group.add(wheel);
    }
  }
  return { group, anim: {} };
}

function buildPowerBank() {
  const group = new THREE.Group();
  const shellMat = material('powerbankShell', '#63c9b4', { roughness: 0.5, metalness: 0.15 });
  const darkMat = material('powerbankDark', '#22343a', { roughness: 0.7 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#bdf7ea',
    emissive: '#4de0c8',
    emissiveIntensity: 1.1,
    toneMapped: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.16), shellMat);
  body.position.y = 0.5;
  group.add(body);
  for (const y of [0.34, 0.5, 0.66]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.18), darkMat);
    slot.position.y = y;
    group.add(slot);
  }
  const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.2), glowMat);
  bolt.position.set(0, 0.52, 0.09);
  group.add(bolt);
  const cable = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 5, 10, Math.PI), darkMat);
  cable.position.set(0.22, 0.56, 0);
  cable.rotation.y = Math.PI / 2;
  group.add(cable);
  return { group, anim: {} };
}

const TIP_ENEMIES = new Set(['medic', 'jammer', 'speaker', 'card', 'umbrella', 'bell', 'wind', 'ward']);

const builders = {
  late: buildLateStudent,
  early: buildEarlyZombie,
  delivery: buildDelivery,
  bike: buildBike,
  plagiarism: buildPlagiarism,
  drone: buildDrone,
  medic: buildMedic,
  jammer: buildJammer,
  card: buildCard,
  umbrella: buildUmbrella,
  parcel: buildParcel,
  bell: buildExamBell,
  wind: buildMorningWind,
  ward: buildWardServer,
  bus: buildCampusBus,
  powerbank: buildPowerBank,
  speaker: buildSpeaker,
  graduation: buildBoss,
  delayTrain: buildTrain,
  train: buildTrain,
  paper: buildPaper,
  smog: buildSmog,
  boss: buildBoss,
};

function getModel(typeId) {
  return builders[typeId]();
}

// ------------------------------------------------------------------- enemy
export class Enemy {
  constructor(game, typeId, { hpMul = 1 } = {}) {
    this.game = game;
    this.typeId = typeId;
    this.type = ENEMY_TYPES[typeId];
    this.maxHp = Math.max(1, Math.round(this.type.hp * hpMul));
    this.hp = this.maxHp;
    this.alive = true;
    this.leaked = false;
    this.speed = this.type.speed;
    this.progress = -0.35 - Math.random() * 0.5;
    this.t = 0;
    this.offset = this.type.boss ? 0 : (Math.random() - 0.5) * 0.66;
    this.slowFactor = 0;
    this.slowTimer = 0;
    this.hitFlash = 0;
    this.markTimer = 0;
    this.blockedBy = null;
    this.stunTimer = 0;
    this.heroAttackTimer = 0.4 + Math.random() * 0.4;
    this.heroAttackInterval = this.type.boss ? 1.5 : 1.2;
    this.healTimer = 1 + Math.random() * (this.type.healInterval || 2);
    this.heroDamage = this.type.boss
      ? 42
      : Math.max(8, Math.round(10 + (this.type.coreDamage || 1) * 4 + (this.game.waveIndex || 0) * 1.8));
    this.bossPhase = 1;
    this.bossArmor = 0;
    this.abilityTimer = 5.5 + Math.random() * 2;
    this.abilityInterval = 8.5;
    this.abilityTelegraph = false;
    this.phase = Math.random() * Math.PI * 2;
    this.walk = Math.random() * Math.PI * 2;
    this.hover = this.type.flying ? 0.55 : this.type.boss ? 0.18 : 0;
    this.position = new THREE.Vector3();
    if (typeId === 'medic' && !this.game.medicHintShown) {
      this.game.medicHintShown = true;
      this.game.ui?.toast('补给车正在治疗 · 优先集火', 'warn');
    }
    if (typeId === 'jammer' && !this.game.jammerHintShown) {
      this.game.jammerHintShown = true;
      this.game.ui?.toast('断网路由正在干扰塔攻速 · 优先击破', 'warn');
    }
    if (typeId === 'speaker' && !this.game.speakerHintShown) {
      this.game.speakerHintShown = true;
      this.game.ui?.toast('校园广播正在加速敌人 · 优先击破', 'warn');
    }
    if (typeId === 'card' && !this.game.cardHintShown) {
      this.game.cardHintShown = true;
      this.game.ui?.toast('校园卡会闪避 · 用减速或标记破解', 'warn');
    }
    if (typeId === 'umbrella' && !this.game.umbrellaHintShown) {
      this.game.umbrellaHintShown = true;
      this.game.ui?.toast('雨伞精抗减速 · 用直接伤害压制', 'warn');
    }
    if (typeId === 'bell' && !this.game.bellHintShown) {
      this.game.bellHintShown = true;
      this.game.ui?.toast('考试铃会震停附近防御塔 · 优先击破', 'warn');
    }
    if (typeId === 'wind' && !this.game.windHintShown) {
      this.game.windHintShown = true;
      this.game.ui?.toast('晨跑风会越跑越快 · 尽早拦截', 'warn');
    }
    if (typeId === 'ward' && !this.game.wardHintShown) {
      this.game.wardHintShown = true;
      this.game.ui?.toast('选课系统正在减伤周围敌人 · 优先击破', 'warn');
    }
    if (!this.game.tutorial && !TIP_ENEMIES.has(typeId) && !this.type.boss) {
      if (!this.game.seenEnemyTypes) this.game.seenEnemyTypes = new Set();
      if (!this.game.seenEnemyTypes.has(typeId)) {
        this.game.seenEnemyTypes.add(typeId);
        this.game.ui?.toast(`新敌人 · ${this.type.name}：${this.type.blurb}`, 'info');
      }
    }

    this.container = new THREE.Group();
    const model = getModel(typeId);
    this.model = model.group;
    this.anim = model.anim;
    const visualScale = {
      late: 1.22,
      early: 1.2,
      delivery: 1.1,
      train: 1.15,
      delayTrain: 2.1,
      paper: 1.15,
      bike: 1.15,
      plagiarism: 1.35,
      drone: 1.2,
      medic: 1.15,
      smog: 1.2,
      boss: 1.18,
      graduation: 1.3,
    }[typeId] || 1;
    this.model.scale.multiplyScalar(visualScale);
    this.modelBaseScale = this.model.scale.x;
    this.model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = false;
        object.receiveShadow = false;
      }
    });
    this.container.add(this.model);
    game.scene.add(this.container);
    this.container.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(this.model);
    this.barY = Math.max(bounds.max.y + 0.3, 1.3);

    this.buildHpBar();
    this.buildStatusBadges();
    this.buildSlowRing();
    if (this.type.jamAura) this.buildJamRing();
    if (this.type.hasteAura) this.buildHasteRing();
    this.buildBlobShadow();
    if (this.game.levelModifier === 'signalDispatch') this.buildMarkRing();
    if (this.type.shield) this.buildShield();
    if (this.type.boss) {
      this.buildBossLabel();
      this.buildBossCastBar();
    }
    this.syncPosition();
    if (this.type.boss) {
      this.hpBar.visible = true;
    }
  }

  buildHpBar() {
    const width = this.type.boss || this.typeId === 'plagiarism' ? 2.5 : 1.02;
    this.barWidth = width;
    this.hpCanvas = document.createElement('canvas');
    this.hpCanvas.width = 256;
    this.hpCanvas.height = 32;
    this.hpCtx = this.hpCanvas.getContext('2d');
    this.hpTexture = new THREE.CanvasTexture(this.hpCanvas);
    this.hpTexture.colorSpace = THREE.SRGBColorSpace;
    this.hpBarMaterial = new THREE.SpriteMaterial({
      map: this.hpTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.hpBar = new THREE.Sprite(this.hpBarMaterial);
    this.hpBar.center.set(0.5, 0.5);
    this.hpBar.scale.set(width, this.type.boss ? 0.22 : 0.14, 1);
    this.hpBar.position.y = this.type.boss ? this.barY + 0.12 : this.barY;
    this.hpBar.renderOrder = 20;
    this.hpBar.visible = false;
    this.container.add(this.hpBar);
    this.refreshHpBar();
  }

  buildStatusBadges() {
    this.statusCanvas = document.createElement('canvas');
    this.statusCanvas.width = 160;
    this.statusCanvas.height = 36;
    this.statusCtx = this.statusCanvas.getContext('2d');
    this.statusTexture = new THREE.CanvasTexture(this.statusCanvas);
    this.statusTexture.colorSpace = THREE.SRGBColorSpace;
    this.statusMaterial = new THREE.SpriteMaterial({
      map: this.statusTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.statusBar = new THREE.Sprite(this.statusMaterial);
    this.statusBar.center.set(0.5, 0.5);
    this.statusBar.scale.set(this.type.boss ? 1.45 : 0.92, this.type.boss ? 0.32 : 0.21, 1);
    this.statusBar.position.y = this.barY + (this.type.boss ? 0.26 : 0.18);
    this.statusBar.renderOrder = 21;
    this.statusBar.visible = false;
    this.container.add(this.statusBar);
    this.statusKey = '';
  }

  refreshStatusBadges() {
    if (!this.statusCtx) return;
    const ctx = this.statusCtx;
    const w = this.statusCanvas.width;
    const h = this.statusCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const states = [
      { on: this.slowTimer > 0, color: '#7fd6f2', icon: 'slow' },
      { on: this.markTimer > 0, color: '#f4d27c', icon: 'mark' },
      { on: this.stunTimer > 0, color: '#b8a6e8', icon: 'stun' },
      { on: Boolean(this.type.shield) && this.slowTimer <= 0, color: '#78c6e8', icon: 'shield' },
    ].filter((state) => state.on);
    const size = 30;
    const gap = 5;
    const total = states.length * size + Math.max(0, states.length - 1) * gap;
    let x = (w - total) / 2;
    for (const state of states) {
      ctx.save();
      ctx.translate(x + size / 2, h / 2);
      ctx.fillStyle = 'rgba(7, 20, 31, 0.9)';
      ctx.strokeStyle = state.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = state.color;
      ctx.fillStyle = state.color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      if (state.icon === 'slow') {
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
          ctx.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (state.icon === 'mark') {
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-10, 0); ctx.lineTo(-6, 0);
        ctx.moveTo(6, 0); ctx.lineTo(10, 0);
        ctx.moveTo(0, -10); ctx.lineTo(0, -6);
        ctx.moveTo(0, 6); ctx.lineTo(0, 10);
        ctx.stroke();
      } else if (state.icon === 'stun') {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 4;
          const r = i % 2 === 0 ? 9 : 3.5;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, -5);
        ctx.lineTo(7, 4);
        ctx.lineTo(0, 10);
        ctx.lineTo(-7, 4);
        ctx.lineTo(-8, -5);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 6); ctx.lineTo(0, -3);
        ctx.stroke();
      }
      ctx.restore();
      x += size + gap;
    }
    this.statusTexture.needsUpdate = true;
    this.statusBar.visible = states.length > 0;
  }

  buildSlowRing() {
    this.slowMat = new THREE.MeshBasicMaterial({
      color: '#7fd6f2',
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 24), this.slowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045 - this.hover;
    ring.scale.setScalar(Math.max(0.8, this.type.radius / 0.45));
    ring.visible = false;
    this.slowRing = ring;
    this.container.add(ring);
  }

  buildHasteRing() {
    this.hasteMat = new THREE.MeshBasicMaterial({
      color: '#ffb45c',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const radius = this.type.hasteAura || 3.8;
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.12, radius, 48), this.hasteMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04 - this.hover;
    ring.renderOrder = 2;
    this.hasteRing = ring;
    this.container.add(ring);
  }

  buildJamRing() {
    this.jamMat = new THREE.MeshBasicMaterial({
      color: '#a78bfa',
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const radius = this.type.jamAura || 3.5;
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.12, radius, 48), this.jamMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04 - this.hover;
    ring.renderOrder = 2;
    this.jamRing = ring;
    this.container.add(ring);
  }

  buildMarkRing() {
    this.markMat = new THREE.MeshBasicMaterial({
      color: '#f4d27c',
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 22), this.markMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.055 - this.hover;
    ring.visible = false;
    this.markRing = ring;
    this.container.add(ring);
  }

  buildBlobShadow() {
    const blob = new THREE.Mesh(blobGeometry, blobMaterial);
    blob.scale.setScalar(this.type.radius * 2.5);
    blob.position.y = 0.035 - this.hover;
    blob.renderOrder = 1;
    this.container.add(blob);
  }

  buildShield() {
    const shield = new THREE.Mesh(shieldGeometry, shieldMaterial);
    shield.scale.setScalar(this.type.radius * 2.2);
    shield.position.y = this.type.height * 0.55;
    shield.renderOrder = 2;
    this.shieldMesh = shield;
    this.container.add(shield);
  }

  buildBossCastBar() {
    this.bossCastCanvas = document.createElement('canvas');
    this.bossCastCanvas.width = 192;
    this.bossCastCanvas.height = 28;
    this.bossCastCtx = this.bossCastCanvas.getContext('2d');
    this.bossCastTexture = new THREE.CanvasTexture(this.bossCastCanvas);
    this.bossCastTexture.colorSpace = THREE.SRGBColorSpace;
    this.bossCastMaterial = new THREE.SpriteMaterial({
      map: this.bossCastTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.bossCastBar = new THREE.Sprite(this.bossCastMaterial);
    this.bossCastBar.center.set(0.5, 0.5);
    this.bossCastBar.scale.set(1.55, 0.22, 1);
    this.bossCastBar.position.y = this.barY + 0.82;
    this.bossCastBar.renderOrder = 23;
    this.bossCastBar.visible = false;
    this.container.add(this.bossCastBar);
  }

  updateBossCastBar() {
    if (!this.bossCastBar) return;
    const active = this.alive && this.abilityTelegraph && this.abilityTimer > 0 && this.abilityTimer <= 1.15;
    if (!active) {
      this.bossCastBar.visible = false;
      return;
    }
    const pct = Math.max(0, Math.min(1, 1 - this.abilityTimer / 1.15));
    const ctx = this.bossCastCtx;
    const w = this.bossCastCanvas.width;
    const h = this.bossCastCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8, 20, 31, 0.92)';
    ctx.strokeStyle = 'rgba(232, 164, 214, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 164, 214, 0.9)';
    ctx.beginPath();
    ctx.roundRect(4, 4, (w - 8) * pct, h - 8, 4);
    ctx.fill();
    ctx.fillStyle = '#fff6fb';
    ctx.font = 'bold 12px "PingFang SC", "Noto Sans CJK SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('技能蓄力', w / 2, h / 2 + 0.5);
    this.bossCastTexture.needsUpdate = true;
    this.bossCastBar.visible = true;
  }

  buildBossLabel() {
    const material = this.typeId === 'graduation'
      ? graduationLabelMaterial
      : this.typeId === 'delayTrain'
        ? delayTrainLabelMaterial
        : bossLabelMaterial;
    const label = new THREE.Sprite(material);
    label.scale.set(1.9, 0.6, 1);
    label.position.y = this.barY + 0.45;
    label.renderOrder = 22;
    this.container.add(label);
  }

  syncPosition() {
    const curve = this.game.world.curve;
    const length = this.game.world.curveLength;
    this.t = clamp(this.progress / length, 0, 1);
    const point = curve.getPointAt(this.t);
    const tangent = curve.getTangentAt(this.t);
    const nx = -tangent.z;
    const nz = tangent.x;
    let x = point.x + nx * this.offset;
    let z = point.z + nz * this.offset;
    if (this.progress < 0) {
      x += tangent.x * this.progress;
      z += tangent.z * this.progress;
    }
    this.position.set(x, 0, z);
    this.container.position.set(x, this.hover, z);
    this.container.rotation.y = Math.atan2(tangent.x, tangent.z);
    this.slowRing.position.y = 0.045 - this.hover;
  }

  update(dt, elapsed) {
    if (!this.alive) return;
    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) this.slowFactor = 0;
    }
    if (this.markTimer > 0) this.markTimer = Math.max(0, this.markTimer - dt);
    const stunned = this.stunTimer > 0;
    if (stunned) this.stunTimer = Math.max(0, this.stunTimer - dt);
    let blocked = false;
    if (this.blockedBy && !stunned) {
      const hero = this.blockedBy;
      if (!hero || !hero.alive) {
        this.blockedBy = null;
      } else {
        const dx = hero.container.position.x - this.position.x;
        const dz = hero.container.position.z - this.position.z;
        if (Math.hypot(dx, dz) > 1.95) {
          this.blockedBy = null;
        } else {
          blocked = true;
          this.heroAttackTimer -= dt;
          if (this.heroAttackTimer <= 0) {
            this.heroAttackTimer = this.heroAttackInterval;
            hero.takeDamage(this.heroDamage);
            this.game.effects.burst(
              hero.container.position.clone().setY(1.0),
              '#e46f5a',
              3,
              { speed: 1.4, up: 1.1, life: 0.3, gravity: 3 },
            );
            this.game.sfx.hit();
          }
        }
      }
    }
    if (this.type.speedRamp) {
      this.speed = Math.min(this.type.speed * (this.type.maxSpeedMul || 1.8), this.speed + this.type.speedRamp * dt);
    }
    const speed = this.speed * (this.game.challengeModifier === 'broadcast' ? 1.1 : 1) * (1 - this.slowFactor) * (1 + (this.speedBonus || 0));
    if (!blocked && !stunned) this.progress += speed * dt;
    if (this.progress >= this.game.world.curveLength) {
      this.leak();
      return;
    }
    this.syncPosition();
    this.hitFlash = Math.max(0, this.hitFlash - dt * 8);
    this.model.scale.setScalar(this.modelBaseScale * (1 + this.hitFlash * 0.4));
    this.animate(dt, elapsed);
    if (this.typeId === 'medic') {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = this.type.healInterval || 2.2;
        let healed = false;
        for (const ally of this.game.enemies) {
          if (!ally.alive || ally === this || ally.hp >= ally.maxHp) continue;
          if (ally.position.distanceTo(this.position) > (this.type.healAura || 3.2)) continue;
          ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * (this.type.healPct || 0.035));
          ally.refreshHpBar();
          this.game.effects.beam(
            this.getAimPoint(new THREE.Vector3()),
            ally.getAimPoint(new THREE.Vector3()),
            '#8fe0b0',
            0.09,
          );
          healed = true;
        }
        if (healed) {
          this.game.effects.ring(this.getGroundPoint(new THREE.Vector3()), '#8fe0b0', 2.4, 0.5, 0.16, 0.7);
          this.game.ui?.floatText(this.getAimPoint(new THREE.Vector3()), '治疗', 'heal');
          this.game.sfx.heal();
        }
      }
    }

    if (this.type.boss) this.updateBossCastBar();
    const statusKey = `${this.slowTimer > 0}|${this.markTimer > 0}|${this.stunTimer > 0}|${Boolean(this.type.shield) && this.slowTimer <= 0}`;
    if (statusKey !== this.statusKey) {
      this.statusKey = statusKey;
      this.refreshStatusBadges();
    }
    this.slowRing.visible = this.slowTimer > 0;
    if (this.slowRing.visible) {
      this.slowMat.opacity = 0.4 + Math.sin(elapsed * 7 + this.phase) * 0.18;
    }
    if (this.type.stunAura) {
      this.auraTimer = (this.auraTimer ?? ((this.type.stunInterval || 6) * 0.5 + Math.random() * 2)) - dt;
      if (this.auraTimer <= 0) {
        this.auraTimer = this.type.stunInterval || 6;
        let hit = false;
        for (const tower of this.game.towers) {
          const distance = Math.hypot(tower.pad.x - this.position.x, tower.pad.z - this.position.z);
          if (distance <= this.type.stunAura) {
            tower.silencedFor = Math.max(tower.silencedFor, this.type.stunDur || 1.6);
            hit = true;
          }
        }
        if (hit) {
          this.game.effects.ring(this.getGroundPoint(new THREE.Vector3()), '#e8c15a', this.type.stunAura, 0.55, 0.18, 0.75);
        }
      }
    }
    this.hpBar.visible = this.hp < this.maxHp || this.type.boss;
    if (this.markRing) {
      this.markRing.visible = this.markTimer > 0;
      if (this.markRing.visible) {
        this.markMat.opacity = 0.45 + Math.sin(elapsed * 6 + this.phase) * 0.2;
        this.markRing.rotation.z += dt * 1.4;
      }
    }
    if (this.shieldMesh) {
      this.shieldMesh.visible = this.slowTimer <= 0;
      this.shieldMesh.rotation.y += dt * 0.7;
    }
  }

  animate(dt, elapsed) {
    const typeId = this.typeId;
    if (typeId === 'late' || typeId === 'early') {
      this.walk += dt * (5.5 + this.speed);
      const swing = Math.sin(this.walk);
      if (this.anim.legs) {
        this.anim.legs[0].rotation.x = swing * 0.55;
        this.anim.legs[1].rotation.x = -swing * 0.55;
      }
      if (this.anim.arms) {
        if (typeId === 'early') {
          this.anim.arms[0].rotation.x = -1.02 + swing * 0.12;
          this.anim.arms[1].rotation.x = -1.02 - swing * 0.12;
        } else {
          this.anim.arms[0].rotation.x = -swing * 0.4;
          this.anim.arms[1].rotation.x = swing * 0.4;
        }
      }
      this.model.position.y = Math.abs(Math.sin(this.walk)) * 0.035;
      this.model.rotation.z = swing * 0.025;
    } else if (typeId === 'train' || typeId === 'delayTrain') {
      this.walk += dt * 12;
      for (const wheel of this.anim.wheels || []) wheel.rotation.x += dt * 9;
      this.model.position.y = Math.sin(this.walk) * 0.012;
      this.model.rotation.z = Math.sin(this.walk * 0.6) * 0.012;
    } else if (typeId === 'delivery') {
      this.walk += dt * 13;
      for (const wheel of this.anim.wheels || []) wheel.rotation.x += dt * 12;
      this.model.position.y = Math.sin(this.walk) * 0.015;
      this.model.rotation.z = Math.sin(this.walk * 0.5) * 0.015;
    } else if (typeId === 'paper') {
      this.model.rotation.z = Math.sin(elapsed * 2.1 + this.phase) * 0.055;
      if (this.anim.stack) this.anim.stack.rotation.y = Math.sin(elapsed * 1.3 + this.phase) * 0.05;
      if (this.anim.topSheet) {
        this.anim.topSheet.rotation.z = Math.sin(elapsed * 3 + this.phase) * 0.4;
        this.anim.topSheet.position.y = 0.86 + Math.sin(elapsed * 2.4 + this.phase) * 0.05;
      }
    } else if (typeId === 'bike') {
      this.walk += dt * 11;
      for (const wheel of this.anim.wheels || []) wheel.rotation.x += dt * 8;
      this.model.position.y = Math.sin(this.walk) * 0.018;
    } else if (typeId === 'plagiarism') {
      this.model.position.y = Math.sin(elapsed * 1.8 + this.phase) * 0.04;
      if (this.anim.eyeMat) this.anim.eyeMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 4) * 0.35;
      if (this.anim.stamp) this.anim.stamp.rotation.z += dt * 1.2;
    } else if (typeId === 'drone') {
      this.walk += dt * 10;
      for (const rotor of this.anim.rotors || []) rotor.rotation.y += dt * 28;
      this.model.position.y = Math.sin(elapsed * 3 + this.phase) * 0.035;
      this.model.rotation.z = Math.sin(elapsed * 1.8 + this.phase) * 0.035;
    } else if (typeId === 'medic') {
      this.model.position.y = Math.sin(elapsed * 5 + this.phase) * 0.012;
      for (let i = 0; i < (this.anim.lights || []).length; i++) {
        const light = this.anim.lights[i];
        light.material.emissiveIntensity = 0.8 + Math.sin(elapsed * (7 + i * 2) + this.phase) * 0.45;
      }
    } else if (typeId === 'jammer') {
      this.walk += dt * 4;
      this.model.position.y = Math.sin(this.walk) * 0.03;
      for (const light of this.anim.lights || []) {
        light.material.emissiveIntensity = 1.1 + Math.sin(elapsed * 5 + this.phase) * 0.5;
      }
      if (this.jamMat) this.jamMat.opacity = 0.09 + Math.sin(elapsed * 3 + this.phase) * 0.04;
    } else if (typeId === 'powerbank') {
      this.walk += dt * 5;
      this.model.position.y = Math.sin(this.walk) * 0.035;
      this.model.rotation.z = Math.sin(elapsed * 3 + this.phase) * 0.08;
    } else if (typeId === 'bus') {
      this.walk += dt * 3;
      this.model.position.y = Math.sin(this.walk) * 0.015;
    } else if (typeId === 'ward') {
      this.walk += dt * 2;
      this.model.position.y = Math.sin(this.walk) * 0.02;
    } else if (typeId === 'wind') {
      this.walk += dt * 6;
      this.model.rotation.y += dt * 1.6;
      this.anim.leaves.rotation.y -= dt * 2.2;
    } else if (typeId === 'bell') {
      this.walk += dt * 2;
      this.model.position.y = Math.sin(this.walk) * 0.02;
    } else if (typeId === 'parcel') {
      this.walk += dt * 2.4;
      this.model.position.y = Math.sin(this.walk) * 0.02;
    } else if (typeId === 'umbrella') {
      this.walk += dt * 4;
      this.model.position.y = Math.sin(this.walk) * 0.025;
      this.model.rotation.y = Math.sin(elapsed * 1.2 + this.phase) * 0.08;
    } else if (typeId === 'card') {
      this.walk += dt * 3;
      this.model.position.y = Math.sin(this.walk) * 0.05;
      this.model.rotation.y = Math.sin(elapsed * 1.8 + this.phase) * 0.25;
    } else if (typeId === 'speaker') {
      for (const light of this.anim.lights || []) {
        light.material.emissiveIntensity = 1.0 + Math.sin(elapsed * 6 + this.phase) * 0.55;
      }
      if (this.hasteMat) this.hasteMat.opacity = 0.09 + Math.sin(elapsed * 2.6 + this.phase) * 0.04;
    } else if (typeId === 'smog') {
      this.model.rotation.y += dt * 0.25;
      this.model.position.y = Math.sin(elapsed * 1.4 + this.phase) * 0.06;
      if (this.anim.eyeMat) {
        this.anim.eyeMat.emissiveIntensity = 1.1 + Math.sin(elapsed * 3 + this.phase) * 0.3;
      }
    } else if (typeId === 'boss') {
      this.model.position.y = Math.sin(elapsed * 1.4) * 0.06;
      if (this.anim.papers) {
        this.anim.papers.rotation.y += dt * 0.45;
        this.anim.papers.rotation.x = Math.sin(elapsed * 0.6) * 0.1;
      }
      if (this.anim.eyeMat) {
        this.anim.eyeMat.emissiveIntensity = 1.5 + Math.sin(elapsed * 2.5) * 0.5;
      }
      if (this.anim.crown) this.anim.crown.rotation.y += dt * 0.16;
    }
  }

  takeDamage(amount, { slow = 0, slowDur = 0, source = null } = {}) {
    if (!this.alive) return false;
    this.lastDamageSource = source;
    if (this.type.evade && this.slowTimer <= 0 && this.markTimer <= 0 && Math.random() < this.type.evade) {
      this.game.ui?.floatText(this.getAimPoint(new THREE.Vector3()), '闪避', 'info');
      return false;
    }
    let armor = (this.type.armor || 0) + (this.bossArmor || 0);
    if (this.type.shield && this.slowTimer <= 0) armor = Math.max(armor, 0.5);
    armor = Math.min(0.75, armor);
    const markMultiplier = this.markTimer > 0 ? 1.25 : 1;
    const actual = Math.max(1, amount * markMultiplier * (1 - armor) * (this.wardFactor || 1));
    this.hp -= actual;
    this.hitFlash = 1;
    const appliedSlow = slow * (1 - (this.type.slowResist || 0));
    if (appliedSlow > 0 && slowDur > 0) {
      if (appliedSlow > this.slowFactor || this.slowTimer <= 0) {
        this.slowFactor = Math.max(this.slowFactor, appliedSlow);
      }
      this.slowTimer = Math.max(this.slowTimer, slowDur);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.game.killEnemy(this);
    } else if (this.type.boss) {
      this.game.checkBossPhase(this);
    }
    if (this.game.settings?.showDamageNumbers) {
      this.game.ui?.floatText(
        this.getAimPoint(new THREE.Vector3()),
        `-${Math.ceil(actual)}`,
        'damage',
      );
    }
    this.refreshHpBar();
    return true;
  }

  refreshHpBar() {
    if (!this.hpCtx) return;
    const ratio = clamp(this.hp / this.maxHp, 0, 1);
    const ctx = this.hpCtx;
    const w = this.hpCanvas.width;
    const h = this.hpCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const showNumber = this.type.boss || this.typeId === 'plagiarism';
    const barH = showNumber ? 22 : 20;
    const top = (h - barH) / 2;
    ctx.fillStyle = 'rgba(8, 20, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(0, top, w, barH, 7);
    ctx.fill();
    const color = ratio > 0.55 ? '#66cf87' : ratio > 0.28 ? '#f0c24f' : '#e26555';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(2, top + 2, Math.max(3, (w - 4) * ratio), barH - 4, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(0.75, top + 0.75, w - 1.5, barH - 1.5, 7);
    ctx.stroke();
    if (this.type.boss) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      for (const mark of [1 / 3, 2 / 3]) {
        const x = 2 + (w - 4) * mark;
        ctx.beginPath();
        ctx.moveTo(x, top + 3);
        ctx.lineTo(x, top + barH - 3);
        ctx.stroke();
      }
    }
    if (showNumber) {
      ctx.font = '700 14px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 2;
      ctx.fillText(`${Math.ceil(this.hp)} / ${Math.ceil(this.maxHp)}`, w / 2, top + barH / 2 + 0.5);
      ctx.shadowBlur = 0;
    }
    this.hpTexture.needsUpdate = true;
  }

  leak() {
    if (this.leaked) return;
    this.game.leakEnemy(this);
    this.alive = false;
    this.container.visible = false;
  }

  getAimPoint(target = new THREE.Vector3()) {
    return target.set(
      this.position.x,
      this.type.height * 0.62 + this.hover,
      this.position.z,
    );
  }

  getGroundPoint(target = new THREE.Vector3()) {
    return target.set(this.position.x, 0.055, this.position.z);
  }

  dispose() {
    this.game.scene.remove(this.container);
    this.hpTexture.dispose();
    this.hpBarMaterial.dispose();
    this.slowMat.dispose();
    this.slowRing.geometry.dispose();
    if (this.markMat) {
      this.markMat.dispose();
      this.markRing.geometry.dispose();
    }
    const disposed = new Set();
    this.model.traverse((object) => {
      if (!object.isMesh || !object.geometry) return;
      const id = object.geometry.uuid;
      if (disposed.has(id)) return;
      disposed.add(id);
      object.geometry.dispose();
    });
  }
}
