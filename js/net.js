// 온라인 협동 — PeerJS(WebRTC). 방장이 게임을 진행하고, 친구는 행동만 보냅니다.
// 테스트용: 주소에 &bc=1 을 붙이면 같은 브라우저 탭끼리 BroadcastChannel로 연결합니다.
(function (G) {
  const PREFIX = 'kareta-kr-';
  const OPTS = { debug: 1, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
  const useBC = /[?&]bc=1/.test(location.search);
  const makeCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

  class Host {
    constructor(code, h) {
      this.code = code; this.h = h; this.conn = null;
      if (useBC) {
        this.bc = new BroadcastChannel('kareta-' + code);
        this.bc.onmessage = e => { const m = e.data; if (m.to !== 'host') return; if (m.t === 'hello') { this.conn = { open: true }; } h.onMessage(m); };
        setTimeout(() => h.onOpen(code), 50); return;
      }
      this.peer = new window.Peer(PREFIX + code, OPTS);
      this.peer.on('open', () => h.onOpen(code));
      this.peer.on('error', e => {
        if (e.type === 'unavailable-id') h.onError('방 코드가 이미 사용 중입니다. 새 방을 만들어 주세요.', true);
        else if (e.type !== 'peer-unavailable') h.onError('연결 오류: ' + e.type);
      });
      this.peer.on('connection', conn => {
        conn.on('open', () => {
          if (this.conn && this.conn.open && this.conn.peer !== conn.peer) { try { this.conn.close(); } catch (e) {} }
          this.conn = conn;
        });
        conn.on('data', m => { if (conn === this.conn) h.onMessage(m); });
        conn.on('close', () => { if (conn === this.conn) { this.conn = null; h.onLeave(); } });
        conn.on('error', () => {});
      });
      this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
    }
    send(m) {
      if (useBC) { this.bc.postMessage(Object.assign({ to: 'guest' }, JSON.parse(JSON.stringify(m)))); return; }
      if (this.conn && this.conn.open) try { this.conn.send(m); } catch (e) {}
    }
    get connected() { return !!(this.conn && this.conn.open); }
  }

  class Guest {
    constructor(code, name, h) {
      this.code = code; this.name = name; this.h = h; this.dead = false;
      if (useBC) {
        this.bc = new BroadcastChannel('kareta-' + code);
        this.bc.onmessage = e => { const m = e.data; if (m.to !== 'guest') return; h.onMessage(m); };
        setTimeout(() => { this.send({ t: 'hello', name }); h.onOpen(); }, 80); return;
      }
      this.peer = new window.Peer(OPTS);
      this.peer.on('open', () => this.connect());
      this.peer.on('error', e => {
        if (e.type === 'peer-unavailable') { h.onError('방을 찾을 수 없습니다. 방장이 게임 화면을 켜 두었는지 확인하세요. 다시 시도 중…'); this.retry(); }
        else { h.onError('연결 오류: ' + e.type); this.retry(); }
      });
      this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) {} });
    }
    connect() {
      if (this.dead) return;
      const c = this.peer.connect(PREFIX + this.code, { reliable: true });
      this.conn = c;
      c.on('open', () => { c.send({ t: 'hello', name: this.name }); this.h.onOpen(); });
      c.on('data', m => this.h.onMessage(m));
      c.on('close', () => { if (c === this.conn) { this.h.onClose(); this.retry(); } });
      c.on('error', () => {});
    }
    retry() {
      if (this.dead || this.rt) return;
      this.rt = setTimeout(() => { this.rt = null; if (this.peer && !this.peer.destroyed) { if (this.peer.disconnected) try { this.peer.reconnect(); } catch (e) {} this.connect(); } }, 3000);
    }
    send(m) {
      if (useBC) { this.bc.postMessage(Object.assign({ to: 'host' }, JSON.parse(JSON.stringify(m)))); return; }
      if (this.conn && this.conn.open) try { this.conn.send(m); } catch (e) {}
    }
  }
  G.NET = { Host, Guest, makeCode };
})(window);
