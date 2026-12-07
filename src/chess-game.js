export function applyBoardMove(game, from, to, promotion) {
  if (game.isGameOver()) return { type: 'illegal' };

  const targets = game.moves({ square: from, verbose: true }).filter((move) => move.to === to);
  if (!targets.length) return { type: 'illegal' };

  const choices = targets.map((move) => move.promotion).filter(Boolean);
  if (choices.length && !promotion) return { type: 'promotion' };
  if (promotion && !choices.includes(promotion)) return { type: 'illegal' };

  return { type: 'moved', move: game.move({ from, to, promotion }) };
}

export function positionStatus(game) {
  const white = game.turn() === 'w';
  if (game.isCheckmate()) return `${white ? 'Black' : 'White'} wins by checkmate.`;
  if (game.isStalemate()) return 'Draw by stalemate.';
  if (game.isInsufficientMaterial()) return 'Draw by insufficient material.';
  if (game.isThreefoldRepetition()) return 'Draw by threefold repetition.';
  if (game.isDrawByFiftyMoves()) return 'Draw by the fifty-move rule.';
  return `${white ? 'White' : 'Black'} to move${game.isCheck() ? ', in check' : ''}.`;
}
