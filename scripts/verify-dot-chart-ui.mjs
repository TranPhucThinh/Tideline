// Browser test for picking days on the home chart, with fixture data; never contacts Supabase.
// Playwright is not a dependency: set PLAYWRIGHT_MODULE (and CHROME_PATH if needed) to run it.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const chromium = playwright.chromium ?? playwright.default.chromium;
const root = resolve(import.meta.dirname, '..');
const temp = await mkdtemp(join(tmpdir(), 'tideline-dot-chart-ui-'));
// Number of entries per day from 5/12: uneven on purpose, so the list above the chart changes height.
const entriesPerDay = [1, 4, 0, 0, 0, 2, 5, 3, 1, 6, 0, 0, 2, 1, 4, 0, 1];
const cycleExpenses = entriesPerDay.flatMap((n, i) =>
  Array.from({ length: n }, (_, k) => ({
    id: `${i}-${k}`, user_id: 'u', amount: 30000 * (k + 1), note: `Khoản ${k + 1}`,
    date: `2026-12-${String(5 + i).padStart(2, '0')}`, created_at: `2026-12-05T00:00:0${k}Z`
  }))
);
const data = {
  today: '2026-12-21', user: { id: 'u' }, cycleExpenses, cycleIncomes: [], payablesDue: { count: 0, spending: [] },
  limitSettings: [{ id: 's', user_id: 'u', default_limit: 100000, day_start: 5, effective_from: '2026-12-05', created_at: '2026-12-05T00:00:00Z' }]
};
await symlink(join(root, 'node_modules'), join(temp, 'node_modules'), 'dir');
await writeFile(join(temp, 'supabase.js'), 'export const createClient = () => ({});');
await writeFile(join(temp, 'index.html'), '<html lang="vi"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="app"></div><script type="module" src="/main.js"></script></html>');
await writeFile(join(temp, 'main.js'), `import { mount } from 'svelte'; import Page from ${JSON.stringify(join(root, 'src/routes/(app)/+page.svelte'))}; import './fixture.css'; mount(Page, { target: document.getElementById('app'), props: { data: ${JSON.stringify(data)} } });`);
await writeFile(join(temp, 'fixture.css'), `@import ${JSON.stringify(join(root, 'src/app.css'))};\n@source ${JSON.stringify(join(root, 'src'))};`);

const server = await createServer({
  root: temp, configFile: false, plugins: [svelte({ configFile: false }), tailwindcss()],
  resolve: { alias: [{ find: '$lib/supabaseClient', replacement: join(temp, 'supabase.js') }, { find: '$lib', replacement: join(root, 'src/lib') }] },
  server: { host: '127.0.0.1', port: 0, fs: { allow: [temp, root] } }, logLevel: 'error'
});
let browser;
const failures = [];
try {
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });

  async function scenario(name, options, run) {
    const context = await browser.newContext({ viewport: { width: 1000, height: 740 }, ...options });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-21T05:00:00Z'));
    await page.goto(url);
    const plot = page.getByRole('group', { name: 'Chọn ngày trên biểu đồ' });
    await plot.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const box = () => plot.boundingBox();
    const at = async (day) => { const b = await box(); return [b.x + ((day - 4.5) * b.width) / 31, b.y + b.height / 2]; };
    const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const selected = async () => { await frame(); return Number((await page.getByLabel('Chọn ngày xem khoản').inputValue()).slice(8)); };
    const tooltip = async () => { await frame(); return plot.locator('..').locator('[aria-live]').innerText(); };
    try {
      await run({ page, context, plot, box, at, selected, tooltip, frame });
      assert.deepEqual(errors, []);
      console.log(`ok - ${name}`);
    } catch (e) {
      failures.push(name);
      console.log(`not ok - ${name}: ${e.message.split('\n').slice(0, 6).join(' ')}`);
    } finally {
      await context.close();
    }
  }

  await scenario('click selects the day and the chart stays put', {}, async ({ page, box, at, selected }) => {
    for (const day of [14, 11, 7, 6, 19]) {
      const before = (await box()).y;
      await page.mouse.click(...(await at(day)));
      assert.equal(await selected(), day);
      assert.ok(Math.abs((await box()).y - before) <= 1, `chart moved ${(await box()).y - before}px on day ${day}`);
    }
  });
  await scenario('drag previews each day and selects on release', {}, async ({ page, at, selected, tooltip }) => {
    const [x, y] = await at(21);
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const day of [19, 17, 14, 12, 11]) {
      await page.mouse.move((await at(day))[0], y, { steps: 3 });
      assert.match(await tooltip(), new RegExp(` ${day}/12`));
    }
    assert.equal(await selected(), 21);
    await page.mouse.up();
    assert.equal(await selected(), 11);
  });
  await scenario('hover does not select after releasing outside the chart', {}, async ({ page, at, selected }) => {
    const [x, y] = await at(21);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 200, { steps: 4 });
    await page.mouse.up();
    for (const day of [7, 12, 18]) await page.mouse.move(...(await at(day)), { steps: 3 });
    assert.equal(await selected(), 21);
  });
  await scenario('future days are ignored; keyboard still selects', {}, async ({ page, plot, at, selected }) => {
    await page.mouse.click(...(await at(29)));
    assert.equal(await selected(), 21);
    await plot.getByRole('button').nth(7).focus();
    await page.keyboard.press('Enter');
    assert.equal(await selected(), 12);
  });
  await scenario('touch tap clicks the chart, not the entry that moved under the finger', { viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true }, async ({ page, at, selected }) => {
    await page.evaluate(() => { window.clicked = []; document.addEventListener('click', (e) => window.clicked.push(!!e.target.closest('[aria-label="Chọn ngày trên biểu đồ"]')), true); });
    for (const day of [14, 11, 6]) {
      await page.touchscreen.tap(...(await at(day)));
      assert.equal(await selected(), day);
    }
    assert.deepEqual(await page.evaluate(() => window.clicked), [true, true, true]);
  });
  await scenario('touch drag selects on release', { viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true }, async ({ page, context, at, selected }) => {
    const cdp = await context.newCDPSession(page);
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const [x, y] = await at(21);
    await touch('touchStart', [{ x, y }]);
    for (const day of [18, 15, 12, 11]) await touch('touchMove', [{ x: (await at(day))[0], y }]);
    assert.equal(await selected(), 21);
    await touch('touchEnd', []);
    assert.equal(await selected(), 11);
  });
} finally {
  await browser?.close();
  await server.close();
  await rm(temp, { recursive: true, force: true });
}
assert.deepEqual(failures, []);
