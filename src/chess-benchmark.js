export const warmupCount = 5;
export const sampleCount = 30;

export async function measureInference({
  positions,
  prepare,
  evaluate,
  now = () => performance.now(),
  warmups = warmupCount,
  samples = sampleCount,
}) {
  const setupStart = now();
  const session = await prepare();
  const setupMs = now() - setupStart;

  for (let i = 0; i < warmups; i++) {
    await evaluate(session, positions[i % positions.length]);
  }

  const timings = [];
  for (let i = 0; i < samples; i++) {
    const position = positions[i % positions.length];
    const start = now();
    await evaluate(session, position);
    timings.push(now() - start);
  }

  timings.sort((a, b) => a - b);
  const upperMiddle = Math.floor(timings.length / 2);
  const lowerMiddle = Math.floor((timings.length - 1) / 2);
  return {
    setupMs,
    medianMs: (timings[lowerMiddle] + timings[upperMiddle]) / 2,
    p90Ms: timings[Math.ceil(timings.length * 0.9) - 1],
  };
}
