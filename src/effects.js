import * as THREE from '../vendor/three.module.js';
import { clamp } from './utils.js';

const PARTICLE_COUNT = 460;
const UP = new THREE.Vector3(0, 1, 0);
const RING_GEO = new THREE.RingGeometry(0.86, 1, 48);
const BEAM_GEO = new THREE.BoxGeometry(0.05, 1, 0.05);
const GLOW_TEX = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.positions = new Float32Array(PARTICLE_COUNT * 3);
    this.colors = new Float32Array(PARTICLE_COUNT * 3);
    this.particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      r: 0,
      g: 0,
      b: 0,
    }));
    this.cursor = 0;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.26,
        map: GLOW_TEX,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        toneMapped: false,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
    this.geometry = geometry;
    this.beams = [];
    this.rings = [];
    this.tmpColor = new THREE.Color();
  }

  burst(position, color, count = 10, {
    speed = 2.4,
    spread = 1,
    up = 1.6,
    gravity = 5,
    life = 0.55,
  } = {}) {
    const base = this.tmpColor.set(color);
    for (let i = 0; i < count; i++) {
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % PARTICLE_COUNT;
      const particle = this.particles[index];
      const angle = Math.random() * Math.PI * 2;
      const horizontal = speed * (0.25 + Math.random() * 0.75) * spread;
      this.positions[index * 3] = position.x + (Math.random() - 0.5) * 0.15;
      this.positions[index * 3 + 1] = position.y + (Math.random() - 0.5) * 0.15;
      this.positions[index * 3 + 2] = position.z + (Math.random() - 0.5) * 0.15;
      particle.vx = Math.cos(angle) * horizontal;
      particle.vz = Math.sin(angle) * horizontal;
      particle.vy = up * (0.45 + Math.random() * 0.8);
      particle.gravity = gravity;
      particle.life = life * (0.7 + Math.random() * 0.6);
      particle.maxLife = particle.life;
      particle.r = base.r;
      particle.g = base.g;
      particle.b = base.b;
      this.colors[index * 3] = base.r;
      this.colors[index * 3 + 1] = base.g;
      this.colors[index * 3 + 2] = base.b;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  beam(from, to, color = '#8ef0c3', duration = 0.16) {
    const length = from.distanceTo(to);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(BEAM_GEO, material);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
    mesh.scale.set(0.7, Math.max(0.02, length), 0.7);
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.beams.push({ mesh, material, life: duration, maxLife: duration });
  }

  ring(position, color = '#e7b64c', radius = 2.6, duration = 0.45, startScale = 0.25, opacity = 0.85) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(RING_GEO, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(position.x, position.y + 0.02, position.z);
    mesh.scale.setScalar(startScale);
    mesh.renderOrder = 5;
    this.scene.add(mesh);
    this.rings.push({
      mesh,
      material,
      life: duration,
      maxLife: duration,
      targetScale: radius,
      startScale,
      baseOpacity: opacity,
    });
  }

  update(dt) {
    if (dt <= 0) return;
    const positions = this.positions;
    const colors = this.colors;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const particle = this.particles[i];
      if (particle.life <= 0) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        colors[i * 3] = 0;
        colors[i * 3 + 1] = 0;
        colors[i * 3 + 2] = 0;
        continue;
      }
      particle.vy -= particle.gravity * dt;
      positions[i * 3] += particle.vx * dt;
      positions[i * 3 + 1] += particle.vy * dt;
      positions[i * 3 + 2] += particle.vz * dt;
      if (positions[i * 3 + 1] < 0.08) {
        positions[i * 3 + 1] = 0.08;
        particle.vy *= -0.25;
        particle.vx *= 0.7;
        particle.vz *= 0.7;
      }
      const fade = Math.pow(clamp(particle.life / particle.maxLife, 0, 1), 0.8);
      colors[i * 3] = particle.r * fade;
      colors[i * 3 + 1] = particle.g * fade;
      colors[i * 3 + 2] = particle.b * fade;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const beam = this.beams[i];
      beam.life -= dt;
      if (beam.life <= 0) {
        this.scene.remove(beam.mesh);
        beam.material.dispose();
        this.beams.splice(i, 1);
      } else {
        beam.material.opacity = (beam.life / beam.maxLife) * 0.95;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.life -= dt;
      if (ring.life <= 0) {
        this.scene.remove(ring.mesh);
        ring.material.dispose();
        this.rings.splice(i, 1);
      } else {
        const progress = 1 - ring.life / ring.maxLife;
        const scale = ring.startScale + (ring.targetScale - ring.startScale) * (1 - Math.pow(1 - progress, 2));
        ring.mesh.scale.setScalar(scale);
        ring.material.opacity = ring.baseOpacity * (1 - progress);
      }
    }
  }

  clear() {
    for (const beam of this.beams) {
      this.scene.remove(beam.mesh);
      beam.material.dispose();
    }
    this.beams.length = 0;
    for (const ring of this.rings) {
      this.scene.remove(ring.mesh);
      ring.material.dispose();
    }
    this.rings.length = 0;
    for (const particle of this.particles) particle.life = 0;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.colors[i * 3] = 0;
      this.colors[i * 3 + 1] = 0;
      this.colors[i * 3 + 2] = 0;
      this.positions[i * 3] = 0;
      this.positions[i * 3 + 1] = -50;
      this.positions[i * 3 + 2] = 0;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}

const leafGeometry = new THREE.IcosahedronGeometry(0.13, 0);
const leafMaterial = new THREE.MeshStandardMaterial({
  color: '#f1c455',
  emissive: '#b97a12',
  emissiveIntensity: 0.7,
  roughness: 0.5,
  toneMapped: false,
});
const bellGeometry = new THREE.IcosahedronGeometry(0.18, 1);
const bellMaterial = new THREE.MeshStandardMaterial({
  color: '#c9a352',
  emissive: '#6a4a13',
  emissiveIntensity: 0.55,
  roughness: 0.4,
  metalness: 0.35,
  toneMapped: false,
});

export class LeafProjectile {
  constructor(scene, game, tower, target, stats, origin) {
    this.scene = scene;
    this.game = game;
    this.target = target;
    this.stats = stats;
    this.mesh = new THREE.Mesh(leafGeometry, leafMaterial);
    this.mesh.position.copy(origin);
    this.mesh.castShadow = false;
    scene.add(this.mesh);
    this.life = 3;
    this.speed = 16;
    this.last = target.getAimPoint(new THREE.Vector3());
    this.spin = Math.random() * 6;
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) return false;
    const aim = this.target && this.target.alive
      ? this.target.getAimPoint(this.last)
      : this.last;
    const position = this.mesh.position;
    const dx = aim.x - position.x;
    const dy = aim.y - position.y;
    const dz = aim.z - position.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < 0.24) {
      if (this.target && this.target.alive) {
        this.target.takeDamage(this.stats.damage, {
          slow: this.stats.slow,
          slowDur: this.stats.slowDur,
        });
        this.game.sfx.hit();
      }
      this.game.effects.burst(position, '#f4d27c', 5, { speed: 1.4, life: 0.35, gravity: 2 });
      this.dispose();
      return false;
    }
    const step = Math.min(distance, this.speed * dt);
    position.x += (dx / distance) * step;
    position.y += (dy / distance) * step;
    position.z += (dz / distance) * step;
    this.mesh.rotation.x += dt * 14;
    this.mesh.rotation.y += dt * 9;
    this.spin += dt;
    return true;
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}

