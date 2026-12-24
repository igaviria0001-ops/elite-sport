// Service worker de Elite Independiente: abre la app aunque no haya internet.
// Primero intenta la red (así siempre se ve la última versión) y, si no hay
// conexión, usa la copia guardada. Los datos del club los guarda Firebase aparte:
// aquí solo se guardan los archivos de la app, nunca datos ni la sesión.
//
// Ojo: todas las apps de igaviria0001-ops.github.io comparten el mismo espacio de
// copias. Por eso esta solo borra SUS copias viejas (elite-sport-…) y se repara
// sola si otra app las borra.
const VERSION = 'elite-sport-924a71c1bd';
const MINE = /^(elite-sport-|es-v\d)/;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/version.js', 'js/state.js', 'js/views.js', 'js/actions.js', 'js/onboard.js', 'js/util.js', 'js/backend.js', 'js/config.js', 'js/local.js', 'js/vendor/firebase.js',
  'assets/escudo.jpg', 'assets/cabecera.jpg', 'assets/uniforme-rojo.jpg', 'assets/uniforme-negro.jpg', 'assets/icon-192.png', 'assets/favicon.png',
  'assets/fonts/barlow-condensed-latin-600-normal.woff2', 'assets/fonts/barlow-condensed-latin-700-normal.woff2', 'assets/fonts/barlow-condensed-latin-800-normal.woff2',
  'assets/fonts/barlow-latin-500-normal.woff2', 'assets/fonts/barlow-latin-600-normal.woff2', 'assets/fonts/barlow-latin-700-normal.woff2'
];
// Guarda los archivos uno por uno: si alguno falla, los demás quedan igual.
async function fill(fresh) {
  const c = await caches.open(VERSION);
  await Promise.all(SHELL.map(async u => {
    try { if (fresh || !(await c.match(u))) { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(u, r); } } catch (e) {}
  }));
}
self.addEventListener('install', e => { e.waitUntil(fill(true).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => MINE.test(k) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// La app avisa al abrir: si otra app del mismo dominio borró la copia, se rehace.
self.addEventListener('message', e => { if (e.data === 'fill') e.waitUntil(fill(false)); });
// ── Nunca «No se puede acceder a este sitio» (ERR_FAILED) ──
// Todas las apps de igaviria0001-ops.github.io comparten el mismo espacio de copias: cada una borra SOLO las suyas.
// Al abrir: primero la red; sin red, la copia; sin copia, espera a la red; sin nada, una página propia que se abre
// sola al volver la conexión. Si al aparato le borran la copia, se vuelve a armar sola con la siguiente visita con internet.
const SIN_RED = "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#0B0B0C\"><title>Elite Independiente</title><style>html,body{margin:0;height:100%;background:#0B0B0C;color:#f6f2ff;font:600 17px system-ui,sans-serif;display:grid;place-items:center;text-align:center}main{padding:24px;max-width:430px}h1{font:900 30px system-ui,sans-serif;margin:0 0 14px;color:#c8102e}p{opacity:.86;line-height:1.45;margin:8px 0}button{margin-top:16px;font:800 16px system-ui,sans-serif;color:#fff;border:0;border-radius:999px;padding:12px 28px;background:linear-gradient(90deg,#c8102e,#7A0012)}</style></head><body><main><h1>Elite Independiente</h1><p>Ahora no hay conexión, y este aparato todavía no tiene la copia para abrir Elite Independiente sin internet.</p><p>Se abre sola apenas vuelva la conexión.</p><button onclick=\"location.reload()\">Reintentar</button></main><script>addEventListener(\"online\",function(){location.reload()});setInterval(function(){if(navigator.onLine)location.reload()},8000)</script></body></html>";
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const aTiempo = (p, ms) => Promise.race([p, espera(ms).then(() => { throw new Error('lento'); })]);
const nada = p => Promise.resolve().then(() => p).catch(() => undefined); // si el almacenamiento falla, se sigue sin copia
const entrega = r => (r && r.redirected) ? Response.redirect(r.url, 302) : r; // a una navegación no se le entrega una respuesta redirigida
const sinRed = () => new Response(SIN_RED, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
// vuelve a guardar lo que falte de la lista (uno por uno; sin red se deja para la próxima)
async function reparar(cache, lista) {
  try { const c = await caches.open(cache);
    for (const f of lista) { if (await c.match(f)) continue; const r = await fetch(f, { cache: 'no-cache' }); if (r.ok && !r.redirected) await c.put(f, r); }
  } catch (e) { /* sin red o sin espacio */ }
}
async function navegar(e, { copia, guardar, arreglar, tope }) {
  const url = e.request.url, net = fetch(url, { cache: 'no-cache', credentials: 'same-origin' }); net.catch(() => {});
  let mala;
  try { const r = tope ? await aTiempo(net, tope) : await net; if (r.status < 500) { if (r.ok && !r.redirected && guardar) { const cp = r.clone(); e.waitUntil(nada(guardar(cp))); } if (arreglar) e.waitUntil(nada(arreglar())); return entrega(r); } mala = r; } catch (err) { /* sin red */ }
  const c = await nada(copia()); if (c) return c;
  if (mala) return mala;
  if (tope) try { const r = await aTiempo(net, 30000); if (r.status < 500 && arreglar) e.waitUntil(nada(arreglar())); return entrega(r); } catch (err) { /* sin red */ }
  try { await espera(1500); return entrega(await aTiempo(fetch(url, { cache: 'reload', credentials: 'same-origin' }), 20000)); } catch (err) { /* nada */ }
  return sinRed();
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/version.json')) return; // consulta de versión: siempre directo a la red
  if (r.mode === 'navigate') {
    e.respondWith(navegar(e, {
      copia: async () => (await nada(caches.match(r, { ignoreSearch: true }))) || caches.match('index.html'),
      guardar: res => caches.open(VERSION).then(c => c.put(r, res)),
      arreglar: () => fill(false)
    }));
    return;
  }
  // cache: 'no-cache' pregunta siempre al servidor si hay versión nueva (si no la hay,
  // responde rápido sin volver a descargar), así una actualización se ve de inmediato.
  e.respondWith(
    fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(r, copy)).catch(() => {}); }
      return res;
    }).catch(() => nada(caches.match(r, { ignoreSearch: true })).then(m => m || Response.error()))
  );
});
