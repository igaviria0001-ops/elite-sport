// Formadores: el anfitrión los nombra y les asigna categorías; llaman a lista y programan
// entrenos y partidos solo de sus categorías; no ven pagos ni datos personales ni pueden
// sacar a nadie. El anfitrión llama a lista a todas las categorías y a los formadores.
import { chromium } from 'playwright';
import path from 'path';
import assert from 'node:assert/strict';
import { servir } from './servidor.mjs';
const AQUI = path.dirname(new globalThis.URL(import.meta.url).pathname), RAIZ = path.resolve(AQUI, '..');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const parar = await servir(RAIZ, 8765);
const BASE = 'http://localhost:8765/', T = AQUI + '/img/';
const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const errs = [];
const ok = (c, m) => { assert.ok(c, m); console.log('  ✓ ' + m); };
const wait = (pg, fn, a, ms = 5000) => pg.waitForFunction(fn, a, { timeout: ms });
const tab = async (pg, t) => { await pg.bringToFront(); await pg.click(`nav [data-tab=${t}]`); await wait(pg, t => document.querySelector(`nav [data-tab=${t}]`).classList.contains('on'), t); };
async function open(who) { const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(who + ': ' + e.message)); pg.on('console', m => m.type() === 'error' && errs.push(who + ': ' + m.text())); await pg.goto(BASE + '?who=' + who); await pg.waitForSelector('#app .onb, nav button'); return pg; }
async function reg(pg, name, foto, { cat, fm } = {}) {
  if (fm) { await pg.click('[data-act=ob-fm]'); await pg.waitForSelector('.step:has-text("formador")'); }
  await pg.click('[data-act=ob-photo]'); await pg.waitForSelector('.sheet [data-k=gal]');
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('.sheet [data-k=gal]')]); await fc.setFiles(T + foto); await pg.click('.cropper [data-y]');
  await pg.fill('#ob-name', name); if (cat) await pg.selectOption('#ob-cat', { label: cat });
  if (await pg.$('#ob-tel')) await pg.fill('#ob-tel', '3001112233');
  await pg.click('[data-act=ob-save]'); await pg.waitForSelector('nav button');
}
const tryWrite = (pg, path, data) => pg.evaluate(async ([p, d]) => { const B = await import('./js/backend.js'); try { await B.set(p, d, false); return 'ok'; } catch (e) { return e.code; } }, [path, data]);
try {
  const H = await open('fh');
  await H.click('.gate .hostkey'); await H.fill('#hc', 'DEMO'); await H.click('.hostdlg [data-y]'); await H.waitForTimeout(300);
  await H.fill('#ob-name', 'Ana Gómez'); await H.click('[data-act=ob-save]'); await H.waitForSelector('nav button');
  await H.evaluate(async () => {
    const B = await import('./js/backend.js');
    await B.set('cats/c13', { name: 'Sub-13', fmt: 'Fútbol 7', form: '2-3-1', lineup: {}, fee: 50000, t: 1 }, false);
    await B.set('cats/c15', { name: 'Sub-15', fmt: 'Fútbol 11', form: '4-4-2', lineup: {}, fee: 60000, t: 2 }, false);
    await B.set('players/a1', { name: 'Mateo Pérez', num: '1', pos: 'Portero', cat: 'c13', t: 1 }, false);
    await B.set('players/a2', { name: 'Juan Díaz', num: '8', pos: 'Medio', cat: 'c13', t: 1 }, false);
    await B.set('players/b1', { name: 'David Cruz', num: '5', pos: 'Defensa', cat: 'c15', t: 1 }, false);
    await B.set('pay/a1', { m: { '2026-12': { t: 1, by: 'Ana', v: 50000 } }, tel: '573001112233' });
  });

  // 1. Registro como formador
  const F = await open('ff');
  ok((await F.textContent('#app')).includes('¿Eres formador'), 'el registro ofrece «¿Eres formador (entrenador) del club?»');
  await reg(F, 'Carlos Rincón', 'face1.jpg', { fm: true });
  ok((await F.textContent('#app')).includes('Pediste ser formador'), 'mientras tanto le dice que su solicitud está pendiente');
  ok(!(await F.$('nav [data-tab=pagos]')), 'quien pidió ser formador no ve Pagos ni cuotas');

  // 2. El anfitrión lo nombra formador de Sub-13
  await tab(H, 'personas'); await H.waitForSelector('.card:has-text("Carlos")');
  ok((await H.textContent('.card:has-text("Carlos")')).includes('Pide ser formador'), 'el anfitrión ve «Pide ser formador» en Personas');
  await H.click('.card:has-text("Carlos") [data-act=mkcoach]'); await H.waitForSelector('.sheet .ck');
  await H.check('.sheet .ck:has-text("Sub-13") input'); await H.click('.sheet [data-k=ok]'); await H.waitForTimeout(300);
  await F.bringToFront(); await wait(F, () => document.querySelector('#role').textContent.includes('FORMADOR'));
  ok(true, 'al instante, el formador ve «FORMADOR» arriba');
  const nav = await F.$$eval('nav button', bs => bs.map(b => b.dataset.tab));
  ok(!nav.includes('pagos') && !nav.includes('personas'), 'no ve Pagos ni Personas (pestañas: ' + nav.join(', ') + ')');
  ok((await F.textContent('.ficha')).includes('Sub-13'), 'en Inicio ve «Tus categorías: Sub-13»');

  // 2b. Todos ven quién es el formador de cada categoría
  await tab(H, 'cats'); await wait(H, () => (document.querySelector('.cat .cfm') || {}).textContent?.includes('Carlos'));
  ok((await H.textContent('.cat:has-text("Sub-15") .cfm')).includes('Sin formador'), 'en Categorías: Sub-13 dice «👟 Carlos» y Sub-15 «Sin formador»');
  await H.screenshot({ path: '/tmp/elite-capturas-fm-cats.png' });
  const J = await open('fj'); await reg(J, 'Mateo Pérez', 'face2.jpg', { cat: 'Sub-13' });
  const juid = await J.evaluate(async () => (await import('./js/backend.js')).uid);
  await H.evaluate(async u => { const B = await import('./js/backend.js'); await B.update('players/a1', { uid: u }); }, juid);
  await J.bringToFront(); await wait(J, () => document.querySelector('.ficha') && document.querySelector('.ficha').textContent.includes('Tu formador') && document.querySelector('.ficha').textContent.includes('Carlos Rincón'));
  ok(true, 'el jugador de Sub-13 ve en su ficha «Tu formador: Carlos Rincón»');
  await J.evaluate(() => document.querySelectorAll('.veil').forEach(v => v.remove())); await J.evaluate(() => scrollTo(0, 0)); await J.locator('.ficha').screenshot({ path: '/tmp/elite-capturas-fm-ficha.png' });
  await J.evaluate(() => document.querySelectorAll('.veil').forEach(v => v.remove()));
  await tab(J, 'cats'); await J.click('.cat:has-text("Sub-13")'); await J.waitForSelector('.fmw');
  ok((await J.textContent('#app')).includes('Carlos Rincón') && !(await J.$('[data-act=catcoach]')), 'y dentro de la categoría ve a su formador (sin poder cambiarlo)');

  // 3. Llama a lista solo de su categoría
  await tab(F, 'lista');
  const lopts = await F.$$eval('#lc option', os => os.map(o => o.textContent));
  ok(lopts.length === 1 && lopts[0] === 'Sub-13', 'en Lista solo puede elegir Sub-13');
  await F.click('.card:has-text("Mateo") [data-v=P]'); await F.click('.card:has-text("Juan") [data-v=T]');
  await wait(F, () => document.querySelector('.sum').textContent.includes('Presentes 1') && document.querySelector('.sum').textContent.includes('Tarde 1'));
  ok(true, 'marca asistencia: Mateo presente, Juan tarde');
  ok(!(await F.textContent('#app')).includes('David'), 'no ve jugadores de Sub-15');

  // 4. Programa entrenos y partidos de su categoría
  await tab(F, 'entreno');
  const topts = await F.$$eval('#tc option', os => os.map(o => o.textContent));
  ok(topts.join() === 'Sub-13', 'al programar, solo puede elegir Sub-13 (sin «Todas»)');
  await F.fill('#tp', 'Cancha del barrio'); await F.selectOption('#tk', 'Negro'); await F.click('[data-act=savetrain]');
  await F.waitForSelector('.tcard [data-act=edittrain]');
  ok((await F.textContent('.tcard')).includes('Uniforme negro'), 'programó un entreno con uniforme negro');
  await tab(F, 'partidos'); await F.fill('#mr', 'Camilo Torres'); await F.click('[data-act=savematch]'); await F.waitForSelector('.mcard [data-act=editmatch]');
  ok(true, 'programó un partido de Sub-13');
  // Un entreno de Sub-15 del anfitrión: el formador lo ve pero no lo puede editar
  await H.evaluate(async () => { const B = await import('./js/backend.js'); await B.set('train/t15', { date: '2030-01-01', time: '', place: 'Estadio', cat: 'c15', type: 'Físico', kit: '', note: '', photos: [], t: 2 }, false); });
  await tab(F, 'entreno'); await wait(F, () => document.querySelectorAll('.tcard').length === 2);
  ok((await F.$$('.tcard [data-act=edittrain]')).length === 1, 'no puede editar ni borrar el entreno de Sub-15');

  // 5. El servidor protege lo demás
  ok((await tryWrite(F, 'train/hack', { date: '2030-01-02', cat: 'c15', type: 'x' })) === 'permission-denied', 'programar en Sub-15 directo en el servidor → rechazado');
  ok((await tryWrite(F, 'train/hack2', { date: '2030-01-02', cat: '', type: 'x' })) === 'permission-denied', 'programar para «todas las categorías» → rechazado');
  ok((await tryWrite(F, 'pay/a2', { m: {} })) === 'permission-denied', 'marcar pagos → rechazado');
  ok((await F.evaluate(async () => { const B = await import('./js/backend.js'); return new Promise(r => B.watchCol('pay', () => r('leyó'), null, e => r(e.code))); })) === 'permission-denied', 'ver pagos → rechazado');
  ok((await F.evaluate(async () => { const B = await import('./js/backend.js'); return new Promise(r => B.watchCol('tels', () => r('leyó'), null, e => r(e.code))); })) === 'permission-denied', 'ver celulares → rechazado');
  ok((await F.evaluate(async () => { const B = await import('./js/backend.js'); try { await B.del('players/a2'); return 'ok'; } catch (e) { return e.code; } })) === 'permission-denied', 'sacar a un jugador → rechazado (solo el anfitrión)');
  ok((await tryWrite(F, 'coaches/' + 'yo', { cats: ['c15'] })) === 'permission-denied', 'nombrarse a sí mismo de otras categorías → rechazado');

  // 6. El anfitrión: lista de todas las categorías y de los formadores
  await tab(H, 'lista');
  const hopts = await H.$$eval('#lc option', os => os.map(o => o.textContent));
  ok(hopts.includes('Sub-13') && hopts.includes('Sub-15') && hopts.some(o => o.includes('Formadores')), 'el anfitrión elige cualquier categoría y «Formadores»');
  await H.selectOption('#lc', '_fm'); await H.waitForSelector('.card:has-text("Carlos") [data-v=P]');
  await H.click('.card:has-text("Carlos") [data-v=P]');
  await wait(H, () => document.querySelector('.sum').textContent.includes('Presentes 1'));
  ok(true, 'llama a lista a los formadores (Carlos presente)');
  ok((await tryWrite(F, 'att/x_Entrenamiento__fm', { date: 'x', kind: 'Entrenamiento', cat: '_fm', m: {} })) === 'permission-denied', 'el formador no puede marcar la asistencia de formadores');

  // 6b. Los formadores no pagan, aunque el anfitrión los vincule a una ficha del plantel
  const fuid = await F.evaluate(async () => (await import('./js/backend.js')).uid);
  await H.evaluate(async u => { const B = await import('./js/backend.js'); await B.update('players/a2', { uid: u }); }, fuid);
  await F.bringToFront(); await F.waitForTimeout(1500);
  ok(!(await F.$('.paybar')) && !(await F.$('.veil')) && !(await F.$('nav [data-tab=pagos]')), 'el formador en el plantel no ve franja ni aviso de pago ni la pestaña Pagos');
  await tab(H, 'pagos'); await H.waitForSelector('.paysum');
  const pt = await H.textContent('#app');
  ok(!pt.includes('Juan Díaz') && pt.includes('formador del plantel no aparece'), 'en Pagos del anfitrión no aparece para cobrar ni recordar (dice que los formadores no pagan)');
  await tab(H, 'inicio');
  const rc = await H.$('.remc'); ok(!rc || !(await rc.textContent()).includes('2 pendientes'), 'la tarjeta de recordatorios no lo cuenta');

  // 7. El anfitrión le asigna también Sub-15 desde la categoría y luego le quita el rol
  await tab(H, 'cats'); await H.click('.cat:has-text("Sub-15")'); await H.click('[data-act=catcoach]'); await H.waitForSelector('.sheet .ck');
  await H.check('.sheet .ck:has-text("Carlos") input'); await H.screenshot({ path: '/tmp/elite-capturas-fm-asignar.png' }); await H.click('.sheet [data-k=ok]'); await H.waitForTimeout(300);
  await H.screenshot({ path: '/tmp/elite-capturas-fm-cat.png' });
  ok((await H.textContent('#app')).includes('Carlos Rincón'), 'desde la categoría Sub-15: «Asignar» formador → Carlos (ahora lleva 2 categorías)');
  await tab(F, 'lista'); await wait(F, () => document.querySelectorAll('#lc option').length === 2);
  ok(true, 'al agregarle Sub-15, el formador ya la ve en Lista');
  await tab(H, 'personas'); await H.click('.seg [data-id=fm]'); await H.click('.prow2:has-text("Carlos")'); await H.click('.sheet [data-k=del]'); await H.click('.veil [data-y]');
  await F.bringToFront(); await wait(F, () => !document.querySelector('#role').textContent.includes('FORMADOR'));
  ok(true, 'al quitarle el rol, vuelve a ser usuario normal al instante');
  await wait(F, () => !!document.querySelector('nav [data-tab=pagos]'));
  ok(true, 'como sigue en el plantel, ahora sí ve sus pagos (ya no es formador)');
  await J.bringToFront(); await J.evaluate(() => document.querySelectorAll('.veil').forEach(v => v.remove())); await tab(J, 'inicio'); await wait(J, () => !document.querySelector('.ficha').textContent.includes('Tu formador'));
  ok(true, 'el jugador deja de ver a Carlos como su formador');
  await F.evaluate(() => document.querySelectorAll('.veil').forEach(v => v.remove()));
  await tab(H, 'inicio');
  ok((await H.textContent('#app')).includes('Carlos Rincón'), 'el anfitrión ve en el Registro lo que hizo el formador');
} catch (e) { console.error('✗', e.message); process.exitCode = 1; }
console.log(errs.length ? errs.join('\n') : 'sin errores de consola');
await b.close(); parar();
