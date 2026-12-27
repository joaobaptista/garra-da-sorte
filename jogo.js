/* Desenho 3D, controles, som e placar. A física está em fisica.js, as pelúcias em bichos.js. */
(async function () {
  'use strict';
  const $ = i => document.getElementById(i), E = Bichos.especies, C = v => new THREE.Color(v);
  const calmoVisual = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // --- o que fica guardado neste navegador
  const SV = Object.assign({ fichas: 10, premios: {}, nivel: 'normal', recorde: {}, modo: 'justa', som: true }, (() => { try { return JSON.parse(localStorage.garra || '{}'); } catch { return {}; } })());
  // cada nível muda a física: força do aperto, firmeza na subida, atrito, balanço, velocidade e tempo
  const NIVEIS = {
    facil: { nome: 'Fácil', torque: 180, segura: 1, atrito: 1.3, freio: 4, vel: 3, tempo: 40 },
    normal: { nome: 'Normal', torque: 60, segura: .8, atrito: .55, freio: 2, vel: 3.3, tempo: 20 },
    dificil: { nome: 'Difícil', torque: 32, segura: .75, atrito: .4, freio: 1.2, vel: 3.8, tempo: 15 },
    mestre: { nome: 'Mestre', torque: 26, segura: .7, atrito: .33, freio: .7, vel: 4.4, tempo: 10 }
  }, ORDEM = Object.keys(NIVEIS);
  if (!NIVEIS[SV.nivel]) SV.nivel = 'normal';
  let nivelJogada = SV.nivel;
  const salvar = () => { try { localStorage.garra = JSON.stringify(SV); } catch {} };

  if (!window.THREE) { $('carregaTxt').textContent = 'Não consegui carregar o 3D. Confira a conexão e recarregue.'; return; }
  let R3;
  try { R3 = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch { $('carregaTxt').textContent = 'Este navegador está sem 3D (WebGL). Tente em outro navegador.'; return; }
  await Promise.race([Promise.all([document.fonts.load('400 40px "Titan One"'), document.fonts.load('900 40px Nunito')]).catch(() => {}), new Promise(r => setTimeout(r, 1800))]);
  await new Promise(r => setTimeout(r, 30));

  const cena = $('cena');
  cena.prepend(R3.domElement);
  R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = C(0x0f8c8c);
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 120);

  // --- luz e reflexos
  {
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1);
    const cx = (c, x, y, z, a, b, d, k = 1) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(a, b, d); s.add(m); };
    cx(0x4a5a60, 0, 0, 0, 20, 14, 20); cx(0xffffff, 0, 6.5, 0, 12, .2, 3, 7); cx(0xffffff, -9, 1, 4, .2, 9, 2, 5); cx(0xffd23c, 9, 0, 3, .2, 9, 4, 2); cx(0xd8201f, 0, -5, 9, 14, 3, .2, 2); cx(0x1b1418, 0, 0, 9.5, 20, 3, .2);
    const p = new THREE.PMREMGenerator(R3); S.environment = p.fromScene(s, .03).texture; p.dispose();
  }
  S.add(new THREE.HemisphereLight(0xffffff, 0xe0b09a, 2.1));
  const sol = new THREE.DirectionalLight(0xfff4e0, 2.3); sol.position.set(4, 17, 9); sol.target.position.set(0, 2, 0);
  sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -.0006; sol.shadow.normalBias = .05; sol.shadow.radius = 4;
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -9, near: 2, far: 32 }); S.add(sol, sol.target);

  // --- texturas pintadas
  function tela(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  function estrela(g, x, y, r, cor) { g.fillStyle = cor; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  const letreiro = tela(1024, 220, (g, w, h) => {
    g.fillStyle = '#d8201f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffcf1a'; for (let i = 0; i < 26; i++) for (const y of [16, h - 16]) { g.beginPath(); g.arc(20 + i * 39.4, y, 8, 0, 7); g.fillStyle = i % 2 ? '#fff6c8' : '#ffcf1a'; g.fill(); }
    let fs = 124; do g.font = `400 ${fs -= 4}px "Titan One",Nunito,sans-serif`; while (g.measureText('Garra da Sorte').width > 860); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = '#7a0d12'; g.strokeText('Garra da Sorte', w / 2, h / 2 + 10); g.fillStyle = '#fff'; g.fillText('Garra da Sorte', w / 2, h / 2 + 4);
  });
  const fundo = tela(1000, 1160, (g, w, h) => { // polvo mascote com coroa e varinhas de estrela
    g.fillStyle = '#19b8c4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3fd0d6'; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.moveTo(500, 470); g.lineTo(500 + 1300 * Math.cos(a), 470 + 1300 * Math.sin(a)); g.lineTo(500 + 1300 * Math.cos(a + .2), 470 + 1300 * Math.sin(a + .2)); g.fill(); }
    [[120, 210, 44], [880, 170, 52], [90, 560, 30], [915, 600, 36], [250, 90, 26], [740, 70, 24]].forEach(s => estrela(g, ...s, '#fff3a8'));
    g.lineCap = 'round';
    const t = (p, l, c) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(...p.slice(2)); g.stroke(); };
    [[420, 640, 250, 760, 130, 640, 190, 440], [580, 640, 750, 760, 870, 640, 810, 440], [440, 680, 330, 900, 180, 860, 120, 980], [560, 680, 670, 900, 820, 860, 880, 980], [480, 690, 460, 860, 360, 940, 340, 1100], [520, 690, 540, 860, 640, 940, 660, 1100]].forEach(p => { t(p, 92, '#5c24a8'); t(p, 74, '#8d4fe6'); });
    [[190, 400], [810, 400]].forEach(p => { g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.moveTo(p[0], p[1] + 70); g.lineTo(p[0], p[1] - 60); g.stroke(); estrela(g, p[0], p[1] - 90, 62, '#ff7a1a'); estrela(g, p[0], p[1] - 90, 44, '#ffcf1a'); });
    g.fillStyle = '#5c24a8'; g.beginPath(); g.ellipse(500, 470, 246, 262, 0, 0, 7); g.fill();
    g.fillStyle = '#8d4fe6'; g.beginPath(); g.ellipse(500, 464, 234, 250, 0, 0, 7); g.fill();
    g.fillStyle = '#b07cf5'; g.beginPath(); g.ellipse(425, 330, 70, 42, -.6, 0, 7); g.fill();
    g.fillStyle = '#ffcf1a'; g.strokeStyle = '#d88a00'; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); g.moveTo(385, 240); g.lineTo(365, 110); g.lineTo(440, 170); g.lineTo(500, 80); g.lineTo(560, 170); g.lineTo(635, 110); g.lineTo(615, 240); g.closePath(); g.fill(); g.stroke();
    for (const x of [410, 590]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 450, 66, 78, 0, 0, 7); g.fill(); g.fillStyle = '#23103f'; g.beginPath(); g.ellipse(x + (500 - x) * .16, 470, 36, 46, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 14, 448, 14, 0, 7); g.fill(); }
    g.fillStyle = '#ff8fc0'; for (const x of [322, 678]) { g.beginPath(); g.ellipse(x, 548, 36, 24, 0, 0, 7); g.fill(); }
    g.fillStyle = '#3d1470'; g.beginPath(); g.moveTo(430, 560); g.quadraticCurveTo(500, 590, 570, 560); g.quadraticCurveTo(555, 650, 500, 650); g.quadraticCurveTo(445, 650, 430, 560); g.fill();
    g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(500, 632, 36, 18, 0, 0, 7); g.fill();
  });

  // --- gabinete
  const std = (color, roughness = .35, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .5, ...o });
  const AM = std(0xffd01a, .35, 0, { emissive: 0x3a2600 }), VM = std(0xd8201f), CR = std(0xf2f4f6, .16, 1, { envMapIntensity: 1.3 }), PT = std(0x221a1f, .5), AZ = std(0x1c7fd6, .35, .2);
  const caixa = (m, x, y, z, a, b, c, sh) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), m); o.position.set(x, y, z); o.receiveShadow = !!sh; S.add(o); return o; };
  const bx = 5.35, bz = 4.35, topo = 12.3;
  for (const x of [-bx, bx]) for (const z of [-bz, bz]) caixa(AM, x, topo / 2 - 3, z, .62, topo + 6, .62);
  for (const x of [-bx, bx]) { caixa(AM, x, -.55, 0, .6, 1.1, 8.4); caixa(AM, x, topo, 0, .6, .7, 8.4); caixa(VM, x, -4, 0, .5, 6, 8.4); }
  caixa(AM, 0, -.5, bz, 10.4, 1, .6);
  caixa(VM, 0, -4, bz, 10.4, 6, .5);
  caixa(AM, 0, topo + .1, bz, 10.4, .5, .6);
  { const o = caixa(VM, 0, -1.7, bz + .75, 11.6, .5, 2); o.rotation.x = .35; caixa(AM, 0, -2.35, bz + 1.72, 11.8, .5, .2); }
  { const m = caixa([AM, AM, AM, AM, new THREE.MeshBasicMaterial({ map: letreiro }), AM], 0, topo + 1.5, .1, 11.4, 2.45, 9.2); m.material.forEach(x => x.needsUpdate = true); }
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 12.1), std(0xffffff, .8, 0, { map: fundo, envMapIntensity: .7 })); p.position.set(0, 6, -4.3); p.receiveShadow = true; S.add(p); }
  const FEL = std(0x5b2aa6, 1);
  { const sh = new THREE.Shape(); [[-5.1, 4.1], [5.1, 4.1], [5.1, -4.1], [-1.7, -4.1], [-1.7, -.7], [-5.1, -.7]].forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p)); const o = new THREE.Mesh(new THREE.ShapeGeometry(sh), FEL); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; S.add(o); }
  caixa(PT, -3.4, -4, 2.4, 3.4, .1, 3.4); caixa(PT, -3.4, -2.05, .62, 3.5, 4, .1); caixa(PT, -1.62, -2.05, 2.4, .1, 4, 3.5); caixa(PT, -5.03, -2.05, 2.4, .1, 4, 3.5);
  // tubos de luz
  for (const x of [-4.95, 4.95]) for (const z of [-4.05, 3.95]) caixa(new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), x, 6, z, .1, 11.4, .1);
  // vidro
  const VD = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tela(256, 256, g => { g.clearRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.13)'; g.beginPath(); g.moveTo(60, 0); g.lineTo(108, 0); g.lineTo(18, 256); g.lineTo(-30, 256); g.fill(); g.beginPath(); g.moveTo(122, 0); g.lineTo(136, 0); g.lineTo(46, 256); g.lineTo(32, 256); g.fill(); }) });
  const vidro = (w, x, z, ry) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 12), VD); o.position.set(x, 6, z); o.rotation.y = ry; o.renderOrder = 9; S.add(o); };
  vidro(10.2, 0, 4.45, 0); vidro(8.2, 5.4, 0, Math.PI / 2); vidro(8.2, -5.4, 0, -Math.PI / 2);
  const AC = new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: .2, roughness: .1, depthWrite: false }), BR = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ch = Fisica.CHUTE;
  { const a = caixa(AC, ch.x, ch.h / 2, (ch.z + 4) / 2, .07, ch.h, 4 - ch.z), b = caixa(AC, (ch.x - 5) / 2, ch.h / 2, ch.z, 5 + ch.x, ch.h, .07); a.renderOrder = b.renderOrder = 7;
    caixa(BR, ch.x, ch.h, (ch.z + 4) / 2, .09, .09, 4 - ch.z); caixa(BR, (ch.x - 5) / 2, ch.h, ch.z, 5 + ch.x, .09, .09); caixa(BR, ch.x, ch.h / 2, ch.z, .09, ch.h, .09); }
  // parede e piso do salão
  { const p = new THREE.Mesh(new THREE.PlaneGeometry(90, 26), new THREE.MeshBasicMaterial({ color: 0x0f8c8c })); p.position.set(0, 7, -9); S.add(p);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), new THREE.MeshBasicMaterial({ color: 0x0a6a70 })); r.position.set(0, -7, -8.9); S.add(r); }

  // --- pelúcia: pelo em camadas
  const CAM = 5, PELO = .085;
  function matPelo() {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, envMapIntensity: 0 });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sh;attribute vec3 semente;varying float vSh;varying vec3 vB;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSh=sh;vB=semente;transformed+=objectNormal*sh*${PELO.toFixed(3)};`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vSh;varying vec3 vB;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 g=vB*19.,ce=floor(g),rr=h3(ce);float d=length(fract(g)-.5-(rr-.5)*.35);
if(vSh>.01&&d>.72*(1.-vSh*.8)*(.55+.6*rr.x))discard;
diffuseColor.rgb*=mix(.68,1.12,vSh)*(.92+.16*rr.y);`)
        .replace('#include <opaque_fragment>', `float bo=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.5);outgoingLight+=diffuseColor.rgb*bo*.35;\n#include <opaque_fragment>`);
    };
    return m;
  }
  const MP = matPelo(), ML = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, envMapIntensity: .8 });
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), eu = new THREE.Euler();
  function junta(prims, camadas, pelo) { // junta elipsoides numa malha só
    const P = [], N = [], K = [], SH = [], SE = [], I = [];
    for (const [x, y, z, rx, ry, rz, cor, gz = 0, gx = 0] of prims) {
      const big = Math.max(rx, ry, rz), g = new THREE.SphereGeometry(1, big > .6 ? 20 : big > .3 ? 14 : 9, big > .6 ? 14 : big > .3 ? 10 : 7), c = C(cor);
      m4.compose(v1.set(x, y, z), q4.setFromEuler(eu.set(gx, 0, gz)), v2.set(rx, ry, rz)); g.applyMatrix4(m4);
      const a = g.attributes.position, n = g.attributes.normal;
      for (const s of camadas) {
        const o = P.length / 3;
        for (let i = 0; i < a.count; i++) {
          P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r, c.g, c.b);
          SH.push(s); SE.push(a.getX(i) + 40, a.getY(i) + 40, a.getZ(i) + 40);
        }
        for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o);
      }
    }
    const G = new THREE.BufferGeometry(), at = (n, v, k) => G.setAttribute(n, new THREE.Float32BufferAttribute(v, k));
    at('position', P, 3); at('normal', N, 3); at('color', K, 3); if (pelo) { at('sh', SH, 1); at('semente', SE, 3); }
    G.setIndex(I); return G;
  }
  const camadas = Array.from({ length: CAM }, (_, i) => (i + 1) / CAM);
  const GEO = E.map(e => e.partes.map(p => ({ base: junta(p.f, [0], true), pelo: junta(p.f, camadas, true), liso: p.d && p.d.length ? junta(p.d, [0]) : null })));
  function avulsa(s) { const g = new THREE.Group(); GEO[s].forEach((G, i) => { const h = new THREE.Group(); h.position.set(...E[s].partes[i].p); h.add(new THREE.Mesh(G.base, MP), new THREE.Mesh(G.pelo, MP)); if (G.liso) h.add(new THREE.Mesh(G.liso, ML)); g.add(h); }); return g; }

  // --- mundo
  let duelo = null; // { nivel, acaba, pontos } durante o duelo online
  let aoFim = () => {}, aoMudar = () => {};
  const W = Fisica.criar(E, Bichos.lista, { evento: (t, v) => { if (t === 'fase') aoMudar(v); if (t === 'fim') aoFim(v); if (t === 'premio') som.baque(); } });
  const aplica = () => { const nv = duelo ? duelo.nivel : SV.nivel, { nome, ...f } = NIVEIS[nv]; Object.assign(W.cfg, f, { modo: duelo ? 'justa' : SV.modo }); nivelJogada = nv; $('bAjustes').textContent = 'Nível: ' + nome; };
  aplica(); W.encher();

  const grupos = E.map((e, s) => {
    const bs = W.bodies.filter(b => b.s === s);
    return { ids: bs.map(b => W.bodies.indexOf(b)), ms: GEO[s].map(G => [[G.base, MP, 1], [G.pelo, MP, 0], [G.liso, ML, 0]].filter(x => x[0]).map(([g, m, sh]) => {
      const o = new THREE.InstancedMesh(g, m, bs.length); o.castShadow = !!sh; o.receiveShadow = true; o.frustumCulled = false; S.add(o); return o; })) };
  });
  const NADA = new THREE.Matrix4().makeScale(0, 0, 0);
  function poseBichos(src = W) {
    for (const g of grupos) {
      g.ids.forEach((id, i) => {
        const b = src.bodies[id], X = src.X;
        const r = W.mat(b.q);
        g.ms.forEach((ms, p) => {
          if (b.vivo) { const k = (b.a + p) * 3; m4.set(r[0], r[1], r[2], X[k], r[3], r[4], r[5], X[k + 1], r[6], r[7], r[8], X[k + 2], 0, 0, 0, 1); }
          ms.forEach(o => o.setMatrixAt(i, b.vivo ? m4 : NADA));
        });
      });
      g.ms.forEach(ms => ms.forEach(o => o.instanceMatrix.needsUpdate = true));
    }
  }

  // --- garra, cabo e trilhos
  const cil = (m, r1, r2, h, y, pai) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 28), m); o.position.y = y; o.castShadow = true; pai.add(o); return o; };
  const garra = new THREE.Group(); S.add(garra);
  cil(CR, .3, .3, .9, .65, garra); cil(AZ, .42, .42, .42, .32, garra); cil(PT, .32, .16, .14, 1.16, garra); cil(CR, .5, .5, .13, .05, garra); cil(CR, .34, .22, .34, -.18, garra);
  const dedos = Fisica.AZ.map(az => {
    const g = new THREE.Group(), d = new THREE.Group(); g.rotation.y = -az; g.add(d); garra.add(g);
    const p0 = Fisica.FINGER[0]; d.position.set(p0[0], p0[1], 0);
    const cv = new THREE.CatmullRomCurve3(Fisica.FINGER.map(p => new THREE.Vector3(p[0] - p0[0], p[1] - p0[1], 0)), false, 'centripetal');
    const t = new THREE.Mesh(new THREE.TubeGeometry(cv, 32, .085, 10), CR); t.castShadow = true; d.add(t);
    const f = Fisica.FINGER[4], bola = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), CR); bola.position.set(f[0] - p0[0], f[1] - p0[1], 0); d.add(bola);
    const jt = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .24, 16), PT); jt.rotation.x = Math.PI / 2; d.add(jt);
    return d;
  });
  const cabo = new THREE.Group(); S.add(cabo);
  { const voltas = 24; const cv = new (class extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * voltas * 6.2832; return o.set(Math.cos(a) * .17 + .12, -t, Math.sin(a) * .17); } })();
    cabo.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 330, .035, 5), PT)); const aco = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6), CR); aco.position.y = -.5; cabo.add(aco); }
  const yT = Fisica.BOX.top;
  for (const x of [-4.7, 4.7]) caixa(CR, x, yT + .35, 0, .16, .16, 8.3);
  const viga = new THREE.Group(); S.add(viga);
  for (const z of [-.24, .24]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 9.5, 12), CR); o.rotation.z = Math.PI / 2; o.position.set(0, yT + .35, z); viga.add(o); }
  for (const x of [-4.7, 4.7]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.36, .5, .9), PT); o.position.set(x, yT + .35, 0); viga.add(o); }
  const carro = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, .95), AZ); carro.castShadow = true; S.add(carro);
  function poseGarra(src = W) {
    const T = src.T, H = src.H, u = src.up();
    viga.position.z = T.z; carro.position.set(T.x, yT + .35, T.z);
    garra.position.set(...H); garra.quaternion.setFromUnitVectors(v1.set(0, 1, 0), v2.set(...u));
    dedos.forEach((d, i) => d.rotation.z = src.F[i].a);
    const ax = H[0] + u[0] * 1.15, ay = H[1] + u[1] * 1.15, az = H[2] + u[2] * 1.15;
    v2.set(ax - T.x, ay - yT, az - T.z); const l = Math.max(.05, v2.length());
    cabo.position.set(T.x, yT, T.z); cabo.scale.set(1, l, 1); cabo.quaternion.setFromUnitVectors(v1.set(0, -1, 0), v2.normalize());
  }

  // --- som
  const som = (() => {
    let ac, mot, mf, alvo = 0;
    const tom = (f, t, d, tp = 'square', g = .07, f2) => { if (!ac || !SV.som) return; const o = ac.createOscillator(), a = ac.createGain(), n = ac.currentTime + t; o.type = tp; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(a).connect(ac.destination); o.start(n); o.stop(n + d); };
    return {
      liga() { if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); const o = ac.createOscillator(), f = ac.createBiquadFilter(); mf = o; o.type = 'sawtooth'; o.frequency.value = 80; f.type = 'lowpass'; f.frequency.value = 420; mot = ac.createGain(); mot.gain.value = 0; o.connect(f).connect(mot).connect(ac.destination); o.start(); },
      motor(v, freq = 80) { if (!ac) return; v = SV.som ? v : 0; if (v === alvo && freq === mf._f) return; alvo = v; mf._f = freq; mot.gain.setTargetAtTime(v, ac.currentTime, .04); mf.frequency.setTargetAtTime(freq, ac.currentTime, .06); },
      ficha() { tom(988, 0, .09); tom(1319, .09, .35); }, botao() { tom(240, 0, .16, 'square', .06, 90); }, tique() { tom(880, 0, .05, 'square', .04); },
      garra() { tom(160, 0, .1, 'sawtooth', .06, 60); }, baque() { tom(120, 0, .25, 'sine', .3, 45); },
      ganhou() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tom(f, i * .11, .22)); }, perdeu() { [392, 370, 349, 294].forEach((f, i) => tom(f, i * .16, .24, 'triangle', .13)); }
    };
  })();

  // --- câmera
  let yaw = 0, yawA = 0, pit = .13, pitA = .13, lado = false, dist = 40;
  function tamanho() {
    const w = cena.clientWidth, h = cena.clientHeight; if (!w || !h) return;
    R3.setPixelRatio(Math.min(devicePixelRatio || 1, qual)); R3.setSize(w, h, false);
    cam.aspect = w / h; const t = Math.tan(cam.fov * Math.PI / 360);
    dist = Math.max((duelo ? 13.6 : 16.6) / 2 / t, 11.9 / 2 / t / cam.aspect) + 5; cam.updateProjectionMatrix();
  }
  let qual = 2;
  const alvoY = () => duelo ? 5.6 : 6.1;
  function poseCam() {
    cam.position.set(Math.sin(yaw) * Math.cos(pit) * dist, alvoY() + Math.sin(pit) * dist, Math.cos(yaw) * Math.cos(pit) * dist); cam.lookAt(0, alvoY(), 0);
  }
  { let id = null, x0, y0, a0, b0; const c = R3.domElement;
    c.addEventListener('pointerdown', e => { if (show) { fechaShow(); return; } id = e.pointerId; c.setPointerCapture(id); x0 = e.clientX; y0 = e.clientY; a0 = yawA; b0 = pitA; });
    c.addEventListener('pointermove', e => { if (e.pointerId !== id) return; yawA = Math.max(-1.45, Math.min(1.45, a0 - (e.clientX - x0) * .006)); pitA = Math.max(.02, Math.min(.6, b0 + (e.clientY - y0) * .004)); marcaLado(Math.abs(yawA) > .9); });
    for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => id = null); }
  const marcaLado = v => { lado = v; $('bLado').setAttribute('aria-pressed', v); $('bLado').textContent = v ? 'De frente' : 'De lado'; };
  $('bLado').onclick = () => { marcaLado(!lado); yawA = lado ? 1.32 : 0; pitA = .13; };

  // --- mostrar o prêmio + confete
  let show = null, showT = 0; const palco = new THREE.Group(); S.add(palco);
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .26), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 110); conf.visible = false; conf.frustumCulled = false; S.add(conf);
  const cp = Array.from({ length: 110 }, (_, i) => { conf.setColorAt(i, C([0xffcf1a, 0xffffff, 0x8a4be0, 0xff5a36, 0x19b8c4][i % 5])); return { x: 0, y: 0, z: 0, a: 0, b: 0, c: 0, r: 0 }; });
  function mostra(s) {
    fechaShow(); show = avulsa(s); showT = 0; palco.add(show); conf.visible = !calmoVisual;
    cp.forEach(p => { p.x = (Math.random() - .5) * 2; p.y = -1; p.z = (Math.random() - .5) * 2; p.a = (Math.random() - .5) * 11; p.b = 5 + Math.random() * 9; p.c = (Math.random() - .5) * 4; p.r = Math.random() * 6; });
  }
  function fechaShow() { if (show) { palco.remove(show); show = null; conf.visible = false; } }
  function poseShow(dt) {
    if (!show) return; showT += dt; if (showT > 4.2) { fechaShow(); return; }
    const d = dist * .5; cam.getWorldDirection(v1); palco.position.copy(cam.position).addScaledVector(v1, d); palco.quaternion.copy(cam.quaternion);
    const e = Math.min(1, showT / .5), k = 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2); // chega com um pulinho
    const larg = Math.min(1, cam.aspect * 1.25); show.scale.setScalar(Math.max(.01, k) * 1.08 * larg); show.rotation.y = calmoVisual ? 0 : Math.sin(showT * 1.8) * .75; show.position.y = -.6 * larg;
    cp.forEach((p, i) => { p.x += p.a * dt; p.y += p.b * dt; p.z += p.c * dt; p.b -= 11 * dt; p.a *= .985; q4.setFromEuler(eu.set(p.r + showT * 5, showT * 4 + p.r, p.r)); m4.compose(v2.set(p.x, p.y, p.z), q4, v1.set(1, 1, 1)); m4.premultiply(palco.matrixWorld); conf.setMatrixAt(i, m4); });
    conf.instanceMatrix.needsUpdate = true;
  }

  // --- retratos para a coleção
  const fotos = [];
  function retratos() {
    if (fotos.length) return;
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, .1, 50), l = new THREE.DirectionalLight(0xffffff, 2.4), alvo = new THREE.WebGLRenderTarget(192, 192, { samples: 4, colorSpace: THREE.SRGBColorSpace });
    l.position.set(3, 6, 6); s.add(l, new THREE.HemisphereLight(0xffffff, 0xe0b0a0, 1.6)); s.environment = S.environment;
    const px = new Uint8Array(192 * 192 * 4), cv = document.createElement('canvas'); cv.width = cv.height = 192; const g = cv.getContext('2d');
    const cor = R3.getClearColor(new THREE.Color()).clone(), al = R3.getClearAlpha();
    E.forEach((_, i) => {
      const p = avulsa(i), b = new THREE.Box3().setFromObject(p), m = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()).length(); s.add(p);
      c.position.set(m.x + t * .75, m.y + t * .45, m.z + t * 1.95); c.lookAt(m);
      R3.setRenderTarget(alvo); R3.setClearColor(0, 0); R3.clear(); R3.render(s, c); R3.readRenderTargetPixels(alvo, 0, 0, 192, 192, px); s.remove(p);
      const im = g.createImageData(192, 192); for (let y = 0; y < 192; y++) im.data.set(px.subarray((191 - y) * 768, (192 - y) * 768), y * 768);
      // o alvo sai em luz linear: converte para sRGB
      for (let k = 0; k < im.data.length; k++) if (k % 4 < 3) { const v = im.data[k] / 255; im.data[k] = 255 * (v < .0031 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055); }
      g.putImageData(im, 0, 0); fotos.push(cv.toDataURL());
    });
    R3.setRenderTarget(null); R3.setClearColor(cor, al); alvo.dispose();
  }
  const total = () => Object.values(SV.premios).reduce((a, b) => a + b, 0);
  function grade() {
    retratos();
    $('grade').innerHTML = E.map((e, i) => { const q = SV.premios[e.nome] || 0; return `<li class="${q ? '' : 'nao'}"><img src="${fotos[i]}" alt="">${q ? e.nome : e.raro ? 'Rara: só uma' : 'Falta ganhar'}<b>${q ? '×' + q : ''}</b>${q && NIVEIS[SV.recorde[e.nome]] ? `<span>${NIVEIS[SV.recorde[e.nome]].nome}</span>` : ''}</li>`; }).join('');
  }

  // --- painel
  let avisoT;
  function aviso(t, ms = 2600) { clearTimeout(avisoT); $('aviso').textContent = t; $('aviso').classList.remove('off'); if (ms) avisoT = setTimeout(() => $('aviso').classList.add('off'), ms); }
  let ult = '';
  function placar() {
    const p = W.jogo.fase === 'parada', m = W.jogo.fase === 'mover', t = Math.ceil(p ? NIVEIS[duelo ? duelo.nivel : SV.nivel].tempo : W.jogo.resta);
    const k = [p, m, t, SV.fichas, total(), duelo && duelo.pontos, duelo && acabou()].join(); if (k === ult) return; ult = k;
    if (m && t <= 5) som.tique();
    $('tempo').textContent = t; $('fichas').textContent = duelo ? '∞' : SV.fichas; if (duelo) $('duP1').textContent = duelo.pontos; $('qtd').textContent = total(); $('ledT').className = m && t <= 5 ? 'fim' : '';
    const b = $('ficha'); b.disabled = !p || !!(duelo && tempoDuelo() <= 0); b.textContent = p ? duelo ? 'Nova jogada' : (SV.fichas ? 'Inserir ficha' : 'Pegar 10 fichas') : m ? 'Mire bem' : 'Torça…'; b.classList.toggle('pisca', p);
    $('solta').classList.toggle('no', !m);
  }
  function inserir() {
    som.liga(); if (W.jogo.fase !== 'parada') return; fechaShow();
    if (duelo) { if (duelo.comeca <= Date.now() && tempoDuelo() > 0) { aplica(); if (W.ficha()) som.ficha(); } return; }
    if (!SV.fichas) { SV.fichas = 10; salvar(); som.ficha(); aviso('Mais 10 fichas por conta da casa'); return; }
    aplica(); if (W.ficha()) { SV.fichas--; salvar(); som.ficha(); aviso('Mova o joystick e aperte Descer'); }
  }
  function descer() { som.liga(); if (W.botao()) som.botao(); else if (W.jogo.fase === 'parada') aviso(SV.fichas ? 'Insira uma ficha para jogar' : 'Pegue mais fichas para jogar'); }
  $('ficha').onclick = inserir;
  $('solta').addEventListener('pointerdown', e => { e.preventDefault(); $('solta').classList.add('on'); descer(); });
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) $('solta').addEventListener(t, () => $('solta').classList.remove('on'));
  $('solta').addEventListener('click', e => { if (e.detail === 0) descer(); });
  aoMudar = f => { if (f === 'fechar') som.garra(); if (f === 'soltar') som.garra(); if (f === 'abrir' && W.jogo.resta === 0) aviso('Tempo! A garra desceu sozinha'); };
  aoFim = g => {
    if (g.length) {
      g.forEach(s => { const n = E[s].nome; SV.premios[n] = (SV.premios[n] || 0) + 1; if (ORDEM.indexOf(nivelJogada) > ORDEM.indexOf(SV.recorde[n])) SV.recorde[n] = nivelJogada; }); salvar(); if (duelo) duelo.pontos += g.length; else mostra(g[0]); som.ganhou(); Garra.aoCapturar(g.map(s => E[s].nome), nivelJogada);
      aviso(g.length > 1 ? 'Dose dupla! ' + g.map(s => E[s].nome).join(' + ') : E[g[0]].raro ? 'Raríssima! Você ganhou a Capivara!' : 'Você ganhou: ' + E[g[0]].nome + '!', 4200);
    } else { som.perdeu(); aviso(['Quase! Tente mirar no centro do corpo', 'Escapou! Olhe de lado antes de descer', 'Não foi dessa vez. Espere a garra parar de balançar'][W.jogo.jogadas % 3], 3400); }
    if (W.vivos() < 24) { W.repor(); }
  };

  // joystick de 8 direções, como o das máquinas
  let jx = 0, jz = 0; const tc = {};
  { const j = $('joy'); let id = null;
    const mv = e => { const b = j.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / (b.width / 2), y = (e.clientY - b.top - b.height / 2) / (b.height / 2), l = Math.hypot(x, y); if (l < .24) { jx = jz = 0; return; } const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * Math.PI / 4; jx = Math.round(Math.cos(a)); jz = Math.round(Math.sin(a)); };
    j.addEventListener('pointerdown', e => { e.preventDefault(); som.liga(); id = e.pointerId; j.setPointerCapture(id); mv(e); if (W.jogo.fase === 'parada') aviso(SV.fichas ? 'Insira uma ficha para jogar' : 'Pegue mais fichas para jogar'); });
    j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) j.addEventListener(t, () => { id = null; jx = jz = 0; }); }
  const TE = { ArrowLeft: 'e', KeyA: 'e', ArrowRight: 'd', KeyD: 'd', ArrowUp: 'c', KeyW: 'c', ArrowDown: 'b', KeyS: 'b' };
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (TE[e.code]) { tc[TE[e.code]] = 1; e.preventDefault(); }
    else if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); W.jogo.fase === 'parada' ? inserir() : descer(); }
  });
  addEventListener('keyup', e => { if (TE[e.code]) tc[TE[e.code]] = 0; });
  addEventListener('blur', () => { for (const k in tc) tc[k] = 0; });

  $('bPremios').onclick = () => { grade(); $('dPremios').showModal(); };
  $('bAjustes').onclick = () => { for (const k of ['nivel', 'modo']) for (const r of $('fAj').elements[k]) r.checked = r.value === String(SV[k]); $('dAjustes').showModal(); };
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-fecha]')) d.close(); }));
  $('fAj').addEventListener('change', e => { SV[e.target.name] = e.target.value; salvar(); if (W.jogo.fase === 'parada') aplica(); else { $('bAjustes').textContent = 'Nível: ' + NIVEIS[SV.nivel].nome; aviso('Vale a partir da próxima ficha'); } });
  $('fAj').addEventListener('submit', e => e.preventDefault());
  $('mistura').onclick = () => { $('dAjustes').close(); if (W.jogo.fase !== 'parada') { aviso('Espere a jogada terminar'); return; } W.encher(); };
  const pSom = () => { $('bSom').setAttribute('aria-pressed', SV.som); $('bSom').textContent = SV.som ? 'Som ligado' : 'Som desligado'; };
  $('bSom').onclick = () => { SV.som = !SV.som; salvar(); som.liga(); pSom(); }; pSom();

  // --- duelo online: online.js cuida da conexão, aqui ficam o placar e a janelinha do rival
  const tempoDuelo = () => Math.max(0, (duelo.acaba - Math.max(Date.now(), duelo.comeca)) / 1000);
  const acabou = () => !!duelo && tempoDuelo() <= 0 && W.jogo.fase === 'parada';
  const num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  let ri = null, riT = 0, env = [];
  const camR = new THREE.PerspectiveCamera(26, 1, 1, 120);
  function novoRival(fs) {
    ri = { bodies: W.bodies.map(b => ({ s: b.s, a: b.a, n: b.n, rest: b.rest, q: [0, 0, 0, 1], c: [0, 0, 0], vivo: false, alvo: null })), X: new Float64Array(W.X.length), T: { ...W.T }, H: W.H.slice(), F: [0, 1, 2].map(() => ({ a: 0 })), u: [0, 1, 0], up() { return this.u; }, g: null };
    ri.bodies.forEach((b, i) => { if (Array.isArray(fs[i])) W.posar(b, fs[i].map(Number), ri.X); });
  }
  function quadroRival(dt) {
    const k = Math.min(1, dt * 9), mix = (a, b) => a + (b - a) * k;
    if (ri.g) { const g = ri.g; ri.T.x = mix(ri.T.x, g[0]); ri.T.z = mix(ri.T.z, g[1]); for (let d = 0; d < 3; d++) { ri.H[d] = mix(ri.H[d], g[2 + d]); ri.u[d] = mix(ri.u[d], g[5 + d]); ri.F[d].a = mix(ri.F[d].a, g[8 + d]); } const l = Math.hypot(...ri.u) || 1; ri.u = ri.u.map(v => v / l); }
    for (const b of ri.bodies) if (b.alvo) { const s = b.q.reduce((t, v, i) => t + v * b.alvo[3 + i], 0) < 0 ? -1 : 1; W.posar(b, [...b.c.map((v, i) => mix(v, b.alvo[i])), ...b.q.map((v, i) => mix(v, s * b.alvo[3 + i]))], ri.X); }
    const cv = $('duVista'), w = cv.width, h = cv.height, pr = R3.getPixelRatio(), sombra = R3.shadowMap.needsUpdate;
    camR.aspect = w / h; camR.updateProjectionMatrix(); const t = Math.tan(13 * Math.PI / 180), d = Math.max(13 / 2 / t, 11.6 / 2 / t / camR.aspect) + 5; camR.position.set(0, 7.5, d); camR.lookAt(0, 5.7, 0);
    poseBichos(ri); poseGarra(ri); palco.visible = false; R3.shadowMap.needsUpdate = false;
    R3.setViewport(0, 0, w / pr, h / pr); R3.render(S, camR);
    cv.getContext('2d').drawImage(R3.domElement, 0, R3.domElement.height - h, w, h, 0, 0, w, h);
    R3.setViewport(0, 0, cena.clientWidth, cena.clientHeight); R3.shadowMap.needsUpdate = sombra; palco.visible = true;
    poseBichos(); poseGarra();
  }
  let contagem = '';
  function quadroDuelo(dt) {
    riT += dt; if (ri && riT > .12) { quadroRival(riT); riT = 0; }
    const falta = Math.ceil((duelo.comeca - Date.now()) / 1000), t = Math.ceil(tempoDuelo()), txt = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    if ($('duT').textContent !== txt) $('duT').textContent = txt;
    const c = falta > 0 ? String(falta) : acabou() ? 'Tempo!' : ''; if (c !== contagem) { contagem = c; $('conta').textContent = c; if (falta > 0) som.tique(); else if (!c) { som.ficha(); inserir(); } }
  }
  window.Garra = {
    W, SV, aviso, aoCapturar() {}, acabou, nomeNivel: () => NIVEIS[SV.nivel].nome, pontos: () => duelo ? duelo.pontos : 0,
    comecaDuelo(fs, nivel, seg) {
      fechaShow(); W.carregar(fs); novoRival(fs); env = []; contagem = '';
      duelo = { nivel: NIVEIS[nivel] ? nivel : 'normal', comeca: Date.now() + 3000, acaba: Date.now() + 3000 + seg * 1000, pontos: 0 };
      aplica(); $('aviso').classList.add('off'); document.body.classList.add('duelo'); tamanho(); poseBichos(); poseGarra();
    },
    fimDuelo() { if (!duelo) return; duelo = null; ri = null; aplica(); $('conta').textContent = ''; document.body.classList.remove('duelo'); tamanho(); aviso('De volta ao jogo livre'); },
    estado(tudo) { // só manda as pelúcias que mexeram
      const r = v => Math.round(v * 100) / 100, b = [];
      W.foto().forEach((f, i) => { const a = env[i]; if (!tudo && a !== undefined && (f === 0 ? a === 0 : a && f.every((v, k) => Math.abs(v - a[k]) < .03))) return; env[i] = f; b.push(f ? [i, ...f.map(r)] : [i]); });
      return { g: [W.T.x, W.T.z, ...W.H, ...W.up(), ...W.F.map(f => f.a)].map(r), b };
    },
    rival(g, b) { // dados vindos da rede: valida antes de usar
      if (!ri) return; if (Array.isArray(g) && g.length === 11) ri.g = g.map(v => num(v, -15, 15));
      if (Array.isArray(b)) for (const x of b.slice(0, 60)) { const o = Array.isArray(x) && ri.bodies[x[0]]; if (!o) continue; if (x.length === 8) { o.alvo = x.slice(1).map(v => num(v, -40, 60)); if (!o.vivo) W.posar(o, o.alvo, ri.X); } else { o.vivo = false; o.alvo = null; } }
    },
    somFim(v) { v ? som.ganhou() : som.perdeu(); }
  };
  dispatchEvent(new Event('garra-pronta'));

  // --- laço principal
  let ant = 0, ac = 0, lentos = 0, quadros = 0;
  function quadro(dt) {
    const x = Math.max(-1, Math.min(1, jx + (tc.d ? 1 : 0) - (tc.e ? 1 : 0))), z = Math.max(-1, Math.min(1, jz + (tc.b ? 1 : 0) - (tc.c ? 1 : 0)));
    $('haste').style.transform = `translate(${x * 20}px,${z * 20}px)`;
    ac = Math.min(.05, ac + dt);
    let mexeu = false;
    while (ac >= 1 / 60) { ac -= 1 / 60; if (!W.calmo()) { W.tick(1 / 60, x, z); mexeu = true; } }
    const f = W.jogo.fase;
    if (f === 'mover') som.motor(x || z ? .05 : 0, 95); else if (f === 'descer') som.motor(.05, 70); else if (f === 'subir') som.motor(.06, 110); else if (f === 'voltar') som.motor(.05, 95); else som.motor(0);
    if (mexeu) { poseBichos(); poseGarra(); }
    R3.shadowMap.needsUpdate = mexeu;
    const k = calmoVisual ? 1 : 1 - Math.exp(-dt * 7); yaw += (yawA - yaw) * k; pit += (pitA - pit) * k;
    poseCam(); placar(); poseShow(dt);
    if (duelo) quadroDuelo(dt);
    R3.render(S, cam);
  }
  function laco(t) {
    const real = (t - ant) / 1000, dt = Math.min(.05, real); ant = t;
    quadro(dt);
    if (real < .25 && ++quadros > 40) { // celular mais lento: reduz a resolução
      lentos = lentos * .95 + (real > .027 ? .05 : 0); if (lentos > .6 && qual > 1) { qual = Math.max(1, qual - .4); lentos = 0; quadros = 0; tamanho(); }
    }
    requestAnimationFrame(laco);
  }
  R3.shadowMap.autoUpdate = false;
  const ro = new ResizeObserver(() => { tamanho(); poseCam(); R3.render(S, cam); }); ro.observe(cena); tamanho();
  poseBichos(); poseGarra(); R3.shadowMap.needsUpdate = true;
  $('carrega').remove(); aviso('Insira uma ficha para começar', 0);
  if (location.hash === '#teste') window.jogoTeste = { W, quadro, mostra, inserir, SV }; else requestAnimationFrame(t => { ant = t; laco(t); });
})();
