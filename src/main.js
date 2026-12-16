import * as THREE from '../vendor/three.module.js';
import { buildWorld } from './world.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { TapSync } from './tap.js';
import { Sfx } from './audio.js';
import { clamp, smoothstep } from './utils.js';
import { loadSave } from './save.js';
import { MAPS } from './tuning.js';

const canvas = document.getElementById('scene');
const loading = document.getElementById('loading');
const LOADING_STARTED_AT = performance.now();
const LOADING_MIN_MS = 3000;
const fpsMeter = document.getElementById('fpsMeter');
const initialSave = loadSave();
const settings = initialSave.settings;
const mobile = window.matchMedia('(pointer: coarse)').matches
  || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

const QUALITY_PROFILES = {
  auto: { dpr: 2, shadows: true },
  high: { dpr: 2, shadows: true },
  balanced: { dpr: 1.5, shadows: true },
  low: { dpr: 1, shadows: false },
};
let qualityMode = settings.quality;
let qualityDprCap = QUALITY_PROFILES[qualityMode].dpr;
let lastAppliedQuality = null;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
} catch (error) {
  console.error('WebGL unavailable', error);
  loading.innerHTML = '<div class="loading-title">无法启动游戏画面</div><div class="loading-sub">当前设备暂不支持游戏画面，请更换浏览器或设备后重试</div>';
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityDprCap));
renderer.shadowMap.enabled = QUALITY_PROFILES[qualityMode].shadows;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.setClearColor(0x081e30, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 160);
const world = buildWorld(scene, { mobile });
const sfx = new Sfx();
sfx.loadMusicTracks?.({
  title: 'assets/music/title_theme.mp3',
  battle: 'assets/music/battle_theme.mp3',
  boss: 'assets/music/boss_theme.mp3',
  victory: 'assets/music/victory_theme.mp3',
  defeat: 'assets/music/defeat_theme.mp3',
});
const game = new Game({ scene, camera, renderer, world, sfx, mobile, settings });
const ui = new UI(game, sfx, settings);
game.setUI(ui);
const tap = new TapSync({
  onChange: (status) => ui.refreshTapStatus(status),
  toast: (message, type) => ui.toast(message, type),
});
ui.tap = tap;
game.tap = tap;
game.onFocusWorld = (x, z) => ensureWorldVisible(x, z);
window.__TD_TAP__ = tap;
tap.init();

const cameraTarget = new THREE.Vector3(0.6, 0.35, 0.2);
const gameplayDirection = new THREE.Vector3(0.08, 0.84, 0.54).normalize();
const basePitch = Math.asin(gameplayDirection.y);
const baseYaw = Math.atan2(gameplayDirection.x, gameplayDirection.z);
const titleDirection = new THREE.Vector3(0.2, 0.78, 0.6).normalize();
const upAxis = new THREE.Vector3(0, 1, 0);
const mixedDirection = new THREE.Vector3();
const orbitDirection = new THREE.Vector3();
const basePosition = new THREE.Vector3();
const titlePosition = new THREE.Vector3();
const shakeOffset = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
let hasRenderedOnce = false;
let frameCount = 0;

// Mobile tower-defense camera: one fixed reading angle, pan + pinch zoom.
// Free yaw/pitch rotation is intentionally removed; it breaks spatial memory
// and competes with the tap that places a tower.
const CAMERA_LIMITS = {
  minZoom: 0.85,
  maxZoom: 1.3,
  panMargin: 1.8,
  panSpeed: 0.014,
};
const orbit = {
  yaw: baseYaw,
  pitch: basePitch,
  zoom: 1,
  targetYaw: baseYaw,
  targetPitch: basePitch,
  targetZoom: 1,
};
const cameraFocus = cameraTarget.clone();
const cameraFocusTarget = cameraTarget.clone();
let lastEmptyTapAt = 0;
let cameraBounds = null;
let cameraMapId = null;
let lastGamePhase = game.phase;

