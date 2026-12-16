import * as THREE from '../vendor/three.module.js';
import { ACHIEVEMENTS, CHAPTERS, CHAPTER_ENEMY_POOLS, ENEMY_PACING_FALLBACK, ENEMY_TYPES, GAME, HERO_MASTERY_XP, LEGENDS, LEVEL_ELITES, LEVEL_OBJECTIVES, LEVEL_WAVE_PROFILES, MAPS, TOWER_TYPES, TOWER_UNLOCK_STARS, TUTORIAL_WAVES, WAVES, DIFFICULTIES } from './tuning.js';
import { Tower } from './towers.js';
import { Enemy } from './enemies.js';
import { Hero } from './heroes.js';
import { Effects } from './effects.js';
import { clearSavedRun, loadMeta, loadSavedRun, saveMeta, saveRun } from './save.js';

export class Game {
  constructor({ scene, camera, renderer, world, sfx, mobile = false, settings = {} }) {
    this.scene = scene;
    this.settings = settings;
    this.autoWaveTimer = 0;
    this.abilityCooldown = 0;
    this.abilityMaxCooldown = 35;
    this.difficultyId = 'normal';
    this.difficulty = DIFFICULTIES.normal;
    this.chapter = null;
    this.chapterId = null;
    this.tutorial = false;
    this.chapterReward = null;
    this.level = null;
    this.levelId = null;
    this.levelModifier = null;
    this.levelReward = 0;
    this.levelRewardInfo = null;
    this.finalBossId = 'boss';
    this.eraBuffType = null;
    this.silenceTimer = 7;
    this.mapId = 'siyuan';
    this.endless = false;
    this.waves = [...WAVES];
    this.camera = camera;
    this.renderer = renderer;
    this.world = world;
    this.sfx = sfx;
    this.mobile = mobile;
    this.ui = null;
    this.effects = new Effects(scene);

    this.phase = 'title';
    this.paused = false;
    this.speed = 1;
    this.coins = GAME.startCoins;
    this.hp = GAME.coreHp;
    this.maxHp = GAME.coreHp;
    this.waveIndex = 0;
    this.wave = null;
    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.spawnQueue = [];
    this.spawnCursor = 0;
    this.waveTime = 0;
    this.gameTime = 0;
    this.worldTime = 0;
    this.realTime = 0;
    this.selectedPad = null;
    this.selectedTower = null;
    this.shake = 0;
    this.introBlend = 0;
    this.cameraStarted = false;
    this.debugFast = false;
    this.stats = this.freshStats();
    this.runFlags = this.freshRunFlags();
    this.objectiveResults = [];
    this.challenge = null;
    this.challengeReward = null;
    this.ngPlus = 0;
    this.newRecord = false;
    this.bestRecord = null;
    this.medicHintShown = false;
    this.jammerHintShown = false;
    this.speakerHintShown = false;
    this.cardHintShown = false;
    this.umbrellaHintShown = false;
    this.bellHintShown = false;
    this.windHintShown = false;
    this.wardHintShown = false;
    this.buildGhost = null;
    this.buildGhostType = null;
    this.buildGhostPad = null;
    this.corePoint = new THREE.Vector3(13.3, 2.2, -6.4);

    const rangeMat = new THREE.MeshBasicMaterial({
      color: '#f0c45a',
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 64), rangeMat);
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.09;
    this.rangeRing.visible = false;
    this.rangeRing.renderOrder = 5;
    this.rangeRing.material.depthTest = false;
    this.rangeRing.material.opacity = 0.8;
    scene.add(this.rangeRing);

    this.rangeFill = new THREE.Mesh(
      new THREE.CircleGeometry(0.985, 64),
      new THREE.MeshBasicMaterial({
        color: '#f0c45a',
        transparent: true,
        opacity: 0.09,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.rangeFill.rotation.x = -Math.PI / 2;
    this.rangeFill.position.y = 0.085;
    this.rangeFill.visible = false;
    this.rangeFill.renderOrder = 4;
    scene.add(this.rangeFill);

    this.buildPreview = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.55, 32),
      new THREE.MeshBasicMaterial({
        color: '#f4d27c',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.buildPreview.rotation.x = -Math.PI / 2;
    this.buildPreview.position.y = 0.1;
    this.buildPreview.visible = false;
    scene.add(this.buildPreview);

    this.targetBeamMat = new THREE.MeshBasicMaterial({
      color: '#f0c45a',
      transparent: true,
      opacity: 0.42,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.targetBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true),
      this.targetBeamMat,
    );
    this.targetBeam.visible = false;
    this.targetBeam.renderOrder = 6;
    scene.add(this.targetBeam);
    this.targetReticle = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 28),
      new THREE.MeshBasicMaterial({
        color: '#f0c45a',
        transparent: true,
        opacity: 0.8,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.targetReticle.rotation.x = -Math.PI / 2;
    this.targetReticle.visible = false;
    this.targetReticle.renderOrder = 6;
    scene.add(this.targetReticle);
    this.targetBeamUp = new THREE.Vector3(0, 1, 0);
    this.targetBeamStart = new THREE.Vector3();
    this.targetBeamEnd = new THREE.Vector3();
    this.targetBeamDirection = new THREE.Vector3();

    this.spawnGateMat = new THREE.MeshBasicMaterial({
      color: '#f4d27c',
      transparent: true,
      opacity: 0.4,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.spawnGateRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 32),
      this.spawnGateMat,
    );
    this.spawnGateRing.rotation.x = -Math.PI / 2;
    this.spawnGateRing.position.y = 0.08;
    this.spawnGateRing.visible = false;
    this.spawnGateRing.renderOrder = 6;
    scene.add(this.spawnGateRing);
  }

  freshStats() {
    return {
      kills: 0,
      leaked: 0,
      coinsEarned: 0,
      spent: 0,
      wavesCleared: 0,
      won: false,
      elapsed: 0,
      droneKills: 0,
      labKills: 0,
      medicKills: 0,
      jammerKills: 0,
      speakerKills: 0,
      cardKills: 0,
      nightmareWins: 0,
    };
  }

  freshRunFlags() {
    return {
      abilityUses: 0,
      sellCount: 0,
      maxTowers: 0,
      builtTypes: {},
      seenEnemies: {},
      heroDeaths: 0,
      bossPhases: 0,
    };
  }

  buildLevelWaves(levelKey) {
    const level = LEGENDS.find((item) => item.id === levelKey);
    if (level?.customWaves) {
      return level.customWaves.map((wave) => ({
        ...wave,
        groups: wave.groups.map((group) => ({ ...group })),
      }));
    }
    const profile = LEVEL_WAVE_PROFILES[levelKey] || null;
    const elite = LEVEL_ELITES[levelKey] || null;
    this.eliteEvent = elite;
    const waves = WAVES.map((wave) => ({
      ...wave,
      groups: wave.groups.map((group) => ({ ...group })),
    }));
    if (!profile) return waves;
    for (const [index, wave] of waves.entries()) {
      wave.groups = wave.groups.map((group) => {
        if (group.type === 'boss') return group;
        return {
          ...group,
          type: profile.replace?.[group.type] || group.type,
        };
      });
      const extras = profile.extra?.[index + 1] || [];
      wave.groups.push(...extras.map((group) => ({ ...group })));
      wave.hp *= profile.hpMul || 1;
      if (profile.tag) wave.tag = `${profile.tag} · ${wave.tag}`;
      if (elite && index + 1 === elite.wave) {
        wave.groups.push(...elite.groups.map((group) => ({ ...group })));
        wave.tag = `${elite.name} · ${wave.tag}`;
      }
    }
    const chapter = CHAPTERS.find((item) => item.id === levelKey);
    const pool = chapter ? new Set(CHAPTER_ENEMY_POOLS[chapter.id] || []) : null;
    if (pool) {
      for (const wave of waves) {
        wave.groups = wave.groups.map((group) => {
          if (pool.has(group.type) || ENEMY_TYPES[group.type]?.boss || group.type === 'boss') return group;
          const candidates = ENEMY_PACING_FALLBACK[group.type] || ['late'];
          const type = candidates.find((candidate) => pool.has(candidate)) || 'late';
          return { ...group, type };
        });
      }
    }
    return waves;
  }

  objectivesForRun() {
    if (this.endless) return null;
    if (this.chapter) return LEVEL_OBJECTIVES[this.chapter.id] || null;
    if (this.level) return LEVEL_OBJECTIVES[this.level.id] || null;
    return null;
  }

  evaluateObjectives() {
    const objectives = this.objectivesForRun();
    if (!objectives) return [];
    return objectives.map((objective) => {
      let done = false;
      switch (objective.type) {
        case 'survive':
          done = Boolean(this.stats.won);
          break;
        case 'hp':
          done = this.hp >= objective.value;
          break;
        case 'noAbility':
          done = this.runFlags.abilityUses === 0;
          break;
        case 'noSell':
          done = this.runFlags.sellCount === 0;
          break;
        case 'maxTowers':
          done = this.runFlags.maxTowers <= objective.value;
          break;
        case 'useTowerType':
          done = Boolean(this.runFlags.builtTypes[objective.value]);
          break;
        case 'noTowerType':
          done = !this.runFlags.builtTypes[objective.value];
          break;
        case 'heroDeaths':
          done = this.runFlags.heroDeaths <= objective.value;
          break;
        case 'leaks':
          done = this.stats.leaked <= objective.value;
          break;
        case 'time':
          done = this.gameTime <= objective.value;
          break;
        case 'heroLevel':
          done = (this.hero?.level || 0) >= objective.value;
          break;
        case 'coins':
          done = this.coins >= objective.value;
          break;
        default:
          done = false;
      }
      return { ...objective, done };
    });
  }

  setUI(ui) {
    this.ui = ui;
  }

  haptic(pattern = 12) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (error) {
      // Optional platform feature.
    }
  }

  setDifficulty(id) {
    this.difficultyId = DIFFICULTIES[id] ? id : 'normal';
    this.difficulty = DIFFICULTIES[this.difficultyId];
  }

  startGame(options = {}) {
    const level = options.level || null;
    const endless = Boolean(options.endless) && !level;
    const chapter = level ? null : endless ? null : (options.chapter || null);
    const challenge = options.challenge || null;
    const tutorial = Boolean(options.tutorial) && !level && !chapter && !endless && !challenge;
    const ngPlus = Math.max(0, Math.floor(Number(options.ngPlus) || 0));
    const mapId = tutorial ? 'siyuan' : options.mapId || level?.mapId || chapter?.mapId || 'siyuan';
    const meta = loadMeta();
    clearSavedRun();
    this.clearEntities();
    this.mapId = mapId;
    this.world.setMap(mapId);
    this.phase = 'prep';
    this.paused = false;
    this.speed = 1;
    this.autoWaveTimer = 0;
    this.abilityCooldown = 0;
    this.chapter = chapter;
    this.chapterId = chapter?.id || null;
    this.tutorial = tutorial;
    this.chapterReward = null;
    this.level = level;
    this.levelId = level?.id || null;
    this.levelModifier = level?.modifier || null;
    this.levelReward = level?.reward || 0;
    this.levelRewardInfo = null;
    this.finalBossId = chapter?.finalBoss || level?.boss || 'boss';
    this.eraBuffType = null;
    this.silenceTimer = 7;
    this.endless = endless;
    this.runFlags = this.freshRunFlags();
    this.objectiveResults = [];
    this.challenge = challenge;
    this.challengeModifier = challenge?.modifier?.id || null;
    this.challengeReward = null;
    this.metaStars = meta.stars || 0;
    this.towerUnlockStars = TOWER_UNLOCK_STARS;
    this.towerLockActive = Boolean(chapter || tutorial) && !level && !endless && !challenge;
    this.availableTowerIds = new Set(
      Object.keys(TOWER_TYPES).filter(
        (id) => !this.towerLockActive || this.metaStars >= (TOWER_UNLOCK_STARS[id] || 0),
      ),
    );
    this.seenEnemyTypes = new Set();
    this.newRecord = false;
    this.bestRecord = null;
    this.medicHintShown = false;
    this.jammerHintShown = false;
    this.speakerHintShown = false;
    this.cardHintShown = false;
    this.umbrellaHintShown = false;
    this.bellHintShown = false;
    this.windHintShown = false;
    this.wardHintShown = false;
    this.ngPlus = ngPlus;
    this.eliteEvent = null;
    this.waves = tutorial
      ? TUTORIAL_WAVES.map((wave) => ({ ...wave, groups: wave.groups.map((group) => ({ ...group })) }))
      : endless
        ? [...WAVES]
        : this.buildLevelWaves(chapter?.id || level?.id || null);
    this.setDifficulty(tutorial ? 'easy' : (options.difficulty || level?.difficulty || chapter?.difficulty || this.settings?.difficulty || 'normal'));
    this.abilityMaxCooldown = meta.perks.ability ? 25 : 35;
    this.coins = tutorial ? 320 : GAME.startCoins + (meta.perks.startCoins ? 60 : 0);
    if (this.challengeModifier === 'frugal') this.coins = Math.max(0, this.coins - 80);
    this.maxHp = GAME.coreHp + (meta.perks.coreHp ? 4 : 0);
    this.hp = this.maxHp;
    const runTheme = level?.theme || chapter?.theme || MAPS[mapId]?.theme || 'autumn';
    this.world.applyTheme(runTheme);
    this.sfx.setMusicTheme?.(runTheme);
    this.sfx.setMusicMode?.('battle');
    this.waveIndex = 0;
    this.wave = null;
    this.spawnQueue = [];
    this.spawnCursor = 0;
    this.waveTime = 0;
    this.gameTime = 0;
    this.stats = this.freshStats();
    this.selectedPad = null;
    this.selectedTower = null;
    this.rangeRing.visible = false;
    this.rangeFill.visible = false;
    this.buildPreview.visible = false;
    this.world.core.flash = 0;
    this.world.core.low = false;
    this.worldTime = 0;
    this.hero = null;
    this.heroSpawn = { x: 10.3, z: -3.2 };
    this.shake = 0;
    if (!this.cameraStarted) {
      this.cameraStarted = true;
      this.introBlend = 0;
    } else {
      this.introBlend = 1;
    }
    for (const pad of this.world.pads) {
      pad.setOccupied(false);
      this.world.setPadActive(pad, false);
    }
    this.effects.clear();
    const heroId = meta.selectedHero && meta.unlockedHeroes?.[meta.selectedHero]
      ? meta.selectedHero
      : 'senior';
    this.hero = this.challengeModifier === 'noHero' ? null : new Hero(this, heroId, {
      spawn: this.heroSpawn,
      masteryLevel: this.masteryLevelFor(heroId),
      talentId: meta.heroTalents?.[heroId] || null,
    });
    this.ui?.hideOverlays();
    this.ui?.hideTitle();
    this.ui?.showHUD(true);
    this.ui?.clearSelection();
    this.ui?.sync(true);
    this.ui?.toast(
      endless
        ? `无尽晚自习 · ${this.difficulty.name}难度`
        : level
          ? `${level.name} · ${this.difficulty.name}难度`
          : chapter
            ? `${chapter.name} · ${MAPS[mapId]?.name || ''} · ${this.difficulty.name}难度`
            : `${MAPS[mapId]?.name || '思源楼广场'} · ${this.difficulty.name}难度`,
      'info',
    );
    if (this.challenge) {
      this.ui?.toast(`${this.challenge.type === 'weekly' ? '每周挑战' : '每日挑战'} · ${this.challenge.name}`, 'good');
    }
    const startObjectives = this.objectivesForRun();
    if (startObjectives?.length) {
      this.ui?.toast(`★ ${startObjectives.slice(1).map((objective) => objective.text).join(' · ')}`, 'info');
    }
    this.sfx.setMusicIntensity(1);
    this.sfx.click();
    this.saveCheckpoint();
    this.ui?.maybeShowTutorial();
  }

  masteryLevelFor(heroId) {
    const xp = loadMeta().heroMastery?.[heroId] || 0;
    let level = 1;
    for (let index = 1; index < HERO_MASTERY_XP.length; index++) {
      if (xp >= HERO_MASTERY_XP[index]) level = index + 1;
    }
    return level;
  }

  startMap(mapId) {
    if (!MAPS[mapId]) return false;
    this.startGame({ mapId });
    return true;
  }

  startTutorial() {
    return this.startGame({ tutorial: true });
  }

  startNgPlus() {
    this.startGame({
      chapter: this.chapter,
      level: this.level,
      challenge: this.challenge,
      mapId: this.mapId,
      ngPlus: (this.ngPlus || 0) + 1,
      difficulty: this.difficultyId,
    });
    return true;
  }

  startLegend(levelId) {
    const level = LEGENDS.find((item) => item.id === levelId);
    if (!level) return false;
    this.startGame({ level });
    return true;
  }

  startChallenge(challenge) {
    if (!challenge) return false;
    const level = challenge.levelId ? LEGENDS.find((item) => item.id === challenge.levelId) : null;
    const chapter = challenge.chapterId ? CHAPTERS.find((item) => item.id === challenge.chapterId) : null;
    if (!level && !chapter) return false;
    this.startGame({
      level,
      chapter,
      challenge,
      difficulty: challenge.difficulty,
    });
    return true;
  }

  startEndless() {
    this.startGame({ endless: true });
    return true;
  }

  startChapter(chapterId) {
    const chapter = CHAPTERS.find((item) => item.id === chapterId);
    if (!chapter) return false;
    const meta = loadMeta();
    if (meta.stars < chapter.unlockStars) return false;
    this.startGame({ chapter });
    return true;
  }

  restartGame() {
    return this.startGame({
      chapter: this.chapter,
      level: this.level,
      endless: this.endless,
      tutorial: this.tutorial,
      mapId: this.mapId,
      challenge: this.challenge,
      ngPlus: this.ngPlus,
      difficulty: this.difficultyId,
    });
  }

  consolidateRun() {
    return {
      version: 1,
      savedAt: Date.now(),
      waveIndex: this.waveIndex,
      coins: this.coins,
      hp: this.hp,
      maxHp: this.maxHp,
      gameTime: this.gameTime,
      difficulty: this.difficultyId,
      chapterId: this.chapterId,
      levelId: this.levelId,
      mapId: this.mapId,
      endless: this.endless,
      challenge: this.challenge,
      ngPlus: this.ngPlus,
      stats: { ...this.stats },
      flags: { ...this.runFlags, builtTypes: { ...this.runFlags.builtTypes } },
      hero: this.hero?.serialize() || null,
      towers: this.towers.map((tower) => ({
        pad: tower.pad.index,
        type: tower.typeId,
        level: tower.level,
        branch: tower.branchId,
        spent: tower.spent,
        targetMode: tower.targetMode,
      })),
    };
  }

  saveCheckpoint() {
    if (this.tutorial) return;
    if (this.phase !== 'prep') return;
    if (this.waveIndex >= this.waves.length) return;
    saveRun(this.consolidateRun());
  }

  continueGame() {
    const run = loadSavedRun();
    if (!run) {
      this.startGame();
      return false;
    }
    const endless = Boolean(run.endless);
    if (!endless && run.waveIndex >= WAVES.length) {
      this.startGame();
      return false;
    }
    this.clearEntities();
    this.phase = 'prep';
    this.paused = false;
    this.speed = 1;
    this.autoWaveTimer = 0;
    this.abilityCooldown = 0;
    const meta = loadMeta();
    this.endless = endless;
    this.runFlags = { ...this.freshRunFlags(), ...(run.flags || {}) };
    this.runFlags.builtTypes = { ...(run.flags?.builtTypes || {}) };
    this.runFlags.seenEnemies = { ...(run.flags?.seenEnemies || {}) };
    this.objectiveResults = [];
    this.challenge = run.challenge || null;
    this.challengeModifier = this.challenge?.modifier?.id || null;
    this.challengeReward = null;
    this.ngPlus = Math.max(0, Math.floor(Number(run.ngPlus) || 0));
    this.level = run.levelId ? (LEGENDS.find((item) => item.id === run.levelId) || null) : null;
    this.levelId = this.level?.id || null;
    this.levelModifier = this.level?.modifier || null;
    this.levelReward = this.level?.reward || 0;
    this.levelRewardInfo = null;
    this.chapter = endless || this.level ? null : (CHAPTERS.find((item) => item.id === run.chapterId) || null);
    this.chapterId = this.chapter?.id || null;
    this.chapterReward = null;
    this.finalBossId = this.chapter?.finalBoss || this.level?.boss || 'boss';
    this.eraBuffType = null;
    this.silenceTimer = 7;
    this.mapId = run.mapId || this.level?.mapId || this.chapter?.mapId || 'siyuan';
    this.world.setMap(this.mapId);
    this.abilityMaxCooldown = meta.perks.ability ? 25 : 35;
    const continuedTheme = this.level?.theme || this.chapter?.theme || MAPS[this.mapId]?.theme || 'autumn';
    this.world.applyTheme(continuedTheme);
    this.sfx.setMusicTheme?.(continuedTheme);
    this.sfx.setMusicMode?.('battle');
    this.setDifficulty(run.difficulty || this.settings?.difficulty || 'normal');
    this.waves = endless ? [...WAVES] : this.buildLevelWaves(this.chapter?.id || this.level?.id || null);
    if (endless) {
      while (this.waves.length <= run.waveIndex) {
        this.waves.push(this.makeEndlessWave(this.waves.length));
      }
    }
    this.coins = Math.max(0, Math.floor(run.coins));
    this.maxHp = Math.max(1, Math.floor(run.maxHp || GAME.coreHp));
    this.hp = Math.max(0, Math.min(this.maxHp, Math.floor(run.hp)));
    this.waveIndex = endless
      ? Math.max(0, Math.floor(run.waveIndex))
      : Math.max(0, Math.min(WAVES.length - 1, Math.floor(run.waveIndex)));
    this.wave = null;
    this.spawnQueue = [];
    this.spawnCursor = 0;
    this.waveTime = 0;
    this.gameTime = Math.max(0, Number(run.gameTime) || 0);
    this.stats = {
      kills: 0,
      leaked: 0,
      coinsEarned: 0,
      spent: 0,
      wavesCleared: 0,
      won: false,
      elapsed: 0,
      ...(run.stats || {}),
    };
    this.selectedPad = null;
    this.selectedTower = null;
    this.rangeRing.visible = false;
    this.rangeFill.visible = false;
    this.buildPreview.visible = false;
    this.world.core.flash = 0;
    this.world.core.low = this.hp <= this.maxHp * 0.32;
    this.worldTime = 0;
    this.hero = null;
    this.heroSpawn = { x: 10.3, z: -3.2 };
    this.shake = 0;
    this.cameraStarted = true;
    this.introBlend = 0;
    for (const pad of this.world.pads) {
      pad.tower = null;
      pad.setOccupied(false);
      this.world.setPadActive(pad, false);
    }
    const validModes = new Set(['first', 'last', 'strong', 'close']);
    for (const saved of run.towers) {
      const pad = this.world.pads[saved.pad];
      const def = TOWER_TYPES[saved.type];
      if (!pad || !def || pad.tower) continue;
      const level = Math.max(1, Math.min(3, Math.floor(saved.level) || 1));
      const tower = new Tower(this, pad, saved.type);
      tower.level = level;
      tower.stats = { ...def.levels[level - 1] };
      tower.spent = Math.max(def.cost, Math.floor(saved.spent) || def.cost);
      tower.targetMode = validModes.has(saved.targetMode) ? saved.targetMode : 'first';
      if (level === 3 && saved.branch) tower.applyBranch(saved.branch);
      tower.applyLevelVisual();
      this.towers.push(tower);
      pad.tower = tower;
      pad.setOccupied(true);
    }
    this.effects.clear();
    const heroState = run.hero || null;
    const heroFallback = meta.selectedHero && meta.unlockedHeroes?.[meta.selectedHero]
      ? meta.selectedHero
      : 'senior';
    const continuedHeroId = heroState?.typeId || heroFallback;
    this.hero = this.challengeModifier === 'noHero' ? null : new Hero(this, continuedHeroId, {
      state: heroState,
      spawn: this.heroSpawn,
      masteryLevel: this.masteryLevelFor(continuedHeroId),
      talentId: meta.heroTalents?.[continuedHeroId] || null,
    });
    this.ui?.hideOverlays();
    this.ui?.hideTitle();
    this.ui?.showHUD(true);
    this.ui?.clearSelection();
    this.ui?.sync(true);
    this.ui?.toast(
      `已恢复 · 第 ${this.waveIndex + 1} 波前 · ${this.chapter?.name || this.difficulty.name}`,
      'good',
    );
    this.sfx.click();
    this.saveCheckpoint();
    return true;
  }

  clearEntities() {
    if (this.hero) {
      this.hero.dispose();
      this.hero = null;
    }
    for (const enemy of this.enemies) enemy.dispose();
    this.enemies.length = 0;
    for (const tower of this.towers) tower.dispose();
    this.towers.length = 0;
    for (const projectile of this.projectiles) projectile.dispose();
    this.projectiles.length = 0;
    for (const pad of this.world.pads) {
      if (pad.tower) {
        pad.tower = null;
        pad.setOccupied(false);
      }
    }
    this.effects.clear();
  }

  exitToTitle() {
    if (this.phase === 'prep') this.saveCheckpoint();
    this.paused = false;
    this.phase = 'title';
    this.wave = null;
    this.spawnQueue = [];
    this.spawnCursor = 0;
    this.clearEntities();
    this.sfx.setMusicIntensity(1);
    this.sfx.setMusicMode?.('title');
    return true;
  }

  startWave() {
    if (this.phase !== 'prep' || this.paused) return false;
    if (this.waveIndex >= this.waves.length) return false;
    const wave = this.waves[this.waveIndex];
    this.saveCheckpoint();
    this.autoWaveTimer = 0;
    this.wave = wave;
    this.phase = 'wave';
    this.sfx.setMusicIntensity(wave.boss ? 3 : 2);
    this.sfx.setMusicMode?.(wave.boss ? 'boss' : 'battle');
    this.waveTime = 0;
    this.spawnQueue = [];
    const finalBoss = this.finalBossId || 'boss';
    if (this.levelModifier === 'historyEra') {
      const types = Object.keys(TOWER_TYPES);
      this.eraBuffType = types[Math.floor(Math.random() * types.length)];
      this.ui?.toast(`校史回响 · ${TOWER_TYPES[this.eraBuffType].name} 伤害 +30%`, 'good');
    }
    for (const group of wave.groups) {
      const type = group.type === 'boss' ? finalBoss : group.type;
      for (let i = 0; i < group.count; i++) {
        this.spawnQueue.push({
          type,
          at: group.delay + i * group.gap,
        });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    this.spawnCursor = 0;
    this.deselect();
    this.sfx.waveStart();
    if (this.eliteEvent && this.waveIndex + 1 === this.eliteEvent.wave) {
      this.ui?.toast(`精英波 · ${this.eliteEvent.name}`, 'warn');
      this.ui?.flashScreen('radial-gradient(circle, transparent 35%, rgba(232, 182, 76, 0.2))');
      this.shake = Math.max(this.shake, 0.12);
      this.haptic([10, 20, 10]);
    }
    if (wave.boss) {
      const bossId = wave.bossType || this.finalBossId || 'boss';
      const bossName = bossId !== 'boss'
        ? ENEMY_TYPES[bossId]?.name || '期末周'
        : '期末周';
      this.shake = Math.max(this.shake, 0.2);
      this.haptic([14, 26, 14]);
      this.ui?.flashScreen('radial-gradient(circle, transparent 32%, rgba(206, 122, 206, 0.26))');
      this.ui?.toast(`${bossName}降临 · 守住最后一道防线！`, 'danger');
    } else {
      this.ui?.toast(`${wave.name}来袭 · ${wave.tag}`, 'warn');
    }
    return true;
  }

  spawnDue() {
    while (this.spawnCursor < this.spawnQueue.length && this.spawnQueue[this.spawnCursor].at <= this.waveTime) {
      const entry = this.spawnQueue[this.spawnCursor];
      this.spawnCursor++;
      this.spawnEnemy(entry.type);
    }
  }

  spawnEnemy(typeId) {
    const wave = this.wave;
    const isBoss = Boolean(ENEMY_TYPES[typeId]?.boss);
    const waveHp = isBoss ? 1 : wave ? wave.hp : 1;
    const challengeHp = this.challengeModifier === 'elite' ? 1.15 : 1;
    const hpMul = waveHp * this.difficulty.hp * (1 + (this.ngPlus || 0) * 0.18) * challengeHp;
    const enemy = new Enemy(this, typeId, { hpMul });
    this.runFlags.seenEnemies[typeId] = true;
    const challengeSpeed = this.challengeModifier === 'rush' ? 1.1 : 1;
    enemy.speed *= this.difficulty.speed * (1 + (this.ngPlus || 0) * 0.06) * challengeSpeed;
    if (this.levelModifier === 'ginkgoLeaves') enemy.speed *= 0.92;
    if (this.levelModifier === 'sportsMeet') enemy.speed *= 1.1;
    if (this.levelModifier === 'duckFog' && typeId === 'smog') enemy.speed *= 0.85;
    this.enemies.push(enemy);
    if (typeId === 'boss') {
      this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), '#b85a9e', 4.5, 0.9, 0.3, 0.9);
      this.effects.burst(enemy.getAimPoint(new THREE.Vector3()), '#c47ac0', 24, {
        speed: 3.4,
        up: 3,
        life: 0.9,
        gravity: 2,
      });
      this.shake = 0.25;
    } else {
      this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), enemy.type.accent, 0.85, 0.32, 0.1, 0.52);
    }
    return enemy;
  }

  update(rawDt, silent = false) {
    const dt = Math.min(rawDt, 0.05);
    this.realTime += dt;
    if (this.cameraStarted) {
      this.introBlend = Math.min(1, this.introBlend + dt * 0.85);
    }
    this.shake = Math.max(0, this.shake - dt * 1.8);

    const paused = this.paused;
    const worldDt = paused ? 0 : dt * this.speed;
    this.worldTime += worldDt;
    this.world.update(worldDt, this.worldTime);
    this.effects.update(worldDt);
    this.updateSpawnGate();

    const playing = (this.phase === 'prep' || this.phase === 'wave') && !paused;
    if (playing) {
      const simDt = dt * this.speed;
      this.gameTime += simDt;
      this.abilityCooldown = Math.max(0, this.abilityCooldown - simDt);
      if (this.levelModifier === 'midterm' && this.phase === 'wave' && this.towers.length) {
        this.silenceTimer -= simDt;
        if (this.silenceTimer <= 0) {
          const tower = this.towers[Math.floor(Math.random() * this.towers.length)];
          tower.silencedFor = 3;
          this.silenceTimer = 7;
          this.effects.ring(new THREE.Vector3(tower.pad.x, 0.1, tower.pad.z), '#cfd8e3', 2.2, 0.5, 0.2, 0.8);
          this.ui?.toast(`随堂测验 · ${tower.def.name} 停火 3 秒`, 'warn');
        }
      }
      if (this.phase === 'prep') {
        if (!this.settings?.autoWave) {
          this.autoWaveTimer = 0;
        } else if (this.autoWaveTimer > 0) {
          this.autoWaveTimer = Math.max(0, this.autoWaveTimer - simDt);
          if (this.autoWaveTimer === 0) this.startWave();
        }
      }
      if (this.phase === 'wave') {
        this.waveTime += simDt;
        this.spawnDue();
      }
      this.hero?.update(simDt, this.worldTime);
      this.updateBossAbilities(simDt);
      this.updateJammers();
      this.updateTowers(simDt);
      this.updateEnemies(simDt);
      this.updateProjectiles(simDt);
      this.cleanup();
      this.checkWaveEnd();
    }

    if (this.rangeRing.visible) {
      const pulse = 0.62 + Math.sin(this.realTime * 2.6) * 0.14;
      this.rangeRing.material.opacity = pulse;
      if (this.rangeFill) {
        this.rangeFill.material.opacity = 0.07 + Math.sin(this.realTime * 2.6) * 0.025;
      }
    }
    if (this.buildPreview.visible) {
      this.buildPreview.rotation.z += dt * 0.6;
    }

    if (!silent) this.ui?.sync();
  }

  heroDamageMultiplier(tower) {
    const hero = this.hero;
    if (!hero || !hero.alive || hero.typeId !== 'guide') return 1;
    const distance = Math.hypot(
      hero.container.position.x - tower.pad.x,
      hero.container.position.z - tower.pad.z,
    );
    return distance <= 4.5 + (hero.auraRangeBonus || 0) ? 1.1 : 1;
  }

  heroRateMultiplier(tower) {
    const hero = this.hero;
    if (!hero || !hero.alive || hero.typeId !== 'guide' || hero.echoTimer <= 0) return 1;
    const distance = Math.hypot(
      hero.container.position.x - tower.pad.x,
      hero.container.position.z - tower.pad.z,
    );
    const bonus = (hero.ultimateEchoTimer > 0 ? 1.4 : 1.25) + (hero.rateBonus || 0);
    const range = (hero.ultimateEchoTimer > 0 ? 7.0 : 5.0) + (hero.auraRangeBonus || 0);
    return distance <= range ? bonus : 1;
  }

  useHeroUltimate() {
    if (!this.hero) return false;
    const used = this.hero.useUltimate();
    this.ui?.sync(true);
    return used;
  }

  checkBossPhase(enemy) {
    if (!enemy || !enemy.alive || !enemy.type.boss) return;
    const ratio = enemy.hp / enemy.maxHp;
    const targetPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 0;
    while (enemy.bossPhase < targetPhase) {
      enemy.bossPhase += 1;
      this.applyBossPhase(enemy, enemy.bossPhase);
    }
  }

  applyBossPhase(enemy, phase) {
    const name = enemy.type.name;
    this.effects.ring(
      enemy.position.clone().setY(0.12),
      phase === 3 ? '#e8a4d6' : '#f4d27c',
      phase === 3 ? 4.2 : 3.2,
      0.7,
      0.2,
      0.9,
    );
    this.effects.burst(
      enemy.position.clone().setY(1.2),
      phase === 3 ? '#e8a4d6' : '#f4d27c',
      24,
      { speed: 3.8, up: 3, life: 0.7, gravity: 3 },
    );
    this.ui?.toast(`${name} · 第 ${phase} 阶段`, 'warn');
    this.runFlags.bossPhases += 1;
    this.sfx.setMusicIntensity(3);
    this.sfx.setMusicMode?.('boss');
    this.sfx.bossPhase?.(phase);
    this.ui?.flashScreen(
      phase === 3
        ? 'radial-gradient(circle, transparent 30%, rgba(232, 164, 214, 0.3))'
        : 'radial-gradient(circle, transparent 35%, rgba(244, 210, 124, 0.24))',
    );
    this.shake = Math.max(this.shake, phase === 3 ? 0.32 : 0.2);
    if (enemy.typeId === 'graduation') {
      enemy.bossArmor = phase === 2 ? 0.2 : 0.35;
      this.spawnEnemy(phase === 2 ? 'paper' : 'early');
      this.spawnEnemy(phase === 3 ? 'paper' : 'late');
    } else if (enemy.typeId === 'delayTrain') {
      enemy.speed *= phase === 2 ? 1.3 : 1.35;
      this.spawnEnemy('delivery');
      if (phase === 3) {
        this.spawnEnemy('train');
        this.spawnEnemy('train');
      }
    } else {
      enemy.speed *= phase === 2 ? 1.15 : 1.25;
      this.spawnEnemy(phase === 2 ? 'paper' : 'late');
      if (phase === 3) this.spawnEnemy('early');
    }
  }

  damageMultiplier(tower) {
    let multiplier = 1;
    if (this.levelModifier === 'historyEra' && tower.typeId === this.eraBuffType) multiplier *= 1.3;
    multiplier *= this.heroDamageMultiplier(tower);
    return multiplier;
  }

  updateAuras() {
    for (const tower of this.towers) {
      tower.auraRangeBoost = 0;
      tower.auraRateBoost = 0;
    }
    for (const support of this.towers) {
      if (!support.isSupport) continue;
      const stats = support.stats;
      let auraRange = stats.auraRange;
      let rangeBoost = stats.rangeBoost;
      let rateBoost = stats.rateBoost;
      if (this.levelModifier === 'heritage') {
        auraRange *= 1.25;
        rangeBoost *= 1.5;
        rateBoost *= 1.5;
      }
      if (this.levelModifier === 'duckFog') auraRange *= 0.85;
      for (const tower of this.towers) {
        if (tower === support || tower.isSupport) continue;
        const distance = Math.hypot(tower.pad.x - support.pad.x, tower.pad.z - support.pad.z);
        if (distance <= auraRange) {
          tower.auraRangeBoost = Math.max(tower.auraRangeBoost, rangeBoost);
          tower.auraRateBoost = Math.max(tower.auraRateBoost, rateBoost);
        }
      }
    }
  }

  updateSpawnGate() {
    const visible = (this.phase === 'prep' || this.phase === 'wave') && !this.paused;
    this.spawnGateRing.visible = visible;
    if (!visible) return;
    const point = this.world.curve.getPointAt(0);
    this.spawnGateRing.position.set(point.x, 0.08, point.z);
    const wave = this.phase === 'wave';
    this.spawnGateMat.color.set(wave ? '#e26555' : '#f4d27c');
    this.spawnGateMat.opacity = (wave ? 0.38 : 0.2) + Math.sin(this.gameTime * 4) * 0.1;
    this.spawnGateRing.scale.setScalar(1 + Math.sin(this.gameTime * 3.2) * 0.08);
  }

  updateTargetBeam() {
    const tower = this.selectedTower;
    if (!tower || !tower.target || !tower.target.alive) {
      this.targetBeam.visible = false;
      this.targetReticle.visible = false;
      return;
    }
    this.targetBeamStart.set(tower.pad.x, 1.25, tower.pad.z);
    tower.target.getAimPoint(this.targetBeamEnd);
    this.targetBeamDirection.copy(this.targetBeamEnd).sub(this.targetBeamStart);
    const length = this.targetBeamDirection.length();
    if (length < 0.05) {
      this.targetBeam.visible = false;
      this.targetReticle.visible = false;
      return;
    }
    this.targetBeam.position.copy(this.targetBeamStart).addScaledVector(this.targetBeamDirection, 0.5);
    this.targetBeam.quaternion.setFromUnitVectors(this.targetBeamUp, this.targetBeamDirection.normalize());
    this.targetBeam.scale.set(1, length, 1);
    this.targetBeamMat.color.set(tower.def.accent);
    this.targetBeamMat.opacity = 0.38 + Math.sin(this.gameTime * 6) * 0.1;
    this.targetBeam.visible = true;
    tower.target.getGroundPoint(this.targetReticle.position);
    this.targetReticle.position.y = 0.07;
    this.targetReticle.scale.setScalar(tower.target.type.boss ? 1.8 : 1);
    this.targetReticle.rotation.z = this.gameTime * 1.8;
    this.targetReticle.material.color.set(tower.def.accent);
    this.targetReticle.material.opacity = 0.6 + Math.sin(this.gameTime * 7) * 0.2;
    this.targetReticle.visible = true;
  }

  updateTowers(dt) {
    this.updateAuras();
    const elapsed = this.worldTime;
    for (const tower of this.towers) tower.update(dt, elapsed);
    this.updateTargetBeam();
    if (this.selectedTower && this.rangeRing.visible) {
      this.rangeRing.material.opacity = 0.68 + Math.sin(this.gameTime * 3.2) * 0.14;
      this.rangeFill.material.opacity = 0.06 + Math.sin(this.gameTime * 3.2) * 0.02;
    }
  }

  updateBossAbilities(dt) {
    if (this.phase !== 'wave') return;
    for (const enemy of this.enemies) {
      if (!enemy.alive || !enemy.type.boss) continue;
      enemy.abilityTimer -= dt;
      if (enemy.abilityTimer <= 1.15 && !enemy.abilityTelegraph) {
        enemy.abilityTelegraph = true;
        this.ui?.toast(`${enemy.type.name} 正在蓄力`, 'warn');
        this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), '#e8a4d6', 2.8, 0.8, 0.2, 0.9);
      }
      if (enemy.abilityTimer > 0) continue;
      enemy.abilityTimer = enemy.abilityInterval;
      enemy.abilityTelegraph = false;
      this.useBossAbility(enemy);
    }
  }

