import * as THREE from '../vendor/three.module.js';
import {
  COLORS,
  WORLD,
  MAPS,
  PATH_POINTS,
  SIDE_PATHS,
  PADS,
  BUILDINGS,
} from './tuning.js';
import {
  clamp,
  damp,
  makeCanvasTexture,
  makeLabelTexture,
  makeSignMesh,
  makePavingTexture,
  makeRadialTexture,
  mergeGeometryList,
  roundedRect,
  seededRandom,
  setShadows,
  shadowAll,
} from './utils.js';

const UP = new THREE.Vector3(0, 1, 0);

function roundedRectShape(w, d, r) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -d / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + d - r);
  shape.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  shape.lineTo(x + r, y + d);
  shape.quadraticCurveTo(x, y + d, x, y + d - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  shape.closePath();
  return shape;
}

function createSlab(w, d, radius, depth, topMaterial, sideMaterial) {
  const shape = roundedRectShape(w, d, radius);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.18,
    bevelThickness: 0.16,
    bevelSegments: 2,
    curveSegments: 10,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox.max.y, 0);
  const mesh = new THREE.Mesh(geometry, [topMaterial, sideMaterial]);
  mesh.receiveShadow = true;
  return mesh;
}

function curveFromPoints(points, tension = 0.28) {
  return new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    tension,
  );
}

function createRibbonGeometry(curve, width, y, uvScale = 2.4) {
  const length = curve.getLength();
  const divisions = Math.max(48, Math.ceil(length * 8));
  const positions = [];
  const uvs = [];
  const indices = [];
  const normal = new THREE.Vector3();
  let distance = 0;
  let prev = curve.getPointAt(0);
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    normal.set(-tangent.z, 0, tangent.x).normalize();
    if (i > 0) distance += point.distanceTo(prev);
    prev = point;
    const half = width / 2;
    positions.push(
      point.x - normal.x * half, y, point.z - normal.z * half,
      point.x + normal.x * half, y, point.z + normal.z * half,
    );
    uvs.push(0, distance / uvScale, 1, distance / uvScale);
    if (i < divisions) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mergeStaticIsland(root) {
  root.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const isExcluded = (object) => {
    let node = object;
    while (node && node !== root) {
      if (node.userData.noMerge) return true;
      node = node.parent;
    }
    return false;
  };

  const shouldMerge = (object) => {
    if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh) return false;
    if (isExcluded(object)) return false;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.length !== 1) return false;
    const mat = materials[0];
    if (!mat || mat.transparent || mat.opacity < 0.999) return false;
    return true;
  };

  // Do not dispose geometry that is still referenced by a kept object.
  const keptGeometryIds = new Set();
  root.traverse((object) => {
    if (object.isMesh && object.geometry && !shouldMerge(object)) {
      keptGeometryIds.add(object.geometry.uuid);
    }
  });

  const groups = new Map();
  const originals = [];
  const matrix = new THREE.Matrix4();
  root.traverse((object) => {
    if (!shouldMerge(object)) return;
    const key = `${object.material.uuid}|${object.castShadow ? 1 : 0}|${object.receiveShadow ? 1 : 0}`;
    let bucket = groups.get(key);
    if (!bucket) {
      bucket = {
        material: object.material,
        castShadow: object.castShadow,
        receiveShadow: object.receiveShadow,
        geometries: [],
      };
      groups.set(key, bucket);
    }
    const geometry = object.geometry.clone();
    matrix.multiplyMatrices(inverseRoot, object.matrixWorld);
    geometry.applyMatrix4(matrix);
    bucket.geometries.push(geometry);
    originals.push(object);
  });

  for (const bucket of groups.values()) {
    if (!bucket.geometries.length) continue;
    const geometry = mergeGeometryList(bucket.geometries);
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.name = 'merged-static';
    root.add(mesh);
  }

  const disposed = new Set();
  for (const object of originals) {
    if (object.parent) object.parent.remove(object);
    const id = object.geometry.uuid;
    if (!keptGeometryIds.has(id) && !disposed.has(id)) {
      disposed.add(id);
      object.geometry.dispose();
    }
  }
}

