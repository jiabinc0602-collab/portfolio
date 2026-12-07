const toggle = document.querySelector('#chess-sound');
const state = toggle.querySelector('span');
const preferenceKey = 'portfolio-chess-sound';
const Audio = window.AudioContext || window.webkitAudioContext;
const cues = {
  move: [{ pitch: 465, duration: 0.052 }],
  capture: [{ pitch: 270, duration: 0.075 }],
  checkmate: [
    { pitch: 392, duration: 0.105, glide: 1 },
    { pitch: 523, duration: 0.145, offset: 0.095, glide: 1 },
  ],
};

let enabled = false;
let audio;
let output;
let pendingCue = 0;

try {
  enabled = localStorage.getItem(preferenceKey) === 'on';
} catch {
  // Sound stays off by default when storage is unavailable.
}

function renderToggle() {
  toggle.setAttribute('aria-pressed', String(enabled));
  state.textContent = enabled ? 'On' : 'Off';
}

if (Audio) {
  toggle.hidden = false;
  renderToggle();
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    pendingCue++;
    if (output) output.gain.value = enabled ? 1 : 0;
    renderToggle();
    try {
      localStorage.setItem(preferenceKey, enabled ? 'on' : 'off');
    } catch {
      // The toggle still applies for this page.
    }
  });
}

function scheduleTone({ pitch, duration, offset = 0, glide = 0.55 }, time) {
  const start = time + offset;
  const end = start + duration;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(pitch, start);
  tone.frequency.exponentialRampToValueAtTime(pitch * glide, end);
  volume.gain.setValueAtTime(0.001, start);
  volume.gain.exponentialRampToValueAtTime(0.09, start + 0.004);
  volume.gain.exponentialRampToValueAtTime(0.001, end);
  tone.connect(volume).connect(output);
  tone.addEventListener('ended', () => {
    tone.disconnect();
    volume.disconnect();
  }, { once: true });
  tone.start(start);
  tone.stop(end);
}

export async function playMoveSound(kind) {
  if (!enabled || !Audio) return;
  const cue = ++pendingCue;

  try {
    audio ??= new Audio();
    if (audio.state !== 'running') await audio.resume();
    if (!enabled || cue !== pendingCue || audio.state !== 'running') return;

    if (!output) {
      output = audio.createGain();
      output.connect(audio.destination);
    }
    const time = audio.currentTime;
    for (const tone of cues[kind]) scheduleTone(tone, time);
  } catch {
    // Audio permissions or device support can change during play.
  }
}
