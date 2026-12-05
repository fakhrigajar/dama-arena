// Onlayn oyun üçün WebSocket bağlantısı: kəsiləndə özü yenidən qoşulur.
// onOpen hər qoşulmada ilk çağırılır (giriş mesajı üçün), sonra növbədə gözləyən mesajlar göndərilir.
export function connect({ onOpen, onMessage, onStatus }) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  let ws = null;
  let closed = false;
  let tries = 0;
  let timer = null;
  const queue = [];

  const open = () => {
    onStatus?.('connecting');
    ws = new WebSocket(url);
    ws.onopen = () => {
      tries = 0;
      onStatus?.('open');
      onOpen?.((msg) => ws.send(JSON.stringify(msg)));
      while (queue.length && ws.readyState === 1) ws.send(queue.shift());
    };
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      onMessage?.(msg);
    };
    ws.onclose = (e) => {
      if (closed) return;
      onStatus?.('closed');
      if (e.code === 4001) return; // sessiya keçərsizdir — yenidən cəhd mənasızdır
      timer = setTimeout(open, Math.min(10000, 600 * 2 ** tries++));
    };
  };

  // Vərəq yenidən görünəndə (telefon yuxudan oyananda) gözləmədən qoşuluruq
  const wake = () => {
    if (closed || document.hidden || (ws && ws.readyState <= 1)) return;
    clearTimeout(timer);
    tries = 0;
    open();
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);

  open();
  return {
    send(msg) {
      const raw = JSON.stringify(msg);
      if (ws?.readyState === 1) ws.send(raw);
      else queue.push(raw);
    },
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      ws?.close();
    },
  };
}
