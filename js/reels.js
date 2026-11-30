(() => {
  const section = document.getElementById('reels');
  const list = section.querySelector('.reels__list');
  const items = Array.from(list.children);
  const toggle = section.querySelector('.reels__toggle');
  const dialog = section.querySelector('dialog');
  const stage = dialog.querySelector('.reel-viewer__stage');
  const title = dialog.querySelector('h3');
  const original = dialog.querySelector('.reel-viewer__source');
  const visible = new Set();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const preferStill = () => motion.matches || Boolean(navigator.connection?.saveData);
  let paused = preferStill();
  let period = 0;
  let frameId = 0;
  let lastFrame = 0;
  let remainder = 0;
  let hovered = false;
  let swiping = false;
  let touchTimer;

  // One card passes every seven seconds. Keep subpixel travel between frames
  // because some browsers round scrollLeft to whole pixels.
  function advance(time) {
    const elapsed = Math.min(time - (lastFrame || time), 64);
    lastFrame = time;
    const distance = remainder + elapsed * period / (items.length * 7000);
    const pixels = Math.floor(distance);
    remainder = distance - pixels;
    if (pixels) list.scrollLeft = (list.scrollLeft + pixels) % period;
    frameId = requestAnimationFrame(advance);
  }

  function syncDrift() {
    const active = period && visible.size && !paused && !hovered && !swiping &&
      !document.hidden && !dialog.open && !list.querySelector(':focus-visible');
    if (active && !frameId) frameId = requestAnimationFrame(advance);
    if (!active && frameId) {
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastFrame = 0;
    }
  }

  function syncPreviews() {
    list.classList.toggle('reels__list--still', paused && preferStill());
    for (const video of visible) {
      if (paused || document.hidden || dialog.open) {
        video.pause();
      } else {
        if (!video.hasAttribute('src')) video.src = video.dataset.preview;
        video.play().catch(() => {}); // The poster remains usable if autoplay is disabled.
      }
    }
    toggle.textContent = paused ? 'Play previews' : 'Pause previews';
    syncDrift();
  }

  if ('IntersectionObserver' in window) {
    // The second set keeps the wrap seamless. It accepts taps but adds no
    // repeated stops to the keyboard or screen-reader reading order.
    for (const item of items) {
      const copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.querySelector('a').tabIndex = -1;
      list.append(copy);
    }
    function measure() {
      const gap = parseFloat(getComputedStyle(list).columnGap);
      period = items.length * (items[0].getBoundingClientRect().width + gap);
    }
    measure();
    window.addEventListener('resize', measure);
    list.addEventListener('pointerenter', event => {
      hovered = event.pointerType === 'mouse';
      syncDrift();
    });
    list.addEventListener('pointerleave', () => { hovered = false; syncDrift(); });
    list.addEventListener('focusin', syncDrift);
    list.addEventListener('focusout', () => requestAnimationFrame(syncDrift));

    function holdForSwipe() {
      clearTimeout(touchTimer);
      swiping = true;
      syncDrift();
    }
    function releaseAfterSwipe() {
      clearTimeout(touchTimer);
      touchTimer = setTimeout(() => { swiping = false; syncDrift(); }, 1200);
    }
    list.addEventListener('touchstart', holdForSwipe, { passive: true });
    list.addEventListener('touchend', releaseAfterSwipe);
    list.addEventListener('touchcancel', releaseAfterSwipe);
    list.addEventListener('wheel', event => {
      if (event.deltaX || event.shiftKey) { holdForSwipe(); releaseAfterSwipe(); }
    }, { passive: true });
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
      paused = preferStill();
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