function mapCameraBounds(mapId) {
  const map = MAPS[mapId] || MAPS.siyuan;
  const points = (map?.path || []).map((point) => (Array.isArray(point) ? point : [point.x, point.z]));
  for (const pad of map?.pads || []) points.push([pad.x, pad.z]);
  if (!points.length) return { minX: -8, maxX: 8, minZ: -8, maxZ: 8, cx: 0, cz: 0 };
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}

function setCameraFocus(x, z, instant = false) {
  let nextX = x;
  let nextZ = z;
  if (cameraBounds) {
    const margin = CAMERA_LIMITS.panMargin;
    nextX = clamp(x, cameraBounds.minX - margin, cameraBounds.maxX + margin);
    nextZ = clamp(z, cameraBounds.minZ - margin, cameraBounds.maxZ + margin);
  }
  cameraFocusTarget.set(nextX, cameraTarget.y, nextZ);
  if (instant) cameraFocus.set(nextX, cameraTarget.y, nextZ);
}

function syncCameraMap() {
  if (game.mapId !== cameraMapId) {
    cameraMapId = game.mapId;
    cameraBounds = mapCameraBounds(game.mapId);
    setCameraFocus(cameraBounds.cx, cameraBounds.cz, true);
  }
  if (game.phase !== lastGamePhase) {
    if (game.phase === 'prep' && lastGamePhase === 'title') {
      setCameraFocus(cameraBounds.cx, cameraBounds.cz, true);
      orbit.zoom = 1;
      orbit.targetZoom = 1;
    }
    lastGamePhase = game.phase;
  }
}

function resetCamera() {
  orbit.targetYaw = baseYaw;
  orbit.targetPitch = basePitch;
  orbit.zoom = 1;
  orbit.targetZoom = 1;
  const bounds = cameraBounds || mapCameraBounds(game.mapId);
  setCameraFocus(bounds.cx, bounds.cz, true);
}

function ensureWorldVisible(x, z) {
  const vector = new THREE.Vector3(x, 0.3, z).project(camera);
  if (vector.z > 1) return;
  const marginX = 92;
  const marginTop = 82;
  const marginBottom = 118;
  const sx = (vector.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-vector.y * 0.5 + 0.5) * window.innerHeight;
  let dx = 0;
  let dy = 0;
  if (sx < marginX) dx = marginX - sx;
  else if (sx > window.innerWidth - marginX) dx = window.innerWidth - marginX - sx;
  if (sy < marginTop) dy = marginTop - sy;
  else if (sy > window.innerHeight - marginBottom) dy = window.innerHeight - marginBottom - sy;
  if (!dx && !dy) return;
  const speed = CAMERA_LIMITS.panSpeed * orbit.zoom;
  const cos = Math.cos(orbit.yaw);
  const sin = Math.sin(orbit.yaw);
  setCameraFocus(
    cameraFocusTarget.x + (-dx * cos - dy * sin) * speed,
    cameraFocusTarget.z + (dx * sin - dy * cos) * speed,
  );
}

function fitDistance() {
  const aspect = Math.max(0.35, window.innerWidth / Math.max(1, window.innerHeight));
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const neededHeight = window.innerHeight < 410 ? 46 : 42;
  const neededWidth = 58;
  const distanceForHeight = neededHeight / (2 * Math.tan(vFov / 2));
  const distanceForWidth = neededWidth / (2 * Math.tan(vFov / 2) * aspect);
  return Math.max(distanceForHeight, distanceForWidth);
}

function resize() {
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityDprCap));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function applyQuality(mode) {
  qualityMode = QUALITY_PROFILES[mode] ? mode : 'auto';
  qualityDprCap = QUALITY_PROFILES[qualityMode].dpr;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityDprCap));
  renderer.shadowMap.enabled = QUALITY_PROFILES[qualityMode].shadows;
  renderer.shadowMap.needsUpdate = true;
  resize();
}

function applySettings(next) {
  sfx.setVolumes(next);
  if (next.quality !== lastAppliedQuality) {
    applyQuality(next.quality);
    lastAppliedQuality = next.quality;
  }
  if (fpsMeter) fpsMeter.classList.add('hidden');
}

