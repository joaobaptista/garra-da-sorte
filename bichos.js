/* As pelúcias. Cada parte tem uma esfera de colisão (p = posição, r = raio)
   e um desenho: f = pelo, d = peças lisas (olhos, nariz).
   Forma: [x, y, z, rx, ry, rz, cor, giroZ, giroX], relativa ao centro da parte. */
(function (root) {
  'use strict';
  const PRETO = 0x1b1418, BRANCO = 0xffffff;
  const olho = (x, y, z, r = .135) => [[x, y, z, r, r * 1.1, r * .7, PRETO], [x + r * .3, y + r * .45, z + r * .55, r * .34, r * .34, r * .3, BRANCO]];
  const olhos = (x = .3, y = .1, z = .66, r) => [...olho(-x, y, z, r), ...olho(x, y, z, r)];
  const nariz = (y = -.1, z = .86, c = PRETO, r = .1) => [[0, y, z, r * 1.25, r * .85, r * .7, c]];
  const par = (x, ...r) => [[-x, ...r], [x, ...r]];
  const giro = (x, y, z, a, b, c, cor, g) => [[-x, y, z, a, b, c, cor, g], [x, y, z, a, b, c, cor, -g]];

  // bicho sentado: corpo, cabeça, dois braços, duas pernas
  function sentado(o) {
    const c = o.c, m = o.membro ?? c, pe = o.pe ?? o.barriga;
    return { nome: o.nome, partes: [
      { p: [0, 0, 0], r: .76, f: [[0, 0, 0, .78, .84, .72, c], [0, -.05, .24, .54, .62, .54, o.barriga], ...(o.corpo || [])], d: o.corpoD || [] },
      { p: [0, 1.2, .08], r: .72, f: [[0, 0, 0, .8, .72, .7, c], ...(o.cabeca || [])], d: o.rosto || olhos() },
      { p: [-.82, .28, .2], r: .33, f: [[0, 0, 0, .3, .5, .32, m, -.6]] },
      { p: [.82, .28, .2], r: .33, f: [[0, 0, 0, .3, .5, .32, m, .6]] },
      { p: [-.52, -.55, .6], r: .37, f: [[0, 0, 0, .36, .36, .5, m], [0, 0, .33, .25, .25, .22, pe]] },
      { p: [.52, -.55, .6], r: .37, f: [[0, 0, 0, .36, .36, .5, m], [0, 0, .33, .25, .25, .22, pe]] }
    ] };
  }

  const L = [];
  L.push(sentado({ nome: 'Preguiça', c: 0x9a8b7c, barriga: 0xe9dfd0, membro: 0x8d7e70,
    cabeca: [[0, -.04, .16, .64, .54, .6, 0xf6efe2], ...giro(.32, .06, .5, .24, .15, .2, 0x6d5a4c, -.5), [0, .62, -.02, .4, .18, .4, 0x86776a]],
    corpo: [[.2, .52, .56, .12, .25, .06, 0x39b54a, .5]],
    rosto: [...olhos(.3, .09, .68, .12), ...nariz(-.1, .76, PRETO, .13), [0, -.27, .7, .13, .03, .04, 0x4b3a33]] }));
  L.push(sentado({ nome: 'Vaquinha', c: 0xfaf6f0, barriga: 0xffffff, membro: 0xfaf6f0, pe: 0x2b2529,
    corpo: [[-.44, .2, .28, .34, .38, .36, 0x2b2529], [.4, -.1, -.4, .4, .42, .36, 0x2b2529]],
    cabeca: [[.32, .16, .22, .4, .42, .44, 0x2b2529], [0, -.26, .5, .44, .3, .32, 0xf7a8b8], ...giro(.84, .16, 0, .28, .16, .12, 0xfaf6f0, -.3), ...par(.34, .7, 0, .1, .22, .1, 0xe8c98d)],
    rosto: [...olhos(.32, .16, .62, .12), ...par(.15, -.22, .81, .05, .07, .04, 0xb5566c)] }));
  L.push(sentado({ nome: 'Ursinho', c: 0xc98a45, barriga: 0xf0cf9a,
    cabeca: [...par(.56, .56, 0, .26, .26, .16, 0xc98a45), ...par(.56, .56, .1, .15, .15, .12, 0xf0cf9a), [0, -.18, .52, .34, .26, .28, 0xf0cf9a]],
    corpo: [[0, .56, .5, .15, .13, .12, 0xe2231a], ...giro(.27, .57, .5, .2, .15, .09, 0xe2231a, .3)],
    rosto: [...olhos(.3, .12, .62), ...nariz(-.08, .78)] }));
  L.push(sentado({ nome: 'Coelha', c: 0xff9ec4, barriga: 0xffe6ef,
    cabeca: [...giro(.32, 1.02, -.05, .2, .62, .13, 0xff9ec4, .16), ...giro(.32, 1.02, .06, .11, .46, .1, 0xffe6ef, .16), [0, -.2, .5, .3, .2, .26, 0xffe6ef]],
    corpo: [[0, -.2, -.74, .25, .25, .22, 0xffe6ef]],
    rosto: [...olhos(.32, .08, .64), ...nariz(-.12, .74, 0xe0447c, .08)] }));
  L.push(sentado({ nome: 'Tigrinho', c: 0xff8a1f, barriga: 0xfff2dc,
    corpo: [...giro(.62, .3, .1, .22, .07, .42, 0x33211a, .2), ...giro(.66, -.02, .1, .2, .07, .42, 0x33211a, 0), ...giro(.6, -.32, .1, .2, .07, .4, 0x33211a, -.2)],
    cabeca: [...par(.56, .54, 0, .24, .26, .15, 0xff8a1f), ...par(.56, .54, .09, .13, .15, .1, 0x33211a), [0, -.2, .5, .38, .25, .26, 0xfff2dc], [0, .56, .36, .07, .22, .2, 0x33211a], ...giro(.24, .56, .3, .06, .18, .2, 0x33211a, .3), ...giro(.74, -.02, .16, .13, .06, .3, 0x33211a, .2)],
    rosto: [...olhos(.31, .1, .63), ...nariz(-.08, .76, 0xd9536a, .09)] }));
  L.push(sentado({ nome: 'Pintinho', c: 0xffd21e, barriga: 0xffe873, membro: 0xffc400, pe: 0xff8a1f,
    cabeca: [[0, .74, 0, .07, .24, .07, 0xffc400], ...giro(.12, .7, 0, .06, .2, .06, 0xffc400, -.5)],
    rosto: [...olhos(.32, .1, .6, .12), [0, -.1, .76, .2, .11, .22, 0xff7a1a], ...par(.5, -.12, .5, .12, .08, .08, 0xff9d5c)] }));
  L.push(sentado({ nome: 'Sapinho', c: 0x5fc23a, barriga: 0xe6f5a8,
    cabeca: [...par(.4, .56, .14, .29, .29, .27, 0x5fc23a), [0, -.24, .36, .6, .3, .4, 0xd6ef8d]],
    rosto: [...par(.4, .6, .34, .19, .2, .12, BRANCO), ...olho(-.4, .6, .43, .11), ...olho(.4, .6, .43, .11), [0, -.12, .74, .34, .03, .06, 0x2f6b1c], ...par(.56, -.12, .52, .11, .08, .08, 0xff8fa3)] }));
  L.push(sentado({ nome: 'Pinguim', c: 0x2f5bb8, barriga: 0xffffff, pe: 0xffa51f, membro: 0x2f5bb8,
    cabeca: [...par(.24, -.04, .3, .34, .42, .4, 0xffffff)],
    corpo: [[0, .6, .1, .6, .14, .6, 0xe2231a], [.34, .32, .66, .13, .34, .08, 0xe2231a, .15]],
    rosto: [...olhos(.25, .1, .67, .13), [0, -.1, .74, .15, .1, .2, 0xffa51f]] }));
  L.push(sentado({ nome: 'Dino', c: 0x17b3a6, barriga: 0xfff0a8, pe: 0xfff0a8,
    cabeca: [[0, -.18, .42, .5, .36, .46, 0x17b3a6], [0, .72, -.05, .1, .24, .22, 0xff7a1a], [0, .5, -.5, .1, .24, .24, 0xff7a1a]],
    corpo: [[0, -.42, -.75, .34, .28, .55, 0x17b3a6], [0, .4, -.7, .1, .24, .24, 0xff7a1a], [0, -.02, -.84, .1, .24, .24, 0xff7a1a]],
    rosto: [...olhos(.42, .22, .52, .13), ...par(.14, -.06, .86, .04, .04, .03, 0x0b5d57), [0, -.32, .84, .2, .025, .04, 0x0b5d57]] }));
  L.push({ nome: 'Tartaruga', partes: [
    { p: [0, .1, 0], r: .82, f: [[0, .08, 0, .96, .68, 1, 0x2f9e44], [0, -.2, 0, .92, .4, .96, 0xffe14d], [0, .66, 0, .3, .13, .3, 0xffe14d], ...[0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * 1.047) * .66, .42, Math.sin(i * 1.047) * .68, .23, .14, .23, 0xffe14d, -Math.cos(i * 1.047) * .8, Math.sin(i * 1.047) * .8])] },
    { p: [0, .2, 1.25], r: .52, f: [[0, 0, 0, .54, .52, .52, 0x8edb4f]], d: [...olhos(.24, .12, .44, .12), [0, -.14, .49, .16, .03, .04, 0x3c7a1c]] },
    ...[[-1, .7], [1, .7], [-1, -.7], [1, -.7]].map(([s, z]) => ({ p: [s * .82, -.3, z], r: .33, f: [[0, 0, 0, .42, .26, .34, 0x8edb4f, s * -.2]] }))
  ] });
  L.push({ nome: 'Polvo', partes: [
    { p: [0, .55, 0], r: .92, f: [[0, 0, 0, .98, .98, .94, 0x8a4be0], ...par(.5, .55, .5, .13, .13, .1, 0xb98af5), [.2, .85, .3, .1, .08, .1, 0xb98af5]],
      d: [...olhos(.33, .02, .88, .15), [0, -.26, .9, .15, .07, .05, 0x3d1470], ...par(.58, -.2, .72, .12, .08, .06, 0xff8fc0)] },
    ...[0, 1, 2, 3, 4, 5].map(i => { const a = i * 1.047 + .52, x = Math.cos(a), z = Math.sin(a);
      return { p: [x * .85, -.42, z * .85], r: .32, f: [[0, 0, 0, .33, .32, .33, 0x8a4be0], [-x * .3, .16, -z * .3, .32, .32, .32, 0x8a4be0], [x * .24, .06, z * .24, .24, .24, .24, 0xb98af5]] }; })
  ] });
  // o prêmio raro: só um na máquina
  L.push({ nome: 'Capivara', raro: true, partes: [
    { p: [0, 0, -.35], r: .8, f: [[0, 0, -.05, .84, .78, .98, 0xb0703a]] },
    { p: [0, .02, .45], r: .7, f: [[0, 0, 0, .78, .74, .62, 0xb0703a]] },
    { p: [0, .72, 1.02], r: .58, f: [[0, .02, 0, .56, .54, .56, 0xb0703a], [0, -.1, .42, .46, .4, .4, 0x9a5c2c], ...par(.36, .5, -.22, .14, .16, .1, 0x7a4520)],
      d: [...olho(-.47, .16, .26, .1), ...olho(.47, .16, .26, .1), ...par(.15, .02, .8, .06, .05, .04, 0x3b2113), [0, .72, .02, .25, .24, .25, 0xff8a00], [0, .96, .02, .11, .03, .06, 0x39b54a]] },
    ...[[-1, .62], [1, .62], [-1, -.8], [1, -.8]].map(([s, z]) => ({ p: [s * .46, -.72, z], r: .3, f: [[0, 0, 0, .27, .34, .3, 0x8a5226]] }))
  ] });

  const lista = [];
  for (let k = 0; k < 3; k++) for (let i = 0; i < L.length - 1; i++) lista.push(i);
  lista.splice(20, 0, L.length - 1);
  const api = { especies: L, lista };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Bichos = api;
})(typeof self !== 'undefined' ? self : this);
