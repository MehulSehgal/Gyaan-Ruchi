import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import type { PlaybackStatus } from "../engine/types";

interface AvatarViewerProps {
  onReady: (rig: AvatarRig | null, player: MotionPlayer | null) => void;
  onPlaybackStatus: (status: PlaybackStatus) => void;
}

interface ViewerRuntime {
  scene: THREE.Scene;
  rig: AvatarRig;
  player: MotionPlayer;
  resetView: () => void;
}

export default function AvatarViewer({ onReady, onPlaybackStatus }: AvatarViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ViewerRuntime | null>(null);
  const onReadyRef = useRef(onReady);
  const onStatusRef = useRef(onPlaybackStatus);
  const [error, setError] = useState("");
  onReadyRef.current = onReady;
  onStatusRef.current = onPlaybackStatus;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (rendererError) {
      setError(rendererError instanceof Error ? rendererError.message : "WebGL is unavailable.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor("#eaf3ee", 1);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#eaf3ee");
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 1.44, 3.85);
    camera.lookAt(0, 1.4, 0);
    scene.add(new THREE.HemisphereLight("#e9f4ff", "#9ca8ba", 2.1));
    const keyLight = new THREE.DirectionalLight("#fff2d8", 3.2);
    keyLight.position.set(-3, 5, 4);
    keyLight.castShadow = true;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight("#d6ecff", 1.5);
    fillLight.position.set(3, 2, -2);
    scene.add(fillLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 48),
      new THREE.MeshStandardMaterial({ color: "#dcebe2", roughness: 0.88 }),
    );
    floor.name = "avatarGround";
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.enableDamping = true;
    controls.minDistance = 2.4;
    controls.maxDistance = 8;
    controls.maxPolarAngle = Math.PI * 0.48;

    const resetView = () => {
      const z = camera.aspect < 0.8 ? 4.8 : 3.85;
      camera.position.set(0, 1.44, z);
      controls.target.set(0, 1.4, 0);
      controls.update();
    };

    const initialRig = AvatarRig.createProcedural();
    const initialPlayer = new MotionPlayer(initialRig);
    scene.add(initialRig.root);
    runtimeRef.current = { scene, rig: initialRig, player: initialPlayer, resetView };
    onReadyRef.current(initialRig, initialPlayer);

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.position.z = camera.aspect < 0.8 ? 4.8 : 3.85;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let lastStatus = initialPlayer.getPlaybackStatus();
    let animationFrame = 0;
    const animate = (time: number) => {
      const runtime = runtimeRef.current;
      if (runtime) {
        runtime.player.update(time);
        const status = runtime.player.getPlaybackStatus();
        if (status !== lastStatus) {
          lastStatus = status;
          onStatusRef.current(status);
        }
      }
      controls.update();
      renderer.render(scene, camera);
      animationFrame = window.requestAnimationFrame(animate);
    };
    animationFrame = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      runtimeRef.current = null;
      onReadyRef.current(null, null);
      renderer.domElement.remove();
    };
  }, []);

  return (
    <section aria-label="3D avatar viewer" className="viewer-panel">
      <div className="viewer-toolbar">
        <span className="avatar-name">Waist-up view</span>
        <button
          className="secondary-button"
          onClick={() => runtimeRef.current?.resetView()}
          type="button"
        >
          Front view
        </button>
      </div>
      <div className="avatar-canvas-host" ref={hostRef} />
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  );
}
