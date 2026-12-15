import * as THREE from '../vendor/three.module.js';

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (min, max) => min + Math.random() * (max - min);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const smoothstep = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeCanvasTexture(width, height, draw, { repeatX = 1, repeatY = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
  }
  return texture;
}

export function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function makeLabelTexture(text, {
  width = 512,
  height = 160,
  background = 'rgba(18, 47, 72, 0.96)',
  color = '#f4ead7',
  border = 'rgba(231, 182, 76, 0.9)',
  font = '600 72px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',
  radius = 24,
  padding = 22,
  borderWidth = 4,
  vertical = false,
} = {}) {
  return makeCanvasTexture(width, height, (ctx) => {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = background;
    roundedRect(ctx, borderWidth, borderWidth, width - borderWidth * 2, height - borderWidth * 2, radius);
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (vertical) {
      const chars = [...text];
      const step = (height - padding * 2) / chars.length;
      chars.forEach((ch, i) => {
        ctx.fillText(ch, width / 2, padding + step * (i + 0.5));
      });
    } else {
      ctx.fillText(text, width / 2, height / 2 + 2, width - padding * 2);
    }
  });
}

export function makeSignMesh(text, {
  width = 2.4,
  height = 0.7,
  textureOptions = {},
} = {}) {
  const tex = makeLabelTexture(text, {
    width: 512,
    height: Math.round(512 * (height / width)),
    ...textureOptions,
  });
  const material = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}

export function shadowAll(root, cast = true, receive = true) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    const transparent = materials.some((mat) => mat && mat.transparent);
    obj.castShadow = cast && !transparent;
    obj.receiveShadow = receive;
  });
}

export function makePavingTexture() {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9a986';
    ctx.fillRect(0, 0, w, h);
    const brickW = w / 2;
    const brickH = h / 4;
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 3; col++) {
        const offset = row % 2 === 0 ? 0 : -brickW / 2;
        const x = col * brickW + offset;
        const y = row * brickH;
        const tint = 0.9 + ((row * 7 + col * 3) % 5) * 0.025;
        ctx.fillStyle = `rgb(${Math.round(205 * tint)}, ${Math.round(174 * tint)}, ${Math.round(138 * tint)})`;
        ctx.fillRect(x + 2, y + 2, brickW - 4, brickH - 4);
      }
    }
    ctx.strokeStyle = 'rgba(120, 92, 68, 0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row <= 4; row++) {
      ctx.beginPath();
      ctx.moveTo(0, row * brickH);
      ctx.lineTo(w, row * brickH);
      ctx.stroke();
    }
  }, { repeatX: 1, repeatY: 1 });
}

export function makeRadialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return makeCanvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function setShadows(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function disposeDeep(object) {
  object.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((mat) => {
        if (mat.map) mat.map.dispose();
        mat.dispose();
      });
    }
  });
}

/**
 * Merge a list of owned geometries into one non-indexed BufferGeometry.
 * Input geometries are disposed after copying.
 */
export function mergeGeometryList(geometries) {
  const positions = [];
  const normals = [];
  const uvs = [];
  for (const source of geometries) {
    if (!source) continue;
    const geometry = source.index ? source.toNonIndexed() : source;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const position = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    if (!position) {
      if (geometry !== source) geometry.dispose();
      source.dispose();
      continue;
    }
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      if (normal) {
        normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      } else {
        normals.push(0, 1, 0);
      }
      if (uv) {
        uvs.push(uv.getX(i), uv.getY(i));
      } else {
        uvs.push(0, 0);
      }
    }
    if (geometry !== source) geometry.dispose();
    source.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

