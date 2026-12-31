/* The lead animation: a sprite sheet of real frames, driven by a dope sheet.
   To use another animation, change CLIP and the sprite image. */
(() => {
  const CLIP = {
    sheet: 'media/walk-sheet.webp',
    cols: 10, w: 375, h: 440,      // frames per row, size of one frame
    feet: 398, centre: 150,        // where the feet and body sit inside a frame
    frames: 60, fps: 24,
    // Key frames read from the Blender dope sheet. "hold" marks a held pose.
    channels: [
      { name: 'Head',      keys: [1, 30, 40, 60] },
      { name: 'Torso',     keys: [1, 30, 40, 60], hold: [30, 40] },
      { name: 'Left arm',  keys: [1, 20, 30, 40, 60] },
      { name: 'Right arm', keys: [1, 30, 40, 60] },
      { name: 'Left leg',  keys: [1, 10, 15, 20, 30, 40, 60] },
      { name: 'Right leg', keys: [1, 30, 40, 60] }
    ]
  };
  const PAST = '#F2653A', FUTURE = '#7D868B';

  const root = document.querySelector('[data-timeline]');
  if (!root) return;
  const $ = s => root.querySelector(s);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const range = $('input[type=range]'), counter = $('[data-frame]');
  const playhead = $('.playhead'), playBtn = $('[data-act=play]');
  const ghostBox = $('[data-ghosts]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keys = [...new Set(CLIP.channels.flatMap(c => c.keys))].sort((a, b) => a - b);
  const pct = f => (f - 1) / (CLIP.frames - 1) * 100;
  const wrap = (f, n) => ((f % n) + n) % n;

  let frame = 1, playing = !reduced, visible = true, blocking = false;
  let last = 0, carry = 0, ready = false;

  /* ---------- build the sheet ---------- */
  const names = $('.names'), rows = $('.rows');
  const ruler = document.createElement('div');
  ruler.className = 'row';
  [1, 10, 20, 30, 40, 50, 60].forEach(f => {
    const t = document.createElement('span');
    t.className = 'tick'; t.textContent = f; t.style.left = pct(f) + '%';
    ruler.append(t);
  });
  rows.append(ruler);
  names.append(Object.assign(document.createElement('div'), { textContent: 'Frame' }));
  CLIP.channels.forEach(c => {
    names.append(Object.assign(document.createElement('div'), { textContent: c.name }));
    const row = document.createElement('div');
    row.className = 'row';
    if (c.hold) {
      const h = document.createElement('i');
      h.className = 'hold';
      h.style.left = pct(c.hold[0]) + '%';
      h.style.width = pct(c.hold[1]) - pct(c.hold[0]) + '%';
      row.append(h);
    }
    c.keys.forEach(f => {
      const k = document.createElement('i');
      k.className = 'key'; k.dataset.f = f; k.style.left = pct(f) + '%';
      row.append(k);
    });
    rows.append(row);
  });
  const marks = [...rows.querySelectorAll('.key')];

  /* ---------- draw ---------- */
  const img = new Image();
  const tmp = document.createElement('canvas');
  tmp.width = CLIP.w; tmp.height = CLIP.h;
  const tctx = tmp.getContext('2d');

  const heldKey = f => keys.reduce((a, k) => (k <= f ? k : a), keys[0]);

  function pose(f, x, y, scale, tint, alpha) {
    const i = f - 1, sx = (i % CLIP.cols) * CLIP.w, sy = Math.floor(i / CLIP.cols) * CLIP.h;
    const dx = x - CLIP.centre * scale, dy = y - CLIP.feet * scale;
    let src = img, ox = sx, oy = sy;
    if (tint) {
      tctx.globalCompositeOperation = 'copy';
      tctx.drawImage(img, sx, sy, CLIP.w, CLIP.h, 0, 0, CLIP.w, CLIP.h);
      tctx.globalCompositeOperation = 'multiply';
      tctx.fillStyle = tint;
      tctx.fillRect(0, 0, CLIP.w, CLIP.h);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(img, sx, sy, CLIP.w, CLIP.h, 0, 0, CLIP.w, CLIP.h);
      src = tmp; ox = oy = 0;
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(src, ox, oy, CLIP.w, CLIP.h, dx, dy, CLIP.w * scale, CLIP.h * scale);
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!ready) return;
    const W = canvas.width, H = canvas.height, dpr = W / canvas.clientWidth || 1;
    const floor = H - 38 * dpr, scale = (floor - 14 * dpr) / CLIP.feet;
    const mid = W / 2, gap = CLIP.w * scale * 0.72;
    const shown = blocking ? heldKey(frame) : frame;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#3A3F42';
    ctx.fillRect(0, floor, W, Math.max(1, dpr));
    ctx.font = `600 ${13 * dpr}px "Instrument Sans", sans-serif`;
    ctx.textAlign = 'center';

    const label = (f, x, c) => { ctx.fillStyle = c; ctx.fillText(f, x, floor + 24 * dpr); };
    if (ghostBox.checked) {
      const count = Math.ceil(mid / gap) + 1;
      // Skip the last key when looping: it repeats the first pose.
      const loop = keys.slice(0, -1);
      const at = Math.min(keys.indexOf(shown), loop.length - 1);
      for (let n = count; n > 0; n--) for (const side of [1, -1]) {
        const f = blocking ? loop[wrap(at + side * n, loop.length)]
                           : wrap(frame - 1 + side * n * 10, CLIP.frames) + 1;
        const x = mid + side * n * gap;
        const a = Math.max(.14, (side < 0 ? .95 : .6) - (n - 1) * .24);
        pose(f, x, floor, scale, side < 0 ? PAST : FUTURE, a);
        label(f, x, '#9BA3A8');
      }
    }
    pose(shown, mid, floor, scale, null, 1);
    label(shown, mid, '#FFFFFF');
  }

  function render() {
    const shown = blocking ? heldKey(frame) : frame;
    counter.textContent = shown;
    playhead.style.left = pct(frame) + '%';
    range.value = frame;
    range.setAttribute('aria-valuetext', `Frame ${frame} of ${CLIP.frames}${keys.includes(frame) ? ', key pose' : ''}`);
    marks.forEach(m => m.classList.toggle('on', +m.dataset.f === shown));
    draw();
  }

  const go = f => { frame = wrap(f - 1, CLIP.frames) + 1; render(); };
  function setPlaying(on) {
    playing = on; carry = 0; last = 0;
    root.classList.toggle('paused', !on);
    playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
    if (on) requestAnimationFrame(tick);
  }
  let queued = false;
  function tick(t) {
    if (queued || !playing || !visible || !ready) return;
    if (last) carry += Math.min(t - last, 250);
    last = t;
    const step = 1000 / CLIP.fps, n = Math.floor(carry / step);
    if (n) { carry -= n * step; go(frame + n); }
    queued = true;
    requestAnimationFrame(t2 => { queued = false; tick(t2); });
  }

  /* ---------- controls ---------- */
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'play') return setPlaying(!playing);
    setPlaying(false);
    if (act === 'prev') go(frame - 1);
    if (act === 'next') go(frame + 1);
    if (act === 'next-key') go(keys.find(k => k > frame) ?? keys[0]);
    if (act === 'prev-key') go([...keys].reverse().find(k => k < frame) ?? keys.at(-1));
  });
  range.addEventListener('input', () => { const f = +range.value; setPlaying(false); go(f); });
  ghostBox.addEventListener('change', draw);
  root.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', () => {
    blocking = r.value === 'blocking'; render();
  }));

  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting; last = 0;
    if (visible && playing) requestAnimationFrame(tick);
  }).observe(canvas);

  // Restore the browser's remembered choices after a reload.
  blocking = $('[name=mode]:checked').value === 'blocking';
  setPlaying(playing);
  render();
  img.onload = () => { ready = true; render(); requestAnimationFrame(tick); };
  img.onerror = () => { root.querySelector('.stage-still').style.display = 'block'; canvas.hidden = true; };
  img.src = CLIP.sheet;
})();
