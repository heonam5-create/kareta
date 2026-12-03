// 효과음·배경음 (사용자가 첨부한 파일만 사용)
(function (G) {
  const NAMES = ['shuffle', 'deal', 'draw', 'flip', 'select', 'discard', 'attack', 'place', 'power', 'kill', 'skill', 'armor', 'hit', 'explode', 'heal', 'dice', 'turn', 'endturn', 'reveal', 'click', 'toggle', 'error', 'notify', 'ok', 'fail', 'split', 'spawn', 'plunder', 'give', 'clear', 'win', 'lose', 'swap', 'splat', 'm_slime_hurt', 'm_slime_die', 'm_slime_atk', 'm_slime_boss_die', 'm_gob_hurt', 'm_gob_die', 'm_gob_atk', 'm_bot_hurt', 'm_bot_die', 'm_drag_hurt', 'm_drag_die', 'm_boss_hurt', 'm_boss_die', 'm_boss_enter'];
  const TRACKS = [
    { id: 1, name: '던전 1' }, { id: 2, name: '던전 2' }, { id: 3, name: '던전 3' }, { id: 4, name: '던전 4' }, { id: 5, name: '던전 5' }
  ];
  let ctx = null, gain = null; const buf = {}; let loading = false;
  const num = (k, d) => { const v = localStorage.getItem(k); return v === null || isNaN(+v) ? d : +v; };
  const vol = { sfx: num('kareta_sfx', 0.8), bgm: num('kareta_bgm2', 0.4), track: num('kareta_track', 1) };
  let bgm = null, unlocked = false;
  function unlock() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.gain.value = vol.sfx; gain.connect(ctx.destination); } catch (e) { return; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!loading) {
      loading = true;
      NAMES.forEach(n => fetch('snd/' + n + '.mp3?v=3').then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => buf[n] = b).catch(() => {}));
    }
    unlocked = true;
    startBgm();
  }
  function startBgm() {
    if (!unlocked) return;
    if (!vol.track || vol.bgm <= 0) { if (bgm) bgm.pause(); return; }
    const src = 'snd/bgm' + vol.track + '.mp3';
    if (!bgm) { bgm = new Audio(); bgm.loop = true; }
    if (!bgm.src.endsWith(src)) { bgm.src = src; }
    bgm.volume = vol.bgm;
    if (bgm.paused && !document.hidden) bgm.play().catch(() => {});
  }
  function play(n, opt) {
    if (!ctx || !buf[n] || vol.sfx <= 0) return;
    try {
      const s = ctx.createBufferSource(); s.buffer = buf[n];
      if (opt && opt.rate) s.playbackRate.value = opt.rate;
      const g = ctx.createGain(); g.gain.value = (opt && opt.vol) || 1; s.connect(g); g.connect(gain); s.start();
    } catch (e) {}
  }
  function setVol(k, v) {
    vol[k] = v;
    localStorage.setItem(k === 'bgm' ? 'kareta_bgm2' : k === 'track' ? 'kareta_track' : 'kareta_sfx', v);
    if (k === 'sfx' && gain) gain.gain.value = v;
    if (k === 'bgm' || k === 'track') startBgm();
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!bgm) return; if (document.hidden) bgm.pause(); else startBgm(); });
  G.SND = { play, setVol, vol, unlock, TRACKS };
})(window);
