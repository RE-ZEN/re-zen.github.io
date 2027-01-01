/* Copy buttons and the smaller clips. */
(() => {
  /* ---------- copy ---------- */
  const toast = document.querySelector('.toast');
  let timer;
  function say(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2600);
  }
  document.querySelectorAll('[data-copy],[data-copy-from]').forEach(b => {
    b.addEventListener('click', async () => {
      const handle = b.dataset.copy;
      const text = handle || document.getElementById(b.dataset.copyFrom).textContent;
      try {
        await navigator.clipboard.writeText(text);
        say(handle ? `Copied ${handle}. Add me on Discord.` : 'Copied. Paste it to me on Discord.');
      } catch {
        say(handle ? `My Discord is ${handle}` : 'Copying was blocked. Select the list and copy it.');
      }
    });
  });

  /* ---------- live chat (tawk.to) ----------
     Nothing from tawk.to loads until someone presses "Chat with me". After
     that it also loads on their next visits, so they can see your reply. */
  const chatUrl = document.getElementById('contact').dataset.tawk.trim();
  const chatButtons = [...document.querySelectorAll('[data-chat]')];
  if (/^https:\/\/embed\.tawk\.to\/\w+\/\w+$/.test(chatUrl)) {
    let state = 'off', wantOpen = false, giveUp;
    const label = busy => chatButtons.forEach(b => {
      b.setAttribute('aria-disabled', busy);
      b.textContent = busy ? 'Opening chat…' : 'Chat with me';
    });
    const failed = () => {
      if (state !== 'loading') return;
      state = 'off';
      clearTimeout(giveUp);
      label(false);
      if (wantOpen) say("The chat didn't open. My Discord is rachty_");
      wantOpen = false;
    };
    const load = () => {
      state = 'loading';
      document.getElementById('tawk')?.remove();
      window.Tawk_LoadStart = new Date();
      window.Tawk_API = {
        onLoad() {
          state = 'ready';
          clearTimeout(giveUp);
          label(false);
          if (wantOpen) window.Tawk_API.maximize();
          wantOpen = false;
        },
      };
      const s = Object.assign(document.createElement('script'), { id: 'tawk', async: true, src: chatUrl, charset: 'UTF-8', crossOrigin: '*', onerror: failed });
      document.head.append(s);
      giveUp = setTimeout(failed, 15000);
    };
    chatButtons.forEach(b => {
      b.hidden = false;
      b.addEventListener('click', () => {
        try { localStorage.setItem('chat', '1'); } catch {}
        if (state === 'ready') return window.Tawk_API.maximize();
        wantOpen = true;
        label(true);
        if (state === 'off') load();
      });
    });
    document.querySelector('[data-chat-note]').hidden = false;
    try { if (localStorage.getItem('chat')) load(); } catch {}
  }

  /* ---------- currency ----------
     Prices are set in euros. These rates are used first; when a visitor
     picks another currency, today's rate is fetched and replaces them. */
  const rates = { date: '2026-12-30', USD: 1.0597, GBP: .83448, CZK: 24.489, PLN: 4.4395, CAD: 1.5303, AUD: 1.637, BRL: 6.0104 };
  const select = document.getElementById('currency'), note = document.getElementById('rate');
  const money = (n, c) => new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n);
  let fetched = false;
  function showPrices() {
    const c = select.value;
    document.querySelectorAll('[data-eur]').forEach(el => {
      const eur = +el.dataset.eur;
      el.textContent = c === 'EUR' ? money(eur, 'EUR') : money(eur * rates[c], c);
    });
    const day = new Date(rates.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    note.textContent = c === 'EUR' ? '' : `About this much in ${c}. My price is set in euros: ${money(+document.querySelector('[data-eur]').dataset.eur, 'EUR')}. Rate from ${day}.`;
  }
  async function changeCurrency() {
    showPrices();
    try { localStorage.setItem('currency', select.value); } catch {}
    if (fetched || select.value === 'EUR') return;
    fetched = true;
    try {
      const r = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP,CZK,PLN,CAD,AUD,BRL', { signal: AbortSignal.timeout(5000) });
      const d = await r.json();
      const good = d.date && Object.keys(rates).every(k => k === 'date' || d.rates[k] > 0);
      if (good) { Object.assign(rates, d.rates, { date: d.date }); showPrices(); }
    } catch {} // offline or blocked: the saved rates stay
  }
  try {
    const saved = localStorage.getItem('currency');
    if ([...select.options].some(o => o.value === saved)) select.value = saved;
    else select.value = 'EUR';
  } catch {}
  select.addEventListener('change', changeCurrency);
  changeCurrency();

  /* ---------- 3D models ----------
     The site never gets the real model. Each one is a set of pictures taken
     from every side (views/, made with tools/capture.js), and dragging shows
     the picture for that angle. Nothing loads until "View in 3D" is pressed. */
  const ROWS = [-15, 8, 30, 52, 75]; // camera heights in degrees, one file each
  const FIRST_ROW = 1, KEEP = 24;    // pictures kept ready in memory
  let openModel = null;

  // One file: header length, header with the picture sizes, then the pictures
  const loadRow = async path => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    const data = await res.arrayBuffer();
    const head = new DataView(data).getUint32(0, true);
    const info = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, head)));
    let at = 4 + head;
    const frames = info.sizes.map(size => {
      const picture = new Blob([new Uint8Array(data, at, size)], { type: 'image/webp' });
      at += size;
      return picture;
    });
    return { w: info.w, h: info.h, frames };
  };

  document.querySelectorAll('.model[data-views]').forEach(fig => {
    let name = fig.dataset.views, start = parseFloat(fig.dataset.angle) || 0;
    const view = fig.querySelector('.view'), img = view.querySelector('img');
    const caption = fig.querySelector('figcaption'), title = caption.querySelector('.model-name').textContent;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'open3d', textContent: 'View in 3D' });
    button.setAttribute('aria-label', `View ${title} in 3D`);
    caption.append(button);

    let change = null; // set while open: swaps in another version of the model
    const close = () => {
      fig.querySelectorAll('.spin,.view3d-tools,.view-note').forEach(e => e.remove());
      img.hidden = false; button.hidden = false; button.disabled = false; button.textContent = 'View in 3D';
      change = null;
      openModel = null;
    };
    const fail = () => {
      close();
      const p = Object.assign(document.createElement('p'), { className: 'view-note', textContent: "The 3D view didn't load. Here is the picture instead." });
      p.setAttribute('role', 'status');
      view.append(p);
    };
    // Versions of the same model, such as the gold and black katana
    fig.querySelectorAll('.switch input').forEach(input => {
      const pick = () => {
        name = input.dataset.views;
        start = parseFloat(input.dataset.angle) || 0;
        img.src = input.dataset.img;
        img.alt = input.dataset.alt;
        change?.();
      };
      input.addEventListener('change', pick);
      if (input.checked && !input.defaultChecked) pick(); // the browser restored an earlier choice
    });

    button.addEventListener('click', () => {
      if (openModel) openModel();
      view.querySelector('.view-note')?.remove();
      button.disabled = true; button.textContent = 'Loading…';
      openModel = close;

      const canvas = Object.assign(document.createElement('canvas'), { className: 'spin', tabIndex: 0 });
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `3D view of ${title}. Drag or use the arrow keys to turn it.`);
      const ctx = canvas.getContext('2d');
      let rows = [], ready = new Map(), set = 0, yaw = 0, pitch = 0, shown = null, wanted = '';
      const alive = mine => mine === set && canvas.isConnected;

      const paint = () => {
        if (!shown) return;
        const { width: W, height: H } = canvas, k = Math.min(W / shown.width, H / shown.height);
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(shown, (W - shown.width * k) / 2, (H - shown.height * k) / 2, shown.width * k, shown.height * k);
      };
      const draw = async () => {
        const mine = set;
        // The nearest height that has loaded
        let r = -1;
        ROWS.forEach((p, i) => { if (rows[i] && (r < 0 || Math.abs(p - pitch) < Math.abs(ROWS[r] - pitch))) r = i; });
        if (r < 0) return;
        const n = rows[r].frames.length, f = ((Math.round(yaw / 360 * n) % n) + n) % n, key = `${r}/${f}`;
        if (key === wanted) return;
        wanted = key;
        let pic = ready.get(key);
        if (!pic) {
          pic = await createImageBitmap(rows[r].frames[f]);
          if (!alive(mine)) return pic.close();
          ready.set(key, pic);
          for (const [old, p] of ready) {
            if (ready.size <= KEEP) break;
            if (p !== shown && p !== pic) { ready.delete(old); p.close(); }
          }
        }
        if (wanted === key) { shown = pic; paint(); }
      };
      const turn = (x, y = 0) => {
        yaw += x;
        pitch = Math.max(ROWS[0], Math.min(ROWS.at(-1), pitch + y));
        draw();
      };
      const reset = () => { yaw = start; pitch = ROWS[FIRST_ROW]; draw(); };
      const load = async () => {
        const mine = ++set, from = `views/${name}-`;
        const first = await loadRow(`${from}${FIRST_ROW}.view`);
        if (!alive(mine)) return;
        ready = new Map(); rows = []; rows[FIRST_ROW] = first; wanted = '';
        reset();
        // The other heights follow in the background; without them it still turns
        for (const i of ROWS.keys()) {
          if (i === FIRST_ROW) continue;
          loadRow(`${from}${i}.view`).then(row => { if (alive(mine)) { rows[i] = row; draw(); } }).catch(() => {});
        }
      };

      let last = null;
      canvas.addEventListener('pointerdown', e => {
        if (e.button) return;
        last = [e.clientX, e.clientY];
        canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener('pointermove', e => {
        if (!last) return;
        const speed = 300 / canvas.clientWidth;
        turn((last[0] - e.clientX) * speed, (e.clientY - last[1]) * speed);
        last = [e.clientX, e.clientY];
      });
      ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { last = null; }));
      canvas.addEventListener('keydown', e => {
        const by = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 22], ArrowDown: [0, -22] }[e.key];
        if (by) { e.preventDefault(); turn(...by); }
      });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      view.prepend(canvas);
      new ResizeObserver(() => {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(canvas.clientWidth * dpr);
        canvas.height = Math.round(canvas.clientHeight * dpr);
        paint();
      }).observe(canvas);

      change = () => load().catch(() => { if (canvas.isConnected) fail(); });
      load().then(() => {
        if (!canvas.isConnected) return; // closed while it was loading
        img.hidden = true; button.hidden = true;
        const tools = Object.assign(document.createElement('div'), { className: 'view3d-tools' });
        [['←', 'Turn left', () => turn(-45)], ['→', 'Turn right', () => turn(45)], ['Reset', 'Reset view', reset], ['Close', 'Close 3D view', () => { close(); button.focus(); }]]
          .forEach(([text, label, act]) => {
            const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
            b.setAttribute('aria-label', label);
            b.addEventListener('click', act);
            tools.append(b);
          });
        caption.append(tools);
        tools.firstChild.focus({ preventScroll: true });
      }, () => { if (canvas.isConnected) fail(); });
    });
  });

  /* ---------- clips: play the most visible one, one at a time ---------- */
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4.5v15L19.5 12z'}"/></svg>`;
  const clips = [...document.querySelectorAll('.clip:not([hidden]) video')].map(video => {
    const button = document.createElement('button');
    const title = video.closest('.clip').querySelector('h3').textContent;
    const clip = { video, button, seen: 0, stopped: false };
    const paint = () => {
      button.innerHTML = icon(!video.paused);
      button.setAttribute('aria-label', `${video.paused ? 'Play' : 'Pause'} ${title}`);
    };
    video.controls = false;
    button.type = 'button';
    button.className = 'toggle';
    video.after(button);
    video.addEventListener('play', paint);
    video.addEventListener('pause', paint);
    button.addEventListener('click', () => {
      if (video.paused) { clip.stopped = false; play(clip); }
      else { clip.stopped = true; video.pause(); }
    });
    paint();
    return clip;
  });
  function play(clip) {
    clips.forEach(c => { if (c !== clip) c.video.pause(); });
    clip.video.play().catch(() => {}); // blocked: the poster and play button stay
  }
  if (!reduced) {
    const watch = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const c = clips.find(c => c.video === e.target);
        c.seen = e.intersectionRatio;
        if (c.seen < .25) c.video.pause();
      });
      const best = clips.filter(c => c.seen >= .6 && !c.stopped).sort((a, b) => b.seen - a.seen)[0];
      if (best && best.video.paused && !clips.some(c => !c.video.paused && c.seen >= .6)) play(best);
    }, { threshold: [0, .25, .6, .9] });
    clips.forEach(c => watch.observe(c.video));
  }
})();
