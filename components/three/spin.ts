import { THREE, clamp, loadModel, makeShadow, makeStage } from "./kit";

/** One object on a turning stand, for the product page. */
export async function createSpin(canvas: HTMLCanvasElement, name: string) {
  const stage = makeStage(canvas, 26, 9);
  const model = await loadModel(name, stage.scene.environment).catch((e) => { stage.dispose(); throw e; });
  const holder = new THREE.Group();
  const shadow = makeShadow();
  holder.add(model);
  stage.scene.add(holder, shadow);
  let speed = 5, turn = -2.4, tilt = 0.1;

  return {
    render(dt: number) {
      const s = Math.min(stage.view.w, stage.view.h) * 0.72;
      turn += (speed + 0.25) * dt;
      speed *= Math.exp(-dt * 2.4);
      holder.scale.setScalar(s);
      holder.rotation.set(tilt, turn, 0);
      shadow.position.y = -s * 0.5 - 0.12;
      shadow.scale.set(s, s * 0.5, 1);
      stage.renderer.render(stage.scene, stage.camera);
    },
    drag(dx: number, dy: number, dt: number) {
      const step = (dx / canvas.clientWidth) * 6;
      turn += step;
      speed = clamp(step / Math.max(dt, 0.008), -10, 10);
      tilt = clamp(tilt + dy * 0.004, -0.5, 0.8);
    },
    resize: stage.resize,
    dispose: stage.dispose,
  };
}
export type Spin = Awaited<ReturnType<typeof createSpin>>;
