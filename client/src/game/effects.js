import * as T from "three";
export function rainfall(scene, high) {
  const n = high ? 1450 : 480,
    points = new Float32Array(n * 6);
  const geom = new T.BufferGeometry(),
    attr = new T.BufferAttribute(points, 3);
  geom.setAttribute("position", attr);
  const lines = new T.LineSegments(
    geom,
    new T.LineBasicMaterial({
      transparent: true,
      opacity: 0.36,
      color: 0xc3e4ff,
      depthWrite: false,
    }),
  );
  lines.frustumCulled = false;
  scene.add(lines);
  for (let i = 0; i < points.length; i += 6) {
    points[i] = Math.random() * 52 - 26;
    points[i + 1] = Math.random() * 28 - 9;
    points[i + 2] = Math.random() * 52 - 26;
  }
  const density = scene.fog.density;
  return (camera, wet, dt) => {
    scene.fog.density = density + wet * 0.0028;
    lines.visible = wet > 0.01;
    if (!lines.visible) return;
    lines.position.copy(camera.position);
    lines.material.opacity = wet * 0.4;
    for (let i = 0; i < points.length; i += 6) {
      points[i + 1] -= dt * 31;
      if (points[i + 1] < -9) points[i + 1] += 28;
      points[i + 3] = points[i] + 0.12;
      points[i + 4] = points[i + 1] - 0.93;
      points[i + 5] = points[i + 2] + 0.04;
    }
    attr.needsUpdate = true;
  };
}
export function aircraft(scene) {
  const g = new T.Group();
  scene.add(g);
  function part(geom, c, x, y, z, unlit = false) {
    const obj = new T.Mesh(
      geom,
      unlit
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, metalness: 0.28 }),
    );
    obj.position.set(x, y, z);
    g.add(obj);
    return obj;
  }
  const box = (w, h, d, c, ...p) => part(new T.BoxGeometry(w, h, d), c, ...p);
  const dark = 0x192333,
    white = 0xd3dfea;
  part(new T.SphereGeometry(1, 20, 16), white, 0, 0, 0).scale.set(
    1.33,
    1.26,
    2.85,
  );
  part(new T.SphereGeometry(1, 20, 16), 0x162a45, 0, 0.18, -0.89).scale.set(
    1.32,
    1.14,
    2.16,
  );
  box(1.2, 0.65, 2.4, dark, 0, 1.2, 0.5);
  box(0.18, 1, 0.18, dark, 0, 1.6, 0);
  const rotor = box(13, 0.065, 0.23, dark, 0, 2.08, 0);
  const cross = box(0.23, 0.065, 13, dark, 0, 2.08, 0);
  box(0.48, 0.48, 6.2, white, 0, 0.38, 4.75).rotation.x = -0.11;
  box(0.2, 2.2, 1, dark, 0, 1.22, 7.5).rotation.x = 0.32;
  const tail = box(0.12, 2.45, 0.2, dark, 0.2, 1.28, 7.48);
  for (const s of [-1, 1]) {
    box(0.15, 0.14, 4, dark, s, -1.49, 0.1);
    for (const z of [-0.9, 1]) box(0.1, 1, 0.1, dark, s * 0.92, -1.1, z);
    box(0.15, 0.5, 1.74, 0x1056af, s * 1.25, 0, 0.36);
  }
  const lamp = part(new T.SphereGeometry(0.21), 0xff2533, 0, 2.39, 7.85, true);
  const beam = part(
    new T.ConeGeometry(4, 1, 24, 1, true),
    0xd6f3ff,
    0,
    0,
    0,
    true,
  );
  Object.assign(beam.material, {
    transparent: true,
    opacity: 0.115,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  const spot = part(new T.CircleGeometry(4, 32), 0xebfaff, 0, 0, 0, true);
  Object.assign(spot.material, {
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  scene.attach(beam);
  scene.attach(spot);
  spot.rotation.x = -Math.PI / 2;
  return (p, tr, time) => {
    g.visible = beam.visible = spot.visible = p.gap !== undefined && time > 1;
    if (!g.visible) return;
    const d = p.d + 49 + 15 * Math.sin(time * 0.47);
    g.position.copy(
      tr.point(d, Math.sin(time * 0.58) * 8, 14 + 2 * Math.sin(time)),
    );
    g.lookAt(tr.point(d - 12, 0, 14));
    g.rotateZ(0.17 * Math.cos(time * 0.58));
    rotor.rotation.y = cross.rotation.y = time * 32;
    tail.rotation.x = time * 53;
    lamp.visible = Math.sin(time * 6) > 0;
    const target = tr.point(
      p.d + 12 + 8 * Math.cos(time),
      Math.sin(time * 0.95) * 6,
      0.08,
    );
    const top = g.position.clone();
    top.y -= 1;
    beam.position.lerpVectors(target, top, 0.5);
    beam.scale.y = target.distanceTo(top);
    beam.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      top.sub(target).normalize(),
    );
    spot.position.copy(target);
  };
}
