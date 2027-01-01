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

  /* ---------- 3D models: nothing 3D loads until "View in 3D" is pressed ---------- */
  let openModel = null;
  /* .rzm files are scrambled .glb files, made with tools/protect.py. */
  const unscramble = async path => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    const words = new Uint32Array(await res.arrayBuffer());
    let x = 0x5E7A91C3; // the same number is in tools/protect.py
    for (let i = 0; i < words.length; i++) {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      words[i] ^= x;
    }
    return URL.createObjectURL(new Blob([words], { type: 'model/gltf-binary' }));
  };
  document.querySelectorAll('.model[data-glb]').forEach(fig => {
    let file = fig.dataset.glb, angle = fig.dataset.view || '-30deg 75deg';
    if (!file) return;
    const view = fig.querySelector('.view'), img = view.querySelector('img');
    const caption = fig.querySelector('figcaption'), title = caption.querySelector('.model-name').textContent;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'open3d', textContent: 'View in 3D' });
    button.setAttribute('aria-label', `View ${title} in 3D`);
    caption.append(button);

    let blob = '';
    const freeBlob = () => { if (blob) URL.revokeObjectURL(blob); blob = ''; };
    // Show the current file, unless another one was picked or it was closed meanwhile
    const show = async mv => {
      const wanted = file, url = wanted.endsWith('.rzm') ? await unscramble(wanted) : wanted;
      if (wanted !== file || openModel !== close) { if (url !== wanted) URL.revokeObjectURL(url); return; }
      freeBlob();
      if (url !== wanted) blob = url;
      mv.src = url; // the load handler below sets the new angle
    };
    const startView = () => {
      const wide = view.clientWidth > view.clientHeight * 1.3;
      return `${angle} ${wide && fig.dataset.zoom || 'auto'}`;
    };
    const close = () => {
      fig.querySelectorAll('model-viewer,.view3d-tools,.view-note').forEach(e => e.remove());
      freeBlob();
      img.hidden = false; button.hidden = false; button.disabled = false; button.textContent = 'View in 3D';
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
        file = input.dataset.glb;
        img.src = input.dataset.img;
        img.alt = input.dataset.alt;
        angle = input.dataset.view || angle;
        const mv = view.querySelector('model-viewer');
        if (mv) show(mv).catch(fail);
      };
      input.addEventListener('change', pick);
      if (input.checked && !input.defaultChecked) pick(); // the browser restored an earlier choice
    });

    button.addEventListener('click', async () => {
      if (openModel) openModel();
      view.querySelector('.view-note')?.remove();
      button.disabled = true; button.textContent = 'Loading…';
      openModel = close;
      try { await import(new URL('js/model-viewer.min.js', document.baseURI).href); } catch { return fail(); }
      if (openModel !== close) return; // another model was opened meanwhile
      const mv = document.createElement('model-viewer');
      const attrs = { alt: `3D model: ${title}`, 'camera-controls': '', 'disable-zoom': '', 'touch-action': 'pan-y', 'interaction-prompt': 'none', 'shadow-intensity': '0.8', loading: 'eager' };
      for (const [k, v] of Object.entries(attrs)) mv.setAttribute(k, v);
      mv.addEventListener('error', fail, { once: true });
      mv.addEventListener('load', async () => {
        // Set the angle after each load: only then is the view its final shape
        mv.cameraOrbit = 'auto auto auto';
        await mv.updateComplete;
        mv.cameraOrbit = startView();
        await mv.updateComplete;
        mv.jumpCameraToGoal();
      });
      mv.addEventListener('load', () => {
        if (!mv.isConnected) return; // closed while it was loading
        img.hidden = true; button.hidden = true;
        const tools = Object.assign(document.createElement('div'), { className: 'view3d-tools' });
        const turn = deg => {
          const o = mv.getCameraOrbit();
          mv.cameraOrbit = `${o.theta + deg * Math.PI / 180}rad ${o.phi}rad ${o.radius}m`;
        };
        [['←', 'Turn left', () => turn(-45)], ['→', 'Turn right', () => turn(45)], ['Reset', 'Reset view', () => { mv.cameraOrbit = startView(); }], ['Close', 'Close 3D view', () => { close(); button.focus(); }]]
          .forEach(([text, label, act]) => {
            const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
            b.setAttribute('aria-label', label);
            b.addEventListener('click', act);
            tools.append(b);
          });
        caption.append(tools);
        tools.firstChild.focus({ preventScroll: true });
      }, { once: true });
      mv.addEventListener('contextmenu', e => e.preventDefault());
      view.prepend(mv);
      show(mv).catch(() => { if (mv.isConnected) fail(); });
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
