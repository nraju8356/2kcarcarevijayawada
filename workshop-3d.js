/* workshop-3d.js : whole-site interactive 3D workshop for 2K Car Care Vijayawada
   Uses the site's existing three.js r128 and <canvas id="three-canvas">.
   Replaces the old particle background and cursor-3d.js. */
(function () {
  var canvas = document.getElementById('three-canvas');
  if (!canvas || typeof THREE === 'undefined') { if (canvas) canvas.style.display = 'none'; return; }

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var touch = matchMedia('(hover: none)').matches;
  var low = touch || (navigator.hardwareConcurrency || 4) <= 4;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ====== CAR MODEL SETTINGS (edit these) ====== */
  var CAR_GLB = 'assets/bmw_m4_f82.glb';             // path to your .glb file ('' = use the built-in car)
  var CAR_LENGTH = 4.8;                              // car length in scene units
  var CAR_ROTATE_Y = 0;                              // set to Math.PI / 2, Math.PI or -Math.PI / 2 if the car faces the wrong way
  var PAINT_NAMES = /^ARm4_main$|^body$|paint|carpaint/i;   // materials whose colour changes per section ("ARm4_main" is the M4's paint)
  var RIM_COLOR = 0x9aa0ab;                          // rims share the paint material in this model, so they get their own colour
  var EYE_BACK = 0.47, EYE_UP = 0.23;                // interior view: driver's eye position behind / above the steering wheel centre

  /* ================= CSS ================= */
  var css = document.createElement('style');
  css.textContent =
    /* let the 3D workshop show through every section */
    'main section,footer{background:transparent!important}' +
    'main section:nth-of-type(2){background:rgba(5,5,10,.55)!important}' +
    '#home video{opacity:.16!important;mix-blend-mode:screen}' +
    '#home .lg\\:flex{display:none!important}' +
    '.scene-vignette{position:fixed;inset:0;z-index:1;pointer-events:none;' +
      'background:radial-gradient(ellipse at 50% 45%,rgba(5,5,10,.12) 15%,rgba(5,5,10,.62) 100%)}' +
    /* readable cards over a busy scene */
    '.service-card,.review-card,.faq-item,.package-card,.paint-service-card,.eet-card,.state-card,.district-group,' +
    '.paint-brand-card,.process-step,.area-stat-card,.glass,.glass-sm{background:rgba(8,8,20,.62)!important;' +
      '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}' +
    'main h1,main h2,main h3,main p{text-shadow:0 2px 16px rgba(0,0,0,.85)}' +
    '.gradient-text{text-shadow:none!important}' +
    /* cursor */
    '.cur-ring,.cur-dot{position:fixed;left:0;top:0;pointer-events:none;z-index:100003;border-radius:50%;will-change:transform}' +
    '.cur-ring{width:38px;height:38px;margin:-19px 0 0 -19px;border:1.5px solid rgba(196,181,253,.7);' +
      'box-shadow:0 0 24px rgba(139,92,246,.55),inset 0 0 12px rgba(139,92,246,.25);' +
      'transition:width .25s,height .25s,margin .25s,border-color .25s,background .25s}' +
    '.cur-ring.hot{width:64px;height:64px;margin:-32px 0 0 -32px;border-color:rgba(96,165,250,.9);background:rgba(139,92,246,.12)}' +
    '.cur-ring.paint{width:88px;height:88px;margin:-44px 0 0 -44px;border-color:#fbbf24;background:rgba(251,191,36,.1)}' +
    '.cur-ring.paint::after{content:"REPAINT";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;' +
      'font:700 10px/1 Montserrat,sans-serif;letter-spacing:2px;color:#fde68a}' +
    '.cur-dot{width:6px;height:6px;margin:-3px 0 0 -3px;background:#e9d5ff;box-shadow:0 0 12px #c084fc}' +
    '@media (hover:hover){body.cur-on,body.cur-on a,body.cur-on button{cursor:none}}' +
    /* tilt */
    '[data-tilt]{position:relative;transform-style:preserve-3d}' +
    '[data-tilt]::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;' +
      'background:radial-gradient(circle at var(--gx,50%) var(--gy,50%),rgba(196,181,253,.22),transparent 55%);opacity:0;transition:opacity .3s}' +
    '[data-tilt].tilting::after{opacity:1}' +
    /* hint chip */
    '.scene-hint{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:9999;max-width:88vw;padding:8px 16px;' +
      'border-radius:50px;font:600 11px Montserrat,sans-serif;letter-spacing:1px;color:#e9d5ff;background:rgba(10,10,24,.72);' +
      'border:1px solid rgba(139,92,246,.35);backdrop-filter:blur(10px);pointer-events:none;transition:opacity .6s;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    /* enter / exit car buttons + interior mode */
    '.car-btn,.car-exit{position:fixed;z-index:100002;padding:10px 18px;border-radius:50px;font:700 11px Montserrat,sans-serif;' +
      'letter-spacing:1.5px;color:#fff;cursor:pointer;border:1px solid rgba(196,181,253,.55);' +
      'background:linear-gradient(135deg,#7c3aed,#2563eb);box-shadow:0 6px 24px rgba(124,58,237,.45);transition:opacity .4s}' +
    /* sits directly above the Instagram float button on the right side */
    '.car-btn{right:20px;bottom:calc(208px + env(safe-area-inset-bottom,0px));width:56px;height:56px;padding:0;border-radius:50%;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;' +
      'font:800 8px/1.15 Montserrat,sans-serif;letter-spacing:.8px;box-shadow:0 4px 20px rgba(124,58,237,.5)}' +
    '.car-btn::after{content:"";position:absolute;inset:-2px;border-radius:50%;border:2px solid rgba(196,181,253,.75);' +
      'animation:carPulse 2.4s ease-out infinite;pointer-events:none}' +
    '@keyframes carPulse{0%{transform:scale(1);opacity:.85}100%{transform:scale(1.55);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.car-btn::after{animation:none}}' +
    '.car-btn:active{transform:scale(.92)}' +
    '@media (max-width:768px){.car-btn{right:16px;bottom:calc(204px + env(safe-area-inset-bottom,0px));width:52px;height:52px;font-size:7.5px}}' +
    '@media (max-width:400px){.car-btn{right:14px;bottom:calc(200px + env(safe-area-inset-bottom,0px));width:48px;height:48px;font-size:7px;letter-spacing:.5px}}' +
    '.car-exit{right:18px;top:18px;opacity:0;pointer-events:none}' +
    'body.car-inside .car-exit{opacity:1;pointer-events:auto}' +
    'body.car-inside .car-btn{opacity:0;pointer-events:none}' +
    'html.car-inside,body.car-inside{overflow:hidden!important}' +
    'body.car-inside,body.car-inside *{touch-action:none!important}' +
    'main,footer,#navbar,.scene-vignette{transition:opacity .6s}' +
    'body.car-inside main,body.car-inside footer,body.car-inside #navbar,body.car-inside .scene-vignette{opacity:0!important;pointer-events:none!important}';
  document.head.appendChild(css);
  var vig = document.createElement('div'); vig.className = 'scene-vignette'; document.body.appendChild(vig);

  /* ================= Renderer / scene ================= */
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !low });
  } catch (e) { canvas.style.display = 'none'; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05050a);
  scene.fog = new THREE.FogExp2(0x05050a, 0.022);
  var camera = new THREE.PerspectiveCamera(52, 1, 0.1, 160);

  /* Fake studio environment so paint and rims get real reflections */
  try {
    var ec = document.createElement('canvas'); ec.width = 512; ec.height = 256;
    var eg = ec.getContext('2d');
    var gr = eg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#241446'); gr.addColorStop(0.5, '#0a0a16'); gr.addColorStop(1, '#05050a');
    eg.fillStyle = gr; eg.fillRect(0, 0, 512, 256);
    for (var q = 0; q < 8; q++) {
      eg.fillStyle = q % 2 ? 'rgba(167,139,250,.95)' : 'rgba(255,255,255,.95)';
      eg.fillRect(q * 64 + 18, 36, 30, 12 + (q % 3) * 8);
    }
    eg.fillStyle = 'rgba(96,165,250,.8)'; eg.fillRect(0, 120, 512, 4);
    var et = new THREE.CanvasTexture(ec);
    et.mapping = THREE.EquirectangularReflectionMapping; et.encoding = THREE.sRGBEncoding;
    var pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(et).texture;
    pm.dispose(); et.dispose();
  } catch (e) { /* scene still works without reflections */ }

  /* ================= Lights ================= */
  scene.add(new THREE.HemisphereLight(0x8b5cf6, 0x05050a, 0.28));
  function spot(c, i, x, y, z) {
    var s = new THREE.SpotLight(c, i, 42, 0.62, 0.7, 1.2);
    s.position.set(x, y, z); s.target.position.set(0, 0.5, 0);
    scene.add(s); scene.add(s.target); return s;
  }
  spot(0xffffff, 2.3, 0, 11, 0);
  spot(0xa78bfa, 2.2, 7, 8, 6);
  spot(0x60a5fa, 2.2, -7, 8, -6);

  var flash = new THREE.SpotLight(0xf1e8ff, 3.4, 48, 0.3, 0.85, 1.3);   // cursor flashlight
  var flashTarget = new THREE.Object3D();
  scene.add(flash); scene.add(flashTarget); flash.target = flashTarget;
  var glow = new THREE.PointLight(0xc4b5fd, 1.5, 11, 2); scene.add(glow);
  var sweep = new THREE.PointLight(0x93c5fd, 1.6, 17, 2); scene.add(sweep);
  var weldLight = new THREE.PointLight(0xffa04a, 0, 10, 2); weldLight.position.set(6.5, 1.3, -3.5); scene.add(weldLight);

  /* ================= Workshop hall ================= */
  var floor = new THREE.Mesh(new THREE.CircleGeometry(32, 72).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0c0c18, roughness: 0.28, metalness: 0.7, envMapIntensity: 0.5 }));
  scene.add(floor);

  var wall = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 15, 56, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0a0a14, roughness: 0.9, side: THREE.BackSide, envMapIntensity: 0.1 }));
  wall.position.y = 7.5; scene.add(wall);

  var neon = [0x8b5cf6, 0x3b82f6, 0x06b6d4];
  var P = low ? 10 : 16;
  for (var i = 0; i < P; i++) {
    var a = i / P * Math.PI * 2;
    var pil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 14, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x12121f, roughness: 0.7, metalness: 0.4, envMapIntensity: 0.2 }));
    pil.position.set(Math.cos(a) * 24.4, 7, Math.sin(a) * 24.4); pil.rotation.y = -a; scene.add(pil);
    var strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 10, 0.12),
      new THREE.MeshBasicMaterial({ color: neon[i % 3] }));
    strip.position.set(Math.cos(a) * 23.9, 7, Math.sin(a) * 23.9); scene.add(strip);
  }
  var beam = new THREE.Mesh(new THREE.TorusGeometry(24, 0.35, 8, 64).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x6d28d9 }));
  beam.position.y = 13.6; scene.add(beam);

  /* turntable + safety rings */
  var table = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.1, 0.12, 64),
    new THREE.MeshStandardMaterial({ color: 0x151528, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.6 }));
  table.position.y = 0.06; scene.add(table);
  var tableRing = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.045, 8, 96).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x8b5cf6 }));
  tableRing.position.y = 0.13; scene.add(tableRing);
  var safety = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.75, 96).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.7 }));
  safety.position.y = 0.02; scene.add(safety);

  /* ---------- props ---------- */
  function face(g, ang, rad) {
    g.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    g.rotation.y = Math.atan2(-Math.cos(ang), -Math.sin(ang));
    scene.add(g); return g;
  }
  var std = function (c, r, m) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m || 0, envMapIntensity: 0.4 }); };

  function drum(c) {
    var g = new THREE.Group();
    var b = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 20), std(c, 0.4, 0.5)); b.position.y = 0.65; g.add(b);
    [0.3, 0.98].forEach(function (y) {
      var t = new THREE.Mesh(new THREE.TorusGeometry(0.555, 0.03, 6, 24).rotateX(Math.PI / 2), std(0x0a0a0a, 0.6));
      t.position.y = y; g.add(t);
    });
    return g;
  }
  function tyres() {
    var g = new THREE.Group();
    for (var k = 0; k < 4; k++) {
      var t = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.21, 12, 26).rotateX(Math.PI / 2), std(0x08080a, 0.9));
      t.position.set(rnd(-0.03, 0.03), 0.21 + k * 0.4, rnd(-0.03, 0.03)); g.add(t);
    }
    return g;
  }
  function toolbox() {
    var g = new THREE.Group();
    var b = new THREE.Mesh(new THREE.BoxGeometry(2, 1.3, 0.9), std(0xb91c1c, 0.5, 0.3)); b.position.y = 0.65; g.add(b);
    var lid = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.1, 0.96), std(0x1f2937, 0.4, 0.6)); lid.position.y = 1.35; g.add(lid);
    for (var k = 0; k < 4; k++) {
      var d = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.03), std(0x7f1d1d, 0.5, 0.3)); d.position.set(0, 0.25 + k * 0.29, 0.46); g.add(d);
      var h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.05), std(0xd1d5db, 0.2, 1)); h.position.set(0, 0.25 + k * 0.29, 0.49); g.add(h);
    }
    return g;
  }
  function cans() {
    var g = new THREE.Group(), cs = [0xef4444, 0x3b82f6, 0xfbbf24, 0x10b981];
    for (var k = 0; k < 6; k++) {
      var c = new THREE.Group();
      var body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 16), std(0xd1d5db, 0.3, 0.9)); body.position.y = 0.17; c.add(body);
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 16), std(cs[k % 4], 0.4, 0.2)); lid.position.y = 0.36; c.add(lid);
      c.position.set((k % 3) * 0.6 - 0.6, 0, Math.floor(k / 3) * 0.6); g.add(c);
    }
    return g;
  }
  function lift() {
    var g = new THREE.Group(), m = std(0xfbbf24, 0.45, 0.4);
    [-1.7, 1.7].forEach(function (x) {
      var p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.42), m); p.position.set(x, 2.3, 0); g.add(p);
      var base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 1.2), std(0x1f2937, 0.5, 0.6)); base.position.set(x, 0.05, 0); g.add(base);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 3), m); arm.position.set(x, 1.4, 1.4); g.add(arm);
    });
    var top = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.3, 0.42), m); top.position.y = 4.6; g.add(top);
    return g;
  }
  function hangLamp(ang, rad, y) {
    var g = new THREE.Group();
    var cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 14 - y, 6), std(0x111111, 0.8)); cable.position.y = (14 - y) / 2; g.add(cable);
    var shade = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.6, 22, 1, true), std(0x1f2937, 0.5, 0.6));
    shade.material.side = THREE.DoubleSide; g.add(shade);
    var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1d6 })); bulb.position.y = -0.15; g.add(bulb);
    g.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad); scene.add(g);
  }

  var DEG = Math.PI / 180;
  face(toolbox(), 20 * DEG, 17);
  face(toolbox(), 200 * DEG, 18.5);
  face(drum(0x1d4ed8), 55 * DEG, 16); face(drum(0xb91c1c), 60 * DEG, 17); face(drum(0x111827), 50 * DEG, 17.2);
  face(drum(0xb91c1c), 235 * DEG, 17); face(drum(0x1d4ed8), 241 * DEG, 16.2);
  face(tyres(), 100 * DEG, 17); face(tyres(), 106 * DEG, 18.2); face(tyres(), 290 * DEG, 17.5);
  face(cans(), 140 * DEG, 15); face(cans(), 320 * DEG, 14.5);
  face(lift(), 175 * DEG, 14); face(lift(), 345 * DEG, 15);
  for (var hl = 0; hl < 6; hl++) hangLamp(hl * 60 * DEG + 0.3, 13, 9);

  /* welding bench */
  var bench = new THREE.Group();
  var bt = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 1.2), std(0x1f2937, 0.4, 0.7)); bt.position.y = 1; bench.add(bt);
  [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]].forEach(function (p) {
    var l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), std(0x111827, 0.6, 0.5)); l.position.set(p[0], 0.5, p[1]); bench.add(l);
  });
  bench.position.set(6.5, 0, -3.5); scene.add(bench);

  /* ================= The car ================= */
  var paint = new THREE.MeshPhysicalMaterial({ color: 0x6d28d9, metalness: 0.65, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4 });
  var glass = new THREE.MeshPhysicalMaterial({ color: 0x05060d, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.8 });
  var tireM = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.8 });
  var rimM = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 1, roughness: 0.2, envMapIntensity: 1.3 });

  function ext(shape, depth, bt2, bs) {
    var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bt2, bevelSize: bs, bevelSegments: 5, curveSegments: 20 });
    g.translate(0, 0, -depth / 2); return g;
  }
  var body = new THREE.Shape();
  body.moveTo(-2.2, 0.3); body.lineTo(-2.2, 0.8);
  body.quadraticCurveTo(-2.1, 1.05, -1.6, 1.05);
  body.lineTo(1.2, 1.05);
  body.quadraticCurveTo(2.05, 0.98, 2.2, 0.62);
  body.lineTo(2.2, 0.3); body.lineTo(1.85, 0.3);
  body.absarc(1.4, 0.3, 0.45, 0, Math.PI, false);
  body.lineTo(-0.95, 0.3);
  body.absarc(-1.4, 0.3, 0.45, 0, Math.PI, false);
  body.lineTo(-2.2, 0.3);

  var cabin = new THREE.Shape();
  cabin.moveTo(-1.25, 1.0); cabin.lineTo(-0.75, 1.52);
  cabin.quadraticCurveTo(-0.55, 1.66, -0.2, 1.66);
  cabin.lineTo(0.45, 1.63);
  cabin.quadraticCurveTo(0.78, 1.58, 1.0, 1.28);
  cabin.lineTo(1.2, 1.0); cabin.lineTo(-1.25, 1.0);

  var car = new THREE.Group();
  var bodyMesh = new THREE.Mesh(ext(body, 1.7, 0.18, 0.06), paint); car.add(bodyMesh);
  car.add(new THREE.Mesh(ext(cabin, 1.5, 0.12, 0.05), glass));

  var wheels = [];
  [1.4, -1.4].forEach(function (x) {
    [0.86, -0.86].forEach(function (z) {
      var w = new THREE.Group();
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.34, 32).rotateX(Math.PI / 2), tireM));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.36, 24).rotateX(Math.PI / 2), rimM));
      var spokes = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.37), rimM); w.add(spokes);
      var spokes2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.37), rimM); w.add(spokes2);
      w.position.set(x, 0.32, z); car.add(w); wheels.push(w);
    });
  });
  var lampM = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  var tailM = new THREE.MeshBasicMaterial({ color: 0xff2a4a });
  [-0.62, 0.62].forEach(function (z) {
    var hlm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.42), lampM); hlm.position.set(2.27, 0.8, z); car.add(hlm);
  });
  var tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 1.6), tailM); tail.position.set(-2.27, 0.88, 0); car.add(tail);
  var grille = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 1.1), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 }));
  grille.position.set(2.27, 0.5, 0); car.add(grille);

  var sc = document.createElement('canvas'); sc.width = sc.height = 128;
  var sg = sc.getContext('2d'), rg = sg.createRadialGradient(64, 64, 6, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,.85)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  var shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.105; car.add(shadow);

  car.scale.setScalar(1.15); car.position.y = 0.25;
  scene.add(car);

  /* ---------- optional GLB car: replaces the built-in car when it loads ---------- */
  var proc = new THREE.Group();
  car.children.slice().forEach(function (c) { if (c !== shadow) proc.add(c); });
  car.add(proc);
  var paintMats = [], glbWheels = [];
  /* interior view state */
  var interiorReady = false, wantInside = false, inT = 0, lastIn = 0, viewE = 0;
  var lowHidden = [], lowShown = false;
  var eyeLocal = new THREE.Vector3(), eyeW = new THREE.Vector3(), lookW = new THREE.Vector3(), lookDir = new THREE.Vector3(), oLook = new THREE.Vector3();
  var lookYaw = 0, lookPitch = 0, lookYawT = 0, lookPitchT = 0, fovT = 70, fovCur = 70, carRot = 0, drags = {}, pinch = 0;
  var cabinLight = new THREE.PointLight(0xfff4e0, 0, 6, 2);

  (function loadGLB() {
    if (!CAR_GLB) return;
    if (typeof THREE.GLTFLoader === 'undefined') { console.warn('GLTFLoader script missing: using the built-in car.'); return; }
    var loader = new THREE.GLTFLoader();
    if (typeof THREE.DRACOLoader !== 'undefined') {
      var dr = new THREE.DRACOLoader();
      dr.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/gltf/');
      loader.setDRACOLoader(dr);
    } else {
      console.warn('DRACOLoader script missing: this model is Draco-compressed and will not load.');
    }
    loader.load(CAR_GLB, function (gltf) {
      var model = gltf.scene;
      model.updateMatrixWorld(true);

      /* helpers (three.js removes "." from node names, so "ARm4_vt_wheel.001" becomes "ARm4_vt_wheel001") */
      function topNodes(re) {
        var out = [];
        model.traverse(function (o) { if (re.test(o.name) && !(o.parent && re.test(o.parent.name))) out.push(o); });
        return out;
      }
      function centerOf(n) { return new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3()); }
      function nearestPivot(c, list) {
        var best = null, bd = 1e9;
        list.forEach(function (p) { var d = p.position.distanceTo(c); if (d < bd) { bd = d; best = p; } });
        return { pivot: best, dist: bd };
      }

      /* hide parts nobody can see (engine, suspension, drivetrain) on every device */
      var HIDE_ALWAYS = /^ARm4_(engine|enginebay|engine_i6|header_i6|header_i6_turbo|upperarm_R|transfercase|tierod_F|swaybar_F|subframe_[RF]|strut_F|steeringbox|spring_R|shock_R|lowerarm_[RF](_[ab])?|hub_F|heatshield|halfshaft_[RF]|driveshaft|diff|diff_F|transmission|underbody)$/i;
      /* phones and weak PCs also hide the detailed interior to keep the frame rate smooth */
      var HIDE_LOW = /^ARm4_(interior\w*|seats_R|buckedseat_[LR]|steer\w*|needle_\w+|doorpanel_[LR]|doorpanel_[LR]_rgb|sunvisor_[LR]|brakepedal|gaspedal|signalstalk|gts_pad)$/i;
      model.traverse(function (o) {
        if (o.isMesh || !o.parent || o.parent.name !== 'RootNode') return;
        if (HIDE_ALWAYS.test(o.name)) o.visible = false;
        else if (low && HIDE_LOW.test(o.name)) { o.visible = false; lowHidden.push(o); }   // shown again only while you are inside the car
      });

      /* wheel pivots: rims (ARm4_vt_wheel*), tyres (Object_4*) and brake discs spin around the axle as you scroll */
      var pivots = topNodes(/vt_wheel/i).map(function (n) {
        var p = new THREE.Group(); p.position.copy(centerOf(n)); model.add(p); p.updateMatrixWorld(true);
        p.attach(n); return p;
      });
      topNodes(/^Object_4/i).forEach(function (n) {
        var r = nearestPivot(centerOf(n), pivots);
        if (r.pivot && r.dist < 0.5) r.pivot.attach(n);
      });
      topNodes(/brakedisc/i).forEach(function (n) {
        var r = nearestPivot(centerOf(n), pivots);
        if (!r.pivot || r.dist >= 0.5) return;
        n.children.slice().forEach(function (ch) {
          var mn = ch.material && ch.material.name ? ch.material.name : '';
          if (/caliper/i.test(ch.name + ' ' + mn)) return;      // brake calipers stay still
          r.pivot.attach(ch);
        });
      });
      glbWheels = pivots;
      if (pivots.length !== 4) console.warn('Expected 4 wheels, found ' + pivots.length);

      model.rotation.y = CAR_ROTATE_Y;
      model.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      if (CAR_ROTATE_Y === 0 && size.z > size.x * 1.15) { model.rotation.y = Math.PI / 2; }   // lay the car's length along X
      model.updateMatrixWorld(true);
      box.setFromObject(model); size = box.getSize(new THREE.Vector3());
      model.scale.multiplyScalar(CAR_LENGTH / Math.max(size.x, 0.0001));
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      var ctr = box.getCenter(new THREE.Vector3());
      model.position.x -= ctr.x; model.position.z -= ctr.z; model.position.y -= box.min.y;   // centre it and sit it on the turntable

      var names = [];
      model.traverse(function (o) {
        if (!o.isMesh) return;
        /* the wheels use the same "main" material as the paint: give them their own metal colour */
        var inWheel = false, pn = o;
        while (pn) { if (/vt_wheel/i.test(pn.name)) { inWheel = true; break; } pn = pn.parent; }
        var isArr = Array.isArray(o.material);
        var list = (isArr ? o.material : [o.material]).map(function (m) {
          if (inWheel && PAINT_NAMES.test(m.name || '')) {
            m = m.clone(); m.color.setHex(RIM_COLOR); m.metalness = 1; m.roughness = 0.25;
          }
          return m;
        });
        o.material = isArr ? list : list[0];
        list.forEach(function (m) {
          if (names.indexOf(m.name) < 0) names.push(m.name);
          if (m.envMapIntensity !== undefined) m.envMapIntensity = 1.2;
          if (m.transparent) m.depthWrite = false;
          if (m.color && !(inWheel && m.color.getHex() === RIM_COLOR) && PAINT_NAMES.test(m.name || '') && paintMats.indexOf(m) < 0) paintMats.push(m);
        });
      });
      console.log('GLB materials:', names, '| recolouring:', paintMats.map(function (m) { return m.name; }));

      /* interior view: the driver's eye sits just behind the steering wheel (the car faces +X) */
      model.updateMatrixWorld(true);
      var steer = null;
      model.traverse(function (o) { if (!steer && /^ARm4_steer_carbon$/i.test(o.name)) steer = o; });
      if (steer) {
        var sctr = new THREE.Box3().setFromObject(steer).getCenter(new THREE.Vector3());
        eyeLocal.set(sctr.x - EYE_BACK, sctr.y + EYE_UP, sctr.z);
        cabinLight.position.copy(eyeLocal).add(new THREE.Vector3(0.1, 0.2, 0));
        car.add(cabinLight);
        interiorReady = true;
        buildInteriorUI();
      } else console.warn('Steering wheel node not found: interior view disabled.');

      car.remove(proc); wheels.length = 0;
      car.scale.setScalar(1); car.position.y = 0.12;
      var ss = CAR_LENGTH / 6.8 * 1.25;
      shadow.position.y = 0.012; shadow.scale.set(ss, ss, 1);
      car.add(model);
    }, undefined, function (err) {
      console.warn('Could not load ' + CAR_GLB + ': using the built-in car.', err);
    });
  })();

  /* spray gun (appears during painting / washing sections) */
  var gun = new THREE.Group();
  var gb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.5), std(0x1f2937, 0.4, 0.7)); gun.add(gb);
  var gn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.35, 12).rotateX(Math.PI / 2), std(0xd1d5db, 0.2, 1)); gn.position.z = 0.4; gun.add(gn);
  var gh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.16), std(0x111827, 0.5, 0.4)); gh.position.set(0, -0.3, -0.1); gun.add(gh);
  gun.visible = false; scene.add(gun);

  /* ================= Particle systems ================= */
  function PS(n, size, grav, bounce) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = new Float32Array(n * 3),
        base = new Float32Array(n * 3), life = new Float32Array(n), max = new Float32Array(n), head = 0;
    for (var i = 0; i < n; i++) pos[i * 3 + 1] = -100;
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var pts = new THREE.Points(g, new THREE.PointsMaterial({ size: size, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; scene.add(pts);
    return {
      emit: function (x, y, z, vx, vy, vz, c, l) {
        var i = head, k = i * 3; head = (head + 1) % n;
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; vel[k] = vx; vel[k + 1] = vy; vel[k + 2] = vz;
        base[k] = c.r; base[k + 1] = c.g; base[k + 2] = c.b; life[i] = max[i] = l;
      },
      update: function (dt) {
        for (var i = 0; i < n; i++) {
          var k = i * 3;
          if (life[i] <= 0) continue;
          life[i] -= dt;
          if (life[i] <= 0) { pos[k + 1] = -100; col[k] = col[k + 1] = col[k + 2] = 0; continue; }
          vel[k + 1] -= grav * dt;
          pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
          if (bounce && pos[k + 1] < 0.03) { pos[k + 1] = 0.03; vel[k + 1] *= -0.35; vel[k] *= 0.7; vel[k + 2] *= 0.7; }
          var f = life[i] / max[i];
          col[k] = base[k] * f; col[k + 1] = base[k + 1] * f; col[k + 2] = base[k + 2] * f;
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      }
    };
  }
  var sparks = PS(low ? 200 : 340, 0.1, 9, true);
  var mist = PS(low ? 160 : 280, 0.2, 0.25, false);
  var ORANGE = new THREE.Color(1, 0.62, 0.22);
  function burst(p, n, c) {
    for (var i = 0; i < n; i++) {
      var a = rnd(0, 6.283), s = rnd(1.5, 5);
      sparks.emit(p.x, p.y, p.z, Math.cos(a) * s, rnd(1.5, 5), Math.sin(a) * s, c, rnd(0.5, 1.2));
    }
  }

  /* floating dust motes that dodge the flashlight */
  var D = low ? 200 : 380, dp = new Float32Array(D * 3), home = [];
  for (var di = 0; di < D; di++) {
    var hv = new THREE.Vector3(rnd(-20, 20), rnd(0.2, 10), rnd(-20, 20)); home.push(hv); hv.toArray(dp, di * 3);
  }
  var dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xddd6fe, size: 0.08, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })));

  /* ================= Section -> paint colour / activity ================= */
  var palette = { home: 0x6d28d9, services: 0x2563eb, painting: 0xdc2626, 'wash-packages': 0x06b6d4, paints: 0xf59e0b,
                  areas: 0x10b981, expertise: 0x8b5cf6, reviews: 0xec4899, faq: 0x3b82f6, contact: 0x7c3aed };
  var targetColor = new THREE.Color(palette.home), mode = 'home';
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting && palette[e.target.id] !== undefined) { targetColor.setHex(palette[e.target.id]); mode = e.target.id; }
    });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  Object.keys(palette).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });

  /* ================= Input ================= */
  var mouse = new THREE.Vector2(0, 0), smooth = new THREE.Vector2(0, 0), ndc = new THREE.Vector2();
  var px = innerWidth / 2, py = innerHeight / 2, rx = px, ry = py;
  var used = false;
  addEventListener('pointermove', function (e) {
    mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); px = e.clientX; py = e.clientY; used = true;
  }, { passive: true });

  var ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9), hit = new THREE.Vector3(), dir = new THREE.Vector3();
  var hoverCar = false;

  addEventListener('pointerdown', function (e) {
    if (wantInside) return;
    var t = e.target;
    if (t && t.closest && t.closest('a,button,input,textarea,select,.faq-question,[data-tilt],.audio-control-panel')) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(ndc, camera);
    var h = ray.intersectObject(car, true);
    if (h.length) {
      var c = new THREE.Color().setHSL(Math.random(), 0.85, 0.5);
      targetColor.copy(c); burst(h[0].point, 46, c.clone().multiplyScalar(1.6));
    } else if (ray.ray.intersectPlane(plane, hit)) {
      burst(hit, 22, ORANGE);
    }
    hideHint();
  });

  function applyView() {
    var W = innerWidth, H = innerHeight;
    camera.aspect = W / H;
    if (W > 900) camera.setViewOffset(W, H, -W * 0.14 * (1 - viewE), 0, W, H); else camera.clearViewOffset();
    camera.fov = 52 + (fovCur - 52) * viewE;
    camera.near = viewE > 0 ? 0.03 : 0.1;
    camera.updateProjectionMatrix();
  }
  function resize() { renderer.setSize(innerWidth, innerHeight); applyView(); }
  addEventListener('resize', resize); resize();

  /* ================= Interior view: fly into the driver's seat ================= */
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function showHint(txt) {
    hint.textContent = txt; hint.style.opacity = 1; clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 6500);
  }
  function enterCar() {
    if (!interiorReady || wantInside) return;
    wantInside = true;
    lookYaw = lookPitch = lookYawT = lookPitchT = 0; fovT = fovCur = 70;
    if (low) { lowHidden.forEach(function (o) { o.visible = true; }); lowShown = true; }
    document.documentElement.classList.add('car-inside'); document.body.classList.add('car-inside');
    showHint(touch ? 'Drag to look around · pinch to zoom' : 'Drag or move the mouse to look around · scroll to zoom · Esc to exit');
  }
  function exitCar() {
    if (!wantInside) return;
    wantInside = false; drags = {};
    document.documentElement.classList.remove('car-inside'); document.body.classList.remove('car-inside');
  }
  function buildInteriorUI() {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'car-btn';
    b.innerHTML = '<span>ENTER</span><span>THE</span><span>CAR</span>';
    b.title = 'Sit inside the car'; b.setAttribute('aria-label', 'Enter the car interior');
    b.addEventListener('click', enterCar); document.body.appendChild(b);
    var x = document.createElement('button'); x.type = 'button'; x.className = 'car-exit';
    x.textContent = '\u2715  EXIT CAR'; x.addEventListener('click', exitCar); document.body.appendChild(x);
  }
  function pinchDist() {
    var k = Object.keys(drags); if (k.length < 2) return 0;
    return Math.hypot(drags[k[0]].x - drags[k[1]].x, drags[k[0]].y - drags[k[1]].y);
  }
  addEventListener('pointerdown', function (e) {
    if (!wantInside || (e.target && e.target.closest && e.target.closest('button'))) return;
    drags[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(drags).length === 2) pinch = pinchDist();
  });
  addEventListener('pointermove', function (e) {
    var d = drags[e.pointerId];
    if (!wantInside || !d) return;
    var n = Object.keys(drags).length, k = fovT / 70;
    if (n === 1) {
      lookYawT = clamp(lookYawT + (e.clientX - d.x) * 0.005 * k, -2.6, 2.6);
      lookPitchT = clamp(lookPitchT + (e.clientY - d.y) * 0.005 * k, -0.85, 1.0);
    }
    d.x = e.clientX; d.y = e.clientY;
    if (n === 2) { var nd = pinchDist(); fovT = clamp(fovT - (nd - pinch) * 0.1, 35, 85); pinch = nd; }
  });
  function endDrag(e) { delete drags[e.pointerId]; pinch = 0; }
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  addEventListener('wheel', function (e) {
    if (!wantInside) return;
    e.preventDefault(); fovT = clamp(fovT + e.deltaY * 0.04, 35, 85);
  }, { passive: false });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') exitCar(); });
  addEventListener('dblclick', function (e) {
    if (!interiorReady || wantInside) return;
    var t = e.target;
    if (t && t.closest && t.closest('a,button,input,textarea,select,.faq-question,[data-tilt],.audio-control-panel')) return;
    ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(car, true).length) enterCar();
  });

  /* custom cursor (desktop) */
  var ring, dot;
  if (!touch) {
    ring = document.createElement('div'); ring.className = 'cur-ring';
    dot = document.createElement('div'); dot.className = 'cur-dot';
    document.body.appendChild(ring); document.body.appendChild(dot); document.body.classList.add('cur-on');
    document.addEventListener('pointerover', function (e) {
      if (e.target && e.target.closest) ring.classList.toggle('hot', !!e.target.closest('a,button,.faq-question,[data-tilt]'));
    });
  }

  /* card tilt with glare */
  if (!touch && !reduce) {
    document.querySelectorAll('.service-card,.package-card,.paint-service-card,.eet-card,.state-card,.district-group,.review-card,.paint-brand-card,.glass.card-3d').forEach(function (el) {
      el.setAttribute('data-tilt', '');
      el.addEventListener('pointermove', function (e) {
        var b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
        el.style.transition = 'transform .12s ease-out';
        el.style.transform = 'perspective(900px) rotateX(' + ((0.5 - y) * 12) + 'deg) rotateY(' + ((x - 0.5) * 14) + 'deg) translateZ(14px) scale(1.02)';
        el.style.setProperty('--gx', x * 100 + '%'); el.style.setProperty('--gy', y * 100 + '%');
        el.classList.add('tilting');
      });
      el.addEventListener('pointerleave', function () {
        el.style.transition = 'transform .5s cubic-bezier(.4,0,.2,1)'; el.style.transform = ''; el.classList.remove('tilting');
        setTimeout(function () { el.style.transition = ''; }, 520);
      });
    });
  }

  /* hint chip */
  var hint = document.createElement('div'); hint.className = 'scene-hint';
  hint.textContent = touch ? 'Tap the car to repaint it · tap ENTER THE CAR to sit inside'
                           : 'Move to orbit · click the car to repaint · double-click it to sit inside';
  document.body.appendChild(hint);
  var hintTimer = setTimeout(hideHint, 9000);
  function hideHint() { hint.style.opacity = 0; clearTimeout(hintTimer); }

  /* ================= Loop ================= */
  var walk = 0, prevWalk = 0, last = 0, frameN = 0, weldT = 1, emitAcc = 0;
  var v = new THREE.Vector3(), away = new THREE.Vector3(), tmp = new THREE.Color();

  function frame(t) {
    var time = t * 0.001, dt = Math.min((t - last) / 1000 || 0.016, 0.05); last = t; frameN++;

    var max = document.documentElement.scrollHeight - innerHeight;
    var target = max > 0 ? scrollY / max : 0;
    prevWalk = walk; walk += (target - walk) * 0.05;
    smooth.lerp(mouse, 0.06);

    /* interior mode blend (0 = orbiting outside, 1 = sitting in the driver's seat) */
    inT = wantInside ? Math.min(1, inT + dt / 1.6) : Math.max(0, inT - dt / 1.6);
    var e = inT * inT * (3 - 2 * inT);
    viewE = e;
    if (inT > 0 || lastIn > 0) { fovCur += (fovT - fovCur) * 0.15; applyView(); }
    lastIn = inT;
    if (!wantInside && inT === 0 && lowShown) { lowHidden.forEach(function (o) { o.visible = false; }); lowShown = false; }

    /* turntable pauses while you are inside */
    if (!reduce) carRot += dt * 0.1 * (1 - e);
    car.rotation.y = carRot;

    /* camera orbits the car as you scroll, and leans with the cursor */
    var idle = (reduce || used) ? 0 : time * 0.05;
    var ang = -0.5 + walk * Math.PI * 3.2 + smooth.x * 0.6 + idle;
    var rad = 10.5 + Math.sin(walk * Math.PI * 4) * 2.2;
    if (camera.aspect < 0.85) rad *= 1.4;
    var h = 2.6 + Math.sin(walk * Math.PI * 2 + 1) * 1.4 + smooth.y * 1.7;
    camera.position.set(Math.cos(ang) * rad, Math.max(h, 0.9), Math.sin(ang) * rad);
    var lookY = 1 + smooth.y * 0.3;
    if (inT > 0 && interiorReady) {
      /* look around from the driver's seat (drag, or just move the mouse) */
      var ty = lookYawT - (touch ? 0 : mouse.x * 0.25), tp = lookPitchT + (touch ? 0 : mouse.y * 0.15);
      lookYaw += (ty - lookYaw) * 0.14; lookPitch += (tp - lookPitch) * 0.14;
      car.updateMatrixWorld(true);
      eyeW.copy(eyeLocal); car.localToWorld(eyeW);
      var cp = Math.cos(lookPitch);
      lookDir.set(Math.cos(lookYaw) * cp, Math.sin(lookPitch), -Math.sin(lookYaw) * cp);
      lookW.copy(eyeLocal).add(lookDir); car.localToWorld(lookW);
      camera.position.lerp(eyeW, e);
      oLook.set(0, lookY, 0).lerp(lookW, e);
      camera.lookAt(oLook);
    } else camera.lookAt(0, lookY, 0);
    flash.intensity = 3.4 * (1 - e); glow.intensity = 1.5 * (1 - e); cabinLight.intensity = 1.6 * e;

    /* flashlight follows the cursor ray across the floor / car */
    ray.setFromCamera(smooth, camera);
    if (!ray.ray.intersectPlane(plane, hit) || hit.distanceTo(camera.position) > 32) {
      hit.copy(camera.position).addScaledVector(ray.ray.direction, 16);
    }
    flash.position.copy(camera.position).add(v.set(0, 0.6, 0));
    flashTarget.position.copy(hit);
    glow.position.set(hit.x, hit.y + 1.1, hit.z);

    /* hover detection on the car (every other frame) */
    if (frameN % 2 === 0) {
      if (wantInside) hoverCar = false;
      else { ray.setFromCamera(mouse, camera); hoverCar = ray.intersectObject(car, true).length > 0; }
      if (ring) ring.classList.toggle('paint', hoverCar);
    }

    /* car: slow turntable, paint blends to the section colour, wheels spin with scroll */
    paint.color.lerp(targetColor, 0.05);
    for (var pmI = 0; pmI < paintMats.length; pmI++) paintMats[pmI].color.lerp(targetColor, 0.05);
    var spin = (walk - prevWalk) * 260;
    for (var w = 0; w < wheels.length; w++) wheels[w].rotation.z -= spin + (reduce ? 0 : dt * 0.8);
    for (var gw = 0; gw < glbWheels.length; gw++) glbWheels[gw].rotation.x += spin + (reduce ? 0 : dt * 0.8);

    /* sweeping shine light, brighter while showing coatings */
    var sa = time * 0.6;
    sweep.position.set(Math.cos(sa) * 5.2, 1.7 + Math.sin(sa * 1.7) * 0.6, Math.sin(sa) * 5.2);
    var si = (mode === 'wash-packages' || mode === 'paints') ? 3.4 : 1.6;
    sweep.intensity += (si - sweep.intensity) * 0.05;
    tableRing.material.color.lerp(targetColor, 0.05);

    /* welding sparks */
    weldT -= dt;
    if (weldT <= 0) {
      weldT = (mode === 'services' || mode === 'home') ? rnd(0.5, 1.2) : rnd(2, 4);
      for (var s = 0; s < 22; s++) {
        var a = rnd(0, 6.283), sp = rnd(1.5, 4.5);
        sparks.emit(6.5 + rnd(-0.3, 0.3), 1.15, -3.5 + rnd(-0.3, 0.3), Math.cos(a) * sp, rnd(2, 5), Math.sin(a) * sp, ORANGE, rnd(0.4, 1));
      }
      weldLight.intensity = 3.5;
    }
    weldLight.intensity *= 0.86;

    /* spray gun: paint mist in the painting section, water spray in the wash section */
    var spraying = mode === 'painting' || mode === 'wash-packages';
    gun.visible = spraying;
    if (spraying) {
      var gx = Math.sin(time * 1.2) * 2.4, gy = 1.05 + Math.sin(time * 0.8) * 0.35, gz = 3.6;
      gun.position.set(gx, gy, gz); gun.lookAt(gx, gy, 0);
      tmp.copy(mode === 'painting' ? paint.color : tmp.setHex(0x7dd3fc)).multiplyScalar(1.4);
      emitAcc += dt * (low ? 110 : 170);
      while (emitAcc > 1) {
        emitAcc -= 1;
        mist.emit(gx + rnd(-0.05, 0.05), gy + rnd(-0.05, 0.05), gz - 0.4, rnd(-0.35, 0.35), rnd(-0.25, 0.25), -rnd(3.2, 4.6), tmp, 0.55);
      }
    }
    sparks.update(dt); mist.update(dt);

    /* dust motes drift and dodge the flashlight */
    for (var i = 0; i < D; i++) {
      v.copy(home[i]);
      v.y += Math.sin(time * 0.6 + i) * 0.4; v.x += Math.cos(time * 0.4 + i * 1.7) * 0.35;
      away.subVectors(v, hit); var dd = away.length();
      if (dd < 4) v.addScaledVector(away.normalize(), 4 - dd);
      v.toArray(dp, i * 3);
    }
    dg.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);

    if (ring) {
      rx += (px - rx) * 0.18; ry += (py - ry) * 0.18;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      dot.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
    }
  }

  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', function () {
    last = 0; renderer.setAnimationLoop(document.hidden ? null : frame);
  });
})();
