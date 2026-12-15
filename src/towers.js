import * as THREE from '../vendor/three.module.js';
import { GAME, TOWER_TYPES } from './tuning.js';
import { disposeDeep, mergeGeometryList } from './utils.js';
import { LeafProjectile, BellShot } from './effects.js';

const tmpOrigin = new THREE.Vector3();
const tmpAim = new THREE.Vector3();

function shortestAngle(from, to) {
  let delta = to - from;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export class Tower {
  constructor(game, pad, typeId) {
    this.game = game;
    this.pad = pad;
    this.typeId = typeId;
    this.def = TOWER_TYPES[typeId];
    this.level = 1;
    this.stats = { ...this.def.levels[0] };
    this.spent = this.def.cost;
    this.cooldown = 0.25;
    this.target = null;
    this.targetMode = 'first';
    this.auraRangeBoost = 0;
    this.auraRateBoost = 0;
    this.silencedFor = 0;
    this.branchId = null;
    this.branchEffect = null;
    this.branchDef = null;
    this.isSupport = typeId === 'library';
    this.time = Math.random() * 8;
    this.firePulse = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.muzzleHeight = 1.7;

    this.group = new THREE.Group();
    this.group.position.set(0, 0.16, 0);
    pad.group.add(this.group);

    this.buildMesh();
    this.silenceMat = new THREE.MeshBasicMaterial({
      color: '#cfd8e3',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.silenceRing = new THREE.Mesh(new THREE.RingGeometry(0.48, 0.6, 28), this.silenceMat);
    this.silenceRing.rotation.x = -Math.PI / 2;
    this.silenceRing.position.y = 0.07;
    this.silenceRing.visible = false;
    this.group.add(this.silenceRing);
    if (this.isSupport) {
      this.supportAuraMat = new THREE.MeshBasicMaterial({
        color: this.def.accent,
        transparent: true,
        opacity: 0.1,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      this.supportAura = new THREE.Mesh(
        new THREE.RingGeometry(0.985, 1, 64),
        this.supportAuraMat,
      );
      this.supportAura.rotation.x = -Math.PI / 2;
      this.supportAura.position.y = 0.01;
      this.supportAura.renderOrder = 4;
      this.group.add(this.supportAura);
    }
    this.applyLevelVisual();
  }

  material(color, extra = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.65,
      metalness: 0.08,
      ...extra,
    });
  }

  add(mesh, cast = false) {
    mesh.castShadow = cast;
    mesh.receiveShadow = false;
    this.group.add(mesh);
    return mesh;
  }

  mergeParts(parts, mat) {
    const geometries = [];
    for (const part of parts) {
      const position = new THREE.Vector3(...part.position);
      const rotation = new THREE.Quaternion();
      if (part.rotation) rotation.setFromEuler(new THREE.Euler(...part.rotation));
      const scale = new THREE.Vector3(...(part.scale || [1, 1, 1]));
      const matrix = new THREE.Matrix4().compose(position, rotation, scale);
      geometries.push(part.geometry.clone().applyMatrix4(matrix));
    }
    return new THREE.Mesh(mergeGeometryList(geometries), mat);
  }

  buildBase() {
    const baseMat = this.material('#cfc7b4', { roughness: 0.92 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.22, 20), baseMat);
    base.position.y = 0.1;
    this.add(base);
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.6, 0.032, 6, 30),
      this.material('#e7b64c', { emissive: '#8a5a12', emissiveIntensity: 0.5, metalness: 0.25 }),
    );
    trim.rotation.x = -Math.PI / 2;
    trim.position.y = 0.23;
    this.add(trim, false);
  }

  buildMesh() {
    this.buildBase();
    if (this.typeId === 'ginkgo') this.buildGinkgo();
    else if (this.typeId === 'signal') this.buildSignal();
    else if (this.typeId === 'lab') this.buildLab();
    else if (this.typeId === 'library') this.buildLibrary();
    else if (this.typeId === 'canteen') this.buildCanteen();
    else if (this.typeId === 'stadium') this.buildStadium();
    else this.buildBell();
  }

  buildGinkgo() {
    this.muzzleHeight = 1.72;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.19, 1.2, 7),
      this.material('#7c5b3d', { roughness: 0.95 }),
    );
    trunk.position.y = 0.82;
    this.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 1.7;
    const gold = this.material('#e7b64c', {
      roughness: 0.55,
      flatShading: true,
      emissive: '#6b4308',
      emissiveIntensity: 0.18,
    });
    const parts = [
      [0, 0, 0, 0.5],
      [0.31, 0.16, 0.04, 0.38],
      [-0.28, 0.1, -0.08, 0.34],
      [0.03, -0.22, 0.24, 0.3],
    ];
    const puffGeo = new THREE.IcosahedronGeometry(1, 0);
    const canopyMesh = this.mergeParts(parts.map(([x, y, z, r]) => ({
      geometry: puffGeo,
      position: [x, y, z],
      scale: [r, r, r],
    })), gold);
    canopy.add(canopyMesh);
    this.canopy = canopy;
    this.add(canopy);

    const shardMat = this.material('#f4d27c', {
      emissive: '#c88b1d',
      emissiveIntensity: 0.85,
      toneMapped: false,
    });
    this.shards = new THREE.Group();
    this.shards.position.y = 1.3;
    const shardBase = new THREE.OctahedronGeometry(0.075, 0);
    const shardParts = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      shardParts.push({
        geometry: shardBase,
        position: [Math.cos(a) * 0.72, 0.1 + i * 0.12, Math.sin(a) * 0.72],
      });
    }
    this.shards.add(this.mergeParts(shardParts, shardMat));
    this.add(this.shards, false);
    this.aim = canopy;
    this.glowHeight = 1.72;
  }

  buildLab() {
    this.muzzleHeight = 2.15;
    const steel = this.material('#5a6d7c', { metalness: 0.4, roughness: 0.5 });
    const purple = this.material('#b8a6e8', {
      emissive: '#5f4a91',
      emissiveIntensity: 0.55,
      toneMapped: false,
    });
    const mast = this.mergeParts([
      { geometry: new THREE.CylinderGeometry(0.08, 0.16, 1.45, 8), position: [0, 0.92, 0] },
      { geometry: new THREE.CylinderGeometry(0.045, 0.07, 0.55, 8), position: [0, 1.85, 0] },
    ], steel);
    this.add(mast);
    for (const [y, radius, tube] of [[1.1, 0.38, 0.03], [1.42, 0.28, 0.025], [1.7, 0.2, 0.018]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 5, 24), purple);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.add(ring, false);
    }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), purple);
    orb.position.y = 2.15;
    this.add(orb, false);
    const prongMat = this.material('#d9d2ff', { metalness: 0.3, roughness: 0.4 });
    const prongs = [];
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      prongs.push({
        geometry: new THREE.ConeGeometry(0.05, 0.34, 6),
        position: [Math.cos(angle) * 0.28, 2.04, Math.sin(angle) * 0.28],
        rotation: [Math.PI / 2, 0, -angle],
      });
    }
    this.add(this.mergeParts(prongs, prongMat), false);
    this.aim = orb;
    this.glowHeight = 2.15;
  }

  buildSignal() {
    this.muzzleHeight = 2.3;
    const steel = this.material('#5a6d7c', { metalness: 0.35, roughness: 0.55 });
    const mast = this.mergeParts([
      { geometry: new THREE.CylinderGeometry(0.07, 0.1, 1.35, 8), position: [0, 0.88, 0] },
      { geometry: new THREE.CylinderGeometry(0.045, 0.06, 0.95, 8), position: [0, 1.95, 0] },
    ], steel);
    this.add(mast);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 16), this.material('#e7b64c', { metalness: 0.4 }));
    collar.rotation.x = -Math.PI / 2;
    collar.position.y = 1.4;
    this.add(collar, false);

    const head = new THREE.Group();
    head.position.y = 2.3;
    head.add(this.mergeParts([
      { geometry: new THREE.BoxGeometry(0.92, 0.075, 0.1), position: [0, 0, 0] },
      { geometry: new THREE.CylinderGeometry(0.012, 0.012, 0.35, 5), position: [0, 0.28, 0] },
    ], steel));

    const darkMat = this.material('#33424d', { metalness: 0.25, roughness: 0.65 });
    const darkParts = [];
    this.lamps = [];
    for (const [x, color, emissive] of [[-0.33, '#e26555', '#c93322'], [0.33, '#63d18b', '#2ea566']]) {
      darkParts.push({
        geometry: new THREE.BoxGeometry(0.17, 0.36, 0.16),
        position: [x, -0.12, 0],
      });
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 10, 8),
        this.material(color, { emissive, emissiveIntensity: 0.8, toneMapped: false }),
      );
      lamp.position.set(x, -0.08, 0.1);
      head.add(lamp);
      this.lamps.push(lamp);
      darkParts.push({
        geometry: new THREE.ConeGeometry(0.12, 0.1, 8),
        position: [x, 0.16, 0.01],
        rotation: [Math.PI, 0, 0],
      });
    }
    head.add(this.mergeParts(darkParts, darkMat));
    this.add(head);
    this.aim = head;
    this.glowHeight = 2.3;
  }

  buildStadium() {
    this.muzzleHeight = 1.4;
    const concrete = this.material('#c9c1ae', { roughness: 0.92 });
    const blue = this.material('#2f5d84', { roughness: 0.7 });
    const cream = this.material('#efe7d7', { roughness: 0.85 });
    const grass = this.material('#7f9b62', { roughness: 0.95 });
    const field = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.7), grass);
    field.position.y = 0.3;
    this.add(field);
    for (let i = 0; i < 3; i++) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 0.2), i % 2 === 0 ? concrete : cream);
      stand.position.set(0, 0.42 + i * 0.22, -0.32 - i * 0.16);
      this.add(stand);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.9), blue);
    canopy.position.set(0, 1.28, -0.2);
    canopy.rotation.x = -0.16;
    this.add(canopy);
    for (const x of [-0.47, 0.47]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 5), concrete);
      pillar.position.set(x, 0.86, 0.12);
      this.add(pillar, false);
    }
    const flag = new THREE.Group();
    flag.position.set(0.3, 1.45, 0.3);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5), concrete);
    pole.position.y = 0.25;
    flag.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.015), this.material('#e26555', { roughness: 0.75 }));
    cloth.position.set(0.12, 0.52, 0);
    flag.add(cloth);
    this.flag = flag;
    this.add(flag, false);
    this.aim = flag;
    this.glowHeight = 1.3;
  }

  buildCanteen() {
    this.muzzleHeight = 1.05;
    const brick = this.material('#b06a51', { roughness: 0.9 });
    const counter = this.material('#d9c6a8', { roughness: 0.85 });
    const awningA = this.material('#e26555', { roughness: 0.8 });
    const awningB = this.material('#f3e6ca', { roughness: 0.85 });
    const potMat = this.material('#4f5d64', { metalness: 0.35, roughness: 0.45 });
    const steamMat = new THREE.MeshBasicMaterial({
      color: '#e8f6ee',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    });
    const stall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.62), brick);
    stall.position.y = 0.58;
    this.add(stall);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.72), counter);
    top.position.y = 0.94;
    this.add(top);
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.06, 0.76),
        i % 2 === 0 ? awningA : awningB,
      );
      stripe.position.set(-0.38 + i * 0.19, 1.18, 0.05);
      stripe.rotation.x = -0.12;
      this.add(stripe, false);
    }
    for (const x of [-0.46, 0.46]) {
      for (const z of [-0.3, 0.3]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 5), potMat);
        pole.position.set(x, 1.37, z);
        this.add(pole, false);
      }
    }
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.2, 12), potMat);
    pot.position.set(0, 1.02, 0);
    this.add(pot, false);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), potMat);
    lid.position.set(0, 1.1, 0);
    this.add(lid, false);
    this.steam = new THREE.Group();
    this.steam.position.set(0, 1.25, 0);
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + i * 0.025, 0), steamMat);
      puff.position.set((i - 1) * 0.12, i * 0.14, (i - 1) * 0.04);
      this.steam.add(puff);
    }
    this.add(this.steam, false);
    this.aim = this.steam;
    this.glowHeight = 1.2;
  }

  buildLibrary() {
    this.muzzleHeight = 1.4;
    const wall = this.material('#e8dfcf', { roughness: 0.8 });
    const roof = this.material('#2f5d84', { roughness: 0.7 });
    const glass = this.material('#6f9bb4', { roughness: 0.28, metalness: 0.12, emissive: '#193646', emissiveIntensity: 0.25 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.9, 0.86), wall);
    hall.position.y = 0.73;
    this.add(hall);
    for (const side of [1, -1]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.03), glass);
      band.position.set(0, 0.82, side * 0.45);
      this.add(band, false);
    }
    const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.46, 4), roof);
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.position.y = 1.4;
    this.add(roofMesh);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 6),
      this.material('#e7b64c', { emissive: '#8a5a12', emissiveIntensity: 0.55, metalness: 0.25 }),
    );
    cap.position.y = 1.68;
    this.add(cap, false);

    const book = new THREE.Group();
    book.position.y = 2.02;
    const pageMat = this.material('#f7ecd8', { emissive: '#e8b64c', emissiveIntensity: 0.38, toneMapped: false });
    for (const side of [-1, 1]) {
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.28), pageMat);
      page.position.x = side * 0.17;
      page.rotation.z = side * -0.22;
      book.add(page);
    }
    this.book = book;
    this.add(book, false);

    const auraMat = new THREE.MeshBasicMaterial({
      color: '#78c6e8',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.026, 5, 32), auraMat);
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.28;
    this.add(this.auraRing, false);
    this.aim = book;
    this.glowHeight = 1.4;
  }

  buildBell() {
    this.muzzleHeight = 1.45;
    const brick = this.material('#b06a51', { roughness: 0.92 });
    const pillarParts = [];
    for (const x of [-0.42, 0.42]) {
      for (const z of [-0.42, 0.42]) {
        pillarParts.push({
          geometry: new THREE.BoxGeometry(0.14, 1.45, 0.14),
          position: [x, 0.92, z],
        });
      }
    }
    this.add(this.mergeParts(pillarParts, brick));
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 0.16), this.material('#7a563e'));
    beam.position.y = 1.68;
    this.add(beam);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.64, 4), this.material('#2f5d84', { roughness: 0.7 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.02;
    this.add(roof);
    const roofTrim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.025, 5, 4), this.material('#e7b64c', { metalness: 0.35 }));
    roofTrim.rotation.x = -Math.PI / 2;
    roofTrim.rotation.z = Math.PI / 4;
    roofTrim.position.y = 1.76;
    this.add(roofTrim, false);

    const bell = new THREE.Group();
    bell.position.y = 1.4;
    const bronze = this.material('#b9924a', {
      metalness: 0.45,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    bell.add(this.mergeParts([
      {
        geometry: new THREE.CylinderGeometry(0.15, 0.29, 0.38, 12, 1, true),
        position: [0, -0.2, 0],
      },
      {
        geometry: new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        position: [0, -0.01, 0],
      },
    ], bronze));
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), this.material('#6c542c', { metalness: 0.2 }));
    clapper.position.y = -0.37;
    bell.add(clapper);
    this.bell = bell;
    this.add(bell);
    this.aim = bell;
    this.glowHeight = 1.4;
  }

  applyLevelVisual() {
    const scale = 1.45 + (this.level - 1) * 0.06;
    this.group.scale.setScalar(scale);
    if (this.level >= 2 && !this.levelRing) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#f4d27c',
        emissive: '#d89a22',
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.8,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.022, 5, 32), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      this.group.add(ring);
      this.levelRing = ring;
    }
    if (this.levelRing) {
      this.levelRing.visible = this.level >= 2;
      this.levelRing.scale.setScalar(this.level >= 3 ? 1.12 : 1);
    }
    if (this.canopy && this.level >= 2) {
      this.canopy.scale.setScalar(1 + (this.level - 1) * 0.06);
    }
  }

  get effectiveRange() {
    let range = this.stats.range * (1 + (this.auraRangeBoost || 0));
    if (this.game.levelModifier === 'duckFog') range *= 0.85;
    if (this.game.challengeModifier === 'fog') range *= 0.9;
    return range;
  }

  get effectiveRate() {
    const heroRate = this.game.heroRateMultiplier ? this.game.heroRateMultiplier(this) : 1;
    const challengeRate = this.game.challengeModifier === 'jam' ? 1.15 : 1;
    return this.stats.rate * challengeRate / (1 + (this.auraRateBoost || 0)) / heroRate / (this.jamFactor || 1);
  }

  get displayRange() {
    const fog = this.game.levelModifier === 'duckFog'
      ? 0.85
      : this.game.challengeModifier === 'fog' ? 0.9 : 1;
    return this.isSupport ? this.stats.auraRange * fog : this.effectiveRange;
  }

  get worldMuzzle() {
    return tmpOrigin.set(
      this.pad.x,
      0.16 + this.muzzleHeight * this.group.scale.y,
      this.pad.z,
    );
  }

  update(dt, elapsed) {
    this.time += dt;
    this.firePulse = Math.max(0, this.firePulse - dt * 4.5);
    if (this.supportAura) {
      const groupScale = Math.max(0.01, this.group.scale.x);
      this.supportAura.scale.setScalar(this.stats.auraRange / groupScale);
      this.supportAuraMat.opacity = 0.075 + Math.sin(this.time * 2.4 + this.phase) * 0.025;
      this.supportAura.rotation.z += dt * 0.18;
    }
    const silenced = this.silencedFor > 0;
    if (this.silenceRing) {
      this.silenceRing.visible = silenced;
      if (silenced) {
        this.silenceMat.opacity = 0.4 + Math.sin(this.time * 7) * 0.16;
        this.silenceRing.rotation.z += dt * 1.4;
      }
    }
    if (silenced) {
      this.silencedFor = Math.max(0, this.silencedFor - dt);
      this.animate(dt, elapsed);
      return;
    }
    if (this.isSupport) {
      this.animate(dt, elapsed);
      return;
    }
    this.cooldown -= dt;

    if (!this.target || !this.target.alive) {
      this.target = null;
    }
    if (this.cooldown <= 0.05) {
      this.target = this.findTarget();
    }

    if (this.target) {
      const angle = Math.atan2(
        this.target.position.x - this.pad.x,
        this.target.position.z - this.pad.z,
      );
      if (this.aim) {
        this.aim.rotation.y += shortestAngle(this.aim.rotation.y, angle) * Math.min(1, dt * 9);
      }
    }

    if (this.cooldown <= 0 && this.target) {
      this.fire(this.target);
    }

    this.animate(dt, elapsed);
  }

  findTarget() {
    const enemies = this.game.enemies;
    const range = this.effectiveRange;
    let best = null;
    let bestScore = -Infinity;
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.position.x - this.pad.x, enemy.position.z - this.pad.z);
      if (distance > range + enemy.type.radius * 0.8) continue;
      let score;
      switch (this.targetMode) {
        case 'last':
          score = -enemy.t;
          break;
        case 'strong':
          score = enemy.hp;
          break;
        case 'close':
          score = -distance;
          break;
        default:
          score = enemy.t + (enemy.type.boss ? 0.015 : 0);
      }
      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  setTargetMode(mode) {
    if (!['first', 'last', 'strong', 'close'].includes(mode)) return;
    this.targetMode = mode;
    this.target = null;
  }

  fire(target) {
    let rate = this.effectiveRate;
    if (this.game.levelModifier === 'ginkgoLeaves' && this.typeId === 'ginkgo') rate /= 1.2;
    this.cooldown = rate;
    this.firePulse = 1;
    const multiplier = this.game.damageMultiplier(this);
    let damage = this.stats.damage * multiplier;
    let critical = false;
    if (this.branchEffect === 'crit' && Math.random() < 0.25) {
      damage *= 2;
      critical = true;
    }
    const stats = damage === this.stats.damage ? this.stats : { ...this.stats, damage };
    const origin = this.worldMuzzle.clone();
    const aim = target.getAimPoint(tmpAim);
    if (this.typeId !== 'ginkgo') {
      this.game.effects.burst(origin, this.def.accent, 2, {
        speed: 1.1, up: 0.8, life: 0.24, gravity: 0,
      });
    }
    if (this.typeId === 'ginkgo') {
      this.game.projectiles.push(new LeafProjectile(this.game.scene, this.game, this, target, stats, origin));
      if (this.branchEffect === 'leafBurst') {
        for (const enemy of this.game.enemies) {
          if (!enemy.alive || enemy === target) continue;
          if (enemy.position.distanceTo(target.position) <= 1.9) {
            enemy.slowFactor = Math.max(enemy.slowFactor, 0.6);
            enemy.slowTimer = Math.max(enemy.slowTimer, 2.3);
          }
        }
        this.game.effects.ring(target.position.clone().setY(0.1), '#f4d27c', 1.9, 0.55, 0.18, 0.8);
      }
      this.game.sfx.shootGinkgo();
      this.game.effects.burst(origin, '#f4d27c', 3, { speed: 1.2, up: 1, life: 0.3, gravity: 2 });
    } else if (this.typeId === 'signal') {
      target.takeDamage(stats.damage);
      if (this.branchEffect === 'chain') {
        const chainTargets = this.game.enemies
          .filter((enemy) => enemy.alive && enemy !== target)
          .map((enemy) => ({ enemy, distance: enemy.position.distanceTo(target.position) }))
          .filter((entry) => entry.distance <= 3.2)
          .sort((a, b) => a.distance - b.distance)
          .slice(0, 2);
        for (const entry of chainTargets) {
          this.game.effects.beam(target.position.clone().setY(0.7), entry.enemy.position.clone().setY(0.7), '#8ef0c3', 0.07);
          entry.enemy.takeDamage(stats.damage * 0.55);
        }
      }
      if (critical) {
        this.game.effects.ring(target.position.clone().setY(0.1), '#f4d27c', 1.5, 0.45, 0.15, 0.9);
        this.game.effects.burst(aim, '#ffe49a', 9, { speed: 2.6, up: 1.8, life: 0.45, gravity: 2 });
        this.game.ui?.floatText(aim.clone(), `暴击 -${Math.ceil(stats.damage)}`, 'crit');
        this.game.shake = Math.max(this.game.shake || 0, 0.055);
        this.game.sfx.crit?.();
      }
      if (this.game.levelModifier === 'signalDispatch' && target.alive) {
        target.markTimer = 3;
        this.game.effects.ring(target.getGroundPoint(new THREE.Vector3()), '#f4d27c', 1.4, 0.35, 0.2, 0.7);
      }
      this.game.effects.beam(origin, aim, '#8ef0c3', 0.15);
      this.game.effects.burst(aim, '#aef5d0', 4, { speed: 1.6, life: 0.35, gravity: 2 });
      this.game.sfx.shootSignal();
      this.game.sfx.hit();
    } else if (this.typeId === 'lab') {
      const visited = new Set([target]);
      let current = target;
      let chainDamage = stats.damage;
      target.takeDamage(chainDamage, { source: this });
      if (this.branchEffect === 'static' && target.alive) {
        target.slowFactor = Math.max(target.slowFactor, stats.slow || 0.3);
        target.slowTimer = Math.max(target.slowTimer, stats.slowDur || 1.6);
      }
      this.game.effects.beam(origin, aim, '#b8a6e8', 0.12);
      this.game.sfx.labChain();
      for (let i = 0; i < (stats.chain || 0); i++) {
        let next = null;
        let bestDistance = Infinity;
        for (const enemy of this.game.enemies) {
          if (!enemy.alive || visited.has(enemy)) continue;
          const distance = enemy.position.distanceTo(current.position);
          if (distance <= (stats.chainRange || 3.2) && distance < bestDistance) {
            bestDistance = distance;
            next = enemy;
          }
        }
        if (!next) break;
        visited.add(next);
        chainDamage *= 0.75;
        const from = current.position.clone().setY(0.8);
        const to = next.position.clone().setY(0.8);
        this.game.effects.beam(from, to, '#b8a6e8', 0.08);
        this.game.effects.burst(to, '#c9b8ff', 4, { speed: 1.4, up: 1.2, life: 0.3, gravity: 2 });
        next.takeDamage(chainDamage, { source: this });
        if (this.branchEffect === 'static' && next.alive) {
          next.slowFactor = Math.max(next.slowFactor, stats.slow || 0.3);
          next.slowTimer = Math.max(next.slowTimer, stats.slowDur || 1.6);
        }
        current = next;
      }
    } else if (this.typeId === 'canteen') {
      this.game.applySteam(target, stats);
      this.game.sfx.steam();
    } else if (this.typeId === 'stadium') {
      this.game.applyPush(target, stats);
      this.game.sfx.whoosh();
    } else {
      this.game.projectiles.push(new BellShot(this.game.scene, this.game, this, target, stats, origin));
      if (this.branchEffect === 'stun' && target.alive) {
        target.stunTimer = Math.max(target.stunTimer || 0, (stats.stun || 0.6) * (1 - (target.type.stunResist || 0)));
        this.game.effects.burst(aim, '#b8a6e8', 7, { speed: 1.9, up: 1.6, life: 0.4, gravity: 2 });
        this.game.ui?.floatText(aim.clone(), '眩晕', 'stun');
      }
      this.game.sfx.bell();
    }
  }

  animate(dt, elapsed) {
    const pulse = this.firePulse;
    if (this.typeId === 'stadium') {
      if (this.flag) {
        this.flag.rotation.y = Math.sin(elapsed * 1.8 + this.phase) * 0.16;
        this.flag.children[1].rotation.y = Math.sin(elapsed * 2.4) * 0.3;
      }
      return;
    }
    if (this.typeId === 'canteen') {
      if (this.steam) {
        this.steam.children.forEach((puff, index) => {
          puff.position.y = index * 0.14 + Math.sin(elapsed * 1.8 + index * 1.7 + this.phase) * 0.05;
          puff.scale.setScalar(1 + Math.sin(elapsed * 1.4 + index) * 0.08);
        });
      }
      return;
    }
    if (this.typeId === 'library') {
      if (this.book) {
        this.book.rotation.y += dt * 0.8;
        this.book.position.y = 2.02 + Math.sin(elapsed * 1.5 + this.phase) * 0.06;
      }
      if (this.auraRing) {
        const scale = 1 + Math.sin(elapsed * 2 + this.phase) * 0.04;
        this.auraRing.scale.set(scale, scale, scale);
        this.auraRing.material.opacity = 0.32 + Math.sin(elapsed * 2.2 + this.phase) * 0.12;
      }
      return;
    }
    if (this.typeId === 'ginkgo') {
      if (this.canopy) {
        this.canopy.rotation.z = Math.sin(elapsed * 1.1 + this.phase) * 0.025;
        const scale = (1 + (this.level - 1) * 0.06) * (1 + pulse * 0.07);
        this.canopy.scale.setScalar(scale);
      }
      if (this.shards) {
        this.shards.rotation.y += dt * 0.8;
        this.shards.position.y = 1.3 + Math.sin(elapsed * 1.7 + this.phase) * 0.04;
      }
    } else if (this.typeId === 'signal') {
      if (this.lamps) {
        const blink = 0.55 + Math.sin(elapsed * 3.2 + this.phase) * 0.25;
        this.lamps[0].material.emissiveIntensity = blink;
        this.lamps[1].material.emissiveIntensity = 0.45 + pulse * 2.2;
      }
      if (this.aim) {
        this.aim.position.y = 2.3 + Math.sin(elapsed * 1.4 + this.phase) * 0.015;
      }
    } else if (this.typeId === 'bell') {
      if (this.bell) {
        this.bell.rotation.x = Math.sin(elapsed * 1.6 + this.phase) * 0.035 + Math.sin(elapsed * 18) * pulse * 0.32;
        this.bell.rotation.z = Math.sin(elapsed * 1.2 + this.phase) * 0.02;
      }
    }
    if (this.levelRing) {
      this.levelRing.material.emissiveIntensity = 0.55 + Math.sin(elapsed * 2.2 + this.phase) * 0.18 + pulse * 0.4;
    }
    if (this.branchOrbit) {
      this.branchOrbit.rotation.y += dt * 0.45;
      this.branchOrbit.position.y = 1.2 + Math.sin(elapsed * 1.8 + this.phase) * 0.035;
    }
  }

  applyBranch(branchId) {
    if (this.level < 3) return false;
    const branch = (this.def.branches || []).find((item) => item.id === branchId);
    if (!branch) return false;
    this.branchId = branch.id;
    this.previewBranchId = null;
    this.branchDef = branch;
    this.branchEffect = branch.effect || null;
    this.stats = { ...this.stats, ...branch.stats };
    this.applyLevelVisual();
    this.applyBranchVisual();
    this.cooldown = Math.min(this.cooldown, 0.15);
    this.game.effects.ring(
      new THREE.Vector3(this.pad.x, 0.12, this.pad.z),
      this.def.accent,
      2.4,
      0.6,
      0.2,
      0.85,
    );
    return true;
  }

  applyBranchVisual(branchId = this.branchId) {
    if (this.branchVisual) {
      this.group.remove(this.branchVisual);
      disposeDeep(this.branchVisual);
      this.branchVisual = null;
      this.branchOrbit = null;
    }
    const colors = {
      storm: '#f6c65e', ancient: '#8fbf7a', chain: '#78c6e8', crit: '#e26555',
      long: '#f5d98b', morning: '#ffcf6b', bigpot: '#d9a35c', night: '#8aa7e8',
      push: '#6fc4d8', stun: '#b8a6e8', arc: '#b8a6e8', static: '#78c6e8',
      boost: '#e8b64c', focus: '#9cc7c0',
    };
    const color = colors[branchId] || this.def.accent;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      metalness: 0.25,
      roughness: 0.38,
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const visual = new THREE.Group();
    visual.position.y = 0.02;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.026, 6, 32), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.27;
    visual.add(ring);
    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 2.5, 12, 1, true), glassMat);
    aura.position.y = 1.35;
    visual.add(aura);
    const orbit = new THREE.Group();
    orbit.position.y = 1.2;
    visual.add(orbit);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mat);
    emblem.position.y = 1.42;
    orbit.add(emblem);
    const add = (geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = 1, material = mat) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      mesh.scale.setScalar(scale);
      orbit.add(mesh);
      return mesh;
    };
    switch (branchId) {
      case 'storm':
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          add(new THREE.ConeGeometry(0.075, 0.34, 5), Math.cos(a) * 0.58, 0.24 + (i % 2) * 0.16, Math.sin(a) * 0.58, 0.9, a, 0.7);
        }
        break;
      case 'ancient':
        add(new THREE.ConeGeometry(0.46, 0.9, 6), 0, -0.28, 0, 0, 0, 0, 1);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          add(new THREE.CylinderGeometry(0.035, 0.06, 0.65, 5), Math.cos(a) * 0.45, -0.55, Math.sin(a) * 0.45, 0.4, a, 0.25);
        }
        break;
      case 'chain':
        add(new THREE.TorusGeometry(0.34, 0.035, 5, 20), 0, 0.42, 0, Math.PI / 2, 0, 0);
        add(new THREE.TorusGeometry(0.25, 0.03, 5, 20), 0, 0.78, 0, Math.PI / 2, 0, 0);
        add(new THREE.SphereGeometry(0.08, 8, 6), 0.4, 0.5, 0);
        add(new THREE.SphereGeometry(0.08, 8, 6), -0.4, 0.5, 0);
        break;
      case 'crit':
        add(new THREE.TorusGeometry(0.35, 0.018, 5, 24), 0, 0.45, 0, 0, 0, 0);
        add(new THREE.TorusGeometry(0.35, 0.018, 5, 24), 0, 0.45, 0, Math.PI / 2, 0, 0);
        add(new THREE.OctahedronGeometry(0.10, 0), 0, 0.45, 0);
        break;
      case 'long':
        add(new THREE.ConeGeometry(0.38, 0.52, 12), 0, 0.36, 0);
        add(new THREE.TorusGeometry(0.34, 0.025, 5, 20), 0, 0.04, 0, Math.PI / 2, 0, 0);
        break;
      case 'morning':
        add(new THREE.CircleGeometry(0.28, 16), 0, 0.5, 0.02, 0, 0, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          add(new THREE.BoxGeometry(0.035, 0.15, 0.03), Math.cos(a) * 0.38, 0.5 + Math.sin(a) * 0.38, 0.02, 0, 0, -a);
        }
        break;
      case 'bigpot':
        add(new THREE.TorusGeometry(0.42, 0.07, 6, 20), 0, 0.22, 0, Math.PI / 2, 0, 0);
        for (let i = 0; i < 3; i++) {
          add(new THREE.CylinderGeometry(0.025, 0.03, 0.36, 5), (i - 1) * 0.22, 0.55 + (i % 2) * 0.12, 0, 0, 0, 0.15);
        }
        break;
      case 'night':
        add(new THREE.TorusGeometry(0.28, 0.06, 6, 22), 0, 0.42, 0, 0, 0, 0);
        add(new THREE.SphereGeometry(0.25, 12, 8), 0.16, 0.42, 0);
        add(new THREE.SphereGeometry(0.09, 8, 6), 0.4, 0.28, 0);
        break;
      case 'push':
        add(new THREE.ConeGeometry(0.16, 0.44, 8), 0.48, 0.34, 0, 0, 0, -Math.PI / 2);
        add(new THREE.ConeGeometry(0.12, 0.34, 8), -0.48, 0.34, 0, 0, 0, Math.PI / 2);
        break;
      case 'stun':
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          add(new THREE.OctahedronGeometry(0.09, 0), Math.cos(a) * 0.46, 0.35 + (i % 2) * 0.18, Math.sin(a) * 0.46, 0, a, 0.6);
        }
        break;
      case 'arc':
        add(new THREE.TorusGeometry(0.36, 0.032, 5, 20), 0, 0.35, 0, Math.PI / 2, 0, 0);
        add(new THREE.TorusGeometry(0.28, 0.028, 5, 20), 0, 0.7, 0, Math.PI / 2, 0, 0);
        add(new THREE.OctahedronGeometry(0.09, 0), 0.38, 0.52, 0);
        add(new THREE.OctahedronGeometry(0.09, 0), -0.38, 0.52, 0);
        break;
      case 'static':
        add(new THREE.SphereGeometry(0.52, 16, 10), 0, 0.28, 0, 0, 0, 0, 1, glassMat);
        add(new THREE.TorusGeometry(0.3, 0.02, 5, 20), 0, 0.4, 0, Math.PI / 2, 0, 0);
        add(new THREE.TorusGeometry(0.3, 0.02, 5, 20), 0, 0.4, 0, 0, 0, 0);
        break;
      case 'boost':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          add(new THREE.BoxGeometry(0.16, 0.22, 0.05), Math.cos(a) * 0.44, 0.3 + i * 0.16, Math.sin(a) * 0.44, 0, -a, 0.25);
        }
        break;
      case 'focus':
        add(new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.1, 0, 0, 0, 0, 1, glassMat);
        add(new THREE.TorusGeometry(0.5, 0.025, 5, 24), 0, 0.32, 0, Math.PI / 2, 0, 0);
        break;
      default:
        break;
    }
    this.branchVisual = visual;
    this.branchOrbit = orbit;
    this.group.add(visual);
  }

  previewBranch(branchId) {
    if (!branchId || !this.def.branches?.some((branch) => branch.id === branchId)) return false;
    if (this.previewBranchId === branchId) return true;
    if (this.branchId === branchId) {
      this.clearBranchPreview();
      this.applyBranchVisual(this.branchId);
      return false;
    }
    this.previewBranchId = branchId;
    this.applyBranchVisual(branchId);
    return true;
  }

  clearBranchPreview() {
    if (!this.previewBranchId) return;
    this.previewBranchId = null;
    if (this.branchId) this.applyBranchVisual(this.branchId);
    else if (this.branchVisual) {
      this.group.remove(this.branchVisual);
      disposeDeep(this.branchVisual);
      this.branchVisual = null;
      this.branchOrbit = null;
    }
  }

  dispose() {
    if (this.group.parent) this.group.parent.remove(this.group);
    disposeDeep(this.group);
  }

  getInfo() {
    const next = this.level < 3 ? this.def.levels[this.level] : null;
    return {
      name: this.def.name,
      tag: this.def.tag,
      desc: this.def.desc,
      accent: this.def.accent,
      level: this.level,
      maxLevel: 3,
      stats: this.stats,
      upgradeCost: next ? next.cost : 0,
      maxed: !next,
      sellValue: Math.round(this.spent * GAME.sellRatio),
      nextStats: next || null,
      targetMode: this.targetMode,
      support: this.isSupport,
      branches: this.def.branches || [],
      branch: this.branchDef,
    };
  }

  upgrade() {
    if (this.level >= 3) return false;
    const next = this.def.levels[this.level];
    if (this.game.coins < next.cost) return false;
    this.game.coins -= next.cost;
    this.game.stats.spent += next.cost;
    this.spent += next.cost;
    this.level++;
    this.stats = { ...next };
    this.applyLevelVisual();
    this.cooldown = Math.min(this.cooldown, 0.15);
    return true;
  }

  dispose() {
    this.pad.group.remove(this.group);
    disposeDeep(this.group);
  }
}
