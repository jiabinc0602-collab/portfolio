import { Chess } from 'chess.js';
import { positions } from './chess.js';
import { applyBoardMove, positionStatus } from './chess-game.js';
import { runEvaluation } from './chess-evaluation.js';
import { createScoreHistory } from './chess-history.js';
import { setupScoreHistory } from './chess-history-view.js';
import { animateMove, stopMoveMotion } from './chess-motion.js';
import { playMoveSound } from './chess-sound.js';

const pieces = { p: ['♟', 'pawn'], n: ['♞', 'knight'], b: ['♝', 'bishop'], r: ['♜', 'rook'], q: ['♛', 'queen'], k: ['♚', 'king'] };
const files = 'abcdefgh';
const board = document.querySelector('#board');
const presets = document.querySelector('#position-presets');
const note = document.querySelector('#position-note');
const runButton = document.querySelector('#evaluate');
const undoButton = document.querySelector('#chess-undo');
const resetButton = document.querySelector('#chess-reset');
const copyButton = document.querySelector('#chess-copy-fen');
const copyStatus = document.querySelector('#fen-copy-status');
const fenDialog = document.querySelector('#fen-dialog');
const fenField = document.querySelector('#position-fen');
const dialog = document.querySelector('#promotion-dialog');
const ghost = document.querySelector('#chess-drag-ghost');

let preset = positions[0];
const game = new Chess(preset.fen);
const history = createScoreHistory(preset.label);
const renderHistory = setupScoreHistory(history);
let selectedSquare;
let focusedSquare = 'e2';
let lastMove;
let pendingPromotion;
let autoEvaluate = false;
let pointer;
let suppressClick = false;