export class BellShot {
  constructor(scene, game, tower, target, stats, origin) {
    this.scene = scene;
    this.game = game;
    this.target = target;
    this.stats = stats;
    this.mesh = new THREE.Mesh(bellGeometry, bellMaterial);
    this.mesh.position.copy(origin);
    scene.add(this.mesh);
    this.start = origin.clone();
    this.end = target.alive ? target.getGroundPoint(new THREE.Vector3()) : origin.clone();
    this.t = 0;
    const distance = this.start.distanceTo(this.end);
    this.duration = clamp(distance / 13, 0.38, 0.85);
    this.arc = 1.1 + distance * 0.16;
    this.life = 3;
  }

  update(dt) {
    this.life -= dt;
    if (this.life <= 0) {
      this.dispose();
      return false;
    }
    if (this.target && this.target.alive) {
      this.target.getGroundPoint(this.end);
      this.end.y = 0.25;
    }
    this.t = Math.min(1, this.t + dt / this.duration);
    const x = THREE.MathUtils.lerp(this.start.x, this.end.x, this.t);
    const z = THREE.MathUtils.lerp(this.start.z, this.end.z, this.t);
    const y = THREE.MathUtils.lerp(this.start.y, this.end.y, this.t) + Math.sin(Math.PI * this.t) * this.arc;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.x += dt * 8;
    this.mesh.rotation.z += dt * 5;
    if (this.t >= 1) {
      this.game.applySplash(this.end, this.stats);
      this.dispose();
      return false;
    }
    return true;
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
