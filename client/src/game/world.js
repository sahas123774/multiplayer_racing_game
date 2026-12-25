import { rainfall, aircraft } from "./effects";
import { downtown } from "./city";
import * as T from "three";
import { track, paints } from "./sim.mjs";
const V = T.Vector3,
  pi = Math.PI;
function model(geometry, color, lit = true) {
  const m = new T.Mesh(
    geometry,
    lit
      ? new T.MeshStandardMaterial({ color, roughness: 0.44, metalness: 0.18 })
      : new T.MeshBasicMaterial({ color }),
  );
  return m;
}
function add(group, m, x, y, z) {
  m.position.set(x, y, z);
  group.add(m);
  return m;
}
function box(g, c, x, y, z, w, h, l, lit = true) {
  return add(g, model(new T.BoxGeometry(w, h, l), c, lit), x, y, z);
}
export function car(paint, type, police) {
  const g = new T.Group(),
    c = police ? 0x151927 : paints[paint],
    black = 0x10141b,
    glass = 0x182738;
  // Cross sections along the chassis, from nose to tail
  function shell(rows, col) {
    let pos = [],
      idx = [];
    // Interpolate body stations and use shared normals for curved highlights.
    const profiles = [1, 2, 3, 4].map(
      (k) =>
        new T.CatmullRomCurve3(
          rows.map((row) => new T.Vector3(row[0], row[k], 0)),
        ),
    );
    rows = Array.from({ length: (rows.length - 1) * 4 + 1 }, (_, i) => {
      const u = i / ((rows.length - 1) * 4);
      return [
        profiles[0].getPoint(u).x,
        ...profiles.map((path) => path.getPoint(u).y),
      ];
    });
    rows.forEach(([z, w, b, t, r], i) => {
      const ring = [
        [-w * 0.85, b],
        [-w * 0.97, b + 0.06],
        [-w, b + 0.145],
        [-w, t - 0.16],
        [-w * 0.986, t - 0.085],
        [-(w + r) * 0.5, t - 0.026],
        [-r, t],
        [0, t + 0.015],
        [r, t],
        [(w + r) * 0.5, t - 0.026],
        [w * 0.986, t - 0.085],
        [w, t - 0.16],
        [w, b + 0.145],
        [w * 0.97, b + 0.06],
        [w * 0.85, b],
      ];
      for (let j = 0; j < 15; j++) {
        pos.push(...ring[j], z);
        let a = i * 15 + j,
          n = i * 15 + ((j + 1) % 15);
        if (i) idx.push(a - 15, a, n, n, n - 15, a - 15);
      }
    });
    for (let j = 1; j < 14; j++) {
      let k = rows.length * 15 - 15;
      idx.push(0, j, j + 1, k, k + j + 1, k + j);
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);

    geo.computeVertexNormals();
    const m = model(geo, col);
    m.material.side = T.DoubleSide;
    if (col !== glass) {
      m.material.dispose();
      m.material = new T.MeshPhysicalMaterial({
        color: col,
        side: T.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.14,
      });
    }
    m.material.metalness = col === glass ? 0.68 : 0.39;
    m.material.roughness = col === glass ? 0.105 : 0.22;
    m.material.envMapIntensity = 1.45;
    m.castShadow = true;
    g.add(m);
  }
  shell(
    [
      [-2.26, 0.88, 0.19, 0.53, 0.69],
      [-2.1, 0.965, 0.175, 0.65, 0.717],
      [-1.78, 1, 0.17, 0.756, 0.79],
      [-1.52, 1.01, 0.18, 0.8, 0.81],
      [-0.88, 0.99, 0.18, 0.84, 0.79],
      [-0.12, 0.956, 0.17, 0.817, 0.83],
      [0.46, 0.98, 0.18, 0.85, 0.85],
      [1.28, 1.06, 0.19, 0.96, 0.81],
      [1.93, 1.048, 0.205, 0.946, 0.835],
      [2.13, 1, 0.24, 0.89, 0.87],
    ],
    c,
  );
  shell(
    [
      [-1.08, 0.89, 0.69, 0.86, 0.74],
      [-0.22, 0.78, 0.77, type === 1 ? 1.25 : 1.31, 0.62],
      [type === 1 ? 0.32 : 0.53, 0.76, 0.8, type === 1 ? 1.26 : 1.32, 0.62],
      [1.62, 0.89, 0.81, 0.95, 0.76],
    ],
    glass,
  );
  box(
    g,
    c,
    0,
    type === 1 ? 1.298 : 1.352,
    type === 1 ? 0.055 : 0.17,
    1.29,
    0.045,
    type === 1 ? 0.58 : 0.83,
  );
  for (const side of [-1, 1]) {
    box(g, black, 0.98 * side, 0.51, 0.67, 0.055, 0.29, 0.45).rotation.x =
      -0.32;
    box(g, 0xb0b5c4, 0.989 * side, 0.765, 0.22, 0.026, 0.035, 0.206);
    box(g, c, 0.765 * side, 1.12, 0.72, 0.076, 0.063, 1.01).rotation.x = 0.36;
    box(g, black, 0.817 * side, 1.042, 0.17, 0.052, 0.377, 0.074);
    if (type === 2 && side === 1)
      for (let j = 0; j < 5; j++)
        box(
          g,
          black,
          0,
          1.278 - j * 0.053,
          0.764 + j * 0.148,
          1.36,
          0.032,
          0.07,
        );
    if (type === 1) box(g, c, side * 0.155, 1.299, 0.03, 0.105, 0.014, 0.535);
  }
  if (police) {
    const lights = [];
    box(g, black, 0, 1.34, 0, 1.49, 0.09, 0.32);
    for (const side of [-1, 1]) {
      lights.push(
        box(
          g,
          side < 0 ? 0xff103c : 0x167bff,
          side * 0.365,
          1.435,
          0,
          0.7,
          0.13,
          0.28,
          false,
        ),
      );
      box(g, 0xeeeeff, side * 0.992, 0.54, -0.07, 0.042, 0.49, 1.78);
      box(g, 0xffffff, 0, 0.495, 2.16, 1.56, 0.18, 0.013);
    }
    const seal = canvasMap(512, 80, (c) => {
      c.fillStyle = "#e4ebff";
      c.fillRect(0, 0, 512, 80);
      c.fillStyle = "#151c36";
      c.textAlign = "center";
      c.font = "bold 70px Arial";
      c.fillText("P O L I C E", 256, 65);
    });
    const label = new T.Mesh(
      new T.PlaneGeometry(1.56, 0.2),
      new T.MeshBasicMaterial({ map: seal }),
    );
    add(g, label, 0, 0.49, 2.2);
    g.userData.lights = lights;
  }

  box(g, black, 0, 0.26, 2.12, 1.91, 0.23, 0.16);
  box(g, black, 0, 0.69, 2.14, 1.94, 0.21, 0.04);
  box(g, 0xff1427, 0, 0.73, 2.17, 1.78, 0.028, 0.02, false);
  box(g, black, 0, 0.21, -2.22, 1.91, 0.11, 0.18);
  const flames = [],
    spokes = [];
  for (let s of [-1, 1]) {
    box(g, c, 0.994 * s, 0.218, 0, 0.09, 0.12, 2.26);
    box(g, black, s * 1.018, 0.94, -0.59, 0.22, 0.095, 0.18);
    box(g, 0xf4ffff, 0.58 * s, 0.49, -2.265, 0.5, 0.085, 0.02, false);
    box(g, 0xff2311, 0.68 * s, 0.68, 2.17, 0.45, 0.07, 0.025, false);
    box(g, 0xffc8ae, 0.68 * s, 0.7, 2.19, 0.39, 0.017, 0.014, false);
    for (let z of [-1.43, 1.42]) {
      for (let [r, w, x, color] of [
        [0.383, 0.265, 0.94, 0x0b0c10],
        [0.28, 0.28, 0.95, 0x56606b],
        [0.215, 0.29, 0.955, black],
        [0.092, 0.305, 0.954, 0xb9c1c9],
      ]) {
        const wheel = add(
          g,
          model(new T.CylinderGeometry(r, r, w, 24), color),
          s * x,
          0.388,
          z,
        );
        wheel.rotation.z = pi / 2;
      }
      const rim = add(g, new T.Group(), s * 1.104, 0.388, z);
      spokes.push(rim);
      for (let i = 0; i < 5; i++)
        box(rim, 0xc9d3e1, 0, 0, 0, 0.012, 0.48, 0.031).rotation.x =
          (i * pi) / 5;
      box(g, 0xc52412, s * 1.084, 0.388, z + 0.135, 0.017, 0.17, 0.085);
    }
    if (type !== 1) box(g, black, s * 0.63, 1.01, 1.91, 0.055, 0.29, 0.14);
    const pipe = add(
      g,
      model(new T.CylinderGeometry(0.115, 0.115, 0.23, 16), 0x535660),
      s * 0.69,
      0.315,
      2.18,
    );
    pipe.rotation.x = pi / 2;
    add(
      g,
      model(new T.CylinderGeometry(0.091, 0.091, 0.015, 16), 0x070809),
      s * 0.69,
      0.315,
      2.3,
    ).rotation.x = pi / 2;
    for (let j = 0; j < 3; j++)
      box(g, black, s * (0.17 + 0.12 * j), 0.195, 2.057, 0.035, 0.175, 0.41);
    for (let j = 0; j < 4; j++)
      box(g, black, s * 0.9, 0.52, 2.14 - j * 0.012, 0.14, 0.036, 0.03);
    box(g, c, s * 0.75, 1.083, -0.64, 0.065, 0.065, 0.96).rotation.x = -0.49;
    box(g, black, s * 0.93, 0.51, 1.992, 0.107, 0.085, 0.23);

    const f = add(
      g,
      model(new T.ConeGeometry(0.125, 1.32, 12), 0x42edff, false),
      s * 0.69,
      0.315,
      2.91,
    );
    f.rotation.x = pi / 2;
    flames.push(f);
  }
  box(
    g,
    type === 2 ? c : black,
    0,
    type === 1 ? 0.94 : 1.155,
    1.91,
    type === 2 ? 2.25 : 1.97,
    0.065,
    0.27,
  );
  if (type === 2)
    for (let s of [-1, 1])
      box(g, black, 1.1 * s, 1.16, 1.91, 0.048, 0.22, 0.43);
  for (const side of [-1, 1]) {
    for (const z of [-1.43, 1.42]) {
      const bead = add(
        g,
        model(
          new T.TorusGeometry(0.275, 0.012, 7, 36),
          type === 4 ? 0xffc259 : 0x929ba6,
        ),
        side * 1.107,
        0.388,
        z,
      );
      bead.rotation.y = Math.PI / 2;
      const arch = add(
        g,
        model(new T.TorusGeometry(0.418, 0.029, 8, 30, Math.PI), c),
        side * 1.05,
        0.376,
        z,
      );
      arch.rotation.y = Math.PI / 2;
    }
    box(g, black, side * 0.976, 0.17, 0, 0.17, 0.06, 2.18);
    box(g, 0xf2f6ff, side * 0.988, 0.245, -0.26, 0.042, 0.025, 1.25, false);
    box(g, black, side * 0.48, 0.766, -1.55, 0.248, 0.041, 0.45).rotation.x =
      -0.23;
    for (let k = 0; k < 3; k++)
      box(
        g,
        c,
        side * 0.48,
        0.755 + k * 0.028,
        -1.69 + k * 0.12,
        0.26,
        0.027,
        0.035,
      );
    if (type === 3) {
      box(g, black, side * 1.045, 0.55, 0.64, 0.14, 0.35, 0.65).rotation.x =
        -0.35;
      box(g, c, side * 1.04, 0.49, 0.64, 0.206, 0.056, 0.76).rotation.x = 0.35;
      box(g, black, side * 0.85, 1.08, 1.57, 0.11, 0.066, 1.04).rotation.x =
        0.32;
      box(g, c, side * 1.11, 1.175, 1.91, 0.052, 0.245, 0.52);
    }
    if (type === 4) {
      box(g, black, side * 1.04, 0.255, 0.74, 0.18, 0.109, 1.88);
      box(g, c, side * 0.69, 1.13, 1.37, 0.126, 0.185, 1.27).rotation.x = 0.24;
      box(g, black, side * 1.111, 1.176, 1.87, 0.055, 0.235, 0.53);
      for (let i = 0; i < 3; i++)
        box(
          g,
          0xff4715,
          side * (0.47 + 0.16 * i),
          0.642,
          2.199,
          0.068,
          0.151,
          0.02,
          false,
        ).rotation.z = -side * 0.36;
    }
  }
  if (type === 3) box(g, black, 0, 1.212, 1.96, 2.24, 0.048, 0.45);
  if (type === 4) {
    box(g, black, 0, 1.199, 1.885, 2.27, 0.06, 0.37);
    box(g, c, 0, 1.34, 0.41, 0.38, 0.162, 0.68);
    g.scale.set(1.04, 0.908, 1.035);
  }
  const plate = box(g, 0xd9e1de, 0, 0.47, 2.156, 0.46, 0.12, 0.025);
  const tag = canvasMap(256, 64, (ctx) => {
    ctx.fillStyle = "#eaedf1";
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = "#090e19";
    ctx.font = "900 52px Arial";
    ctx.textAlign = "center";
    ctx.fillText("VX  0" + (type + 1), 128, 51);
  });
  if (!police)
    add(
      g,
      new T.Mesh(
        new T.PlaneGeometry(0.46, 0.12),
        new T.MeshBasicMaterial({ map: tag }),
      ),
      0,
      0.47,
      2.174,
    );
  else tag.dispose();
  const shadow = add(
    g,
    model(new T.CircleGeometry(1, 36), 0x080c14, false),
    0,
    0.041,
    0,
  );
  shadow.rotation.x = -pi / 2;
  shadow.scale.set(1.39, 2.62, 1);
  shadow.material.transparent = true;
  shadow.material.opacity = 0.66;
  g.userData.flames = flames;
  g.userData.spokes = spokes;
  return g;
}
export function canvasMap(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function world(canvas, id, preview = false, high = true) {
  const tr = track(id),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.08, 2400);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.5 : 1));
  renderer.shadowMap.enabled = high;
  renderer.shadowMap.type = T.PCFShadowMap;
  const night = id === 3;
  const sky = ["#4389bf", "#2086ba", "#162953", "#060825"][id],
    horizon = ["#ffd3a0", "#ffe0b4", "#e8acbd", "#693577"][id];
  scene.fog = new T.FogExp2(
    night ? 0x251e50 : horizon,
    night ? 0.0036 : 0.0018,
  );
  const dome = new T.Mesh(
    new T.SphereGeometry(1800, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color(sky) },
        low: { value: new T.Color(horizon) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v; uniform vec3 top,low;
 float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
 }
 void main(){
 vec3 d=normalize(v);float s=distance(d,normalize(vec3(.42,.25,-1.)));
 vec3 col=mix(low,top,smoothstep(.015,.52,d.y));
 vec2 uv=d.xz/(.17+max(0.,d.y))*vec2(2.4,4.1);
 float cloud=.5*noise(uv)+.27*noise(uv*2.2)+.15*noise(uv*4.6)+.08*noise(uv*9.2);
 col=mix(col,mix(low,vec3(1.),.52),smoothstep(.48,.84,cloud)*smoothstep(.08,.23,d.y)*${night ? ".09" : ".74"});
 col+=${night ? "0.0" : "1.0"}*vec3(1.,.71,.36)*(.17/(.09+s)*.46+1.3*(1.-smoothstep(.054,.056,s)));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(
    dome,
    new T.HemisphereLight(
      night ? 0xaaaaff : 0xfffaff,
      night ? 0x584484 : 0x9098a9,
      night ? 1.18 : 1.63,
    ),
  );
  const sun = add(
    scene,
    new T.DirectionalLight(
      night ? 0x91cfff : id === 2 ? 0xcedaff : 0xffdfae,
      night ? 1.4 : 2.15,
    ),
    170,
    105,
    -90,
  );
  scene.add(sun.target);
  sun.castShadow = high;
  Object.assign(sun.shadow.camera, {
    left: -50,
    right: 50,
    top: 50,
    bottom: -50,
    near: 1,
    far: 260,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.05;
  const reflections = canvasMap(512, 256, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    [
      [0, sky],
      [0.41, horizon],
      [0.49, "#fafafa"],
      [0.5, "#232635"],
      [1, "#484c52"],
    ].forEach(([k, c]) => grad.addColorStop(k, c));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#243743";
    for (let i = 0; i < 512; i += 5)
      ctx.fillRect(i, 128, 4, -14 - Math.cos(i * 3) * 12);
    ctx.fillStyle = "white";
    ctx.fillRect(254, 41, 64, 14);
  });
  if (night) {
    const c = reflections.image.getContext("2d");
    c.fillStyle = "#101232";
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 512; i += 11) {
      c.fillStyle = i % 3 === 0 ? "#ff2877" : "#37d4ff";
      c.fillRect(i, 44 + Math.sin(i) * 30, 4, 92);
    }
  }
  reflections.mapping = T.EquirectangularReflectionMapping;
  if (high) scene.environment = reflections;
  let seed = 420 + id;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const strips = [];
  const roadtex = canvasMap(512, 512, (ctx) => {
    ctx.fillStyle = "#474950";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 74000; i++) {
      ctx.fillStyle = rand() > 0.5 ? "#ffffff13" : "#00000020";
      ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 2);
    }
    for (let x of [80, 135, 220, 290, 380, 435])
      for (let j = 0; j < 110; j++) {
        ctx.fillStyle = "#08080c08";
        ctx.fillRect(x + rand() * 26, 0, rand(), 512);
      }
  });
  if (night) {
    const c = roadtex.image.getContext("2d");
    c.fillStyle = "#090b20a8";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) {
      const x = rand(),
        y = rand();
      c.globalAlpha =
        0.42 *
        Math.pow(Math.abs(x - 0.5) * 2, 2) *
        (0.5 + 0.5 * Math.cos(y * 6.28));
      c.fillStyle = x < 0.5 ? "#ff2182" : "#00daff";
      c.fillRect(x * 512, y * 512, 2 + rand() * 22, 1 + rand() * 3);
    }
  }
  roadtex.wrapT = T.RepeatWrapping;
  roadtex.anisotropy = 8;
  let asphalt;
  function ribbon(x, y, X, Y, color, tex, period = 0) {
    const pos = [],
      uv = [],
      idx = [],
      cols = [];
    for (let i = 0; i < tr.length; i += 2) {
      const next = Math.min(tr.length, i + 2),
        col = new T.Color(
          period && Math.floor(i / period) % 2 ? "#f8f5ea" : color,
        );
      for (const d of [i, next])
        for (let j = 0; j < 2; j++) {
          pos.push(...tr.point(d, j ? X : x, j ? Y : y).toArray());
          uv.push(j, d / 20);
          cols.push(...col.toArray());
        }
      let k = pos.length / 3 - 4;
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const geo = new T.BufferGeometry();
    for (let [key, values, size] of [
      ["position", pos, 3],
      ["uv", uv, 2],
      ["color", cols, 3],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(values, size));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    strips.push(geo);
    const strip = new T.Mesh(
      geo,
      new T.MeshLambertMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        map: tex || null,
      }),
    );
    if (night && y === 0.62) {
      strip.material.dispose();
      strip.material = new T.MeshBasicMaterial({
        color: x < 0 ? 0xff2577 : 0x41eeff,
        side: T.DoubleSide,
      });
    }
    if (tex) {
      strip.material.dispose();
      asphalt = strip.material = new T.MeshStandardMaterial({
        map: tex,
        roughness: 0.9,
        side: T.DoubleSide,
        envMapIntensity: 0.12,
      });
    }
    if (night && tex) {
      strip.material.emissiveMap = tex;
      strip.material.emissive.setHex(0xbabaca);
    }
    strip.receiveShadow = high;
    scene.add(strip);
  }
  ribbon(-9, 0, 9, 0, 0xffffff, roadtex);
  const ground = [0x827d42, 0xc58250, 0xcdd9ec, 0x13182d][id];
  const objects = {};
  function inst(key, geo, col, p, w, h, l, yaw = 0) {
    if (!key.startsWith("peak"))
      key += "_" + Math.floor(p.x / 360) + "_" + Math.floor(p.z / 360);
    const group = (objects[key] ??= { geo, col, matrices: [] });
    const dummy = new T.Object3D();
    dummy.position.copy(p);
    dummy.rotation.y = yaw;
    dummy.scale.set(w, h, l);
    dummy.updateMatrix();
    group.matrices.push(dummy.matrix);
  }
  const cube = new T.BoxGeometry(),
    cone = new T.ConeGeometry(1, 1, 7),
    rock = new T.DodecahedronGeometry(1);
  // Offset the tips of alternating branches to break up the tree silhouettes.
  if (high) {
    const shape = new T.ConeGeometry(1, 1, 18).toNonIndexed();
    const pos = shape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getX(i), pos.getZ(i));
      const r = 0.87 + 0.17 * Math.cos(9 * a);
      pos.setXYZ(
        i,
        pos.getX(i) * r,
        pos.getY(i) + (pos.getY(i) < 0 ? 0.1 * Math.cos(9 * a) : 0),
        pos.getZ(i) * r,
      );
    }
    shape.computeVertexNormals();
    cone.copy(shape);
  }
  const yaw = (d) => Math.atan2(-tr.frame(d).t.x, -tr.frame(d).t.z);
  for (let s of [-1, 1]) {
    ribbon(s * 8.38, 0.015, s * 8.56, 0.015, 0xffffff);
    ribbon(s * 8.98, 0, s * 10, 0.05, 0xef382a, null, 4);
    ribbon(s * 10, 0.05, s * 11.45, 0, 0x717277);
    ribbon(s * 11.4, 0, s * 11.4, 0.82, 0x4c545c);
    ribbon(s * 11.39, 0.62, s * 11.39, 0.77, 0xeae5db);
    ribbon(s * 11.4, 0.82, s * 11.85, 0.82, 0xaeb3b6);
    ribbon(s * 11.43, -0.03, s * 64, -1, ground);
    ribbon(s * 64, -1, s * 95, -65, ground);
    if (high && !night)
      for (let d = 24; d < tr.length; d += 64) {
        const x = s * 12.3;
        inst(
          "mast",
          cube,
          0x374250,
          tr.point(d, x, 3.9),
          0.14,
          8.2,
          0.14,
          yaw(d),
        );
        inst(
          "arm",
          cube,
          0x283441,
          tr.point(d, x - 1.52 * s, 7.95),
          3.2,
          0.14,
          0.18,
          yaw(d),
        );
        inst(
          "light",
          cube,
          0xfff3bb,
          tr.point(d, x - 2.66 * s, 7.84),
          1.14,
          0.13,
          0.37,
          yaw(d),
        );
        inst(
          "flag",
          cube,
          [0xe54013, 0x138cb5, 0xc9ea17][id],
          tr.point(d, x + 1.05 * s, 5),
          2,
          3.4,
          0.06,
          yaw(d),
        );
        inst(
          "stripe",
          cube,
          0xfffafa,
          tr.point(d, x + 1.05 * s, 3.95),
          2.02,
          0.18,
          0.07,
          yaw(d),
        );
      }
    for (let d = 0; d < tr.length; d += 8) {
      inst(
        "post",
        cube,
        0x303744,
        tr.point(d, s * 11.56, 0.56),
        0.24,
        1.14,
        0.24,
        yaw(d),
      );
      inst(
        "lamp",
        cube,
        0xff6722,
        tr.point(d, s * 11.39, 1.02),
        0.16,
        0.18,
        0.2,
        yaw(d),
      );
      let x = s * (16 + rand() * 39),
        h = 5 + rand() * 14;
      if (!night && id !== 1) {
        inst(
          "trunk",
          cube,
          0x493728,
          tr.point(d, x, h * 0.19 - 1),
          0.55,
          h * 0.44,
          0.55,
        );
        for (let j = 0; j < 3; j++)
          inst(
            "pine" + j,
            cone,
            (id === 2
              ? [0x364853, 0x718890, 0xe4edf5]
              : [0x123b37, 0x165148, 0x276353])[j],
            tr.point(d, x, h * (0.42 + j * 0.17) - 1),
            h * (0.24 - j * 0.046),
            h * 0.54,
            h * (0.24 - j * 0.046),
            rand(),
          );
      }
      if (!night && rand() < 0.48)
        inst(
          "rocks",
          rock,
          [0x625955, 0x994628, 0x748799][id],
          tr.point(d, s * (30 + rand() * 15), -2),
          9 + rand() * 6,
          4 + rand() * 13,
          12,
          rand(),
        );
    }
  }
  for (let d = 0; d < tr.length; d += 12)
    inst(
      "line",
      cube,
      0xf5efdc,
      tr.point(d, 0, 0.025),
      0.18,
      0.022,
      4.5,
      yaw(d),
    );

  // Fractal ridgelines in three depth layers, with snow above the tree line.
  const peaks = [],
    clusters = [];
  if (night) downtown(scene, tr, rand, canvasMap, high);
  for (let layer = 0; !night && layer < 3; layer++) {
    const pos = [],
      cols = [],
      idx = [],
      rings = 16,
      n = 384;
    const radius = 510 + layer * 170,
      phase = rand() * 6;
    for (let i = 0; i <= n; i++) {
      const a = ((i % n) * pi * 2) / n;
      const height =
        106 +
        layer * 55 +
        Math.sin(a * 6 + phase) * 48 +
        Math.cos(a * 12 - phase) * 28 +
        Math.cos(a * 24 + phase) * 14 +
        rand() * 19;
      for (let j = 0; j <= rings; j++) {
        const v = j / rings,
          y = -110 + (height + 110) * v;
        const r =
          radius - (1 - v) * 155 + Math.cos(a * 35 + phase) * 15 + rand() * 13;
        pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
        const snow =
          id !== 1 &&
          y > (id === 2 ? 100 : 196) + rand() * 24 + Math.cos(a * 34) * 13;
        const color = new T.Color(
          snow ? 0xfff6ef : [0x465474, 0x954d35, 0x384967][id],
        );
        color.multiplyScalar(1 + layer * 0.2);
        cols.push(...color.toArray());
        if (i && j) {
          const k = pos.length / 3 - 1;
          idx.push(
            k,
            k - 1,
            k - rings - 1,
            k - 1,
            k - rings - 2,
            k - rings - 1,
          );
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
    geo.setIndex(idx);
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        flatShading: true,
        vertexColors: true,
      }),
    );
    scene.add(m);
    peaks.push(m);
  }
  for (const [key, { geo, col, matrices }] of Object.entries(objects)) {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshLambertMaterial({ color: col }),
      matrices.length,
    );
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = high && !key.startsWith("line");
    scene.add(mesh);
    if (key.startsWith("peak")) peaks.push(mesh);
    else {
      mesh.computeBoundingSphere();
      clusters.push(mesh);
    }
  }
  function sign(text, w, h, d, x, y, bg, fg) {
    const tex = canvasMap(1024, 160, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, 160);
      c.fillStyle = fg;
      c.font = "italic 900 118px Arial";
      c.textAlign = "center";
      c.fillText(text, 512, 123, 960);
    });
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex }),
    );
    m.position.copy(tr.point(d, x, y));
    m.rotation.y = yaw(d);
    scene.add(m);
  }
  if (night) {
    const ads = [
      "NEON   HARBOR",
      "NIGHT   RUN",
      "APEX    //    03",
      "AFTER   HOURS",
    ];
    for (let i = 0; i < 24; i++)
      sign(
        ads[i % 4],
        14,
        3.5,
        118 + 280 * i,
        i % 2 ? 22 : -22,
        9,
        "#130d29",
        i % 2 ? "#3bfaff" : "#ff39a7",
      );
  }
  for (let d = 0; d < tr.length; d += 100) {
    let k = tr.frame(d + 45).k;
    if (Math.abs(k) > 0.005)
      sign(
        k > 0 ? "❯  ❯  ❯" : "❮  ❮  ❮",
        5,
        1.65,
        d,
        -Math.sign(k) * 10.6,
        2,
        "#ffda31",
        "#15181b",
      );
  }
  for (let d = 0; d < tr.length; d += 1000) {
    sign(
      d ? d / 1000 + " KM" : "VELOCITY X",
      22,
      2.6,
      d,
      0,
      7.1,
      "#121a23",
      "#dcff39",
    );
    for (let s of [-1, 1])
      box(
        scene,
        0x202735,
        ...tr.point(d, s * 11.18, 4).toArray(),
        0.45,
        8,
        0.45,
      );
  }
  for (let i = -18; i < 18; i++)
    for (let j = 0; j < 2; j++)
      box(
        scene,
        (i + j) % 2 ? 0xffffff : 0x151518,
        ...tr.point(j * 0.5, i * 0.5 + 0.25, 0.024).toArray(),
        0.5,
        0.03,
        0.5,
      ).rotation.y = yaw(0);
  const smoke = Array.from({ length: 18 }, () => {
    const m = model(new T.IcosahedronGeometry(1), 0xeeeae6, false);
    m.material.transparent = true;
    m.material.depthWrite = false;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let count = 0;
  const models = new Map();
  let ready = false,
    aspect = 0;
  const mirror = new T.PerspectiveCamera(34, 3.65, 0.12, 1000);
  const accents = [];
  if (night && high)
    for (const side of [-1, 1]) {
      const lamp = new T.PointLight(
        side === 1 ? 0x28cfff : 0xff297c,
        58,
        12,
        1.75,
      );
      scene.add(lamp);
      accents.push(lamp);
    }
  const rain = rainfall(scene, high),
    helicopter = aircraft(scene);
  const normalSun = sun.intensity;
  function draw(players, me, mode, dt, elapsed = 0, wet = 0) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (
      aspect !== w / h ||
      canvas.width !== Math.floor(w * renderer.getPixelRatio())
    ) {
      aspect = camera.aspect = w / h;
      renderer.setSize(w, h, false);
    }
    for (const m of models.values()) m.visible = false;
    for (const p of players) {
      const key = p.id + "-" + p.paint + "-" + p.car;
      if (!models.has(key)) {
        let m = car(p.paint, p.car, p.police);
        if (p.ghost)
          m.traverse((obj) => {
            if (!obj.material) return;
            obj.castShadow = false;
            obj.material.transparent = true;
            obj.material.opacity = 0.19;
            obj.material.depthWrite = false;
            obj.material.color.setHex(0x31f1ff);
          });
        scene.add(m);
        models.set(key, m);
      }
      let m = models.get(key);
      m.visible = !p.ghost || Math.hypot(me.d - p.d, me.x - p.x) > 3;
      m.position.copy(tr.point(p.d, p.x, 0.015));
      const { t, r } = tr.frame(p.d),
        a = p.a + (p.drift ? p.a * 0.43 : 0);
      m.rotation.order = "YXZ";
      m.rotation.set(Math.asin(t.y), yaw(p.d) - a, -a * 0.103);
      if (p.police)
        m.userData.lights.forEach((lamp, i) =>
          lamp.material.color.setHex(
            Math.floor(performance.now() / 240) % 2 === i
              ? i === 0
                ? 0xff0033
                : 0x159fff
              : 0x151934,
          ),
        );
      m.userData.spokes.forEach((rim) => (rim.rotation.x = -p.d / 0.383));
      m.userData.flames.forEach((f) => {
        f.visible = p.boost;
        f.scale.x = 0.7 + Math.random() * 0.7;
      });
    }
    for (const puff of smoke)
      if (puff.visible) {
        puff.material.opacity -= dt * 0.46;
        puff.position.y += dt * 0.62;
        puff.scale.addScalar(dt * 1.2);
        if (puff.material.opacity <= 0) puff.visible = false;
      }
    if (me.drift) {
      const puff = smoke[count++ % smoke.length];
      puff.position.copy(
        tr.point(me.d - 1.6, me.x + (count % 2 ? 0.84 : -0.84), 0.32),
      );
      puff.visible = true;
      puff.scale.setScalar(0.24);
      puff.material.opacity = 0.31;
    }
    const { d, x, a, v } = me;
    const { t, r } = tr.frame(d);
    const origin = tr.point(d, x),
      back = mode === 2,
      hood = mode === 1;
    let pos = tr.point(
      d + (back ? 8 : hood ? 0.45 : -8),
      x,
      hood ? 1.49 : 3.35,
    );
    pos.addScaledVector(r, (back ? 1 : -1) * a * 4);
    let aim = tr
      .point(d + (back ? -15 : 18), x, 1.05)
      .addScaledVector(r, a * 7);
    if (preview) {
      pos = origin
        .clone()
        .addScaledVector(t, -(aspect < 1 ? 8.9 : 6.55))
        .addScaledVector(r, -4.15);
      pos.y += 1.64;
      aim = origin.clone().addScaledVector(r, aspect < 1 ? 0 : -1.35);
      aim.y += aspect < 1 ? -0.35 : 1.07;
    }
    if (
      !preview &&
      elapsed < 0 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const progress = 1 + Math.max(-3, elapsed) / 3;
      const angle = (1 - progress) ** 2 * 2.48;
      pos = origin
        .clone()
        .addScaledVector(t, -Math.cos(angle) * 7.6)
        .addScaledVector(r, Math.sin(angle) * 5.1);
      pos.y += 1.1 + 2.25 * progress;
      aim = origin.clone().addScaledVector(t, 18 * progress ** 4);
      aim.y += 0.86;
    }
    camera.position.copy(pos);
    if (me.hit > 0 && !preview)
      camera.position.y += Math.sin(performance.now() * 0.09) * me.hit * 0.43;
    camera.lookAt(aim);
    if (!preview) camera.rotateZ(me.a * (me.drift ? 0.085 : 0.038));
    camera.fov +=
      ((preview ? 39 : 62 + Math.abs(v) * 0.12 + (me.boost ? 12 : 0)) -
        camera.fov) *
      (ready ? 0.13 : 1);
    camera.updateProjectionMatrix();
    dome.position.copy(camera.position);
    peaks.forEach((m) => {
      m.position.x = origin.x;
      m.position.z = origin.z;
      m.position.y = origin.y;
    });
    const offset = ((d % tr.length) + tr.length) % tr.length;
    for (const geo of strips) {
      const first = Math.floor((offset - 430) / 2) * 6;
      if (first < 0 || offset + 430 > tr.length) geo.setDrawRange(0, Infinity);
      else geo.setDrawRange(first, 430 * 6);
    }
    for (const mesh of clusters)
      mesh.visible =
        mesh.boundingSphere.center.distanceTo(origin) <
        mesh.boundingSphere.radius + 470;
    if (high) {
      sun.target.position.copy(tr.point(me.d + 20));
      sun.position.copy(sun.target.position).add(new V(72, 46, -40));
    }
    accents.forEach((lamp, i) =>
      lamp.position.copy(tr.point(me.d + 1, me.x + (i ? 3 : -3), 2)),
    );
    sun.intensity = normalSun * (1 - 0.34 * wet);
    asphalt.roughness = 0.91 - 0.71 * wet;
    asphalt.envMapIntensity = 0.11 + 0.52 * wet;
    rain(camera, wet, dt);
    helicopter(me, tr, elapsed);
    renderer.render(scene, camera);
    if (me.gap !== undefined && w >= 900 && h >= 510 && high) {
      const mw = Math.min(310, Math.floor(w * 0.25)),
        mh = Math.round(mw / 3.65),
        left = (w - mw) / 2,
        bottom = h - mh - h * 0.036;
      mirror.position.copy(tr.point(d - 2.4, x, 1.8));
      mirror.lookAt(tr.point(d - 24, x, 0.65));
      renderer.setScissorTest(true);
      renderer.setScissor(left, bottom, mw, mh);
      renderer.setViewport(left, bottom, mw, mh);
      renderer.shadowMap.autoUpdate = false;
      renderer.render(scene, mirror);
      renderer.shadowMap.autoUpdate = true;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, w, h);
    }
    ready = true;
  }
  return {
    draw,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      reflections.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