const squares = new Map();
for (let rank = 8; rank >= 1; rank--) {
  const row = document.createElement('div');
  row.className = 'board-row';
  row.setAttribute('role', 'row');
  for (const [fileIndex, file] of [...files].entries()) {
    const square = `${file}${rank}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = (rank + fileIndex) % 2 ? 'square dark' : 'square';
    button.dataset.square = square;
    button.tabIndex = square === focusedSquare ? 0 : -1;
    button.setAttribute('role', 'gridcell');
    const glyph = document.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    button.append(glyph);
    row.append(button);
    squares.set(square, button);
  }
  board.append(row);
}

function renderBoard() {
  const targets = selectedSquare ? game.moves({ square: selectedSquare, verbose: true }) : [];
  const destinations = new Set(targets.map((move) => move.to));
  const side = game.turn();
  const gameOver = game.isGameOver();

  for (const [square, button] of squares) {
    const piece = game.get(square);
    const destination = destinations.has(square);
    const selected = square === selectedSquare;
    const color = piece?.color === 'w' ? 'White' : 'Black';
    const occupant = piece ? `${color} ${pieces[piece.type][1]}` : 'empty';

    button.firstElementChild.textContent = piece ? pieces[piece.type][0] : '';
    button.classList.toggle('white-piece', piece?.color === 'w');
    button.classList.toggle('black-piece', piece?.color === 'b');
    button.classList.toggle('can-move', !gameOver && piece?.color === side);
    button.classList.toggle('move-target', destination);
    button.classList.toggle('capture-target', destination && Boolean(piece));
    button.classList.toggle('last-move', lastMove?.from === square || lastMove?.to === square);
    button.classList.toggle('drag-origin', pointer?.dragging === true && pointer.square === square);
    button.setAttribute('aria-selected', String(selected));
    button.setAttribute('aria-label', `${square}, ${occupant}${destination ? ', legal destination' : ''}`);
  }

  const current = positionStatus(game);
  note.textContent = lastMove ? `Last move ${lastMove.san}. ${current}` : current;
  undoButton.disabled = !lastMove;
  resetButton.disabled = !lastMove;
}

async function evaluateCurrent() {
  autoEvaluate = true;
  const position = history.current;
  const score = await runEvaluation(game.fen(), position.label);
  if (score !== undefined && history.record(position, score)) renderHistory();
}

function moveFocus(square, focus = true) {
  squares.get(focusedSquare).tabIndex = -1;
  focusedSquare = square;
  const button = squares.get(square);
  button.tabIndex = 0;
  if (focus) button.focus({ preventScroll: true });
}

function attemptMove(from, to, { promotion, release } = {}) {
  const result = applyBoardMove(game, from, to, promotion);
  if (result.type === 'promotion') {
    pendingPromotion = { from, to };
    dialog.showModal();
    return;
  }
  if (result.type === 'illegal') {
    note.textContent = `That move is unavailable. ${positionStatus(game)}`;
    return;
  }

  lastMove = result.move;
  history.play(lastMove.san);
  selectedSquare = undefined;
  pendingPromotion = undefined;
  if (dialog.open) dialog.close();
  renderBoard();
  moveFocus(to);
  renderHistory();
  evaluateCurrent();
  animateMove(squares, lastMove, release);
  const moveSound = lastMove.captured ? 'capture' : 'move';
  playMoveSound(game.isCheckmate() ? 'checkmate' : moveSound);
}

function squareAt(target) {
  return target?.closest('[data-square]')?.dataset.square;
}

board.addEventListener('click', (event) => {
  const square = squareAt(event.target);
  if (!square) return;
  if (event.detail && suppressClick) {
    suppressClick = false;
    return;
  }

  moveFocus(square);
  if (squares.get(square).classList.contains('can-move')) {
    selectedSquare = selectedSquare === square ? undefined : square;
    renderBoard();
  } else if (selectedSquare) {
    attemptMove(selectedSquare, square);
  }
});

board.addEventListener('focusin', (event) => {
  const square = squareAt(event.target);
  if (square && square !== focusedSquare) moveFocus(square, false);
});

board.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && selectedSquare) {
    selectedSquare = undefined;
    renderBoard();
    return;
  }
  const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
  if (!direction) return;

  event.preventDefault();
  const [file, rank] = focusedSquare;
  const nextFile = files[files.indexOf(file) + direction[0]];
  const nextRank = Number(rank) + direction[1];
  if (nextFile && nextRank >= 1 && nextRank <= 8) moveFocus(`${nextFile}${nextRank}`);
});

board.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  const square = squareAt(event.target);
  const button = squares.get(square);
  if (!button?.classList.contains('can-move')) return;
  pointer = { id: event.pointerId, square, x: event.clientX, y: event.clientY, dragging: false };
  button.setPointerCapture(event.pointerId);
});

board.addEventListener('pointermove', (event) => {
  if (pointer?.id !== event.pointerId) return;
  if (!pointer.dragging) {
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;
    pointer.dragging = true;
    selectedSquare = pointer.square;
    const piece = game.get(pointer.square);
    ghost.textContent = pieces[piece.type][0];
    ghost.className = `chess-drag-ghost ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`;
    ghost.style.fontSize = getComputedStyle(squares.get(pointer.square)).fontSize;
    ghost.hidden = false;
    renderBoard();
  }

  ghost.style.left = `${event.clientX}px`;
  ghost.style.top = `${event.clientY}px`;
});

function endPointer(event) {
  if (pointer?.id !== event.pointerId) return;
  const { dragging, square } = pointer;
  pointer = undefined;
  ghost.hidden = true;
  if (!dragging) return;

  suppressClick = true;
  renderBoard();
  const target = event.type === 'pointerup' ? squareAt(document.elementFromPoint(event.clientX, event.clientY)) : undefined;
  if (target && target !== square) {
    attemptMove(square, target, { release: { x: event.clientX, y: event.clientY } });
  }
}

board.addEventListener('pointerup', endPointer);
board.addEventListener('pointercancel', endPointer);
board.addEventListener('lostpointercapture', endPointer);

dialog.addEventListener('click', (event) => {
  const choice = event.target.closest('[data-promote]')?.dataset.promote;
  if (choice && pendingPromotion) attemptMove(pendingPromotion.from, pendingPromotion.to, { promotion: choice });
});
dialog.addEventListener('close', () => {
  if (!pendingPromotion) return;
  moveFocus(pendingPromotion.from);
  pendingPromotion = undefined;
});

function loadPosition(position) {
  stopMoveMotion();
  preset = position;
  game.load(position.fen);
  history.reset(position.label);
  renderHistory();
  lastMove = undefined;
  selectedSquare = undefined;
  for (const [i, button] of [...presets.children].entries()) {
    button.setAttribute('aria-pressed', String(positions[i] === preset));
  }
  renderBoard();
  if (autoEvaluate) evaluateCurrent();
}

for (const position of positions) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'preset';
  button.textContent = position.label;
  button.title = position.note;
  button.setAttribute('aria-pressed', String(position === preset));
  button.addEventListener('click', () => loadPosition(position));
  presets.append(button);
}

undoButton.addEventListener('click', () => {
  const undone = game.undo();
  if (!undone) return;
  stopMoveMotion();
  history.undo();
  renderHistory();
  lastMove = game.history({ verbose: true }).at(-1);
  selectedSquare = undefined;
  renderBoard();
  if (!lastMove) moveFocus(undone.from);
  evaluateCurrent();
});
resetButton.addEventListener('click', () => {
  loadPosition(preset);
  moveFocus('e2');
});
runButton.addEventListener('click', () => {
  if (runButton.getAttribute('aria-disabled') !== 'true') evaluateCurrent();
});
copyButton.addEventListener('click', async () => {
  const fen = game.fen();
  copyStatus.textContent = '';
  try {
    await navigator.clipboard.writeText(fen);
    copyStatus.textContent = 'Position copied to clipboard.';
  } catch {
    fenField.value = fen;
    if (!fenDialog.open) fenDialog.showModal();
    fenField.select();
  }
});

renderBoard();
presets.hidden = false;
document.querySelector('#chess-controls').hidden = false;