ui.onSettingsChanged = applySettings;
applySettings(settings);
// Try to start the title ambience immediately; if the platform blocks
// autoplay the AudioContext stays suspended until the first pointerdown.
sfx.unlock();
document.addEventListener('pointerdown', () => sfx.unlock(), { passive: true, once: true });

resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resize);
}

function updateCamera(dt) {
  syncCameraMap();
  const damping = 1 - Math.exp(-14 * Math.min(0.05, dt));
  orbit.yaw += (orbit.targetYaw - orbit.yaw) * damping;
  orbit.pitch += (orbit.targetPitch - orbit.pitch) * damping;
  orbit.zoom += (orbit.targetZoom - orbit.zoom) * damping;
  cameraFocus.lerp(cameraFocusTarget, damping);

  const cosPitch = Math.cos(orbit.pitch);
  orbitDirection.set(
    Math.sin(orbit.yaw) * cosPitch,
    Math.sin(orbit.pitch),
    Math.cos(orbit.yaw) * cosPitch,
  );
  const distance = fitDistance() * orbit.zoom;
  const titleDistance = fitDistance() * 1.12;
  const blend = smoothstep(game.introBlend);
  const sway = Math.sin(game.realTime * 0.11) * 0.08;
  mixedDirection.copy(titleDirection).applyAxisAngle(upAxis, 0.24 + sway);

  basePosition.copy(cameraFocus).addScaledVector(orbitDirection, distance);
  titlePosition.copy(cameraTarget).addScaledVector(mixedDirection, titleDistance);
  titlePosition.y += 1.2;

  camera.position.lerpVectors(titlePosition, basePosition, blend);
  shakeOffset.set(0, 0, 0);
  if (!settings.reduceMotion && game.shake > 0.001) {
    const power = game.shake;
    shakeOffset.set(
      Math.sin(game.realTime * 71) * 0.2 * power,
      Math.cos(game.realTime * 63) * 0.14 * power,
      Math.sin(game.realTime * 57 + 1.2) * 0.12 * power,
    );
  }
  camera.position.add(shakeOffset);
  lookTarget.copy(cameraTarget).lerp(cameraFocus, blend);
  if (!settings.reduceMotion) {
    lookTarget.x += Math.sin(game.realTime * 43) * 0.04 * game.shake;
    lookTarget.y += Math.cos(game.realTime * 49) * 0.035 * game.shake;
  }
  camera.lookAt(lookTarget);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  game.update(dt);
  updateCamera(dt);
  renderer.render(scene, camera);

  fpsFrames += 1;
  if (now - lastFpsAt >= 600) {
    const seconds = Math.max(0.001, (now - lastFpsAt) / 1000);
    const fps = fpsFrames / seconds;
    fpsFrames = 0;
    lastFpsAt = now;
    const showFps = settings.showFps && !game.paused
      && (game.phase === 'prep' || game.phase === 'wave');
    if (showFps && fpsMeter) {
      fpsMeter.classList.remove('hidden');
      fpsMeter.textContent = `${Math.round(fps)} FPS · ${renderer.info.render.calls} calls`;
    } else if (fpsMeter) {
      fpsMeter.classList.add('hidden');
    }
    if (qualityMode === 'auto' && !game.paused) {
      fpsSamples.push(fps);
      if (fpsSamples.length >= 4) {
        const average = fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length;
        fpsSamples = [];
        if (average < 45 && qualityDprCap > autoQualityFloor) {
          qualityDprCap = Math.max(autoQualityFloor, qualityDprCap - 0.25);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityDprCap));
          if (qualityDprCap <= 1.0) {
            renderer.shadowMap.enabled = false;
            renderer.shadowMap.needsUpdate = true;
          }
          resize();
        }
      }
    }
  }
  frameCount++;
  hasRenderedOnce = true;
  if (frameCount === 2) {
    window.__TD_READY__ = true;
    const debug = location.search.includes('debug=1');
    const remaining = debug ? 0 : Math.max(0, LOADING_MIN_MS - (performance.now() - LOADING_STARTED_AT));
    setTimeout(() => {
      loading.classList.add('done');
      setTimeout(() => {
        if (loading && loading.parentElement) loading.classList.add('hidden');
      }, 650);
    }, remaining);
  }
}

