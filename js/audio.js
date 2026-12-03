// 효과음 (첨부된 효과음 파일만 사용)
(function (G) {
  const NAMES = ['shuffle', 'deal', 'draw', 'flip', 'place', 'select', 'discard', 'kill', 'heal', 'dice', 'turn', 'win', 'lose', 'power', 'armor', 'explode', 'hit', 'attack', 'reveal', 'click', 'error', 'notify'];
  let ctx = null, gain = null; const buf = {}; let loading = false;
  const vol = { sfx: +(localStorage.getItem('kareta_sfx') ?? 0.8), bgm: +(localStorage.getItem('kareta_bgm') ?? 0.35) };
  let bgm = null;
  function unlock() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = ctx.createGain(); gain.gain.value = vol.sfx; gain.connect(ctx.destination); } catch (e) { return; }
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (!loading) {
      loading = true;
      NAMES.forEach(n => fetch('snd/' + n + '.mp3').then(r => r.arrayBuffer()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => buf[n] = b).catch(() => {}));
    }
    if (!bgm) { bgm = new Audio('snd/bgm.mp3'); bgm.loop = true; bgm.volume = vol.bgm; }
    if (vol.bgm > 0 && bgm.paused) bgm.play().catch(() => {});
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
    vol[k] = v; localStorage.setItem('kareta_' + k, v);
    if (k === 'sfx' && gain) gain.gain.value = v;
    if (k === 'bgm' && bgm) { bgm.volume = v; if (v > 0 && bgm.paused) bgm.play().catch(() => {}); if (v === 0) bgm.pause(); }
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!bgm) return; if (document.hidden) bgm.pause(); else if (vol.bgm > 0) bgm.play().catch(() => {}); });
  G.SND = { play, setVol, vol, unlock };
})(window);
