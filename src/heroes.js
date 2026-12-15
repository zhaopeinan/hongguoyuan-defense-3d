import * as THREE from '../vendor/three.module.js';
import { HERO_TYPES, HERO_ULTIMATES, HERO_TALENTS } from './tuning.js';
import { clamp } from './utils.js';

const HERO_LEVEL_XP = [0, 90, 210, 370, 580, 840];
const HERO_SPAWN = { x: 10.3, z: -3.2 };

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    ...options,
  });
}

function box(w, h, d, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildHeroModel(type) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  group.add(model);

  const accent = material(type.accent, { roughness: 0.62 });
  const accentDark = material(type.accent, { roughness: 0.8 });
  accentDark.color.multiplyScalar(0.66);
  const skin = material('#f0c9a0', { roughness: 0.92 });
  const hair = material('#3d3029', { roughness: 0.95 });
  const cloth = material('#2f536b', { roughness: 0.9 });
  const clothLight = material('#d9e5e8', { roughness: 0.9 });
  const shoe = material('#37312d', { roughness: 0.95 });

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = box(0.2, 0.52, 0.22, cloth, side * 0.15, 0.27, 0);
    leg.geometry.translate(0, -0.26, 0);
    group.add(leg);
    legs.push(leg);
    const foot = box(0.24, 0.14, 0.34, shoe, side * 0.15, 0.08, 0.07);
    group.add(foot);
  }

  const torso = box(0.58, 0.62, 0.36, accent, 0, 0.88, 0);
  group.add(torso);
  const shirt = box(0.42, 0.28, 0.37, clothLight, 0, 0.91, 0.02);
  group.add(shirt);
  const backpack = box(0.38, 0.42, 0.2, accentDark, 0, 0.9, -0.25);
  group.add(backpack);
  const packStrap = box(0.08, 0.46, 0.04, cloth, 0, 0.9, 0.19);
  group.add(packStrap);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skin);
  head.position.set(0, 1.36, 0);
  head.castShadow = true;
  group.add(head);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.245, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hair,
  );
  hairCap.position.set(0, 1.42, -0.01);
  hairCap.castShadow = true;
  group.add(hairCap);
  const capBrim = box(0.44, 0.06, 0.25, accentDark, 0, 1.53, 0.08);
  group.add(capBrim);

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = box(0.15, 0.5, 0.16, skin, side * 0.37, 0.92, 0);
    arm.geometry.translate(0, -0.24, 0);
    group.add(arm);
    arms.push(arm);
    const sleeve = box(0.19, 0.26, 0.2, accent, side * 0.37, 1.06, 0);
    group.add(sleeve);
  }

  // A few role props make the five heroes readable at a glance.
  if (type.role === 'tank') {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 16), accent);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(-0.55, 0.82, 0.05);
    shield.castShadow = true;
    group.add(shield);
  } else if (type.role === 'mage') {
    const staff = box(0.06, 0.86, 0.06, hair, 0.5, 0.78, 0.05);
    staff.rotation.z = -0.1;
    group.add(staff);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), accent);
    orb.position.set(0.55, 1.23, 0.05);
    orb.material.emissive = new THREE.Color(type.accent);
    orb.material.emissiveIntensity = 0.45;
    group.add(orb);
  } else if (type.role === 'assassin') {
    const band = box(0.6, 0.09, 0.4, accentDark, 0, 0.82, 0);
    group.add(band);
  } else if (type.role === 'support') {
    const book = box(0.26, 0.34, 0.08, accent, 0.36, 0.96, 0.2);
    group.add(book);
  } else if (type.role === 'controller') {
    const ladle = box(0.06, 0.58, 0.06, hair, 0.48, 0.82, 0.04);
    ladle.rotation.z = -0.25;
    group.add(ladle);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), accent);
    bowl.position.set(0.55, 1.12, 0.04);
    group.add(bowl);
  }

  group.scale.setScalar(1.08);
  return { group, model, legs, arms };
}

