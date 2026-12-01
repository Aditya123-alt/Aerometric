import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Hand,
  Maximize2,
  Minimize2,
  Radio,
  ShieldCheck,
  Video,
} from 'lucide-react';
import {
  mapUsAqiToMoodKey,
  REACTION_PROFILES,
  updateCharacterReaction,
  updateEnvironmentMoodVisuals,
  type ReactionMoodKey,
} from '../three/characterAnimations';
import { buildProceduralCharacter } from '../three/characterBuilder';
import { buildEnvironmentStage } from '../three/environmentBuilder';
import { createSceneMaterials } from '../three/materials';
import { createProceduralTextures } from '../three/textures';

type CameraPresetKey = 'overview' | 'portrait' | 'wide';

const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: { pos: [0.35, 1.65, 3.65], target: [-0.15, 1.02, 0], label: 'Balanced' },
  portrait: { pos: [0.18, 1.48, 1.75], target: [0, 1.32, 0.05], label: 'Close-Up' },
  wide: { pos: [-1.8, 2.55, 5.2], target: [-0.2, 0.9, -0.2], label: 'Park View' },
};

const MOOD_OPTIONS: { key: ReactionMoodKey; label: string; range: string; dotColor: string }[] = [
  { key: 'good', label: 'Good', range: '0–50', dotColor: '#0D9488' },
  { key: 'moderate', label: 'Moderate', range: '51–100', dotColor: '#D97706' },
  { key: 'sensitive', label: 'Sensitive', range: '101–150', dotColor: '#EA580C' },
  { key: 'unhealthy', label: 'Unhealthy', range: '151–200', dotColor: '#E11D48' },
  { key: 'hazardous', label: 'Hazardous', range: '201+', dotColor: '#9F1239' },
];

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

interface AtmosphericCharacter3DProps {
  cityName: string;
  liveUsAqi: number;
  greetingSignal: number;
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onExitFullscreen?: () => void;
}

// Pre-allocated camera transition scratch vectors
const _camTargetPos = new THREE.Vector3();
const _ctrlTargetPos = new THREE.Vector3();

