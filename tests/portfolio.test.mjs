// Run after npm run build with node --test tests/portfolio.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const home = readFileSync('dist/index.html', 'utf8');
const work = readFileSync('dist/work/index.html', 'utf8');

test('Both pages use the portrait icons at their declared sizes', () => {
  for (const [rel, file, size] of [['icon', 'favicon.png', 192], ['apple-touch-icon', 'apple-touch-icon.png', 180]]) {
    const png = readFileSync('dist/' + file);
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    for (const page of [home, work]) {
      assert.ok(page.includes(`rel="${rel}" href="/${file}"`));
      assert.ok(!page.includes('favicon.svg'));
    }
  }
});

test('Local previews build from a clean folder and link to each other', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'portfolio-previews-'));
  t.after(() => rmSync(cwd, { recursive:true, force:true }));
  symlinkSync(resolve('dist'), join(cwd, 'dist'), 'junction');
  execFileSync(process.execPath, [resolve('scripts/previews.mjs')], { cwd });
  const about = readFileSync(join(cwd, 'design/about-preview.html'), 'utf8');
  const projects = readFileSync(join(cwd, 'design/portfolio-preview.html'), 'utf8');
  for (const html of [about, projects]) {
    assert.ok(html.includes('rel="icon" href="data:image/png;base64,'));
    assert.ok(html.includes('rel="apple-touch-icon" href="data:image/png;base64,'));
    assert.ok(!html.includes('/_astro/'));
  }
  assert.ok(projects.includes('href="./about-preview.html#top"') && about.includes('id="top"'));
  for (const id of ['repairnear','adawise','myyura','flocktext']) {
    assert.ok(about.includes(`href="./portfolio-preview.html#${id}"`) && projects.includes(`id="${id}"`), id);
  }
});

test('Both pages have a main heading, working anchors and local assets', () => {
  for (const html of [home, work]) {
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(ids.length, new Set(ids).size);
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), id);
    for (const [, path] of html.matchAll(/(?:src|href)="(\/(?:_astro\/[^"]+|(?:favicon|apple-touch-icon)\.png))"/g)) {
      assert.ok(existsSync('dist' + path), path);
    }
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) assert.match(img, /\salt(?:=|\s|>)/);
    assert.doesNotMatch(html, /adawise-wallet/i);
  }
});

