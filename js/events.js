// Mini bus d'événements : brancher sons, stats, succès… sans toucher aux règles.
// Partie : 'start', 'roll', 'place', 'destroy', 'turn', 'gameOver'.
// Histoire : 'voice', 'sacrifice', 'card', 'gust', 'drawer', 'shield', 'farewell', 'dust', 'toll',
// 'ending' (une fin est atteinte : 'coat', 'candle' ou 'name').
// Trophées : 'trophy' (on vient d'en gagner un).
// Décor : 'poke' (on touche un objet : { kind, side, col, el, handled, seen, total }).
// Interface : 'menu' (un menu s'ouvre), 'move', 'select', 'sound' (réglage changé).
const handlers = {};

export function on(event, fn) {
  (handlers[event] ||= []).push(fn);
  return () => {
    handlers[event] = handlers[event].filter((h) => h !== fn);
  };
}

export function emit(event, payload) {
  for (const fn of handlers[event] || []) fn(payload);
}
