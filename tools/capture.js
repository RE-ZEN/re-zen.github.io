/* Take the pictures for a 3D view, so the real model never goes online.

   Once, in a folder outside this repo:  npm install playwright @google/model-viewer
                                         npx playwright install chromium
   Then, from that folder:               node path/to/tools/capture.js hat.glb path/to/views

   Options after that: picture width and height, and how close the camera is.
   Lower is closer:  node capture.js hat.glb views 640 480 95%
   Writes hat-0.view to hat-4.view, one file for each camera height. */
const fs = require('fs'), path = require('path');
const { createRequire } = require('module');
const need = createRequire(path.join(process.cwd(), 'x.js'));
const { chromium } = need('playwright');

const HEIGHTS = [-15, 8, 30, 52, 75]; // the same numbers are in js/main.js
const TURNS = 48, QUALITY = .7;

(async () => {
  const [model, out, w = '640', h = '480', close = '95%'] = process.argv.slice(2);
  const W = +w, H = +h, name = path.basename(model, '.glb');
  const viewer = fs.readFileSync(path.join(process.cwd(), 'node_modules/@google/model-viewer/dist/model-viewer.min.js'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // Served from memory to this browser only
  const files = {
    '/': ['text/html', '<!doctype html><body style="margin:0"><script type="module" src="/viewer.js"></script>'],
    '/viewer.js': ['text/javascript', viewer],
    '/model.glb': ['model/gltf-binary', fs.readFileSync(model)],
  };
  await page.route('**/*', r => {
    const f = files[new URL(r.request().url()).pathname];
    return f ? r.fulfill({ contentType: f[0], body: f[1] }) : r.abort();
  });
  await page.goto('http://localhost/');
  await page.evaluate(async ([W, H]) => {
    await customElements.whenDefined('model-viewer');
    customElements.get('model-viewer').minimumRenderScale = 1; // never lower the quality
    const m = window.m = document.createElement('model-viewer');
    Object.assign(m.style, { width: W + 'px', height: H + 'px', display: 'block', background: 'transparent' });
    const attrs = { src: '/model.glb', 'shadow-intensity': '0.8', 'interaction-prompt': 'none', loading: 'eager', 'min-camera-orbit': 'auto 0deg 0%', 'max-camera-orbit': 'auto 180deg 200%' };
    for (const [k, v] of Object.entries(attrs)) m.setAttribute(k, v);
    const loaded = new Promise((ok, no) => { m.addEventListener('load', ok); m.addEventListener('error', () => no(new Error('The model did not load'))); });
    document.body.append(m);
    await loaded;
    await new Promise(r => setTimeout(r, 600));
  }, [W, H]);

  fs.mkdirSync(out, { recursive: true });
  for (const [row, height] of HEIGHTS.entries()) {
    const pictures = (await page.evaluate(async ([height, turns, close, quality]) => {
      const m = window.m, all = [];
      for (let i = 0; i < turns; i++) {
        m.cameraOrbit = `${i * 360 / turns}deg ${90 - height}deg ${close}`;
        await m.updateComplete;
        m.jumpCameraToGoal();
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const bytes = new Uint8Array(await (await m.toBlob({ mimeType: 'image/webp', qualityArgument: quality })).arrayBuffer());
        let s = '';
        for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode(...bytes.subarray(k, k + 8192));
        all.push(btoa(s));
      }
      return all;
    }, [height, TURNS, close, QUALITY])).map(s => Buffer.from(s, 'base64'));
    const head = Buffer.from(JSON.stringify({ w: W, h: H, sizes: pictures.map(p => p.length) })), size = Buffer.alloc(4);
    size.writeUInt32LE(head.length);
    fs.writeFileSync(path.join(out, `${name}-${row}.view`), Buffer.concat([size, head, ...pictures]));
  }
  await browser.close();
  console.log('done', name);
})().catch(e => { console.error(e.message); process.exit(1); });