let lastTime = performance.now();
let lastFpsAt = performance.now();
let fpsFrames = 0;
let fpsSamples = [];
const autoQualityFloor = 0.8;
requestAnimationFrame(frame);

// -------------------------------------------------------------- input
const activePointers = new Map();
let gesture = null;

function cameraControlsEnabled() {
  return (game.phase === 'prep' || game.phase === 'wave')
    && (!game.paused || document.body.classList.contains('photo-mode'));
}

function insideCanvas(clientX, clientY, rect) {
  return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
}

function canvasNdc(clientX, clientY, rect) {
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -(((clientY - rect.top) / rect.height) * 2 - 1),
  };
}

function pinchDistance() {
  const points = [...activePointers.values()];
  if (points.length < 2) return 0;
  return Math.max(8, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
}

canvas.addEventListener('pointerdown', (event) => {
  sfx.unlock();
  if (!cameraControlsEnabled()) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const rect = canvas.getBoundingClientRect();
  if (!insideCanvas(event.clientX, event.clientY, rect)) return;
  if (event.cancelable) event.preventDefault();
  activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (activePointers.size === 1) {
    gesture = {
      startedAt: performance.now(),
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      suppressTap: false,
      pinchStartDist: 0,
      pinchStartZoom: orbit.targetZoom,
    };
  } else if (activePointers.size === 2 && gesture) {
    gesture.suppressTap = true;
    gesture.moved = true;
    gesture.pinchStartDist = pinchDistance();
    gesture.pinchStartZoom = orbit.targetZoom;
  }
});

window.addEventListener('pointermove', (event) => {
  const tracked = activePointers.get(event.pointerId);
  if (!tracked) return;
  tracked.x = event.clientX;
  tracked.y = event.clientY;
  if (!gesture || !cameraControlsEnabled()) return;

  if (activePointers.size >= 2) {
    if (gesture.pinchStartDist > 0) {
      const distance = pinchDistance();
      if (distance > 0) {
        orbit.targetZoom = clamp(
          gesture.pinchStartZoom * (gesture.pinchStartDist / distance),
          CAMERA_LIMITS.minZoom,
          CAMERA_LIMITS.maxZoom,
        );
      }
      if (gesture.pinchStartMid && gesture.pinchStartFocus) {
        const points = [...activePointers.values()];
        const mid = {
          x: (points[0].x + points[1].x) / 2,
          y: (points[0].y + points[1].y) / 2,
        };
        const dx = mid.x - gesture.pinchStartMid.x;
        const dy = mid.y - gesture.pinchStartMid.y;
        const sensitivity = (Number(settings.cameraSensitivity) || 100) / 100;
        const invert = settings.invertCameraY ? -1 : 1;
        const speed = CAMERA_LIMITS.panSpeed * orbit.zoom * sensitivity;
        const cos = Math.cos(orbit.yaw);
        const sin = Math.sin(orbit.yaw);
        // Pinch with two fingers also pans, keeping the map under the fingers
        // while the zoom changes.
        setCameraFocus(
          gesture.pinchStartFocus.x + (-dx * cos - dy * sin * invert) * speed,
          gesture.pinchStartFocus.z + (dx * sin - dy * cos * invert) * speed,
        );
      }
    }
    return;
  }

  const dx = event.clientX - gesture.lastX;
  const dy = event.clientY - gesture.lastY;
  if (Math.hypot(dx, dy) < 0.6) return;
  gesture.lastX = event.clientX;
  gesture.lastY = event.clientY;
  const travelled = Math.hypot(
    event.clientX - gesture.startX,
    event.clientY - gesture.startY,
  );
  if (!gesture.moved && travelled > 8) gesture.moved = true;
  if (gesture.moved) {
    const sensitivity = (Number(settings.cameraSensitivity) || 100) / 100;
    const invert = settings.invertCameraY ? -1 : 1;
    const speed = CAMERA_LIMITS.panSpeed * orbit.zoom * sensitivity;
    const cos = Math.cos(orbit.yaw);
    const sin = Math.sin(orbit.yaw);
    // Drag the map with the finger: content follows the pointer.
    const nx = cameraFocusTarget.x + (-dx * cos - dy * sin * invert) * speed;
    const nz = cameraFocusTarget.z + (dx * sin - dy * cos * invert) * speed;
    setCameraFocus(nx, nz);
  }
});

function endPointer(event, cancelled) {
  const tracked = activePointers.get(event.pointerId);
  if (!tracked) return;
  activePointers.delete(event.pointerId);
  if (!gesture) return;

  if (activePointers.size === 0) {
    const elapsed = performance.now() - gesture.startedAt;
    const rect = canvas.getBoundingClientRect();
    if (!cancelled && !gesture.moved && !gesture.suppressTap && !game.paused
        && elapsed < 650 && rect.width > 0 && rect.height > 0
        && insideCanvas(event.clientX, event.clientY, rect)) {
      const ndc = canvasNdc(event.clientX, event.clientY, rect);
      const hit = game.hitAt(ndc.x, ndc.y);
      const now = performance.now();
      if (!hit && now - lastEmptyTapAt < 320) {
        resetCamera();
        lastEmptyTapAt = 0;
      } else {
        lastEmptyTapAt = hit ? 0 : now;
      }
    }
    gesture = null;
    return;
  }

  if (activePointers.size === 1) {
    const remaining = [...activePointers.values()][0];
    gesture.suppressTap = true;
    gesture.moved = true;
    gesture.lastX = remaining.x;
    gesture.lastY = remaining.y;
    gesture.startX = remaining.x;
    gesture.startY = remaining.y;
    gesture.pinchStartDist = 0;
  }
}

window.addEventListener('pointerup', (event) => endPointer(event, false));
window.addEventListener('pointercancel', (event) => endPointer(event, true));

canvas.addEventListener('wheel', (event) => {
  if (!cameraControlsEnabled()) return;
  event.preventDefault();
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  orbit.targetZoom = clamp(
    orbit.targetZoom * Math.exp(delta * 0.0012),
    CAMERA_LIMITS.minZoom,
    CAMERA_LIMITS.maxZoom,
  );
}, { passive: false });

document.getElementById('cameraBtn')?.addEventListener('click', () => {
  resetCamera();
  sfx.click();
  ui.toast('视角已复位', 'info');
});

window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && cameraControlsEnabled()) {
    resetCamera();
  }
});

