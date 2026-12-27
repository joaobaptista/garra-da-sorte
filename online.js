/* Perfil, ranking e duelo ao vivo, pelo Supabase. O jogo offline não depende deste arquivo. */
(function () {
  'use strict';
  const cfg = window.GARRA_ONLINE || {}, $ = i => document.getElementById(i);
  if (!cfg.url || !cfg.chave) return;
  const DURA = 120, SUMIU = 12000;

  const lib = () => new Promise((ok, ruim) => {
    if (window.supabase) return ok();
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js'; s.onload = ok; s.onerror = ruim; document.head.append(s);
  });
  const pronto = new Promise(r => window.Garra ? r() : addEventListener('garra-pronta', r, { once: true }));

  Promise.all([lib(), pronto]).then(iniciar).catch(() => console.warn('Modo online indisponível'));

  function iniciar() {
    const G = window.Garra, sb = window.supabase.createClient(cfg.url, cfg.chave);
    let sessao = null, perfil = null, sala = null;
    const mostra = (id, v) => { $(id).hidden = !v; };
    const recado = t => { $('oRecado').textContent = t || ''; };
    $('bOnline').hidden = false; $('menu').classList.add('on4');

    // --- perfil
    async function carregaPerfil() {
      perfil = null;
      if (sessao) { const { data, error } = await sb.rpc('meu_perfil'); if (error) recado('Não consegui carregar seu perfil. Tente de novo.'); perfil = data && data[0] || null; }
      mostra('oEntrar', !sessao); if (sessao) mostra('oCodigo', false); mostra('oApelido', sessao && !perfil); mostra('oPerfil', sessao && perfil);
      verPerfil();
    }
    function verPerfil() { if (perfil) { $('oNome').textContent = perfil.apelido; $('oTotal').textContent = perfil.total === 1 ? '1 pelúcia no ranking' : perfil.total + ' pelúcias no ranking'; } }
    sb.auth.onAuthStateChange((_, s) => {
      const antes = sessao && sessao.user.id; sessao = s;
      if ((s && s.user.id) !== antes) setTimeout(() => { carregaPerfil(); if (s && !sala) { G.aviso('Você entrou no seu perfil'); } }, 0); // fora do callback, como pede o Supabase
    });
    let email = '';
    $('oEntrar').addEventListener('submit', async e => {
      e.preventDefault(); const b = $('oEnviar'); b.disabled = true; recado('Enviando…');
      email = $('oEmail').value.trim();
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname + location.search } });
      b.disabled = false;
      if (error) { recado(error.status === 429 ? 'Muitos pedidos agora. Tente mais tarde.' : 'Não consegui enviar. Confira o e-mail e tente de novo.'); return; }
      recado('Pronto! Abra o link que mandamos para ' + email + '. Se vier um código, digite abaixo.'); mostra('oCodigo', true);
    });
    $('oCodigo').addEventListener('submit', async e => {
      e.preventDefault(); const { error } = await sb.auth.verifyOtp({ email, token: $('oToken').value.trim(), type: 'email' });
      recado(error ? 'Código inválido ou vencido.' : ''); if (!error) mostra('oCodigo', false);
    });
    $('oApelido').addEventListener('submit', async e => {
      e.preventDefault(); const { error } = await sb.rpc('definir_apelido', { novo: $('oNovo').value });
      if (error) { recado(error.code === '23505' ? 'Esse apelido já tem dono. Escolha outro.' : 'Use de 3 a 16 letras, números, espaço, - ou _.'); return; }
      recado(''); await carregaPerfil(); ranking();
    });
    $('oSair').onclick = async () => { await sb.auth.signOut(); recado('Você saiu do perfil.'); ranking(); };
    let certeza = false;
    $('oApagar').onclick = async () => {
      if (!certeza) { certeza = true; $('oApagar').textContent = 'Apagar mesmo? Não dá para desfazer'; setTimeout(() => { certeza = false; $('oApagar').textContent = 'Apagar perfil'; }, 5000); return; }
      const { error } = await sb.rpc('apagar_perfil'); if (error) { recado('Não consegui apagar. Tente de novo.'); return; }
      await sb.auth.signOut({ scope: 'local' }); recado('Perfil e pelúcias apagados do ranking.'); ranking();
    };
    G.aoCapturar = async (bichos, nivel) => {
      if (!perfil) return;
      for (const b of bichos) { const { data, error } = await sb.rpc('registrar_captura', { p_bicho: b, p_nivel: nivel }); if (error) G.aviso('Pegou, mas não consegui salvar no ranking'); else perfil.total = data; }
    };

    // --- ranking
    async function ranking() {
      const ul = $('oRank'), { data, error } = await sb.rpc('ranking'); ul.textContent = '';
      const linha = (t, c) => { const li = document.createElement('li'); li.className = c || ''; for (const x of t) { const s = document.createElement('span'); s.textContent = x; li.append(s); } ul.append(li); };
      if (error) return linha(['', 'Não consegui carregar o ranking.', '']);
      if (!data.length) return linha(['', 'Ninguém pontuou ainda. Seja o primeiro!', '']);
      data.forEach(r => linha([r.posicao + 'º', r.apelido, r.total], r.eu ? 'eu' : ''));
    }

    // --- duelo
    const limpo = t => String(t ?? '').replace(/[^A-Za-zÀ-ÿ0-9_ -]/g, '').trim().slice(0, 16) || 'Visitante';
    const nome = () => perfil ? perfil.apelido : 'Visitante';
    const eu = Math.random().toString(36).slice(2, 10);
    const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), v => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join('');
    const link = c => location.origin + location.pathname + '?sala=' + c;
    const manda = (t, d) => sala && sala.canal.send({ type: 'broadcast', event: 'm', payload: { t, de: eu, ...d } });

    function abrir(codigo, dono) {
      fechar(true);
      const canal = sb.channel('garra-' + codigo, { config: { broadcast: { self: false, ack: false } } });
      sala = { codigo, dono, canal, rival: null, nomeRival: '', fase: 'espera', visto: 0, seq: 0, querRev: false, eleRev: false, timers: [] };
      const s = sala;
      canal.on('broadcast', { event: 'm' }, ({ payload }) => { if (sala === s && payload && payload.de !== eu) recebe(payload); });
      canal.subscribe(st => {
        if (sala !== s) return;
        if (st === 'SUBSCRIBED' && !dono && s.fase === 'espera' && !s.bate) { const oi = () => { if (sala === s && s.fase === 'espera') manda('oi', { nome: nome() }); }; oi(); s.bate = setInterval(oi, 2000); s.timers.push(s.bate); s.timers.push(setTimeout(() => { if (sala === s && s.fase === 'espera') { fechar(); recado('Ninguém respondeu nessa sala. Confira o código.'); } }, 20000)); }
        if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { if (s.fase === 'espera') { fechar(); recado('Não consegui abrir a sala. Confira a conexão.'); } }
      });
      mostra('oMontar', false); mostra('oEspera', true); mostra('oCompartilha', dono); $('oSala').textContent = codigo;
      $('oEsperaTxt').textContent = dono ? 'Mande o link para seu adversário. O duelo começa quando ele entrar.' : 'Entrando na sala…';
    }
    function fechar(quieto) {
      if (sala) { manda('sair'); sala.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); const c = sala.canal; sala = null; setTimeout(() => sb.removeChannel(c), 300); }
      G.fimDuelo(); mostra('oMontar', true); mostra('oEspera', false); if ($('dFim').open) $('dFim').close();
      if (!quieto) recado('');
    }

    function recebe(m) {
      const s = sala;
      if (m.t === 'oi' && s.dono) {
        if (s.rival && s.rival !== m.de) return manda('cheio', { para: m.de });
        if (s.fase !== 'espera' && s.fase !== 'jogo') return;
        s.rival = m.de; s.nomeRival = limpo(m.nome);
        if (s.fase === 'espera') partida(); else if (s.ultima) manda('comecar', s.ultima); // o convite se perdeu: repete
        return;
      }
      if (m.t === 'cheio' && m.para === eu) { fechar(); recado('Essa sala já tem dois jogadores.'); return; }
      if (m.t === 'comecar' && !s.dono && m.para === eu) {
        if (s.rodada === m.rodada) return;
        s.rival = m.de; s.nomeRival = limpo(m.nome); s.rodada = m.rodada; comeca(m.foto, m.nivel); return;
      }
      if (m.de !== s.rival) return;
      s.visto = Date.now();
      if (m.t === 'estado' && s.fase !== 'espera' && m.r === s.rodada && m.k > s.seq) { s.seq = m.k; G.rival(m.g, m.b); s.pRival = Math.max(0, Math.min(99, m.p | 0)); s.fimRival = !!m.fim; if (s.fase === 'jogo') s.abandono = false; $('duP2').textContent = s.pRival; talvezAcabe(); }
      if (m.t === 'revanche') { s.eleRev = true; $('dFimTxt').textContent = s.nomeRival + ' quer revanche!'; if (s.dono && s.querRev) partida(); }
      if (m.t === 'sair') saiu();
    }
    function saiu() {
      const s = sala; if (!s) return;
      if (s.fase === 'jogo') { s.fimRival = true; s.abandono = true; G.aviso(s.nomeRival + ' saiu. Termine sua partida!'); }
      else if (s.fase === 'fim') { $('dFimTxt').textContent = s.nomeRival + ' saiu da sala.'; $('bRev').disabled = true; }
    }

    function partida() { // só o dono da sala chama: sorteia a pilha e manda igual para os dois
      const s = sala; s.rodada = (s.rodada || 0) + 1;
      G.W.encher();
      s.ultima = { para: s.rival, nome: nome(), rodada: s.rodada, nivel: G.SV.nivel, foto: G.W.foto() };
      manda('comecar', s.ultima); comeca(s.ultima.foto, s.ultima.nivel);
    }
    function comeca(foto, nivel) {
      const s = sala; clearInterval(s.bate); clearInterval(s.manda); clearInterval(s.conta);
      Object.assign(s, { fase: 'jogo', seq: 0, k: 0, pRival: 0, fimRival: false, abandono: false, querRev: false, eleRev: false, visto: Date.now(), bati: 0 });
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      $('duN1').textContent = nome(); $('duN2').textContent = s.nomeRival; $('duP2').textContent = 0;
      G.comecaDuelo(foto, nivel, DURA);
      s.manda = setInterval(() => {
        if (sala !== s) return;
        const agora = Date.now(); if (agora - (s.bati || agora) > 3000) s.visto = agora; // eu é que estava com a tela apagada
        s.bati = agora;
        const parado = s.fase === 'fim'; if (parado && s.k % 5) { s.k++; return; }
        manda('estado', { r: s.rodada, k: ++s.k, ...G.estado(s.k % 25 === 1), p: G.pontos(), fim: G.acabou() });
        if (!s.fimRival && s.fase === 'jogo' && Date.now() - s.visto > SUMIU) saiu();
        talvezAcabe();
      }, 200);
      s.timers.push(s.manda);
    }
    function talvezAcabe() {
      const s = sala; if (!s || s.fase !== 'jogo' || !G.acabou() || !s.fimRival) return;
      s.fase = 'fim'; const a = G.pontos(), b = s.pRival, v = s.abandono || a > b;
      $('dFimT').textContent = v ? 'Você venceu!' : a === b ? 'Empate!' : s.nomeRival + ' venceu';
      $('dFimP').textContent = a + ' × ' + b; $('dFimTxt').textContent = s.abandono ? s.nomeRival + ' saiu antes do fim.' : 'Mais uma?';
      $('bRev').disabled = s.abandono; $('bRev').textContent = 'Revanche'; $('dFim').showModal(); G.somFim(v);
    }
    $('bRev').onclick = () => { const s = sala; if (!s) return; s.querRev = true; $('bRev').disabled = true; $('bRev').textContent = 'Esperando…'; manda('revanche'); if (s.dono && s.eleRev) partida(); };
    $('bFimSair').onclick = () => fechar();
    $('dFim').addEventListener('cancel', e => { e.preventDefault(); fechar(); });
    $('duSair').onclick = () => fechar();
    $('oCriar').onclick = () => { recado(''); abrir(novoCodigo(), true); };
    $('oCancelar').onclick = () => fechar();
    $('oJuntar').addEventListener('submit', e => { e.preventDefault(); const c = $('oCod').value.trim().toUpperCase(); if (!/^[A-Z2-9]{6}$/.test(c)) { recado('O código tem 6 letras e números.'); return; } recado(''); abrir(c, false); });
    $('oCopiar').onclick = async () => { try { await navigator.clipboard.writeText(link(sala.codigo)); $('oCopiar').textContent = 'Link copiado'; } catch { $('oCopiar').textContent = link(sala.codigo); } setTimeout(() => $('oCopiar').textContent = 'Copiar link', 2500); };
    addEventListener('pagehide', () => { if (sala) manda('sair'); });

    $('bOnline').onclick = () => { $('oNivel').textContent = 'Nível do duelo: ' + G.nomeNivel() + '. Dois minutos, jogadas à vontade.'; verPerfil(); ranking(); $('dOnline').showModal(); };
    const conv = new URLSearchParams(location.search).get('sala');
    if (conv && /^[A-Z2-9]{6}$/i.test(conv)) { history.replaceState(null, '', location.pathname + location.hash); $('oCod').value = conv.toUpperCase(); $('bOnline').click(); recado('Você foi convidado para um duelo. Toque em Entrar.'); }
  }
})();
