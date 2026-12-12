import media from './data/project-media.json';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let active;

for (const preview of document.querySelectorAll('[data-project]')) {
  const asset = media[preview.dataset.project];
  if (!asset?.poster) continue;
  const source = (file) => new URL(`./media/projects/${file}`, document.baseURI).href;
  const poster = new Image();
  poster.alt = asset.alt;
  poster.loading = 'lazy';
  poster.addEventListener('load', () => preview.querySelector('span')?.remove(), { once: true });
  poster.addEventListener('error', () => poster.remove(), { once: true });
  poster.src = source(asset.poster);
  preview.append(poster);

  if (!asset.videos?.length) continue;
  const card = preview.closest('.project-card');
  const video = document.createElement('video');
  const button = document.createElement('button');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'none';
  video.poster = poster.src;
  video.hidden = true;
  video.setAttribute('aria-label', asset.videoAlt ?? asset.alt);
  button.type = 'button';
  button.className = 'preview-play';

  function setControl(playing) {
    button.textContent = playing ? 'Pause' : '▶ Play';
    button.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${asset.title} preview`);
  }

  function stop() {
    if (active?.video === video) active = undefined;
    video.pause();
    video.hidden = true;
    setControl(false);
  }

  function unavailable() {
    stop();
    button.remove();
  }

  async function play(hover) {
    if (!button.isConnected || active?.video === video || document.hidden) return;
    active?.stop();
    const playback = { video, stop, hover };
    active = playback;
    if (!video.childElementCount) {
      let failed = 0;
      for (const file of asset.videos) {
        const candidate = document.createElement('source');
        candidate.type = file.endsWith('.webm') ? 'video/webm' : 'video/mp4';
        candidate.src = source(file);
        candidate.addEventListener('error', () => {
          if (++failed === asset.videos.length) unavailable();
        }, { once: true });
        video.append(candidate);
      }
    }
    if (video.readyState) video.currentTime = 0;
    video.hidden = false;
    try {
      await video.play();
      if (active !== playback) return;
      setControl(true);
    } catch (error) {
      if (active !== playback) return;
      if (error.name === 'NotAllowedError') {
        preview.classList.add('manual-preview');
        stop();
      } else {
        unavailable();
      }
    }
  }

  setControl(false);
  video.addEventListener('ended', stop);
  video.addEventListener('error', unavailable);
  button.addEventListener('click', () => active?.video === video ? stop() : play(false));
  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && !reducedMotion.matches) play(true);
  });
  card.addEventListener('pointerleave', () => {
    if (active?.video === video && active.hover) stop();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && active?.video === video) stop();
    }).observe(preview);
  }
  preview.append(video, button);
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches && active?.hover) active.stop();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) active?.stop();
});