document.addEventListener('contextmenu', (event) => event.preventDefault());
document.addEventListener('gesturestart', (event) => event.preventDefault());
document.addEventListener('dragstart', (event) => event.preventDefault());

function pauseForInterruption() {
  game.saveCheckpoint();
  if ((game.phase === 'prep' || game.phase === 'wave') && !game.paused) {
    game.setPaused(true);
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForInterruption();
});
window.addEventListener('blur', () => {
  if (!document.hidden) pauseForInterruption();
});
window.addEventListener('pagehide', () => game.saveCheckpoint());

// -------------------------------------------------------------- debug api
window.__TD_BACK__ = () => {
  const helpOpen = !document.getElementById('helpModal').classList.contains('hidden');
  const pauseOpen = !document.getElementById('pauseModal').classList.contains('hidden');
  const challengeOpen = !document.getElementById('challengeModal').classList.contains('hidden');
  if (challengeOpen) {
    ui.closeChallenge();
    return true;
  }
  if (helpOpen) {
    ui.closeHelp();
    return true;
  }
  if (pauseOpen) {
    game.setPaused(false);
    return true;
  }
  if (game.phase === 'prep' || game.phase === 'wave') {
    game.setPaused(true);
    return true;
  }
  return false;
};

window.__TD_APP_SUSPEND__ = () => {
  try {
    sfx.suspend();
    if ((game.phase === 'prep' || game.phase === 'wave') && !game.paused) {
      game.setPaused(true);
    }
  } catch (error) {
    // Background hooks are best-effort.
  }
};

