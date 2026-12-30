import { THREE, clamp, ease, loadModel, makeShadow, makeStage, mix } from "./kit";

/*
  The homepage scene. One number drives everything:
  p = 0 is the opening ring, p = 1, 2, 3, 4 are the four categories.
*/
const REST = [-0.25, 0.45, -0.35, -0.5]; // the angle each object faces when its category is open

export type Show = ReturnType<typeof createShow>;

export function createShow(canvas: HTMLCanvasElement, models: string[]) {
  const stage = makeStage(canvas);
  const { scene, camera, view, renderer } = stage;
  let dead = false;

  const items = models.map((name, i) => {
    const outer = new THREE.Group();
    const shadow = makeShadow();
    outer.visible = shadow.visible = false;
    scene.add(outer, shadow);
    const item = { outer, shadow, born: -1, turn: 0, speed: 0 };
    loadModel(name, scene.environment).then((m) => { if (!dead) { outer.add(m); item.born = -2 - i; } }).catch((e) => console.error(`Model ${name} did not load`, e));
    return item;
  });
  const ring = { turn: 0, speed: 0 };

  /* Clothing: a length of striped cloth that winds around the kurta. */
  const cloth = (() => {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#f4b41a"; g.fillRect(0, 0, 16, 128);
    g.fillStyle = "#fff3d6"; [14, 30, 92, 108].forEach((y) => g.fillRect(0, y, 16, 7));
    g.fillStyle = "#0b7a75"; g.fillRect(0, 52, 16, 24);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 180, 5), new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const uv = mesh.geometry.attributes.uv as THREE.BufferAttribute;
    const move = (k: number, t: number) => {
      mesh.visible = k > 0.002;
      if (!mesh.visible) return;
      const span = view.w + 5;
      for (let n = 0; n < pos.count; n++) {
        const u = uv.getX(n), v = uv.getY(n) - 0.5;
        const a = u * Math.PI * 4 + t * 0.35;
        const near = Math.exp(-(((u - 0.5) * 5) ** 2));
        const twist = Math.sin(a * 0.5 + t * 0.3) * 0.9;
        pos.setXYZ(n,
          (u - 0.5) * span - (1 - k) * span * 1.1,
          Math.sin(a) * 0.5 + Math.sin(u * 9 - t * 1.2) * 0.1 + v * 0.7 * Math.cos(twist) + (view.w < view.h ? 0.7 : 0.45),
          mix(Math.cos(a) * 0.9, 1.35, near) + v * 0.7 * Math.sin(twist));
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    };
    scene.add(mesh);
    return move;
  })();

  const dummy = new THREE.Object3D();
  const rnd = (n: number, s: number) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

  /* Home care: soap bubbles rising out of the bucket. */
  const bubbles = (() => {
    const count = 34;
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, roughness: 0.02, metalness: 0.1, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, depthWrite: false }), count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return (k: number, t: number) => {
      mesh.visible = k > 0.002;
      if (!mesh.visible) return;
      for (let i = 0; i < count; i++) {
        const life = (t * mix(0.05, 0.11, rnd(i, 1)) + rnd(i, 2)) % 1;
        const spread = ease(0, 0.6, life);
        dummy.position.set((rnd(i, 3) - 0.5) * mix(1.4, view.w * 0.95, spread) + Math.sin(t + i) * 0.12, mix(0.2, view.h * 0.62, life), (rnd(i, 4) - 0.5) * 3.4);
        dummy.scale.setScalar(k * mix(0.06, 0.34, rnd(i, 5) ** 2) * ease(0, 0.08, life) * (1 - ease(0.93, 1, life)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  })();

  /* Gifts: marigold petals falling. */
  const petals = (() => {
    const count = 90;
    const geo = new THREE.PlaneGeometry(0.2, 0.3, 4, 6);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let n = 0; n < pos.count; n++) {
      const y = pos.getY(n) / 0.15, x = pos.getX(n);
      pos.setX(n, x * (1 - 0.55 * Math.max(0, -y)) * (1 - 0.35 * y * y));
      pos.setZ(n, x * x * 5 + y * y * 0.045);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), count);
    const tints = ["#ffb300", "#ff8a00", "#ffd34d", "#ff6a00"].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) mesh.setColorAt(i, tints[i % tints.length]);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return (k: number, t: number) => {
      mesh.visible = k > 0.002;
      if (!mesh.visible) return;
      for (let i = 0; i < count; i++) {
        const life = (t * mix(0.06, 0.13, rnd(i, 1)) + rnd(i, 2)) % 1;
        dummy.position.set((rnd(i, 3) - 0.5) * view.w * 1.15 + Math.sin(t * 0.9 + i) * 0.35, mix(view.h * 0.62, -view.h * 0.62, life), (rnd(i, 4) - 0.5) * 5);
        dummy.rotation.set(t * mix(0.6, 1.8, rnd(i, 5)) + i, t * 0.7 + i * 2, i);
        /* petals at the sides stop above the text */
        const clear = view.w > view.h && Math.abs(dummy.position.x) < view.w * 0.17 ? 1 : ease(-view.h * 0.16, -view.h * 0.04, dummy.position.y);
        dummy.scale.setScalar(k * clear * Math.min(1, view.w / 5) * mix(0.7, 1.5, rnd(i, 6)));
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  })();

  /* Electronics: sound waves leaving the headphones. */
  const waves = (() => {
    const rings = Array.from({ length: 6 }, (_, i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 10, 120), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf4b41a : 0xff7a9c, transparent: true, depthWrite: false, toneMapped: false }));
      scene.add(m);
      return m;
    });
    return (k: number, t: number, y: number) => rings.forEach((m, i) => {
      m.visible = k > 0.002;
      const life = (t * 0.16 + i / rings.length) % 1;
      const beat = 1 + 0.05 * Math.sin(t * 9) * (1 - life);
      m.position.set(0, y, -1.2);
      m.scale.set(mix(0.9, 4.6, life) * beat * k, mix(0.9, 4.6, life) * beat * k, 1 + life * 4);
      m.rotation.y = Math.sin(t * 0.4 + i * 0.3) * 0.35;
      m.material.opacity = k * Math.sin(life * Math.PI) * 0.9;
    });
  })();

  let t = 0;
  const look = { x: 0, y: 0 };

  function render(p: number, dt: number, pointer: { x: number; y: number }) {
    t += dt;
    const phone = view.w < view.h;
    const big = phone ? Math.min(view.w * 0.92, view.h * 0.42) : Math.min(view.h * 0.6, view.w * 0.42);
    const homeY = phone ? view.h * 0.1 : view.h * 0.055;
    const out = view.h / 2 + big;

    look.x += (pointer.x - look.x) * Math.min(1, dt * 4);
    look.y += (pointer.y - look.y) * Math.min(1, dt * 4);
    camera.position.x = look.x * 0.7;
    camera.position.y = -look.y * 0.4;
    camera.lookAt(0, 0, 0);

    ring.turn += (ring.speed + 0.28) * dt;
    ring.speed *= Math.exp(-dt * 2.2);
    const open = ease(0.08, 0.7, p);

    items.forEach((it, i) => {
      if (it.born < -1) it.born = t + (-2 - it.born) * 0.12;
      if (it.born < 0) return;
      const focus = i + 1, d = p - focus;
      const pop = clamp((t - it.born) / 0.9);
      const spring = pop >= 1 ? 1 : 1 - Math.cos(pop * 10) * Math.exp(-pop * 6);

      /* place in the opening ring */
      const a = ring.turn + (i / items.length) * Math.PI * 2;
      const rx = phone ? view.w * 0.27 : Math.min(view.w * 0.23, 3);
      const hx = Math.sin(a) * rx, hz = Math.cos(a) * 1.7;
      const hy = homeY + (phone ? 0 : 0.12) - Math.cos(a) * (phone ? 0.62 : 0.24) + Math.sin(t * 1.1 + i * 1.7) * 0.07;
      const hs = big * (phone ? 0.52 : 0.58);

      /* place while its category is open */
      const enter = i === 0 ? open : ease(-0.84, -0.26, d);
      const leave = i === items.length - 1 ? 0 : ease(0.22, 0.72, d);
      const side = i % 2 ? 1 : -1;
      const fx = (1 - enter) * side * 1.6 - leave * side * 1.6;
      const fy = homeY - (1 - enter) * out * 1.15 + leave * out * 1.15 + Math.sin(t * 1.3) * 0.05;

      const inRing = i === 0 ? 1 - open : 1 - ease(0.05, 0.6, p);
      const x = i === 0 ? mix(hx, 0, open) - leave * side * 1.6 : inRing > 0 ? hx * (1 + (1 - inRing) * 0.6) : fx;
      const y = i === 0 ? mix(hy, homeY, open) + leave * out * 1.15 : inRing > 0 ? hy - (1 - inRing) * out * 1.5 : fy;
      const z = i === 0 ? mix(hz, 0, open) : inRing > 0 ? hz : 0;
      const s = i === 0 ? mix(hs, big, open) : inRing > 0 ? hs : big * mix(0.8, 1, enter);

      it.turn += it.speed * dt;
      it.speed *= Math.exp(-dt * 2.4);
      const own = i === 0 ? open : inRing > 0 ? 0 : 1;
      if (!own) it.turn *= Math.exp(-dt * 3);
      it.outer.visible = y > -out * 1.1 && y < out * 1.1;
      it.outer.position.set(x, y, z);
      it.outer.scale.setScalar(s * spring);
      it.outer.rotation.set(0.1 + (1 - enter) * own * 0.7 - leave * 0.7, REST[i] + own * (d * 2.4 + it.turn) + (1 - own) * (Math.sin(a) * 0.7 + Math.sin(t * 0.6 + i) * 0.15), own * d * 0.25);

      it.shadow.visible = it.outer.visible;
      const lift = clamp(Math.abs(y - homeY) / out);
      it.shadow.position.set(x, y - s * 0.5 - 0.22, z);
      it.shadow.scale.set(s * 0.95, s * 0.5, 1);
      (it.shadow.material as THREE.MeshBasicMaterial).opacity = (1 - lift) * 0.8 * pop;
    });

    const win = (c: number, last = false) => ease(c - 0.6, c - 0.1, p) * (last ? 1 : 1 - ease(c + 0.15, c + 0.55, p));
    cloth(win(1), t);
    bubbles(win(2), t);
    petals(win(3), t);
    waves(win(4, true), t, homeY);
    renderer.render(scene, camera);
  }

  /** Turn the ring or the open object by a drag, in pixels. */
  function drag(p: number, dx: number, dt: number) {
    const target = p < 0.45 ? ring : items[clamp(Math.round(p), 1, items.length) - 1];
    const step = (dx / canvas.clientWidth) * (p < 0.45 ? 3.4 : 7);
    target.turn += step;
    target.speed = clamp(step / Math.max(dt, 0.008), -9, 9);
  }

  return { render, drag, resize: stage.resize, dispose: () => { dead = true; stage.dispose(); } };
}
