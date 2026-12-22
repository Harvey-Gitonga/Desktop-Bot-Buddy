import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CharacterId, RoamBehavior, RobotFinish, RobotMood } from '../types.ts';
import { buildCharacter, FINISH_PALETTES, type RobotRig } from '../three/buildRobot.ts';

interface RobotStageProps {
  characterId: CharacterId;
  mode: 'studio' | 'roam';
  mood: RobotMood;
  finish: RobotFinish;
  customAccent?: string;
  roamBehavior: RoamBehavior;
  onBuddyTap?: () => void;
  className?: string;
}

const _isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

export function RobotStage({
  characterId,
  mode,
  mood,
  finish,
  customAccent = '',
  roamBehavior,
  onBuddyTap,
  className = '',
}: RobotStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<RobotRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const stateRef = useRef({
    characterId,
    mode,
    mood,
    finish,
    customAccent,
    roamBehavior,
    pointerX: 0,
    pointerY: 0,
    pointerNdcX: 0,
    pointerNdcY: 0,
    dragYaw: 0,
    targetYaw: 0,
    spinBoost: 0,
    tapBounce: 0,
    roamPos: { x: 0.72, y: 0.52 },
    roamTarget: { x: 0.76, y: 0.45 },
  });
  const onBuddyTapRef = useRef(onBuddyTap);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onBuddyTapRef.current = onBuddyTap;
  }, [onBuddyTap]);

  useEffect(() => {
    stateRef.current.mode = mode;
    if (mode === 'roam') {
      stateRef.current.targetYaw = 0;
    }
  }, [mode]);

  useEffect(() => {
    stateRef.current.mood = mood;
    if (mood === 'celebrate') {
      stateRef.current.spinBoost = Math.PI * 2;
      stateRef.current.tapBounce = 1.0;
    } else if (mood === 'wave' || mood === 'alert') {
      stateRef.current.tapBounce = 0.65;
    }
  }, [mood]);

  useEffect(() => {
    stateRef.current.finish = finish;
    rigRef.current?.applyFinish(finish);
  }, [finish]);

  useEffect(() => {
    stateRef.current.customAccent = customAccent;
  }, [customAccent]);

  useEffect(() => {
    stateRef.current.roamBehavior = roamBehavior;
  }, [roamBehavior]);

  // Swap 3D character mesh live without tearing down the WebGLRenderer
  useEffect(() => {
    stateRef.current.characterId = characterId;
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    const prev = rigRef.current;
    if (prev && prev.characterId === characterId) return;

    const next = buildCharacter(
      characterId,
      stateRef.current.finish,
      renderer.capabilities.getMaxAnisotropy(),
    );

    if (prev) {
      next.root.position.copy(prev.root.position);
      next.root.scale.copy(prev.root.scale);
      scene.remove(prev.root);
      prev.dispose();
    }

    scene.add(next.root);
    rigRef.current = next;
    stateRef.current.targetYaw = 0;
    stateRef.current.spinBoost = Math.PI * 2;
    stateRef.current.tapBounce = 0.7;
  }, [characterId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !_isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(_isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = !_isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const handleContextRestored = () => {
      setWebglFailed(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0.25, 5.55);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.35);
    keyLight.position.set(3.5, 5.2, 4.5);
    keyLight.castShadow = !_isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7dfff, 1.2);
    rimLight.position.set(-4, 2.5, -3.5);
    scene.add(rimLight);

    const rigInit = buildCharacter(
      stateRef.current.characterId,
      stateRef.current.finish,
      renderer.capabilities.getMaxAnisotropy(),
    );
    rigRef.current = rigInit;
    scene.add(rigInit.root);

    if (!_isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      stateRef.current.pointerNdcX = (e.clientX / vw) * 2 - 1;
      stateRef.current.pointerNdcY = (e.clientY / vh) * 2 - 1;
      stateRef.current.pointerX = e.clientX / vw;
      stateRef.current.pointerY = e.clientY / vh;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let isDragging = false;
    let dragStartX = 0;
    let movedDist = 0;
    const onDown = (e: PointerEvent) => {
      isDragging = true;
      dragStartX = e.clientX;
      movedDist = 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging || stateRef.current.mode !== 'studio') return;
      const dx = e.clientX - dragStartX;
      dragStartX = e.clientX;
      movedDist += Math.abs(dx);
      stateRef.current.targetYaw += dx * 0.012;
    };
    const onUp = () => {
      if (isDragging && movedDist < 6) {
        stateRef.current.tapBounce = 0.85;
        onBuddyTapRef.current?.();
      }
      isDragging = false;
    };
    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });

    const pickRoamWaypoint = () => {
      if (stateRef.current.mode !== 'roam' || stateRef.current.roamBehavior !== 'patrol') return;
      const corners = [
        { x: 0.14, y: 0.28 },
        { x: 0.86, y: 0.28 },
        { x: 0.85, y: 0.74 },
        { x: 0.15, y: 0.74 },
        { x: 0.74, y: 0.42 },
        { x: 0.26, y: 0.56 },
      ];
      const next = corners[Math.floor(Math.random() * corners.length)];
      stateRef.current.roamTarget.x = next.x + (Math.random() - 0.5) * 0.08;
      stateRef.current.roamTarget.y = next.y + (Math.random() - 0.5) * 0.08;
    };
    const waypointTimer = window.setInterval(pickRoamWaypoint, 5500);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextBlink = 2.6;
    let blinkAmount = 0;
    let lastFaceDraw = 0;
    let curLookX = 0;
    let curLookY = 0;
    let curBankZ = 0;
    let curScale = 1;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const rig = rigRef.current;
      if (!rig) return;
      const s = stateRef.current;

      if (elapsed > nextBlink) {
        blinkAmount = Math.min(1, blinkAmount + dt * 11);
        if (blinkAmount >= 1) {
          nextBlink = elapsed + 2.2 + Math.random() * 2.8;
        }
      } else if (blinkAmount > 0) {
        blinkAmount = Math.max(0, blinkAmount - dt * 10);
      }

      curLookX = THREE.MathUtils.damp(curLookX, s.pointerNdcX, 6, dt);
      curLookY = THREE.MathUtils.damp(curLookY, s.pointerNdcY, 6, dt);

      const isRoam = s.mode === 'roam';
      const targetScale = isRoam ? 0.56 : 1.0;
      curScale = THREE.MathUtils.damp(curScale, targetScale, 5.5, dt);
      rig.root.scale.setScalar(curScale);
      rig.shadowPlane.visible = !isRoam;

      let targetWorldX = 0;
      let targetWorldY = 0;
      let bankZ = 0;

      if (isRoam) {
        const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
        const halfW = halfH * camera.aspect;

        if (s.roamBehavior === 'follow') {
          s.roamTarget.x = THREE.MathUtils.clamp(s.pointerX + 0.08, 0.1, 0.9);
          s.roamTarget.y = THREE.MathUtils.clamp(s.pointerY - 0.06, 0.16, 0.86);
        } else if (s.roamBehavior === 'corner') {
          s.roamTarget.x = 0.88;
          s.roamTarget.y = 0.78;
        }

        const prevX = s.roamPos.x;
        s.roamPos.x = THREE.MathUtils.damp(
          s.roamPos.x,
          s.roamTarget.x,
          s.roamBehavior === 'follow' ? 2.4 : 1.15,
          dt,
        );
        s.roamPos.y = THREE.MathUtils.damp(
          s.roamPos.y,
          s.roamTarget.y,
          s.roamBehavior === 'follow' ? 2.4 : 1.15,
          dt,
        );

        const vx = (s.roamPos.x - prevX) / Math.max(dt, 0.008);
        bankZ = THREE.MathUtils.clamp(-vx * 0.45, -0.26, 0.26);

        targetWorldX = (s.roamPos.x * 2 - 1) * halfW;
        targetWorldY = (1 - s.roamPos.y * 2) * halfH;
      } else {
        s.roamPos.x = 0.5;
        s.roamPos.y = 0.5;
      }

      s.tapBounce = THREE.MathUtils.damp(s.tapBounce, 0, 4.5, dt);
      s.spinBoost = THREE.MathUtils.damp(s.spinBoost, 0, 3.8, dt);

      const hoverFreq = s.mood === 'sleepy' ? 1.1 : s.mood === 'alert' ? 4.2 : 2.1;
      const hoverAmp = s.mood === 'sleepy' ? 0.045 : 0.09;
      const hoverY = Math.sin(elapsed * hoverFreq) * hoverAmp + Math.sin(s.tapBounce * Math.PI) * 0.34;

      rig.root.position.set(
        THREE.MathUtils.damp(rig.root.position.x, targetWorldX, 8, dt),
        THREE.MathUtils.damp(rig.root.position.y, targetWorldY, 8, dt),
        0,
      );

      rig.bodyGroup.position.y = hoverY;
      curBankZ = THREE.MathUtils.damp(curBankZ, bankZ, 5, dt);
      rig.bodyGroup.rotation.z = curBankZ + Math.sin(elapsed * 1.1) * 0.025;

      s.dragYaw = THREE.MathUtils.damp(s.dragYaw, s.targetYaw, 6, dt);
      rig.bodyGroup.rotation.y =
        s.dragYaw +
        s.spinBoost +
        (isRoam ? curLookX * 0.32 : Math.sin(elapsed * 0.55) * 0.14 + curLookX * 0.18);

      const shadowScale = 1 - hoverY * 0.35;
      rig.shadowPlane.scale.setScalar(THREE.MathUtils.clamp(shadowScale, 0.72, 1.18));

      const headPitchTarget =
        s.mood === 'sleepy' ? 0.22 : s.mood === 'thinking' ? -0.1 : curLookY * 0.18;
      const headYawTarget = curLookX * 0.28 + (s.mood === 'wave' ? Math.sin(elapsed * 4) * 0.06 : 0);
      const headRollTarget =
        s.mood === 'thinking'
          ? 0.14
          : s.mood === 'happy' || s.mood === 'wave'
            ? Math.sin(elapsed * 3.2) * 0.08
            : -curLookX * 0.05;

      rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, headPitchTarget, 6, dt);
      rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headYawTarget, 6, dt);
      rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, headRollTarget, 6, dt);

      if (rig.leftAntenna.children.length > 0) {
        const baseTilt = rig.characterId === 'clank7' ? 0 : 0.16;
        rig.leftAntenna.rotation.z = baseTilt + Math.sin(elapsed * 4.1) * 0.06 + curBankZ * 0.5;
      }
      if (rig.rightAntenna.children.length > 0) {
        rig.rightAntenna.rotation.z = -0.16 - Math.sin(elapsed * 4.1 + 0.5) * 0.06 + curBankZ * 0.5;
      }
      if (rig.tailGroup) {
        rig.tailGroup.rotation.y = Math.sin(elapsed * 3.6) * 0.28;
      }

      if (s.mood === 'wave') {
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 2.25 + Math.sin(elapsed * 9) * 0.22, 8, dt);
        rig.rightForearm.rotation.z = THREE.MathUtils.damp(rig.rightForearm.rotation.z, 0.35 + Math.sin(elapsed * 9) * 0.38, 10, dt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.18, 6, dt);
        rig.leftForearm.rotation.z = THREE.MathUtils.damp(rig.leftForearm.rotation.z, 0.1, 6, dt);
      } else if (s.mood === 'celebrate') {
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -2.5 + Math.sin(elapsed * 10) * 0.18, 8, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 2.5 - Math.sin(elapsed * 10) * 0.18, 8, dt);
        rig.leftForearm.rotation.z = THREE.MathUtils.damp(rig.leftForearm.rotation.z, -0.2, 8, dt);
        rig.rightForearm.rotation.z = THREE.MathUtils.damp(rig.rightForearm.rotation.z, 0.2, 8, dt);
      } else if (s.mood === 'thinking') {
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 1.05, 6, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -1.1, 6, dt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.24, 6, dt);
      } else if (s.mood === 'alert') {
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.9 + Math.sin(elapsed * 14) * 0.14, 10, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.9 - Math.sin(elapsed * 14) * 0.14, 10, dt);
      } else {
        const idleSwing = Math.sin(elapsed * 1.9) * 0.08;
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, -0.14 - idleSwing, 5, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0.14 + idleSwing, 5, dt);
        rig.leftForearm.rotation.z = THREE.MathUtils.damp(rig.leftForearm.rotation.z, 0.04, 5, dt);
        rig.rightForearm.rotation.z = THREE.MathUtils.damp(rig.rightForearm.rotation.z, -0.04, 5, dt);
        rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, -0.14, 5, dt);
      }

      const glowScale = 1 + Math.sin(elapsed * 7) * 0.05;
      rig.thrusterRing.scale.setScalar(glowScale);

      if (now - lastFaceDraw > 32 || _isSoftwareGl) {
        lastFaceDraw = now;
        rig.drawFace({
          mood: s.mood,
          time: elapsed,
          blink: blinkAmount,
          lookX: curLookX,
          lookY: curLookY,
          accent: s.customAccent || FINISH_PALETTES[s.finish].accent,
        });
      }

      renderer.render(scene, camera);

      if (_isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearInterval(waypointTimer);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      container.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      rigRef.current?.dispose();
      envTex.dispose();
      renderer.dispose();
      rigRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  if (webglFailed) {
    return (
      <div className={`flex flex-col items-center justify-center p-6 text-center ${className}`}>
        <svg viewBox="0 0 160 160" className="w-40 h-40 drop-shadow-sm" aria-label="3D buddy preview fallback">
          <rect x="34" y="34" width="92" height="62" rx="18" fill="#e8edf3" stroke="#94a3b8" strokeWidth="3" />
          <rect x="46" y="46" width="68" height="38" rx="10" fill="#0f172a" />
          <rect x="58" y="58" width="16" height="16" rx="6" fill="#38bdf8" />
          <rect x="86" y="58" width="16" height="16" rx="6" fill="#38bdf8" />
          <rect x="48" y="102" width="64" height="40" rx="14" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="80" cy="122" r="7" fill="#38bdf8" />
        </svg>
        <p className="mt-2 text-xs text-slate-500">WebGL unavailable — showing 2D preview</p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`${className} ${mode === 'studio' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
      aria-label="Interactive 3D character buddy"
    />
  );
}
