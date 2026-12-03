// KARETA 한글판 — 규칙 엔진 (방장 기기에서만 실행)
(function (G) {
  'use strict';

  const CHARS = {
    bumpar:  { name: '붐파르', title: '기관장', hand: 'twopair', handName: '투 페어', dmg: 4,
      de: '리볼버 도박', dm: '참호 맞교환',
      deText: '① 카드 4장을 버립니다.\n② 덱 맨 위 카드를 뽑아 숫자를 확인합니다.\n③ 다음 카드가 그보다 "높거나 같다" / "낮거나 같다" 중 하나에 겁니다.\n④ 맞히면 그 카드를 가져오고, 틀리면 버리고 실패 1회. 다음 카드로 계속 겁니다.\n⑤ 실패 2회가 되면 끝. 손패를 7장으로 맞춥니다.',
      dmText: '① 파티 체력 3 회복\n② 2장만 남기고 나머지 손패를 모두 동료에게 줍니다.\n③ 카드 7장을 뽑습니다.' },
    knyvel:  { name: '크니벨', title: '선장', hand: 'trips', handName: '트리플', dmg: 3,
      de: '뱃속 대장간', dm: '비상 폭주',
      deText: '① 카드 3장을 버립니다.\n② 덱에서 6장을 공개해 3장을 가지고 나머지는 버립니다.',
      dmText: '① 파티 체력 3 회복\n② 동료에게 카드 3장을 줍니다.\n③ 덱 맨 위에서 3장을 뽑습니다.\n④ 버린 카드 더미 맨 위에서 3장을 가져옵니다.' },
    krahlah: { name: '크라-라', title: '항해사', hand: 'flush', handName: '플러시', dmg: 5,
      de: '실타래 풀기', dm: '영혼의 쿠키',
      deText: '① 카드를 X장(최대 3장) 버립니다.\n② 빨강(♥♦) 또는 검정(♣♠)을 선언합니다.\n③ 선언한 색 카드가 X장 나올 때까지 덱을 공개해 그 카드들을 가져옵니다. 다른 색은 버립니다.',
      dmText: '① 파티 체력 3 회복\n② 동료가 내 손패에서 1장을 골라 가져갑니다.\n③ 덱을 살펴보고 원하는 카드를 최대 3장 가져옵니다.' },
    siklopf: { name: '시클롭프', title: '요리사', hand: 'straight', handName: '스트레이트', dmg: 5,
      de: '편식쟁이의 사냥', dm: '무덤 만찬',
      deText: '① 카드를 X장(최대 4장) 버립니다.\n② 덱 맨 위 카드를 공개합니다.\n③ 그보다 "높은 카드" / "낮은 카드" 중 원하는 쪽을 선언하고 그 카드는 버립니다.\n④ 선언에 맞는 카드가 X장 나올 때까지 공개해 가져옵니다. 나머지는 버립니다.',
      dmText: '① 파티 체력 3 회복\n② 동료에게 카드를 X장(최대 3장) 줍니다.\n③ 버린 카드 더미를 살펴보고 최대 X장을 가져옵니다.' }
  };
  const HANDTEXT = {
    twopair: '서로 다른 숫자의 페어 2쌍 (카드 4장)',
    trips: '같은 숫자 3장 (카드 3장)',
    flush: '같은 무늬 5장',
    straight: '연속된 숫자 5장 (A는 A-2-3-4-5 또는 10-J-Q-K-A)'
  };

  const ENEMY = {
    blobO:   { name: '주황 슬라임', hp: 5, atk: 2, img: 'e_blobO', split: 'blobG' },
    blobG:   { name: '회색 슬라임', hp: 3, atk: 1, img: 'e_blobG' },
    glubb:   { name: '대왕 글럽', hp: 15, atk: 5, img: 'e_glubbBoss', split: 'blobO', spawn: true, boss: true },
    gob:     { name: '고블린', hp: 3, atk: 2, img: 'e_gob' },
    gobA:    { name: '중갑 고블린', hp: 5, atk: 4, img: 'e_gobA', armor: 1 },
    dragon:  { name: '드래곤 더곤', hp: 20, atk: 0, img: 'e_dragon', armor: 2, boss: true, atkRule: 'dragon' },
    brain:   { name: '두뇌 로봇', hp: 6, atk: 1, img: 'e_brain', part: true },
    helm:    { name: '헬멧 로봇', hp: 9, atk: 2, img: 'e_helm', part: true },
    robo:    { name: '거대 로보', hp: 35, atk: 3, img: 'e_robo', boss: true, atkRule: 'robo' },
    pirate:  { name: '해골 해적', hp: 3, atk: 0, img: 'e_pirate', plunder: true },
    captain: { name: '해적 항해사', hp: 8, atk: 4, img: 'e_captain' },
    pboss:   { name: '해적왕', hp: 15, atk: 1, img: 'e_pboss', boss: true, atkRule: 'pboss', facePlunder: true }
  };

  const PLANETS = {
    glubb:   { name: '글럽 IV', mech: '분열', img: 'planet_glubb', layout: 'layout_glubb',
      text: '슬라임을 쓰러뜨리면 작은 슬라임 2마리로 분열합니다 (대왕 글럽 → 주황 슬라임 2 → 회색 슬라임 2).\n쓰러뜨린 공격의 남은 피해는 2배가 되어 새 슬라임 2마리에게 원하는 대로 나눠 줍니다. 이렇게 쓰러진 슬라임은 더 분열하지 않습니다.\n대왕 글럽은 공격받을 때마다 회색 슬라임(체력 3, 공격 1)을 1마리 낳습니다.',
      fights: [['blobO', 'blobG'], ['blobO', 'blobO'], ['glubb']] },
    kripta:  { name: '크립타-20', mech: '갑옷', img: 'planet_kripta', layout: 'layout_kripta',
      text: '갑옷 1점마다 공격 피해가 1 줄어듭니다.\n이번 차례에 그 적에게 피해를 1이라도 주면 갑옷이 깨져서, 다음 차례가 시작될 때까지 피해를 줄이지 못합니다.\n드래곤 더곤의 공격력은 매 공격마다 1씩 오릅니다 (1→2→3→4…).',
      fights: [['gob', 'gob', 'gob'], ['gob', 'gobA', 'gobA', 'gob'], ['dragon']] },
    robo:    { name: '로보드롬', mech: '부품 강화', img: 'planet_robo', layout: 'layout_robo',
      text: '로봇(렌치 표시)을 체력보다 큰 피해로 쓰러뜨리면 폭발해 파티가 3 피해를 받습니다.\n딱 맞는 피해로 쓰러뜨리면 주사위를 굴려 강화 부품을 얻습니다 (같은 부품이 나오면 다시 굴림).\n거대 로보의 공격력은 3→2→1→0으로 줄어들고, 그다음엔 게임 오버입니다!',
      fights: [['brain', 'helm'], ['brain', 'helm', 'helm', 'brain'], ['brain', 'robo', 'brain']] },
    tortuga: { name: '토르투가 X', mech: '약탈', img: 'planet_tortuga', layout: 'layout_tortuga',
      text: '공격할 때마다 (피해를 주고 쓰러진 적을 치운 뒤, 카드를 다시 뽑기 전에) 살아 있는 약탈 해적 1명당 손패 1장이 무작위로 버려집니다.\n버려진 카드 1장당 파티가 1 피해, 그림 카드(J·Q·K)면 1 피해를 더 받습니다.\n해왕의 공격력 = 살아 있는 다른 해적 수 + 1. 해적왕이 살아 있을 때 그림 카드로 공격하면 약탈이 2장 늘어납니다.',
      fights: [['pirate', 'pirate', 'pirate'], ['captain', 'pirate', 'pirate', 'pirate'], ['pboss', 'pirate', 'pirate', 'pirate', 'pirate']] }
  };
  PLANETS.tortuga.text = PLANETS.tortuga.text.replace('해왕의', '해적왕의');

  const UPGRADES = {
    1: '로봇이 폭발하면 다른 적들도 3 피해를 받습니다',
    2: '파티 체력 5 회복',
    3: '모든 적의 공격 피해가 1씩 줄어듭니다',
    4: '공격할 때 피해를 1 늘리거나 줄일 수 있습니다',
    5: '각 플레이어가 다른 캐릭터의 카드 다시뽑기를 1번 쓸 수 있습니다',
    6: '거대 로보가 0 피해를 주는 차례가 1번 더 생깁니다'
  };

  // ---------- 카드 ----------
  const SUITS = ['S', 'H', 'D', 'C'];
  const R = c => parseInt(c, 10);
  const SU = c => c[c.length - 1];
  const isRed = c => SU(c) === 'H' || SU(c) === 'D';
  const isFace = c => R(c) >= 11 && R(c) <= 13;
  const RN = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
  const cardName = c => (RN[R(c)] || R(c)) + SYM[SU(c)];
  function fullDeck() { const d = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(r + s); return d; }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function checkHand(type, cards) {
    const rs = cards.map(R), ss = cards.map(SU);
    const cnt = {}; rs.forEach(r => cnt[r] = (cnt[r] || 0) + 1);
    const vals = Object.values(cnt).sort();
    if (type === 'twopair') return cards.length === 4 && vals.length === 2 && vals[0] === 2 && vals[1] === 2;
    if (type === 'trips') return cards.length === 3 && vals.length === 1;
    if (type === 'flush') return cards.length === 5 && ss.every(s => s === ss[0]);
    if (type === 'straight') {
      if (cards.length !== 5 || vals.length !== 5) return false;
      const s = rs.slice().sort((a, b) => a - b);
      if (s[4] - s[0] === 4) return true;
      return s.join() === '2,3,4,5,14';
    }
    return false;
  }
  // 손패에서 가능한 공격 조합 하나 찾기 (힌트용)
  function findHand(type, hand) {
    const n = { twopair: 4, trips: 3, flush: 5, straight: 5 }[type];
    if (hand.length < n) return null;
    let best = null, bestF = -1;
    const idx = [];
    const rec = (start) => {
      if (idx.length === n) {
        const cs = idx.map(i => hand[i]);
        if (checkHand(type, cs)) { const f = cs.filter(isFace).length; if (f > bestF) { bestF = f; best = cs; } }
        return;
      }
      for (let i = start; i < hand.length; i++) { idx.push(i); rec(i + 1); idx.pop(); }
    };
    if (hand.length <= 14) rec(0);
    return best;
  }

  // ---------- 상태 ----------
  function newState(mode) {
    return {
      v: 1, seq: 0, mode, phase: 'lobby', planet: 'glubb',
      players: [{ name: '플레이어 1', ch: null, hand: [], dmUsed: false, eng5: false, ready: false, on: true },
                { name: '플레이어 2', ch: null, hand: [], dmUsed: false, eng5: false, ready: false, on: mode === 'solo' }],
      hp: 20, fight: 0, deck: [], disc: [], enemies: [], order: [0, 1], ti: 0, round: 1, mphase: 0,
      t: fresh(), upg: [], pending: null, after: null, log: [], ev: [], first: null, eid: 0, lastReveal: []
    };
  }
  function fresh() { return { atk: 0, de: false, dm: false, broken: {} }; }

  function log(S, m) { S.log.push(m); if (S.log.length > 60) S.log.shift(); }
  function ev(S, e) { S.ev.push(e); }
  const cur = S => S.order[S.ti];
  const other = w => 1 - w;
  const P = (S, w) => S.players[w];
  const nm = (S, w) => CHARS[P(S, w).ch] ? CHARS[P(S, w).ch].name : P(S, w).name;
  const alive = S => S.enemies.filter(e => !e.dead);

  function heal(S, n, why) {
    const before = S.hp; S.hp = Math.min(20, S.hp + n);
    ev(S, { k: 'heal', n: S.hp - before }); log(S, `${why}: 파티 체력 ${S.hp - before} 회복 (${S.hp})`);
  }
  function hurt(S, n, why, src) {
    if (n <= 0) return;
    S.hp -= n; ev(S, { k: 'hurt', n, src }); log(S, `${why}: 파티가 ${n} 피해 (체력 ${Math.max(0, S.hp)})`);
  }

  function refill(S) {
    if (S.deck.length === 0 && S.disc.length > 0) {
      S.deck = shuffle(S.disc); S.disc = []; ev(S, { k: 'shuffle' }); log(S, '덱이 떨어져 버린 카드 더미를 섞어 새 덱을 만들었습니다');
    }
  }
  function topCard(S) { refill(S); return S.deck.length ? S.deck.pop() : null; }
  function draw(S, w, n, quiet) {
    let got = 0;
    for (let i = 0; i < n; i++) { const c = topCard(S); if (!c) break; P(S, w).hand.push(c); got++; }
    if (got) ev(S, { k: 'draw', w, n: got });
    if (!quiet && got) log(S, `${nm(S, w)}: 카드 ${got}장 뽑음`);
    return got;
  }
  function removeFromHand(S, w, cards) {
    const h = P(S, w).hand;
    for (const c of cards) { const i = h.indexOf(c); if (i < 0) return false; }
    for (const c of cards) h.splice(h.indexOf(c), 1);
    return true;
  }
  function hasAll(hand, cards) {
    const h = hand.slice();
    for (const c of cards) { const i = h.indexOf(c); if (i < 0) return false; h.splice(i, 1); }
    return true;
  }

  function mkEnemy(S, kind) {
    const d = ENEMY[kind];
    return { id: 'e' + (++S.eid), kind, hp: d.hp, max: d.hp, armor: d.armor || 0, dead: false, born: S.seq };
  }

  // ---------- 전투 준비 ----------
  function setupFight(S) {
    S.deck = shuffle(fullDeck()); S.disc = [];
    S.players.forEach(p => { p.hand = []; p.dmUsed = false; p.ready = false; });
    S.enemies = PLANETS[S.planet].fights[S.fight].map(k => mkEnemy(S, k));
    S.mphase = 0; S.t = fresh(); S.pending = null; S.after = null; S.lastReveal = [];
    // 선 정하기: 각자 1장씩 공개, 높은 사람이 먼저
    let tries = 0, a, b;
    const flips = [];
    do { a = S.deck.pop(); b = S.deck.pop(); flips.push([a, b]); S.disc.push(a, b); tries++; } while (R(a) === R(b) && tries < 10);
    const first = R(a) > R(b) ? 0 : 1;
    S.order = [first, other(first)]; S.ti = 0; S.round = 1;
    S.first = { flips, first };
    draw(S, 0, 6, true); draw(S, 1, 6, true);
    S.phase = 'intro';
    ev(S, { k: 'shuffle' }); ev(S, { k: 'fight' });
    const label = S.fight === 2 ? '보스전' : `전투 ${S.fight + 1}`;
    log(S, `── ${PLANETS[S.planet].name} ${label} 시작 ──`);
    log(S, `선 정하기: ${flips.map(f => cardName(f[0]) + ' vs ' + cardName(f[1])).join(', ')} → ${nm(S, first)} 먼저`);
  }

  function startTurn(S) {
    S.t = fresh(); S.lastReveal = [];
    const w = cur(S);
    ev(S, { k: 'turn', w });
    log(S, `▶ ${nm(S, w)}의 차례 (라운드 ${S.round})`);
    draw(S, w, 1, true);
  }

  function enemyAtk(S, e) {
    const d = ENEMY[e.kind];
    let a = d.atk;
    if (d.atkRule === 'dragon') a = S.mphase;           // 1,2,3...
    if (d.atkRule === 'robo') { const seq = [3, 2, 1, 0].concat(S.upg.includes(6) ? [0] : []); a = seq[S.mphase - 1]; if (a === undefined) a = 'GO'; }
    if (d.atkRule === 'pboss') a = alive(S).filter(x => x !== e).length + 1;
    if (typeof a === 'number' && S.upg.includes(3)) a = Math.max(0, a - 1);
    return a;
  }
  // 다음 몬스터 공격 미리보기 (mphase+1 기준)
  function previewAtk(S, e) { S.mphase++; const a = enemyAtk(S, e); S.mphase--; return a; }

  function monsterPhase(S) {
    S.mphase++;
    log(S, '── 몬스터의 공격! ──');
    for (const e of alive(S)) {
      const a = enemyAtk(S, e);
      if (a === 'GO') { ev(S, { k: 'eatk', id: e.id, n: 0 }); log(S, `${ENEMY[e.kind].name}: 시간이 다 됐습니다… 게임 오버!`); lose(S, '거대 로보의 카운트다운이 끝났습니다'); return; }
      ev(S, { k: 'eatk', id: e.id, n: a });
      if (a > 0) hurt(S, a, ENEMY[e.kind].name + '의 공격', e.id); else log(S, `${ENEMY[e.kind].name}: 공격 0`);
    }
    if (S.hp <= 0) lose(S, '파티의 체력이 0이 되었습니다');
  }
  function lose(S, why) { S.phase = 'lost'; S.pending = null; S.why = why; ev(S, { k: 'lose' }); log(S, '패배… ' + why); }

  function checkClear(S) {
    if (S.phase !== 'turn') return true;
    if (S.hp <= 0) { lose(S, '파티의 체력이 0이 되었습니다'); return true; }
    if (alive(S).length === 0 && !S.pending) {
      if (S.fight === 2) { S.phase = 'won'; ev(S, { k: 'win' }); log(S, `🏆 ${PLANETS[S.planet].name} 정복! 보스를 쓰러뜨렸습니다!`); }
      else { S.phase = 'cleared'; ev(S, { k: 'clear' }); log(S, `전투 ${S.fight + 1} 승리! (체력은 회복되지 않습니다)`); }
      return true;
    }
    return false;
  }

  function endTurnNow(S) {
    ev(S, { k: 'endturn', w: cur(S) });
    if (S.ti === 0) { S.ti = 1; startTurn(S); return; }
    monsterPhase(S);
    if (S.phase !== 'turn') return;
    S.ti = 0; S.round++; startTurn(S);
  }

  // ---------- 공격 ----------
  function killEnemy(S, e, excess, opts) {
    e.dead = true; e.hp = 0;
    ev(S, { k: 'kill', id: e.id });
    log(S, `${ENEMY[e.kind].name} 격파!`);
    const d = ENEMY[e.kind];
    if (opts && opts.noEffect) return;
    if (d.part) {
      if (excess > 0) {
        ev(S, { k: 'explode', id: e.id }); hurt(S, 3, `${d.name} 폭발 (초과 피해)`, e.id);
        if (S.upg.includes(1)) for (const o of alive(S)) { dealRaw(S, o, 3, '폭발 파편'); }
      } else rollUpgrade(S);
    }
    if (d.split && !(opts && opts.noSplit)) {
      const kids = [mkEnemy(S, d.split), mkEnemy(S, d.split)];
      S.enemies.push(...kids);
      ev(S, { k: 'split', id: e.id, kids: kids.map(k => k.id) });
      log(S, `${d.name}가 ${ENEMY[d.split].name} 2마리로 분열했습니다`);
      if (excess > 0) return { split: kids.map(k => k.id), amount: excess * 2 };
    }
    return null;
  }
  function dealRaw(S, e, n, why) {
    e.hp -= n; ev(S, { k: 'hit', id: e.id, n }); log(S, `${why}: ${ENEMY[e.kind].name}에게 ${n} 피해`);
    if (e.hp <= 0) killEnemy(S, e, 0, { noEffect: true, noSplit: true });
  }
  function rollUpgrade(S) {
    if (S.upg.length >= 6) { log(S, '부품을 모두 얻어 더 받을 것이 없습니다'); return; }
    const rolls = []; let r;
    do { r = 1 + Math.floor(Math.random() * 6); rolls.push(r); } while (S.upg.includes(r));
    S.upg.push(r);
    ev(S, { k: 'dice', rolls, up: r });
    log(S, `주사위 ${rolls.join('→')}: 부품 ${r} 획득 — ${UPGRADES[r]}`);
    if (r === 2) heal(S, 5, '부품 2');
  }

  function doAttack(S, w, a) {
    const p = P(S, w), ch = CHARS[p.ch];
    if (S.t.atk >= 2) return '이번 차례에는 이미 2번 공격했습니다';
    const cards = a.cards || [];
    if (!hasAll(p.hand, cards)) return '손패에 없는 카드입니다';
    if (!checkHand(ch.hand, cards)) return `${ch.handName}가 아닙니다 (${HANDTEXT[ch.hand]})`;
    const e = S.enemies.find(x => x.id === a.target && !x.dead);
    if (!e) return '공격할 적을 고르세요';
    removeFromHand(S, w, cards); S.disc.push(...cards);
    const faces = cards.filter(isFace).length;
    let dmg = ch.dmg + faces;
    let adj = 0;
    if (S.upg.includes(4) && (a.adj === 1 || a.adj === -1)) adj = a.adj;
    dmg = Math.max(0, dmg + adj);
    let note = `${ch.handName} ${cards.map(cardName).join(' ')} → 기본 ${ch.dmg}` + (faces ? ` + 그림 ${faces}` : '') + (adj ? ` ${adj > 0 ? '+' : ''}${adj}(부품)` : '');
    if (e.armor && !S.t.broken[e.id]) {
      const red = Math.min(dmg, e.armor); dmg -= red; note += ` − 갑옷 ${red}`;
      ev(S, { k: 'armor', id: e.id });
    }
    S.t.atk++;
    ev(S, { k: 'attack', w, cards, id: e.id, n: dmg });
    log(S, `${nm(S, w)}의 공격! ${note} = ${ENEMY[e.kind].name}에게 ${dmg} 피해`);
    if (dmg > 0 && e.armor) { S.t.broken[e.id] = true; }
    e.hp -= dmg;
    ev(S, { k: 'hit', id: e.id, n: dmg });
    if (ENEMY[e.kind].spawn) {
      const b = mkEnemy(S, 'blobG'); S.enemies.push(b); ev(S, { k: 'spawn', id: b.id, from: e.id });
      log(S, '대왕 글럽이 회색 슬라임을 낳았습니다');
    }
    S.after = { w, n: cards.length, faces };
    if (e.hp <= 0) {
      const excess = -e.hp;
      const sp = killEnemy(S, e, excess);
      if (sp) { S.pending = { type: 'split', who: w, kids: sp.split, amount: sp.amount }; return null; }
    }
    finishAttack(S);
    return null;
  }
  function finishAttack(S) {
    const A = S.after; S.after = null; if (!A) return;
    const w = A.w, p = P(S, w);
    if (S.hp > 0 && S.planet === 'tortuga') {
      let n = alive(S).filter(e => ENEMY[e.kind].plunder).length;
      const boss = alive(S).find(e => ENEMY[e.kind].facePlunder);
      if (boss && A.faces > 0) n += 2;
      const taken = [];
      for (let i = 0; i < n && p.hand.length; i++) { const j = Math.floor(Math.random() * p.hand.length); taken.push(p.hand.splice(j, 1)[0]); }
      if (taken.length) {
        S.disc.push(...taken);
        const dm = taken.length + taken.filter(isFace).length;
        ev(S, { k: 'plunder', w, cards: taken });
        hurt(S, dm, `약탈당함 (${taken.map(cardName).join(' ')})`);
      }
    }
    if (S.hp <= 0) { lose(S, '파티의 체력이 0이 되었습니다'); return; }
    draw(S, w, A.n, true);
    log(S, `${nm(S, w)}: 공격에 쓴 ${A.n}장만큼 다시 뽑음`);
    checkClear(S);
  }

  // ---------- 공개 (카드 다시뽑기) ----------
  function revealUntil(S, w, x, pred) {
    const got = [], miss = [], shown = [];
    let guard = 0;
    while (got.length < x && guard++ < 200) {
      if (S.deck.length === 0) {
        if (S.disc.length === 0) break;
        S.deck = shuffle(S.disc); S.disc = []; ev(S, { k: 'shuffle' });
      }
      const c = S.deck.pop(); shown.push(c);
      if (pred(c)) got.push(c); else miss.push(c);
    }
    P(S, w).hand.push(...got); S.disc.push(...miss);
    S.lastReveal = shown;
    ev(S, { k: 'reveal', w, cards: shown, got });
    log(S, `공개: ${shown.map(cardName).join(' ') || '없음'} → ${got.length}장 가져옴 (${got.map(cardName).join(' ')})`);
  }

  function trimOrDone(S, w, next) {
    const h = P(S, w).hand;
    if (h.length > 7) { S.pending = { type: 'sel', who: w, purpose: 'trim', min: h.length - 7, max: h.length - 7, next, cancel: next === 'endturn', title: `손패를 7장으로 맞추세요: ${h.length - 7}장 버리기` }; return; }
    S.pending = null;
    if (next === 'endturn') endTurnNow(S);
  }

  function startDE(S, w, which, viaToken) {
    const p = P(S, w), h = p.hand;
    const c = CHARS[which];
    S.lastReveal = [];
    log(S, `${nm(S, w)}: 카드 다시뽑기 「${c.de}」${viaToken ? ' (부품 5)' : ''}`);
    ev(S, { k: 'skill', w, de: which });
    const base = { who: w, de: which, cancel: true, token: !!viaToken };
    if (which === 'bumpar') { const n = Math.min(4, h.length); S.pending = Object.assign(base, { type: 'sel', purpose: 'b_disc', min: n, max: n, title: `버릴 카드 ${n}장을 고르세요` }); }
    if (which === 'knyvel') { const n = Math.min(3, h.length); S.pending = Object.assign(base, { type: 'sel', purpose: 'k_disc', min: n, max: n, title: `버릴 카드 ${n}장을 고르세요` }); }
    if (which === 'krahlah') { if (!h.length) return '버릴 카드가 없습니다'; S.pending = Object.assign(base, { type: 'sel', purpose: 'r_disc', min: 1, max: Math.min(3, h.length), title: '버릴 카드를 1~3장 고르세요 (버린 수만큼 가져옵니다)' }); }
    if (which === 'siklopf') { if (!h.length) return '버릴 카드가 없습니다'; S.pending = Object.assign(base, { type: 'sel', purpose: 's_disc', min: 1, max: Math.min(4, h.length), title: '버릴 카드를 1~4장 고르세요 (버린 수만큼 가져옵니다)' }); }
    return null;
  }

  function startDM(S, w) {
    const p = P(S, w), ch = p.ch, c = CHARS[ch], h = p.hand, b = other(w);
    p.dmUsed = true; S.t.dm = true; S.lastReveal = [];
    ev(S, { k: 'skill', w, dm: ch });
    log(S, `${nm(S, w)}: 필사의 수단 「${c.dm}」!`);
    heal(S, 3, c.dm);
    if (ch === 'bumpar') {
      const n = Math.max(0, h.length - 2);
      if (n === 0) { draw(S, w, 7); S.pending = null; return; }
      S.pending = { type: 'sel', who: w, purpose: 'b_give', min: n, max: n, title: `남길 2장을 빼고 동료에게 줄 카드 ${n}장을 고르세요` };
    }
    if (ch === 'knyvel') {
      const n = Math.min(3, h.length);
      if (n === 0) { knyvelDM2(S, w); return; }
      S.pending = { type: 'sel', who: w, purpose: 'k_give', min: n, max: n, title: `동료에게 줄 카드 ${n}장을 고르세요` };
    }
    if (ch === 'krahlah') {
      if (!h.length) { S.pending = { type: 'browse', who: w, src: 'deck', max: 3, title: '덱에서 가져올 카드를 최대 3장 고르세요' }; return; }
      S.pending = { type: 'buddyPick', who: b, from: w, title: `${nm(S, w)}의 손패에서 가져갈 카드 1장을 고르세요` };
    }
    if (ch === 'siklopf') {
      S.pending = { type: 'sel', who: w, purpose: 'sk_give', min: 0, max: Math.min(3, h.length), title: '동료에게 줄 카드를 0~3장 고르세요 (준 수만큼 버린 더미에서 가져옵니다)' };
    }
  }
  function knyvelDM2(S, w) {
    draw(S, w, 3);
    const n = Math.min(3, S.disc.length);
    const got = S.disc.splice(S.disc.length - n, n);
    P(S, w).hand.push(...got);
    if (n) { ev(S, { k: 'draw', w, n }); log(S, `버린 더미 맨 위에서 ${got.map(cardName).join(' ')} 가져옴`); }
    S.pending = null;
  }
  function give(S, w, cards) {
    removeFromHand(S, w, cards); P(S, other(w)).hand.push(...cards);
    if (cards.length) { ev(S, { k: 'give', w, to: other(w), n: cards.length }); log(S, `${nm(S, w)} → ${nm(S, other(w))}: 카드 ${cards.length}장 전달`); }
  }

  function onSel(S, w, cards) {
    const pd = S.pending, p = P(S, w);
    if (cards.length < pd.min || cards.length > pd.max) return pd.min === pd.max ? `${pd.min}장을 골라야 합니다` : `${pd.min}~${pd.max}장을 고르세요`;
    if (!hasAll(p.hand, cards)) return '손패에 없는 카드입니다';
    const discard = () => { removeFromHand(S, w, cards); S.disc.push(...cards); if (cards.length) { ev(S, { k: 'discard', w, cards }); } };
    const useDE = () => { if (pd.token) p.eng5 = true; else S.t.de = true; };
    switch (pd.purpose) {
      case 'trim': discard(); log(S, `${nm(S, w)}: ${cards.length}장 버림`); return trimOrDone(S, w, pd.next);
      case 'b_disc': {
        useDE(); discard();
        const c = topCard(S);
        if (!c) { S.pending = null; return; }
        p.hand.push(c); ev(S, { k: 'draw', w, n: 1 }); S.lastReveal = [c];
        log(S, `리볼버 도박: ${cardName(c)}을(를) 뽑음. 다음 카드에 거세요!`);
        S.pending = { type: 'bet', who: w, ref: c, strikes: 0, hist: [c] };
        return;
      }
      case 'k_disc': {
        useDE(); discard();
        const shown = []; for (let i = 0; i < 6; i++) { const c = topCard(S); if (c) shown.push(c); }
        S.lastReveal = shown; ev(S, { k: 'reveal', w, cards: shown, got: [] });
        if (!shown.length) { S.pending = null; return; }
        S.pending = { type: 'keep', who: w, cards: shown, n: Math.min(3, shown.length), title: `공개한 ${shown.length}장 중 가질 ${Math.min(3, shown.length)}장을 고르세요` };
        return;
      }
      case 'r_disc': useDE(); discard(); S.pending = { type: 'color', who: w, x: cards.length }; return;
      case 's_disc': {
        useDE(); discard();
        const c = topCard(S);
        if (!c) { S.pending = null; return; }
        S.lastReveal = [c]; ev(S, { k: 'reveal', w, cards: [c], got: [] });
        S.pending = { type: 'hilo', who: w, ref: c, x: cards.length };
        return;
      }
      case 'b_give': give(S, w, cards); draw(S, w, 7); S.pending = null; return;
      case 'k_give': give(S, w, cards); knyvelDM2(S, w); return;
      case 'sk_give': {
        give(S, w, cards);
        const x = Math.min(cards.length, S.disc.length);
        if (x === 0) { S.pending = null; return; }
        S.pending = { type: 'browse', who: w, src: 'disc', max: x, title: `버린 카드 더미에서 최대 ${x}장을 고르세요` };
        return;
      }
    }
    return '알 수 없는 선택';
  }

  // ---------- 행동 처리 ----------
  function act(S, w, a) {
    S.ev = [];
    const err = act0(S, w, a);
    if (!err) S.seq++;
    else S.ev = [];
    return err;
  }
  function act0(S, w, a) {
    if (!a || !a.type) return '잘못된 행동';
    const p = P(S, w);
    // 로비
    if (S.phase === 'lobby') {
      if (a.type === 'pick') {
        if (!CHARS[a.ch]) return '캐릭터 오류';
        const seat = (S.mode === 'solo' && a.seat !== undefined) ? a.seat : w;
        if (S.players[other(seat)].ch === a.ch) return '동료가 이미 고른 캐릭터입니다';
        S.players[seat].ch = a.ch; ev(S, { k: 'click' }); return null;
      }
      if (a.type === 'planet') { if (w !== 0) return '행성은 방장이 고릅니다'; if (!PLANETS[a.p]) return '행성 오류'; S.planet = a.p; ev(S, { k: 'click' }); return null; }
      if (a.type === 'name') { p.name = String(a.name || '').slice(0, 10) || p.name; return null; }
      if (a.type === 'start') {
        if (w !== 0) return '방장이 시작합니다';
        if (!S.players[1].on) return '친구가 아직 들어오지 않았습니다';
        if (!S.players[0].ch || !S.players[1].ch) return '두 사람 모두 캐릭터를 골라야 합니다';
        S.hp = 20; S.fight = 0; S.upg = []; S.players.forEach(x => { x.eng5 = false; });
        setupFight(S); return null;
      }
      return '지금은 할 수 없습니다';
    }
    if (a.type === 'again') { if (S.phase !== 'won' && S.phase !== 'lost') return '게임 중입니다'; S.phase = 'lobby'; S.pending = null; S.enemies = []; S.log = []; ev(S, { k: 'click' }); return null; }
    if (S.phase === 'intro') {
      if (a.type === 'swap') { const t = S.players[0].hand; S.players[0].hand = S.players[1].hand; S.players[1].hand = t; S.players.forEach(x => x.ready = false); ev(S, { k: 'swap' }); log(S, `${nm(S, w)}: 두 사람의 손패를 맞바꿨습니다`); return null; }
      if (a.type === 'ready') {
        if (S.mode === 'solo') S.players.forEach(x => x.ready = true); else p.ready = true;
        if (S.players.every(x => x.ready)) { S.phase = 'turn'; startTurn(S); }
        return null;
      }
      return '전투 준비 중입니다';
    }
    if (S.phase === 'cleared') {
      if (a.type === 'next') { S.fight++; setupFight(S); return null; }
      return '다음 전투로 넘어가세요';
    }
    if (S.phase !== 'turn') return '게임이 끝났습니다';

    const pd = S.pending;
    if (pd) {
      if (pd.who !== w) return `${nm(S, pd.who)}의 선택을 기다리는 중입니다`;
      if (a.type === 'cancel' && pd.cancel && pd.type === 'sel') { const wasDE = pd.purpose !== 'trim'; S.pending = null; log(S, wasDE ? '카드 다시뽑기 취소' : '턴 종료 취소'); return null; }
      if (a.type === 'sel' && pd.type === 'sel') { const e = onSel(S, w, a.cards || []); if (e) return e; checkClear(S); return null; }
      if (a.type === 'bet' && pd.type === 'bet') {
        const c = topCard(S);
        if (!c) { log(S, '더 이상 카드가 없습니다'); return trimOrDone(S, w); }
        const ok = a.hi ? R(c) >= R(pd.ref) : R(c) <= R(pd.ref);
        pd.hist.push(c); S.lastReveal = pd.hist.slice(-6);
        if (ok) { p.hand.push(c); ev(S, { k: 'bet', w, c, ok: true }); log(S, `${a.hi ? '높거나 같다' : '낮거나 같다'}에 걸었다 → ${cardName(c)} 적중! 가져옴`); }
        else { S.disc.push(c); pd.strikes++; ev(S, { k: 'bet', w, c, ok: false }); log(S, `${a.hi ? '높거나 같다' : '낮거나 같다'}에 걸었다 → ${cardName(c)} 실패 (${pd.strikes}/2)`); }
        pd.ref = c;
        if (pd.strikes >= 2) { log(S, '리볼버 도박 종료'); trimOrDone(S, w); }
        return null;
      }
      if (a.type === 'keep' && pd.type === 'keep') {
        const ks = a.cards || [];
        if (ks.length !== pd.n || !hasAll(pd.cards, ks)) return `${pd.n}장을 고르세요`;
        const rest = pd.cards.slice(); ks.forEach(c => rest.splice(rest.indexOf(c), 1));
        p.hand.push(...ks); S.disc.push(...rest);
        ev(S, { k: 'draw', w, n: ks.length }); log(S, `뱃속 대장간: ${ks.map(cardName).join(' ')} 가짐, ${rest.length}장 버림`);
        S.pending = null; return null;
      }
      if (a.type === 'color' && pd.type === 'color') {
        S.pending = null; log(S, `${a.red ? '빨강' : '검정'} 선언!`);
        revealUntil(S, w, pd.x, c => isRed(c) === !!a.red); return null;
      }
      if (a.type === 'hilo' && pd.type === 'hilo') {
        S.pending = null; S.disc.push(pd.ref);
        log(S, `${cardName(pd.ref)}보다 ${a.hi ? '높은' : '낮은'} 카드 선언!`);
        const ref = R(pd.ref);
        revealUntil(S, w, pd.x, c => a.hi ? R(c) > ref : R(c) < ref); return null;
      }
      if (a.type === 'buddyPick' && pd.type === 'buddyPick') {
        const from = P(S, pd.from);
        if (from.hand.length && (!a.card || from.hand.indexOf(a.card) < 0)) return '카드를 1장 고르세요';
        if (a.card) { from.hand.splice(from.hand.indexOf(a.card), 1); p.hand.push(a.card); ev(S, { k: 'give', w: pd.from, to: w, n: 1 }); log(S, `${nm(S, w)}가 ${nm(S, pd.from)}에게서 카드 1장을 가져갔습니다`); }
        S.pending = { type: 'browse', who: pd.from, src: 'deck', max: 3, title: '덱에서 가져올 카드를 최대 3장 고르세요' };
        return null;
      }
      if (a.type === 'browse' && pd.type === 'browse') {
        const src = pd.src === 'deck' ? S.deck : S.disc;
        const cs = a.cards || [];
        if (cs.length > pd.max || !hasAll(src, cs)) return `최대 ${pd.max}장까지 고를 수 있습니다`;
        cs.forEach(c => src.splice(src.indexOf(c), 1)); p.hand.push(...cs);
        if (pd.src === 'deck') { shuffle(S.deck); ev(S, { k: 'shuffle' }); }
        if (cs.length) ev(S, { k: 'draw', w, n: cs.length });
        log(S, `${pd.src === 'deck' ? '덱' : '버린 더미'}에서 ${cs.length}장을 가져왔습니다`);
        S.pending = null; checkClear(S); return null;
      }
      if (a.type === 'split' && pd.type === 'split') {
        const x = Math.max(0, Math.min(pd.amount, a.first | 0));
        const parts = [x, pd.amount - x];
        pd.kids.forEach((id, i) => {
          const e = S.enemies.find(q => q.id === id); if (!e || !parts[i]) return;
          e.hp -= parts[i]; ev(S, { k: 'hit', id, n: parts[i] }); log(S, `남은 피해 ${parts[i]} → ${ENEMY[e.kind].name}`);
          if (e.hp <= 0) killEnemy(S, e, 0, { noSplit: true });
        });
        S.pending = null; finishAttack(S); return null;
      }
      return '먼저 진행 중인 선택을 끝내세요';
    }

    if (cur(S) !== w) return `${nm(S, cur(S))}의 차례입니다`;
    if (a.type === 'attack') { const e = doAttack(S, w, a); if (e) return e; checkClear(S); return null; }
    if (a.type === 'de') {
      if (a.token) {
        if (!S.upg.includes(5)) return '부품 5가 없습니다';
        if (p.eng5) return '이미 사용했습니다';
        if (!CHARS[a.which] || a.which === p.ch) return '다른 캐릭터를 고르세요';
        return startDE(S, w, a.which, true);
      }
      if (S.t.de) return '카드 다시뽑기는 차례마다 1번만 쓸 수 있습니다';
      if (S.t.dm) return '필사의 수단을 쓴 차례에는 카드 다시뽑기를 쓸 수 없습니다';
      return startDE(S, w, p.ch, false);
    }
    if (a.type === 'dm') {
      if (p.dmUsed) return '필사의 수단은 전투마다 1번만 쓸 수 있습니다';
      if (S.hp > 10) return '파티 체력이 10 이하일 때만 쓸 수 있습니다';
      if (S.t.de) return '카드 다시뽑기를 쓴 차례에는 쓸 수 없습니다';
      startDM(S, w); checkClear(S); return null;
    }
    if (a.type === 'end') { trimOrDone(S, w, 'endturn'); return null; }
    return '알 수 없는 행동';
  }

  G.K = { CHARS, ENEMY, PLANETS, UPGRADES, HANDTEXT, newState, act, checkHand, findHand, cardName, R, SU, SYM, RN, isRed, isFace, enemyAtk, previewAtk, alive, cur };
})(typeof window !== 'undefined' ? window : globalThis);
