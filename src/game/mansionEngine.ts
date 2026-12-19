import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHARACTERS, CHARACTER_BY_ID } from '../../shared/characters';
import {
  COUNCIL_SEATS,
  DOOR_SPECS,
  INTERACTABLES,
  ROOM_BY_ID,
  getRoomAt,
  resolveCircleAABBCollision,
} from '../../shared/mansionLayout';
import type {
  AnimationState,
  DoorState,
  Faction,
  GamePhase,
  PublicPlayerState,
  RoomId,
} from '../../shared/types';
import { AudioEngine } from './audioEngine';
import {
  type CharacterRig,
  animateCharacterRig,
  buildCharacterRig,
  setRigIntelHighlight,
} from './characterBuilder';
import { buildLuxuryMansion } from './mansionBuilder';
import { createProceduralTextures } from './textures';

export type EngineCameraMode = 'title' | 'cinematic' | 'gameplay' | 'meeting' | 'elimination';

export interface NearbyPrompt {
  kind: 'interactable' | 'door' | 'player';
  id: string;
  label: string;
  hint: string;
}

export interface EngineCallbacks {
  onMoveEmit: (x: number, y: number, z: number, yaw: number, anim: AnimationState) => void;
  onNearbyChange: (prompt: NearbyPrompt | null) => void;
  onRoomChange: (roomId: RoomId) => void;
  onPlayerPose?: (x: number, z: number, yaw: number) => void;
  onCinematicScene: (sceneIndex: number, caption: string) => void;
  onCinematicDone: () => void;
}

interface ActorState {
  id: string;
  characterId: string;
  name: string;
  rig: CharacterRig;
  currentX: number;
  currentY: number;
  currentZ: number;
  currentYaw: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  anim: AnimationState;
  seedOffset: number;
}

export const CINEMATIC_SCENES: Array<{ duration: number; from: [number, number, number]; to: [number, number, number]; lookAt: [number, number, number]; title: string; subtitle: string }> = [
  { duration: 3.6, from: [24, 34, 42], to: [8, 30, 36], lookAt: [0, 0, -2], title: 'BLACKWOOD', subtitle: 'A luxury estate of secrets and silent alliances.' },
  { duration: 3.8, from: [-10, 18, 32], to: [0, 16, 26], lookAt: [0, 0.5, 10], title: 'GRAND ENTRANCE', subtitle: 'Warm marble welcomes ten invited guests.' },
  { duration: 3.8, from: [-18, 22, 18], to: [-16, 18, -6], lookAt: [-16, 0.5, -2], title: 'WEST WING', subtitle: 'Lounge, Library, Study and concealed passages.' },
  { duration: 3.8, from: [18, 22, 18], to: [16, 18, -6], lookAt: [16, 0.5, -4], title: 'EAST WING', subtitle: 'Dining Hall, Kitchen and glowing Laboratory.' },
  { duration: 3.8, from: [8, 20, -4], to: [-6, 19, -5], lookAt: [0, 0.8, -16], title: 'THE BALLROOM', subtitle: 'Ten seats. Three conflicting interests.' },
  { duration: 3.6, from: [0, 28, 32], to: [0, 22, 24], lookAt: [0, 0.8, 12], title: 'MAFIA NIGHTS', subtitle: 'Explore every corridor. Trust nobody.' },
];

