import * as T from "three";
import { car, canvasMap } from "./world";
import { tokens, block } from "./district.mjs";
import { rainfall } from "./effects";
export function roam(canvas, high, preview = false) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(65, 1, 0.08, 2200);
  const renderer = new T.WebGLRenderer({ canvas, antialias: high });
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.45 : 1));
  scene.fog = new T.FogExp2(0xffab92, 0.0024);
  scene.background = new T.Color(0xffb399);
  const sky = new T.Mesh(
    new T.SphereGeometry(1600, 40, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;void main(){vec3 v=normalize(dir);float d=distance(v,normalize(vec3(.22,.19,-1.)));vec3 c=mix(vec3(1.,.33,.2),vec3(.06,.083,.38),smoothstep(.02,.55,v.y));gl_FragColor=vec4(c+vec3(1.,.64,.22)*(.036/(d+.02)+1.-smoothstep(.084,.086,d)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  const sun = new T.DirectionalLight(0xffbd98, 2.3);
  sun.position.set(20, 36, -40);
  scene.add(sky, sun, new T.HemisphereLight(0xeef4ff, 0xac8abc, 1.56));
  let seed = 44;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches = new Map(),
    cube = new T.BoxGeometry();
  function add(key, x, y, z, w, h, l) {
    const batch = batches.get(key) || [];
    batch.push(new T.Matrix4().makeScale(w, h, l).setPosition(x, y, z));
    batches.set(key, batch);
  }
  const windows = ["#2a4564", "#673755", "#344165", "#40446a"].map((color) => {
    const tex = canvasMap(256, 512, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 256, 512);
      for (let a = 0; a < 256; a += 16)
        for (let b = 0; b < 512; b += 18) {
          c.fillStyle =
            rand() > 0.7 ? "#ffd598" : rand() > 0.55 ? "#161f39" : "#667aab";
          c.fillRect(a + 2, b + 2, 12, 13);
        }
    });
    return new T.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0x666080,
    });
  });
  const asphalt = canvasMap(512, 512, (c) => {
    c.fillStyle = "#353b49";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 53000; i++) {
      c.fillStyle = rand() > 0.5 ? "#05071835" : "#b6c8eb24";
      c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 2);
    }
    c.strokeStyle = "#12182165";
    c.lineWidth = 2;
    c.strokeRect(0, 0, 512, 512);
  });
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping;
  asphalt.repeat.set(130, 130);
  asphalt.anisotropy = 8;
  const ground = new T.Mesh(
    new T.PlaneGeometry(1640, 1640),
    new T.MeshStandardMaterial({ map: asphalt }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (const radius of [30, 31, 69, 71, 110, 111, 137]) {
    const circle = new T.Mesh(
      new T.RingGeometry(radius, radius + 0.36, 160),
      new T.MeshBasicMaterial({
        color: radius % 2 ? 0xdfc88a : 0xe3e4ff,
        side: T.DoubleSide,
      }),
    );
    circle.rotation.x = -Math.PI / 2;
    circle.position.y = 0.025;
    scene.add(circle);
  }
  for (let i = 0; i < 40; i++) {
    const r = rand() * 70 + 24;
    const skid = new T.Mesh(
      new T.RingGeometry(r, r + 0.35, 60, 1, rand() * 6.28, rand() * 3.1 + 0.3),
      new T.MeshBasicMaterial({
        color: 0x181822,
        opacity: 0.45,
        transparent: true,
      }),
    );
    skid.rotation.x = -Math.PI / 2;
    skid.position.set(rand() * 48 - 24, 0.019, rand() * 48 - 24);
    scene.add(skid);
  }
  for (let i = -140; i < 150; i += 8) {
    add(0xf5e1af, 0, 0.02, i, 0.22, 0.02, 3);
    add(0xf5e1af, i, 0.02, 0, 3, 0.02, 0.22);
  }
  add(0x155478, 0, -2, 0, 3600, 0.2, 3600);
  for (let i = -5; i <= 5; i++) {
    const n = i * block;
    for (let j = -810; j < 810; j += 10) {
      if (Math.hypot(j, n) < 150 || Math.abs(j % block) < 16) continue;
      add(0xffdb80, n, 0.015, j, 0.24, 0.03, 4.8);
      add(0xffdb80, j, 0.015, n, 4.8, 0.03, 0.24);
    }
    for (const s of [-1, 1]) {
      add(0xffb166, s * 819, 0.76, n, 1, 1.5, 160);
      add(0xffb166, n, 0.76, s * 819, 160, 1.5, 1);
    }
  }
  for (let i = -5; i < 5; i++)
    for (let j = -5; j < 5; j++) {
      const x = block * (i + 0.5),
        z = block * (j + 0.5);
      if (Math.hypot(x, z) < 149) continue;
      add(0x9993a1, x, 0.15, z, 122, 0.3, 122);
      for (const side of [-1, 1]) {
        add(0xeae6ee, x + side * 64, 0.021, z, 0.25, 0.035, 122);
        add(0xeae6ee, x, 0.021, z + side * 64, 122, 0.035, 0.25);
        for (const end of [-1, 1]) {
          add(0x29394a, x + side * 59, 4, z + end * 59, 0.35, 8, 0.35);
          add(0xffedbb, x + side * 59, 8, z + end * 59, 1, 0.7, 1);
        }
      }
      const park = rand() < 0.23;
      if (park) add(0x3a7859, x, 0.37, z, 116, 0.22, 116);
      for (let a of [-1, 1])
        for (let b of [-1, 1]) {
          const X = x + a * 29,
            Z = z + b * 29,
            h = 14 + rand() * Math.max(10, 152 - Math.hypot(x, z) * 0.155);
          if (park) {
            for (let k = 0; k < 4; k++) {
              const tx = X + rand() * 37 - 18,
                tz = Z + rand() * 37 - 18;
              add(0x603c30, tx, 3, tz, 1, 6, 1);
              add(0x196248, tx, 8, tz, 8, 7, 8);
            }
          } else {
            add(windows[Math.floor(rand() * 4)], X, h / 2, Z, 47, h, 47);
            add(0x202842, X, h + 1, Z, 42, 2, 42);
            add(0xffaa66, X, h, Z, 47.4, 0.62, 47.4);
          }
        }
    }
  for (const [key, matrices] of batches) {
    const m = new T.InstancedMesh(
      cube,
      typeof key === "number" ? new T.MeshLambertMaterial({ color: key }) : key,
      matrices.length,
    );
    matrices.forEach((matrix, i) => m.setMatrixAt(i, matrix));
    scene.add(m);
  }
  const rings = tokens.map(([x, z]) => {
    const group = new T.Group();
    const hoop = new T.Mesh(
      new T.TorusGeometry(4, 0.31, 8, 48),
      new T.MeshBasicMaterial({ color: 0xe3ff29 }),
    );
    const core = new T.Mesh(
      new T.OctahedronGeometry(1.7),
      new T.MeshNormalMaterial(),
    );
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.35, 0.35, 95),
      new T.MeshBasicMaterial({
        color: 0xf5ff84,
        transparent: true,
        opacity: 0.48,
      }),
    );
    beam.position.y = 50;
    group.add(hoop, core, beam);
    group.position.set(x, 4, z);
    scene.add(group);
    return group;
  });
  const rain = rainfall(scene, high);
  let m;
  const models = new Map();
  return {
    draw(ps, p, mode, dt, time, wet) {
      const k = p.paint + "-" + p.car;
      if (m) m.visible = false;
      m = models.get(k);
      if (!m) {
        m = car(p.paint, p.car, false);
        scene.add(m);
        models.set(k, m);
      }
      m.visible = true;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!h || !w) return;
      if (
        cam.aspect !== w / h ||
        canvas.width !== Math.floor(w * renderer.getPixelRatio())
      ) {
        renderer.setSize(w, h, false);
        cam.aspect = w / h;
      }
      m.position.set(p.x, 0.01, p.z);
      m.rotation.y = -p.a;
      m.userData.flames.forEach((f) => (f.visible = p.boost));
      m.userData.spokes.forEach((f) => (f.rotation.x = -p.d / 0.38));
      rings.forEach((ring, i) => {
        ring.visible = !(p.collected & (1 << i));
        ring.rotation.y = time * 1.65;
        ring.children[1].rotation.x = time * 1.95;
      });
      const forward = new T.Vector3(Math.sin(p.a), 0, -Math.cos(p.a));
      let distance = mode === 2 ? 8 : mode === 1 ? 0.55 : -8;
      cam.position.copy(m.position).addScaledVector(forward, distance);
      ground.material.roughness = 1 - 0.61 * wet;
      cam.position.y = mode === 1 ? 1.52 : 3.45;
      cam.lookAt(
        m.position
          .clone()
          .addScaledVector(forward, mode === 2 ? -15 : 18)
          .setY(1),
      );
      cam.fov = 65 + Math.abs(p.v) * 0.11 + (p.boost ? 10 : 0);
      if (preview) {
        cam.position.set(-2.5, 1.67, cam.aspect < 1 ? 9 : 6.65);
        cam.lookAt(
          cam.aspect < 1 ? 1.8 : 0.53,
          cam.aspect < 1 ? -0.35 : 1.1,
          0,
        );
        cam.fov = 39;
      }
      cam.updateProjectionMatrix();
      sky.position.copy(cam.position);
      rain(cam, wet, dt);
      renderer.render(scene, cam);
    },
    dispose() {
      scene.traverse((m) => {
        m.geometry?.dispose();
        m.material?.map?.dispose();
        m.material?.dispose();
        if (m.isInstancedMesh) m.dispose();
      });
      renderer.dispose();
    },
  };
}
