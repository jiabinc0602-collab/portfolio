export function createScoreHistory(startLabel) {
  const positions = [{ label: startLabel }];

  return {
    positions,
    get current() {
      return positions.at(-1);
    },
    play(label) {
      positions.push({ label });
    },
    undo() {
      if (positions.length > 1) positions.pop();
    },
    reset(label) {
      positions.splice(0, positions.length, { label });
    },
    record(position, score) {
      if (position !== positions.at(-1)) return false;
      position.score = score;
      return true;
    },
  };
}
