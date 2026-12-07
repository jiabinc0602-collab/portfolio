import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import { applyBoardMove, positionStatus } from '../src/chess-game.js';

test('only legal moves change the board and advance the turn', () => {
  const game = new Chess();
  const startingFen = game.fen();
  assert.equal(applyBoardMove(game, 'e7', 'e5').type, 'illegal');
  assert.equal(applyBoardMove(game, 'e2', 'e5').type, 'illegal');
  assert.equal(game.fen(), startingFen);
  assert.equal(applyBoardMove(game, 'e2', 'e4').move.san, 'e4');
  assert.equal(game.fen(), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  assert.equal(positionStatus(game), 'Black to move.');
});

test('legal moves preserve castling, en passant, and the model input FEN', () => {
  const game = new Chess();
  for (const move of ['e4', 'a6', 'e5', 'd5']) game.move(move);
  assert.equal(game.fen().split(' ')[3], 'd6');
  assert.equal(applyBoardMove(game, 'e5', 'd6').move.san, 'exd6');
  assert.equal(game.get('d5'), undefined);
  game.undo();
  assert.equal(game.fen().split(' ')[3], 'd6');

  game.load('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  assert.equal(applyBoardMove(game, 'e1', 'g1').move.san, 'O-O');
  assert.deepEqual(game.get('f1'), { type: 'r', color: 'w' });
});

test('promotion waits for a choice and can underpromote to a knight', () => {
  const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  const game = new Chess(fen);

  const pending = applyBoardMove(game, 'a7', 'a8');
  assert.equal(pending.type, 'promotion');
  assert.equal(game.fen(), fen);
  assert.equal(applyBoardMove(game, 'a7', 'a8', 'k').type, 'illegal');
  assert.equal(applyBoardMove(game, 'a7', 'a8', 'n').type, 'moved');
  assert.deepEqual(game.get('a8'), { type: 'n', color: 'w' });
  assert.equal(positionStatus(game), 'Draw by insufficient material.');
});

test('checkmate is reported and prevents new moves', () => {
  const game = new Chess();
  for (const move of ['f3', 'e5', 'g4', 'Qh4#']) game.move(move);
  assert.equal(positionStatus(game), 'Black wins by checkmate.');
  assert.equal(applyBoardMove(game, 'h2', 'h3').type, 'illegal');
});
