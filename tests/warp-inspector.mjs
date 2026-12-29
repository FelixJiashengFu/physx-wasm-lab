import assert from 'node:assert/strict';

export async function inspectTilts(page, download, ready, full) {
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).innerText();
  await page.locator('#stars').selectOption('4096');
  await page.locator('#time').fill('600');
  await ready(600);
  const original = await text('#bValue');
  await click('#paired');
  await ready(600);
  const peer = await text('#bValue');
  assert.equal(original, await text('#aValue'));
  assert.ok(parseFloat(original) > parseFloat(peer) + 20);
  await click('details summary');
  assert.match(await text('#peerCommand'), /--tilt 155 --steps 600/);
  await click('details summary');
  assert.equal(new URL(page.url()).searchParams.get('vs'), '155');
  await page.locator('#graph').press('ArrowRight');
  await ready(601);
  if (full) {
    const rows = (await download(page, '#csv')).toString('utf8').trim().split('\r\n');
    assert.equal(rows.length, 103);
    assert.match(rows.at(-1), /^601,.*4096,14,0.8,25,155,/);
    const fields = rows.at(-1).split(',').map(Number);
    assert.equal(fields[10] - fields[11], fields[12]);
    const png = await download(page, '#png');
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.ok(png.length > 22000);
    await page.reload();
    await ready(601);
    assert.equal(await page.locator('#paired').getAttribute('aria-pressed'), 'true');
  }
  await page.locator('#space').press('Comma');
  await ready(600);
  await page.locator('#vs').fill('25');
  await ready(600);
  assert.equal(await text('#bValue'), original);
  assert.equal(parseFloat(await text('#diffValue')), 0);
  await page.locator('#vs').fill('155');
  await ready(600);
  if (full) {
    await page.locator('#stars').selectOption('32768');
    await ready(600);
    await click('#scanRun');
    await page.locator('#scanRows button').first().waitFor();
    await click('#scanRun');
    const rows = await page.locator('#scanRows button').count();
    assert.ok(rows >= 1 && rows < 15);
    assert.ok(await page.locator('#scanCsv').isDisabled());
  }
  await click('#scanRun');
  await page.locator('#scanCsv:enabled').waitFor();
  assert.equal(await page.locator('#scanRows button').count(), 15);
  assert.equal(await text('#scanRows button:nth-child(3) b'), await text('#aValue'));
  assert.equal(await text('#scanRows button:nth-child(13) b'), await text('#bValue'));
  if (full) {
    const table = (await download(page, '#scanCsv')).toString('utf8').trim().split('\r\n');
    assert.equal(table.length, 2416);
    assert.match(table.at(-1), /^180,960,.*32768,14,0.8,1$/);
    assert.match(await text('#scanStats'), /39.30%.*8.44%.*30.87/);
  }
  await page.locator('#scanTime').press('Home');
  assert.ok(await page.locator('#scanCompare').isDisabled());
  await page.locator('#scanTime').fill('600');
  await click('#scanCompare');
  await ready(600);
  assert.equal(await text('#tiltValue'), '0°');
  assert.equal(await text('#vsValue'), '135°');
  await page.locator('#scanRows button').nth(2).press('Enter');
  await ready(600);
  assert.equal(await text('#tiltValue'), '25°');
  assert.equal(await page.locator('#single').getAttribute('aria-pressed'), 'true');
  const bar = page.locator('#scanRows button').nth(7).locator('canvas');
  const box = await bar.boundingBox();
  await bar.click({ position: { x: box.width / 2, y: 9 } });
  await ready(480);
  assert.equal(await text('#tiltValue'), '90°');
  for (const width of [320, 390, 651, 800, 820, 1440]) {
    await page.setViewportSize({ width, height: 890 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const bounds = await page.locator('#scanRows').boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
  }
  await click('#paired');
  await ready(480);
  await page.locator('#peri').fill('10');
  await ready(480);
  assert.ok(await page.locator('#scanResults').isHidden());
  assert.ok(await page.locator('#scanCsv').isDisabled());
  assert.equal(await page.locator('#scanRows button').count(), 0);
  if (full) {
    await click('#scanRun');
    await page.locator('#ratio').fill('1.25');
    await ready(480);
    assert.equal(await page.locator('#scanRows button').count(), 0);
    assert.ok(await page.locator('#scanResults').isHidden());
  }
  await page.locator('#stars').selectOption('4096');
  await page.locator('#substeps').selectOption('4');
  await ready(480);
  assert.match(await page.locator('#command').textContent(), /--substeps 4 --stars 4096/);
  assert.equal(new URL(page.url()).searchParams.get('substeps'), '4');
  await click('#single');
  await ready(480);
  if (full) {
    const row = (await download(page, '#csv')).toString('utf8').trim().split('\r\n').at(-1);
    assert.match(row, /^480,.*4,0.098/);
  }
}
