import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getArenaById, getCharacterById } from '../../data/roster';
import {
  ActionInputState,
  ArenaId,
  CharacterId,
  CharacterProfile,
  FighterAnimState,
  GameSettings,
  JoystickVector,
  MatchHudState,
} from '../../types/game';
import { soundEngine } from '../audio/SoundEngine';
import { ArenaBuildResult, buildArenaEnvironment } from './arenaBuilder';
import { buildCartoonFighter, FighterRig } from './characterBuilder';
import { createContactShadowTexture } from './textures';

// Pre-allocated scratch vectors for zero GC inside the render loop
const _camDesired = new THREE.Vector3();
const _lookDesired = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _toOpponent = new THREE.Vector3();
const _hitCenter = new THREE.Vector3();

export interface NetworkFighterSnapshot { x: number; y: number; z: number; yaw: number; health: number; state: FighterAnimState; hitSeq: number; hitDamage: number; updatedAt: number; }

interface FighterEntity {
  profile: CharacterProfile;
  rig: FighterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  vy: number;
  yaw: number;
  health: number;
  maxHealth: number;
  state: FighterAnimState;
  stateTimer: number;
  stateDuration: number;
  comboStep: number;
  comboCount: number;
  comboResetTimer: number;
  hitRegistered: boolean;
  dodgeCooldown: number;
  invulnTimer: number;
  animTime: number;
}

