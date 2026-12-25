import * as T from "three";
export function downtown(scene, tr, rand, canvasMap, high) {
  const cube = new T.BoxGeometry(),
    batches = new Map();
  const cyan = 0x33eeff,
    pink = 0xff296d;
  function box(material, d, x, h, w, height, depth) {
    const entry = batches.get(material) || [];
    const m = new T.Object3D(),
      t = tr.frame(d).t;
    m.position.copy(tr.point(d, x, h));
    m.rotation.y = Math.atan2(-t.x, -t.z);
    m.scale.set(w, height, depth);
    m.updateMatrix();
    entry.push(m.matrix);
    batches.set(material, entry);
  }
  const neon = [cyan, pink, 0xffce67, 0xa381ff, 0xf7ffff].map(
    (color) => new T.MeshBasicMaterial({ color }),
  );
  const steel = new T.MeshBasicMaterial({ color: 0x171932 });
  const fronts = ["#46beff", "#ffa768", "#ad93ff", "#47f6d8", "#ed658a"].map(
    (color, index) => {
      const tex = canvasMap(256, 512, (c) => {
        c.fillStyle = ["#151e3c", "#181c32", "#241d3c", "#112039", "#231b32"][
          index
        ];
        c.fillRect(0, 0, 256, 512);
        for (let row = 0; row < 36; row++) {
          const on = rand() > 0.35;
          for (let col = 0; col < 14; col++) {
            c.fillStyle = rand() > 0.9 ? "#fff7cb" : color;
            c.globalAlpha = on && rand() > 0.43 ? 0.28 + rand() * 0.67 : 0.07;
            c.fillRect(7 + col * 17.4, 7 + row * 14, index === 2 ? 16 : 12, 8);
          }
        }
        c.globalAlpha = 1;
        c.fillStyle = color;
        c.fillRect(2, 0, 2, 512);
        c.fillRect(0, 0, 256, 3);
        const shade = c.createLinearGradient(0, 0, 0, 512);
        shade.addColorStop(0, "#090a2000");
        shade.addColorStop(0.96, "#04091c95");
        c.fillStyle = shade;
        c.fillRect(0, 0, 256, 512);
      });
      tex.anisotropy = 4;
      return new T.MeshBasicMaterial({ map: tex });
    },
  );
  for (let s of [-1, 1]) {
    for (let d = 0; d < tr.length; d += 36) {
      const x = s * (30 + rand() * 5),
        h = 17 + rand() * 68,
        idx = Math.floor(rand() * 5);
      box(fronts[idx], d, x, h / 2 - 1, 22, h + 2, 28);
      box(neon[idx], d, x, h, 22.5, 0.42, 28.5);
      box(steel, d, x, h + 1.6, 13, 3, 15);
      if (high) {
        box(
          fronts[(idx + 2) % 5],
          d + 14,
          s * 72,
          h * 0.9 - 3,
          32,
          h * 1.8 + 5,
          34,
        );
        box(neon[(idx + 1) % 5], d + 14, s * 72, h * 1.8, 32.5, 0.65, 34.5);
      }
      box(steel, d, s * 13, 4.5, 0.23, 9, 0.23);
      box(neon[s > 0 ? 0 : 1], d, s * 12.85, 5, 0.12, 6.7, 0.25);
      box(steel, d, s * 10.5, 9, 5.3, 0.18, 0.28);
      box(neon[4], d, s * 9, 8.86, 2.4, 0.16, 0.28);
    }
  }
  // Elevated rail crossings and bands of light over the carriageway.
  for (let d = 195; d < tr.length - 60; d += 450) {
    box(steel, d, 0, 10, 74, 3, 14);
    for (const side of [-1, 1]) {
      box(steel, d, side * 15, 5, 2, 10, 5);
      box(neon[side === 1 ? 0 : 1], d + 7.1 * side, 0, 9.7, 74, 0.35, 0.15);
    }
    for (let i = -5; i <= 5; i += 2)
      box(neon[i % 4 === 1 ? 1 : 0], d + i, 0, 8.45, 27, 0.12, 0.24);
  }
  for (const [mat, matrices] of batches) {
    const mesh = new T.InstancedMesh(cube, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
}
