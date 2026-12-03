// KARETA 한글판 — 화면·조작
(function () {
  'use strict';
  const { CHARS, ENEMY, PLANETS, UPGRADES, HANDTEXT } = K;
  const $ = s => document.querySelector(s);
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BASE = location.origin + location.pathname;

  let evq = [], evBusy = false;
  const C = { mode: null, seat: 0, S: null, sel: [], targeting: false, adj: 0, lastSeq: -1, net: null, code: null, lobbySeat: 0, msel: [] };
  const myName = () => localStorage.getItem('kareta_name') || '';

  // ---------- 공통 ----------
  let toastT;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
  function banner(m) { const b = $('#banner'); b.innerHTML = ''; b.appendChild(h('div', '', esc(m))); b.classList.remove('hidden'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.add('hidden'), 1400); }
  function show(id) { const was = !$('#' + id).classList.contains('hidden'); ['title', 'lobby', 'game'].forEach(x => $('#' + x).classList.toggle('hidden', x !== id)); if (!was) window.scrollTo(0, 0); }
  function modal(html, cls) { const m = $('#modal'); const b = m.querySelector('.mbox'); b.innerHTML = html; b.className = 'mbox ' + (cls || ''); m.classList.remove('hidden'); return b; }
  function closeModal() {
    $('#modal').classList.add('hidden'); $('#modal').dataset.k = '';
    setTimeout(() => { if (C.S && C.S.pending && C.S.phase === 'turn' && $('#modal').classList.contains('hidden') && !$('#game').classList.contains('hidden')) phaseModals(C.S, viewSeat()); }, 0);
  }
  // 모달 안 버튼을 한 번만 누르게 (중복 전송 방지)
  document.querySelector('#modal').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !$('#modal').dataset.k || !$('#modal').dataset.k.startsWith('p_')) return;
    if (b.id === 'bHi' || b.id === 'bLo' || b.id === 'bR' || b.id === 'bB' || b.id === 'mOk') { const old = [...$('#modal').querySelectorAll('button')]; setTimeout(() => old.forEach(x => x.disabled = true), 0); }
  }, true);
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('#modal').dataset.k) closeModal(); });

  function cardEl(c, extra) {
    const r = K.R(c), s = K.SU(c), rn = K.RN[r] || r, sy = K.SYM[s];
    const e = h('div', 'pc' + (K.isRed(c) ? ' red' : '') + (K.isFace(c) ? ' face' : '') + (extra ? ' ' + extra : ''));
    e.dataset.c = c;
    e.innerHTML = `<div class="cr">${rn}<small>${sy}</small></div><div class="cc" ${K.isFace(c) ? `data-f="${({ 11: '잭', 12: '퀸', 13: '킹' })[r]}"` : ''}>${K.isFace(c) ? rn + sy : sy}</div><div class="cb">${rn}<small>${sy}</small></div>`;
    return e;
  }
  const sortHand = hand => hand.slice().sort((a, b) => K.R(a) - K.R(b) || K.SU(a).localeCompare(K.SU(b)));
  const cn = (S, w) => { const p = S.players[w]; return p.ch ? CHARS[p.ch].name : p.name; };
  function actor(S) { if (S.pending) return S.pending.who; if (S.phase === 'turn') return K.cur(S); return 0; }
  function viewSeat() { const S = C.S; if (C.mode === 'solo') return S ? actor(S) : 0; return C.seat; }
  const canAct = w => C.mode === 'solo' || w === C.seat;

  // ---------- 행동 보내기 ----------
  function send(a) {
    if (C.mode === 'guest') { C.net.send({ t: 'act', a }); return; }
    const S = C.S;
    const who = C.mode === 'solo' ? (a.seatOverride !== undefined ? a.seatOverride : actor(S)) : 0;
    const err = K.act(S, who, a);
    if (err) { SND.play('error'); toast(err); if (($('#modal').dataset.k || '').startsWith('p_')) closeModal(); return; }
    afterState();
    if (C.mode === 'host') { C.net.send({ t: 'state', S }); saveHost(); }
  }
  function saveHost() { try { localStorage.setItem('kareta_host_' + C.code, JSON.stringify(C.S)); } catch (e) {} }
  function afterState() {
    const S = C.S;
    const fresh = S.seq !== C.lastSeq;
    const evs = fresh ? S.ev : [];
    C.lastSeq = S.seq;
    if (fresh) {
      C.sel = C.sel.filter(c => S.players[viewSeat()].hand.includes(c)); C.targeting = false;
      // 공격 연출 동안은 맞기 전 모습을 보여 주고, 타격 순간에 실제 결과를 보여 줌
      const atk = evs.some(e => e.k === 'attack' || e.k === 'hit');
      C.hold = atk && C.shown && S.phase !== 'lobby' ? C.shown : null;
      clearTimeout(C.holdT); if (C.hold) C.holdT = setTimeout(releaseHold, 2500);
      C.shown = JSON.parse(JSON.stringify(S.enemies || []));
    }
    if (fresh && evs.length) evq.push(...evs); // 연출을 먼저 줄 세운 뒤 화면을 그려야 선택창이 연출을 기다림
    if (S.phase === 'lobby') { show('lobby'); renderLobby(); closeModalIf(['result', 'cleared', 'intro', 'p']); }
    else { show('game'); render(); }
    if (evq.length && !evBusy) runEv();
  }
  function closeModalIf(keys) { if (keys.includes($('#modal').dataset.k) || (keys.includes('p') && ($('#modal').dataset.k || '').startsWith('p_'))) closeModal(); }

  // ---------- 타이틀 ----------
  $('#bSolo').onclick = () => { C.mode = 'solo'; C.seat = 0; C.S = K.newState('solo'); C.lastSeq = -1; C.S.players[0].name = '플레이어 1'; C.S.players[1].name = '플레이어 2'; afterState(); };
  $('#bOnline').onclick = () => startHost();
  $('#bRules').onclick = () => showSummary();
  $('#bBack').onclick = () => { if (C.mode !== 'solo' && !confirm('방에서 나갈까요?')) return; location.href = BASE; };

  function startHost(code, restored) {
    C.mode = 'host'; C.seat = 0; C.code = code || NET.makeCode();
    C.S = restored || K.newState('online'); C.lastSeq = -1;
    C.S.players[0].name = myName() || '방장'; C.S.players[1].on = false;
    history.replaceState(null, '', BASE + '?host=' + C.code);
    C.net = new NET.Host(C.code, {
      onOpen: () => { renderRoom(); },
      onError: (m, fatal) => { toast(m); if (fatal) { setTimeout(() => { location.href = BASE; }, 1800); } },
      onLeave: () => { C.S.players[1].on = false; toast('친구의 연결이 끊어졌습니다. 같은 링크로 다시 들어오면 이어서 합니다.'); afterState(); },
      onMessage: m => {
        if (m.t === 'hello') {
          C.S.players[1].on = true; if (m.name) C.S.players[1].name = String(m.name).slice(0, 10);
          SND.play('notify'); toast('친구가 들어왔습니다!');
          C.net.send({ t: 'state', S: C.S }); afterState(); return;
        }
        if (m.t === 'act') {
          const err = K.act(C.S, 1, m.a);
          if (err) { C.net.send({ t: 'err', m: err }); return; }
          C.net.send({ t: 'state', S: C.S }); saveHost(); afterState();
        }
      }
    });
    afterState(); renderRoom();
  }
  function startGuest(code) {
    C.mode = 'guest'; C.seat = 1; C.code = code;
    $('#joinInfo').classList.remove('hidden'); $('#joinInfo').textContent = `방 ${code}에 접속하는 중…`;
    $('#titleMenu').classList.add('hidden');
    C.net = new NET.Guest(code, myName() || '친구', {
      onOpen: () => { $('#joinInfo').textContent = '연결되었습니다! 잠시만요…'; $('#netWarn').classList.add('hidden'); },
      onError: m => { $('#joinInfo').textContent = m; },
      onClose: () => { const w = $('#netWarn'); w.textContent = '방장과 연결이 끊어졌습니다. 다시 연결하는 중…'; w.classList.remove('hidden'); },
      onMessage: m => {
        if (m.t === 'state') { $('#netWarn').classList.add('hidden'); C.S = m.S; afterState(); }
        if (m.t === 'err') { SND.play('error'); toast(m.m); if (($('#modal').dataset.k || '').startsWith('p_')) closeModal(); }
      }
    });
  }
  function inviteUrl() { return BASE + '?r=' + C.code; }
  async function share() {
    const url = inviteUrl();
    const text = '카레타 같이 하자! 링크를 누르면 바로 협동 게임에 들어와요.';
    if (navigator.share) { try { await navigator.share({ title: '카레타 KARETA', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copy(url);
  }
  function copy(url) {
    const done = () => toast('초대 링크를 복사했어요. 카카오톡 대화방에 붙여넣기 하세요!');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
    else fallbackCopy(url, done);
  }
  function fallbackCopy(url, done) { const t = h('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { prompt('아래 링크를 복사해 카카오톡으로 보내세요', url); } t.remove(); }

  // ---------- 로비 ----------
  function renderRoom() {
    const box = $('#roomBox');
    if (C.mode === 'solo') { box.innerHTML = '<div class="room">한 기기로 두 캐릭터를 번갈아 조작합니다.</div>'; return; }
    if (C.mode === 'guest') { box.innerHTML = `<div class="room">방 <b>${C.code}</b> 에 참가했습니다. 방장이 행성을 고르고 시작합니다.</div>`; return; }
    const on = C.S.players[1].on;
    box.innerHTML = `<div class="room">방 코드 <b>${C.code}</b> · ${on ? '<span style="color:#6ee07a">친구 접속됨 ●</span>' : '친구를 기다리는 중…'}
      <button class="btn gold" id="bShare">카카오톡으로 친구 초대</button><button class="btn small" id="bCopy">링크 복사</button></div>`;
    $('#bShare').onclick = share; $('#bCopy').onclick = () => copy(inviteUrl());
  }
  function renderLobby() {
    const S = C.S; renderRoom(); soundPanel($('#spLobby'));
    const pl = $('#planets'); pl.innerHTML = '';
    const isHost = C.mode !== 'guest';
    $('#planetWho').textContent = isHost ? '' : '(방장이 고릅니다)';
    Object.entries(PLANETS).forEach(([k, p]) => {
      const e = h('div', 'planet' + (S.planet === k ? ' on' : ''), `<img src="img/${p.layout === 'layout_robo' ? 'planet_robo' : p.img}.webp" alt=""><div class="pn">${p.name}</div>`);
      e.onclick = () => { if (!isHost) return toast('행성은 방장이 고릅니다'); send({ type: 'planet', p: k }); };
      pl.appendChild(e);
    });
    const P0 = PLANETS[S.planet];
    $('#planetText').innerHTML = `<b>${P0.name} — 특수 규칙: ${P0.mech}</b>\n${esc(P0.text)}\n<small>전투 1 → 전투 2 → 보스전 순서로 진행합니다. 전투 사이에 체력은 회복되지 않습니다.</small><img src="img/${P0.layout}.webp" alt="">`;
    // 좌석
    const seats = $('#seats'); seats.innerHTML = '';
    S.players.forEach((p, i) => {
      const mine = C.mode === 'solo' ? C.lobbySeat === i : C.seat === i;
      const e = h('div', 'seat' + (mine ? ' cur' : ''), `${p.ch ? `<img src="img/face_${p.ch}.webp">` : ''}<div><div class="sn">${C.mode === 'solo' ? '플레이어 ' + (i + 1) + (C.lobbySeat === i ? ' (선택 중)' : '') : (i === 0 ? '방장' : '친구') + ' · ' + esc(p.name)}${C.mode !== 'solo' && i === 1 && !p.on ? ' (미접속)' : ''}</div><div class="sc">${p.ch ? CHARS[p.ch].title + ' ' + CHARS[p.ch].name : '캐릭터 선택 전'}</div></div>`);
      if (C.mode === 'solo') e.onclick = () => { C.lobbySeat = i; renderLobby(); };
      seats.appendChild(e);
    });
    const chs = $('#chars'); chs.innerHTML = '';
    const me = C.mode === 'solo' ? C.lobbySeat : C.seat;
    Object.entries(CHARS).forEach(([k, c]) => {
      const owner = S.players.findIndex(p => p.ch === k);
      const e = h('div', 'char' + (owner === me ? ' mine' : owner >= 0 ? ' taken' : ''),
        `<img src="img/por_${k}.webp" alt="">${owner >= 0 ? `<div class="tag">${C.mode === 'solo' ? '플레이어 ' + (owner + 1) : owner === C.seat ? '나' : '친구'}</div>` : ''}
        <div class="ci"><b>${c.title} ${c.name}</b><br>공격: <b>${c.handName}</b> → ${c.dmg} 피해<br>카드 다시뽑기: ${c.de}<br>필사의 수단: ${c.dm}</div>`);
      e.onclick = () => {
        if (owner >= 0 && owner !== me) return toast('동료가 이미 고른 캐릭터입니다');
        const a = { type: 'pick', ch: k }; if (C.mode === 'solo') { a.seat = me; a.seatOverride = 0; }
        send(a);
        if (C.mode === 'solo' && C.lobbySeat === 0 && !C.S.players[1].ch) { C.lobbySeat = 1; renderLobby(); }
      };
      e.addEventListener('contextmenu', ev => { ev.preventDefault(); showChar(k); });
      chs.appendChild(e);
    });
    const ready = S.players.every(p => p.ch) && S.players[1].on;
    const st = $('#bStart');
    st.classList.toggle('hidden', C.mode === 'guest');
    st.disabled = !ready;
    $('#lobbyMsg').textContent = C.mode === 'guest' ? '방장이 시작하기를 기다리는 중…' : (!S.players[1].on ? '친구에게 초대 링크를 보내세요' : !ready ? '두 사람 모두 캐릭터를 고르세요 (길게 누르면 능력 설명)' : '준비 완료!');
  }
  $('#bStart').onclick = () => send({ type: 'start' });
  $('#bSum').onclick = () => showSummary();

  // ---------- 게임 화면 ----------
  function render() {
    const S = C.S, vs = viewSeat(), me = S.players[vs], bud = S.players[1 - vs];
    const P0 = PLANETS[S.planet];
    $('#gPlanet').textContent = P0.name;
    $('#gFight').textContent = (S.fight === 2 ? '보스전' : `전투 ${S.fight + 1}/3`) + ` · 라운드 ${S.round}`;
    $('#hpFill').style.width = Math.max(0, S.hp) / 20 * 100 + '%';
    $('#hpFill').classList.toggle('low', S.hp <= 10);
    $('#hpText').textContent = `체력 ${Math.max(0, S.hp)}/20`;
    $('#gDeck').textContent = `덱 ${S.deck.length}`; $('#gDisc').textContent = `버림 ${S.disc.length}`;
    if (C.mode === 'host') { const w = $('#netWarn'); if (!S.players[1].on) { w.textContent = '친구 연결이 끊겼습니다. 같은 초대 링크로 다시 들어오면 이어집니다.'; w.classList.remove('hidden'); } else w.classList.add('hidden'); }
    renderEnemies(S);
    // 몬스터 예고
    let tot = 0, go = false;
    K.alive(S).forEach(e => { const a = K.previewAtk(S, e); if (a === 'GO') go = true; else tot += a; });
    $('#ebar').innerHTML = `<span>다음 몬스터 공격: <b>${go ? '게임 오버!' : tot + ' 피해'}</b></span><span>${S.planet === 'robo' ? '부품: ' + (S.upg.length ? S.upg.slice().sort().map(u => `<span class="upg" data-u="${u}">${u}</span>`).join('') : '없음') : P0.mech + ' 행성'}</span>`;
    $('#ebar').querySelectorAll('.upg').forEach(x => x.onclick = () => toast(`부품 ${x.dataset.u}: ${UPGRADES[x.dataset.u]}`));
    // 동료
    const turnW = S.phase === 'turn' ? K.cur(S) : -1;
    const bw = 1 - vs, bc = CHARS[bud.ch];
    const bd = $('#buddy');
    bd.className = turnW === bw ? 'turn' : '';
    bd.innerHTML = `<img class="por" src="img/face_${bud.ch}.webp"><div class="bn"><b>${bc.name}</b> <small>${C.mode === 'solo' ? '' : esc(bud.name)}</small> ${turnW === bw ? '<span class="badge ok">차례</span>' : ''}<br>${bc.handName} ${bc.dmg}피해 <span class="badge ${bud.dmUsed ? 'used' : ''}">필사의 수단</span>${S.phase === 'intro' && bud.ready ? '<span class="badge ok">준비완료</span>' : ''}</div><div class="minis">${'<div class="mini"></div>'.repeat(Math.min(12, bud.hand.length))}</div><b>${bud.hand.length}장</b>`;
    bd.onclick = () => showChar(bud.ch, bw);
    // 상태 메시지
    $('#msg').innerHTML = statusText(S, vs);
    const rv = $('#reveal'); rv.innerHTML = '';
    (S.lastReveal || []).forEach(c => rv.appendChild(cardEl(c, me.hand.includes(c) ? 'got' : '')));
    // 나
    const mc = CHARS[me.ch];
    const md = $('#me'); md.className = turnW === vs ? 'turn' : '';
    md.innerHTML = `<img class="por" src="img/face_${me.ch}.webp"><div class="mi"><b>${mc.name}</b> ${C.mode === 'solo' ? `<small>(플레이어 ${vs + 1})</small>` : '<small>(나)</small>'}<br>공격: ${mc.handName} → <b>${mc.dmg}</b>+그림카드 피해 · 손패 ${me.hand.length}장</div><button class="hint" id="bHint">조합 찾기</button>`;
    md.querySelector('.por').onclick = () => showChar(me.ch, vs);
    $('#bHint').onclick = () => {
      const f = K.findHand(mc.hand, me.hand);
      if (!f) { toast(`지금 손패로는 ${mc.handName}를 만들 수 없어요`); return; }
      C.sel = f.slice(); SND.play('select'); renderHand(); renderActions();
    };
    renderHand(); renderPrompt(); renderActions();
    phaseModals(S, vs);
  }

  function statusText(S, vs) {
    const pd = S.pending;
    if (S.phase === 'intro') return '전투 준비: 손패를 확인하고 <span class="hl">준비 완료</span>를 누르세요';
    if (S.phase === 'cleared') return '전투 승리!';
    if (S.phase === 'won') return '승리!'; if (S.phase === 'lost') return '패배…';
    if (pd) {
      if (C.mode !== 'solo' && pd.who !== C.seat) return `<span class="hl">${cn(S, pd.who)}</span>가 선택하는 중…`;
      return `<span class="hl">${esc(pd.title || promptTitle(pd))}</span>`;
    }
    const w = K.cur(S);
    if (C.mode !== 'solo' && w !== C.seat) return `<span class="hl">${cn(S, w)}</span>의 차례입니다. 기다리는 동안 손패를 살펴보세요.`;
    const t = S.t;
    if (C.targeting) return '<span class="hl">공격할 적을 누르세요</span>';
    return `<span class="hl">${cn(S, w)}</span>의 차례 · 공격 ${2 - t.atk}회 남음 · 카드를 골라 ${CHARS[S.players[w].ch].handName}를 만드세요`;
  }
  function promptTitle(pd) {
    return ({ bet: '리볼버 도박: 다음 카드에 거세요', keep: '가질 카드를 고르세요', color: '색을 선언하세요', hilo: '높은 쪽/낮은 쪽을 선언하세요', buddyPick: '동료 손패에서 1장 가져가기', browse: '카드를 고르세요', split: '남은 피해를 나눠 주세요' })[pd.type] || '';
  }

  function releaseHold() {
    if (!C.hold) return;
    const before = {}; C.hold.forEach(e => before[e.id] = e);
    C.hold = null; clearTimeout(C.holdT);
    C.dying = new Set(C.S.enemies.filter(e => e.dead && before[e.id] && !before[e.id].dead).map(e => e.id));
    renderEnemies(C.S);
    C.dying = null;
  }
  function renderEnemies(S) {
    const box = $('#enemies');
    const seen = new Set([...box.children].map(x => x.dataset.id));
    box.innerHTML = '';
    (C.hold || S.enemies).forEach(e => {
      const d = ENEMY[e.kind];
      const el = h('div', 'enemy' + (d.boss ? ' boss' : '') + (e.dead ? ' dead' : '') + (C.dying && C.dying.has(e.id) ? ' dying' : '') + (!seen.has(e.id) && seen.size ? ' born' : ''));
      el.dataset.id = e.id;
      const a = e.dead ? null : K.previewAtk(S, e);
      el.innerHTML = `<img src="img/${d.img}.webp" alt="${d.name}">` +
        (e.dead ? '' : `<div class="eat">공격 ${a === 'GO' ? '종료' : a}</div>`) +
        (e.armor && !e.dead ? `<div class="ear ${S.t.broken[e.id] ? 'broken' : ''}">갑옷 ${e.armor}</div>` : '') +
        (e.dead ? '' : `<div class="ehp">${d.name} ${Math.max(0, e.hp)}/${e.max}<div class="bar"><i style="width:${Math.max(0, e.hp) / e.max * 100}%"></i></div></div>`);
      if (C.targeting && !e.dead) { el.classList.add('target'); el.onclick = () => doAttack(e.id); }
      else el.onclick = () => showEnemy(e);
      box.appendChild(el);
    });
  }

  function myTurnFree() {
    const S = C.S; if (S.phase !== 'turn' || S.pending) return false;
    return canAct(K.cur(S));
  }
  function selMode() {
    // 손패를 고를 수 있는 상황
    const S = C.S, pd = S.pending;
    if (S.phase === 'intro') return 'view';
    if (pd && pd.type === 'sel' && canAct(pd.who)) return 'sel';
    if (myTurnFree()) return 'attack';
    return 'view';
  }
  function renderHand() {
    const S = C.S, vs = viewSeat(), hand = sortHand(S.players[vs].hand);
    const box = $('#hand'); box.innerHTML = '';
    const W = Math.min(window.innerWidth, 520) - 16, cw = window.innerWidth <= 380 ? 60 : 70;
    const ov = hand.length > 1 ? Math.min(4, (W - cw) / (hand.length - 1) - cw) : 0;
    const mode = selMode();
    box.classList.toggle('tight', ov < -cw * 0.42);
    hand.forEach((c, i) => {
      const e = cardEl(c, C.sel.includes(c) ? 'sel' : '');
      if (i) e.style.marginLeft = ov + 'px';
      e.onclick = () => {
        if (mode === 'view') { SND.play('select', { vol: .4 }); return; }
        const j = C.sel.indexOf(c);
        if (j >= 0) C.sel.splice(j, 1);
        else {
          const pd = C.S.pending;
          if (mode === 'sel' && C.sel.length >= pd.max) { if (pd.max === 1) C.sel = []; else return toast(`최대 ${pd.max}장까지 고를 수 있어요`); }
          C.sel.push(c);
        }
        C.targeting = false;
        SND.play('select', { vol: .6 }); renderHand(); renderActions(); renderPrompt(); $('#msg').innerHTML = statusText(C.S, viewSeat()); renderEnemies(C.S);
      };
      box.appendChild(e);
    });
  }

  function renderPrompt() {
    const S = C.S, pd = S.pending, box = $('#prompt');
    if (!pd || pd.type !== 'sel' || !canAct(pd.who)) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = `${esc(pd.title)}<br><small>선택 ${C.sel.length}장</small><div class="row"><button class="btn gold" id="pOk">확인</button>${pd.cancel ? '<button class="btn" id="pCancel">취소</button>' : ''}</div>`;
    $('#pOk').disabled = C.sel.length < pd.min || C.sel.length > pd.max;
    $('#pOk').onclick = () => { const cs = C.sel.slice(); C.sel = []; send({ type: 'sel', cards: cs }); };
    if (pd.cancel) $('#pCancel').onclick = () => { C.sel = []; send({ type: 'cancel' }); };
  }

  function renderActions() {
    const S = C.S, box = $('#actions'); box.innerHTML = '';
    if (S.phase === 'intro') {
      const vs = viewSeat(), me = S.players[vs];
      const b1 = h('button', 'btn', '손패 맞바꾸기<small>두 사람 손패 교환</small>'); b1.style.gridColumn = 'span 2';
      b1.onclick = () => send({ type: 'swap' });
      const b2 = h('button', 'btn gold', (me.ready && C.mode !== 'solo') ? '친구 기다리는 중…' : '준비 완료!<small>전투 시작</small>'); b2.style.gridColumn = 'span 2';
      b2.disabled = me.ready && C.mode !== 'solo';
      b2.onclick = () => send({ type: 'ready' });
      box.append(b1, b2); return;
    }
    if (S.phase !== 'turn') return;
    const free = myTurnFree();
    const w = free ? K.cur(S) : viewSeat(), p = S.players[w], ch = CHARS[p.ch];
    const valid = free && K.checkHand(ch.hand, C.sel);
    const dmg = valid ? Math.max(0, ch.dmg + C.sel.filter(K.isFace).length + (S.upg.includes(4) ? C.adj : 0)) : 0;
    const bA = h('button', 'btn attack', valid ? `공격!<small>${dmg} 피해</small>` : `공격<small>${S.t.atk}/2회</small>`);
    bA.disabled = !free || S.t.atk >= 2;
    bA.onclick = () => {
      if (!valid) { SND.play('error'); return toast(`${ch.handName}를 골라야 해요: ${HANDTEXT[ch.hand]}`); }
      const al = K.alive(S);
      if (al.length === 1) return doAttack(al[0].id);
      C.targeting = true; renderEnemies(S); $('#msg').innerHTML = statusText(S, viewSeat()); SND.play('flip');
    };
    const bD = h('button', 'btn', `카드 다시뽑기<small>${S.t.de ? '사용함' : ch.de}</small>`);
    bD.disabled = !free || S.t.de || S.t.dm;
    bD.onclick = () => confirmSkill('de');
    const dmOk = free && !p.dmUsed && S.hp <= 10 && !S.t.de;
    const bM = h('button', 'btn' + (dmOk ? ' red' : ''), `필사의 수단<small>${p.dmUsed ? '이번 전투 사용함' : S.hp > 10 ? '체력 10 이하' : ch.dm}</small>`);
    bM.disabled = !dmOk;
    bM.onclick = () => confirmSkill('dm');
    const bE = h('button', 'btn gold', `턴 종료<small>${p.hand.length > 7 ? '7장으로 버리기' : '동료에게'}</small>`);
    bE.disabled = !free;
    bE.onclick = () => { C.sel = []; send({ type: 'end' }); };
    box.append(bA, bD, bM, bE);
    if (free && S.upg.includes(4)) {
      const r = h('div', 'adjrow', '부품 4 — 공격 피해 조절: ');
      [-1, 0, 1].forEach(v => { const b = h('button', C.adj === v ? 'on' : '', v > 0 ? '+1' : v < 0 ? '−1' : '그대로'); b.onclick = () => { C.adj = v; renderActions(); }; r.appendChild(b); });
      box.appendChild(r);
    }
    if (free && S.upg.includes(5) && !p.eng5) {
      const r = h('div', 'adjrow'); const b = h('button', '', '부품 5: 다른 캐릭터의 카드 다시뽑기 1회 사용');
      b.onclick = () => pickOtherDE(p.ch); r.appendChild(b); box.appendChild(r);
    }
  }
  function doAttack(id) {
    const cs = C.sel.slice(); C.targeting = false;
    flyCards(cs, id);
    C.sel = [];
    send({ type: 'attack', cards: cs, target: id, adj: C.S.upg.includes(4) ? C.adj : 0 });
    C.adj = 0;
  }
  function confirmSkill(kind) {
    const S = C.S, p = S.players[K.cur(S)], c = CHARS[p.ch];
    const b = modal(`<h3>${kind === 'de' ? '카드 다시뽑기' : '필사의 수단'}: ${kind === 'de' ? c.de : c.dm}</h3><div class="skillbox">${esc(kind === 'de' ? c.deText : c.dmText)}</div>
      <p><small>${kind === 'de' ? '차례마다 1번. 쓰면 이번 차례에는 필사의 수단을 쓸 수 없습니다.' : '전투마다 1번, 파티 체력 10 이하일 때. 쓰면 이번 차례에는 카드 다시뽑기를 쓸 수 없습니다.'}</small></p>
      <div class="row"><button class="btn gold" id="mGo">사용하기</button><button class="btn" id="mNo">닫기</button></div>`);
    b.querySelector('#mGo').onclick = () => { closeModal(); C.sel = []; send({ type: kind }); };
    b.querySelector('#mNo').onclick = closeModal;
  }
  function pickOtherDE(mine) {
    const b = modal('<h3>부품 5: 어떤 카드 다시뽑기를 쓸까요?</h3><div id="odl"></div><button class="btn" id="mNo">닫기</button>');
    Object.entries(CHARS).filter(([k]) => k !== mine).forEach(([k, c]) => {
      const x = h('button', 'btn', `${c.name} — ${c.de}`); x.onclick = () => { closeModal(); C.sel = []; send({ type: 'de', token: true, which: k }); };
      b.querySelector('#odl').appendChild(x);
    });
    b.querySelector('#mNo').onclick = closeModal;
  }

  // ---------- 선택 창 ----------
  function phaseModals(S, vs) {
    const md = $('#modal'), cur = md.dataset.k || '';
    const pd = S.pending;
    if (S.phase === 'intro') {
      const key = 'intro' + S.fight + '_' + S.seq;
      if (!md.dataset.introShown || md.dataset.introShown !== 'f' + S.fight + 'p' + S.planet + S.order.join()) {
        md.dataset.introShown = 'f' + S.fight + 'p' + S.planet + S.order.join();
        if (S.fight === 0 && !C.sumShown) { C.sumShown = true; showSummary(() => { md.dataset.introShown = ''; phaseModals(C.S, viewSeat()); }); return; }
        const P0 = PLANETS[S.planet];
        const flips = S.first.flips.map(f => `${K.cardName(f[0])} vs ${K.cardName(f[1])}`).join(', ');
        const b = modal(`<h3>${P0.name} — ${S.fight === 2 ? '보스전' : '전투 ' + (S.fight + 1)}</h3>
          <p>적: ${S.enemies.map(e => ENEMY[e.kind].name).join(', ')}</p>
          <p>선 정하기 (각자 1장 공개): ${flips}<br>→ <b>${cn(S, S.order[0])}</b>가 먼저 합니다.</p>
          <p>각자 카드 6장을 받았습니다. 손패를 보고 서로 바꾸는 게 좋으면 <b>손패 맞바꾸기</b>를 누르세요.</p>
          <button class="btn gold" id="mOk">확인</button>`);
        md.dataset.k = 'intro';
        b.querySelector('#mOk').onclick = closeModal;
      }
      return;
    }
    if ((evBusy || evq.length) && S.phase !== 'intro') {
      // 이미 끝난 선택창(예: 분열 피해 나누기)은 먼저 닫아서 연출이 보이게
      const want = pd ? 'p_' + pd.type + '_' + S.seq : '';
      if (cur.startsWith('p_') && cur !== want) { $('#modal').classList.add('hidden'); $('#modal').dataset.k = ''; }
      C.modalLater = true; return;
    }
    if (S.phase === 'cleared') {
      if (cur !== 'cleared') {
        const b = modal(`<h3>전투 ${S.fight + 1} 승리!</h3><p>남은 파티 체력: <b>${S.hp}</b> (회복되지 않습니다)</p><p>다음: ${S.fight + 1 === 2 ? '<b>보스전</b>' : '전투 ' + (S.fight + 2)}</p><button class="btn gold" id="mNext">다음 전투로</button>`);
        md.dataset.k = 'cleared';
        b.querySelector('#mNext').onclick = () => { closeModal(); send({ type: 'next' }); };
      }
      return;
    }
    if (S.phase === 'won' || S.phase === 'lost') {
      if (cur !== 'result') {
        const won = S.phase === 'won';
        const b = modal(`<h3>${won ? '🏆 승리! 행성 정복!' : '패배…'}</h3>
          <p>${won ? `${PLANETS[S.planet].name}의 보스를 쓰러뜨렸습니다! 남은 체력 ${S.hp}` : esc(S.why || '')}</p>
          <img class="full" src="img/${PLANETS[S.planet].layout}.webp">
          <button class="btn gold" id="mAgain">${C.mode === 'guest' ? '방장이 다시 시작할 때까지 대기' : '다시 하기 (행성·캐릭터 고르기)'}</button>`);
        md.dataset.k = 'result';
        b.querySelector('#mAgain').onclick = () => { C.sumShown = false; if (C.mode === 'guest') return closeModal(); closeModal(); send({ type: 'again' }); };
      }
      return;
    }
    if (cur === 'intro' || cur === 'cleared' || cur === 'result' || cur === 'summary') closeModal();
    if (!pd || pd.type === 'sel' || !canAct(pd.who)) { if (cur.startsWith('p_')) closeModal(); return; }
    const key = 'p_' + pd.type + '_' + S.seq;
    if (cur === key) return;
    C.msel = [];
    md.dataset.k = key;
    const ref = pd.ref ? `<div class="bigcard">${cardEl(pd.ref).outerHTML}</div>` : '';
    if (pd.type === 'bet') {
      const won = (pd.hist || []).length - 1 - pd.strikes;
      if ((pd.hist || []).length === 1 && C.betIntro !== S.seq) {
        const b = modal(`<h3>리볼버 도박 — 이렇게 해요</h3>
          <div class="rulebox">
            <p><b>1.</b> 덱에서 카드 1장을 뽑았어요. 이 카드가 <b>기준 카드</b>예요.</p>
            <p><b>2.</b> 다음에 나올 카드가 기준 카드보다 <b>높을지, 낮을지</b> 맞혀 보세요. (같은 숫자면 어느 쪽이든 맞힌 걸로 쳐요)</p>
            <p><b>3.</b> <span class="good">맞히면 그 카드 1장을 가져와요!</span> 맞힐 때마다 1장씩 늘어나요.</p>
            <p><b>4.</b> <span class="bad">틀리면 그 카드는 버리고 실패 1번.</span> 방금 나온 카드가 새 기준 카드가 돼요.</p>
            <p><b>5.</b> <b>2번 틀리면 끝</b>나요. 손패가 7장보다 많으면 7장으로 맞춰요.</p>
            <p class="tip">요령: 기준 카드가 낮으면(2~6) "높다", 높으면(10~A) "낮다"가 유리해요. 숫자 순서는 2 &lt; 3 … 10 &lt; J &lt; Q &lt; K &lt; A</p>
          </div>
          <p>첫 기준 카드:</p>${ref}
          <button class="btn gold" id="bGo">시작하기</button>`);
        b.querySelector('#bGo').onclick = () => { C.betIntro = S.seq; $('#modal').dataset.k = ''; phaseModals(C.S, viewSeat()); };
        return;
      }
      const hist = (pd.hist || []).slice(-7, -1).map(c => cardEl(c).outerHTML).join('');
      const b = modal(`<h3>리볼버 도박</h3>
        <div class="betstat"><span class="good">획득 ${won}장</span><span class="bad">실패 ${pd.strikes}/2</span></div>
        <p class="ruleline">맞히면 그 카드 1장 획득 · 틀리면 실패 1번 · 2번 틀리면 끝</p>
        ${hist ? `<p><small>지금까지 나온 카드</small></p><div class="grid">${hist}</div>` : ''}
        <p>기준 카드:</p>${ref}<p>다음 카드는 이 카드보다…</p>
        <div class="row"><button class="btn gold" id="bHi">높다 ▲<br><small>(같아도 정답)</small></button><button class="btn gold" id="bLo">낮다 ▼<br><small>(같아도 정답)</small></button></div>`);
      b.querySelector('#bHi').onclick = () => send({ type: 'bet', hi: true });
      b.querySelector('#bLo').onclick = () => send({ type: 'bet', hi: false });
    } else if (pd.type === 'hilo') {
      const b = modal(`<h3>편식쟁이의 사냥 — ${pd.x}장 찾기</h3>
        <div class="rulebox">
          <p><b>1.</b> 아래 카드보다 <b>높은 카드</b>를 찾을지, <b>낮은 카드</b>를 찾을지 고르세요.</p>
          <p><b>2.</b> 덱을 1장씩 뒤집어서 <span class="good">고른 쪽에 맞는 카드가 나오면 1장씩 가져와요.</span></p>
          <p><b>3.</b> <b>${pd.x}장</b>을 모을 때까지 계속 뒤집어요. 맞지 않는 카드와 같은 숫자는 버려요.</p>
          <p class="tip">요령: 이 카드가 낮으면 "높은 카드", 높으면 "낮은 카드"를 고르면 빨리 모여요. (2 &lt; … &lt; 10 &lt; J &lt; Q &lt; K &lt; A)</p>
        </div>
        <p>기준 카드 (이 카드는 버려요):</p>${ref}
        <div class="row"><button class="btn gold" id="bHi">더 높은 카드 ▲</button><button class="btn gold" id="bLo">더 낮은 카드 ▼</button></div>`);
      b.querySelector('#bHi').onclick = () => send({ type: 'hilo', hi: true });
      b.querySelector('#bLo').onclick = () => send({ type: 'hilo', hi: false });
    } else if (pd.type === 'color') {
      const b = modal(`<h3>실타래 풀기 — ${pd.x}장</h3><div class="rulebox"><p><b>1.</b> 빨강(♥♦)과 검정(♣♠) 중 하나를 고르세요.</p><p><b>2.</b> 덱을 1장씩 뒤집어서 <span class="good">고른 색이 나오면 1장씩 가져와요.</span></p><p><b>3.</b> <b>${pd.x}장</b>을 모을 때까지 계속하고, 다른 색은 버려요.</p></div><div class="row"><button class="btn red" id="bR">빨강 ♥♦</button><button class="btn" id="bB" style="background:#2b2b3a;color:#fff">검정 ♣♠</button></div>`);
      b.querySelector('#bR').onclick = () => send({ type: 'color', red: true });
      b.querySelector('#bB').onclick = () => send({ type: 'color', red: false });
    } else if (pd.type === 'keep' || pd.type === 'browse' || pd.type === 'buddyPick') {
      let cards, n, title, single = false;
      if (pd.type === 'keep') { cards = pd.cards; n = pd.n; title = pd.title; }
      if (pd.type === 'browse') { cards = sortHand(pd.src === 'deck' ? S.deck : S.disc); n = pd.max; title = pd.title; }
      if (pd.type === 'buddyPick') { cards = sortHand(S.players[pd.from].hand); n = 1; single = true; title = pd.title; }
      const b = modal(`<h3>${esc(title)}</h3><p><small>${pd.type === 'keep' ? `정확히 ${n}장` : pd.type === 'browse' ? `0~${n}장 (덱은 고른 뒤 다시 섞습니다)` : '1장'}을 누르세요</small></p><div class="grid" id="mg"></div><button class="btn gold" id="mOk">확인 (<span id="mc">0</span>장)</button>`);
      const g = b.querySelector('#mg');
      const upd = () => { b.querySelector('#mc').textContent = C.msel.length; const ok = pd.type === 'keep' ? C.msel.length === n : pd.type === 'browse' ? C.msel.length <= n : (C.msel.length === 1 || !cards.length); b.querySelector('#mOk').disabled = !ok; };
      cards.forEach(c => {
        const e = cardEl(c); e.onclick = () => {
          const j = C.msel.indexOf(c);
          if (j >= 0) C.msel.splice(j, 1); else { if (single) { C.msel = []; g.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); } else if (C.msel.length >= n) return toast(`최대 ${n}장`); C.msel.push(c); }
          e.classList.toggle('sel', C.msel.includes(c)); SND.play('select', { vol: .6 }); upd();
        };
        g.appendChild(e);
      });
      if (!cards.length) g.innerHTML = '<p>고를 카드가 없습니다.</p>';
      upd();
      b.querySelector('#mOk').onclick = () => {
        const cs = C.msel.slice();
        if (pd.type === 'keep') send({ type: 'keep', cards: cs });
        else if (pd.type === 'browse') send({ type: 'browse', cards: cs });
        else send({ type: 'buddyPick', card: cs[0] });
      };
    } else if (pd.type === 'split') {
      const kids = pd.kids.map(id => S.enemies.find(e => e.id === id));
      let x = Math.ceil(pd.amount / 2);
      const b = modal(`<h3>분열! 남은 피해 ${pd.amount} 나누기</h3><p>남은 피해가 2배(${pd.amount})가 되었습니다. 새 슬라임 2마리에게 나눠 주세요. 이렇게 쓰러진 슬라임은 더 분열하지 않습니다.</p>
        <div class="split"><div><div class="enemy"><img src="img/${ENEMY[kids[0].kind].img}.webp"></div><div class="num" id="n1"></div></div>
        <div><button class="btn small" id="toL">◀</button><br><br><button class="btn small" id="toR">▶</button></div>
        <div><div class="enemy"><img src="img/${ENEMY[kids[1].kind].img}.webp"></div><div class="num" id="n2"></div></div></div>
        <p style="text-align:center"><small>체력: 각각 ${kids[0].hp}</small></p><button class="btn gold" id="mOk">확인</button>`);
      const upd = () => { b.querySelector('#n1').textContent = x; b.querySelector('#n2').textContent = pd.amount - x; };
      b.querySelector('#toL').onclick = () => { if (x < pd.amount) x++; upd(); SND.play('select'); };
      b.querySelector('#toR').onclick = () => { if (x > 0) x--; upd(); SND.play('select'); };
      upd();
      b.querySelector('#mOk').onclick = () => send({ type: 'split', first: x });
    }
  }

  // ---------- 정보 창 ----------
  function showChar(ch, seat) {
    const c = CHARS[ch]; if (!c) return;
    const used = seat !== undefined && C.S && C.S.players[seat].dmUsed;
    const b = modal(`<h3>${c.title} ${c.name}</h3><div class="cols"><img src="img/${used ? 'used_' : 'char_'}${ch}.webp"><div><p>공격 족보: <b>${c.handName}</b><br><small>${HANDTEXT[c.hand]}</small><br>피해: <b>${c.dmg}</b> + 그림카드(J·Q·K) 1장당 +1</p></div></div>
      <div class="skillbox"><b>카드 다시뽑기 「${c.de}」</b> (차례마다 1번)\n${esc(c.deText)}</div>
      <div class="skillbox"><b>필사의 수단 「${c.dm}」</b> (전투마다 1번, 체력 10 이하)${used ? ' — 이번 전투에 사용함' : ''}\n${esc(c.dmText)}</div><button class="btn" id="mNo">닫기</button>`);
    b.querySelector('#mNo').onclick = closeModal;
  }
  function showEnemy(e) {
    const d = ENEMY[e.kind], S = C.S;
    const notes = [];
    if (d.split) notes.push(`쓰러지면 ${ENEMY[d.split].name} 2마리로 분열`);
    if (d.spawn) notes.push('공격받을 때마다 회색 슬라임을 낳음');
    if (d.armor) notes.push(`갑옷 ${d.armor}: 공격 피해 -${d.armor} (이번 차례에 피해를 주면 깨짐)`);
    if (d.atkRule === 'dragon') notes.push('공격력이 매번 1씩 오름 (1→2→3→…)');
    if (d.atkRule === 'robo') notes.push('공격력 3→2→1→0, 그다음은 게임 오버!');
    if (d.part) notes.push('딱 맞는 피해로 쓰러뜨리면 부품 주사위, 초과 피해면 폭발(파티 3 피해)');
    if (d.plunder) notes.push('살아 있으면 공격할 때마다 손패 1장 약탈');
    if (d.atkRule === 'pboss') notes.push('공격력 = 다른 해적 수 + 1, 그림카드로 공격하면 약탈 +2');
    const b = modal(`<h3>${d.name}</h3><img class="full" src="img/${d.img}.webp"><p>체력 ${Math.max(0, e.hp)}/${e.max} · 다음 공격 ${e.dead ? '-' : K.previewAtk(S, e)}</p>${notes.length ? '<ul>' + notes.map(n => `<li>${n}</li>`).join('') + '</ul>' : ''}<button class="btn" id="mNo">닫기</button>`);
    b.querySelector('#mNo').onclick = closeModal;
  }
  function showRules(after) {
    const b = modal(`<h3>게임 방법</h3>
    <p><b>카레타</b>는 트럼프 카드 한 벌과 포커 족보로 하는 <b>2인 협동</b> 게임입니다. 두 사람은 <b>체력 20을 함께</b> 씁니다. 0이 되면 패배!</p>
    <p><b>캐릭터</b>마다 찾는 족보가 다릅니다.<br>붐파르: 투 페어(4장) 4피해 · 크니벨: 트리플(3장) 3피해 · 크라-라: 플러시(5장) 5피해 · 시클롭프: 스트레이트(5장) 5피해<br>공격에 쓴 카드 중 <b>그림카드(J·Q·K) 1장당 +1 피해</b>. A는 K보다 높지만 A-2-3-4-5 스트레이트도 됩니다.</p>
    <p><b>진행</b>: 행성을 고르고 전투 1 → 전투 2 → 보스전. 보스를 쓰러뜨리면 승리! 전투 사이에 체력은 회복되지 않습니다.</p>
    <p><b>전투 시작</b>: 덱을 섞고, 각자 1장씩 공개해 높은 사람이 먼저 합니다. 각자 6장을 받고, 원하면 손패를 맞바꿀 수 있습니다.</p>
    <p><b>내 차례</b>: 카드 1장을 뽑고, 원하는 순서로<br>• <b>공격</b> (차례마다 최대 2번): 족보 카드를 내고 적 하나에게 피해. 쓴 장수만큼 다시 뽑습니다. 남은 피해는 다른 적에게 넘어가지 않습니다.<br>• <b>카드 다시뽑기</b> (차례마다 1번)<br>• <b>필사의 수단</b> (전투마다 1번, 체력 10 이하일 때)<br>카드 다시뽑기와 필사의 수단은 같은 차례에 함께 쓸 수 없습니다.<br>끝나면 손패를 <b>7장</b>으로 맞추고 차례를 넘깁니다.</p>
    <p><b>몬스터 공격</b>: 두 사람의 차례가 끝나면 살아 있는 모든 적이 공격력만큼 파티 체력을 깎습니다.</p>
    <p>덱이 떨어지면 버린 카드를 섞어 새 덱을 만듭니다.</p>
    <p><b>행성 특수 규칙</b></p>${Object.values(PLANETS).map(p => `<div class="skillbox"><b>${p.name} — ${p.mech}</b>\n${esc(p.text)}</div>`).join('')}
    <div class="skillbox"><b>로보드롬 부품 (주사위)</b>\n${Object.entries(UPGRADES).map(([k, v]) => k + '. ' + v).join('\n')}</div>
    <p><small>원작: KARETA, Made by Reebalt. 그림은 원작 프린트앤플레이 자료를 사용했습니다.</small></p>
    <button class="btn" id="mNo">${after ? '알겠어요, 시작!' : '닫기'}</button>`);
    if (after) $('#modal').dataset.k = 'summary';
    b.querySelector('#mNo').onclick = () => { closeModal(); if (after) after(); };
  }
  function soundPanel(box) {
    box.innerHTML = `<div class="sp-title">배경음 고르기 <small id="spNow"></small></div><div class="trks">${SND.TRACKS.map(t => `<button class="trk" data-t="${t.id}">${t.name}</button>`).join('')}<button class="trk" data-t="0">끄기</button></div>
      <div class="vol"><span>배경음 크기</span><input type="range" min="0" max="1" step="0.05" class="vB"><b class="vBv"></b></div>
      <div class="vol"><span>효과음 크기</span><input type="range" min="0" max="1" step="0.05" class="vS"><b class="vSv"></b></div>`;
    const sync = () => {
      box.querySelectorAll('.trk').forEach(y => y.classList.toggle('on', +y.dataset.t === SND.vol.track));
      box.querySelector('.vB').value = SND.vol.bgm; box.querySelector('.vBv').textContent = Math.round(SND.vol.bgm * 100);
      box.querySelector('.vS').value = SND.vol.sfx; box.querySelector('.vSv').textContent = Math.round(SND.vol.sfx * 100);
      const t = SND.TRACKS.find(x => x.id === SND.vol.track); box.querySelector('#spNow').textContent = t ? `(지금: ${t.name})` : '(꺼짐)';
    };
    box.querySelectorAll('.trk').forEach(x => x.onclick = () => { SND.unlock(); SND.setVol('track', +x.dataset.t); if (+x.dataset.t && SND.vol.bgm === 0) SND.setVol('bgm', .4); sync(); });
    box.querySelector('.vB').oninput = e => { SND.unlock(); SND.setVol('bgm', +e.target.value); sync(); };
    box.querySelector('.vS').oninput = e => { SND.setVol('sfx', +e.target.value); sync(); };
    box.querySelector('.vS').onchange = () => { SND.play('splat'); };
    sync();
  }
  function showSettings() {
    const b = modal(`<h3>소리·음악 설정</h3>
      <div id="spM"></div>
      <div class="vol"><span>내 이름</span><input id="vN" maxlength="10" value="${esc(myName())}" placeholder="이름" style="flex:1;padding:6px;font-size:15px"></div>
      ${C.mode === 'host' ? `<button class="btn gold" id="mInv">친구 초대 링크 다시 보내기</button>` : ''}
      ${C.mode && C.S && C.S.phase !== 'lobby' && C.mode !== 'guest' ? '<button class="btn red" id="mQuit">게임 포기 (처음으로)</button>' : ''}
      <button class="btn" id="mNo">닫기</button>`);
    soundPanel(b.querySelector('#spM'));
    b.querySelector('#vN').onchange = e => { localStorage.setItem('kareta_name', e.target.value.trim()); };
    if (b.querySelector('#mInv')) b.querySelector('#mInv').onclick = share;
    if (b.querySelector('#mQuit')) b.querySelector('#mQuit').onclick = () => { if (confirm('게임을 포기하고 처음 화면으로 갈까요?')) { if (C.mode === 'host') localStorage.removeItem('kareta_host_' + C.code); location.href = BASE; } };
    b.querySelector('#mNo').onclick = closeModal;
  }
  function showSummary(after) {
    const S = C.S;
    const mine = S && S.players && C.mode ? S.players[C.mode === 'solo' ? 0 : C.seat] : null;
    const b = modal(`<h3>게임 방법 한눈에 보기</h3>
      <div class="sum">
        <div class="si"><i>목표</i><p>두 사람이 <b>체력 20을 함께</b> 씁니다. 전투 1 → 전투 2 → <b>보스전</b>을 이기면 승리! 체력이 0이 되면 패배. 전투 사이에 체력은 회복되지 않아요.</p></div>
        <div class="si"><i>준비</i><p>전투마다 덱을 섞고, 1장씩 뒤집어 <b>높은 사람이 먼저</b> 합니다. 각자 6장을 받고, 원하면 손패를 <b>맞바꿀</b> 수 있어요.</p></div>
        <div class="si"><i>내 차례</i><p>① 카드 1장을 자동으로 뽑아요.<br>② 아래 행동을 원하는 순서로 해요.<br>③ <b>턴 종료</b> — 손패가 7장보다 많으면 7장으로 버려요.</p></div>
        <div class="si"><i>공격</i><p>내 캐릭터의 <b>족보</b>를 내면 적 하나에게 피해! 차례마다 <b>최대 2번</b>. 그림카드(J·Q·K) 1장당 <b>+1 피해</b>. 쓴 장수만큼 다시 뽑아요.</p></div>
        <div class="si"><i>족보</i><p>붐파르 <b>투 페어</b>(4장) 4피해 · 크니벨 <b>트리플</b>(3장) 3피해<br>크라-라 <b>플러시</b>(같은 무늬 5장) 5피해 · 시클롭프 <b>스트레이트</b>(연속 5장) 5피해<br><small>A는 가장 높지만 A-2-3-4-5도 스트레이트예요.</small></p></div>
        <div class="si"><i>스킬</i><p><b>카드 다시뽑기</b>: 차례마다 1번, 좋은 카드를 찾는 기술.<br><b>필사의 수단</b>: 체력 10 이하일 때 전투마다 1번, 체력 3 회복 + 특수 효과.<br>둘은 같은 차례에 함께 못 써요.</p></div>
        <div class="si"><i>몬스터</i><p>두 사람 차례가 모두 끝나면 살아 있는 적들이 <b>공격력만큼</b> 체력을 깎아요. 화면 위 "다음 몬스터 공격"을 확인하세요.</p></div>
        <div class="si"><i>요령</i><p><b>조합 찾기</b> 버튼을 누르면 낼 수 있는 족보를 자동으로 골라 줘요. 캐릭터·적 그림을 누르면 자세한 설명이 나와요.</p></div>
      </div>
      ${S && S.planet && S.phase !== undefined ? `<div class="skillbox"><b>이번 행성: ${PLANETS[S.planet].name} — ${PLANETS[S.planet].mech}</b>\n${esc(PLANETS[S.planet].text)}</div>` : ''}
      <div class="row"><button class="btn gold" id="mOk2">${after ? '알겠어요, 시작!' : '닫기'}</button><button class="btn" id="mFull">자세한 규칙</button></div>`);
    $('#modal').dataset.k = after ? 'summary' : '';
    b.querySelector('#mOk2').onclick = () => { closeModal(); if (after) after(); };
    b.querySelector('#mFull').onclick = () => showRules(after);
  }
  function showLog() {
    const S = C.S;
    const b = modal(`<h3>게임 기록</h3><div class="logl">${S.log.slice().reverse().map(l => `<div>${esc(l)}</div>`).join('')}</div><button class="btn" id="mNo">닫기</button>`);
    b.querySelector('#mNo').onclick = closeModal;
  }
  $('#bLog').onclick = showLog; $('#bHelp').onclick = () => showSummary(); $('#bMenu').onclick = showSettings;

  // ---------- 연출 ----------
  function rectOf(sel) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; return e ? e.getBoundingClientRect() : null; }
  function enemyEl(id) { return document.querySelector(`.enemy[data-id="${id}"]`); }
  function floatAt(r, text, cls) {
    if (!r) return; const f = h('div', 'float ' + (cls || ''), text);
    f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height / 2) + 'px';
    $('#fx').appendChild(f); setTimeout(() => f.remove(), 1200);
  }
  function flash(white) { const f = h('div', 'flash' + (white ? ' white' : '')); $('#fx').appendChild(f); setTimeout(() => f.remove(), 450); }
  function anim(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 600); }
  function flyCards(cards, targetId) {
    const hand = document.querySelectorAll('#hand .pc');
    const t = rectOf(enemyEl(targetId)); if (!t) return;
    cards.forEach((c, i) => {
      const src = [...hand].find(x => x.dataset.c === c); const r = src ? src.getBoundingClientRect() : rectOf('#hand');
      const e = cardEl(c, 'fly'); e.style.left = r.left + 'px'; e.style.top = r.top + 'px';
      $('#fx').appendChild(e);
      setTimeout(() => { e.style.left = (t.left + t.width / 2 - 31 + (i - cards.length / 2) * 8) + 'px'; e.style.top = (t.top + t.height / 2 - 45) + 'px'; e.style.transform = `rotate(${(i - 2) * 12}deg) scale(.7)`; }, 20 + i * 40);
      setTimeout(() => { e.style.transition = 'all .35s ease-out'; e.style.transform = `translate(${(Math.random() - .5) * 140}px,${-30 - Math.random() * 60}px) rotate(${(Math.random() - .5) * 200}deg) scale(.4)`; e.style.opacity = '0'; }, 500 + i * 30);
      setTimeout(() => e.remove(), 1000);
    });
  }
  // ---------- 타격감 ----------
  function mGroup(kind) {
    if (kind === 'blobO' || kind === 'blobG' || kind === 'glubb') return 'slime';
    if (kind === 'brain' || kind === 'helm') return 'bot';
    if (kind === 'dragon') return 'drag';
    if (kind === 'robo' || kind === 'pboss') return 'boss';
    return 'gob';
  }
  function quake(lv) { const g = $('#game'); g.classList.remove('quake1', 'quake2', 'quake3'); void g.offsetWidth; g.classList.add('quake' + Math.min(3, lv)); setTimeout(() => g.classList.remove('quake' + Math.min(3, lv)), 500); }
  // 초록 피 자국: 첨부받은 Free Blood Splash(Sova Digital) 스프라이트를 초록으로 바꾼 것
  const FX = {
    splash: { src: 'img/gblood_splash.webp', fw: 188, fh: 179, n: 6, px: 75, py: 76 },
    spurt: { src: 'img/gblood_spurt.webp', fw: 320, fh: 134, n: 6, px: 37, py: 63 },
    drops: { src: 'img/gblood_drops.webp', fw: 203, fh: 170, n: 18, px: 84, py: 119 }
  };
  Object.values(FX).forEach(f => { const im = new Image(); im.src = f.src; });
  // seq: 재생할 프레임 순서, hold: 마지막 프레임을 남겨 두는 시간(ms)
  function spriteFx(kind, cx, cy, scale, rot, seq, fps, hold) {
    const f = FX[kind], w = f.fw * scale, hgt = f.fh * scale;
    const e = h('div', 'bfx');
    e.style.width = w + 'px'; e.style.height = hgt + 'px';
    e.style.left = (cx - f.px * scale) + 'px'; e.style.top = (cy - f.py * scale) + 'px';
    e.style.transformOrigin = `${f.px * scale}px ${f.py * scale}px`;
    e.style.transform = `rotate(${rot}deg)`;
    e.style.backgroundImage = `url(${f.src})`;
    e.style.backgroundSize = `${w * f.n}px ${hgt}px`;
    $('#fx').appendChild(e);
    let k = 0;
    const show = () => { e.style.backgroundPosition = `${-seq[k] * w}px 0`; };
    show();
    const t = setInterval(() => {
      k++;
      if (k >= seq.length) {
        clearInterval(t);
        if (hold) { setTimeout(() => { e.style.transition = 'opacity .5s'; e.style.opacity = '0'; }, hold); setTimeout(() => e.remove(), hold + 550); }
        else e.remove();
        return;
      }
      show();
    }, 1000 / fps);
  }
  function splashBlood(r, big) {
    if (!r) return;
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
    const sc = r.width / 188 * (big ? 1.25 : 0.95);
    // 1) 튀는 피줄기 (아래에서 맞았으니 위쪽으로)
    spriteFx('spurt', cx, cy, sc * 0.85, -90 + (Math.random() - .5) * 70, [0, 1, 2, 3, 4, 5], 20, 0);
    if (big) spriteFx('spurt', cx, cy, sc * 0.8, -90 + (Math.random() < .5 ? -60 : 60), [0, 1, 2, 3, 4, 5], 20, 0);
    // 2) 몬스터 몸에 묻는 피 자국: 퍼진 뒤 약 2초 남았다가 사라짐
    spriteFx('splash', cx + (Math.random() - .5) * r.width * .2, cy + (Math.random() - .5) * r.height * .15, sc, Math.random() * 360, [0, 1, 2], 18, 1700);
    if (big) spriteFx('drops', cx, cy + r.height * .1, sc * 1.1, 0, Array.from({ length: 18 }, (_, i) => i), 24, 0);
  }
  function impact(id, n, willDie) {
    const el = enemyEl(id), r = rectOf(el);
    const en = C.S.enemies.find(x => x.id === id); const g = en ? mGroup(en.kind) : 'gob';
    const big = n >= 6;
    SND.play(big ? 'power' : 'place');
    if (n > 0) {
      SND.play('splat', { vol: .9 });
      if (!willDie) setTimeout(() => SND.play('m_' + g + '_hurt'), 90);
      if (el) { el.classList.remove('impact'); void el.offsetWidth; el.classList.add('impact'); setTimeout(() => el && el.classList.remove('impact'), 600); }
      quake(big ? 2 : 1);
      splashBlood(r, false);
      if (navigator.vibrate) try { navigator.vibrate(big ? [30, 30, 60] : 40); } catch (x) {}
    } else if (el) anim(el, 'shake');
    if (r) { const f = h('div', 'dmg' + (big ? ' big' : '') + (n === 0 ? ' zero' : ''), n > 0 ? '-' + n : '0'); f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height * .42) + 'px'; $('#fx').appendChild(f); setTimeout(() => f.remove(), 1300); }
  }

  function playEvents(evs) { evq.push(...evs); if (!evBusy) runEv(); }
  function runEv() {
    if (!evq.length) { evBusy = false; if (C.modalLater) { C.modalLater = false; setTimeout(() => { if (!evBusy && C.S && C.S.phase !== 'lobby') phaseModals(C.S, viewSeat()); }, 250); } return; }
    evBusy = true;
    const e = evq.shift();
    const d = doEv(e);
    setTimeout(runEv, d);
  }
  function doEv(e) {
    const S = C.S, vs = viewSeat();
    switch (e.k) {
      case 'shuffle': SND.play('shuffle'); return 250;
      case 'fight': {
        SND.play('deal');
        if (S.fight === 2) { const b = S.enemies.find(x => ENEMY[x.kind].boss); const g = b ? mGroup(b.kind) : 'boss'; setTimeout(() => SND.play(g === 'slime' ? 'm_slime_atk' : g === 'drag' ? 'm_drag_hurt' : 'm_boss_enter'), 300); }
        return 200;
      }
      case 'draw': {
        SND.play(e.n > 2 ? 'deal' : 'draw');
        if (e.w === vs) { const hs = S.players[vs].hand.slice(-e.n); document.querySelectorAll('#hand .pc').forEach(x => { if (hs.includes(x.dataset.c)) anim(x, 'newcard'); }); }
        else anim($('#buddy'), 'shake');
        return 180;
      }
      case 'turn': SND.play('turn'); if (S.phase === 'turn') banner((C.mode !== 'solo' && e.w === C.seat) ? '내 차례!' : cn(S, e.w) + '의 차례'); return 500;
      case 'endturn': SND.play('endturn'); return 120;
      case 'skill': SND.play('skill'); banner(e.de ? `${CHARS[e.de].de}!` : `${CHARS[e.dm].dm}!`); return 500;
      case 'attack': {
        SND.play('attack');
        if (C.mode !== 'solo' && e.w !== C.seat) { // 친구의 공격: 동료 칸에서 날아옴
          const t = rectOf(enemyEl(e.id)), r = rectOf('#buddy');
          if (t && r) e.cards.forEach((c, i) => { const x = cardEl(c, 'fly'); x.style.left = r.left + 40 + 'px'; x.style.top = r.top + 'px'; $('#fx').appendChild(x); setTimeout(() => { x.style.left = t.left + t.width / 2 - 31 + i * 8 + 'px'; x.style.top = t.top + 10 + 'px'; x.style.transform = 'scale(.7)'; }, 20 + i * 40); setTimeout(() => x.style.opacity = '0', 520); setTimeout(() => x.remove(), 1000); });
        }
        return 480;
      }
      case 'armor': SND.play('armor'); floatAt(rectOf(enemyEl(e.id)), '갑옷!', 'info'); return 250;
      case 'hit': {
        releaseHold();
        const willDie = evq.some(x => x.k === 'kill' && x.id === e.id);
        impact(e.id, e.n, willDie);
        return willDie ? 260 : 560;
      }
      case 'kill': {
        const en = S.enemies.find(x => x.id === e.id);
        const g = en ? mGroup(en.kind) : 'gob';
        SND.play('kill');
        SND.play(en && en.kind === 'glubb' ? 'm_slime_boss_die' : 'm_' + g + '_die');
        const el = enemyEl(e.id); if (el && !el.classList.contains('dying')) { el.classList.add('dying'); }
        splashBlood(rectOf(el), true);
        if (en && ENEMY[en.kind].boss) { flash(true); quake(3); }
        return 900;
      }
      case 'split': SND.play('split'); e.kids.forEach(k => anim(enemyEl(k), 'born')); return 400;
      case 'spawn': SND.play('spawn'); anim(enemyEl(e.id), 'born'); floatAt(rectOf(enemyEl(e.id)), '+1 슬라임', 'info'); return 350;
      case 'explode': SND.play('explode'); flash(true); floatAt(rectOf(enemyEl(e.id)), '폭발!', 'info'); return 400;
      case 'eatk': {
        const en = S.enemies.find(x => x.id === e.id); const g = en ? mGroup(en.kind) : 'gob';
        anim(enemyEl(e.id), 'lunge');
        SND.play(g === 'slime' ? 'm_slime_atk' : g === 'gob' ? 'm_gob_atk' : g === 'bot' ? 'm_bot_hurt' : g === 'drag' ? 'm_drag_hurt' : 'm_boss_hurt', { vol: .7 });
        if (e.n > 0) setTimeout(() => { SND.play('hit'); quake(1); }, 220);
        return 650;
      }
      case 'hurt': flash(); anim($('#top'), 'shake'); floatAt(rectOf('#hpText'), '-' + e.n); if (navigator.vibrate) try { navigator.vibrate(60); } catch (x) {} return 300;
      case 'heal': SND.play('heal'); floatAt(rectOf('#hpText'), '+' + e.n, 'heal'); return 400;
      case 'dice': {
        SND.play('dice');
        const md = $('#modal');
        if (!md.dataset.k) {
          const b = modal(`<h3>부품 주사위!</h3><div class="dicebox" id="dv">?</div><p id="dt"></p><button class="btn gold" id="mNo">확인</button>`);
          md.dataset.k = 'dice';
          let i = 0; const seq = e.rolls; const tick = setInterval(() => { b.querySelector('#dv').textContent = 1 + Math.floor(Math.random() * 6); if (++i > 8) { clearInterval(tick); b.querySelector('#dv').textContent = seq.join(' → '); b.querySelector('#dt').innerHTML = `<b>부품 ${e.up}</b>: ${UPGRADES[e.up]}${seq.length > 1 ? '<br><small>(이미 가진 부품이 나와 다시 굴림)</small>' : ''}`; SND.play('ok'); } }, 70);
          b.querySelector('#mNo').onclick = () => { closeModal(); render(); };
        } else toast(`부품 ${e.up}: ${UPGRADES[e.up]}`);
        return 900;
      }
      case 'plunder': SND.play('plunder'); toast(`약탈! ${cn(S, e.w)}의 ${e.cards.map(K.cardName).join(' ')} 빼앗김`); return 500;
      case 'reveal': SND.play('reveal'); document.querySelectorAll('#reveal .pc').forEach((x, i) => { x.style.animationDelay = i * 60 + 'ms'; anim(x, 'newcard'); }); return 400;
      case 'bet': SND.play(e.ok ? 'ok' : 'fail'); floatAt(rectOf('#status'), e.ok ? '적중!' : '실패!', e.ok ? 'heal' : ''); return 300;
      case 'discard': SND.play('discard'); return 150;
      case 'give': SND.play('give'); floatAt(rectOf('#buddy'), `카드 ${e.n}장 →`, 'info'); return 300;
      case 'swap': SND.play('swap'); toast('손패를 맞바꿨습니다'); return 300;
      case 'click': SND.play('toggle'); return 0;
      case 'clear': SND.play('clear'); banner('전투 승리!'); return 600;
      case 'win': SND.play('win'); banner('행성 정복!'); return 600;
      case 'lose': SND.play('lose'); return 600;
    }
    return 0;
  }

  window.addEventListener('resize', () => { if (C.S && C.S.phase !== 'lobby' && !$('#game').classList.contains('hidden')) renderHand(); });

  document.addEventListener('click', e => { const b = e.target.closest('.btn,.ico,.trk,.hint,.adjrow button'); if (b && !b.disabled) SND.play('click'); }, true);
  soundPanel($('#spTitle')); soundPanel($('#spLobby'));
  // ---------- 시작 ----------
  const q = new URLSearchParams(location.search);
  if (q.get('r')) startGuest(q.get('r').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5));
  else if (q.get('host')) {
    const code = q.get('host').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    let saved = null; try { saved = JSON.parse(localStorage.getItem('kareta_host_' + code)); } catch (e) {}
    startHost(code, saved && saved.v === 1 ? saved : null);
  }
  window.__C = C;
})();
