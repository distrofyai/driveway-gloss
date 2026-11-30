(() => {
  const section = document.getElementById('reels');
  const toggle = section.querySelector('.reels__toggle');
  const dialog = section.querySelector('dialog');
  const stage = dialog.querySelector('.reel-viewer__stage');
  const title = dialog.querySelector('h3');
  const original = dialog.querySelector('.reel-viewer__source');
  const visible = new Set();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches || Boolean(navigator.connection?.saveData);

  function syncPreviews() {
    for (const video of visible) {
      if (paused || document.hidden || dialog.open) {
        video.pause();
      } else {
        if (!video.hasAttribute('src')) video.src = video.dataset.preview;
        video.play().catch(() => {}); // The poster remains usable if autoplay is disabled.
      }
    }
    toggle.textContent = paused ? 'Play previews' : 'Pause previews';
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.25) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
          entry.target.pause();
        }
      }
      syncPreviews();
    }, { threshold: [0, 0.25] });
    section.querySelectorAll('.reel-card__preview').forEach(video => observer.observe(video));
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      paused = !paused;
      syncPreviews();
    });
    motion.addEventListener('change', () => {
      paused = motion.matches || Boolean(navigator.connection?.saveData);
      syncPreviews();
    });
    document.addEventListener('visibilitychange', syncPreviews);
    syncPreviews();
  }

  if (typeof dialog.showModal !== 'function') return;
  section.querySelectorAll('.reel-card').forEach(card => {
    card.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      title.textContent = card.querySelector('.reel-card__title').textContent;
      original.href = card.href;
      const frame = document.createElement('iframe');
      frame.src = card.href + 'embed/';
      frame.title = title.textContent + ' on Instagram';
      frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      stage.replaceChildren(frame);
      dialog.showModal();
      syncPreviews();
    });
  });
  dialog.addEventListener('close', () => {
    stage.replaceChildren(); // Removing the player stops Instagram's audio, too.
    syncPreviews();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
})();
