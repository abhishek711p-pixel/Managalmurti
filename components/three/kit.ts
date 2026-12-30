import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export { THREE };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function makeStage(canvas: HTMLCanvasElement, fov = 28, distance = 11) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.75;
  room.dispose();
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6);
  key.position.set(-4, 6, 6);
  const rim = new THREE.DirectionalLight(0xffffff, 1.8);
  rim.position.set(5, 2, -5);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 60);
  camera.position.z = distance;

  const view = { w: 1, h: 1 };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 800 ? 1.75 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.h = 2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    view.w = view.h * camera.aspect;
  };
  resize();

  const dispose = () => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of m.material ? [m.material].flat() : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    env.dispose();
    renderer.dispose();
  };
  return { renderer, scene, camera, view, resize, dispose };
}

/* Metal needs more light around it than cloth or plastic does. */
const SHINE: Record<string, number> = { bucket: 3.4, elephant: 1.9 };

/** Loads public/models/<name>.glb, centred, with its longest side scaled to 1. */
export async function loadModel(name: string, env: THREE.Texture | null) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/${name}.glb`);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const s = 1 / Math.max(size.x, size.y, size.z);
  gltf.scene.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-s));
  gltf.scene.scale.setScalar(s);
  gltf.scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.isMeshStandardMaterial && SHINE[name]) { m.envMap = env; m.envMapIntensity = SHINE[name]; m.roughness *= 0.9; }
  });
  const group = new THREE.Group();
  group.add(gltf.scene);
  return group;
}

/** Soft round shadow that sits under a floating object. */
export function makeShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,.55)");
  grad.addColorStop(0.5, "rgba(0,0,0,.2)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  mesh.rotation.x = -Math.PI / 2 + 0.25;
  mesh.renderOrder = -1;
  return mesh;
}