  useBossAbility(enemy) {
    const point = enemy.getAimPoint(new THREE.Vector3());
    this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), '#e8a4d6', 3.6, 0.7, 0.2, 0.9);
    this.effects.burst(point, '#e8a4d6', 18, { speed: 3.2, up: 2.4, life: 0.7, gravity: 3 });
    this.ui?.flashScreen('radial-gradient(circle, transparent 30%, rgba(232, 164, 214, 0.22))');
    this.shake = Math.max(this.shake, 0.18);
    if (enemy.typeId === 'delayTrain') {
      this.ui?.toast('晚点列车 · 加开班次', 'warn');
      this.spawnEnemy('delivery');
      this.spawnEnemy('train');
    } else if (enemy.typeId === 'graduation') {
      this.ui?.toast('毕业设计 · 查重扫描', 'warn');
      this.spawnEnemy('paper');
      if (this.towers.length) {
        const tower = this.towers[Math.floor(Math.random() * this.towers.length)];
        tower.silencedFor = Math.max(tower.silencedFor || 0, 1.6);
      }
    } else {
      this.ui?.toast('期末周 · 论文雨', 'warn');
      this.spawnEnemy('paper');
      if (this.towers.length) {
        const tower = this.towers[Math.floor(Math.random() * this.towers.length)];
        tower.silencedFor = Math.max(tower.silencedFor || 0, 1.8);
      }
    }
  }

  updateJammers() {
    const jammers = this.enemies.filter((enemy) => enemy.alive && enemy.type.jamAura);
    for (const tower of this.towers) {
      let factor = 1;
      for (const jammer of jammers) {
        const distance = Math.hypot(
          jammer.position.x - tower.pad.x,
          jammer.position.z - tower.pad.z,
        );
        if (distance <= jammer.type.jamAura) {
          factor = Math.min(factor, 1 - (jammer.type.jamPct || 0.25));
        }
      }
      tower.jamFactor = factor;
    }

    for (const enemy of this.enemies) {
      enemy.speedBonus = 0;
      enemy.wardFactor = 1;
    }
    for (const speaker of this.enemies) {
      if (!speaker.alive || !speaker.type.hasteAura) continue;
      for (const enemy of this.enemies) {
        if (!enemy.alive || enemy === speaker) continue;
        const distance = Math.hypot(
          enemy.position.x - speaker.position.x,
          enemy.position.z - speaker.position.z,
        );
        if (distance <= speaker.type.hasteAura) {
          enemy.speedBonus = Math.max(enemy.speedBonus, speaker.type.hastePct || 0.18);
        }
      }
    }

    for (const ward of this.enemies) {
      if (!ward.alive || !ward.type.wardAura) continue;
      for (const enemy of this.enemies) {
        if (!enemy.alive || enemy === ward) continue;
        const distance = Math.hypot(
          enemy.position.x - ward.position.x,
          enemy.position.z - ward.position.z,
        );
        if (distance <= ward.type.wardAura) {
          enemy.wardFactor = Math.min(enemy.wardFactor, 1 - (ward.type.wardPct || 0.2));
        }
      }
    }
  }

  updateEnemies(dt) {
    const elapsed = this.worldTime;    for (const support of this.towers) {
      if (support.branchEffect !== 'slowAura') continue;
      const range = support.stats.auraRange;
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const distance = Math.hypot(
          enemy.position.x - support.pad.x,
          enemy.position.z - support.pad.z,
        );
        if (distance <= range) {
          enemy.slowFactor = Math.max(enemy.slowFactor, 0.25);
          enemy.slowTimer = Math.max(enemy.slowTimer, 0.5);
        }
      }
    }
    for (const enemy of this.enemies) enemy.update(dt, elapsed);
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const projectile = this.projectiles[i];
      const alive = projectile.update(dt);
      if (!alive) this.projectiles.splice(i, 1);
    }
  }

  cleanup() {
    let removed = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive) {
        enemy.dispose();
        removed = true;
      }
    }
    if (removed) {
      this.enemies = this.enemies.filter((enemy) => enemy.alive);
    }
    for (const pad of this.world.pads) {
      if (pad.tower && !this.towers.includes(pad.tower)) {
        pad.tower = null;
        pad.setOccupied(false);
      }
    }
  }

  checkWaveEnd() {
    if (this.phase !== 'wave') return;
    if (this.spawnCursor < this.spawnQueue.length) return;
    if (this.enemies.length > 0) return;
    this.completeWave();
  }

  completeWave() {
    const wave = this.waves[this.waveIndex];
    const cleared = this.waveIndex + 1;
    this.stats.wavesCleared = cleared;
    if (!this.endless && this.waveIndex >= this.waves.length - 1) {
      this.victory();
      return;
    }
    this.hero?.gainXp(14);
    const bonus = wave.bonus;
    this.coins += bonus;
    this.stats.coinsEarned += bonus;
    this.waveIndex++;
    if (this.endless) {
      this.waves.push(this.makeEndlessWave(this.waves.length));
    }
    this.phase = 'prep';
    this.wave = null;
    this.sfx.setMusicIntensity(1);
    this.sfx.setMusicMode?.('battle');
    this.autoWaveTimer = this.settings?.autoWave ? 4 : 0;
    this.saveCheckpoint();
    this.sfx.waveClear();
    this.haptic([8, 18, 8]);
    this.effects.ring(new THREE.Vector3(13.3, 0.1, -6.4), '#f4d27c', 2.4, 0.65, 0.2, 0.8);
    this.ui?.floatText(new THREE.Vector3(13.3, 2.0, -6.4), `波次奖励 +${bonus}`, 'coin');
    this.ui?.toast(
      this.endless
        ? `守住第 ${cleared} 波 · 无尽继续 · +${bonus} 银杏币`
        : `守住第 ${this.waveIndex} 波 · 奖励 +${bonus} 银杏币`,
      'good',
    );
    this.ui?.sync(true);
  }

  makeEndlessWave(index) {
    const tier = Math.max(0, index - WAVES.length);
    const boss = tier % 5 === 0;
    const groups = [];
    const bossCycle = ['boss', 'graduation', 'delayTrain'];
    const bossType = bossCycle[Math.floor(tier / 5) % bossCycle.length];
    if (boss) groups.push({ type: bossType, count: 1, gap: 1, delay: 0 });
    groups.push({ type: 'early', count: Math.min(28, 6 + tier * 2), gap: 0.6, delay: 1 });
    groups.push({ type: 'train', count: Math.min(24, 4 + tier), gap: 0.8, delay: 4 });
    groups.push({ type: 'paper', count: Math.min(14, 2 + Math.floor(tier / 2)), gap: 1.5, delay: 2 });
    groups.push({ type: 'delivery', count: Math.min(10, 1 + Math.floor(tier / 3)), gap: 2, delay: 6 });
    if (tier >= 1) {
      groups.push({ type: 'drone', count: Math.min(6, 1 + Math.floor(tier / 2)), gap: 1.3, delay: 5 });
      groups.push({ type: 'card', count: Math.min(6, 2 + tier), gap: 0.9, delay: 7 });
      groups.push({ type: 'umbrella', count: Math.min(5, 1 + Math.floor(tier / 2)), gap: 1.2, delay: 10 });
      groups.push({ type: 'parcel', count: Math.min(4, 1 + Math.floor(tier / 3)), gap: 1.7, delay: 12 });
      groups.push({ type: 'bell', count: Math.min(4, 1 + Math.floor(tier / 3)), gap: 1.8, delay: 9 });
      groups.push({ type: 'wind', count: Math.min(8, 3 + tier), gap: 0.7, delay: 4 });
      groups.push({ type: 'ward', count: Math.min(3, 1 + Math.floor(tier / 4)), gap: 1.8, delay: 11 });
      groups.push({ type: 'bus', count: Math.min(3, 1 + Math.floor(tier / 4)), gap: 2.2, delay: 14 });
      groups.push({ type: 'powerbank', count: Math.min(8, 4 + tier), gap: 0.8, delay: 6 });
    }
    if (tier >= 2) {
      groups.push({ type: 'jammer', count: Math.min(4, 1 + Math.floor(tier / 3)), gap: 1.6, delay: 6 });
    }
    if (tier >= 3) {
      groups.push({ type: 'speaker', count: Math.min(4, 1 + Math.floor(tier / 3)), gap: 1.8, delay: 9 });
    }
    if (tier >= 3) {
      groups.push({ type: 'medic', count: 1 + Math.floor(tier / 6), gap: 2, delay: 10 });
    }
    return {
      name: `第 ${index + 1} 波`,
      tag: '无尽晚自习',
      hp: Math.min(9, 3.15 + tier * 0.3),
      bonus: 120 + tier * 15,
      boss,
      bossType,
      endless: true,
      groups,
    };
  }

  achievementValue(kind, meta) {
    switch (kind) {
      case 'heroesUsed':
        return Object.keys(meta.heroesUsed || {}).length;
      case 'towersUsed':
        return Object.keys(meta.towersUsed || {}).length;
      case 'mapsPlayed':
        return Object.keys(meta.mapsPlayed || {}).length;
      case 'legendStars':
        return Object.values(meta.legendStars || {}).filter((value) => value > 0).length;
      case 'totalStars':
        return meta.stars || 0;
      case 'dailyStreak': {
        const completed = meta.challenges || {};
        const cursor = new Date();
        cursor.setHours(0, 0, 0, 0);
        let streak = 0;
        while (true) {
          const key = `daily-${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
          if (!completed[key]) break;
          streak += 1;
          cursor.setDate(cursor.getDate() - 1);
        }
        return streak;
      }
      default:
        return Number(meta.totals?.[kind]) || 0;
    }
  }

  recordProgress(won) {
    if (this.tutorial) return;
    const meta = loadMeta();
    meta.totals.victories += won ? 1 : 0;
    meta.totals.kills += this.stats.kills || 0;
    meta.totals.noLeakWins += won && (this.stats.leaked || 0) === 0 ? 1 : 0;
    meta.totals.maxWave = Math.max(meta.totals.maxWave || 0, this.stats.wavesCleared || 0);
    meta.totals.bossPhases += this.runFlags.bossPhases || 0;
    meta.totals.legendWins += won && this.level ? 1 : 0;
    meta.totals.maxHeroLevel = Math.max(meta.totals.maxHeroLevel || 0, this.hero?.level || 0);
    meta.totals.droneKills = (meta.totals.droneKills || 0) + (this.stats.droneKills || 0);
    meta.totals.labKills = (meta.totals.labKills || 0) + (this.stats.labKills || 0);
    meta.totals.medicKills = (meta.totals.medicKills || 0) + (this.stats.medicKills || 0);
    meta.totals.jammerKills = (meta.totals.jammerKills || 0) + (this.stats.jammerKills || 0);
    meta.totals.speakerKills = (meta.totals.speakerKills || 0) + (this.stats.speakerKills || 0);
    meta.totals.cardKills = (meta.totals.cardKills || 0) + (this.stats.cardKills || 0);
    meta.totals.nightmareWins = (meta.totals.nightmareWins || 0) + (won && this.difficultyId === 'nightmare' ? 1 : 0);
    if (won && this.levelId === 'bossrush') meta.totals.bossRushWins = (meta.totals.bossRushWins || 0) + 1;
    if (this.endless) {
      meta.totals.endlessBest = Math.max(meta.totals.endlessBest || 0, this.stats.wavesCleared || 0);
    }
    const runName = this.level?.name || this.chapter?.name || (this.endless ? '无尽晚自习' : '自由守卫');
    meta.runs = [{
      kind: this.level ? 'legend' : this.chapter ? 'chapter' : this.endless ? 'endless' : 'free',
      id: this.levelId || this.chapterId || this.mapId,
      name: runName,
      stars: won ? (this.lastRating || 0) : 0,
      kills: this.stats.kills || 0,
      leaks: this.stats.leaked || 0,
      time: Math.round(this.gameTime || 0),
      date: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
    }, ...(Array.isArray(meta.runs) ? meta.runs : [])].slice(0, 5);
    meta.mapsPlayed[this.mapId] = true;
    if (this.hero) meta.heroesUsed[this.hero.typeId] = true;
    for (const typeId of Object.keys(this.runFlags.builtTypes || {})) {
      if (this.runFlags.builtTypes[typeId]) meta.towersUsed[typeId] = true;
    }
    for (const typeId of Object.keys(this.runFlags.seenEnemies || {})) {
      if (this.runFlags.seenEnemies[typeId]) meta.seenEnemies[typeId] = true;
    }
    if (this.hero) {
      const heroId = this.hero.typeId;
      const oldXp = meta.heroMastery[heroId] || 0;
      const mastery = Math.round(
        (this.hero.level || 1) * 8
        + (this.stats.wavesCleared || 0) * 4
        + (won ? 20 : 5)
        + (this.stats.kills || 0) * 0.15,
      );
      meta.heroMastery[heroId] = oldXp + mastery;
      const levelForXp = (xp) => {
        let level = 1;
        for (let index = 1; index < HERO_MASTERY_XP.length; index++) {
          if (xp >= HERO_MASTERY_XP[index]) level = index + 1;
        }
        return level;
      };
      const oldLevel = levelForXp(oldXp);
      const newLevel = levelForXp(meta.heroMastery[heroId]);
      const previousMilestone = Math.max(1, Math.min(6, Number(meta.heroMilestones?.[heroId]) || 1));
      if (newLevel > previousMilestone) {
        const rewards = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 };
        let contribution = 0;
        for (let level = previousMilestone + 1; level <= newLevel; level++) {
          contribution += rewards[level] || 0;
        }
        if (contribution > 0) {
          meta.points += contribution;
          meta.heroMilestones = meta.heroMilestones || {};
          meta.heroMilestones[heroId] = newLevel;
          this.ui?.toast(`英雄熟练度 Lv.${newLevel} · 校园贡献 +${contribution}`, 'good');
        }
      } else if (oldLevel < newLevel && meta.heroMilestones) {
        meta.heroMilestones[heroId] = Math.max(previousMilestone, newLevel);
      }
    }
    if (won && this.challenge && !meta.challenges[this.challenge.key]) {
      meta.challenges[this.challenge.key] = true;
      meta.points += this.challenge.reward || 0;
      meta.totals.challenges += 1;
      if (this.challenge.type === 'weekly') meta.totals.weeklyChallenges += 1;
      this.challengeReward = {
        type: this.challenge.type,
        name: this.challenge.name,
        reward: this.challenge.reward || 0,
        first: true,
      };
      this.ui?.toast(
        `${this.challenge.type === 'weekly' ? '每周挑战' : '每日挑战'}完成 · 贡献 +${this.challenge.reward}`,
        'good',
      );
      this.ui?.celebrate?.(26);
    }
    const rating = this.objectiveResults.length
      ? this.objectiveResults.filter((objective) => objective.done).length
      : (won ? (this.hp >= 16 ? 3 : this.hp >= 10 ? 2 : 1) : 0);
    const recordKey = this.challenge?.key || this.level?.id || this.chapter?.id || this.mapId;
    const previousRecord = meta.records[recordKey];
    const improved = won && (!previousRecord
      || rating > previousRecord.stars
      || (rating === previousRecord.stars && this.gameTime < previousRecord.time));
    if (improved) {
      meta.records[recordKey] = {
        stars: rating,
        time: Math.round(this.gameTime),
        kills: this.stats.kills || 0,
        date: new Date().toISOString().slice(0, 10),
      };
    }
    this.newRecord = Boolean(improved);
    this.bestRecord = meta.records[recordKey] || null;
    const unlocked = [];
    for (const achievement of ACHIEVEMENTS) {
      if (meta.achievements[achievement.id]) continue;
      if (this.achievementValue(achievement.kind, meta) >= achievement.threshold) {
        meta.achievements[achievement.id] = true;
        unlocked.push(achievement);
      }
    }
    saveMeta(meta);
    if (unlocked.length) this.ui?.celebrate?.(unlocked.length * 8);
    for (const achievement of unlocked) {
      this.ui?.toast(`成就解锁 · ${achievement.name}`, 'good');
    }
    return { meta, unlocked };
  }

  victory() {
    if (this.phase === 'won') return;
    this.phase = 'won';
    this.stats.won = true;
    clearSavedRun();
    this.chapterReward = null;
    this.objectiveResults = this.evaluateObjectives();
    const objectiveRating = this.objectiveResults.length
      ? this.objectiveResults.filter((objective) => objective.done).length
      : null;
    const rating = objectiveRating ?? (this.hp >= 16 ? 3 : this.hp >= 10 ? 2 : 1);
    this.lastRating = rating;
    if (this.chapter) {
      const meta = loadMeta();
      const previous = meta.chapterStars[this.chapter.id] || 0;
      meta.chapterStars[this.chapter.id] = Math.max(previous, rating);
      meta.stars = Object.values(meta.chapterStars).reduce((sum, value) => sum + value, 0);
      const chapterPoints = Math.round(this.chapter.reward * (this.difficulty.reward || 1));
      meta.points += chapterPoints;
      saveMeta(meta);
      this.chapterReward = {
        rating,
        best: meta.chapterStars[this.chapter.id],
        points: chapterPoints,
        chapter: this.chapter.name,
        objectives: this.objectiveResults,
        totalStars: meta.stars,
        pointsTotal: meta.points,
      };
    }
    if (this.level) {
      const meta = loadMeta();
      const previous = meta.legendStars[this.level.id] || 0;
      meta.legendStars[this.level.id] = Math.max(previous, rating);
      const levelPoints = Math.round(this.level.reward * (this.difficulty.reward || 1));
      meta.points += levelPoints;
      saveMeta(meta);
      this.levelRewardInfo = {
        rating,
        best: meta.legendStars[this.level.id],
        points: levelPoints,
        level: this.level.name,
        objectives: this.objectiveResults,
        pointsTotal: meta.points,
      };
    }
    this.stats.wavesCleared = this.waves.length;
    this.stats.elapsed = this.gameTime;
    this.hp = Math.max(0, this.hp);
    if (this.tutorial) {
      const meta = loadMeta();
      meta.tutorialDone = true;
      meta.tutorialLevelDone = true;
      saveMeta(meta);
    }
    this.recordProgress(true);
    this.deselect();
    this.sfx.setMusicIntensity(1);
    this.sfx.setMusicMode?.('victory');
    this.sfx.victory();
    this.haptic([20, 40, 20, 40]);
    this.ui?.flashScreen('radial-gradient(circle, transparent 28%, rgba(244, 210, 124, 0.34))');
    this.effects.ring(new THREE.Vector3(13.3, 0.1, -6.4), '#f4d27c', 8, 1.4, 0.3, 0.9);
    this.effects.burst(new THREE.Vector3(13.3, 3.5, -6.4), '#f6d77e', 45, {
      speed: 4.5,
      up: 4,
      life: 1.4,
      gravity: 2.5,
    });
    this.ui?.showResult('win', this.resultData());
    this.ui?.sync(true);
  }

  defeat() {
    if (this.phase === 'lost') return;
    this.phase = 'lost';
    this.stats.won = false;
    this.stats.elapsed = this.gameTime;
    this.recordProgress(false);
    this.world.core.low = true;
    this.deselect();
    this.shake = 0.8;
    this.sfx.setMusicIntensity(1);
    this.sfx.setMusicMode?.('defeat');
    this.sfx.defeat();
    this.haptic([45, 60, 45]);
    this.ui?.flashScreen('radial-gradient(circle, transparent 25%, rgba(196, 48, 42, 0.45))');
    this.effects.ring(new THREE.Vector3(13.3, 0.1, -6.4), '#e26555', 5.2, 1.2, 0.35, 0.9);
    this.effects.burst(new THREE.Vector3(13.3, 3.2, -6.4), '#e26555', 36, {
      speed: 4.2,
      up: 3.6,
      life: 1.2,
      gravity: 3,
    });
    this.ui?.showResult('lose', this.resultData());
    this.ui?.sync(true);
  }

  resultData() {
    const objectiveRating = this.objectiveResults.length
      ? this.objectiveResults.filter((objective) => objective.done).length
      : null;
    const rating = this.stats.won
      ? (objectiveRating ?? (this.hp >= 16 ? 3 : this.hp >= 10 ? 2 : 1))
      : 0;
    const reward = this.chapterReward;
    const levelReward = this.levelRewardInfo;
    return {
      won: this.stats.won,
      tutorial: this.tutorial,
      wavesCleared: this.stats.wavesCleared,
      totalWaves: this.endless || this.tutorial ? this.waves.length : WAVES.length,
      endless: this.endless,
      kills: this.stats.kills,
      leaked: this.stats.leaked,
      coinsEarned: this.stats.coinsEarned,
      hp: this.hp,
      maxHp: this.maxHp,
      elapsed: this.stats.elapsed,
      rating,
      objectives: this.objectiveResults,
      challenge: this.challenge?.name || null,
      challengeReward: this.challengeReward,
      chapter: this.chapter?.name || null,
      chapterStars: reward?.rating || 0,
      chapterBest: reward?.best || 0,
      chapterPoints: reward?.points || 0,
      newRecord: Boolean(this.newRecord),
      bestRecord: this.bestRecord,
      level: this.level?.name || null,
      levelStars: levelReward?.rating || 0,
      levelBest: levelReward?.best || 0,
      levelPoints: levelReward?.points || 0,
      hero: this.hero?.type.name || null,
      heroLevel: this.hero?.level || null,
      ngPlus: this.ngPlus || 0,
      totalStars: reward?.totalStars || null,
      pointsTotal: reward?.pointsTotal || null,
    };
  }

  damageCore(amount) {
    if (this.phase !== 'prep' && this.phase !== 'wave') return;
    this.hp = Math.max(0, this.hp - amount);
    this.stats.leaked += 1;
    this.world.damageCore();
    this.ui?.flashScreen();
    this.shake = 0.42;
    this.sfx.coreHit();
    this.haptic([20, 35, 20]);
    this.ui?.floatText(this.corePoint, `-${amount}`, 'danger');
    this.ui?.toast(`漏怪 · 思源楼耐久 -${amount}`, 'danger');
    this.world.core.low = this.hp <= this.maxHp * 0.32;
    if (this.hp <= 0) this.defeat();
  }

  leakEnemy(enemy) {
    if (enemy.leaked) return;
    enemy.leaked = true;
    const damage = Math.max(1, Math.round(enemy.type.coreDamage * this.difficulty.core));
    this.damageCore(damage);
  }

  killEnemy(enemy) {
    if (enemy.rewarded) return;
    enemy.rewarded = true;
    const reward = enemy.type.reward;
    this.coins += reward;
    this.stats.kills += 1;
    if (enemy.typeId === 'drone') this.stats.droneKills = (this.stats.droneKills || 0) + 1;
    if (enemy.typeId === 'medic') this.stats.medicKills = (this.stats.medicKills || 0) + 1;
    if (enemy.typeId === 'jammer') this.stats.jammerKills = (this.stats.jammerKills || 0) + 1;
    if (enemy.typeId === 'speaker') this.stats.speakerKills = (this.stats.speakerKills || 0) + 1;
    if (enemy.typeId === 'card') this.stats.cardKills = (this.stats.cardKills || 0) + 1;
    if (enemy.lastDamageSource?.typeId === 'lab') this.stats.labKills = (this.stats.labKills || 0) + 1;
    this.stats.coinsEarned += reward;
    const point = enemy.getAimPoint(new THREE.Vector3());
    this.sfx.kill();
    this.effects.burst(point, enemy.type.boss ? '#d08ad6' : '#f0c45a', enemy.type.boss ? 34 : 9, {
      speed: enemy.type.boss ? 4 : 2.2,
      up: enemy.type.boss ? 3 : 1.8,
      life: enemy.type.boss ? 1 : 0.55,
      gravity: 4,
    });
    this.ui?.floatText(point, `+${reward}`, 'coin');
    if (enemy.type.boss) {
      this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), '#f4d27c', 6, 1.1, 0.2, 0.9);
      this.ui?.toast('期末周被击退！最后清理剩余敌人', 'good');
      this.shake = 0.35;
    }
    if (enemy.type.split && !enemy.splitDone && this.phase === 'wave') {
      enemy.splitDone = true;
      const split = enemy.type.split;
      for (let i = 0; i < split.count; i++) {
        const child = this.spawnEnemy(split.type);
        if (!child) continue;
        child.maxHp = Math.max(1, Math.round(child.maxHp * split.hpScale));
        child.hp = child.maxHp;
        child.progress = Math.max(0, enemy.progress - 0.25 + i * 0.18);
        child.syncPosition();
        child.refreshHpBar();
      }
      this.effects.ring(enemy.getGroundPoint(new THREE.Vector3()), '#5f9e7a', 1.8, 0.5, 0.2, 0.8);
      this.ui?.toast('共享单车散架了 · 小心两辆小车', 'warn');
    }
  }

  applyPush(target, stats) {
    const position = target.getGroundPoint(new THREE.Vector3());
    this.effects.ring(position, '#9ed9ef', stats.splash * 1.2, 0.5, 0.2, 0.8);
    this.effects.burst(new THREE.Vector3(position.x, 0.5, position.z), '#d9f1fa', 14, {
      speed: 3.2,
      up: 2.2,
      life: 0.55,
      gravity: 4,
    });
    for (const enemy of this.enemies.slice()) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.position.x - position.x, enemy.position.z - position.z);
      if (distance <= stats.splash + enemy.type.radius * 0.6) {
        enemy.takeDamage(stats.damage);
        if (enemy.alive) {
          const push = stats.push * (this.levelModifier === 'sportsMeet' ? 1.5 : 1);
          enemy.progress = Math.max(0, enemy.progress - push);
          if (stats.stun) {
            enemy.stunTimer = Math.max(enemy.stunTimer, stats.stun);
            this.effects.burst(enemy.getAimPoint(new THREE.Vector3()), '#b8a6e8', 5, { speed: 1.6, up: 1.3, life: 0.35, gravity: 2 });
            this.ui?.floatText(enemy.getAimPoint(new THREE.Vector3()), '眩晕', 'stun');
          }
          enemy.syncPosition();
        }
      }
    }
    this.sfx.hit();
  }

  applySteam(target, stats) {
    const position = target.getGroundPoint(new THREE.Vector3());
    this.effects.ring(position, '#b6e3a8', stats.splash * 1.1, 0.55, 0.2, 0.7);
    this.effects.burst(new THREE.Vector3(position.x, 0.55, position.z), '#dff5d2', 14, {
      speed: 2.4,
      up: 1.8,
      life: 0.6,
      gravity: 3,
    });
    for (const enemy of this.enemies.slice()) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.position.x - position.x, enemy.position.z - position.z);
      if (distance <= stats.splash + enemy.type.radius * 0.6) {
        enemy.takeDamage(stats.damage, { slow: stats.slow, slowDur: stats.slowDur });
      }
    }
    this.sfx.hit();
  }

  applySplash(position, stats) {
    this.effects.ring(position, '#e8b64c', stats.splash * 1.15, 0.55, 0.25, 0.75);
    this.effects.burst(new THREE.Vector3(position.x, 0.4, position.z), '#f4d27c', 16, {
      speed: 3.2,
      up: 2,
      life: 0.6,
      gravity: 5,
    });
    this.sfx.hit();
    const radius = stats.splash;
    for (const enemy of this.enemies.slice()) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.position.x - position.x, enemy.position.z - position.z);
      if (distance <= radius + enemy.type.radius * 0.6) {
        enemy.takeDamage(stats.damage);
      }
    }
  }

  hitAt(ndcX, ndcY) {
    if (this.phase === 'title' || this.phase === 'won' || this.phase === 'lost') return false;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const point = new THREE.Vector3();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15);
    if (!raycaster.ray.intersectPlane(ground, point)) {
      this.deselect();
      return false;
    }
    let bestPad = null;
    let bestDistance = Infinity;
    for (const pad of this.world.pads) {
      const distance = Math.hypot(pad.x - point.x, pad.z - point.z);
      if (distance <= 1.7 && distance < bestDistance) {
        bestDistance = distance;
        bestPad = pad;
      }
    }
    if (!bestPad) {
      if (this.hero && this.hero.alive && this.hero.commandActive) {
        this.hero.commandTo(point.x, point.z);
        return true;
      }
      this.deselect();
      return false;
    }
    this.hero?.setSelected(false);
    if (bestPad.tower) this.selectTower(bestPad.tower);
    else this.selectPad(bestPad);
    return true;
  }

  toggleHeroCommand() {
    if (!this.hero || !this.hero.alive) return false;
    const active = !this.hero.commandActive;
    if (active) this.deselect();
    this.hero.setSelected(active);
    this.sfx.click();
    this.ui?.toast(active ? '点击地面移动英雄' : '英雄待命', 'info');
    this.ui?.sync(true);
    return active;
  }

  useHeroSkill() {
    if (!this.hero) return false;
    const used = this.hero.useSkill();
    this.ui?.sync(true);
    return used;
  }

  isTowerAvailable(typeId) {
    return !this.availableTowerIds || this.availableTowerIds.has(typeId);
  }

  nextTowerUnlock() {
    if (!this.towerLockActive || !this.availableTowerIds) return null;
    let best = null;
    for (const [id, stars] of Object.entries(TOWER_UNLOCK_STARS)) {
      if (this.availableTowerIds.has(id)) continue;
      if (!best || stars < best.stars) {
        best = { id, name: TOWER_TYPES[id]?.name || id, stars };
      }
    }
    return best;
  }

  showBuildRange(typeId) {
    const def = TOWER_TYPES[typeId];
    const pad = this.selectedPad;
    if (!def || !pad || pad.tower || !this.isTowerAvailable(typeId)) return;
    if (!this.buildGhost || this.buildGhostType !== typeId || this.buildGhostPad !== pad) {
      this.hideBuildGhost();
      this.buildGhost = new Tower(this, pad, typeId);
      this.buildGhostType = typeId;
      this.buildGhostPad = pad;
      this.buildGhost.group.traverse((object) => {
        if (!object.isMesh || !object.material) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          material.transparent = true;
          material.opacity = 0.38;
          material.depthWrite = false;
          if (material.emissive) {
            material.emissive.set(def.accent);
            material.emissiveIntensity = 0.45;
          }
        }
        object.castShadow = false;
      });
    }
    this.buildGhost.group.visible = true;
    const stats = def.levels[0];
    const range = def.id === 'library' ? stats.auraRange : stats.range;
    this.rangeRing.visible = true;
    this.rangeRing.material.color.set(def.accent);
    this.rangeRing.material.opacity = 0.8;
    this.rangeRing.position.set(pad.x, 0.09, pad.z);
    this.rangeRing.scale.setScalar(range);
    this.rangeFill.visible = true;
    this.rangeFill.material.color.set(def.accent);
    this.rangeFill.material.opacity = 0.09;
    this.rangeFill.position.set(pad.x, 0.085, pad.z);
    this.rangeFill.scale.setScalar(range);
  }

  hideBuildRange() {
    this.hideBuildGhost();
    if (this.selectedTower) return;
    this.rangeRing.visible = false;
    this.rangeFill.visible = false;
  }

  hideBuildGhost() {
    if (!this.buildGhost) return;
    this.buildGhost.dispose();
    this.buildGhost = null;
    this.buildGhostType = null;
    this.buildGhostPad = null;
  }

  selectPad(pad) {
    if (pad.tower) {
      this.selectTower(pad.tower);
      return;
    }
    this.clearSelectionState();
    this.selectedPad = pad;
    this.world.setPadActive(pad, true);
    this.buildPreview.visible = true;
    this.buildPreview.position.set(pad.x, 0.1, pad.z);
    this.rangeRing.visible = false;
    this.rangeFill.visible = false;
    this.ui?.showBuildPanel(pad);
    this.sfx.click();
  }

  selectTower(tower) {
    this.clearSelectionState();
    this.selectedPad = tower.pad;
    this.selectedTower = tower;
    this.world.setPadActive(tower.pad, true);
    this.rangeRing.visible = true;
    this.rangeRing.material.color.set(tower.def.accent);
    this.rangeRing.material.opacity = 0.8;
    this.rangeRing.position.set(tower.pad.x, 0.09, tower.pad.z);
    this.rangeRing.scale.setScalar(tower.displayRange);
    this.rangeFill.visible = true;
    this.rangeFill.material.color.set(tower.def.accent);
    this.rangeFill.material.opacity = 0.09;
    this.rangeFill.position.set(tower.pad.x, 0.085, tower.pad.z);
    this.rangeFill.scale.setScalar(tower.displayRange);
    this.buildPreview.visible = false;
    this.ui?.showTowerPanel(tower);
    this.sfx.click();
  }

  clearSelectionState() {
    this.hideBuildGhost();
    if (this.selectedTower?.clearBranchPreview) this.selectedTower.clearBranchPreview();
    if (this.selectedPad) this.world.setPadActive(this.selectedPad, false);
    this.selectedPad = null;
    this.selectedTower = null;
    this.rangeRing.visible = false;
    this.rangeFill.visible = false;
    this.buildPreview.visible = false;
    if (this.targetBeam) this.targetBeam.visible = false;
    if (this.targetReticle) this.targetReticle.visible = false;
  }

  deselect() {
    this.clearSelectionState();
    this.ui?.clearSelection();
  }

  buildAt(padIndex, typeId) {
    this.hideBuildGhost();
    const pad = this.world.pads[padIndex];
    const def = TOWER_TYPES[typeId];
    if (!pad || !def || pad.tower) {
      this.sfx.deny();
      return false;
    }
    if (!this.isTowerAvailable(typeId)) {
      this.sfx.deny();
      this.ui?.toast(`${def.name}需 ${TOWER_UNLOCK_STARS[typeId] || 0} 星解锁`, 'warn');
      return false;
    }
    if (this.phase !== 'prep' && this.phase !== 'wave') return false;
    if (this.coins < def.cost) {
      this.sfx.deny();
      this.ui?.toast('银杏币不足，先清理敌人吧', 'warn');
      return false;
    }
    const tower = new Tower(this, pad, typeId);
    this.towers.push(tower);
    this.runFlags.builtTypes[typeId] = true;
    this.runFlags.maxTowers = Math.max(this.runFlags.maxTowers, this.towers.length);
    pad.tower = tower;
    pad.setOccupied(true);
    this.coins -= def.cost;
    this.stats.spent += def.cost;
    this.effects.ring(new THREE.Vector3(pad.x, 0.1, pad.z), def.accent, 2.6, 0.5, 0.2, 0.85);
    this.effects.burst(new THREE.Vector3(pad.x, 0.9, pad.z), def.accent, 14, {
      speed: 2.2,
      up: 2.1,
      life: 0.55,
      gravity: 3,
    });
    this.sfx.build();
    this.haptic(12);
    this.ui?.toast(`${def.name} 已就位`, 'good');
    this.world.setPadActive(pad, false);
    this.selectTower(tower);
    if (this.tutorial) this.deselect();
    this.saveCheckpoint();
    this.ui?.sync(true);
    return true;
  }

  setSelectedTowerTargetMode(mode) {
    const tower = this.selectedTower;
    if (!tower) return false;
    tower.setTargetMode(mode);
    const labels = { first: '最前', last: '最后', strong: '最强', close: '最近' };
    const label = labels[mode] || '最前';
    this.effects.ring(new THREE.Vector3(tower.pad.x, 0.12, tower.pad.z), tower.def.accent, 1.25, 0.32, 0.14, 0.6);
    this.ui?.floatText(new THREE.Vector3(tower.pad.x, 1.65, tower.pad.z), `目标 · ${label}`, 'good');
    this.sfx.click();
    this.saveCheckpoint();
    return true;
  }

  upgradeSelected() {
    const tower = this.selectedTower;
    if (!tower) return false;
    const next = tower.def.levels[tower.level];
    if (!next) {
      this.sfx.deny();
      return false;
    }
    if (this.coins < next.cost) {
      this.sfx.deny();
      this.ui?.toast('银杏币不足，无法升级', 'warn');
      return false;
    }
    if (!tower.upgrade()) return false;
    this.sfx.upgrade();
    this.haptic([10, 24, 10]);
    this.effects.ring(new THREE.Vector3(tower.pad.x, 0.12, tower.pad.z), '#f4d27c', 3.4, 0.6, 0.2, 0.95);
    this.effects.burst(new THREE.Vector3(tower.pad.x, 1.2, tower.pad.z), '#f4d27c', 16, {
      speed: 2.4,
      up: 2.4,
      life: 0.7,
      gravity: 3,
    });
    this.ui?.toast(`${tower.def.name} 升至 Lv.${tower.level}`, 'good');
    if (this.tutorial) this.deselect();
    this.rangeRing.scale.setScalar(tower.displayRange);
    this.rangeFill.scale.setScalar(tower.displayRange);
    this.saveCheckpoint();
    this.ui?.refreshTowerPanel(tower);
    this.ui?.sync(true);
    return true;
  }

  chooseTowerBranch(branchId) {
    const tower = this.selectedTower;
    if (!tower || !tower.applyBranch) return false;
    if (!tower.applyBranch(branchId)) {
      this.sfx.deny();
      return false;
    }
    this.sfx.upgrade();
    this.haptic([8, 20, 8]);
    const accent = tower.def.accent;
    this.effects.ring(new THREE.Vector3(tower.pad.x, 0.12, tower.pad.z), accent, 3.0, 0.7, 0.2, 0.95);
    this.effects.burst(new THREE.Vector3(tower.pad.x, 1.35, tower.pad.z), accent, 20, {
      speed: 2.6,
      up: 2.6,
      life: 0.7,
      gravity: 2.6,
    });
    this.ui?.floatText(new THREE.Vector3(tower.pad.x, 1.7, tower.pad.z), tower.branchDef.name, 'stun');
    this.ui?.toast(`${tower.def.name} · ${tower.branchDef.name}`, 'good');
    this.ui?.sync(true);
    return true;
  }

  sellSelected() {
    const tower = this.selectedTower;
    if (!tower) return false;
    const refund = Math.round(tower.spent * GAME.sellRatio);
    this.coins += refund;
    this.runFlags.sellCount += 1;
    const index = this.towers.indexOf(tower);
    if (index >= 0) this.towers.splice(index, 1);
    const pad = tower.pad;
    tower.clearBranchPreview?.();
    tower.dispose();
    pad.tower = null;
    pad.setOccupied(false);
    this.effects.burst(new THREE.Vector3(pad.x, 0.8, pad.z), '#c9c1ae', 14, {
      speed: 2,
      up: 1.4,
      life: 0.5,
      gravity: 3,
    });
    this.sfx.sell();
    this.ui?.floatText(new THREE.Vector3(pad.x, 1.25, pad.z), `+${refund}`, 'coin');
    this.ui?.toast(`已出售 · 返还 ${refund} 银杏币`, 'info');
    this.deselect();
    this.saveCheckpoint();
    this.ui?.sync(true);
    return true;
  }

  toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
    this.sfx.click();
    this.ui?.sync(true);
    return this.speed;
  }

  setPaused(paused) {
    if (this.phase !== 'prep' && this.phase !== 'wave') return;
    this.paused = paused;
    if (paused) {
      if (this.targetBeam) this.targetBeam.visible = false;
      if (this.targetReticle) this.targetReticle.visible = false;
      this.selectedTower?.clearBranchPreview?.();
      this.hideBuildGhost();
      if (this.hero) {
        if (this.hero.pathLine) this.hero.pathLine.visible = false;
        if (this.hero.destinationMarker) this.hero.destinationMarker.visible = false;
        if (this.hero.targetRing) this.hero.targetRing.visible = false;
      }
    }
    this.ui?.showPause(paused);
    this.ui?.sync(true);
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  useAbility() {
    if (this.phase !== 'wave' || this.paused) return false;
    if (this.abilityCooldown > 0) return false;
    const targets = this.enemies.filter((enemy) => enemy.alive);
    if (!targets.length) return false;
    for (const enemy of targets) {
      enemy.slowFactor = Math.max(enemy.slowFactor, 0.55);
      enemy.slowTimer = Math.max(enemy.slowTimer, 4.5);
    }
    this.abilityCooldown = this.abilityMaxCooldown;
    this.runFlags.abilityUses += 1;
    this.sfx.bell();
    this.haptic(25);
    this.effects.ring(new THREE.Vector3(0.6, 0.1, 0.4), '#78c6e8', 18, 1.1, 0.2, 0.8);
    this.effects.burst(new THREE.Vector3(0.6, 3, 0.4), '#cfefff', 30, {
      speed: 4.2,
      up: 4,
      life: 0.9,
      gravity: 2,
    });
    this.shake = 0.25;
    this.ui?.toast('校钟长鸣 · 全场减速 4.5 秒', 'good');
    this.ui?.sync(true);
    return true;
  }

  wavePreview() {
    if (this.phase === 'wave') {
      const remaining = this.enemies.filter((enemy) => enemy.alive).length + (this.spawnQueue.length - this.spawnCursor);
      return { wave: this.wave, remaining, total: this.spawnQueue.length };
    }
    if (this.waveIndex >= this.waves.length) return null;
    const wave = this.waves[this.waveIndex];
    const counts = new Map();
    for (const group of wave.groups) {
      counts.set(group.type, (counts.get(group.type) || 0) + group.count);
    }
    return { wave, counts: [...counts.entries()], remaining: null, total: null };
  }

  snapshot() {
    return {
      phase: this.phase,
      paused: this.paused,
      speed: this.speed,
      difficulty: this.difficultyId,
      chapterId: this.chapterId,
      levelId: this.levelId,
      levelModifier: this.levelModifier,
      mapId: this.mapId,
      autoWaveTimer: Number(this.autoWaveTimer.toFixed(2)),
      abilityCooldown: Number(this.abilityCooldown.toFixed(2)),
      coins: this.coins,
      hp: this.hp,
      maxHp: this.maxHp,
      waveIndex: this.waveIndex,
      waveNumber: Math.min(this.waveIndex + 1, this.waves.length),
      endless: this.endless,
      waveActive: this.phase === 'wave',
      waveTime: this.waveTime,
      queued: this.spawnQueue.length - this.spawnCursor,
      kills: this.stats.kills,
      leaked: this.stats.leaked,
      stats: { ...this.stats },
      enemies: this.enemies.filter((enemy) => enemy.alive).map((enemy) => ({
        type: enemy.typeId,
        hp: Math.round(enemy.hp),
        maxHp: enemy.maxHp,
        t: Number(enemy.t.toFixed(3)),
        slow: Number(enemy.slowFactor.toFixed(2)),
      })),
      towers: this.towers.map((tower) => ({
        type: tower.typeId,
        level: tower.level,
        pad: tower.pad.index,
      })),
    };
  }

  debugAdvance(seconds) {
    const step = 1 / 30;
    let remaining = seconds;
    this.debugFast = true;
    while (remaining > 0) {
      this.update(Math.min(step, remaining), true);
      remaining -= step;
    }
    this.debugFast = false;
    this.ui?.sync(true);
  }

  debugAddCoins(amount) {
    this.coins += amount;
    this.stats.coinsEarned += amount;
    this.ui?.sync(true);
  }
}