export class MansionEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ReturnType<typeof createProceduralTextures>;
  private mansion: ReturnType<typeof buildLuxuryMansion>;
  private audio: AudioEngine;
  private callbacks: EngineCallbacks;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastEmitTime = 0;

  // Player & Actor tracking
  private selfId: string | null = null;
  private actors = new Map<string, ActorState>();
  private showcaseGroup = new THREE.Group();
  private showcaseRigs: CharacterRig[] = [];
  private localX = 0;
  private localY = 0;
  private localZ = 14.0;
  private localYaw = Math.PI;
  private velX = 0;
  private velZ = 0;
  private localAnim: AnimationState = 'idle';
  private closedDoorIds = new Set<string>();
  private missionInteractableIds = new Set<string>();
  private knownFactions = new Map<string, Faction>();
  private currentRoom: RoomId = 'entrance';
  private lastNearbyId: string | null = null;
  private lastPoseEmitTime = 0;

  // Elevated top-down / isometric camera state (north-up for intuitive navigation)
  private cameraMode: EngineCameraMode = 'title';
  private camYaw = Math.PI;
  private camPitch = 0.92;
  private camDist = 23.5;
  private camPosCurrent = new THREE.Vector3(0, 34, 38);
  private camLookCurrent = new THREE.Vector3(0, 0, -2);
  private lookSensitivity = 1.0;

  // Cinematic sequence state
  private cinematicIdx = 0;
  private cinematicTimer = 0;
  private lastReportedScene = -1;

  // Input state (multi-touch pointer tracking for simultaneous joystick + camera drag)
  private heldKeys = new Set<string>();
  private mobileMove = { x: 0, y: 0, sprint: false };
  private cameraPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private soloMode = false;

  // Reusable math scratch (Zero GC in loop)
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();

  constructor(container: HTMLElement, audio: AudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;

    // Detect software WebGL by renderer string only (never UA)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    this.renderer.domElement.style.setProperty('-webkit-user-select', 'none');

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0d12);
    this.scene.fog = new THREE.FogExp2(0x0b0d12, 0.0032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      1.0,
      160
    );

    this.textures = createProceduralTextures(this.renderer);
    this.mansion = buildLuxuryMansion(this.textures, this.isSoftwareGl);
    this.scene.add(this.mansion.group);

    // Populate tasteful Council Room preview characters visible ONLY on title/cinematic preview
    this.scene.add(this.showcaseGroup);
    this.buildTitleShowcaseCharacters();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private buildTitleShowcaseCharacters(): void {
    CHARACTERS.forEach((char, idx) => {
      const seat = COUNCIL_SEATS[idx];
      if (!seat) return;
      const rig = buildCharacterRig(char, char.name, this.textures.contactShadow, false);
      rig.nameSprite.visible = false;
      rig.root.position.set(seat.x, 0, seat.z);
      rig.root.rotation.y = seat.yaw;
      animateCharacterRig(rig, 'sitting', 0, idx * 0.7);
      this.showcaseGroup.add(rig.root);
      this.showcaseRigs.push(rig);
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.heldKeys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private stopMovement(): void {
    this.velX = 0;
    this.velZ = 0;
    this.localAnim = 'idle';
    const selfActor = this.selfId ? this.actors.get(this.selfId) : undefined;
    if (selfActor && selfActor.anim !== 'eliminated' && selfActor.anim !== 'sitting') {
      selfActor.anim = 'idle';
    }
  }

  private snapCameraToPlayer(): void {
    const room = getRoomAt(this.localX, this.localZ);
    this.currentRoom = room;
    const desiredCamX = this.localX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const desiredCamY = this.localY + 1.2 + Math.sin(this.camPitch) * this.camDist;
    const desiredCamZ = this.localZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    this.camPosCurrent.set(desiredCamX, desiredCamY, desiredCamZ);
    this.camLookCurrent.set(this.localX, this.localY + 0.8, this.localZ);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.cameraPointerId = null;
    this.mobileMove = { x: 0, y: 0, sprint: false };
    this.stopMovement();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.cameraMode !== 'gameplay' || this.cameraPointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.cameraPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    try {
      this.renderer.domElement.setPointerCapture?.(e.pointerId);
    } catch {
      // Safe fallback when pointer capture isn't supported
    }
    this.audio.ensureStarted();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.cameraPointerId !== e.pointerId || this.cameraMode !== 'gameplay') return;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Keep crisp north-up top-down orientation; gentle tilt adjustment only
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0022 * this.lookSensitivity, 0.72, 1.18);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.cameraPointerId === e.pointerId) {
      this.cameraPointerId = null;
      try {
        if (this.renderer.domElement.hasPointerCapture?.(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if already released
      }
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.cameraMode !== 'gameplay') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.015, 14.5, 36.0);
  };

  setLookSensitivity(value: number): void {
    this.lookSensitivity = Math.max(0.4, Math.min(2.2, value));
  }

  setMobileInput(x: number, y: number, sprint: boolean): void {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeY = Number.isFinite(y) ? y : 0;
    const len = Math.hypot(safeX, safeY);
    if (len > 1) {
      this.mobileMove = { x: safeX / len, y: safeY / len, sprint: Boolean(sprint) };
    } else {
      this.mobileMove = { x: safeX, y: safeY, sprint: Boolean(sprint) };
    }
  }

  setCameraMode(mode: EngineCameraMode): void {
    const prevMode = this.cameraMode;
    this.cameraMode = mode;
    this.showcaseGroup.visible = mode === 'title' || mode === 'cinematic';
    if (mode !== 'gameplay') {
      this.cameraPointerId = null;
      this.mobileMove = { x: 0, y: 0, sprint: false };
      this.stopMovement();
    } else if (prevMode !== 'gameplay' && this.selfId && this.actors.has(this.selfId)) {
      this.snapCameraToPlayer();
    }
    if (mode === 'cinematic') {
      this.cinematicIdx = 0;
      this.cinematicTimer = 0;
      this.lastReportedScene = -1;
    }
  }

  /** Enter solo architectural walkthrough (zero fake AI players!) */
  enterSoloWalkthrough(characterId: string, playerName: string): void {
    this.soloMode = true;
    this.selfId = 'solo_local';
    this.closedDoorIds.clear();
    this.heldKeys.clear();
    this.mobileMove = { x: 0, y: 0, sprint: false };
    this.cameraPointerId = null;
    this.showcaseGroup.visible = false;
    this.clearActors();

    const char = CHARACTER_BY_ID[characterId] ?? CHARACTERS[0];
    const rig = buildCharacterRig(char, playerName || char.name, this.textures.contactShadow, true);
    this.localX = 0;
    this.localY = 0;
    this.localZ = 14.0;
    this.velX = 0;
    this.velZ = 0;
    this.localAnim = 'idle';
    this.localYaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.92;
    this.camDist = 23.5;
    rig.root.position.set(this.localX, 0, this.localZ);
    rig.root.rotation.y = this.localYaw;
    this.scene.add(rig.root);

    this.actors.set(this.selfId, {
      id: this.selfId,
      characterId: char.id,
      name: playerName || char.name,
      rig,
      currentX: this.localX,
      currentY: 0,
      currentZ: this.localZ,
      currentYaw: this.localYaw,
      targetX: this.localX,
      targetY: 0,
      targetZ: this.localZ,
      targetYaw: this.localYaw,
      anim: 'idle',
      seedOffset: 0,
    });
    this.snapCameraToPlayer();
    this.setCameraMode('gameplay');
  }

  exitSoloWalkthrough(): void {
    this.soloMode = false;
    this.selfId = null;
    this.heldKeys.clear();
    this.mobileMove = { x: 0, y: 0, sprint: false };
    this.cameraPointerId = null;
    this.stopMovement();
    this.clearActors();
    this.showcaseGroup.visible = true;
    this.setCameraMode('title');
  }

  private clearActors(): void {
    for (const a of this.actors.values()) {
      this.scene.remove(a.rig.root);
      a.rig.dispose();
    }
    this.actors.clear();
  }

  syncRoomState(
    selfId: string,
    players: PublicPlayerState[],
    doors: DoorState[],
    phase: GamePhase,
    knownPlayers: Array<{ playerId: string; faction: Faction }>,
    missionInteractableIds: string[]
  ): void {
    this.soloMode = false;
    this.selfId = selfId;
    this.missionInteractableIds = new Set(missionInteractableIds);
    this.knownFactions = new Map(knownPlayers.map((k) => [k.playerId, k.faction]));

    // Update doors & closed-door collision set
    this.mansion.updateDoors(doors);
    this.closedDoorIds = new Set(doors.filter((d) => !d.isOpen || d.locked).map((d) => d.id));

    // Sync camera mode to game phase
    if (phase === 'cinematic_intro') {
      if (this.cameraMode !== 'cinematic') this.setCameraMode('cinematic');
    } else if (phase === 'meeting' || phase === 'capture_event') {
      this.setCameraMode('meeting');
    } else if (phase === 'playing' || phase === 'role_reveal') {
      this.setCameraMode('gameplay');
    } else if (phase === 'lobby') {
      this.setCameraMode('title');
    }

    const activeIds = new Set(players.map((p) => p.id));
    for (const [id, actor] of this.actors.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(actor.rig.root);
        actor.rig.dispose();
        this.actors.delete(id);
      }
    }

    players.forEach((p, idx) => {
      const isSelf = p.id === selfId;
      let actor = this.actors.get(p.id);
      if (!actor || actor.characterId !== p.characterId) {
        if (actor) {
          this.scene.remove(actor.rig.root);
          actor.rig.dispose();
        }
        const char = CHARACTER_BY_ID[p.characterId] ?? CHARACTERS[idx % CHARACTERS.length];
        const rig = buildCharacterRig(char, p.name, this.textures.contactShadow, isSelf);
        this.scene.add(rig.root);
        actor = {
          id: p.id,
          characterId: char.id,
          name: p.name,
          rig,
          currentX: p.transform.x,
          currentY: p.transform.y,
          currentZ: p.transform.z,
          currentYaw: p.transform.yaw,
          targetX: p.transform.x,
          targetY: p.transform.y,
          targetZ: p.transform.z,
          targetYaw: p.transform.yaw,
          anim: p.status === 'eliminated' ? 'eliminated' : p.transform.anim,
          seedOffset: idx * 0.65,
        };
        this.actors.set(p.id, actor);
        if (isSelf) {
          this.localX = p.transform.x;
          this.localZ = p.transform.z;
          this.localYaw = p.transform.yaw;
          this.velX = 0;
          this.velZ = 0;
          this.localAnim = 'idle';
          if (phase === 'playing' || phase === 'role_reveal') {
            this.snapCameraToPlayer();
          }
        }
      } else if (!isSelf) {
        actor.targetX = p.transform.x;
        actor.targetY = p.transform.y;
        actor.targetZ = p.transform.z;
        actor.targetYaw = p.transform.yaw;
      }

      if (phase === 'meeting' && p.status !== 'eliminated') {
        const seat = COUNCIL_SEATS[idx % COUNCIL_SEATS.length];
        actor.currentX = seat.x;
        actor.currentZ = seat.z;
        actor.currentYaw = seat.yaw;
        actor.targetX = seat.x;
        actor.targetZ = seat.z;
        actor.targetYaw = seat.yaw;
        actor.anim = 'sitting';
      } else if (p.status === 'eliminated') {
        actor.anim = 'eliminated';
      } else if (!isSelf) {
        actor.anim = p.transform.anim;
      }

      const knownFaction = this.knownFactions.get(p.id) ?? null;
      setRigIntelHighlight(actor.rig, knownFaction, isSelf);
    });
  }

  applyRemoteMove(playerId: string, x: number, y: number, z: number, yaw: number, anim: AnimationState): void {
    if (playerId === this.selfId) return;
    const actor = this.actors.get(playerId);
    if (!actor || this.cameraMode === 'meeting') return;
    actor.targetX = x;
    actor.targetY = y;
    actor.targetZ = z;
    actor.targetYaw = yaw;
    actor.anim = anim;
  }

  updateSingleDoor(door: DoorState): void {
    this.mansion.updateDoors([door]);
    if (!door.isOpen || door.locked) this.closedDoorIds.add(door.id);
    else this.closedDoorIds.delete(door.id);
    this.audio.playDoorToggle(door.isOpen);
  }

  toggleLocalDoorInSolo(doorId: string): void {
    if (!this.soloMode) return;
    const visual = this.mansion.doors.get(doorId);
    if (!visual) return;
    const nextOpen = !visual.targetOpen;
    this.updateSingleDoor({ id: doorId, isOpen: nextOpen, locked: false });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.mansion.animate(this.elapsed, dt);

    if (this.cameraMode === 'title') {
      // Showcase full illuminated obsidian-gold cutaway diorama from dramatic overhead angle
      const phase = this.elapsed * 0.12;
      const sway = Math.sin(phase);
      this._v1.set(sway * 8, 41 + Math.cos(phase * 0.7) * 2.0, 35 + Math.cos(phase) * 2.5);
      this._v2.set(0, 0.0, -1.5);
      this.camPosCurrent.lerp(this._v1, 1 - Math.exp(-2.0 * dt));
      this.camLookCurrent.lerp(this._v2, 1 - Math.exp(-2.0 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else if (this.cameraMode === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.cameraMode === 'meeting') {
      const a = this.elapsed * 0.16;
      this._v1.set(Math.sin(a) * 6.5, 16.5, -5.5 + Math.cos(a) * 2.2);
      this._v2.set(0, 0.6, -16.0);
      this.camPosCurrent.lerp(this._v1, 1 - Math.exp(-3.0 * dt));
      this.camLookCurrent.lerp(this._v2, 1 - Math.exp(-3.0 * dt));
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else {
      this.updateGameplay(dt, now);
    }

    // Animate all character rigs
    this.actors.forEach((actor) => {
      if (actor.id !== this.selfId) {
        actor.currentX = THREE.MathUtils.damp(actor.currentX, actor.targetX, 10, dt);
        actor.currentY = THREE.MathUtils.damp(actor.currentY, actor.targetY, 10, dt);
        actor.currentZ = THREE.MathUtils.damp(actor.currentZ, actor.targetZ, 10, dt);
        const dyaw = Math.atan2(Math.sin(actor.targetYaw - actor.currentYaw), Math.cos(actor.targetYaw - actor.currentYaw));
        actor.currentYaw += dyaw * Math.min(1, dt * 10);
      }
      actor.rig.root.position.set(actor.currentX, actor.currentY, actor.currentZ);
      actor.rig.root.rotation.y = actor.currentYaw;
      animateCharacterRig(actor.rig, actor.anim, this.elapsed, actor.seedOffset);
    });

    if (this.showcaseGroup.visible) {
      this.showcaseRigs.forEach((r, idx) => animateCharacterRig(r, 'sitting', this.elapsed, idx * 0.8));
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateCinematic(dt: number): void {
    const s = CINEMATIC_SCENES[this.cinematicIdx];
    if (!s) {
      this.callbacks.onCinematicDone();
      return;
    }
    if (this.lastReportedScene !== this.cinematicIdx) {
      this.lastReportedScene = this.cinematicIdx;
      this.callbacks.onCinematicScene(this.cinematicIdx, `${s.title}|${s.subtitle}`);
    }
    this.cinematicTimer += dt;
    const u = Math.min(1, this.cinematicTimer / s.duration);
    const ease = u * u * (3 - 2 * u);

    this.camera.position.set(
      THREE.MathUtils.lerp(s.from[0], s.to[0], ease),
      THREE.MathUtils.lerp(s.from[1], s.to[1], ease),
      THREE.MathUtils.lerp(s.from[2], s.to[2], ease)
    );
    this.camera.lookAt(s.lookAt[0], s.lookAt[1], s.lookAt[2]);

    if (this.cinematicTimer >= s.duration) {
      this.cinematicTimer = 0;
      this.cinematicIdx += 1;
      if (this.cinematicIdx >= CINEMATIC_SCENES.length) {
        this.callbacks.onCinematicDone();
      }
    }
  }

  private updateGameplay(dt: number, now: number): void {
    const selfActor = this.selfId ? this.actors.get(this.selfId) : undefined;
    if (!selfActor || selfActor.anim === 'eliminated') {
      this.velX = 0;
      this.velZ = 0;
      return;
    }

    // Input direction relative to camera yaw (keyboard + analog virtual joystick)
    let fwd = 0;
    let right = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) fwd += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) fwd -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) right += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) right -= 1;
    if (Math.abs(this.mobileMove.x) > 0.04 || Math.abs(this.mobileMove.y) > 0.04) {
      right += this.mobileMove.x;
      fwd -= this.mobileMove.y;
    }

    const sprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileMove.sprint;
    const rawLen = Math.hypot(fwd, right);
    const inputMag = Math.min(1, rawLen);

    if (rawLen > 0.04) {
      const nf = fwd / rawLen;
      const nr = right / rawLen;
      const maxSpeed = (sprint ? 7.6 : 4.9) * inputMag;
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const targetVX = (sin * nf - cos * nr) * maxSpeed;
      const targetVZ = (cos * nf + sin * nr) * maxSpeed;

      // Smooth exponential acceleration/steering while controls are active
      this.velX = THREE.MathUtils.damp(this.velX, targetVX, 16, dt);
      this.velZ = THREE.MathUtils.damp(this.velZ, targetVZ, 16, dt);

      const prevX = this.localX;
      const prevZ = this.localZ;
      const resolved = resolveCircleAABBCollision(
        this.localX + this.velX * dt,
        this.localZ + this.velZ * dt,
        0.42,
        this.closedDoorIds
      );
      this.localX = resolved.x;
      this.localZ = resolved.z;

      const actualSpeed = dt > 1e-5 ? Math.hypot(this.localX - prevX, this.localZ - prevZ) / dt : 0;
      const targetYaw = Math.atan2(targetVX, targetVZ);
      const dyaw = Math.atan2(Math.sin(targetYaw - this.localYaw), Math.cos(targetYaw - this.localYaw));
      this.localYaw += dyaw * Math.min(1, dt * 13);

      if (actualSpeed > 0.25) {
        const running = actualSpeed > 5.4;
        this.localAnim = running ? 'running' : 'walking';
        this.audio.playFootstep(running);
      } else {
        // Blocked straight against a wall/closed door — stop running in place
        this.localAnim = 'idle';
      }
    } else {
      // Immediate stop on release — no continued sliding/drift
      this.velX = 0;
      this.velZ = 0;
      this.localAnim = 'idle';
    }

    selfActor.currentX = this.localX;
    selfActor.currentY = this.localY;
    selfActor.currentZ = this.localZ;
    selfActor.currentYaw = this.localYaw;
    selfActor.anim = this.localAnim;

    // Room zone change notification
    const room = getRoomAt(this.localX, this.localZ);
    if (room !== this.currentRoom) {
      this.currentRoom = room;
      this.callbacks.onRoomChange(room);
    }

    // Live minimap pose callback (~12 Hz)
    if (this.callbacks.onPlayerPose && now - this.lastPoseEmitTime > 85) {
      this.lastPoseEmitTime = now;
      this.callbacks.onPlayerPose(this.localX, this.localZ, this.localYaw);
    }

    // Throttled position emit (~12 Hz) for multiplayer sync
    if (!this.soloMode && now - this.lastEmitTime > 85) {
      this.lastEmitTime = now;
      this.callbacks.onMoveEmit(this.localX, this.localY, this.localZ, this.localYaw, this.localAnim);
    }

    // Smooth elevated top-down / isometric camera following player with clear multi-room visibility
    const desiredCamX = this.localX - Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const desiredCamY = this.localY + 1.2 + Math.sin(this.camPitch) * this.camDist;
    const desiredCamZ = this.localZ - Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;

    this._v1.set(desiredCamX, desiredCamY, desiredCamZ);
    this._v2.set(this.localX, this.localY + 0.8, this.localZ);
    this.camPosCurrent.lerp(this._v1, 1 - Math.exp(-9.0 * dt));
    this.camLookCurrent.lerp(this._v2, 1 - Math.exp(-12.0 * dt));
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);

    // Detect nearest interactable or door
    this.detectNearby();
  }

  private detectNearby(): void {
    let best: NearbyPrompt | null = null;
    let bestDist = Infinity;

    for (const item of INTERACTABLES) {
      const d = Math.hypot(this.localX - item.x, this.localZ - item.z);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        best = { kind: 'interactable', id: item.id, label: item.label, hint: item.hint };
      }
    }

    for (const door of DOOR_SPECS) {
      const d = Math.hypot(this.localX - door.x, this.localZ - door.z);
      if (d <= 2.9 && d < bestDist) {
        bestDist = d;
        best = {
          kind: 'door',
          id: door.id,
          label: door.label,
          hint: this.closedDoorIds.has(door.id) ? 'Open Door' : 'Close Door',
        };
      }
    }

    this.mansion.highlightInteractable(
      best?.kind === 'interactable' ? best.id : null,
      this.missionInteractableIds
    );

    const nextKey = best ? `${best.kind}:${best.id}` : null;
    if (nextKey !== this.lastNearbyId) {
      this.lastNearbyId = nextKey;
      this.callbacks.onNearbyChange(best);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.clearActors();
    for (const r of this.showcaseRigs) r.dispose();
    this.mansion.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
