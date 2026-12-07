export const positions = [
  {
    label: 'Starting position',
    note: 'White to move. All pieces are on their original squares.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  },
  {
    label: 'White wins a queen',
    note: 'Black to move. White has just recaptured on e2.',
    fen: 'rnb1kbnr/ppp1pppp/8/8/8/2N5/PPPPQPPP/R1B1K1NR b KQkq - 0 5',
  },
  {
    label: 'Black wins a queen',
    note: 'White to move. Black’s knight has just captured on h5.',
    fen: 'rnbqkb1r/ppp1pppp/8/7n/P7/2N5/1PPP1PPP/R1B1KBNR w KQkq - 0 6',
  },
];

export function boardSquares(placement) {
  const squares = [];

  for (const symbol of placement) {
    if (symbol === '/') continue;
    if (symbol >= '1' && symbol <= '8') {
      squares.push(...Array(Number(symbol)).fill(''));
    } else {
      squares.push(symbol);
    }
  }

  return squares;
}

export function boardToTensor(fen) {
  const [placement, turn, castling, enPassant, halfmove, fullmove] = fen.split(' ');
  const piecePlanes = 'PNBRQKpnbrqk';
  const values = new Float32Array(20 * 64);

  boardSquares(placement).forEach((piece, square) => {
    if (piece) values[piecePlanes.indexOf(piece) * 64 + square] = 1;
  });

  function fillPlane(channel, value) {
    values.fill(value, channel * 64, (channel + 1) * 64);
  }

  fillPlane(12, Number(turn === 'w'));
  [...'KQkq'].forEach((right, i) => fillPlane(13 + i, Number(castling.includes(right))));

  if (enPassant !== '-') {
    const [file, rank] = enPassant;
    // The training encoder counts ranks from 1 for this plane and from 8 for piece planes.
    values[17 * 64 + (Number(rank) - 1) * 8 + 'abcdefgh'.indexOf(file)] = 1;
  }

  fillPlane(18, Number(halfmove) / 100);
  fillPlane(19, Math.min(Number(fullmove), 200) / 200);
  return values;
}
