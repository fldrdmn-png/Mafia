import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Camera, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { GraphicsQuality, MatchPhase, RoomPlayerView } from '../../shared/types.ts';
import {
  buildCouncilTable,
  buildMansionHall,
  buildSeatedPlayer,
  createMansionAssets,
  type PlayerSeatRig,
} from './models.ts';

type CameraPreset = 'OVERVIEW' | 'TABLE' | 'CLOSE' | 'SPEAKER';

interface MansionSceneProps {
  players: RoomPlayerView[];
  phase: MatchPhase;
  quality: GraphicsQuality;
  selectedTargetId: string | null;
  targetable: boolean;
  speakingUserId: string | null;
  onSelectPlayer?: (userId: string) => void;
  compact?: boolean;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function MansionScene({
  players,
  phase,
  quality,
  selectedTargetId,
  targetable,
  speakingUserId,
  onSelectPlayer,
  compact = false,
}: MansionSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [preset, setPreset] = useState<CameraPreset>('OVERVIEW');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    players,
    phase,
    quality,
    selectedTargetId,
    targetable,
    speakingUserId,
    onSelectPlayer,
    preset,
  });
  propsRef.current = {
    players,
    phase,
    quality,
    selectedTargetId,
    targetable,
    speakingUserId,
    onSelectPlayer,
    preset,
  };

  const sceneRefs = useRef<{
    rebuildSeats: () => void;
    applyPreset: (p: CameraPreset) => void;
    applyQuality: (q: GraphicsQuality) => void;
    setPhaseLighting: (ph: MatchPhase) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.enabled = !isSoftwareGl && propsRef.current.quality !== 'ECO';
    const dprCap =
      isSoftwareGl ? 1 : propsRef.current.quality === 'MAX' ? 2 : propsRef.current.quality === 'NORMAL' ? 1.5 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 500);
    container.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c12);
    scene.fog = new THREE.FogExp2(0x0b0c12, 0.032);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 800) / Math.max(1, container.clientHeight || 500),
      0.2,
      80,
    );
    camera.position.set(0, 6.2, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 14.5;
    controls.minPolarAngle = 0.3;
    controls.maxPolarAngle = Math.PI / 2 - 0.12;
    controls.target.set(0, 1.35, 0);

    let cameraTransitionActive = true;
    const cancelTransition = () => {
      cameraTransitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    // Warm/cool 3-point mansion lighting rig
    const hemiLight = new THREE.HemisphereLight(0x6b87b8, 0x261a12, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdca6, 1.65);
    keyLight.position.set(6, 10, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x527bbd, 0.95);
    rimLight.position.set(-7, 6, -9);
    scene.add(rimLight);

    const candleLight = new THREE.PointLight(0xffaa4d, 4.8, 16, 1.4);
    candleLight.position.set(0, 2.35, 0);
    scene.add(candleLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const assets = createMansionAssets(maxAniso);
    const hall = buildMansionHall(assets);
    scene.add(hall.group);

    let tableGroup: THREE.Group | null = null;
    let tableFlames: THREE.Mesh[] = [];
    let seatRigs: PlayerSeatRig[] = [];
    const seatGroup = new THREE.Group();
    scene.add(seatGroup);

    // Atmospheric golden dust motes
    const moteCount = 90;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 16;
      motePositions[i * 3 + 1] = 0.6 + Math.random() * 5.8;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xe0c278,
      size: 0.06,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    function rebuildSeats(): void {
      while (seatGroup.children.length > 0) {
        const child = seatGroup.children[0];
        seatGroup.remove(child);
      }
      seatRigs.forEach((rig) => rig.plateTex.dispose());
      seatRigs = [];

      if (tableGroup) {
        scene.remove(tableGroup);
        tableGroup = null;
      }

      const list = propsRef.current.players;
      const count = Math.max(4, list.length);
      const tableRadius = THREE.MathUtils.clamp(2.4 + count * 0.14, 2.9, 5.1);
      const seatRadius = tableRadius + 0.95;

      const builtTable = buildCouncilTable(assets, tableRadius);
      tableGroup = builtTable.group;
      tableFlames = builtTable.flames;
      scene.add(tableGroup);

      list.forEach((p, idx) => {
        const angle = (idx / Math.max(1, list.length)) * Math.PI * 2;
        const rig = buildSeatedPlayer(
          assets,
          p,
          angle,
          seatRadius,
          tableRadius,
          propsRef.current.selectedTargetId === p.userId,
          propsRef.current.targetable && p.alive,
          maxAniso,
        );
        seatRigs.push(rig);
        seatGroup.add(rig.group);
      });
    }

    function applyQuality(q: GraphicsQuality): void {
      const cap = isSoftwareGl ? 1 : q === 'MAX' ? 2 : q === 'NORMAL' ? 1.5 : 1;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      renderer.shadowMap.enabled = !isSoftwareGl && q !== 'ECO';
      keyLight.castShadow = !isSoftwareGl && q !== 'ECO';
      motes.visible = q !== 'ECO';
    }

    let targetKeyIntensity = 1.65;
    let targetHemiIntensity = 0.72;
    let targetCandleIntensity = 4.8;
    const targetBg = new THREE.Color(0x0b0c12);

    function setPhaseLighting(ph: MatchPhase): void {
      if (ph === 'NIGHT' || ph === 'NIGHT_RESOLVE') {
        targetKeyIntensity = 0.55;
        targetHemiIntensity = 0.42;
        targetCandleIntensity = 6.2;
        targetBg.setHex(0x060810);
      } else if (ph === 'DAY_VOTING' || ph === 'ELIMINATION') {
        targetKeyIntensity = 1.4;
        targetHemiIntensity = 0.55;
        targetCandleIntensity = 5.4;
        targetBg.setHex(0x120b0d);
      } else {
        targetKeyIntensity = 1.75;
        targetHemiIntensity = 0.78;
        targetCandleIntensity = 4.6;
        targetBg.setHex(0x0d0d13);
      }
    }

    function computePresetVectors(p: CameraPreset): void {
      const count = Math.max(4, propsRef.current.players.length);
      const r = THREE.MathUtils.clamp(2.4 + count * 0.14, 2.9, 5.1);
      if (p === 'TABLE') {
        _targetPos.set(0, 7.6, r + 3.2);
        _targetLook.set(0, 1.1, 0);
      } else if (p === 'CLOSE') {
        _targetPos.set(r + 1.8, 3.0, r + 2.8);
        _targetLook.set(0, 1.4, 0);
      } else if (p === 'SPEAKER' && propsRef.current.speakingUserId) {
        const sp = seatRigs.find((s) => s.userId === propsRef.current.speakingUserId);
        if (sp) {
          _targetLook.copy(sp.group.position).add(new THREE.Vector3(0, 1.45, 0));
          const dir = sp.group.position.clone().normalize().multiplyScalar(-1);
          _targetPos.copy(sp.group.position).add(dir.multiplyScalar(4.0)).add(new THREE.Vector3(0, 2.35, 0));
          return;
        }
        _targetPos.set(0, 6.2, r + 6.4);
        _targetLook.set(0, 1.35, 0);
      } else {
        _targetPos.set(0, 5.8, r + 6.2);
        _targetLook.set(0, 1.35, 0);
      }
    }

    function applyPreset(p: CameraPreset): void {
      setPreset(p);
      propsRef.current.preset = p;
      cameraTransitionActive = true;
    }

    // Pointer raycasting for clicking seated players on layer 1
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 7 || !propsRef.current.targetable || !propsRef.current.onSelectPlayer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = seatRigs.map((s) => s.hitBox);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const uid = hits[0].object.userData.userId as string;
        if (uid) propsRef.current.onSelectPlayer(uid);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    rebuildSeats();
    setPhaseLighting(propsRef.current.phase);
    applyQuality(propsRef.current.quality);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneRefs.current = { rebuildSeats, applyPreset, applyQuality, setPhaseLighting };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = Math.max(1, container.clientHeight || 500);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void): void {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick(): void {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Smooth phase lighting transition
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, targetKeyIntensity, 2.2, dt);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetHemiIntensity, 2.2, dt);
      candleLight.intensity =
        THREE.MathUtils.damp(candleLight.intensity, targetCandleIntensity, 2.2, dt) +
        Math.sin(elapsed * 5.7) * 0.14 +
        Math.sin(elapsed * 9.3) * 0.08;

      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(targetBg, 1 - Math.exp(-2 * dt));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(scene.background as THREE.Color);
      }

      // Candle flame flicker
      const allFlames = [...hall.flames, ...tableFlames];
      for (let i = 0; i < allFlames.length; i++) {
        const f = allFlames[i];
        f.scale.y = 0.88 + Math.sin(elapsed * 7.2 + i * 1.4) * 0.16;
        f.scale.x = 0.92 + Math.cos(elapsed * 5.5 + i) * 0.08;
      }

      // Gentle breathing / speaking poise on seated figures
      for (let i = 0; i < seatRigs.length; i++) {
        const rig = seatRigs[i];
        rig.torsoGroup.position.y = 0.65 + Math.sin(elapsed * 1.8 + i * 0.9) * 0.014;
      }

      // Softly drifting dust motes
      if (motes.visible) {
        motes.rotation.y += dt * 0.025;
      }

      // Damped camera preset transitions
      if (cameraTransitionActive) {
        computePresetVectors(propsRef.current.preset);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 3.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 3.8, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 3.8, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 3.8, dt);
        if (camera.position.distanceTo(_targetPos) < 0.05) {
          cameraTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      seatRigs.forEach((rig) => rig.plateTex.dispose());
      moteGeo.dispose();
      moteMat.dispose();
      assets.disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRefs.current?.rebuildSeats();
  }, [players, selectedTargetId, targetable]);

  useEffect(() => {
    sceneRefs.current?.setPhaseLighting(phase);
  }, [phase]);

  useEffect(() => {
    sceneRefs.current?.applyQuality(quality);
  }, [quality]);

  if (contextLost) {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-[#0b0b0e] text-[#cfc8b9]">
        <div className="smoky-panel-solid max-w-sm rounded-2xl p-6 text-center">
          <p className="font-display text-lg text-[#e0c278]">3D Zal qayta tiklanmoqda</p>
          <p className="mt-2 text-xs text-[#8f897d]">
            WebGL konteksti vaqtincha uzildi. Sahifani yangilash yoki Eco sifat rejimini tanlash tavsiya etiladi.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden bg-[#09090b] ${compact ? 'h-full' : 'h-full min-h-[380px]'}`}>
      {/* Isolated WebGL canvas mount (no backdrop-blur siblings stalling software WebGL) */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Collapsible bottom Cinema Camera dock */}
      {!compact && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-3">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-[#c9a24d]/25 bg-[#121216]/90 px-3 py-1 text-[11px] font-medium text-[#cfc8b9] transition hover:text-[#e0c278]"
          >
            {dockCollapsed ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{dockCollapsed ? 'Kamerani ko‘rsatish' : 'Kamerani yashirish'}</span>
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl border border-[#c9a24d]/20 bg-[#111114]/92 p-1.5">
              {(
                [
                  { id: 'OVERVIEW', label: 'Umumiy' },
                  { id: 'TABLE', label: 'Stol usti' },
                  { id: 'CLOSE', label: 'Yaqin' },
                  { id: 'SPEAKER', label: 'Spiker' },
                ] as Array<{ id: CameraPreset; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => sceneRefs.current?.applyPreset(item.id)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                    preset === item.id
                      ? 'bg-[#c9a24d] text-[#09090b]'
                      : 'text-[#cfc8b9] hover:bg-white/5 hover:text-[#f4f0e7]'
                  }`}
                >
                  {item.id === 'OVERVIEW' ? (
                    <RotateCcw className="h-3 w-3" />
                  ) : (
                    <Camera className="h-3 w-3" />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
