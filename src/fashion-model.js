export function decodeFashionWeights(bytes, dimensions) {
  if (!Array.isArray(dimensions) || dimensions.length !== 4 ||
      dimensions[0] !== 784 || dimensions.at(-1) !== 10 ||
      dimensions.some((size) => !Number.isInteger(size) || size < 1 || size > 1024)) {
    throw new Error('Invalid Fashion-MNIST layer dimensions');
  }
  const view = new DataView(bytes);
  const layers = [];
  let offset = 0;
  const read = (count) => Float32Array.from({ length: count }, () => {
    const value = view.getFloat32(offset, true);
    offset += 4;
    if (!Number.isFinite(value)) throw new Error('Invalid Fashion-MNIST weight');
    return value;
  });

  for (let i = 1; i < dimensions.length; i++) {
    const input = dimensions[i - 1];
    const output = dimensions[i];
    layers.push({ input, output, weights: read(input * output), biases: read(output) });
  }
  if (offset !== bytes.byteLength) throw new Error('Invalid Fashion-MNIST weight length');
  return layers;
}

export function classifyFashion(pixels, layers) {
  if (pixels.length !== layers[0].input) throw new Error('Expected one 28 × 28 image');
  let activations = Float32Array.from(pixels, (pixel) => pixel / 255);

  for (const [index, layer] of layers.entries()) {
    const next = new Float32Array(layer.output);
    for (let row = 0; row < layer.output; row++) {
      let total = layer.biases[row];
      for (let col = 0; col < layer.input; col++) {
        total += layer.weights[row * layer.input + col] * activations[col];
      }
      next[row] = index === layers.length - 1 ? total : Math.max(0, total);
    }
    activations = next;
  }

  const max = Math.max(...activations);
  const exps = Array.from(activations, (logit) => Math.exp(logit - max));
  const sum = exps.reduce((total, exp) => total + exp, 0);
  return { logits: activations, probabilities: exps.map((exp) => exp / sum), prediction: activations.indexOf(max) };
}