test('Featured projects have distinct store link names and matching full galleries', () => {
  const links = [...home.matchAll(/<a class="gallery-link" href="\/work\/#([^"]+)"/g)];
  assert.ok(links.length >= 3);
  for (const [, id] of links) {
    const gallery = work.split('<article id="' + id + '"')[1]?.split('</article>')[0];
    assert.ok(gallery, id);
    assert.match(gallery, /aria-label="Enlarge /);
  }
  const stores = [...home.matchAll(/<a class="btn" href="https:\/\/(?:play.google.com|apps.apple.com)[^"]*"[^>]*>(.*?)<\/a>/g)];
  const names = stores.map(m => m[1].replace(/<[^>]*>/g, ''));
  assert.equal(names.length, links.length);
  assert.equal(new Set(names).size, names.length);
});

test('MyYura links to its Google Play listing on both pages', () => {
  for (const html of [home, work]) {
    const panel = html.split('id="myyura"')[1]?.split('</article>')[0];
    assert.ok(panel?.includes('href="https://play.google.com/store/apps/details?id=com.AdawiseTechnologiesLimited.myyura"'));
  }
});

test('Personal and company contacts stay separate', () => {
  assert.match(home, /href="mailto:qoretex0@gmail.com"[^>]*>Email Qoretex/);
  assert.match(home, /href="mailto:joshuamills105@gmail.com"[^>]*>Email me/);
  assert.match(work, /Joshua Mills/);
  assert.doesNotMatch(work, /qoretex0@gmail.com/);
});

// Exercise the emitted event handlers with simulated DOM, media and clipboard APIs.
function controls(reduce, clipboard, { viewer, shots, credit } = {}) {
  const pause = new EventTarget();
  const copy = Object.assign(new EventTarget(), { hidden:true, dataset:{ email:home.match(/data-email="([^"]+)"/)[1] } });
  const status = {};
  const media = Object.assign(new EventTarget(), { matches:reduce });
  const wall = { stopped:true, classList:{ toggle(name, on) { wall[name] = on; } } };
  const elements = { '.pause':pause, '.wall':wall, '#copy':copy, '#copied':status, '#photo-viewer':viewer };
  const script = [...home.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].find(m => m[1].includes('.pause'));
  assert.ok(script, 'Missing motion control script');
  runInNewContext(script[1], {
    document:{
      querySelector:selector => elements[selector],
      querySelectorAll:selector => selector === '.profile a.shot' ? shots : [],
      getElementById:id => id === 'team-credit' ? credit : null,
    },
    navigator:{ clipboard }, matchMedia:() => media, setTimeout:() => {},
  });
  return { pause, copy, wall, status, setReduced(on) {
    media.matches = on;
    media.dispatchEvent(new Event('change'));
  }};
}

test('Achievement links preserve the Hubtel original and credit only its photo', () => {
  const credit = {textContent: home.match(/id="team-credit"[^>]*>([^<]+)/)?.[1]};
  assert.equal(credit.textContent, 'Team photo © Hubtel');
  const shots = [...home.matchAll(/<a class="shot" href="([^"]+)"([^>]*)>(.*?)<\/a>/gs)]
    .map(([,href,attrs,body]) => Object.assign(new EventTarget(), {
      href, setAttribute() {},
      getAttribute:() => attrs.match(/aria-describedby="([^"]+)"/)?.[1],
      querySelector:() => ({alt:body.match(/<img[^>]+alt="([^"]+)"/)?.[1]}),
    }));
  assert.equal(shots.length, 3);
  const img = {}, p = {};
  const viewer = Object.assign(new EventTarget(), {
    querySelector:selector => ({img, p})[selector],
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
  controls(false, undefined, {viewer, shots, credit});
  for (const shot of shots) {
    const hubtel = shot.href.includes('fintech-team.');
    shot.dispatchEvent(new Event('click'));
    assert.equal(viewer.open, true);
    assert.equal(img.src, shot.href);
    assert.ok(img.alt);
    assert.equal(p.textContent, hubtel ? credit.textContent : '');
    viewer.dispatchEvent(new Event('click'));
    assert.equal(viewer.open, false);
  }
  const original = shots.find(shot => shot.href.includes('fintech-team.'));
  assert.deepEqual(readFileSync('dist' + original.href), readFileSync('src/assets/fintech-team.jpg'));
  assert.match(img.alt, /Galactic Problem Solver/);
});

test('Motion starts paused without JS, follows system changes and remembers a manual pause', () => {
  assert.match(home, /class="wall stopped"/);
  const {pause, wall, setReduced} = controls(true);
  assert.ok(pause.hidden && wall.stopped);
  setReduced(false);
  assert.ok(!pause.hidden && !wall.stopped);
  pause.dispatchEvent(new Event('click'));
  assert.equal(pause.textContent, 'Play motion');
  setReduced(true);
  setReduced(false);
  assert.equal(wall.stopped, true);
  pause.dispatchEvent(new Event('click'));
  assert.equal(pause.textContent, 'Pause motion');
  assert.equal(wall.stopped, false);
  setReduced(true);
  assert.ok(pause.hidden && wall.stopped);
});

test('Copy address handles success, denied access and unavailable clipboard', async () => {
  assert.ok(controls(false).copy.hidden);
  let address;
  const {copy, status} = controls(false, {writeText:async value => { address = value; }});
  assert.equal(copy.hidden, false);
  copy.dispatchEvent(new Event('click'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(address, 'joshuamills105@gmail.com');
  assert.equal(status.textContent, 'Copied');
  const denied = controls(false, {writeText:async () => { throw new Error('Denied'); }});
  denied.copy.dispatchEvent(new Event('click'));
  await new Promise(resolve => setImmediate(resolve));
  assert.match(denied.status.textContent, /Select the address/);
});

test('Portrait has decorative rings without app icons and the award has a source', () => {
  const figure = home.split('<figure class="profile-photo"')[1]?.split('</figure>')[0];
  assert.ok(figure);
  assert.match(figure, /class="orbit" aria-hidden="true"/);
  assert.equal(figure.match(/<img\b/g)?.length, 1);
  assert.match(figure, /alt="Joshua Mills"/);
  const award = home.split('class="award"')[1]?.split('</article>')[0];
  assert.ok(award);
  assert.match(award, /MoMo FinTech Lab/);
  assert.match(award, /href="https:\/\/ghanaiantimes\.com\.gh\//);
});

test('Work links home and all four galleries have short, distinct screen labels', () => {
  assert.match(work, /href="\/" class="signature"/);
  for (const id of ['repairnear', 'adawise', 'flocktext', 'myyura']) {
    const article = work.split('<article id="'+id+'"')[1].split('</article>')[0];
    const captions = [...article.matchAll(/data-caption="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(captions).size, 3, id);
    for (const caption of captions) {
      assert.ok(caption.length <= 24, caption);
      assert.ok(article.includes('aria-label="Enlarge '+caption+' '), caption);
    }
  }
});