interface ImpactParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: MatchHudState) => void;
  onContextLost?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class MastiFightEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private envTexture: THREE.Texture;
  private shadowTexture: THREE.CanvasTexture;

  private arenaBuild: ArenaBuildResult | null = null;
  private p1!: FighterEntity;
  private p2!: FighterEntity;
  private particles: ImpactParticle[] = [];

  // Input state (updated externally with zero React re-renders)
  private joystick: JoystickVector = { x: 0, y: 0, magnitude: 0 };
  private actionState: ActionInputState = { run: false, block: false };
  private settings: GameSettings;

  // Camera tracking state (zero shake!)
  private camYaw = 0;
  private camCurrentPos = new THREE.Vector3(0, 2.5, 7);
  private camCurrentLook = new THREE.Vector3(0, 1.4, 0);

  // Match & AI state
  private roundTimeLeft = 99;
  private winner: 'p1' | 'p2' | 'draw' | null = null;
  private paused = false;
  private calloutText: string | null = null;
  private calloutId = 0;
  private hudEmitAccum = 0;
  private aiDecisionTimer = 0;
  private aiIntent: 'approach' | 'strafe' | 'attack' | 'block' | 'retreat' = 'approach';
  private aiStrafeSign = 1;
  private multiplayerEnabled = false;
  private outgoingHitSeq = 0;
  private outgoingHitDamage = 0;
  private lastRemoteHitSeq = 0;

  constructor(
    container: HTMLElement,
    p1Id: CharacterId,
    p2Id: CharacterId,
    arenaId: ArenaId,
    settings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(width, height);
    this.applyQualitySettings();

    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.className = 'touch-none-surface';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    // Scene & Studio Environment
    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmremGenerator.dispose();

    // Camera: 52 deg FOV keeps characters BIG & crisp on mobile portrait & landscape!
    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 150);

    // 3-Point Warm/Cool Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#E0F2FE', '#9A6B4C', 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF6E5', 1.45);
    this.keyLight.position.set(8, 15, 10);
    this.keyLight.castShadow = !this.isSoftwareGl && settings.graphicsQuality !== 'low';
    this.keyLight.shadow.mapSize.width = settings.graphicsQuality === 'high' ? 1024 : 512;
    this.keyLight.shadow.mapSize.height = settings.graphicsQuality === 'high' ? 1024 : 512;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    const d = 14;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#BAE6FD', 0.65);
    this.rimLight.position.set(-10, 8, -10);
    this.scene.add(this.rimLight);

    this.shadowTexture = createContactShadowTexture();

    // Pre-allocate cartoon impact particles
    this.initParticlePool();

    // Load Arena & Fighters
    this.loadArena(arenaId);
    this.spawnFighters(p1Id, p2Id);

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.clock.start();
    this.tick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private initParticlePool(): void {
    const geo = new THREE.OctahedronGeometry(0.18, 0);
    const colors = ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
      });
    }
  }

  private spawnImpactBurst(origin: THREE.Vector3, heavy: boolean): void {
    const count = this.settings.graphicsQuality === 'low' ? 5 : heavy ? 12 : 8;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        p.life = heavy ? 0.48 : 0.34;
        p.maxLife = p.life;
        p.mesh.visible = true;
        p.mesh.position.copy(origin);
        const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
        const speed = (heavy ? 5.8 : 3.8) + Math.random() * 2.2;
        p.vel.set(
          Math.cos(angle) * speed,
          1.8 + Math.random() * 3.5,
          Math.sin(angle) * speed,
        );
        p.mesh.scale.setScalar(heavy ? 1.35 : 0.95);
        spawned++;
      }
    }
  }

  private loadArena(arenaId: ArenaId): void {
    if (this.arenaBuild) {
      this.scene.remove(this.arenaBuild.group);
      this.arenaBuild.dispose();
    }
    const arena = getArenaById(arenaId);
    this.scene.background = new THREE.Color(arena.skyColor);
    this.scene.fog = new THREE.FogExp2(arena.fogColor, arena.isIndoor ? 0.015 : 0.012);

    this.arenaBuild = buildArenaEnvironment(
      arenaId,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.scene.add(this.arenaBuild.group);
  }

  private spawnFighters(p1Id: CharacterId, p2Id: CharacterId): void {
    if (this.p1) this.scene.remove(this.p1.rig.root);
    if (this.p2) this.scene.remove(this.p2.rig.root);

    const p1Profile = getCharacterById(p1Id);
    const p2Profile = getCharacterById(p2Id);

    const p1Rig = buildCartoonFighter(p1Profile, this.shadowTexture);
    const p2Rig = buildCartoonFighter(p2Profile, this.shadowTexture);

    this.scene.add(p1Rig.root, p2Rig.root);

    // Start close together so characters appear BIG & ready for immediate action!
    this.p1 = {
      profile: p1Profile,
      rig: p1Rig,
      pos: new THREE.Vector3(0, 0, 2.2),
      vel: new THREE.Vector3(),
      vy: 0,
      yaw: Math.PI, // facing -Z toward P2
      health: 100,
      maxHealth: 100,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      comboStep: 0,
      comboCount: 0,
      comboResetTimer: 0,
      hitRegistered: false,
      dodgeCooldown: 0,
      invulnTimer: 0,
      animTime: 0,
    };

    this.p2 = {
      profile: p2Profile,
      rig: p2Rig,
      pos: new THREE.Vector3(0, 0, -2.2),
      vel: new THREE.Vector3(),
      vy: 0,
      yaw: 0, // facing +Z toward P1
      health: 100,
      maxHealth: 100,
      state: 'idle',
      stateTimer: 0,
      stateDuration: 0,
      comboStep: 0,
      comboCount: 0,
      comboResetTimer: 0,
      hitRegistered: false,
      dodgeCooldown: 0,
      invulnTimer: 0,
      animTime: 0,
    };

    this.p1.rig.root.position.copy(this.p1.pos);
    this.p1.rig.root.rotation.y = this.p1.yaw;
    this.p2.rig.root.position.copy(this.p2.pos);
    this.p2.rig.root.rotation.y = this.p2.yaw;

    this.camYaw = 0;
    this.camCurrentPos.set(1.2, 2.5, 6.8);
    this.camCurrentLook.set(0, 1.45, 0.2);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    this.roundTimeLeft = 99;
    this.winner = null;
    this.calloutText = null;
    this.emitHud();
  }

  public resetMatch(p1Id: CharacterId, p2Id: CharacterId, arenaId: ArenaId): void {
    this.loadArena(arenaId);
    this.spawnFighters(p1Id, p2Id);
  }

  public updateSettings(newSettings: GameSettings): void {
    this.settings = { ...newSettings };
    this.applyQualitySettings();
    soundEngine.setSfxMuted(newSettings.sfxMuted);
    soundEngine.setMusicMuted(newSettings.musicMuted);
  }

  private applyQualitySettings(): void {
    const q = this.settings.graphicsQuality;
    const maxPr = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxPr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.keyLight) {
      this.keyLight.castShadow = this.renderer.shadowMap.enabled;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Disable local AI and expose the local fighter state for peer synchronization. */
  public setMultiplayerEnabled(enabled: boolean): void {
    this.multiplayerEnabled = enabled;
    this.lastRemoteHitSeq = 0;
    this.outgoingHitSeq = 0;
    this.outgoingHitDamage = 0;
  }

  public getNetworkSnapshot(): NetworkFighterSnapshot {
    return { x: this.p1.pos.x, y: this.p1.pos.y, z: this.p1.pos.z, yaw: this.p1.yaw, health: this.p1.health, state: this.p1.state, hitSeq: this.outgoingHitSeq, hitDamage: this.outgoingHitDamage, updatedAt: Date.now() };
  }

  /** Apply the other phone's fighter state and one-time hit events to our local match. */
  public applyRemoteSnapshot(snapshot: NetworkFighterSnapshot): void {
    if (!this.multiplayerEnabled || !snapshot || !Number.isFinite(snapshot.x) || !Number.isFinite(snapshot.z)) return;
    this.p2.pos.set(snapshot.x, Math.max(0, snapshot.y || 0), snapshot.z);
    this.p2.yaw = Number.isFinite(snapshot.yaw) ? snapshot.yaw : this.p2.yaw;
    this.p2.health = THREE.MathUtils.clamp(snapshot.health, 0, this.p2.maxHealth);
    this.p2.state = snapshot.state || 'idle';
    this.p2.rig.root.position.copy(this.p2.pos);
    this.p2.rig.root.rotation.y = this.p2.yaw;
    this.animateRig(this.p2, 0.1);
    if (Number.isFinite(snapshot.hitSeq) && snapshot.hitSeq > this.lastRemoteHitSeq) {
      this.lastRemoteHitSeq = snapshot.hitSeq;
      const damage = THREE.MathUtils.clamp(Number(snapshot.hitDamage) || 0, 0, 30);
      if (damage > 0 && this.p1.state !== 'ko') {
        this.p1.health = Math.max(0, this.p1.health - damage);
        this.p1.state = this.p1.health <= 0 ? 'ko' : 'hit';
        this.p1.stateTimer = 0;
        this.p1.stateDuration = 0.28;
        this.p1.invulnTimer = 0.35;
        const dx = this.p1.pos.x - this.p2.pos.x; const dz = this.p1.pos.z - this.p2.pos.z;
        const len = Math.hypot(dx, dz) || 1;
        this.p1.vel.x = (dx / len) * 5.5; this.p1.vel.z = (dz / len) * 5.5;
        soundEngine.playComicHit(false);
        if (this.p1.health <= 0) { this.winner = 'p2'; this.p2.state = 'victory'; }
      }
    }
  }

  // --- INPUT METHODS (CALLED BY TOUCH JOYSTICK & ACTION BUTTONS) ---
  public setJoystick(vec: JoystickVector): void {
    this.joystick.x = vec.x;
    this.joystick.y = vec.y;
    this.joystick.magnitude = vec.magnitude;
  }

  public setActionState(partial: Partial<ActionInputState>): void {
    if (partial.run !== undefined) this.actionState.run = partial.run;
    if (partial.block !== undefined) this.actionState.block = partial.block;
  }

  public triggerAttack(): void {
    if (this.paused || this.winner) return;
    this.performAttack(this.p1, this.p2);
  }

  public triggerJump(): void {
    if (this.paused || this.winner) return;
    this.performJump(this.p1);
  }

  public triggerDodge(): void {
    if (this.paused || this.winner) return;
    this.performDodge(this.p1, this.joystick);
  }

  private performAttack(attacker: FighterEntity, defender: FighterEntity): void {
    if (
      attacker.state === 'hit' ||
      attacker.state === 'ko' ||
      attacker.state === 'dodge' ||
      attacker.state === 'attack1' ||
      attacker.state === 'attack2' ||
      attacker.state === 'attack3'
    ) {
      return;
    }

    // Face toward opponent cleanly when throwing a punch/kick
    _toOpponent.subVectors(defender.pos, attacker.pos);
    if (_toOpponent.lengthSq() > 0.01) {
      attacker.yaw = Math.atan2(_toOpponent.x, _toOpponent.z);
    }

    attacker.comboStep = (attacker.comboStep % 3) + 1;
    const attackState: FighterAnimState =
      attacker.comboStep === 1 ? 'attack1' : attacker.comboStep === 2 ? 'attack2' : 'attack3';

    attacker.state = attackState;
    attacker.stateTimer = 0;
    attacker.stateDuration = attackState === 'attack3' ? 0.44 : 0.32;
    attacker.hitRegistered = false;

    // Small forward lunge impulse
    const lungeSpeed = attackState === 'attack3' ? 4.8 : 3.2;
    attacker.vel.x += Math.sin(attacker.yaw) * lungeSpeed;
    attacker.vel.z += Math.cos(attacker.yaw) * lungeSpeed;

    soundEngine.playWhoosh();
  }

  private performJump(fighter: FighterEntity): void {
    if (
      fighter.pos.y > 0.05 ||
      fighter.state === 'hit' ||
      fighter.state === 'ko' ||
      fighter.state === 'dodge'
    ) {
      return;
    }
    fighter.vy = 9.4;
    fighter.state = 'jump';
    fighter.stateTimer = 0;
    fighter.stateDuration = 0.7;
    if (fighter === this.p1) {
      soundEngine.playJumpBoing();
    }
  }

  private performDodge(fighter: FighterEntity, stick: JoystickVector): void {
    if (
      fighter.dodgeCooldown > 0 ||
      fighter.state === 'hit' ||
      fighter.state === 'ko' ||
      fighter.state === 'dodge'
    ) {
      return;
    }
    fighter.state = 'dodge';
    fighter.stateTimer = 0;
    fighter.stateDuration = 0.28;
    fighter.dodgeCooldown = 1.1;
    fighter.invulnTimer = 0.32;

    // Dash in joystick direction or sideways
    if (stick.magnitude > 0.15) {
      _camForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      _camRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      _moveDir
        .set(0, 0, 0)
        .addScaledVector(_camRight, stick.x)
        .addScaledVector(_camForward, -stick.y)
        .normalize();
      fighter.vel.x = _moveDir.x * 13.5;
      fighter.vel.z = _moveDir.z * 13.5;
      fighter.yaw = Math.atan2(_moveDir.x, _moveDir.z);
    } else {
      const sideAngle = fighter.yaw + Math.PI / 2;
      fighter.vel.x = Math.sin(sideAngle) * 12.0;
      fighter.vel.z = Math.cos(sideAngle) * 12.0;
    }

    if (fighter === this.p1) {
      soundEngine.playDodgeZip();
    }
  }

  private updateFighter(
    f: FighterEntity,
    opponent: FighterEntity,
    dt: number,
    isPlayer: boolean,
  ): void {
    f.animTime += dt;
    if (f.dodgeCooldown > 0) f.dodgeCooldown = Math.max(0, f.dodgeCooldown - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) f.comboCount = 0;
    }

    if (f.state === 'ko' || f.state === 'victory') {
      f.vel.multiplyScalar(Math.exp(-8 * dt));
      this.integratePhysics(f, dt);
      this.animateRig(f, dt);
      return;
    }

    // Handle active timed states (attack, hit, dodge)
    if (
      f.state === 'attack1' ||
      f.state === 'attack2' ||
      f.state === 'attack3' ||
      f.state === 'hit' ||
      f.state === 'dodge'
    ) {
      f.stateTimer += dt;

      // Hit registration window during mid-swing
      if (
        (f.state === 'attack1' || f.state === 'attack2' || f.state === 'attack3') &&
        !f.hitRegistered &&
        f.stateTimer >= f.stateDuration * 0.34
      ) {
        this.checkMeleeHit(f, opponent);
        f.hitRegistered = true;
      }

      if (f.stateTimer >= f.stateDuration) {
        f.state = f.pos.y > 0.08 ? 'jump' : 'idle';
        f.stateTimer = 0;
      }
    } else if (isPlayer) {
      // Player joystick movement relative to camera view
      const blocking = this.actionState.block && f.pos.y <= 0.05;
      if (blocking) {
        f.state = 'block';
        // Face opponent while guarding
        _toOpponent.subVectors(opponent.pos, f.pos);
        if (_toOpponent.lengthSq() > 0.01) {
          const targetYaw = Math.atan2(_toOpponent.x, _toOpponent.z);
          f.yaw += shortestAngleDelta(f.yaw, targetYaw) * Math.min(1, 12 * dt);
        }
        f.vel.x = THREE.MathUtils.damp(f.vel.x, 0, 14, dt);
        f.vel.z = THREE.MathUtils.damp(f.vel.z, 0, 14, dt);
      } else if (this.joystick.magnitude > 0.01) {
        _camForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
        _camRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_camRight, this.joystick.x)
          .addScaledVector(_camForward, -this.joystick.y);

        const len = _moveDir.length();
        if (len > 0.001) {
          _moveDir.divideScalar(len);
        }

        const speedFactor = f.profile.speed / 80;
        const maxSpeed = (this.actionState.run ? 7.8 : 4.9) * speedFactor * this.joystick.magnitude;
        f.vel.x = THREE.MathUtils.damp(f.vel.x, _moveDir.x * maxSpeed, 14, dt);
        f.vel.z = THREE.MathUtils.damp(f.vel.z, _moveDir.z * maxSpeed, 14, dt);

        // Character turns smoothly toward joystick movement direction
        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        f.yaw += shortestAngleDelta(f.yaw, targetYaw) * Math.min(1, 14 * dt);

        if (f.pos.y <= 0.05) {
          f.state = this.actionState.run && this.joystick.magnitude > 0.5 ? 'run' : 'walk';
        }
      } else {
        // Releasing joystick smoothly stops character
        f.vel.x = THREE.MathUtils.damp(f.vel.x, 0, 14, dt);
        f.vel.z = THREE.MathUtils.damp(f.vel.z, 0, 14, dt);
        if (f.pos.y <= 0.05) {
          f.state = 'idle';
        }
      }
    } else {
      // Offline AI Opponent logic
      this.updateAIFighter(f, opponent, dt);
    }

    // Damping during non-movement states
    if (f.state === 'hit' || f.state === 'attack1' || f.state === 'attack2' || f.state === 'attack3') {
      f.vel.x = THREE.MathUtils.damp(f.vel.x, 0, 9, dt);
      f.vel.z = THREE.MathUtils.damp(f.vel.z, 0, 9, dt);
    }

    this.integratePhysics(f, dt);
    this.animateRig(f, dt);
  }

  private updateAIFighter(ai: FighterEntity, player: FighterEntity, dt: number): void {
    _toOpponent.subVectors(player.pos, ai.pos);
    const dist = _toOpponent.length();
    const targetYaw = Math.atan2(_toOpponent.x, _toOpponent.z);
    ai.yaw += shortestAngleDelta(ai.yaw, targetYaw) * Math.min(1, 10 * dt);

    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      this.aiDecisionTimer = 0.25 + Math.random() * 0.35;
      const roll = Math.random();
      if (dist > 2.6) {
        this.aiIntent = 'approach';
      } else if (
        (player.state === 'attack1' || player.state === 'attack2' || player.state === 'attack3') &&
        roll < 0.38
      ) {
        this.aiIntent = roll < 0.18 ? 'block' : 'retreat';
      } else if (dist <= 2.35 && roll < 0.68) {
        this.aiIntent = 'attack';
      } else {
        this.aiIntent = 'strafe';
        this.aiStrafeSign = Math.random() < 0.5 ? 1 : -1;
      }
    }

    if (this.aiIntent === 'approach' && dist > 1.85) {
      _toOpponent.normalize();
      const spd = 4.4 * (ai.profile.speed / 80);
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, _toOpponent.x * spd, 10, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, _toOpponent.z * spd, 10, dt);
      if (ai.pos.y <= 0.05) ai.state = dist > 5 ? 'run' : 'walk';
    } else if (this.aiIntent === 'strafe') {
      const strafeYaw = targetYaw + this.aiStrafeSign * (Math.PI / 2);
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, Math.sin(strafeYaw) * 3.2, 10, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, Math.cos(strafeYaw) * 3.2, 10, dt);
      if (ai.pos.y <= 0.05) ai.state = 'walk';
    } else if (this.aiIntent === 'block') {
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, 0, 12, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, 0, 12, dt);
      if (ai.pos.y <= 0.05) ai.state = 'block';
    } else if (this.aiIntent === 'retreat') {
      _toOpponent.normalize();
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, -_toOpponent.x * 4.0, 10, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, -_toOpponent.z * 4.0, 10, dt);
      if (ai.pos.y <= 0.05) ai.state = 'walk';
    } else if (this.aiIntent === 'attack') {
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, 0, 12, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, 0, 12, dt);
      this.performAttack(ai, player);
      this.aiIntent = 'strafe';
    } else {
      ai.vel.x = THREE.MathUtils.damp(ai.vel.x, 0, 12, dt);
      ai.vel.z = THREE.MathUtils.damp(ai.vel.z, 0, 12, dt);
      if (ai.pos.y <= 0.05) ai.state = 'idle';
    }
  }

  private checkMeleeHit(attacker: FighterEntity, defender: FighterEntity): void {
    if (defender.invulnTimer > 0 || defender.state === 'ko') return;

    _toOpponent.subVectors(defender.pos, attacker.pos);
    const flatDist = Math.hypot(_toOpponent.x, _toOpponent.z);
    const heightDiff = Math.abs(defender.pos.y - attacker.pos.y);

    const reach = attacker.state === 'attack3' ? 2.55 : 2.25;
    if (flatDist > reach || heightDiff > 1.7) return;

    // Check facing cone
    const angleToDef = Math.atan2(_toOpponent.x, _toOpponent.z);
    if (Math.abs(shortestAngleDelta(attacker.yaw, angleToDef)) > Math.PI * 0.58) return;

    const isHeavy = attacker.state === 'attack3';
    const baseDmg = (isHeavy ? 15 : 9) * (attacker.profile.power / 82);
    const blocked = defender.state === 'block';
    const finalDmg = blocked ? Math.max(2, Math.round(baseDmg * 0.22)) : Math.round(baseDmg);

    defender.health = Math.max(0, defender.health - finalDmg);
    if (this.multiplayerEnabled && attacker === this.p1 && !blocked) {
      this.outgoingHitSeq += 1;
      this.outgoingHitDamage = finalDmg;
    }
    attacker.comboCount++;
    attacker.comboResetTimer = 2.0;

    // Knockback
    _toOpponent.y = 0;
    if (_toOpponent.lengthSq() > 0.001) _toOpponent.normalize();
    const kb = blocked ? 3.4 : isHeavy ? 9.5 : 5.8;
    defender.vel.x = _toOpponent.x * kb;
    defender.vel.z = _toOpponent.z * kb;

    // Impact particles midpoint
    _hitCenter.copy(attacker.pos).lerp(defender.pos, 0.55);
    _hitCenter.y += 1.45;
    this.spawnImpactBurst(_hitCenter, isHeavy && !blocked);

    if (blocked) {
      soundEngine.playBlockClang();
      this.triggerCallout('BLOCKED!');
    } else {
      soundEngine.playComicHit(isHeavy);
      defender.state = 'hit';
      defender.stateTimer = 0;
      defender.stateDuration = isHeavy ? 0.36 : 0.24;

      if (isHeavy || attacker.comboCount >= 3) {
        const phrases = attacker.profile.comedyPhrases;
        this.triggerCallout(phrases[Math.floor(Math.random() * phrases.length)]);
      } else {
        this.triggerCallout(isHeavy ? 'DHAMAKA!' : 'DHISHUM!');
      }
    }

    if (defender.health <= 0) {
      defender.state = 'ko';
      defender.stateTimer = 0;
      attacker.state = 'victory';
      attacker.stateTimer = 0;
      this.winner = attacker === this.p1 ? 'p1' : 'p2';
      soundEngine.playKOWhistle();
      if (this.winner === 'p1') {
        window.setTimeout(() => soundEngine.playVictoryFanfare(), 280);
      }
      this.triggerCallout(this.winner === 'p1' ? 'K.O. VICTORY!' : 'K.O. DEFEAT!');
      this.emitHud();
    }
  }

  private triggerCallout(text: string): void {
    this.calloutText = text;
    this.calloutId++;
  }

  private integratePhysics(f: FighterEntity, dt: number): void {
    f.pos.x += f.vel.x * dt;
    f.pos.z += f.vel.z * dt;

    // Gravity & jumping
    if (f.pos.y > 0 || f.vy !== 0) {
      f.vy -= 25 * dt;
      f.pos.y += f.vy * dt;
      if (f.pos.y <= 0) {
        f.pos.y = 0;
        f.vy = 0;
        if (f.state === 'jump') {
          f.state = 'idle';
        }
      }
    }

    // Keep inside playable arena ring (radius = 10.0m)
    const r = Math.hypot(f.pos.x, f.pos.z);
    if (r > 9.9) {
      const scale = 9.9 / r;
      f.pos.x *= scale;
      f.pos.z *= scale;
    }

    // Soft fighter-to-fighter body separation so they don't overlap inside each other
    const other = f === this.p1 ? this.p2 : this.p1;
    const dx = f.pos.x - other.pos.x;
    const dz = f.pos.z - other.pos.z;
    const dist = Math.hypot(dx, dz);
    const minSep = 1.05;
    if (dist < minSep && dist > 0.001 && Math.abs(f.pos.y - other.pos.y) < 1.3) {
      const push = (minSep - dist) * 0.5;
      f.pos.x += (dx / dist) * push;
      f.pos.z += (dz / dist) * push;
    }

    f.rig.root.position.set(f.pos.x, 0, f.pos.z);
    f.rig.bodyPivot.position.y = f.pos.y;
    f.rig.root.rotation.y = f.yaw;

    // Contact shadow stays on floor & scales softly when jumping
    const shadowScale = Math.max(0.45, 1 - f.pos.y * 0.18);
    f.rig.contactShadow.scale.setScalar(shadowScale);
  }

  private animateRig(f: FighterEntity, dt: number): void {
    const { rig, state, animTime, stateTimer, stateDuration } = f;

    if (rig.propeller) {
      rig.propeller.rotation.y += dt * 14;
    }

    rig.shieldMesh.visible = state === 'block';
    if (state === 'block') {
      rig.shieldMesh.scale.setScalar(1 + Math.sin(animTime * 12) * 0.05);
    }

    // Smoothly return pose transforms toward baseline before applying state animation
    const blend = Math.min(1, 16 * dt);
    const lerpRot = (obj: THREE.Object3D, x: number, y: number, z: number) => {
      obj.rotation.x += (x - obj.rotation.x) * blend;
      obj.rotation.y += (y - obj.rotation.y) * blend;
      obj.rotation.z += (z - obj.rotation.z) * blend;
    };

    if (state === 'idle') {
      const bob = Math.sin(animTime * 4.5);
      rig.torso.position.y = 0.95 + bob * 0.035;
      lerpRot(rig.torso, 0.08, 0, 0);
      lerpRot(rig.headGroup, -0.05, Math.sin(animTime * 2) * 0.06, 0);
      lerpRot(rig.leftArmPivot, -0.85 + bob * 0.06, 0.25, -0.25);
      lerpRot(rig.rightArmPivot, -0.95 - bob * 0.06, -0.25, 0.25);
      lerpRot(rig.leftLegPivot, -0.1, 0, -0.08);
      lerpRot(rig.rightLegPivot, 0.1, 0, 0.08);
    } else if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 14 : 9;
      const amp = state === 'run' ? 0.88 : 0.55;
      const swing = Math.sin(animTime * freq);
      rig.torso.position.y = 0.95 + Math.abs(swing) * 0.08;
      lerpRot(rig.torso, state === 'run' ? 0.28 : 0.12, swing * 0.12, 0);
      lerpRot(rig.headGroup, state === 'run' ? -0.18 : -0.05, 0, 0);
      lerpRot(rig.leftArmPivot, swing * amp - 0.35, 0, -0.18);
      lerpRot(rig.rightArmPivot, -swing * amp - 0.35, 0, 0.18);
      lerpRot(rig.leftLegPivot, -swing * amp, 0, 0);
      lerpRot(rig.rightLegPivot, swing * amp, 0, 0);
    } else if (state === 'jump') {
      lerpRot(rig.torso, 0.15, 0, 0);
      lerpRot(rig.leftArmPivot, -2.2, 0, -0.4);
      lerpRot(rig.rightArmPivot, -2.2, 0, 0.4);
      lerpRot(rig.leftLegPivot, -0.75, 0, 0);
      lerpRot(rig.rightLegPivot, 0.35, 0, 0);
    } else if (state === 'attack1') {
      // Snappy Right Jab
      const p = Math.sin((stateTimer / stateDuration) * Math.PI);
      lerpRot(rig.torso, 0.15, -0.55 * p, 0);
      lerpRot(rig.rightArmPivot, -1.65 * p - 0.3, 0, 0.15);
      lerpRot(rig.leftArmPivot, -0.9, 0.3, -0.2);
      lerpRot(rig.leftLegPivot, -0.25 * p, 0, 0);
      lerpRot(rig.rightLegPivot, 0.3 * p, 0, 0);
    } else if (state === 'attack2') {
      // Big Cartoon Left Hook / Cross
      const p = Math.sin((stateTimer / stateDuration) * Math.PI);
      lerpRot(rig.torso, 0.2, 0.7 * p, 0);
      lerpRot(rig.leftArmPivot, -1.75 * p - 0.3, -0.4 * p, -0.2);
      lerpRot(rig.rightArmPivot, -0.95, -0.25, 0.25);
      lerpRot(rig.leftLegPivot, 0.3 * p, 0, 0);
      lerpRot(rig.rightLegPivot, -0.25 * p, 0, 0);
    } else if (state === 'attack3') {
      // Comical High Spin Kick!
      const p = Math.sin((stateTimer / stateDuration) * Math.PI);
      lerpRot(rig.torso, -0.32 * p, stateTimer * 12, 0);
      lerpRot(rig.rightLegPivot, -1.55 * p, 0, 0.3 * p);
      lerpRot(rig.leftLegPivot, 0.2 * p, 0, 0);
      lerpRot(rig.leftArmPivot, -0.8, 0, -0.85 * p);
      lerpRot(rig.rightArmPivot, -0.8, 0, 0.85 * p);
    } else if (state === 'block') {
      lerpRot(rig.torso, 0.18, 0, 0);
      lerpRot(rig.headGroup, 0.12, 0, 0);
      lerpRot(rig.leftArmPivot, -1.45, -0.7, 0.25);
      lerpRot(rig.rightArmPivot, -1.45, 0.7, -0.25);
      lerpRot(rig.leftLegPivot, -0.25, 0, -0.12);
      lerpRot(rig.rightLegPivot, 0.25, 0, 0.12);
    } else if (state === 'dodge') {
      lerpRot(rig.torso, 0.45, 0, 0.25);
      lerpRot(rig.leftArmPivot, 0.4, 0, -0.4);
      lerpRot(rig.rightArmPivot, 0.4, 0, 0.4);
    } else if (state === 'hit') {
      const p = Math.sin((stateTimer / stateDuration) * Math.PI);
      lerpRot(rig.torso, -0.45 * p, 0, 0.18 * p);
      lerpRot(rig.headGroup, -0.55 * p, 0, 0);
      lerpRot(rig.leftArmPivot, -0.6, 0, -0.95 * p);
      lerpRot(rig.rightArmPivot, -0.6, 0, 0.95 * p);
    } else if (state === 'ko') {
      rig.bodyPivot.rotation.x += (-Math.PI / 2 - rig.bodyPivot.rotation.x) * Math.min(1, 7 * dt);
      rig.bodyPivot.position.y = 0.4;
      lerpRot(rig.headGroup, 0, Math.sin(animTime * 10) * 0.25, 0);
      lerpRot(rig.leftArmPivot, -0.4, 0, -0.9);
      lerpRot(rig.rightArmPivot, -0.4, 0, 0.9);
    } else if (state === 'victory') {
      rig.bodyPivot.rotation.x += (0 - rig.bodyPivot.rotation.x) * Math.min(1, 10 * dt);
      const dance = Math.abs(Math.sin(animTime * 6.5));
      rig.bodyPivot.position.y = dance * 0.48;
      lerpRot(rig.torso, 0, Math.sin(animTime * 4) * 0.3, 0);
      lerpRot(rig.leftArmPivot, -2.5 + dance * 0.35, 0, -0.35);
      lerpRot(rig.rightArmPivot, -2.5 + dance * 0.35, 0, 0.35);
      lerpRot(rig.leftLegPivot, -0.25 * dance, 0, 0);
      lerpRot(rig.rightLegPivot, -0.25 * dance, 0, 0);
    }

    if (state !== 'ko') {
      rig.bodyPivot.rotation.x += (0 - rig.bodyPivot.rotation.x) * Math.min(1, 10 * dt);
    }
  }

  private updateCamera(dt: number): void {
    // Close third-person camera: smooth follow + smooth rotation behind P1 toward P2, ZERO shake!
    _toOpponent.subVectors(this.p2.pos, this.p1.pos);
    if (_toOpponent.lengthSq() > 0.25) {
      const targetCamYaw = Math.atan2(-_toOpponent.x, -_toOpponent.z);
      this.camYaw += shortestAngleDelta(this.camYaw, targetCamYaw) * Math.min(1, 3.2 * dt);
    }

    const isClose = this.settings.cameraCloseness === 'close';
    const distBehind = isClose ? 4.4 : 5.7;
    const height = isClose ? 2.35 : 2.85;
    const shoulderOffset = 0.75;

    // Position camera close behind & slightly off-shoulder of P1
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);

    _camDesired.set(
      this.p1.pos.x + sinY * distBehind + cosY * shoulderOffset,
      this.p1.pos.y + height,
      this.p1.pos.z + cosY * distBehind - sinY * shoulderOffset,
    );

    // Focus 70% on P1 chest/face and 30% toward P2 so P1 is BIG and both stay clearly in view
    _lookDesired.set(
      THREE.MathUtils.lerp(this.p1.pos.x, this.p2.pos.x, 0.32),
      THREE.MathUtils.lerp(this.p1.pos.y, this.p2.pos.y, 0.32) + 1.45,
      THREE.MathUtils.lerp(this.p1.pos.z, this.p2.pos.z, 0.32),
    );

    const posLambda = 7.5;
    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _camDesired.x, posLambda, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _camDesired.y, posLambda, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _camDesired.z, posLambda, dt);

    const lookLambda = 9.0;
    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _lookDesired.x, lookLambda, dt);
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _lookDesired.y, lookLambda, dt);
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _lookDesired.z, lookLambda, dt);

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y -= 11 * dt;
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 9;
        const ratio = Math.max(0, p.life / p.maxLife);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
        p.mesh.scale.setScalar(ratio * 1.2);
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      p1Health: this.p1.health,
      p2Health: this.p2.health,
      p1MaxHealth: this.p1.maxHealth,
      p2MaxHealth: this.p2.maxHealth,
      p1Combo: this.p1.comboCount,
      p2Combo: this.p2.comboCount,
      p1State: this.p1.state,
      p2State: this.p2.state,
      dodgeCooldownRatio: this.p1.dodgeCooldown / 1.1,
      roundTimeLeft: Math.ceil(this.roundTimeLeft),
      winner: this.winner,
      calloutText: this.calloutText,
      calloutId: this.calloutId,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDelta = this.clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);

    if (!this.paused) {
      if (!this.winner && this.roundTimeLeft > 0) {
        this.roundTimeLeft = Math.max(0, this.roundTimeLeft - dt);
        if (this.roundTimeLeft === 0) {
          if (this.p1.health > this.p2.health) {
            this.winner = 'p1';
            this.p1.state = 'victory';
            this.p2.state = 'ko';
            soundEngine.playVictoryFanfare();
          } else if (this.p2.health > this.p1.health) {
            this.winner = 'p2';
            this.p2.state = 'victory';
            this.p1.state = 'ko';
            soundEngine.playKOWhistle();
          } else {
            this.winner = 'draw';
          }
          this.triggerCallout('TIME UP!');
        }
      }

      this.updateFighter(this.p1, this.p2, dt, true);
      if (!this.multiplayerEnabled) this.updateFighter(this.p2, this.p1, dt, false);
      this.updateCamera(dt);
      this.updateParticles(dt);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQualitySettings();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    if (this.arenaBuild) {
      this.arenaBuild.dispose();
    }
    this.envTexture.dispose();
    this.shadowTexture.dispose();
    this.particles.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else if (m.material) {
          m.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