export function AtmosphericCharacter3D({
  cityName,
  liveUsAqi,
  greetingSignal,
  fullscreen = false,
  onToggleFullscreen,
  onExitFullscreen,
}: AtmosphericCharacter3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  const liveMoodKey = useMemo(() => mapUsAqiToMoodKey(liveUsAqi), [liveUsAqi]);
  const [previewMood, setPreviewMood] = useState<ReactionMoodKey | 'live'>('live');
  const [maskOverride, setMaskOverride] = useState<'auto' | 'on' | 'off'>('auto');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('overview');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const activeMoodKey: ReactionMoodKey = previewMood === 'live' ? liveMoodKey : previewMood;
  const activeProfile = REACTION_PROFILES[activeMoodKey];
  const isMaskActive =
    maskOverride === 'auto' ? activeProfile.defaultMaskOn : maskOverride === 'on';

  // Mutable state bridge so React UI state never recreates WebGLRenderer
  const stateRef = useRef({
    mood: activeMoodKey,
    maskOn: isMaskActive,
    greetingRemaining: 3.2, // Auto-greet user warmly when site opens
    cameraTransitionActive: false,
    desiredCamPos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    desiredTarget: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  useEffect(() => {
    stateRef.current.mood = activeMoodKey;
    stateRef.current.maskOn = isMaskActive;
  }, [activeMoodKey, isMaskActive]);

  // Whenever user searches/selects a new city or state, switch back to live reaction
  const prevCityRef = useRef(cityName);
  useEffect(() => {
    if (prevCityRef.current !== cityName) {
      prevCityRef.current = cityName;
      setPreviewMood('live');
      setMaskOverride('auto');
      if (liveUsAqi <= 50) {
        stateRef.current.greetingRemaining = 1.6;
      } else {
        stateRef.current.greetingRemaining = 0;
      }
    }
  }, [cityName, liveUsAqi]);

  // Trigger wave whenever parent bumps greetingSignal
  useEffect(() => {
    if (greetingSignal > 0) {
      stateRef.current.greetingRemaining = 3.0;
    }
  }, [greetingSignal]);

  const handleTriggerGreeting = useCallback(() => {
    stateRef.current.greetingRemaining = 3.0;
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetKey) => {
    setCameraPreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    stateRef.current.desiredCamPos.set(...cfg.pos);
    stateRef.current.desiredTarget.set(...cfg.target);
    stateRef.current.cameraTransitionActive = true;
  }, []);

  // Keyboard shortcut 'H' to toggle bottom control dock in fullscreen mode
  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape' && onExitFullscreen) {
        onExitFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen, onExitFullscreen]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initWidth = Math.max(container.clientWidth, 320);
    const initHeight = Math.max(container.clientHeight, 260);
    renderer.setSize(initWidth, initHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialProfile = REACTION_PROFILES[stateRef.current.mood];
    scene.background = new THREE.Color(initialProfile.skyHex);
    scene.fog = new THREE.FogExp2(initialProfile.skyHex, initialProfile.fogDensity);

    // Mandatory studio environment map via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, initWidth / initHeight, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.35;
    controls.maxDistance = 8.5;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    const cancelTransitionOnStart = () => {
      stateRef.current.cameraTransitionActive = false;
    };
    controls.addEventListener('start', cancelTransitionOnStart);

    // Three-point warm/cool studio & outdoor lighting (<= 3 shadow casters)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(4.5, 7.2, 4.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x99f6e4, 0.65);
    rimLight.position.set(-4.2, 3.8, -4.5);
    scene.add(rimLight);

    // Build procedural textures, PBR materials, environment, and articulated character
    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const materials = createSceneMaterials(textures, isSoftwareGl);
    const environment = buildEnvironmentStage(materials);
    const character = buildProceduralCharacter(materials);
    scene.add(environment.group);
    scene.add(character.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycaster on dedicated layer 1 for clicking/hovering character to wave
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastMoveCheck = 0;

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveCheck < 60) return;
      lastMoveCheck = now;
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(character.raycastProxy, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore orbit drags
      updateNdc(e);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(character.raycastProxy, false);
      if (hits.length > 0) {
        stateRef.current.greetingRemaining = 3.0;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ResizeObserver keeps canvas sharp in both embedded & fullscreen layouts
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 1);
      const h = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation Loop with Software-WebGL afterDraw pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.08);
      const elapsed = prefersReducedMotion ? 0 : clock.elapsedTime;
      const animDt = prefersReducedMotion ? 0.016 : dt;

      const st = stateRef.current;
      if (st.greetingRemaining > 0) {
        st.greetingRemaining = Math.max(0, st.greetingRemaining - dt);
      }

      const profile = REACTION_PROFILES[st.mood];
      updateEnvironmentMoodVisuals(animDt, scene, materials, profile);
      updateCharacterReaction(
        animDt,
        elapsed,
        character,
        st.mood,
        st.greetingRemaining,
        st.maskOn,
      );

      if (!prefersReducedMotion) {
        environment.updateParticles(
          dt,
          elapsed,
          profile.turbulence,
          profile.particleSize,
          profile.particleSpeed,
        );
      }

      // Smooth damped camera preset transitions
      if (st.cameraTransitionActive) {
        const camAlpha = 1 - Math.exp(-5.5 * dt);
        _camTargetPos.copy(st.desiredCamPos);
        _ctrlTargetPos.copy(st.desiredTarget);
        camera.position.lerp(_camTargetPos, camAlpha);
        controls.target.lerp(_ctrlTargetPos, camAlpha);
        if (
          camera.position.distanceTo(_camTargetPos) < 0.02 &&
          controls.target.distanceTo(_ctrlTargetPos) < 0.02
        ) {
          st.cameraTransitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransitionOnStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      character.dispose();
      environment.dispose();
      materials.dispose();
      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <section className="glass-panel rounded-3xl p-6 flex flex-col justify-between min-h-[360px]">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            3D Air Quality Reaction
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {cityName} · {activeProfile.title} ({activeProfile.reactionLabel})
          </p>
        </div>
        <div className="my-6 rounded-2xl bg-slate-100 p-6 text-center text-xs text-slate-600">
          3D WebGL preview is unavailable on this browser device. Use the live AQI metrics on the left to inspect atmospheric conditions.
        </div>
      </section>
    );
  }

  // Fullscreen 100vw x 100vh Viewport-First Mode with Collapsible Bottom Dock (NO backdrop-filter over WebGL)
  if (fullscreen) {
    return (
      <div
        className="fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-slate-200"
        role="region"
        aria-label="Interactive 3D Air Quality Scene"
      >
        {/* Dedicated isolated WebGL mount */}
        <div ref={mountRef} className="h-full w-full" />

        {/* Minimal Top-Left Context Badge (solid/rgba surface, no backdrop-filter) */}
        <div
          className="pointer-events-auto absolute left-5 top-5 flex items-center gap-4 rounded-2xl border border-slate-900/10 px-4 py-2.5 shadow-lg"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
        >
          <div>
            <div className="text-xs font-semibold text-slate-900">
              {previewMood === 'live' ? `${cityName} · Live US AQI ${Math.round(liveUsAqi)}` : `Simulated Preview · ${activeProfile.title}`}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600">
              {activeProfile.reactionLabel} · Drag to orbit · Click person to wave
            </div>
          </div>

          {onExitFullscreen && (
            <button
              type="button"
              onClick={onExitFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exit 3D</span>
            </button>
          )}
        </div>

        {/* Collapsible Unified Bottom Control Dock (<= 15% viewport height, no side panels) */}
        <div
          className="pointer-events-none fixed bottom-4 left-1/2 z-50 w-[min(940px,94vw)] -translate-x-1/2 transition-transform duration-300"
          style={{
            transform: dockCollapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)',
          }}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((prev) => !prev)}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 border-slate-900/12 px-3.5 py-1.5 text-[11px] font-medium text-slate-800 shadow-sm cursor-pointer"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.94)' }}
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Show Controls (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hide Controls (H)</span>
                </>
              )}
            </button>
          </div>

          <div
            className="pointer-events-auto rounded-2xl border border-slate-900/12 px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.94)' }}
          >
            {/* AQI Reaction Mode Switcher */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPreviewMood('live')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  previewMood === 'live'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Radio className="h-3 w-3" aria-hidden="true" />
                <span>Live ({Math.round(liveUsAqi)})</span>
              </button>
              {MOOD_OPTIONS.map((opt) => {
                const isSelected = previewMood === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setPreviewMood(opt.key)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: opt.dotColor }}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Camera, Mask & Greeting Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(['overview', 'portrait', 'wide'] as CameraPresetKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectCamera(key)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraPreset === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Video className="h-3 w-3" aria-hidden="true" />
                    <span>{CAMERA_PRESETS[key].label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setMaskOverride((prev) =>
                    prev === 'auto' ? (isMaskActive ? 'off' : 'on') : 'auto',
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isMaskActive
                    ? 'bg-teal-800 text-white'
                    : 'bg-slate-100 text-slate-700 hover:text-slate-950'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{maskOverride === 'auto' ? (isMaskActive ? 'Mask: Auto On' : 'Mask: Auto Off') : isMaskActive ? 'Mask: On' : 'Mask: Off'}</span>
              </button>

              <button
                type="button"
                onClick={handleTriggerGreeting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Wave Hello</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Inline Stage Mode placed directly beside the AQI Gauge inside CitySpotlight (no backdrop-filter over WebGL)
  return (
    <div className="flex flex-col">
      {/* Isolated WebGL Viewport Container */}
      <div className="relative h-[248px] sm:h-[268px] w-full overflow-hidden rounded-2xl border border-slate-900/8 bg-slate-200">
        <div ref={mountRef} className="h-full w-full" />

        {/* Top-right compact actions (solid/rgba surface, no backdrop-filter) */}
        <div className="pointer-events-auto absolute right-2.5 top-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTriggerGreeting}
            title="Wave hello"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-white transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
          >
            <Hand className="h-3 w-3 text-teal-800" aria-hidden="true" />
            <span>Wave</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title="Open full-screen 3D view"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-900/10 px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-white transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
            >
              <Maximize2 className="h-3 w-3 text-slate-700" aria-hidden="true" />
              <span>Expand</span>
            </button>
          )}
        </div>

        {/* Bottom-left live reaction readout (zero backdrop-filter over WebGL) */}
        <div
          className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[90%] rounded-xl border border-slate-900/8 px-3 py-1.5 text-[11px] text-slate-800 shadow-xs"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.92)' }}
        >
          <span className="font-semibold text-slate-950">{activeProfile.title}</span>
          <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
          <span>{activeProfile.reactionLabel}</span>
        </div>
      </div>

      {/* Compact mood test strip below viewport */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-900/5 p-0.5">
          <button
            type="button"
            onClick={() => setPreviewMood('live')}
            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              previewMood === 'live'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Live ({Math.round(liveUsAqi)})
          </button>
          {MOOD_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setPreviewMood(opt.key)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewMood === opt.key
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: opt.dotColor }}
                aria-hidden="true"
              />
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
