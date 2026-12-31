import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AvatarLoader } from "../engine/AvatarLoader";
import { AvatarRig } from "../engine/AvatarRig";
import { MotionPlayer } from "../engine/MotionPlayer";
import type { PlaybackStatus } from "../engine/types";

interface AvatarViewerProps {
  onReady: (rig: AvatarRig | null, player: MotionPlayer | null, canvas: HTMLCanvasElement | null) => void;
  onPlaybackStatus: (status: PlaybackStatus) => void;
}

interface ViewerRuntime {
  scene: THREE.Scene;
  rig: AvatarRig;
  player: MotionPlayer;
}

export default function AvatarViewer({ onReady, onPlaybackStatus }: AvatarViewerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<ViewerRuntime | null>(null);
  const onReadyRef = useRef(onReady);
  const onStatusRef = useRef(onPlaybackStatus);
  const [error, setError] = useState("");
  const [avatarName, setAvatarName] = useState("Procedural avatar");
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
    camera.position.set(0, 1.65, 2.8);
    camera.lookAt(0, 1.55, 0);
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
    controls.target.set(0, 1.55, 0);
    controls.enableDamping = true;
    controls.minDistance = 2.5;
    controls.maxDistance = 8;
    controls.maxPolarAngle = Math.PI * 0.48;

    const initialRig = AvatarRig.createProcedural();
    const initialPlayer = new MotionPlayer(initialRig);
    scene.add(initialRig.root);
    runtimeRef.current = { scene, rig: initialRig, player: initialPlayer };
    onReadyRef.current(initialRig, initialPlayer, renderer.domElement);

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.position.z = camera.aspect < 0.8 ? 3.5 : 2.8;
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
      onReadyRef.current(null, null, null);
      renderer.domElement.remove();
    };
  }, []);

  async function importAvatar(file: File) {
    const runtime = runtimeRef.current;
    if (!runtime) {
      setError("The 3D viewer is not ready.");
      return;
    }
    setError("");
    try {
      const root = await AvatarLoader.loadFromFile(file);
      const rig = AvatarRig.fromObject(root);
      runtime.scene.remove(runtime.rig.root);
      runtime.scene.add(rig.root);
      const player = new MotionPlayer(rig);
      runtimeRef.current = { ...runtime, rig, player };
      const canvas = hostRef.current?.querySelector("canvas") ?? null;
      if (!canvas) throw new Error("Avatar canvas is unavailable.");
      onReadyRef.current(rig, player, canvas);
      setAvatarName(file.name);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load this GLB avatar.");
    }
  }

  return (
    <section aria-label="3D avatar viewer" className="viewer-panel">
      <div className="viewer-toolbar">
        <span className="avatar-name">{avatarName}</span>
        <label className="file-picker">
          Import compatible GLB
          <input
            accept=".glb,model/gltf-binary"
            aria-label="Import compatible GLB avatar"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void importAvatar(file);
              event.currentTarget.value = "";
            }}
            type="file"
          />
        </label>
      </div>
      <div className="avatar-canvas-host" ref={hostRef} />
      <p className="viewer-hint">Drag to rotate · Scroll to zoom · GLB imports require the documented rig joint names</p>
      {error && <p className="error-message" role="alert">{error}</p>}
    </section>
  );
}
