// Mini bus d'événements : brancher sons, stats, succès… sans toucher aux règles.
// Partie : 'start', 'roll', 'place', 'destroy', 'turn', 'gameOver'.
// Histoire : 'voice', 'sacrifice', 'card', 'gust', 'drawer', 'shield', 'farewell', 'dust', 'toll'.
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
