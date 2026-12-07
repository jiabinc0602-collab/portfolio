const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const active = new Map();

export function stopMoveMotion() {
  for (const [animation, square] of active) {
    square.classList.remove('piece-in-motion');
    animation.cancel();
  }
  active.clear();
}

function center(square) {
  const { x, y, width, height } = square.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

function slide(square, from, duration) {
  const to = center(square);
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const piece = square.firstElementChild;
  if (Math.hypot(dx, dy) < 1 || typeof piece.animate !== 'function') return;

  square.classList.add('piece-in-motion');
  const animation = piece.animate([
    { transform: `translate(${dx}px, ${dy}px)` },
    { transform: 'translate(0, 0)' },
  ], { duration, easing: 'cubic-bezier(.2, .7, .3, 1)' });

  active.set(animation, square);
  animation.addEventListener('finish', () => {
    if (active.delete(animation)) square.classList.remove('piece-in-motion');
  }, { once: true });
}

export function animateMove(squares, move, release) {
  stopMoveMotion();
  if (reducedMotion.matches) return;

  slide(squares.get(move.to), release ?? center(squares.get(move.from)), release ? 90 : 150);

  const kingSide = move.isKingsideCastle();
  if (kingSide || move.isQueensideCastle()) {
    const rank = move.to[1];
    const rookFrom = `${kingSide ? 'h' : 'a'}${rank}`;
    const rookTo = `${kingSide ? 'f' : 'd'}${rank}`;
    slide(squares.get(rookTo), center(squares.get(rookFrom)), 150);
  }
}

reducedMotion.addEventListener('change', (event) => {
  if (event.matches) stopMoveMotion();
});
