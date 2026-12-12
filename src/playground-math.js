export function rotaryPair(position, pair, headSize = 8) {
  const frequency = 10000 ** (-2 * pair / headSize);
  const angle = position * frequency;
  return { frequency, angle, x: Math.cos(angle), y: Math.sin(angle) };
}

function multiply(left, right) {
  return {
    value: left.value * right.value,
    gradient: 0,
    inputs: [[left, right.value], [right, left.value]],
  };
}

function backpropagate(root) {
  const order = [];
  const visited = new Set();
  function visit(node) {
    if (visited.has(node)) return;
    visited.add(node);
    for (const [input] of node.inputs) visit(input);
    order.push(node);
  }
  visit(root);
  root.gradient = 1;
  for (const node of order.reverse()) {
    for (const [input, derivative] of node.inputs) {
      input.gradient += node.gradient * derivative;
    }
  }
}

export function scalarGraph(x, y, backward = false) {
  const input = (value) => ({
    value: Number.isFinite(value) ? Math.max(-20, Math.min(20, value)) : 0,
    gradient: 0,
    inputs: [],
  });
  const left = input(x);
  const right = input(y);
  const product = multiply(left, right);
  const loss = multiply(product, product);
  if (backward) backpropagate(loss);
  return { x: left, y: right, product, loss };
}
