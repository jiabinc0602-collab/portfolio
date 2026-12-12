export function encodePrompt(prompt, vocabulary) {
  const encoding = new Map(vocabulary.map((character, id) => [character, id]));
  return [...prompt].map((character) => {
    if (!encoding.has(character)) throw new Error(`Unsupported character ${JSON.stringify(character)}. Use the characters from the Shakespeare training text.`);
    return encoding.get(character);
  });
}

export function sampleToken(logits, temperature, random = Math.random) {
  const max = Math.max(...logits);
  if (temperature === 0) return logits.indexOf(max);
  const weights = Array.from(logits, (value) => Math.exp((value - max) / temperature));
  let remaining = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [index, weight] of weights.entries()) {
    remaining -= weight;
    if (remaining < 0) return index;
  }
  return weights.length - 1;
}

export async function lastLogits(ort, session, ids) {
  const input = new ort.Tensor('int64', BigInt64Array.from(ids, (id) => BigInt(id)), [1, ids.length]);
  const { logits } = await session.run({ ids: input });
  return logits.data.subarray(-logits.dims.at(-1));
}
