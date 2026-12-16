import { chromium } from 'playwright-core';
import fs from 'fs';

const ART = process.env.TEST_OUTPUT || 'test-results';
fs.mkdirSync(ART, { recursive: true });

const launchArgs = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage',
  '--autoplay-policy=no-user-gesture-required'
];

const executable = process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' };
const browser = await chromium.launch({ ...executable, headless: true, args: launchArgs });
const errors = [];
function watch(page) {
  page.on('pageerror', (e) => errors.push('PAGE ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('ERROR ' + m.text());
  });
}

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(90000);
watch(page);
await page.goto('http://127.0.0.1:8765/', { waitUntil: 'load' });
await page.waitForFunction(() => window.GAME && window.GAME.state === 'title');
await page.waitForTimeout(900);
await page.screenshot({ path: ART + '/01-title.png' });

await page.click('#btn-start');
await page.waitForFunction(() => window.GAME.state === 'char');
await page.waitForTimeout(500);
await page.screenshot({ path: ART + '/02-character-select.png' });

await page.click('#char-cards .card.team-ortho');
await page.click('#btn-char-next');
await page.waitForFunction(() => window.GAME.state === 'track');
await page.waitForTimeout(400);
await page.click('#track-cards .card:nth-child(2)');
await page.click('#btn-back-char');
await page.waitForFunction(() => window.GAME.state === 'char');
await page.click('#char-cards .card.team-anesthesia');
await page.click('#btn-char-next');
await page.click('#btn-track-next');
await page.waitForFunction(() => window.GAME.state === 'countdown' || window.GAME.state === 'race');
await page.evaluate(() => { window.GAME.__testBot = 0.92; });
const pace = await page.evaluate(async () => {
  const t0 = performance.now();
  const a = window.GAME.raceTime;
  await new Promise((r) => setTimeout(r, 2500));
  const frames = window.GAME.fpsWindow.length;
  return {
    state: window.GAME.state,
    dtRace: window.GAME.raceTime - a,
    wall: performance.now() - t0,
    quality: window.GAME.qLevel,
    legacy: window.GAME.renderer.useLegacyLights
  };
});
console.log('PACE', JSON.stringify(pace));
await page.waitForFunction(() => window.GAME.state === 'race' && window.GAME.raceTime > 4, null, { timeout: 60000 });
await page.evaluate(() => window.GAME.setQuality(2));
await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
await page.screenshot({ path: ART + '/03-mid-race.png' });
await page.evaluate(() => window.GAME.setQuality('auto'));

const probes = await page.evaluate(() => {
  const g = window.GAME;
  g.holdLoop = true;
  const car = g.playerCar;
  const out = { state: g.state, track: g.track.id, racer: car.id };
  function use(id) {
    car.item = id;
    car.itemLock = 0;
    g.useItem(car);
  }
  use('succ');
  out.succ = car.boostT > 1.4;
  use('airway');
  out.shield = car.shield > 6;
  use('propofol');
  out.fog = g.hazards.some((h) => h.type === 'propofol');
  use('sevo');
  out.sevo = g.hazards.some((h) => h.type === 'sevo');
  use('saw');
  out.saw = car.sawT > 2;
  use('hammer');
  out.hammer = g.hazards.some((h) => h.type === 'hammer');
  use('cast');
  out.cast = g.hazards.some((h) => h.type === 'cast');
  use('spikes');
  out.spikes = g.hazards.some((h) => h.type === 'spikes');
  use('rang');
  out.rang = g.hazards.some((h) => h.type === 'rang');
  const before = car.dist;
  use('grapple');
  out.grapple = (car.dist - before + g.track.total) % g.track.total > 12;
  const rx = car.sample.rx, rz = car.sample.rz;
  car.x += rx * 30;
  car.z += rz * 30;
  g.resolveWall(car);
  out.wallLat = Math.abs(car.lateral);
  out.wallLimit = car.half;
  out.wallHeld = Math.abs(car.lateral) <= car.half + 0.35;
  g.holdLoop = false;
  return out;
});
console.log('PROBES', JSON.stringify(probes));

const finished = await page.evaluate(() => {
  const s = window.GAME.debugQuickRace('hammer', 'halogen', 1, 19);
  const you = s.standings.find((c) => c.isPlayer);
  const bat = s.standings.find((c) => c.id === 'batman');
  return { state: s.state, place: you.place, batAhead: bat.place < you.place, nan: s.nan, track: 'halogen' };
});
console.log('FINISH_RACE', JSON.stringify(finished));
await page.waitForTimeout(600);
await page.screenshot({ path: ART + '/04-finish.png' });

await page.click('#btn-play-again');
await page.waitForFunction(() => window.GAME.state === 'countdown' || window.GAME.state === 'race');
const replay = await page.evaluate(() => window.GAME.state);
console.log('REPLAY', replay);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
const paused = await page.evaluate(() => window.GAME.state);
console.log('PAUSE', paused);

await page.close();

const phone = await browser.newPage({
  viewport: { width: 390, height: 844 },
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  hasTouch: true,
  isMobile: true
});
watch(phone);
await phone.goto('http://127.0.0.1:8765/', { waitUntil: 'load' });
await phone.waitForFunction(() => window.GAME && window.GAME.state === 'title');
const touchReady = await phone.evaluate(() => document.body.classList.contains('touch-on'));
await phone.click('#btn-start');
await phone.click('#btn-char-next');
await phone.click('#btn-track-next');
await phone.waitForFunction(() => window.GAME.state === 'countdown' || window.GAME.state === 'race');
await phone.evaluate(() => { window.GAME.__testBot = null; window.GAME.holdLoop = true; });
await phone.waitForTimeout(200);
const gas = phone.locator('#touch [data-hold="gas"]');
await gas.dispatchEvent('pointerdown', { pointerId: 1, buttons: 1 });
const held = await phone.evaluate(() => window.GAME.touch.gas);
await phone.locator('#touch [data-tap="item"]').dispatchEvent('pointerdown', { pointerId: 2, buttons: 1 });
const tapped = await phone.evaluate(() => window.GAME.edge.item);
const mobile = await phone.evaluate(() => window.GAME.mobile);
console.log('TOUCH', JSON.stringify({ touchReady, held, tapped, mobile }));
await phone.close();

console.log('ERRORS', errors.length);
errors.slice(0, 20).forEach((e) => console.log(e));
await browser.close();

// Treat failures as a nonzero test result, including those previously only logged.
const failures = Object.entries(probes).filter(([, val]) => val === false).map(([key]) => key);
if (finished.state !== 'finish' || finished.nan || !finished.place) failures.push('race');
if (!['countdown', 'race'].includes(replay) || paused !== 'pause') failures.push('replay/pause');
if (!(touchReady && held && tapped && mobile)) failures.push('touch');
if (errors.length || failures.length) throw Error('Playtest failed: ' + [...errors, ...failures].join(', '));