export class Hero {
  constructor(game, typeId, options = {}) {
    this.game = game;
    this.typeId = HERO_TYPES[typeId] ? typeId : 'senior';
    this.type = HERO_TYPES[this.typeId];
    const state = options.state || null;
    this.masteryLevel = Math.max(1, Math.min(6, Math.floor(options.masteryLevel || 1)));
    const talentOptions = HERO_TALENTS[this.typeId] || [];
    const requestedTalent = state?.talentId || options.talentId;
    this.talent = talentOptions.find((talent) => talent.id === requestedTalent) || talentOptions[0] || null;
    this.talentId = this.talent?.id || null;
    this.level = clamp(Math.floor(state?.level || 1), 1, 6);
    this.talentActive = this.level >= 3;
    this.xp = Math.max(0, Number(state?.xp) || 0);
    this.recalculateStats();
    this.hp = Number.isFinite(state?.hp) ? clamp(state.hp, 0, this.maxHp) : this.maxHp;
    this.alive = state ? state.alive !== false : true;
    this.deadTimer = Math.max(0, Number(state?.deadTimer) || 0);
    this.skillCooldown = Math.max(0, Number(state?.skillCooldown) || 0);
    this.ultimateCooldown = Math.max(0, Number(state?.ultimateCooldown) || 0);
    this.ultimateEchoTimer = 0;
    this.shieldTimer = 0;
    this.invulnTimer = 0;
    this.echoTimer = 0;
    this.recentDamage = 0;
    this.attackTimer = 0;
    this.path = [];
    this.pathIndex = 0;
    this.target = null;
    this.blocked = [];
    this.commandActive = false;
    this.time = 0;
    this.walk = Math.random() * Math.PI * 2;
    this.phase = Math.random() * Math.PI * 2;
    this.hitFlash = 0;
    this.selected = false;
    this.destination = null;

    const spawn = options.spawn || HERO_SPAWN;
    const x = Number.isFinite(state?.x) ? state.x : spawn.x;
    const z = Number.isFinite(state?.z) ? state.z : spawn.z;
    this.spawnPoint = { ...HERO_SPAWN };
    this.container = new THREE.Group();
    this.container.position.set(x, 0, z);
    this.container.userData.noMerge = true;
    this.modelRoot = new THREE.Group();
    this.container.add(this.modelRoot);
    const built = buildHeroModel(this.type);
    this.model = built.model;
    this.modelRoot.add(built.group);
    this.legs = built.legs;
    this.arms = built.arms;

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.48, 20),
      new THREE.MeshBasicMaterial({
        color: '#3b342d',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.07;
    this.container.add(shadow);

    const baseRingMat = new THREE.MeshBasicMaterial({
      color: this.type.accent,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 24), baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.085;
    this.baseRing = baseRing;
    this.baseRingMat = baseRingMat;
    this.container.add(baseRing);

    const ringMat = new THREE.MeshBasicMaterial({
      color: this.type.accent,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.67, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    ring.visible = false;
    this.selectionRing = ring;
    this.selectionMat = ringMat;
    this.container.add(ring);

    this.shieldBubbleMat = new THREE.MeshBasicMaterial({
      color: '#f4d27c',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 16, 12),
      this.shieldBubbleMat,
    );
    this.shieldBubble.position.y = 0.72;
    this.shieldBubble.visible = false;
    this.container.add(this.shieldBubble);

    this.echoAuraMat = new THREE.MeshBasicMaterial({
      color: '#b8a6e8',
      transparent: true,
      opacity: 0.12,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.echoAura = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), this.echoAuraMat);
    this.echoAura.rotation.x = -Math.PI / 2;
    this.echoAura.position.y = 0.06;
    this.echoAura.visible = false;
    this.echoAura.renderOrder = 5;
    this.container.add(this.echoAura);

    this.targetRingMat = new THREE.MeshBasicMaterial({
      color: this.type.accent,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 24), this.targetRingMat);
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.position.y = 0.07;
    this.targetRing.visible = false;
    this.targetRing.renderOrder = 5;
    this.game.scene.add(this.targetRing);

    this.destinationMarker = new THREE.Group();
    this.destinationMat = new THREE.MeshBasicMaterial({
      color: this.type.accent,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const destinationRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 28), this.destinationMat);
    destinationRing.rotation.x = -Math.PI / 2;
    destinationRing.position.y = 0.05;
    this.destinationMarker.add(destinationRing);
    const destinationBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.3, 1.7, 8, 1, true),
      this.destinationMat,
    );
    destinationBeam.position.y = 0.9;
    this.destinationMarker.add(destinationBeam);
    this.destinationMarker.visible = false;
    this.game.scene.add(this.destinationMarker);

    this.pathLineMat = new THREE.LineDashedMaterial({
      color: this.type.accent,
      dashSize: 0.28,
      gapSize: 0.18,
      transparent: true,
      opacity: 0.58,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.pathLineGeometry = new THREE.BufferGeometry();
    this.pathLineGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(128 * 3), 3),
    );
    this.pathLineGeometry.setDrawRange(0, 2);
    this.pathLine = new THREE.Line(this.pathLineGeometry, this.pathLineMat);
    this.pathLine.visible = false;
    this.pathLine.renderOrder = 6;
    this.game.scene.add(this.pathLine);

    this.buildHpBar();
    if (!this.alive) this.container.visible = false;
    this.game.scene.add(this.container);
    this.drawHpBar();
  }

  buildHpBar() {
    this.hpCanvas = document.createElement('canvas');
    this.hpCanvas.width = 96;
    this.hpCanvas.height = 12;
    this.hpCtx = this.hpCanvas.getContext('2d');
    this.hpTexture = new THREE.CanvasTexture(this.hpCanvas);
    this.hpTexture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: this.hpTexture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.hpSprite = new THREE.Sprite(material);
    this.hpSprite.scale.set(1.55, 0.19, 1);
    this.hpSprite.position.y = 2.05;
    this.hpSprite.renderOrder = 40;
    this.container.add(this.hpSprite);
    this.drawHpBar();
  }

  drawHpBar() {
    if (!this.hpCtx) return;
    const ctx = this.hpCtx;
    const w = this.hpCanvas.width;
    const h = this.hpCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(9, 24, 34, 0.86)';
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 5);
    ctx.fill();
    const ratio = clamp(this.hp / this.maxHp, 0, 1);
    ctx.fillStyle = ratio > 0.55 ? '#9edb72' : ratio > 0.28 ? '#e8b64c' : '#e46f5a';
    ctx.beginPath();
    ctx.roundRect(2, 2, Math.max(2, (w - 4) * ratio), h - 4, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(0.5, 0.5, w - 1, h - 1, 5);
    ctx.stroke();
    this.hpTexture.needsUpdate = true;
    this.hpSprite.visible = this.alive && (this.hp < this.maxHp - 0.1 || this.level > 1);
  }

  get xpNeeded() {
    return this.level >= 6 ? 0 : HERO_LEVEL_XP[this.level] || 0;
  }

  get xpProgress() {
    if (this.level >= 6 || !this.xpNeeded) return 1;
    return Math.max(0, Math.min(1, this.xp / this.xpNeeded));
  }

  get ultimate() {
    return HERO_ULTIMATES[this.typeId] || null;
  }

  get attackRange() {
    let range = this.type.range;
    if (this.type.range > 2.2) {
      if (this.game.levelModifier === 'duckFog') range *= 0.85;
      if (this.game.challengeModifier === 'fog') range *= 0.9;
    }
    return range;
  }

  recalculateStats() {
    const talent = this.talentActive ? this.talent?.stats || {} : {};
    this.armorBonus = talent.armorBonus || 0;
    this.blockBonus = talent.blockBonus || 0;
    this.splashBonus = talent.splashBonus || 0;
    this.slowBonus = talent.slowBonus || 0;
    this.auraRangeBonus = talent.auraRangeBonus || 0;
    this.rateBonus = talent.rateBonus || 0;
    this.maxHp = this.type.hp
      * (1 + (this.level - 1) * 0.1)
      * (1 + (this.masteryLevel - 1) * 0.04)
      * (talent.hpMul || 1);
    this.damage = this.type.damage
      * (1 + (this.level - 1) * 0.12)
      * (1 + (this.masteryLevel - 1) * 0.03)
      * (talent.damageMul || 1);
  }

  serialize() {
    return {
      typeId: this.typeId,
      x: this.container.position.x,
      z: this.container.position.z,
      hp: this.hp,
      level: this.level,
      xp: this.xp,
      alive: this.alive,
      deadTimer: this.deadTimer,
      skillCooldown: this.skillCooldown,
      ultimateCooldown: this.ultimateCooldown,
      talentId: this.talentId,
    };
  }

  setSelected(selected) {
    this.selected = selected;
    this.commandActive = selected;
    this.selectionRing.visible = selected && this.alive;
  }

  refreshPathLine() {
    if (!this.pathLine) return;
    if (!this.destination || this.path.length < 1) {
      this.pathLine.visible = false;
      return;
    }
    const attribute = this.pathLineGeometry.getAttribute('position');
    const array = attribute.array;
    let count = 0;
    const writePoint = (x, z) => {
      if (count >= attribute.count) return;
      array[count * 3] = x;
      array[count * 3 + 1] = 0.085;
      array[count * 3 + 2] = z;
      count += 1;
    };
    writePoint(this.container.position.x, this.container.position.z);
    for (let i = this.pathIndex; i < this.path.length; i++) {
      writePoint(this.path[i].x, this.path[i].z);
    }
    if (count < 2) {
      this.pathLine.visible = false;
      return;
    }
    attribute.needsUpdate = true;
    this.pathLineGeometry.setDrawRange(0, count);
    this.pathLineGeometry.computeBoundingSphere();
    this.pathLine.computeLineDistances();
    this.pathLine.visible = true;
  }

  updateTargetRing(elapsed) {
    const target = this.target;
    const active = this.selected && this.alive && Boolean(target?.alive);
    this.targetRing.visible = active;
    if (!active) return;
    target.getGroundPoint(this.targetRing.position);
    this.targetRing.position.y = 0.07;
    this.targetRing.rotation.z = elapsed * 2.2;
    this.targetRingMat.opacity = 0.55 + Math.sin(elapsed * 7) * 0.2;
  }

  updatePathVisuals(dt, elapsed) {
    this.updateTargetRing(elapsed);
    if (this.destinationMarker) {
      this.destinationMarker.visible = Boolean(this.destination) && this.alive;
      if (this.destinationMarker.visible) {
        this.destinationMarker.rotation.y += dt * 1.6;
        this.destinationMat.opacity = 0.38 + Math.sin(elapsed * 5 + this.phase) * 0.18;
      }
    }
    if (this.destination && this.pathLine) {
      this.pathLineMat.opacity = 0.46 + Math.sin(elapsed * 4 + this.phase) * 0.12;
      this.refreshPathLine();
    }
  }

  commandTo(x, z) {
    if (!this.alive) return false;
    const path = this.game.world.findPath(
      { x: this.container.position.x, z: this.container.position.z },
      { x, z },
    );
    if (!path.length) {
      this.game.ui?.toast('英雄无法到达那里', 'warn');
      return false;
    }
    this.releaseBlocks();
    this.path = path;
    this.pathIndex = 0;
    this.destination = { x, z };
    this.target = null;
    this.destinationMarker.position.set(x, 0, z);
    this.destinationMarker.visible = true;
    this.refreshPathLine();
    this.game.effects.ring(new THREE.Vector3(x, 0.12, z), this.type.accent, 0.95, 0.6, 0.12, 0.7);
    this.game.sfx.click();
    return true;
  }

  useSkill() {
    if (!this.alive || this.skillCooldown > 0) return false;
    const skill = this.type.skill;
    this.skillCooldown = skill.cooldown;
    const center = this.container.position.clone();
    const aim = this.target && this.target.alive ? this.target.position : center;
    this.game.sfx.upgrade();
    this.hitFlash = 1;

    if (skill.id === 'ginkgoShield') {
      this.shieldTimer = skill.duration;
      this.game.effects.ring(center.clone().setY(0.08), '#f4d27c', skill.radius, 0.55, 0.18, 0.8);
      for (const enemy of this.game.enemies) {
        if (!enemy.alive || enemy.type.flying || enemy.type.boss) continue;
        if (enemy.position.distanceTo(center) <= skill.radius) {
          this.block(enemy);
        }
      }
      this.game.ui?.toast('银杏盾 · 减伤并嘲讽敌人', 'good');
    } else if (skill.id === 'experiment') {
      const position = aim.clone();
      this.game.effects.ring(position.clone().setY(0.1), '#8ef0c3', skill.radius, 0.65, 0.18, 0.9);
      this.game.effects.burst(position.clone().setY(0.8), '#8ef0c3', 22, {
        speed: 3.2, up: 2.4, life: 0.7, gravity: 4,
      });
      for (const enemy of this.game.enemies) {
        if (!enemy.alive) continue;
        if (enemy.position.distanceTo(position) <= skill.radius) {
          const wasAlive = enemy.alive;
          enemy.takeDamage(skill.damage, { slow: skill.slow, slowDur: skill.duration });
          if (wasAlive && !enemy.alive) this.gainXp(enemy.type.boss ? 40 : 8);
        }
      }
      this.game.ui?.toast(`${skill.name} · 范围伤害与减速`, 'good');
    } else if (skill.id === 'dash') {
      const target = this.target && this.target.alive ? this.target : null;
      if (!target) {
        this.game.ui?.toast('冲刺需要一个目标', 'warn');
        this.skillCooldown = 0;
        return false;
      }
      const direction = target.position.clone().sub(center);
      const distance = Math.min(skill.distance, direction.length());
      if (distance > 0.1) {
        direction.normalize();
        const next = center.clone().addScaledVector(direction, distance);
        if (this.game.world.isWalkable(next.x, next.z)) {
          this.container.position.set(next.x, 0, next.z);
          this.syncPosition();
        }
      }
      this.invulnTimer = skill.duration;
      this.game.effects.burst(target.position.clone().setY(0.8), '#f4d27c', 25, {
        speed: 4.2, up: 2, life: 0.6, gravity: 4,
      });
      target.takeDamage(skill.damage);
      if (!target.alive) this.gainXp(target.type.boss ? 40 : 8);
      this.game.ui?.toast('冲刺 · 短暂无敌', 'good');
    } else if (skill.id === 'echo') {
      this.echoTimer = skill.duration;
      this.game.effects.ring(center.clone().setY(0.08), '#b8a6e8', skill.radius, 0.8, 0.2, 0.9);
      this.game.ui?.toast('校史回响 · 周围塔攻速提升', 'good');
    } else if (skill.id === 'nightSnack') {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * skill.heal);
      this.drawHpBar();
      this.game.effects.ring(center.clone().setY(0.08), '#9ec46a', skill.radius, 0.8, 0.2, 0.9);
      for (const enemy of this.game.enemies) {
        if (!enemy.alive) continue;
        if (enemy.position.distanceTo(center) <= skill.radius) {
          const wasAlive = enemy.alive;
          enemy.takeDamage(8, { slow: skill.slow, slowDur: skill.duration });
          if (wasAlive && !enemy.alive) this.gainXp(enemy.type.boss ? 40 : 8);
        }
      }
      this.game.ui?.toast('夜宵时间 · 减速并回复生命', 'good');
    }
    return true;
  }

  useUltimate() {
    const ultimate = HERO_ULTIMATES[this.typeId];
    if (!this.alive || !ultimate || this.level < (ultimate.unlockLevel || 6) || this.ultimateCooldown > 0) {
      return false;
    }
    this.ultimateCooldown = ultimate.cooldown;
    const center = this.container.position.clone();
    const target = this.target && this.target.alive ? this.target : null;
    this.game.sfx.upgrade();
    this.hitFlash = 1;
    this.game.ui?.flashScreen('radial-gradient(circle, transparent 35%, rgba(244, 210, 124, 0.28))');
    if (ultimate.id === 'guardian') {
      this.shieldTimer = 5;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3);
      this.drawHpBar();
      for (const enemy of this.game.enemies) {
        if (!enemy.alive || enemy.type.boss) continue;
        if (enemy.position.distanceTo(center) <= 4.2) this.block(enemy);
      }
      this.game.effects.ring(center.clone().setY(0.08), '#f4d27c', 4.2, 0.9, 0.25, 0.9);
      this.game.ui?.toast('银杏守护 · 强减伤与回复', 'good');
    } else if (ultimate.id === 'overload') {
      const position = target ? target.position.clone() : center;
      this.game.effects.ring(position.clone().setY(0.1), '#8ef0c3', ultimate.radius, 0.8, 0.2, 0.9);
      this.game.effects.burst(position.clone().setY(0.9), '#8ef0c3', 35, { speed: 4.5, up: 3, life: 0.9, gravity: 3 });
      for (const enemy of this.game.enemies) {
        if (!enemy.alive) continue;
        if (enemy.position.distanceTo(position) <= ultimate.radius) {
          const wasAlive = enemy.alive;
          enemy.takeDamage(ultimate.damage, { slow: ultimate.slow, slowDur: ultimate.duration });
          if (wasAlive && !enemy.alive) this.gainXp(enemy.type.boss ? 40 : 8);
        }
      }
      this.game.ui?.toast('全息实验 · 范围爆发', 'good');
    } else if (ultimate.id === 'finish') {
      if (target) {
        const direction = target.position.clone().sub(center);
        const distance = Math.min(ultimate.distance, direction.length());
        if (distance > 0.1) {
          direction.normalize();
          const next = center.clone().addScaledVector(direction, distance);
          if (this.game.world.isWalkable(next.x, next.z)) {
            this.container.position.set(next.x, 0, next.z);
          }
        }
        const wasAlive = target.alive;
        target.takeDamage(ultimate.damage);
        if (wasAlive && !target.alive) this.gainXp(target.type.boss ? 40 : 8);
      }
      this.invulnTimer = 0.8;
      this.game.effects.burst(center.clone().setY(1), '#f4d27c', 28, { speed: 4.5, up: 2.5, life: 0.8, gravity: 4 });
      this.game.ui?.toast('终点冲刺 · 短暂无敌', 'good');
    } else if (ultimate.id === 'legacy') {
      this.echoTimer = ultimate.duration;
      this.ultimateEchoTimer = ultimate.duration;
      this.game.effects.ring(center.clone().setY(0.08), '#b8a6e8', ultimate.radius, 1, 0.25, 0.95);
      this.game.ui?.toast('校史长廊 · 全场塔攻速提升', 'good');
    } else if (ultimate.id === 'banquet') {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * ultimate.heal);
      this.drawHpBar();
      this.game.effects.ring(center.clone().setY(0.08), '#9ec46a', ultimate.radius, 0.9, 0.25, 0.9);
      for (const enemy of this.game.enemies) {
        if (!enemy.alive) continue;
        if (enemy.position.distanceTo(center) <= ultimate.radius) {
          enemy.takeDamage(10, { slow: ultimate.slow, slowDur: ultimate.duration });
        }
      }
      this.game.ui?.toast('满汉全席 · 大范围减速', 'good');
    }
    return true;
  }

  gainXp(amount) {
    if (this.level >= 6 || amount <= 0) return;
    this.xp += amount;
    while (this.level < 6 && this.xp >= HERO_LEVEL_XP[this.level]) {
      this.xp -= HERO_LEVEL_XP[this.level];
      this.level += 1;
      const activatedTalent = !this.talentActive && this.level >= 3 && this.talent;
      if (activatedTalent) this.talentActive = true;
      this.recalculateStats();
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3);
      this.drawHpBar();
      this.game.effects.ring(
        this.container.position.clone().setY(0.08),
        this.type.accent,
        1.6,
        0.6,
        0.18,
        0.9,
      );
      this.game.ui?.toast(`${this.type.name} 升到 Lv.${this.level}`, 'good');
      if (activatedTalent) {
        this.game.ui?.toast(`天赋生效 · ${this.talent.name}`, 'good');
        this.game.effects.ring(
          this.container.position.clone().setY(0.08),
          this.type.accent,
          2.4,
          0.7,
          0.2,
          0.9,
        );
      }
    }
  }

  block(enemy) {
    if (!enemy || !enemy.alive || enemy.type.flying || enemy.type.boss) return false;
    if (this.blocked.includes(enemy)) return true;
    if (this.blocked.length >= this.type.block + this.blockBonus) return false;
    if (enemy.blockedBy && enemy.blockedBy !== this) return false;
    enemy.blockedBy = this;
    enemy.heroAttackTimer = Math.min(enemy.heroAttackTimer, 0.55);
    this.blocked.push(enemy);
    return true;
  }

  releaseBlocks() {
    for (const enemy of this.blocked) {
      if (enemy.blockedBy === this) enemy.blockedBy = null;
    }
    this.blocked.length = 0;
  }

  takeDamage(amount) {
    if (!this.alive || this.invulnTimer > 0) return;
    let armor = this.type.armor + this.armorBonus;
    if (this.type.role === 'tank') {
      armor += Math.min(0.15, this.blocked.length * 0.05);
    }
    if (this.shieldTimer > 0) armor += 0.5;
    const actual = Math.max(1, amount * (1 - Math.min(0.85, armor)));
    this.hp = Math.max(0, this.hp - actual);
    this.recentDamage = 3;
    this.hitFlash = 1;
    this.drawHpBar();
    this.game.effects.burst(this.container.position.clone().setY(1), '#e46f5a', 4, {
      speed: 1.8, up: 1.4, life: 0.35, gravity: 4,
    });
    if (this.hp <= 0) this.die();
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.releaseBlocks();
    this.selected = false;
    this.commandActive = false;
    this.path = [];
    this.target = null;
    this.container.visible = false;
    this.baseRing.visible = false;
    this.selectionRing.visible = false;
    if (this.targetRing) this.targetRing.visible = false;
    if (this.destinationMarker) this.destinationMarker.visible = false;
    if (this.pathLine) this.pathLine.visible = false;
    this.deadTimer = this.type.respawn;
    this.game.runFlags.heroDeaths += 1;
    this.game.effects.ring(this.container.position.clone().setY(0.08), '#e46f5a', 1.8, 0.7, 0.2, 0.9);
    this.game.effects.burst(this.container.position.clone().setY(1.0), '#e46f5a', 18, {
      speed: 2.8, up: 2.2, life: 0.65, gravity: 3,
    });
    this.game.ui?.toast(`${this.type.name} 倒下了，${this.type.respawn} 秒后复活`, 'warn');
  }

  respawn() {
    this.alive = true;
    this.hp = this.maxHp * 0.5;
    this.deadTimer = 0;
    this.shieldTimer = 0;
    this.invulnTimer = 0;
    this.echoTimer = 0;
    this.container.visible = true;
    this.baseRing.visible = true;
    this.container.position.set(this.spawnPoint.x, 0, this.spawnPoint.z);
    this.path = [];
    this.target = null;
    this.selectionRing.visible = this.selected;
    this.drawHpBar();
    this.game.effects.ring(this.container.position.clone().setY(0.08), this.type.accent, 1.8, 0.7, 0.2, 0.9);
    this.game.effects.burst(this.container.position.clone().setY(1.0), this.type.accent, 16, {
      speed: 2.4, up: 2.4, life: 0.6, gravity: 2.5,
    });
    this.game.ui?.toast(`${this.type.name} 回到防线`, 'info');
  }

  syncPosition() {
    const p = this.container.position;
    this.modelRoot.position.y = 0;
    if (this.path.length && this.path[this.pathIndex]) {
      const next = this.path[this.pathIndex];
      const angle = Math.atan2(next.x - p.x, next.z - p.z);
      this.modelRoot.rotation.y = angle;
    }
  }

  update(dt, elapsed) {
    this.time += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt * 6);
    this.selectionMat.opacity = 0.62 + Math.sin(elapsed * 4) * 0.18;
    this.baseRingMat.opacity = 0.18 + Math.sin(elapsed * 2.2 + this.phase) * 0.05;
    this.modelRoot.scale.setScalar(1 + this.hitFlash * 0.035);

    if (!this.alive) {
      this.deadTimer = Math.max(0, this.deadTimer - dt);
      if (this.deadTimer <= 0) this.respawn();
      return;
    }

    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.ultimateCooldown = Math.max(0, this.ultimateCooldown - dt);
    this.ultimateEchoTimer = Math.max(0, this.ultimateEchoTimer - dt);
    this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.echoTimer = Math.max(0, this.echoTimer - dt);
    this.recentDamage = Math.max(0, this.recentDamage - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);

    this.blocked = this.blocked.filter((enemy) => {
      if (!enemy.alive || enemy.blockedBy !== this) return false;
      const distance = enemy.position.distanceTo(this.container.position);
      if (distance > 1.9) {
        enemy.blockedBy = null;
        return false;
      }
      return true;
    });

    if (this.recentDamage <= 0 && this.blocked.length === 0 && this.attackTimer <= 0.4) {
      const regen = this.type.role === 'assassin' ? 0.028 : 0.015;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * regen * dt);
    }

    // Move along the command path. While moving the hero does not grab new
    // enemies, so "walk away" is a real disengage.
    if (this.path.length && this.pathIndex < this.path.length) {
      const next = this.path[this.pathIndex];
      const dx = next.x - this.container.position.x;
      const dz = next.z - this.container.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.16) {
        this.pathIndex += 1;
        if (this.pathIndex >= this.path.length) {
          this.path = [];
          this.pathIndex = 0;
          this.destination = null;
          if (this.destinationMarker) this.destinationMarker.visible = false;
          if (this.pathLine) this.pathLine.visible = false;
        }
      } else {
        const step = Math.min(distance, this.type.speed * dt);
        this.container.position.x += (dx / distance) * step;
        this.container.position.z += (dz / distance) * step;
        this.modelRoot.rotation.y = Math.atan2(dx, dz);
        this.walk += dt * (6 + this.type.speed);
        const swing = Math.sin(this.walk);
        this.legs[0].rotation.x = swing * 0.5;
        this.legs[1].rotation.x = -swing * 0.5;
        this.arms[0].rotation.x = -swing * 0.4;
        this.arms[1].rotation.x = swing * 0.4;
        this.modelRoot.position.y = Math.abs(Math.sin(this.walk)) * 0.025;
      }
      this.updatePathVisuals(dt, elapsed);
      return;
    }

    // Grab nearby ground enemies up to the block cap.
    if (this.blocked.length < this.type.block) {
      for (const enemy of this.game.enemies) {
        if (!enemy.alive || enemy.type.flying || enemy.type.boss) continue;
        if (enemy.blockedBy && enemy.blockedBy !== this) continue;
        const distance = enemy.position.distanceTo(this.container.position);
        if (distance <= 1.05) {
          this.block(enemy);
          if (this.blocked.length >= this.type.block) break;
        }
      }
    }

    if (!this.target || !this.target.alive || this.target.blockedBy !== this) {
      let best = null;
      let bestDistance = Infinity;
      for (const enemy of this.blocked) {
        if (!enemy.alive) continue;
        const distance = enemy.position.distanceTo(this.container.position);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = enemy;
        }
      }
      if (!best) {
        for (const enemy of this.game.enemies) {
          if (!enemy.alive) continue;
          const distance = enemy.position.distanceTo(this.container.position);
          if (distance <= Math.max(3.8, this.attackRange + 0.8) && distance < bestDistance) {
            bestDistance = distance;
            best = enemy;
          }
        }
      }
      this.target = best;
    }

    if (this.blocked.length) {
      let closestBlocked = null;
      let closestDistance = Infinity;
      for (const enemy of this.blocked) {
        if (!enemy.alive) continue;
        const distance = enemy.position.distanceTo(this.container.position);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestBlocked = enemy;
        }
      }
      if (closestBlocked) this.target = closestBlocked;
    }

    if (this.target && this.target.alive) {
      const targetPosition = this.target.position;
      let dx = targetPosition.x - this.container.position.x;
      let dz = targetPosition.z - this.container.position.z;
      const distance = Math.hypot(dx, dz);
      this.modelRoot.rotation.y = Math.atan2(dx, dz);
      if (distance <= this.attackRange) {
        if (this.attackTimer <= 0) this.attack(this.target);
      } else if (distance <= 4.2) {
        // Small auto-chase window: the hero steps toward a nearby enemy
        // instead of standing still. Explicit move commands still win.
        const step = Math.min(distance - this.attackRange + 0.08, this.type.speed * 0.8 * dt);
        if (step > 0) {
          const nx = this.container.position.x + (dx / Math.max(distance, 0.001)) * step;
          const nz = this.container.position.z + (dz / Math.max(distance, 0.001)) * step;
          if (this.game.world.isWalkable(nx, nz)) {
            this.container.position.x = nx;
            this.container.position.z = nz;
            this.walk += dt * (6 + this.type.speed);
            const swing = Math.sin(this.walk);
            this.legs[0].rotation.x = swing * 0.5;
            this.legs[1].rotation.x = -swing * 0.5;
            this.arms[0].rotation.x = -swing * 0.4;
            this.arms[1].rotation.x = swing * 0.4;
          }
        }
      }
    }

    const speedSwing = Math.sin(elapsed * 2.4 + this.walk) * 0.03;
    this.legs[0].rotation.x = 0;
    this.legs[1].rotation.x = 0;
    this.arms[0].rotation.x = -0.08 + speedSwing;
    this.arms[1].rotation.x = 0.08 - speedSwing;
    this.modelRoot.position.y = Math.sin(elapsed * 1.6) * 0.012;
    this.hpSprite.visible = this.hp < this.maxHp - 0.1 || this.level > 1;
    this.selectionRing.visible = this.selected;
    const echoing = this.alive && (this.echoTimer > 0 || this.ultimateEchoTimer > 0);
    this.echoAura.visible = echoing;
    if (echoing) {
      this.echoAura.scale.setScalar((this.ultimateEchoTimer > 0 ? 7.0 : 5.0) + (this.auraRangeBonus || 0));
      this.echoAuraMat.opacity = 0.09 + Math.sin(elapsed * 3.4 + this.phase) * 0.035;
      this.echoAura.rotation.z += dt * 0.22;
    }
    const guarded = this.alive && (this.shieldTimer > 0 || this.invulnTimer > 0 || this.echoTimer > 0 || this.ultimateEchoTimer > 0);
    this.shieldBubble.visible = guarded;
    if (guarded) {
      const shielded = this.shieldTimer > 0;
      const echoing = !shielded && (this.echoTimer > 0 || this.ultimateEchoTimer > 0);
      this.shieldBubbleMat.color.set(shielded ? '#f4d27c' : echoing ? '#b8a6e8' : '#cfefff');
      this.shieldBubbleMat.opacity = 0.13 + Math.sin(elapsed * 6 + this.phase) * 0.05;
      this.shieldBubble.scale.setScalar(1 + Math.sin(elapsed * 4 + this.phase) * 0.03);
    }
    this.updatePathVisuals(dt, elapsed);
  }

  attack(target) {
    const skill = this.type.skill;
    let damage = this.damage;
    if (this.type.role === 'mage' && target.slowTimer > 0) damage *= 1.15;
    const slow = this.type.role === 'controller'
      ? 0.2 + this.slowBonus
      : this.type.role === 'mage' ? this.slowBonus : 0;
    const slowDur = this.type.role === 'controller' ? 1.2 : this.type.role === 'mage' && this.slowBonus > 0 ? 1.2 : 0;
    const origin = this.container.position.clone().setY(1.05);
    const aim = target.position.clone().setY(0.65);
    const wasAlive = target.alive;
    target.takeDamage(damage, { slow, slowDur });
    if (wasAlive && !target.alive) this.gainXp(target.type.boss ? 40 : 8);
    else this.gainXp(0.4);
    if (this.type.range > 2.2) {
      this.game.effects.beam(origin, aim, this.type.accent, 0.08);
      this.game.effects.burst(aim, this.type.accent, 4, {
        speed: 1.4, life: 0.28, gravity: 1,
      });
      this.game.sfx.shootGinkgo();
    } else {
      this.game.effects.burst(aim, this.type.accent, 5, {
        speed: 1.8, up: 1.2, life: 0.3, gravity: 3,
      });
      this.game.sfx.hit();
    }
    if (this.type.role === 'mage') {
      for (const enemy of this.game.enemies) {
        if (!enemy.alive || enemy === target) continue;
        if (enemy.position.distanceTo(target.position) <= 1.4 + this.splashBonus) {
          const wasAlive = enemy.alive;
          enemy.takeDamage(damage * 0.45, { slow: 0.25 + this.slowBonus, slowDur: 1.2 });
          if (wasAlive && !enemy.alive) this.gainXp(enemy.type.boss ? 40 : 8);
        }
      }
    }
    this.attackTimer = this.type.interval;
    this.hitFlash = 0.8;
  }

  dispose() {
    this.releaseBlocks();
    if (this.destinationMarker) {
      this.game.scene.remove(this.destinationMarker);
      this.destinationMat?.dispose();
      this.destinationMarker.traverse((object) => object.geometry?.dispose());
    }
    if (this.pathLine) {
      this.game.scene.remove(this.pathLine);
      this.pathLine.geometry.dispose();
      this.pathLineMat.dispose();
    }
    if (this.targetRing) {
      this.game.scene.remove(this.targetRing);
      this.targetRing.geometry.dispose();
      this.targetRingMat.dispose();
    }
    this.game.scene.remove(this.container);
    this.container.traverse((object) => {
      if (!object.isMesh && !object.isSprite) return;
      object.geometry?.dispose();
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      for (const mat of mats) {
        if (mat === this.selectionMat) continue;
        mat?.dispose();
      }
    });
    this.selectionMat.dispose();
    this.baseRingMat.dispose();
    this.baseRing.geometry.dispose();
    this.hpTexture.dispose();
  }
}
