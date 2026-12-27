/* Física da máquina de garra.
   Cada pelúcia é um grupo de esferas macias mantido em forma por "shape matching".
   A garra pende de um cabo, tem peso, e cada dedo fecha com torque limitado:
   a pelúcia só sobe se o atrito e o encaixe aguentarem o peso dela. */
(function (root) {
  'use strict';

  const BOX = { x: 5, z: 4, top: 11.6 };                 // meia largura, meia profundidade, altura do trilho
  const CHUTE = { x: -1.7, z: 0.7, h: 3.5 };             // rampa: canto frontal esquerdo
  const HOME = { x: -3.35, z: 2.35 };
  const LIM = { x0: -3.6, x1: 3.6, z0: -2.7, z1: 2.6 };
  const G = 26, SUB = 4, ITER = 2;
  const FINGER = [[.35, -.15], [1.12, -.72], [1.24, -1.5], [.78, -2.25], [.2, -2.52]]; // perfil fechado (raio, altura)
  const FR = .12, HUBR = .55, OPEN = .72, L0 = 1.3, LMAX = 8.75;
  const AZ = [Math.PI / 2, Math.PI / 2 + 2 * Math.PI / 3, Math.PI / 2 + 4 * Math.PI / 3];
  const HUBW = 1 / 5, FI = 1.1;                          // inverso da massa da garra, inércia do dedo

  function criar(especies, lista, opts) {
    const rnd = opts.rnd || Math.random, emit = opts.evento || (() => {});
    const cfg = { torque: 52, segura: .8, atrito: .5, freio: 2, vel: 3.3, tempo: 20, modo: 'justa', premio: 6 };
    const bodies = [], own = [];
    let n = 0;
    for (const s of lista) {
      const P = especies[s].partes;
      let M = 0, c = [0, 0, 0];
      const m = P.map(p => p.r * p.r);
      m.forEach(v => M += v);
      P.forEach((p, i) => { for (let k = 0; k < 3; k++) c[k] += p.p[k] * m[i] / M; });
      bodies.push({ s, a: n, n: P.length, q: [0, 0, 0, 1], c: [0, 0, 0], vivo: true, m: m.map(v => v / M),
        rest: P.map(p => p.p.map((v, k) => v - c[k])), com: c, lento: 0 });
      P.forEach(() => own.push(bodies.length - 1));
      n += P.length;
    }
    const X = new Float64Array(n * 3), O = new Float64Array(n * 3), V = new Float64Array(n * 3);
    const R = new Float64Array(n), W = new Float64Array(n);
    bodies.forEach(b => especies[b.s].partes.forEach((p, i) => { R[b.a + i] = p.r; W[b.a + i] = 1 / b.m[i]; }));

    // --- garra
    const T = { x: HOME.x, z: HOME.z, vx: 0, vz: 0, L: L0, vl: 0 };
    const H = [HOME.x, BOX.top - L0, HOME.z], Ho = H.slice(), Hv = [0, 0, 0];
    let U = [0, 1, 0];
    const F = [0, 1, 2].map(() => ({ a: 0, o: 0, v: 0 }));
    const J = FINGER.length, Q = new Float64Array(3 * J * 3), Qo = new Float64Array(3 * J * 3), D = new Float64Array(3 * J * 3);
    let torque = 0, alvoL = L0;

    function dedos() {
      const xl = Math.hypot(1 - U[0] * U[0], U[0] * U[1], U[0] * U[2]) || 1;
      const Xx = (1 - U[0] * U[0]) / xl, Xy = -U[0] * U[1] / xl, Xz = -U[0] * U[2] / xl;
      const Zx = Xy * U[2] - Xz * U[1], Zy = Xz * U[0] - Xx * U[2], Zz = Xx * U[1] - Xy * U[0];
      for (let f = 0; f < 3; f++) {
        const c = Math.cos(AZ[f]), s = Math.sin(AZ[f]);
        const rx = c * Xx + s * Zx, ry = c * Xy + s * Zy, rz = c * Xz + s * Zz;
        const ca = Math.cos(F[f].a), sa = Math.sin(F[f].a);
        for (let j = 0; j < J; j++) {
          const lx = FINGER[j][0] - FINGER[0][0], ly = FINGER[j][1] - FINGER[0][1];
          const r = FINGER[0][0] + lx * ca - ly * sa, y = FINGER[0][1] + lx * sa + ly * ca;
          const dr = -lx * sa - ly * ca, dy = lx * ca - ly * sa, k = (f * J + j) * 3;
          Q[k] = H[0] + rx * r + U[0] * y; Q[k + 1] = H[1] + ry * r + U[1] * y; Q[k + 2] = H[2] + rz * r + U[2] * y;
          D[k] = rx * dr + U[0] * dy; D[k + 1] = ry * dr + U[1] * dy; D[k + 2] = rz * dr + U[2] * dy;
        }
      }
    }

    // --- colocar pelúcias
    function soltar(b, x, y, z) {
      const t = () => (rnd() - .5) * .5, u = [t() - .12, (rnd() - .5) * .9, t(), 1], l = Math.hypot(...u) || 1;
      b.q = u.map(v => v / l); b.vivo = true; b.lento = 0;
      const M = mat(b.q);
      for (let i = 0; i < b.n; i++) {
        const r = b.rest[i], k = (b.a + i) * 3;
        for (let d = 0; d < 3; d++) {
          X[k + d] = O[k + d] = [x, y, z][d] + M[d * 3] * r[0] + M[d * 3 + 1] * r[1] + M[d * 3 + 2] * r[2];
          V[k + d] = 0;
        }
      }
      b.c = [x, y, z];
    }
    function vaga() {
      let x, z;
      do { x = (rnd() * 2 - 1) * 3.6; z = (rnd() * 2 - 1) * 2.6; } while (x < CHUTE.x + 1.5 && z > CHUTE.z - 1.5);
      return [x, z];
    }
    function repor() {
      let i = 0;
      for (const b of bodies) if (!b.vivo) { const p = vaga(); soltar(b, p[0], 8 + i * 1.6, p[1]); i++; }
      return i;
    }
    function encher() {
      bodies.forEach((b, i) => { const p = vaga(); soltar(b, p[0], 1.6 + i * .62, p[1]); });
      for (let v = 0; v < 4; v++) {
        for (let i = 0; i < (v ? 150 : 420); i++) fisica(1 / 60);
        const fora = bodies.filter(b => b.c[1] < .2); if (!fora.length) break;
        fora.forEach((b, i) => { const p = vaga(); soltar(b, p[0], 6 + i * 1.6, p[1]); }); // as que caíram na rampa voltam
      }
    }
    // foto da pilha: serve para os dois jogadores do duelo começarem iguais
    const foto = () => bodies.map(b => b.vivo ? [...b.c, ...b.q].map(v => Math.round(v * 1000) / 1000) : 0);
    function posar(b, f, P) { // põe a pelúcia rígida na posição f = [x, y, z, qx, qy, qz, qw]
      const l = Math.hypot(f[3], f[4], f[5], f[6]) || 1;
      b.vivo = true; b.c = [f[0], f[1], f[2]]; b.q = [f[3] / l, f[4] / l, f[5] / l, f[6] / l];
      const M = mat(b.q);
      b.rest.forEach((r, i) => { for (let d = 0; d < 3; d++) P[(b.a + i) * 3 + d] = b.c[d] + M[d * 3] * r[0] + M[d * 3 + 1] * r[1] + M[d * 3 + 2] * r[2]; });
    }
    function carregar(fs) {
      bodies.forEach((b, i) => { b.lento = 0; if (Array.isArray(fs[i])) posar(b, fs[i].map(Number), X); else b.vivo = false; });
      O.set(X); V.fill(0);
      Object.assign(T, { x: HOME.x, z: HOME.z, vx: 0, vz: 0, L: L0, vl: 0 }); alvoL = L0;
      [HOME.x, BOX.top - L0, HOME.z].forEach((v, d) => { H[d] = Ho[d] = v; Hv[d] = 0; }); U = [0, 1, 0];
      F.forEach(f => { f.a = f.o = f.v = 0; }); J0.ganhos = []; J0.resta = 0; J0.fase = 'parada'; dedos();
    }
    function mat(q) {
      const [x, y, z, w] = q;
      return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
        2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
        2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    }

    // --- contatos
    const pares = [];
    function acharPares() {
      pares.length = 0;
      for (let a = 0; a < bodies.length; a++) {
        const A = bodies[a]; if (!A.vivo) continue;
        for (let b = a + 1; b < bodies.length; b++) {
          const B = bodies[b]; if (!B.vivo) continue;
          const x = A.c[0] - B.c[0], y = A.c[1] - B.c[1], z = A.c[2] - B.c[2];
          if (x * x + y * y + z * z > 18) continue;
          for (let i = A.a; i < A.a + A.n; i++) for (let j = B.a; j < B.a + B.n; j++) {
            const dx = X[i * 3] - X[j * 3], dy = X[i * 3 + 1] - X[j * 3 + 1], dz = X[i * 3 + 2] - X[j * 3 + 2], r = R[i] + R[j] + .22;
            if (dx * dx + dy * dy + dz * dz < r * r) pares.push(i, j);
          }
        }
      }
    }
    function atrito(i, nx, ny, nz, max, mx, my, mz, s) { // desfaz o deslize tangencial até o limite do atrito
      const k = i * 3;
      let tx = X[k] - O[k] - mx, ty = X[k + 1] - O[k + 1] - my, tz = X[k + 2] - O[k + 2] - mz;
      const d = tx * nx + ty * ny + tz * nz; tx -= d * nx; ty -= d * ny; tz -= d * nz;
      const l = Math.hypot(tx, ty, tz); if (l < 1e-9) return;
      const f = Math.min(1, max / l) * s;
      X[k] -= tx * f; X[k + 1] -= ty * f; X[k + 2] -= tz * f;
    }
    function placa(i, x0, x1, z0, z1) { // parede fina de acrílico da rampa
      const k = i * 3, px = X[k], py = X[k + 1], pz = X[k + 2];
      const dx = px - Math.max(x0, Math.min(x1, px)), dy = py - Math.min(CHUTE.h, py), dz = pz - Math.max(z0, Math.min(z1, pz));
      const d = Math.hypot(dx, dy, dz), r = R[i] + .05;
      if (d >= r || d < 1e-6) return;
      const e = r - d, a = dx / d, b = dy / d, c = dz / d;
      X[k] += a * e; X[k + 1] += b * e; X[k + 2] += c * e;
      atrito(i, a, b, c, .12 * e, 0, 0, 0, 1);
    }

    function fisica(dt) {
      acharPares();
      const h = dt / SUB;
      for (let s = 0; s < SUB; s++) passo(h);
      for (const b of bodies) {
        if (!b.vivo) continue;
        let v = 0;
        for (let i = b.a * 3; i < (b.a + b.n) * 3; i++) v = Math.max(v, Math.abs(V[i]));
        b.lento = v < .5 ? b.lento + 1 : 0;
      }
    }

    function passo(h) {
      // carrinho e cabo
      T.x += T.vx * h; T.z += T.vz * h;
      const dl = alvoL - T.L, vm = alvoL > T.L ? 3.8 : 3.6; // o motor do guincho acelera aos poucos
      T.vl = dl === 0 ? 0 : Math.min(vm, T.vl + 9 * h); const vl = T.vl * h;
      T.L += Math.max(-vl, Math.min(vl, dl));
      for (let d = 0; d < 3; d++) { Ho[d] = H[d]; }
      Hv[1] -= G * h;
      for (let d = 0; d < 3; d++) { Hv[d] *= 1 - cfg.freio * h; H[d] += Hv[d] * h; }
      const tx = T.x - Ho[0], ty = BOX.top - Ho[1], tz = T.z - Ho[2], tl = Math.hypot(tx, ty, tz);
      const e = Math.min(1, h * 14);
      U = [U[0] + (tx / tl - U[0]) * e, U[1] + (ty / tl - U[1]) * e, U[2] + (tz / tl - U[2]) * e];
      const ul = Math.hypot(...U); U = U.map(v => v / ul);
      for (const f of F) { f.o = f.a; f.v += torque / FI * h; f.v *= 1 - 7 * h; f.a += f.v * h; }
      Qo.set(Q);

      for (let i = 0; i < n; i++) {
        if (!bodies[own[i]].vivo) continue;
        const k = i * 3; V[k + 1] -= G * h;
        for (let d = 0; d < 3; d++) { O[k + d] = X[k + d]; X[k + d] += V[k + d] * h; }
      }
      for (let it = 0; it < ITER; it++) {
        for (let p = 0; p < pares.length; p += 2) {
          const i = pares[p], j = pares[p + 1], a = i * 3, b = j * 3;
          let x = X[a] - X[b], y = X[a + 1] - X[b + 1], z = X[a + 2] - X[b + 2];
          const r = R[i] + R[j], q = x * x + y * y + z * z;
          if (q >= r * r || q < 1e-9) continue;
          const l = Math.sqrt(q), dep = r - l, w = W[i] + W[j], g = .45 * dep / w;
          x /= l; y /= l; z /= l;
          X[a] += x * g * W[i]; X[a + 1] += y * g * W[i]; X[a + 2] += z * g * W[i];
          X[b] -= x * g * W[j]; X[b + 1] -= y * g * W[j]; X[b + 2] -= z * g * W[j];
          let ux = X[a] - O[a] - X[b] + O[b], uy = X[a + 1] - O[a + 1] - X[b + 1] + O[b + 1], uz = X[a + 2] - O[a + 2] - X[b + 2] + O[b + 2];
          const d = ux * x + uy * y + uz * z; ux -= d * x; uy -= d * y; uz -= d * z;
          const ul2 = Math.hypot(ux, uy, uz);
          if (ul2 > 1e-9) {
            const f = Math.min(1, .3 * dep / ul2) / w, fi = f * W[i], fj = f * W[j];
            X[a] -= ux * fi; X[a + 1] -= uy * fi; X[a + 2] -= uz * fi;
            X[b] += ux * fj; X[b + 1] += uy * fj; X[b + 2] += uz * fj;
          }
        }
        dedos();
        for (let i = 0; i < n; i++) {
          const B = bodies[own[i]]; if (!B.vivo) continue;
          garra(i); formaParede(i);
        }
        for (const b of bodies) if (b.vivo) forma(b, .5);
        // cabo só puxa, nunca empurra
        const cx = H[0] - T.x, cy = H[1] - BOX.top, cz = H[2] - T.z, cl = Math.hypot(cx, cy, cz);
        if (cl > T.L) { const f = T.L / cl; H[0] = T.x + cx * f; H[1] = BOX.top + cy * f; H[2] = T.z + cz * f; }
        for (const f of F) f.a = Math.max(0, Math.min(OPEN, f.a));
      }
      for (let d = 0; d < 3; d++) Hv[d] = Math.max(-9, Math.min(9, (H[d] - Ho[d]) / h));
      for (const f of F) f.v = (f.a - f.o) / h;
      for (const b of bodies) {
        if (!b.vivo) continue;
        const am = b.lento > 25 ? .9 : 1 - .5 * h;
        for (let i = b.a; i < b.a + b.n; i++) {
          const k = i * 3;
          let x = (X[k] - O[k]) / h, y = (X[k + 1] - O[k + 1]) / h, z = (X[k + 2] - O[k + 2]) / h;
          const l = Math.hypot(x, y, z), f = am * (l > 15 ? 15 / l : 1);
          V[k] = x * f; V[k + 1] = y * f; V[k + 2] = z * f;
        }
      }
      dedos();
    }

    function formaParede(i) {
      const k = i * 3, r = R[i], dentro = X[k] < CHUTE.x && X[k + 2] > CHUTE.z;
      let e;
      if (!dentro && (e = r - X[k + 1]) > 0) { X[k + 1] += e; atrito(i, 0, 1, 0, .6 * e, 0, 0, 0, 1); }
      if ((e = r - BOX.x - X[k]) > 0) { X[k] += e; atrito(i, 1, 0, 0, .15 * e, 0, 0, 0, 1); }
      if ((e = X[k] + r - BOX.x) > 0) { X[k] -= e; atrito(i, 1, 0, 0, .15 * e, 0, 0, 0, 1); }
      if ((e = r - BOX.z - X[k + 2]) > 0) { X[k + 2] += e; atrito(i, 0, 0, 1, .15 * e, 0, 0, 0, 1); }
      if ((e = X[k + 2] + r - BOX.z) > 0) { X[k + 2] -= e; atrito(i, 0, 0, 1, .15 * e, 0, 0, 0, 1); }
      placa(i, CHUTE.x, CHUTE.x, CHUTE.z, BOX.z);
      placa(i, -BOX.x, CHUTE.x, CHUTE.z, CHUTE.z);
    }

    function garra(i) {
      const k = i * 3, r = R[i];
      let x = X[k] - H[0], y = X[k + 1] - H[1], z = X[k + 2] - H[2];
      const q = x * x + y * y + z * z;
      if (q > 16) return;
      if (q < (r + HUBR) * (r + HUBR) && q > 1e-9) {
        const l = Math.sqrt(q), e = (r + HUBR - l) / (W[i] + HUBW);
        x /= l; y /= l; z /= l;
        X[k] += x * e * W[i]; X[k + 1] += y * e * W[i]; X[k + 2] += z * e * W[i];
        H[0] -= x * e * HUBW; H[1] -= y * e * HUBW; H[2] -= z * e * HUBW;
      }
      for (let f = 0; f < 3; f++) for (let j = 0; j < J - 1; j++) {
        const a = (f * J + j) * 3, b = a + 3;
        const ex = Q[b] - Q[a], ey = Q[b + 1] - Q[a + 1], ez = Q[b + 2] - Q[a + 2];
        let t = ((X[k] - Q[a]) * ex + (X[k + 1] - Q[a + 1]) * ey + (X[k + 2] - Q[a + 2]) * ez) / (ex * ex + ey * ey + ez * ez);
        t = Math.max(0, Math.min(1, t));
        const cx = Q[a] + ex * t, cy = Q[a + 1] + ey * t, cz = Q[a + 2] + ez * t;
        let nx = X[k] - cx, ny = X[k + 1] - cy, nz = X[k + 2] - cz;
        const l = Math.hypot(nx, ny, nz), dep = r + FR - l;
        if (dep <= 0 || l < 1e-6) continue;
        nx /= l; ny /= l; nz /= l;
        const g = (D[a] + (D[b] - D[a]) * t) * nx + (D[a + 1] + (D[b + 1] - D[a + 1]) * t) * ny + (D[a + 2] + (D[b + 2] - D[a + 2]) * t) * nz;
        const wf = g * g / FI, lam = dep / (W[i] + wf + HUBW);
        X[k] += nx * lam * W[i]; X[k + 1] += ny * lam * W[i]; X[k + 2] += nz * lam * W[i];
        H[0] -= nx * lam * HUBW; H[1] -= ny * lam * HUBW; H[2] -= nz * lam * HUBW;
        F[f].a -= g * lam / FI;
        const mx = cx - (Qo[a] + (Qo[b] - Qo[a]) * t), my = cy - (Qo[a + 1] + (Qo[b + 1] - Qo[a + 1]) * t), mz = cz - (Qo[a + 2] + (Qo[b + 2] - Qo[a + 2]) * t);
        atrito(i, nx, ny, nz, cfg.atrito * lam * W[i], mx, my, mz, 1);
      }
    }

    function forma(b, rig) {
      let cx = 0, cy = 0, cz = 0;
      for (let i = 0; i < b.n; i++) { const k = (b.a + i) * 3, m = b.m[i]; cx += X[k] * m; cy += X[k + 1] * m; cz += X[k + 2] * m; }
      const A = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < b.n; i++) {
        const k = (b.a + i) * 3, m = b.m[i], r = b.rest[i], x = (X[k] - cx) * m, y = (X[k + 1] - cy) * m, z = (X[k + 2] - cz) * m;
        for (let c = 0; c < 3; c++) { A[c] += x * r[c]; A[3 + c] += y * r[c]; A[6 + c] += z * r[c]; }
      }
      for (let it = 0; it < 2; it++) {
        const M = mat(b.q); let ox = 0, oy = 0, oz = 0, d = 0;
        for (let c = 0; c < 3; c++) {
          const rx = M[c], ry = M[3 + c], rz = M[6 + c], ax = A[c], ay = A[3 + c], az = A[6 + c];
          ox += ry * az - rz * ay; oy += rz * ax - rx * az; oz += rx * ay - ry * ax; d += rx * ax + ry * ay + rz * az;
        }
        const f = 1 / (Math.abs(d) + 1e-9); ox *= f; oy *= f; oz *= f;
        const w = Math.hypot(ox, oy, oz); if (w < 1e-9) break;
        const s = Math.sin(w / 2) / w, qx = ox * s, qy = oy * s, qz = oz * s, qw = Math.cos(w / 2), [x, y, z, v] = b.q;
        const q = [qw * x + qx * v + qy * z - qz * y, qw * y - qx * z + qy * v + qz * x, qw * z + qx * y - qy * x + qz * v, qw * v - qx * x - qy * y - qz * z];
        const l = Math.hypot(...q); b.q = q.map(c => c / l);
      }
      const M = mat(b.q);
      for (let i = 0; i < b.n; i++) {
        const k = (b.a + i) * 3, r = b.rest[i];
        X[k] += (cx + M[0] * r[0] + M[1] * r[1] + M[2] * r[2] - X[k]) * rig;
        X[k + 1] += (cy + M[3] * r[0] + M[4] * r[1] + M[5] * r[2] - X[k + 1]) * rig;
        X[k + 2] += (cz + M[6] * r[0] + M[7] * r[1] + M[8] * r[2] - X[k + 2]) * rig;
      }
      b.c[0] = cx; b.c[1] = cy; b.c[2] = cz;
    }

    // --- ciclo da jogada
    const J0 = { fase: 'parada', t: 0, resta: 0, forca: 1, ganhos: [], jogadas: 0 };
    function fase(f) { J0.fase = f; J0.t = 0; emit('fase', f); }
    function ficha() {
      if (J0.fase !== 'parada') return false;
      J0.resta = cfg.tempo; J0.ganhos = []; J0.jogadas++;
      const sorte = cfg.modo === 'justa' || rnd() < 1 / cfg.premio;
      J0.forca = (sorte ? 1 : .42) * (.92 + rnd() * .16);
      fase('mover'); return true;
    }
    function botao() { if (J0.fase !== 'mover') return false; fase('abrir'); return true; }
    function dirigir(vx, vz, dt) {
      const k = Math.min(1, dt * 9);
      T.vx += (vx - T.vx) * k; T.vz += (vz - T.vz) * k;
      if ((T.x <= LIM.x0 && T.vx < 0) || (T.x >= LIM.x1 && T.vx > 0)) T.vx = 0;
      if ((T.z <= LIM.z0 && T.vz < 0) || (T.z >= LIM.z1 && T.vz > 0)) T.vz = 0;
    }
    function tick(dt, ix, iz) {
      J0.t += dt;
      const fecha = -cfg.torque * J0.forca, f = J0.fase;
      if (f === 'parada') { dirigir(0, 0, dt); torque = -8; }
      else if (f === 'mover') {
        dirigir(ix * cfg.vel, iz * cfg.vel, dt); torque = -8;
        J0.resta = Math.max(0, J0.resta - dt);
        if (J0.resta === 0) fase('abrir');
      } else if (f === 'abrir') { dirigir(0, 0, dt); torque = 60; if (J0.t > .65) fase('descer'); }
      else if (f === 'descer') {
        dirigir(0, 0, dt); torque = 60; alvoL = LMAX;
        const folga = T.L - Math.hypot(H[0] - T.x, H[1] - BOX.top, H[2] - T.z);
        J0.folga = folga > .22 ? (J0.folga || 0) + dt : 0;
        if (J0.folga > .12 || T.L >= LMAX - .01) { alvoL = T.L; fase('fechar'); }
      } else if (f === 'fechar') { torque = fecha; if (J0.t > 1) { alvoL = L0; fase('subir'); } }
      else if (f === 'subir') {
        torque = fecha * (J0.t > .7 ? cfg.segura : 1);
        if (T.L <= L0 + .01 && J0.t > .5) fase('voltar');
      } else if (f === 'voltar') {
        torque = fecha * cfg.segura;
        const dx = HOME.x - T.x, dz = HOME.z - T.z, v = u => Math.max(-3, Math.min(3, u * 3));
        dirigir(v(dx), v(dz), dt);
        if (Math.hypot(dx, dz) < .08 && J0.t > .5) fase('soltar');
      } else if (f === 'soltar') {
        dirigir(0, 0, dt); torque = J0.t < 1.3 ? 60 : -8;
        if (J0.t > 2.3) { fase('parada'); emit('fim', J0.ganhos.slice()); }
      }
      fisica(dt);
      for (let b = 0; b < bodies.length; b++) {
        const B = bodies[b];
        if (B.vivo && B.c[1] < -2.2) { B.vivo = false; J0.ganhos.push(B.s); emit('premio', B.s); }
      }
    }
    const calmo = () => J0.fase === 'parada' && Math.hypot(T.vx, T.vz) < .01 && bodies.every(b => !b.vivo || b.lento > 60);

    dedos();
    return { cfg, bodies, X, T, H, F, up: () => U, jogo: J0, tick, ficha, botao, encher, repor, calmo, mat, foto, carregar, posar,
      vivos: () => bodies.filter(b => b.vivo).length };
  }

  const api = { criar, BOX, CHUTE, HOME, FINGER, FR, AZ, OPEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Fisica = api;
})(typeof self !== 'undefined' ? self : this);