export function buildWorld(scene, { mobile = false } = {}) {
  const rng = seededRandom(20251213);
  const time = { value: 0 };
  const animated = [];
  const banners = [];
  const clouds = [];
  const ducks = [];

  // ---------------------------------------------------------------- sky
  const makeSkyTexture = (stops) => makeCanvasTexture(8, 512, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  });
  const skyTextures = {
    autumn: makeSkyTexture([[0, '#a9cede'], [0.45, '#d4e6ed'], [0.72, '#f2ebdc'], [1, '#f6e7cd']]),
    winter: makeSkyTexture([[0, '#a9c6d7'], [0.42, '#d7e6ed'], [0.74, '#edf2f2'], [1, '#f4f1e9']]),
    spring: makeSkyTexture([[0, '#a9d3d3'], [0.45, '#d7eae2'], [0.74, '#f2ecdd'], [1, '#f7e9df']]),
  };
  scene.background = skyTextures.autumn;

  // ------------------------------------------------------------- lights
  scene.add(new THREE.AmbientLight(0xfff4e2, 0.28));

  const hemi = new THREE.HemisphereLight(0xdcedf7, 0xa08a6a, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffefd2, 2.35);
  sun.position.set(-16, 27, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  sun.shadow.camera.left = -27;
  sun.shadow.camera.right = 27;
  sun.shadow.camera.top = 21;
  sun.shadow.camera.bottom = -21;
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 65;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xb9d9ea, 0.55);
  fill.position.set(14, 12, -18);
  scene.add(fill);

  const THEMES = {
    autumn: {
      sky: skyTextures.autumn,
      hemiSky: '#dcedf7',
      hemiGround: '#a08a6a',
      sun: '#ffefd2',
      sunIntensity: 2.35,
      fill: '#b9d9ea',
      leaves: ['#e7b64c', '#f2ce6f', '#d9a13d', '#c9764f'],
      grass: '#a7c488',
      grassLight: '#b5cf96',
      trees: {
        ginkgo: ['#e6b04a', '#f0c96b', '#d9a13d'],
        green: ['#7aa268', '#8eb27a', '#6c945d'],
        red: ['#c46753', '#b55343', '#d07a5f'],
      },
    },
    winter: {
      sky: skyTextures.winter,
      hemiSky: '#e7f1fa',
      hemiGround: '#b8b4aa',
      sun: '#f2f6ff',
      sunIntensity: 2.1,
      fill: '#cfe4f2',
      leaves: ['#ffffff', '#e8f2fb', '#dce8f2', '#f6fbff'],
      grass: '#c7d4c8',
      grassLight: '#d5dfd3',
      trees: {
        ginkgo: ['#e6d49b', '#f0e1b4', '#d6c286'],
        green: ['#a2b7a5', '#b6c8b8', '#8fa397'],
        red: ['#c8aaa6', '#d7bcb8', '#b99b98'],
      },
    },
    spring: {
      sky: skyTextures.spring,
      hemiSky: '#e3f2ec',
      hemiGround: '#a7bd91',
      sun: '#fff2d9',
      sunIntensity: 2.25,
      fill: '#c7e3e2',
      leaves: ['#f0c5cf', '#eab0bd', '#d8e3b0', '#f4d8d8'],
      grass: '#a9cf8f',
      grassLight: '#b9da9d',
      trees: {
        ginkgo: ['#b8d28a', '#c9df9e', '#a5c478'],
        green: ['#7fb56f', '#94c682', '#6ba65f'],
        red: ['#e7a9b7', '#f0bcc8', '#d994a6'],
      },
    },
  };
  let leafPaletteUpdater = null;

  // ------------------------------------------------------------ materials
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    metalness: 0.02,
    ...extra,
  });
  const mats = {
    grass: material(COLORS.lawn, { roughness: 0.95 }),
    grassLight: material('#b5cf96', { roughness: 0.95 }),
    earth: material(COLORS.earth, { roughness: 1 }),
    stone: material(COLORS.stone, { roughness: 0.9 }),
    stoneDark: material(COLORS.stoneDark, { roughness: 0.92 }),
    path: material('#ffffff', { map: makePavingTexture(), roughness: 0.92 }),
    pathEdge: material('#ab8f6f', { roughness: 0.95 }),
    wall: material('#efe7d7'),
    wallWarm: material('#e7dcc8'),
    wallBlue: material('#d7e1e6'),
    glass: material('#6f9bb4', { roughness: 0.32, metalness: 0.15, emissive: '#132b3b', emissiveIntensity: 0.18 }),
    glassDark: material('#496f88', { roughness: 0.35, metalness: 0.12 }),
    roof: material('#2f5d84', { roughness: 0.72 }),
    roofDark: material('#244966', { roughness: 0.75 }),
    brick: material(COLORS.brick, { roughness: 0.9 }),
    brickDark: material(COLORS.brickDark, { roughness: 0.9 }),
    trunk: material('#7a5a3f', { roughness: 0.95 }),
    gold: material(COLORS.ginkgo, { roughness: 0.55, metalness: 0.18, emissive: '#5a3c0a', emissiveIntensity: 0.14 }),
    cream: material('#f2e8d4'),
    lake: material(COLORS.lake, { roughness: 0.24, metalness: 0.22, transparent: true, opacity: 0.94 }),
    lakeDeep: material(COLORS.lakeDeep, { roughness: 0.35, transparent: true, opacity: 0.55 }),
    steel: material('#5e7281', { roughness: 0.55, metalness: 0.35 }),
    darkSteel: material('#3f4e5a', { roughness: 0.6, metalness: 0.3 }),
    white: material('#f8f4ea'),
    hedge: material('#6f9459', { roughness: 0.98 }),
    soil: material('#a98663', { roughness: 1 }),
    red: material('#b95242', { roughness: 0.8 }),
    wood: material('#8b6648', { roughness: 0.92 }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: '#fff1c9',
      emissive: '#ffc862',
      emissiveIntensity: 1.3,
      toneMapped: false,
    }),
  };
  mats.path.map.wrapT = THREE.RepeatWrapping;
  mats.path.map.anisotropy = 8;

  // --------------------------------------------------------------- island
  const island = new THREE.Group();
  const grassSlab = createSlab(WORLD.islandW, WORLD.islandD, 3.2, 0.82, mats.grass, mats.earth);
  grassSlab.position.y = 0;
  island.add(grassSlab);

  const base = createSlab(WORLD.islandW + 1.4, WORLD.islandD + 1.4, 3.6, 1.6, mats.stoneDark, mats.stoneDark);
  base.position.y = -0.8;
  island.add(base);

  // dark underside plate for a model-diorama feel
  const underside = new THREE.Mesh(
    new THREE.BoxGeometry(WORLD.islandW + 0.6, 0.35, WORLD.islandD + 0.6),
    new THREE.MeshStandardMaterial({ color: '#5d5346', roughness: 1 }),
  );
  underside.position.y = -2.5;
  underside.receiveShadow = true;
  island.add(underside);
  scene.add(island);

  // soft shadow beneath the island
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 42),
    new THREE.MeshBasicMaterial({
      map: makeRadialTexture('rgba(54,66,66,0.34)', 'rgba(54,66,66,0)'),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = -2.75;
  scene.add(blob);

  // lawn variation patches
  const patchRng = seededRandom(77123);
  for (let i = 0; i < 14; i++) {
    const radius = 1.1 + patchRng() * 2.2;
    const patch = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 22),
      new THREE.MeshBasicMaterial({
        color: patchRng() > 0.5 ? '#b2cc93' : '#9dbb80',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(-18 + patchRng() * 36, 0.012, -13 + patchRng() * 26);
    patch.receiveShadow = true;
    island.add(patch);
  }

  // ---------------------------------------------------------------- maps
  const padBaseGeo = new THREE.CylinderGeometry(1.22, 1.32, 0.16, 24);
  const padTopGeo = new THREE.CylinderGeometry(1.02, 1.06, 0.1, 24);
  const padRingGeo = new THREE.TorusGeometry(1.08, 0.035, 6, 40);
  padRingGeo.rotateX(-Math.PI / 2);
  const plusMat = new THREE.MeshStandardMaterial({
    color: COLORS.ginkgoLight,
    emissive: COLORS.ginkgo,
    emissiveIntensity: 1.1,
    roughness: 0.4,
    toneMapped: false,
  });
  const plusShape = new THREE.Shape();
  const plusArm = 0.32;
  const plusThick = 0.095;
  const plusPoints = [
    [-plusThick, -plusArm], [plusThick, -plusArm], [plusThick, -plusThick],
    [plusArm, -plusThick], [plusArm, plusThick], [plusThick, plusThick],
    [plusThick, plusArm], [-plusThick, plusArm], [-plusThick, plusThick],
    [-plusArm, plusThick], [-plusArm, -plusThick], [-plusThick, -plusThick],
  ];
  plusShape.moveTo(plusPoints[0][0], plusPoints[0][1]);
  for (let i = 1; i < plusPoints.length; i++) plusShape.lineTo(plusPoints[i][0], plusPoints[i][1]);
  plusShape.closePath();
  const plusGeo = new THREE.ExtrudeGeometry(plusShape, { depth: 0.09, bevelEnabled: false });
  plusGeo.rotateX(-Math.PI / 2);

  function createPadGroup(pad, index, mapId) {
    const group = new THREE.Group();
    group.position.set(pad.x, 0, pad.z);
    group.userData.noMerge = true;
    const baseMesh = new THREE.Mesh(padBaseGeo, mats.stone);
    baseMesh.position.y = 0.08;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);
    const topMesh = new THREE.Mesh(padTopGeo, mats.grassLight);
    topMesh.position.y = 0.17;
    topMesh.receiveShadow = true;
    group.add(topMesh);

    const ringMat = new THREE.MeshStandardMaterial({
      color: COLORS.ginkgo,
      emissive: COLORS.ginkgo,
      emissiveIntensity: 0.7,
      roughness: 0.4,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(padRingGeo, ringMat);
    ring.position.y = 0.24;
    group.add(ring);

    const plus = new THREE.Mesh(plusGeo, plusMat);
    plus.position.y = 0.78;
    group.add(plus);
    island.add(group);

    return {
      index,
      mapId,
      x: pad.x,
      z: pad.z,
      group,
      base: baseMesh,
      top: topMesh,
      ring,
      ringMat,
      plus,
      tower: null,
      active: false,
      phase: index * 1.7 + mapId.length,
      setOccupied(occupied) {
        this.plus.visible = !occupied;
        this.ringMat.emissiveIntensity = occupied ? 0.2 : 0.7;
      },
    };
  }

  function buildMapRuntime(mapDef) {
    const mapCurve = curveFromPoints(mapDef.path);
    const length = mapCurve.getLength();
    const group = new THREE.Group();
    group.userData.noMerge = true;

    const edge = new THREE.Mesh(
      createRibbonGeometry(mapCurve, WORLD.pathWidth + 0.65, 0.03),
      mats.pathEdge,
    );
    edge.receiveShadow = true;
    edge.material.side = THREE.DoubleSide;
    group.add(edge);

    const road = new THREE.Mesh(
      createRibbonGeometry(mapCurve, WORLD.pathWidth, 0.06),
      mats.path,
    );
    road.receiveShadow = true;
    road.material.side = THREE.DoubleSide;
    group.add(road);

    const mapSideCurves = [];
    if (mapDef.id === 'siyuan') {
      for (const side of SIDE_PATHS) {
        const sideCurve = curveFromPoints(side.points, 0.3);
        mapSideCurves.push(sideCurve);
        const mesh = new THREE.Mesh(
          createRibbonGeometry(sideCurve, side.width, 0.075),
          mats.path,
        );
        mesh.material.side = THREE.DoubleSide;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }

    // Route readability: a warm ring at the entrance, a cool ring at the
    // core, and three chevrons showing the direction enemies walk.
    const spawnPoint = mapCurve.getPointAt(0.02);
    const spawnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.22, 28),
      new THREE.MeshBasicMaterial({
        color: '#f0c75e', transparent: true, opacity: 0.82,
        side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      }),
    );
    spawnRing.rotation.x = -Math.PI / 2;
    spawnRing.position.set(spawnPoint.x, 0.13, spawnPoint.z);
    group.add(spawnRing);

    const endPoint = mapCurve.getPointAt(0.985);
    const endRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.05, 28),
      new THREE.MeshBasicMaterial({
        color: '#78c6e8', transparent: true, opacity: 0.7,
        side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      }),
    );
    endRing.rotation.x = -Math.PI / 2;
    endRing.position.set(endPoint.x, 0.13, endPoint.z);
    group.add(endRing);

    const chevronMat = new THREE.MeshBasicMaterial({
      color: '#f4d27c', transparent: true, opacity: 0.82,
      depthWrite: false, toneMapped: false,
    });
    const chevronGeo = new THREE.ConeGeometry(0.42, 1.05, 4);
    for (const t of [0.2, 0.52, 0.82]) {
      const point = mapCurve.getPointAt(t);
      const tangent = mapCurve.getTangentAt(t);
      tangent.y = 0;
      if (tangent.lengthSq() < 0.0001) continue;
      tangent.normalize();
      const chevron = new THREE.Mesh(chevronGeo, chevronMat);
      chevron.position.set(point.x, 0.28, point.z);
      chevron.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      group.add(chevron);
    }

    const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.1, 44), mats.path);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(13.1, 0.08, -6.2);
    plaza.receiveShadow = true;
    group.add(plaza);
    const plazaRim = new THREE.Mesh(new THREE.RingGeometry(4.1, 4.4, 48), mats.pathEdge);
    plazaRim.rotation.x = -Math.PI / 2;
    plazaRim.position.set(13.1, 0.07, -6.2);
    plazaRim.receiveShadow = true;
    group.add(plazaRim);

    island.add(group);
    const pads = mapDef.pads.map((pad, index) => createPadGroup(pad, index, mapDef.id));
    return {
      id: mapDef.id,
      name: mapDef.name,
      theme: mapDef.theme,
      curve: mapCurve,
      curveLength: length,
      pathGroup: group,
      sideCurves: mapSideCurves,
      pads,
      hiddenTrees: new Set(),
    };
  }

  const mapRuntimes = {};
  for (const mapDef of Object.values(MAPS)) {
    mapRuntimes[mapDef.id] = buildMapRuntime(mapDef);
  }
  let activeRuntime = mapRuntimes.siyuan;
  for (const runtime of Object.values(mapRuntimes)) {
    const active = runtime === activeRuntime;
    runtime.pathGroup.visible = active;
    for (const pad of runtime.pads) pad.group.visible = active;
  }
  const curve = activeRuntime.curve;
  const sideCurves = activeRuntime.sideCurves;
  const padObjs = [];
  for (const runtime of Object.values(mapRuntimes)) padObjs.push(...runtime.pads);

  // ---------------------------------------------------------- navigation
  // Coarse walkability grid for the hero. Buildings, the lake and the fenced
  // orchard are blocked; paths, lawns and tower pads stay walkable.
  function buildNavigation() {
    const cell = 1;
    const minX = -WORLD.islandW / 2 + 1;
    const maxX = WORLD.islandW / 2 - 1;
    const minZ = -WORLD.islandD / 2 + 1;
    const maxZ = WORLD.islandD / 2 - 1;
    const cols = Math.floor((maxX - minX) / cell) + 1;
    const rows = Math.floor((maxZ - minZ) / cell) + 1;
    const blocked = new Uint8Array(cols * rows);
    const index = (col, row) => row * cols + col;
    const centerX = (col) => minX + col * cell;
    const centerZ = (row) => minZ + row * cell;

    const blockRect = (rect, pad = 0.65) => {
      const halfW = rect.w / 2 + pad;
      const halfD = rect.d / 2 + pad;
      for (let row = 0; row < rows; row++) {
        const z = centerZ(row);
        if (Math.abs(z - rect.z) > halfD) continue;
        for (let col = 0; col < cols; col++) {
          const x = centerX(col);
          if (Math.abs(x - rect.x) <= halfW) blocked[index(col, row)] = 1;
        }
      }
    };
    const blockEllipse = (ellipse, pad = 0.65) => {
      const rx = ellipse.rx + pad;
      const rz = ellipse.rz + pad;
      for (let row = 0; row < rows; row++) {
        const z = centerZ(row);
        const nz = (z - ellipse.z) / rz;
        if (Math.abs(nz) > 1) continue;
        for (let col = 0; col < cols; col++) {
          const x = centerX(col);
          const nx = (x - ellipse.x) / rx;
          if (nx * nx + nz * nz <= 1) blocked[index(col, row)] = 1;
        }
      }
    };

    for (const key of ['siyuan', 'library', 'hall', 'dorm']) blockRect(BUILDINGS[key]);
    blockEllipse(BUILDINGS.pond);
    blockEllipse(BUILDINGS.orchard);

    const inBounds = (col, row) => col >= 0 && row >= 0 && col < cols && row < rows;
    const walkableCell = (col, row) => inBounds(col, row) && !blocked[index(col, row)];

    function nearestWalkable(col, row, maxRadius = 6) {
      if (walkableCell(col, row)) return { col, row };
      for (let radius = 1; radius <= maxRadius; radius++) {
        let best = null;
        let bestDistance = Infinity;
        for (let dz = -radius; dz <= radius; dz++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
            const nx = col + dx;
            const nz = row + dz;
            if (!walkableCell(nx, nz)) continue;
            const distance = Math.hypot(dx, dz);
            if (distance < bestDistance) {
              bestDistance = distance;
              best = { col: nx, row: nz };
            }
          }
        }
        if (best) return best;
      }
      return null;
    }

    function isWalkable(x, z) {
      const col = Math.round((x - minX) / cell);
      const row = Math.round((z - minZ) / cell);
      return walkableCell(col, row);
    }

    function findPath(start, end) {
      if (!start || !end) return [];
      let startCell = {
        col: Math.round((start.x - minX) / cell),
        row: Math.round((start.z - minZ) / cell),
      };
      let endCell = {
        col: Math.round((end.x - minX) / cell),
        row: Math.round((end.z - minZ) / cell),
      };
      startCell = nearestWalkable(startCell.col, startCell.row, 4);
      endCell = nearestWalkable(endCell.col, endCell.row, 7);
      if (!startCell || !endCell) return [];
      const startPoint = isWalkable(start.x, start.z)
        ? { x: start.x, z: start.z }
        : { x: centerX(startCell.col), z: centerZ(startCell.row) };
      const endPoint = isWalkable(end.x, end.z)
        ? { x: end.x, z: end.z }
        : { x: centerX(endCell.col), z: centerZ(endCell.row) };
      if (startCell.col === endCell.col && startCell.row === endCell.row) {
        return [endPoint];
      }

      const total = cols * rows;
      const gScore = new Float32Array(total);
      gScore.fill(Infinity);
      const cameFrom = new Int32Array(total);
      cameFrom.fill(-1);
      const closed = new Uint8Array(total);
      const startIndex = index(startCell.col, startCell.row);
      const endIndex = index(endCell.col, endCell.row);
      const open = [startIndex];
      gScore[startIndex] = 0;
      const heuristic = (col, row) => Math.hypot(col - endCell.col, row - endCell.row);
      const directions = [
        [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
        [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
      ];

      while (open.length) {
        let bestAt = 0;
        let bestScore = Infinity;
        for (let i = 0; i < open.length; i++) {
          const idx = open[i];
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const score = gScore[idx] + heuristic(col, row);
          if (score < bestScore) {
            bestScore = score;
            bestAt = i;
          }
        }
        const current = open.splice(bestAt, 1)[0];
        if (current === endIndex) break;
        if (closed[current]) continue;
        closed[current] = 1;
        const col = current % cols;
        const row = Math.floor(current / cols);
        for (const [dx, dz, cost] of directions) {
          const nx = col + dx;
          const nz = row + dz;
          if (!walkableCell(nx, nz)) continue;
          if (dx !== 0 && dz !== 0) {
            if (!walkableCell(col + dx, row) || !walkableCell(col, row + dz)) continue;
          }
          const next = index(nx, nz);
          if (closed[next]) continue;
          const tentative = gScore[current] + cost;
          if (tentative >= gScore[next]) continue;
          cameFrom[next] = current;
          gScore[next] = tentative;
          if (!open.includes(next)) open.push(next);
        }
      }

      if (cameFrom[endIndex] === -1 && endIndex !== startIndex) return [];
      const cells = [];
      let cursor = endIndex;
      while (cursor !== -1 && cursor !== startIndex) {
        cells.push(cursor);
        cursor = cameFrom[cursor];
      }
      cells.reverse();
      const raw = cells.map((idx) => ({
        x: centerX(idx % cols),
        z: centerZ(Math.floor(idx / cols)),
      }));
      if (isWalkable(end.x, end.z)) raw.push({ x: end.x, z: end.z });

      // String pulling: keep only points needed to avoid obstacles.
      const segmentClear = (a, b) => {
        const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (cell * 0.5)));
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          if (!isWalkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
        }
        return true;
      };
      const path = [];
      let anchorPoint = startPoint;
      let i = 0;
      while (i < raw.length) {
        let farthest = i;
        for (let j = i + 1; j < raw.length; j++) {
          if (segmentClear(anchorPoint, raw[j])) farthest = j;
        }
        path.push(raw[farthest]);
        anchorPoint = raw[farthest];
        i = farthest + 1;
      }
      return path;
    }

    return { minX, maxX, minZ, maxZ, cell, cols, rows, isWalkable, findPath };
  }

  const navigation = buildNavigation();

  // ------------------------------------------------------------- core ring
  const coreRingMat = new THREE.MeshStandardMaterial({
    color: '#78c6e8',
    emissive: '#3a9bc5',
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.55,
    roughness: 0.4,
    toneMapped: false,
  });
  const coreRing = new THREE.Mesh(new THREE.RingGeometry(3.55, 3.8, 64), coreRingMat);
  coreRing.rotation.x = -Math.PI / 2;
  coreRing.position.set(13.3, 0.09, -6.4);
  coreRing.userData.noMerge = true;
  island.add(coreRing);

  // ------------------------------------------------------------- buildings
  const body = (w, h, d, mat, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const plane = (w, h, mat, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    return mesh;
  };

  // ---------------------------------------------------- map-specific landmarks
  function buildMapLandmarks(mapId) {
    const group = new THREE.Group();
    group.userData.noMerge = true;
    const stone = mats.stone;
    const dark = mats.stoneDark;
    const wood = mats.wood;
    const gold = mats.gold;
    const addSign = (text, x, z, width = 2.4) => {
      const sign = makeSignMesh(text, { width, height: width * 0.3 });
      sign.position.set(x, 1.75, z);
      group.add(sign);
      group.add(body(0.08, 1.6, 0.08, dark, x - width * 0.38, 0.8, z - 0.03));
      group.add(body(0.08, 1.6, 0.08, dark, x + width * 0.38, 0.8, z - 0.03));
    };
    const addStone = (x, z, w, h, d, mat = stone) => {
      group.add(body(w, h, d, mat, x, h / 2, z));
    };

    if (mapId === 'ginkgo') {
      addStone(-18.8, -11.8, 2.8, 0.5, 1.2, stone);
      addStone(-18.8, -11.8, 0.55, 2.3, 0.55, dark);
      addSign('银杏大道', -18.8, -11.8, 3.0);
      for (const [x, z, s] of [[-16.5, -13.2, 1], [-14.8, -12.6, .75], [-17.8, -13.8, .65]]) {
        const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.45 * s, 5), gold);
        leaf.rotation.x = -Math.PI / 2;
        leaf.position.set(x, 0.08, z);
        group.add(leaf);
      }
    } else if (mapId === 'fanghua') {
      addStone(-12.0, 4.2, 2.2, 0.55, 1.4, stone);
      addStone(-12.0, 4.2, 0.7, 2.4, 0.7, dark);
      addSign('饮水思源', -12.0, 4.2, 2.2);
      addStone(-10.2, 2.8, 1.2, 0.8, 0.8, stone);
    } else if (mapId === 'yifu') {
      addStone(7.8, 14.2, 3.6, 2.5, 2.4, mats.white);
      addStone(7.8, 14.2, 3.8, 0.3, 2.6, mats.roof);
      addSign('逸夫楼', 7.8, 14.2, 2.6);
      for (let i = -1; i <= 1; i++) {
        group.add(body(0.5, 0.5, 0.08, mats.glassDark, 7.8 + i * 0.9, 1.4, 15.42));
      }
    } else if (mapId === 'lab') {
      addStone(-17.0, 3.0, 2.8, 1.8, 2.2, mats.steel);
      addStone(-17.0, 3.0, 3.1, 0.25, 2.5, mats.darkSteel);
      addSign('轨道实验室', -17.0, 3.0, 2.8);
      group.add(body(0.12, 3.0, 0.12, mats.darkSteel, -18.4, 1.5, 2.0));
      group.add(body(0.7, 0.12, 0.12, mats.darkSteel, -18.4, 2.7, 2.0));
      group.add(body(0.4, 0.4, 0.08, gold, -18.4, 2.7, 2.0));
    } else if (mapId === 'history') {
      addStone(-17.0, 0.0, 3.4, 2.6, 2.2, mats.brick);
      addStone(-17.0, 0.0, 3.6, 0.25, 2.4, mats.brickDark);
      addSign('校史馆', -17.0, 0.0, 2.5);
      group.add(body(0.9, 0.5, 0.08, mats.gold, -17.0, 2.0, 1.13));
    } else if (mapId === 'sports') {
      addStone(-18.5, 14.6, 3.2, 0.6, 0.8, stone);
      addStone(-18.5, 14.6, 2.8, 0.45, 0.55, mats.red);
      addSign('校庆杯', -18.5, 14.6, 2.4);
      for (const x of [-15.8, -14.6, -13.4]) {
        group.add(body(0.55, 0.3, 0.5, wood, x, 0.2, 11.8));
      }
    }
    return group;
  }

  for (const runtime of Object.values(mapRuntimes)) {
    const landmark = buildMapLandmarks(runtime.id);
    if (landmark.children.length) {
      runtime.pathGroup.add(landmark);
      runtime.landmark = landmark;
    }
  }

  const siyuan = new THREE.Group();
  const siyuanWallMat = material('#efe7d7');
  const s = BUILDINGS.siyuan;
  siyuan.position.set(s.x, 0, s.z);
  siyuan.add(body(s.w + 1.2, 0.42, s.d + 1.2, mats.stone, 0, 0.21, 0));
  const mainBlock = body(s.w, 4.1, s.d, siyuanWallMat, 0, 2.45, 0);
  siyuan.add(mainBlock);
  // glass bands on the camera-facing facade
  const frontZ = s.d / 2 + 0.035;
  siyuan.add(plane(s.w - 0.8, 0.85, mats.glass, 0, 3.55, frontZ));
  siyuan.add(plane(s.w - 0.8, 0.55, mats.glassDark, 0, 1.4, frontZ));
  for (let i = -2; i <= 2; i++) {
    siyuan.add(plane(0.62, 1.55, mats.glassDark, i * 1.6, 2.35, frontZ + 0.01));
  }
  // entrance
  siyuan.add(body(3.5, 3.15, 0.9, mats.wallWarm, 0, 1.78, s.d / 2 + 0.35));
  siyuan.add(plane(2.35, 2.3, mats.glassDark, 0, 1.45, s.d / 2 + 0.83));
  for (let i = 0; i < 3; i++) {
    siyuan.add(body(4.2 - i * 0.4, 0.16, 0.45, mats.stone, 0, 0.08 + i * 0.12, s.d / 2 + 0.85 + i * 0.36));
  }
  const siyuanSign = makeSignMesh('思源楼', { width: 2.7, height: 0.72 });
  siyuanSign.position.set(0, 3.72, s.d / 2 + 0.9);
  siyuan.add(siyuanSign);

  // roof parapet
  siyuan.add(body(s.w + 0.3, 0.26, 0.22, mats.roofDark, 0, 4.62, s.d / 2 - 0.12));
  siyuan.add(body(s.w + 0.3, 0.26, 0.22, mats.roofDark, 0, 4.62, -s.d / 2 + 0.12));
  siyuan.add(body(0.22, 0.26, s.d, mats.roofDark, s.w / 2 - 0.12, 4.62, 0));
  siyuan.add(body(0.22, 0.26, s.d, mats.roofDark, -s.w / 2 + 0.12, 4.62, 0));

  // clock tower
  siyuan.add(body(2.9, 0.85, 2.5, mats.wallWarm, 0, 5.0, 0));
  siyuan.add(body(2.3, 3.0, 2.0, siyuanWallMat, 0, 6.9, 0));
  siyuan.add(plane(1.7, 0.18, mats.gold, 0, 8.28, 1.02));
  const clockFace = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f2e4';
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#a98533';
    ctx.stroke();
    ctx.fillStyle = '#28455e';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r1 = w / 2 - 24;
      const r2 = w / 2 - 38;
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.sin(a) * r1, h / 2 - Math.cos(a) * r1);
      ctx.lineTo(w / 2 + Math.sin(a) * r2, h / 2 - Math.cos(a) * r2);
      ctx.strokeStyle = '#28455e';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#a98533';
    ctx.fill();
  });
  const clockPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({ map: clockFace, transparent: true, toneMapped: false }),
  );
  clockPlane.position.set(0, 7.05, 1.03);
  siyuan.add(clockPlane);
  const hourHand = body(0.055, 0.5, 0.02, mats.roofDark, 0, 7.07, 1.05);
  hourHand.geometry.translate(0, 0.2, 0);
  const minuteHand = body(0.035, 0.7, 0.02, mats.steel, 0, 7.07, 1.06);
  minuteHand.geometry.translate(0, 0.3, 0);
  hourHand.userData.noMerge = true;
  minuteHand.userData.noMerge = true;
  siyuan.add(hourHand, minuteHand);
  // roof
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.15, 4), mats.roof);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.y = 8.95;
  towerRoof.castShadow = true;
  siyuan.add(towerRoof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mats.gold);
  finial.position.y = 9.65;
  siyuan.add(finial);

  // banners on the facade
  const mottoTex = makeLabelTexture('知行', {
    width: 160,
    height: 512,
    background: 'rgba(18,74,120,0.95)',
    border: 'rgba(231,182,76,0.9)',
    color: '#f7edd8',
    font: '600 100px "Noto Serif SC","Songti SC",serif',
    vertical: true,
    radius: 16,
    borderWidth: 5,
    padding: 36,
  });
  for (const x of [-4.2, 4.2]) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 1.7),
      new THREE.MeshBasicMaterial({ map: mottoTex, transparent: true, side: THREE.DoubleSide, toneMapped: false }),
    );
    banner.position.set(x, 2.7, frontZ + 0.04);
    siyuan.add(banner);
  }
  shadowAll(siyuan, true, true);
  island.add(siyuan);

  // library
  const library = new THREE.Group();
  const l = BUILDINGS.library;
  library.position.set(l.x, 0, l.z);
  library.add(body(l.w + 0.9, 0.35, l.d + 0.9, mats.stone, 0, 0.18, 0));
  library.add(body(l.w, l.h - 0.2, l.d, mats.wallWarm, 0, l.h / 2 + 0.3, 0));
  for (let i = 0; i < 3; i++) {
    library.add(plane(l.w - 0.8, 0.52, i % 2 === 0 ? mats.glass : mats.glassDark, 0, 1.3 + i * 1.25, l.d / 2 + 0.02));
  }
  library.add(body(l.w + 0.5, 0.22, l.d + 0.5, mats.roofDark, 0, l.h + 0.45, 0));
  const librarySign = makeSignMesh('图书馆', { width: 2.2, height: 0.62 });
  librarySign.position.set(0, 4.55, l.d / 2 + 0.1);
  library.add(librarySign);
  // rooftop study room
  library.add(body(2.6, 1.1, 1.9, mats.wallBlue, -1.4, l.h + 1.05, 0.2));
  library.add(body(2.9, 0.18, 2.2, mats.roof, -1.4, l.h + 1.65, 0.2));
  shadowAll(library, true, true);
  island.add(library);

  // Tianyou hall — a compact auditorium with a blue barrel roof
  const hall = new THREE.Group();
  const hcfg = BUILDINGS.hall;
  hall.position.set(hcfg.x, 0, hcfg.z);
  hall.add(body(hcfg.w + 1.0, 0.36, hcfg.d + 1.0, mats.stone, 0, 0.18, 0));
  hall.add(body(hcfg.w, hcfg.h, hcfg.d, mats.wallWarm, 0, hcfg.h / 2 + 0.34, 0));
  const hallFront = hcfg.d / 2 + 0.02;
  hall.add(plane(hcfg.w - 0.8, 0.58, mats.glass, 0, 1.42, hallFront));
  hall.add(body(2.3, 2.45, 0.55, mats.wallBlue, 0, 1.56, hcfg.d / 2 + 0.28));
  hall.add(plane(1.65, 1.9, mats.glassDark, 0, 1.36, hcfg.d / 2 + 0.57));
  for (const x of [-2.15, 2.15]) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.7, 10), mats.white);
    column.position.set(x, 1.72, hcfg.d / 2 + 0.62);
    column.castShadow = true;
    hall.add(column);
  }
  hall.add(body(5.2, 0.24, 1.25, mats.roofDark, 0, 2.98, hcfg.d / 2 + 0.4));
  const hallSign = makeSignMesh('天佑会堂', { width: 2.1, height: 0.55 });
  hallSign.position.set(0, 2.62, hcfg.d / 2 + 0.92);
  hall.add(hallSign);
  // A half-cylinder barrel roof: curve above, length along the z axis.
  const barrelGeo = new THREE.CylinderGeometry(2.9, 2.9, hcfg.d + 0.7, 24, 1, false, 0, Math.PI);
  barrelGeo.rotateX(-Math.PI / 2);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrelRoof = new THREE.Mesh(barrelGeo, mats.roof);
  barrelRoof.position.y = hcfg.h + 0.34;
  barrelRoof.castShadow = true;
  barrelRoof.receiveShadow = true;
  hall.add(barrelRoof);
  for (const x of [-2.9, 2.9]) {
    hall.add(body(0.08, 0.08, hcfg.d + 0.7, mats.gold, x, hcfg.h + 0.36, 0));
  }
  // front arch accent
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(2.9, 0.055, 6, 24, Math.PI),
    mats.gold,
  );
  arch.position.set(0, hcfg.h + 0.34, hcfg.d / 2 + 0.36);
  hall.add(arch);
  shadowAll(hall, true, true);
  island.add(hall);

  // dorms
  const dorm = new THREE.Group();
  const d = BUILDINGS.dorm;
  dorm.position.set(d.x, 0, d.z);
  dorm.add(body(d.w + 0.8, 0.3, d.d + 0.8, mats.stone, 0, 0.15, 0));
  dorm.add(body(d.w, d.h, d.d, mats.wallBlue, 0, d.h / 2 + 0.3, 0));
  for (let f = 0; f < 3; f++) {
    for (let i = -2; i <= 2; i++) {
      dorm.add(plane(0.62, 0.5, mats.glassDark, i * 1.25, 1.35 + f * 1.05, d.d / 2 + 0.02));
    }
  }
  dorm.add(body(d.w + 0.3, 0.18, d.d + 0.3, mats.roofDark, 0, d.h + 0.4, 0));
  const dormSign = makeSignMesh('学苑公寓', { width: 2.3, height: 0.55 });
  dormSign.position.set(0, 4.15, d.d / 2 + 0.08);
  dorm.add(dormSign);
  dorm.add(body(2.4, 1.4, 1.7, mats.wallWarm, -1.8, 0.95, d.d / 2 + 0.9));
  shadowAll(dorm, true, true);
  island.add(dorm);

  // ---------------------------------------------------------------- pond
  const pond = new THREE.Group();
  const p = BUILDINGS.pond;
  pond.position.set(p.x, 0, p.z);
  const pondRim = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.1, 8, 56),
    mats.stone,
  );
  pondRim.rotation.x = -Math.PI / 2;
  pondRim.scale.set(p.rx, p.rz, 1);
  pondRim.position.y = 0.035;
  pond.add(pondRim);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    mats.lake,
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(p.rx - 0.06, p.rz - 0.06, 1);
  water.position.y = 0.05;
  water.receiveShadow = true;
  pond.add(water);
  const waterDeep = new THREE.Mesh(
    new THREE.CircleGeometry(1, 36),
    mats.lakeDeep,
  );
  waterDeep.rotation.x = -Math.PI / 2;
  waterDeep.scale.set(p.rx * 0.62, p.rz * 0.55, 1);
  waterDeep.position.set(0.35, 0.062, -0.2);
  pond.add(waterDeep);
  // bridge
  const bridge = new THREE.Group();
  bridge.position.set(0.3, 0.11, 0);
  const deck = body(2.7, 0.12, 0.75, mats.wood, 0, 0, 0);
  bridge.add(deck);
  for (const z of [-0.36, 0.36]) {
    bridge.add(body(2.7, 0.08, 0.06, mats.white, 0, 0.22, z));
    for (const x of [-1.15, 0, 1.15]) {
      bridge.add(body(0.07, 0.32, 0.06, mats.white, x, 0.1, z));
    }
  }
  pond.add(bridge);
  // lotus pads
  for (let i = 0; i < 5; i++) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.22 + rng() * 0.1, 10), mats.hedge);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-1.5 + rng() * 2.2, 0.07, -1.2 + rng() * 1.1);
    pond.add(pad);
  }
  // ducks
  for (let i = 0; i < 2; i++) {
    const duck = new THREE.Group();
    const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mats.white);
    duckBody.scale.z = 1.35;
    duck.add(duckBody);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.white);
    head.position.set(0, 0.17, 0.16);
    duck.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 5), mats.gold);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.16, 0.28);
    duck.add(beak);
    duck.position.set(-1 + i * 1.8, 0.13, 0.5 - i * 1.3);
    duck.userData.phase = i * 2.1;
    duck.userData.home = duck.position.clone();
    duck.userData.noMerge = true;
    pond.add(duck);
    ducks.push(duck);
  }
  const pondSign = makeSignMesh('明湖', { width: 1.1, height: 0.5 });
  pondSign.position.set(p.rx + 0.2, 0.85, 0.8);
  const pondSignPole = body(0.08, 0.8, 0.08, mats.steel, p.rx + 0.2, 0.4, 0.8);
  pond.add(pondSignPole, pondSign);
  island.add(pond);

  // -------------------------------------------------------------- orchard
  const orchard = new THREE.Group();
  const o = BUILDINGS.orchard;
  orchard.position.set(o.x, 0, o.z);
  const orchardGround = new THREE.Mesh(new THREE.CircleGeometry(1, 36), mats.soil);
  orchardGround.rotation.x = -Math.PI / 2;
  orchardGround.scale.set(o.rx, o.rz, 1);
  orchardGround.position.y = 0.028;
  orchardGround.receiveShadow = true;
  orchard.add(orchardGround);
  // hedge fence with a gate gap on the camera side
  orchard.add(body(o.rx * 2 + 0.4, 0.42, 0.32, mats.hedge, 0, 0.23, -o.rz - 0.15));
  orchard.add(body(0.32, 0.42, o.rz * 2 + 0.4, mats.hedge, -o.rx - 0.15, 0.23, 0));
  orchard.add(body(0.32, 0.42, o.rz * 2 + 0.4, mats.hedge, o.rx + 0.15, 0.23, 0));
  orchard.add(body(2.6, 0.42, 0.32, mats.hedge, -o.rx + 1.7, 0.23, o.rz + 0.15));
  orchard.add(body(2.2, 0.42, 0.32, mats.hedge, o.rx - 2.1, 0.23, o.rz + 0.15));
  orchard.add(body(1.0, 0.02, 1.4, mats.path, 0.4, 0.05, o.rz + 0.15));
  const orchardSign = makeSignMesh('红果园', { width: 1.7, height: 0.55 });
  orchardSign.position.set(-o.rx + 0.1, 1.05, o.rz + 1.1);
  const orchardPole = body(0.08, 0.9, 0.08, mats.steel, -o.rx + 0.1, 0.45, o.rz + 1.1);
  orchard.add(orchardPole, orchardSign);
  island.add(orchard);

  // ----------------------------------------------------------- flower beds
  const flowerBeds = [
    { x: 1.4, z: 6.6, rx: 1.7, rz: 0.9, color: '#d9785f' },
    { x: -3.2, z: 5.4, rx: 1.4, rz: 0.8, color: '#e8b64c' },
    { x: 8.6, z: -8.6, rx: 1.5, rz: 0.85, color: '#c96f8a' },
  ];
  const flowerRng = seededRandom(4471);
  for (const bed of flowerBeds) {
    const group = new THREE.Group();
    group.position.set(bed.x, 0, bed.z);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(1, 26), mats.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.scale.set(bed.rx, bed.rz, 1);
    soil.position.y = 0.035;
    soil.receiveShadow = true;
    group.add(soil);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 34), mats.hedge);
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(bed.rx, bed.rz, 1);
    rim.position.y = 0.11;
    rim.castShadow = false;
    group.add(rim);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: bed.color,
      roughness: 0.65,
      emissive: bed.color,
      emissiveIntensity: 0.08,
    });
    const stemMat = material('#6f9459', { roughness: 0.95 });
    const stemGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.32, 4);
    const bloomGeo = new THREE.SphereGeometry(0.075, 6, 5);
    const leafGeo = new THREE.IcosahedronGeometry(0.09, 0);
    for (let i = 0; i < 11; i++) {
      const angle = flowerRng() * Math.PI * 2;
      const radius = Math.sqrt(flowerRng()) * 0.8;
      const x = Math.cos(angle) * radius * bed.rx;
      const z = Math.sin(angle) * radius * bed.rz;
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(x, 0.19, z);
      group.add(stem);
      const bloom = new THREE.Mesh(bloomGeo, flowerMat);
      bloom.position.set(x, 0.37, z);
      group.add(bloom);
    }
    for (let i = 0; i < 4; i++) {
      const bush = new THREE.Mesh(leafGeo, stemMat);
      const angle = flowerRng() * Math.PI * 2;
      bush.position.set(
        Math.cos(angle) * bed.rx * 0.72,
        0.12,
        Math.sin(angle) * bed.rz * 0.72,
      );
      bush.scale.set(1.2, 0.7, 1.2);
      group.add(bush);
    }
    shadowAll(group, false, true);
    island.add(group);
  }

  // ---------------------------------------------------------------- trees
  const treeData = [];
  const addTree = (x, z, kind, scale, orchardFruit = false) => {
    treeData.push({ x, z, kind, scale, orchardFruit });
  };

  // curated ginkgo avenue along the first stretch of the road
  const avenueSamples = [
    [0.045, -2.1], [0.075, 2.2], [0.11, -2.3], [0.145, 2.4],
    [0.19, -2.4], [0.235, 2.5], [0.275, -2.3], [0.315, 2.3],
  ];
  for (const [t, offset] of avenueSamples) {
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const nx = -tangent.z;
    const nz = tangent.x;
    addTree(point.x + nx * offset, point.z + nz * offset, 'ginkgo', 1.15 + rng() * 0.35);
  }

  // red orchard trees
  const orchardTrees = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const x = o.x - 3.1 + col * 2.05 + (rng() - 0.5) * 0.4;
      const z = o.z - 1.0 + row * 1.9 + (rng() - 0.5) * 0.3;
      addTree(x, z, 'red', 0.85 + rng() * 0.2, true);
      orchardTrees.push({ x, z, scale: 0.85 });
    }
  }

  // scatter
  const nearestPathDistance = (x, z) => {
    let best = Infinity;
    for (let i = 0; i <= 80; i++) {
      const point = curve.getPointAt(i / 80);
      const d = Math.hypot(point.x - x, point.z - z);
      if (d < best) best = d;
    }
    for (const side of sideCurves) {
      for (let i = 0; i <= 30; i++) {
        const point = side.getPointAt(i / 30);
        const d = Math.hypot(point.x - x, point.z - z);
        if (d < best) best = d;
      }
    }
    return best;
  };
  const isFree = (x, z, radius = 1.1) => {
    if (Math.abs(x) > WORLD.islandW / 2 - 1.2 || Math.abs(z) > WORLD.islandD / 2 - 1.2) return false;
    if (nearestPathDistance(x, z) < WORLD.pathWidth / 2 + radius + 0.5) return false;
    // keep the garden railway and the west gate clear
    if (x > -17.4 && x < -7.6 && z > 12.9) return false;
    const gatePoint = curve.getPointAt(0.035);
    if (Math.hypot(x - gatePoint.x, z - gatePoint.z) < 2.8) return false;
    for (const pad of mapRuntimes.siyuan.pads) {
      if (Math.hypot(pad.x - x, pad.z - z) < 2.0 + radius * 0.4) return false;
    }
    for (const bed of flowerBeds) {
      const nx = (x - bed.x) / (bed.rx + radius + 0.35);
      const nz = (z - bed.z) / (bed.rz + radius + 0.35);
      if (nx * nx + nz * nz < 1) return false;
    }
    for (const b of Object.values(BUILDINGS)) {
      if (b.w) {
        if (Math.abs(x - b.x) < b.w / 2 + radius + 0.6 && Math.abs(z - b.z) < b.d / 2 + radius + 0.6) return false;
      } else if (b.r) {
        if (Math.hypot(x - b.x, z - b.z) < b.r + radius + 0.9) return false;
      } else if (b.rx) {
        if (Math.hypot((x - b.x) / (b.rx + radius + 0.6), (z - b.z) / (b.rz + radius + 0.6)) < 1) return false;
      }
    }
    return true;
  };

  const treeKinds = ['ginkgo', 'ginkgo', 'green', 'green', 'red', 'ginkgo'];
  for (let attempts = 0; attempts < 900 && treeData.length < 105; attempts++) {
    const x = -20 + rng() * 40;
    const z = -14 + rng() * 28;
    if (!isFree(x, z, 1.15)) continue;
    const kind = treeKinds[(rng() * treeKinds.length) | 0];
    addTree(x, z, kind, 0.72 + rng() * 0.42);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.085, 0.135, 0.95, 5);
  const canopyGeo = new THREE.IcosahedronGeometry(0.78, 0);
  const trunkMat = mats.trunk;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeData.length);
  const canopyInst = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }),
    treeData.length * 2,
  );
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = false;

  const kindColors = {
    ginkgo: ['#e6b04a', '#f0c96b', '#d9a13d'],
    green: ['#7aa268', '#8eb27a', '#6c945d'],
    red: ['#c46753', '#b55343', '#d07a5f'],
  };
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const color = new THREE.Color();
  const trunkMatrices = [];
  const canopyMatrices = [];
  let canopyIndex = 0;
  const canopyKinds = [];
  treeData.forEach((tree, i) => {
    const s = tree.scale;
    matrix.compose(
      new THREE.Vector3(tree.x, 0.45 * s, tree.z),
      quat.identity(),
      new THREE.Vector3(s, s, s),
    );
    trunkInst.setMatrixAt(i, matrix);
    trunkMatrices.push(matrix.clone());

    const palette = kindColors[tree.kind];
    for (let layer = 0; layer < 2; layer++) {
      const layerScale = layer === 0 ? s * (1.0 + rng() * 0.15) : s * 0.62;
      const offsetX = layer === 0 ? 0 : (rng() - 0.5) * 0.55 * s;
      const offsetZ = layer === 0 ? 0 : (rng() - 0.5) * 0.55 * s;
      const offsetY = layer === 0 ? 1.32 * s : 1.72 * s;
      matrix.compose(
        new THREE.Vector3(tree.x + offsetX, offsetY, tree.z + offsetZ),
        quat.identity(),
        new THREE.Vector3(layerScale, layerScale * (layer === 0 ? 1 : 0.9), layerScale),
      );
      canopyInst.setMatrixAt(canopyIndex, matrix);
      canopyMatrices.push(matrix.clone());
      color.set(palette[(rng() * palette.length) | 0]);
      color.offsetHSL((rng() - 0.5) * 0.015, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.04);
      canopyInst.setColorAt(canopyIndex, color);
      canopyKinds.push(tree.kind);
      canopyIndex++;
    }
  });
  island.add(trunkInst, canopyInst);

  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const runtime of Object.values(mapRuntimes)) {
    const samples = runtime.curve.getSpacedPoints(84);
    for (let i = 0; i < treeData.length; i++) {
      const tree = treeData[i];
      let hidden = false;
      for (const point of samples) {
        if (Math.hypot(point.x - tree.x, point.z - tree.z) < WORLD.pathWidth / 2 + 0.9) {
          hidden = true;
          break;
        }
      }
      if (!hidden) {
        for (const pad of runtime.pads) {
          if (Math.hypot(pad.x - tree.x, pad.z - tree.z) < 2.0) {
            hidden = true;
            break;
          }
        }
      }
      if (hidden) runtime.hiddenTrees.add(i);
    }
  }

  function applyTreeMask(mapId) {
    const hidden = (mapRuntimes[mapId] || mapRuntimes.siyuan).hiddenTrees;
    for (let i = 0; i < treeData.length; i++) {
      trunkInst.setMatrixAt(i, hidden.has(i) ? zeroMatrix : trunkMatrices[i]);
      canopyInst.setMatrixAt(i * 2, hidden.has(i) ? zeroMatrix : canopyMatrices[i * 2]);
      canopyInst.setMatrixAt(i * 2 + 1, hidden.has(i) ? zeroMatrix : canopyMatrices[i * 2 + 1]);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
  }
  applyTreeMask('siyuan');

  // tiny red fruits on the orchard trees
  const fruitGeo = new THREE.SphereGeometry(0.075, 6, 5);
  const fruitMat = new THREE.MeshStandardMaterial({ color: '#c33f31', roughness: 0.55, emissive: '#3a0703', emissiveIntensity: 0.2 });
  const fruits = new THREE.InstancedMesh(fruitGeo, fruitMat, orchardTrees.length * 5);
  let fruitIndex = 0;
  for (const tree of orchardTrees) {
    for (let i = 0; i < 5; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * 0.55 * tree.scale;
      matrix.compose(
        new THREE.Vector3(tree.x + Math.cos(a) * r, 1.05 + rng() * 0.55, tree.z + Math.sin(a) * r),
        quat.identity(),
        new THREE.Vector3(1, 1, 1),
      );
      fruits.setMatrixAt(fruitIndex++, matrix);
    }
  }
  island.add(fruits);

  // ---------------------------------------------------------------- gate
  const gate = new THREE.Group();
  const gatePoint = curve.getPointAt(0.035);
  const gateTangent = curve.getTangentAt(0.035);
  const gateNormal = new THREE.Vector3(-gateTangent.z, 0, gateTangent.x).normalize();
  gate.position.set(gatePoint.x, 0, gatePoint.z);
  gate.rotation.y = Math.atan2(gateTangent.x, gateTangent.z);
  const gateLeft = body(0.7, 2.6, 0.7, mats.brick, 0, 1.3, 1.9);
  const gateRight = body(0.7, 2.6, 0.7, mats.brick, 0, 1.3, -1.9);
  gate.add(gateLeft, gateRight);
  gate.add(body(0.75, 0.4, 4.7, mats.brickDark, 0, 2.7, 0));
  gate.add(body(0.4, 0.22, 5.1, mats.roofDark, 0, 2.98, 0));
  const gateSignTex = makeLabelTexture('红果园', {
    width: 1024,
    height: 300,
    background: 'rgba(20,64,102,0.97)',
    border: 'rgba(231,182,76,0.95)',
    color: '#f6ecd7',
    font: '600 112px "Noto Serif SC","Songti SC","Noto Sans SC",serif',
    radius: 26,
    borderWidth: 6,
    padding: 30,
  });
  const gateSignMat = new THREE.MeshBasicMaterial({ map: gateSignTex, transparent: true, toneMapped: false, side: THREE.DoubleSide });
  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.95), gateSignMat);
  gateSign.rotation.y = Math.PI / 2;
  gateSign.position.set(0, 2.7, 0);
  gate.add(gateSign);
  for (const z of [-1.9, 1.9]) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      mats.lampGlow,
    );
    lamp.position.set(-0.38, 2.05, z);
    gate.add(lamp);
  }
  shadowAll(gate, true, true);
  island.add(gate);

  // -------------------------------------------------------------- mini train
  const trainGroup = new THREE.Group();
  const trackZ = 14.1;
  const trackX0 = -16.4;
  const trackX1 = -8.6;
  const railMat = mats.steel;
  for (const dz of [-0.26, 0.26]) {
    const rail = body(trackX1 - trackX0, 0.06, 0.07, railMat, (trackX0 + trackX1) / 2, 0.12, trackZ + dz);
    island.add(rail);
  }
  for (let x = trackX0; x <= trackX1; x += 0.65) {
    const sleeper = body(0.12, 0.07, 0.75, mats.trunk, x, 0.06, trackZ);
    island.add(sleeper);
  }
  const loco = new THREE.Group();
  const engine = body(0.85, 0.5, 0.55, mats.brick, 0, 0.52, 0);
  loco.add(engine);
  loco.add(body(0.4, 0.38, 0.5, mats.brickDark, 0.3, 0.78, 0));
  const smokestack = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.3, 8), mats.darkSteel);
  smokestack.position.set(-0.26, 0.88, 0);
  loco.add(smokestack);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mats.gold);
  dome.position.set(-0.02, 0.84, 0);
  loco.add(dome);
  const wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12);
  wheelGeo.rotateX(Math.PI / 2);
  const wheels = [];
  for (const x of [-0.28, 0.28]) {
    for (const z of [-0.3, 0.3]) {
      const wheel = new THREE.Mesh(wheelGeo, mats.darkSteel);
      wheel.position.set(x, 0.25, z);
      loco.add(wheel);
      wheels.push(wheel);
    }
  }
  const car1Group = new THREE.Group();
  car1Group.position.x = -0.98;
  car1Group.add(body(0.72, 0.4, 0.5, mats.wallWarm, 0, 0.47, 0));
  for (let i = 0; i < 2; i++) {
    const w = new THREE.Mesh(wheelGeo, mats.darkSteel);
    w.position.set(-0.2 + i * 0.4, 0.25, 0.28);
    car1Group.add(w);
    const w2 = new THREE.Mesh(wheelGeo, mats.darkSteel);
    w2.position.set(-0.2 + i * 0.4, 0.25, -0.28);
    car1Group.add(w2);
  }
  const car2 = new THREE.Group();
  car2.position.x = -1.9;
  car2.add(body(0.7, 0.38, 0.5, mats.wallWarm, 0, 0.46, 0));
  loco.add(car1Group, car2);
  loco.position.set(trackX0 + 0.8, 0.12, trackZ);
  loco.rotation.y = Math.PI / 2;
  loco.userData.noMerge = true;
  shadowAll(loco, true, true);
  island.add(loco);
  const train = { group: loco, wheels, minX: trackX0 + 0.7, maxX: trackX1 - 1.1, phase: 0.3 };

  // --------------------------------------------------------------- props
  // lamp posts with 知行 banners
  const bannerTex = makeLabelTexture('知行', {
    width: 160,
    height: 480,
    background: 'rgba(18,74,120,0.92)',
    border: 'rgba(231,182,76,0.9)',
    color: '#f7edd8',
    font: '600 96px "Noto Serif SC","Songti SC",serif',
    vertical: true,
    radius: 14,
    borderWidth: 5,
    padding: 30,
  });
  const lampPositions = [
    [0.07, 2.8], [0.17, -2.9], [0.27, 3.0], [0.4, -3.0],
    [0.52, 3.0], [0.64, -3.1], [0.77, 3.1], [0.9, -3.2],
  ];
  for (let i = 0; i < lampPositions.length; i++) {
    const [t, offset] = lampPositions[i];
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const nx = -tangent.z;
    const nz = tangent.x;
    const x = point.x + nx * offset;
    const z = point.z + nz * offset;
    if (!isFree(x, z, 0.6)) continue;
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), mats.darkSteel);
    pole.position.y = 0.95;
    pole.castShadow = true;
    lamp.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), mats.darkSteel);
    arm.position.set(0.15, 1.88, 0);
    lamp.add(arm);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 8),
      mats.lampGlow,
    );
    bulb.position.set(0.32, 1.82, 0);
    lamp.add(bulb);
    const bannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 1.2),
      new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true, side: THREE.DoubleSide, toneMapped: false }),
    );
    bannerMesh.position.set(-0.02, 1.28, 0.23);
    bannerMesh.rotation.y = Math.atan2(tangent.x, tangent.z) + Math.PI / 2;
    bannerMesh.userData.noMerge = true;
    lamp.add(bannerMesh);
    banners.push({ mesh: bannerMesh, phase: i * 1.2 });
    island.add(lamp);
  }

  // benches
  for (const [x, z, rot] of [[-10.2, -7.1, 0.4], [-7.8, 6.4, -0.6], [10.8, 9.1, 0.2]]) {
    if (!isFree(x, z, 0.8)) continue;
    const bench = new THREE.Group();
    bench.position.set(x, 0, z);
    bench.rotation.y = rot;
    bench.add(body(1.0, 0.08, 0.34, mats.trunk, 0, 0.42, 0));
    bench.add(body(1.0, 0.35, 0.07, mats.trunk, 0, 0.65, -0.16));
    for (const dx of [-0.38, 0.38]) {
      bench.add(body(0.07, 0.4, 0.3, mats.darkSteel, dx, 0.2, 0));
    }
    shadowAll(bench, true, true);
    island.add(bench);
  }

  // bicycles near the dorm
  const bikeMat = mats.darkSteel;
  for (let i = 0; i < 3; i++) {
    const bike = new THREE.Group();
    bike.position.set(-19.1 + i * 0.85, 0, -9.5 + (i % 2) * 0.4);
    bike.rotation.y = -0.3;
    const wheelF = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 14), bikeMat);
    wheelF.position.set(0.25, 0.19, 0);
    bike.add(wheelF);
    const wheelB = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 6, 14), bikeMat);
    wheelB.position.set(-0.25, 0.19, 0);
    bike.add(wheelB);
    const frame = body(0.5, 0.045, 0.045, mats.brick, 0, 0.3, 0);
    frame.rotation.z = 0.12;
    bike.add(frame);
    bike.add(body(0.045, 0.22, 0.045, bikeMat, 0.18, 0.36, 0));
    bike.add(body(0.28, 0.04, 0.04, bikeMat, 0.25, 0.48, 0));
    island.add(bike);
  }

  // stone paths to building doors already handled by side paths

  // Collapse static scenery into a handful of material batches. This keeps
  // draw calls low on phones while pads, clock hands, ducks, banners and the
  // train stay separate because they animate.
  mergeStaticIsland(island);

  // --------------------------------------------------------------- clouds
  const cloudMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    toneMapped: false,
  });
  const puffBaseGeo = new THREE.SphereGeometry(1, 10, 8);
  const cloudShapes = [
    { x: -46, y: 34, z: -58, s: 5.0 },
    { x: 30, y: 38, z: -70, s: 6.0 },
    { x: 62, y: 32, z: -34, s: 5.0 },
    { x: -68, y: 32, z: 14, s: 4.8 },
  ];
  for (const cfg of cloudShapes) {
    const cloud = new THREE.Group();
    cloud.position.set(cfg.x, cfg.y, cfg.z);
    const puffGeometries = [];
    for (let i = 0; i < 4; i++) {
      const transform = new THREE.Matrix4().compose(
        new THREE.Vector3(
          (i - 1.5) * 0.9 + rng() * 0.4,
          (rng() - 0.5) * 0.3,
          (rng() - 0.5) * 0.5,
        ),
        new THREE.Quaternion(),
        new THREE.Vector3(1.2 + rng() * 0.6, 0.6 + rng() * 0.25, 0.8 + rng() * 0.3),
      );
      puffGeometries.push(puffBaseGeo.clone().applyMatrix4(transform));
    }
    const puffMesh = new THREE.Mesh(mergeGeometryList(puffGeometries), cloudMat);
    cloud.add(puffMesh);
    cloud.scale.setScalar(cfg.s);
    cloud.userData.baseX = cfg.x;
    cloud.userData.phase = rng() * 10;
    clouds.push(cloud);
    scene.add(cloud);
  }

  // --------------------------------------------------------- falling leaves
  const leafCount = mobile ? 70 : 110;
  const leafPositions = new Float32Array(leafCount * 3);
  const leafColors = new Float32Array(leafCount * 3);
  const leafSeeds = [];
  const leafPalette = THEMES.autumn.leaves;
  const leafColor = new THREE.Color();
  for (let i = 0; i < leafCount; i++) {
    const x = -21 + rng() * 42;
    const z = -15 + rng() * 30;
    const y = 1.5 + rng() * 9;
    leafPositions.set([x, y, z], i * 3);
    leafColor.set(leafPalette[(rng() * leafPalette.length) | 0]);
    leafColors.set([leafColor.r, leafColor.g, leafColor.b], i * 3);
    leafSeeds.push({ phase: rng() * Math.PI * 2, speed: 0.22 + rng() * 0.35, sway: 0.3 + rng() * 0.5 });
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPositions, 3));
  leafGeo.setAttribute('color', new THREE.BufferAttribute(leafColors, 3));
  leafPaletteUpdater = (palette) => {
    const color = new THREE.Color();
    for (let i = 0; i < leafCount; i++) {
      color.set(palette[i % palette.length]);
      leafColors[i * 3] = color.r;
      leafColors[i * 3 + 1] = color.g;
      leafColors[i * 3 + 2] = color.b;
    }
    leafGeo.attributes.color.needsUpdate = true;
  };
  const leafTexture = makeCanvasTexture(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.22, 0.7, 0, Math.PI * 2);
    ctx.fill();
  });
  const leafPoints = new THREE.Points(
    leafGeo,
    new THREE.PointsMaterial({
      size: 0.22,
      map: leafTexture,
      transparent: true,
      opacity: 0.9,
      vertexColors: true,
      alphaTest: 0.15,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  scene.add(leafPoints);

  // ------------------------------------------------------------ animations
  const clockState = { hour: null, minute: null };
  const core = {
    group: siyuan,
    flash: 0,
    low: false,
    ringMat: coreRingMat,
    ring: coreRing,
    mats: [siyuanWallMat],
  };

  function update(dt, elapsed) {
    time.value = elapsed;
    // train
    train.phase += dt * 0.075;
    const pingPong = (Math.sin(train.phase) + 1) / 2;
    const trainX = train.minX + pingPong * (train.maxX - train.minX);
    train.group.position.x = trainX;
    train.group.rotation.y = Math.cos(train.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wheel of train.wheels) {
      wheel.rotation.z += dt * 2.4;
    }
    // ducks
    for (const duck of ducks) {
      duck.position.y = 0.13 + Math.sin(elapsed * 1.6 + duck.userData.phase) * 0.018;
      duck.position.x = duck.userData.home.x + Math.sin(elapsed * 0.25 + duck.userData.phase) * 0.35;
      duck.rotation.y = Math.sin(elapsed * 0.3 + duck.userData.phase) * 0.4;
    }
    // pad pulses
    for (const pad of padObjs) {
      if (pad.plus.visible) {
        pad.plus.position.y = 0.78 + Math.sin(elapsed * 2.1 + pad.phase) * 0.07;
        pad.plus.rotation.y += dt * 0.9;
      }
      const baseIntensity = pad.tower ? 0.12 : pad.active ? 1.6 : 0.58;
      pad.ringMat.emissiveIntensity = baseIntensity + Math.sin(elapsed * 2.6 + pad.phase) * 0.18;
      if (pad.active) {
        pad.ring.scale.setScalar(1 + Math.sin(elapsed * 4 + pad.phase) * 0.02);
      } else {
        pad.ring.scale.setScalar(1);
      }
    }
    // banners
    for (const banner of banners) {
      banner.mesh.rotation.z = Math.sin(elapsed * 1.25 + banner.phase) * 0.06;
    }
    // clouds drift
    for (const cloud of clouds) {
      cloud.position.x = cloud.userData.baseX + Math.sin(elapsed * 0.035 + cloud.userData.phase) * 2.2;
    }
    // leaves fall
    const pos = leafGeo.attributes.position;
    for (let i = 0; i < leafCount; i++) {
      const seed = leafSeeds[i];
      let y = pos.getY(i) - seed.speed * dt;
      let x = pos.getX(i) + Math.sin(elapsed * 0.7 + seed.phase) * seed.sway * dt;
      if (y < 0.25) {
        y = 8 + (i % 5) * 0.8;
        x = -21 + ((i * 37.7 + elapsed * 3) % 42);
      }
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
    // clock hands
    const now = new Date();
    const hours = now.getHours() % 12;
    const minutes = now.getMinutes();
    hourHand.rotation.z = -((hours + minutes / 60) / 12) * Math.PI * 2;
    minuteHand.rotation.z = -(minutes / 60) * Math.PI * 2;
    // core effects
    core.flash = Math.max(0, core.flash - dt * 2.2);
    const flash = core.flash;
    for (const mat of core.mats) {
      mat.emissive.set(flash > 0.01 ? '#ff5b3a' : '#000000');
      mat.emissiveIntensity = flash * 0.9;
    }
    core.ringMat.color.set(core.low ? '#e26555' : '#78c6e8');
    core.ringMat.emissive.set(core.low ? '#b93224' : '#3a9bc5');
    core.ringMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 1.8) * 0.15 + flash * 0.7;
    core.ring.scale.setScalar(1 + flash * 0.05);
  }

  function setMap(mapId) {
    const runtime = mapRuntimes[mapId] || mapRuntimes.siyuan;
    activeRuntime = runtime;
    for (const item of Object.values(mapRuntimes)) {
      const active = item === runtime;
      item.pathGroup.visible = active;
      for (const pad of item.pads) pad.group.visible = active;
    }
    applyTreeMask(runtime.id);
    return runtime;
  }

  function applyTheme(themeId) {
    const theme = THEMES[themeId] || THEMES.autumn;
    scene.background = theme.sky;
    hemi.color.set(theme.hemiSky);
    hemi.groundColor.set(theme.hemiGround);
    sun.color.set(theme.sun);
    sun.intensity = theme.sunIntensity;
    fill.color.set(theme.fill);
    mats.grass.color.set(theme.grass);
    mats.grassLight.color.set(theme.grassLight);
    if (leafPaletteUpdater) leafPaletteUpdater(theme.leaves);
    if (canopyInst && canopyInst.instanceColor) {
      const tint = new THREE.Color();
      for (let i = 0; i < canopyKinds.length; i++) {
        const palette = theme.trees[canopyKinds[i]] || theme.trees.ginkgo;
        tint.set(palette[i % palette.length]);
        canopyInst.setColorAt(i, tint);
      }
      canopyInst.instanceColor.needsUpdate = true;
    }
  }

  function setPadActive(pad, active) {
    pad.active = active;
  }

  function damageCore() {
    core.flash = 1;
  }

  return {
    get curve() {
      return activeRuntime.curve;
    },
    get curveLength() {
      return activeRuntime.curveLength;
    },
    get pads() {
      return activeRuntime.pads;
    },
    get mapId() {
      return activeRuntime.id;
    },
    get mapName() {
      return activeRuntime.name;
    },
    get maps() {
      return mapRuntimes;
    },
    setMap,
    navigation,
    isWalkable: navigation.isWalkable,
    findPath: navigation.findPath,
    core,
    sun,
    update,
    setPadActive,
    applyTheme,
    damageCore,
    time,
  };
}