window.__TD_APP_RESUME__ = () => {
  try {
    sfx.resume();
  } catch (error) {
    // Audio will resume on the next user gesture if the platform blocks this.
  }
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.__TD_APP_SUSPEND__?.();
  } else {
    window.__TD_APP_RESUME__?.();
  }
});

window.__TD__ = {
  game,
  sfx,
  ui,
  tap,
  world,
  scene,
  camera,
  renderer,
  state: () => game.snapshot(),
  start: () => {
    sfx.unlock();
    game.startGame();
  },
  startWave: () => game.startWave(),
  advance: (seconds) => game.debugAdvance(seconds),
  build: (padIndex, type) => game.buildAt(padIndex, type),
  upgrade: () => game.upgradeSelected(),
  sell: () => game.sellSelected(),
  addCoins: (amount) => game.debugAddCoins(amount),
  setSpeed: (speed) => {
    game.speed = speed;
    ui.sync(true);
  },
  pause: (paused) => game.setPaused(paused),
  choosePad: (padIndex) => {
    const pad = world.pads[padIndex];
    if (!pad) return false;
    if (pad.tower) game.selectTower(pad.tower);
    else game.selectPad(pad);
    return true;
  },
  resetCamera,
  setCamera: (state = {}) => {
    if (Number.isFinite(state.yaw)) {
      orbit.targetYaw = state.yaw;
      orbit.yaw = state.yaw;
    }
    if (Number.isFinite(state.pitch)) {
      orbit.targetPitch = state.pitch;
      orbit.pitch = state.pitch;
    }
    if (Number.isFinite(state.zoom)) {
      orbit.targetZoom = Math.max(CAMERA_LIMITS.minZoom, Math.min(CAMERA_LIMITS.maxZoom, state.zoom));
      orbit.zoom = orbit.targetZoom;
    }
    if (Number.isFinite(state.x) && Number.isFinite(state.z)) {
      setCameraFocus(state.x, state.z, true);
    }
    return { ...orbit, x: cameraFocus.x, z: cameraFocus.z };
  },
  audioState: () => ({
    context: sfx.ctx ? sfx.ctx.state : null,
    muted: sfx.muted,
    volumes: { ...sfx.volumes },
    masterGain: sfx.master ? Number(sfx.master.gain.value.toFixed(3)) : null,
    musicGain: sfx.musicBus ? Number(sfx.musicBus.gain.value.toFixed(3)) : null,
    sfxGain: sfx.sfxBus ? Number(sfx.sfxBus.gain.value.toFixed(3)) : null,
    musicTimer: Boolean(sfx.musicTimer),
    musicStep: sfx.musicStep,
    musicMode: sfx.musicMode,
    musicReady: sfx.musicUsePrerendered,
    musicTracks: [...sfx.musicBuffers.keys()],
    musicPlaying: sfx.musicSource?.mode || null,
    musicTrack: sfx.musicSource?.track || null,
  }),
  cameraState: () => ({
    yaw: orbit.yaw,
    pitch: orbit.pitch,
    zoom: orbit.zoom,
    targetYaw: orbit.targetYaw,
    targetPitch: orbit.targetPitch,
    targetZoom: orbit.targetZoom,
    distance: camera.position.distanceTo(cameraFocus),
    focusX: cameraFocus.x,
    focusZ: cameraFocus.z,
    minZoom: CAMERA_LIMITS.minZoom,
    maxZoom: CAMERA_LIMITS.maxZoom,
  }),
  screenProject: (x, y, z) => {
    const vector = new THREE.Vector3(x, y, z).project(camera);
    return {
      x: (vector.x * 0.5 + 0.5) * window.innerWidth,
      y: (-vector.y * 0.5 + 0.5) * window.innerHeight,
      z: vector.z,
    };
  },
  version: '21.10.0',
};
