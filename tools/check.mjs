// Dug Up — automated checks (Feature Spec 01).
// Runs the scripts of index.html (inline, and local <script src> files such as js/data/prompts.js and js/app.js)
// in a Node vm with a minimal DOM stub, then verifies the prompt data, answer matching, the daily rotation and rarity.
//
//   node tools/check.mjs                    run all checks (same as `npm test`)
//   node tools/check.mjs --write-snapshot   extend tools/rotation-snapshot.json to today + 14 days (never rewrites a dig)
//   node tools/check.mjs --freeze-season    write the next generated rotation season into ROTATION in the data script
//   node tools/check.mjs --freeze-until 2027-12-31   freeze seasons until they cover that date
//   node tools/check.mjs --add-prompt <id>  put a new prompt into every frozen season that hasn't started yet
//   node tools/check.mjs --html <file>      check another copy of index.html (its script files are read next to it)
//
// Built-in modules only: the site has no npm dependencies and this keeps it that way.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as loadGameMod from './load-game.mjs';
import { rankPrompt } from './rarity.mjs';
import { trimSummary, MAX_LEN, MIN_TIER } from './summaries.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_FILE = path.join(ROOT, 'tools', 'rotation-snapshot.json');
const ROUND_SIZE = 7;
const EPOCH = Date.UTC(2026, 10, 22);  // Dig #1 — must match index.html
const FREEZE_AHEAD_DAYS = 14;          // digs up to today + this are locked; frozen seasons must reach past them
const SEAM = ROUND_SIZE * 2;           // --add-prompt keeps new ids out of the first and last two digs of a season

// Adding a category is a deliberate decision (code standards: "eksisterende cat"), so it must be listed here.
const CATEGORIES = [
  'Ancient World', 'Art & Ideas', 'Asia', 'Curiosities', 'Empires', 'Exploration', 'Medieval',
  'Modern History', 'Myths & Legends', 'Places', 'Rogues & Outlaws', 'Rulers', 'Science & Invention',
  'Wars & Battles'
];

const argv = process.argv.slice(2);
const htmlArg = argv.indexOf('--html');
const HTML_FILE = htmlArg !== -1 ? path.resolve(argv[htmlArg + 1]) : path.join(ROOT, 'index.html');

/* ---------- loading index.html without a browser (tools/load-game.mjs) ---------- */

const pageScripts = (html, overrides) => loadGameMod.pageScripts(HTML_FILE, html, overrides);
const loadGame = (html, overrides) => loadGameMod.loadGame(HTML_FILE, html, overrides);

const HTML = fs.readFileSync(HTML_FILE, 'utf8');
const G = loadGame(HTML);
// The script that holds the ROTATION literal (js/data/prompts.js); --freeze-*, --add-prompt and the tests edit it.
const DATA = pageScripts(HTML).find(s => s.code.includes('const ROTATION = ['));
if (!DATA || !DATA.file) throw new Error('no local <script src> file with const ROTATION = [ found');
// Array.from: arrays made inside the vm have a different Array.prototype, which deepStrictEqual rejects.
const rotationOf = (g, n) => Array.from({ length: n }, (_, i) => Array.from(g.dailyPrompts(i + 1), p => p && p.id));

const digOfDate = (y, m, d) => Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / 86400000) + 1;
const todayDig = () => { const d = new Date(); return digOfDate(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const isoToday = () => new Date().toISOString().slice(0, 10);
const frozenDigsOf = g => Math.floor(g.ROTATION.flat().length / ROUND_SIZE);
const dailyIds = g => Array.from(g.PROMPTS).filter(p => !g.PRACTICE_IDS.includes(p.id)).map(p => p.id);
// Same hash and RNG as js/app.js, so positions picked by --add-prompt are reproducible.
function hashStr(s){ let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- the rotation snapshot: an append-only record of locked digs (invariant 1) ---------- */

// Digs in the snapshot, and every dig up to today + FREEZE_AHEAD_DAYS, may never change.
const readSnapshot = () => fs.existsSync(SNAPSHOT_FILE) ? JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8')).digs : [];
const lockedDigsOf = snap => Math.max(snap.length, todayDig() + FREEZE_AHEAD_DAYS);
// The snapshot extended to the locked range; throws if a dig already in it has changed.
function extendSnapshot(g, snap){
  const now = rotationOf(g, lockedDigsOf(snap));
  snap.forEach((dig, i) => { if (JSON.stringify(dig) !== JSON.stringify(now[i])) throw new Error(`Dig #${i + 1} differs from tools/rotation-snapshot.json — a locked dig has changed (invariant 1). Nothing was written.`); });
  return now;
}
const writeSnapshot = digs => fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify({ digs }, null, 2) + '\n');

/* ---------- editing the ROTATION literal ---------- */

// Parses `const ROTATION = [ [ // note \n 'id','id',... \n], ... ];` and refuses anything it can't write back byte for byte.
function readRotation(src){
  const eol = src.includes('\r\n') ? '\r\n' : '\n', head = 'const ROTATION = [';
  const start = src.indexOf(head);
  if (start === -1) throw new Error(`${head} not found in ${DATA.name}`);
  const end = src.indexOf(eol + '];', start);
  if (end === -1) throw new Error('could not find the end of the ROTATION literal');
  const block = src.slice(start + head.length, end);
  const seasons = [...block.matchAll(/\[ \/\/ ([^\r\n]*)\r?\n([\s\S]*?)\r?\n\],/g)]
    .map(m => ({ note: m[1], ids: [...m[2].matchAll(/'([^']*)'/g)].map(x => x[1]) }));
  const r = { src, eol, start, end, head, seasons };
  if (writeRotation(r, seasons) !== src) throw new Error('the ROTATION literal has an unexpected format; edit it by hand or fix the parser');
  return r;
}
function writeRotation(r, seasons){
  const lit = seasons.map(s => {
    const rows = [];
    for (let i = 0; i < s.ids.length; i += ROUND_SIZE) rows.push('  ' + s.ids.slice(i, i + ROUND_SIZE).map(id => `'${id}'`).join(',') + ',');
    return `[ // ${s.note}${r.eol}${rows.join(r.eol)}${r.eol}],`;
  });
  return r.src.slice(0, r.start) + r.head + r.eol + lit.join(r.eol) + r.src.slice(r.end);
}

// Appends generated seasons (exactly what the app would generate): `count` of them, or until they reach `untilDig`.
// `g` must be loaded from `src`, so its generated seasons continue the frozen ones.
function freezeSeasons(src, g, { count = 0, untilDig = 0 }){
  const r = readRotation(src), seasons = r.seasons.map(s => ({ note: s.note, ids: s.ids.slice() })), added = [];
  let frozen = Math.floor(seasons.reduce((n, s) => n + s.ids.length, 0) / ROUND_SIZE);
  while (added.length < count || frozen < untilDig){
    const n = seasons.length + 1, ids = Array.from(g.seasonIds(n));
    if (!ids.length) throw new Error(`season ${n} came out empty`);
    seasons.push({ note: `season ${n} — seed 'dugup-order-v${n}', frozen ${isoToday()}`, ids });
    added.push(n);
    frozen = Math.floor(seasons.reduce((k, s) => k + s.ids.length, 0) / ROUND_SIZE);
  }
  return { src: writeRotation(r, seasons), added, frozenDigs: frozen };
}

// Puts `id` into every frozen season that starts after the locked digs, at a seeded position that keeps it out of
// the first and last SEAM slots (so the no-repeat-across-the-seam rule from Spec 02 still holds).
function addPromptTo(src, id, lockedDigs){
  const r = readRotation(src), seasons = r.seasons.map(s => ({ note: s.note, ids: s.ids.slice() }));
  if (seasons.some(s => s.ids.includes(id))) throw new Error(`"${id}" is already in ROTATION`);
  const lockedPos = lockedDigs * ROUND_SIZE, touched = [];
  let pos = 0;
  seasons.forEach((s, i) => {
    const startPos = pos; pos += s.ids.length;
    if (startPos < lockedPos) return;
    const room = s.ids.length - 2 * SEAM + 1;
    if (room < 1) throw new Error(`season ${i + 1} is too short to take a new prompt`);
    const at = SEAM + Math.floor(mulberry32(hashStr(`dugup-insert-${id}-${i + 1}`))() * room);
    s.ids.splice(at, 0, id);
    touched.push(i + 1);
  });
  if (!touched.length) throw new Error(`no frozen season starts after the locked digs (Dig #${lockedDigs}) — run --freeze-until first`);
  return { src: writeRotation(r, seasons), touched };
}

function cliFail(msg){ console.error(msg); process.exit(1); }

if (argv.includes('--freeze-season') || argv.includes('--freeze-until')){
  const opts = { count: 1 };
  if (argv.includes('--freeze-until')){
    const v = argv[argv.indexOf('--freeze-until') + 1] || '', m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) cliFail('usage: node tools/check.mjs --freeze-until YYYY-MM-DD');
    opts.count = 0; opts.untilDig = digOfDate(+m[1], +m[2], +m[3]);
  }
  const res = freezeSeasons(DATA.code, G, opts);
  if (!res.added.length){ console.log(`Frozen seasons already cover Dig #1–#${res.frozenDigs}; nothing to do.`); process.exit(0); }
  fs.writeFileSync(DATA.file, res.src);
  console.log(`Froze season ${res.added.join(', ')} into ${DATA.file}; frozen seasons now cover Dig #1–#${res.frozenDigs}. Run the checks again.`);
  process.exit(0);
}

if (argv.includes('--add-prompt')){
  const id = argv[argv.indexOf('--add-prompt') + 1] || '';
  if (!G.PROMPTS.some(p => p.id === id)) cliFail(`unknown prompt id "${id}" — add the prompt to PROMPT_DATA first`);
  if (G.PRACTICE_IDS.includes(id)) cliFail(`"${id}" is a practice prompt and can never be in the daily rotation (invariant 4)`);
  try{
    const snap = extendSnapshot(G, readSnapshot());
    const res = addPromptTo(DATA.code, id, snap.length);
    const after = rotationOf(loadGame(HTML, { [DATA.name]: res.src }), snap.length);
    if (JSON.stringify(after) !== JSON.stringify(snap)) throw new Error('the insert would change a locked dig — nothing was written');
    writeSnapshot(snap);
    fs.writeFileSync(DATA.file, res.src);
    console.log(`Added "${id}" to season ${res.touched.join(', ')}. Dig #1–#${snap.length} are locked and unchanged. Run the checks again.`);
  }catch(e){ cliFail(e.message); }
  process.exit(0);
}

if (argv.includes('--write-snapshot')){
  try{
    const digs = extendSnapshot(G, readSnapshot());
    writeSnapshot(digs);
    console.log(`Wrote ${SNAPSHOT_FILE} (Dig #1–#${digs.length}).`);
  }catch(e){ cliFail(e.message); }
  process.exit(0);
}

/* ---------- data ---------- */

test('data: prompt ids are unique, short and lowercase', () => {
  const seen = new Set();
  for (const p of G.PROMPT_DATA){
    assert.match(p.id, /^[a-z0-9]+$/, `bad id "${p.id}"`);
    assert.ok(!seen.has(p.id), `duplicate prompt id "${p.id}"`);
    seen.add(p.id);
  }
});

test('data: every prompt has a known category, a question and answers', () => {
  for (const p of G.PROMPTS){
    assert.ok(CATEGORIES.includes(p.cat), `${p.id}: unknown category "${p.cat}" (add it to CATEGORIES in tools/check.mjs if intended)`);
    assert.ok(p.q && p.q.trim(), `${p.id}: empty question`);
    assert.ok(p.answers.length > 0, `${p.id}: no answers`);
  }
});

test('data: every answer line is tier|Display|Wiki|aliases with tier 1–6', () => {
  for (const p of G.PROMPT_DATA){
    p.list.trim().split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
      const parts = line.split('|');
      assert.ok(parts.length >= 2 && parts.length <= 4, `${p.id}: malformed line "${line}"`);
      assert.match(parts[0].trim(), /^[1-6]$/, `${p.id}: tier must be 1–6 in "${line}"`);
      assert.ok(parts[1].trim(), `${p.id}: empty display name in "${line}"`);
    });
  }
});

test('data: display names are unique per prompt and Wikipedia titles are not empty', () => {
  for (const p of G.PROMPTS){
    const seen = new Set();
    for (const a of p.answers){
      assert.ok(!seen.has(a.display),`${p.id}: duplicate display "${a.display}"`);
      seen.add(a.display);
      assert.ok(a.wiki && a.wiki.trim() === a.wiki && a.wiki.length > 0, `${p.id}: bad Wikipedia title for "${a.display}"`);
      assert.ok(!a.wiki.includes('{}'), `${p.id}: unfilled wf template for "${a.display}"`);
    }
  }
});

test('data: no alias leads to two different answers in one prompt (unless in the ambiguity map)', () => {
  const clashes = [];
  for (const p of G.PROMPTS){
    const owner = new Map();
    for (const a of p.answers) for (const k of a.keys){
      const prev = owner.get(k.key);
      if (prev && prev !== a && !p.ambMap[k.key]) clashes.push(`${p.id}: "${k.key}" → "${prev.display}" and "${a.display}"`);
      if (!prev) owner.set(k.key, a);
    }
  }
  assert.deepEqual(clashes, []);
});

/* ---------- practice ---------- */

test('practice: PRACTICE_IDS exist and are never in the daily rotation', () => {
  const ids = new Set(G.PROMPTS.map(p => p.id));
  assert.equal(G.PRACTICE_IDS.length, ROUND_SIZE, 'a PRACTICE_IDS entry points to a prompt that does not exist');
  for (const id of G.PRACTICE_IDS) assert.ok(ids.has(id), `practice prompt "${id}" does not exist`);
  const inRotation = G.ROTATION.flat().filter(id => G.PRACTICE_IDS.includes(id));
  assert.deepEqual(inRotation, [], 'practice prompts listed in ROTATION');
});

/* ---------- matching ---------- */

function expectMatch(promptId, input, display){
  const p = G.PROMPTS.find(x => x.id === promptId);
  assert.ok(p, `prompt ${promptId} missing`);
  const r = G.matchAnswer(p, input);
  if (display === null) assert.notEqual(r.type, 'ok', `"${input}" should be rejected in ${promptId}, matched ${r.answer && r.answer.display}`);
  else {
    assert.equal(r.type, 'ok', `"${input}" should match "${display}" in ${promptId}, got ${r.type}`);
    assert.equal(r.answer.display, display, `"${input}" matched the wrong answer in ${promptId}`);
  }
}

test('matching: normalize treats roman numerals, ordinals and digits alike', () => {
  const key = s => G.normalize(s).key;
  assert.equal(key('Henry VIII'), key('henry 8'));
  assert.equal(key('Henry VIII'), key('Henry the Eighth'));
  assert.equal(key('Henry VIII'), key('HENRY 8th'));
  assert.equal(key('Ærø'), key('aero'));
  assert.notEqual(key('Henry VIII'), key('Henry VII'));
});

test('matching: known answers, aliases and typos', () => {
  expectMatch('engmon', 'henry 8', 'Henry VIII');
  expectMatch('engmon', 'King Henry VIII', 'Henry VIII');
  expectMatch('engmon', 'elizabeth 2', 'Elizabeth II');
  expectMatch('engmon', 'Elizabth II', 'Elizabeth II');      // one-letter typo
  expectMatch('engmon', 'bloody mary', 'Mary I');
  expectMatch('engmon', 'lionheart', 'Richard I');
  expectMatch('rome', 'octavian', 'Augustus');
  expectMatch('rome', 'heliogabalus', 'Elagabalus');
  expectMatch('rome', 'Emperor Nero', 'Nero');
  expectMatch('rome', 'marcus aurelis', 'Marcus Aurelius');  // typo
  // Two Demosthenes: the plain name is the famous orator; the general needs a qualifier.
  // ('general' is a stop word, so "demosthenes general" can't tell them apart.)
  expectMatch('greekleaders', 'Demosthenes', 'Demosthenes');
  expectMatch('greekleaders', 'Demosthenes son of Alcisthenes', 'Demosthenes, son of Alcisthenes');
  expectMatch('greekleaders', 'demosthenes pylos', 'Demosthenes, son of Alcisthenes');
});

// Spec 09: typos and name variants that must keep working
test('matching: typos and longer names still match', () => {
  expectMatch('greekgods', 'Zues', 'Zeus');                          // swapped letters
  expectMatch('greekgods', 'Posiedon', 'Poseidon');
  expectMatch('composers', 'Betoven', 'Ludwig van Beethoven');      // the answer's length sets the typos allowed
  expectMatch('composers', 'Mozzart', 'Wolfgang Amadeus Mozart');
  expectMatch('composers', 'R. Strauss', 'Richard Strauss');         // initials pick the right Strauss
  expectMatch('mesogods', 'Ereshkigall', 'Ereshkigal');
  expectMatch('naval', 'Battle og Midway', 'Battle of Midway');      // misspelt little word
  expectMatch('naval', 'Batle of Trafalgar', 'Battle of Trafalgar');
  expectMatch('naval', 'Battl of Diu (1509)', 'Battle of Diu (1509)');
  expectMatch('wars', 'Eighth Xhosa War', 'Xhosa Wars');             // one war of a named series
  expectMatch('wars', 'Bucket War', 'War of the Bucket');            // words in another order
  expectMatch('rome', 'Marcus Ulpius Trajan', 'Trajan');             // full name ending in the answer
  expectMatch('engmon', 'Richard I of England', 'Richard I');
});

test('matching: wrong answers are rejected', () => {
  expectMatch('engmon', 'Napoleon', null);
  expectMatch('engmon', 'Henry IX', null);    // digits must match exactly
  expectMatch('rome', 'Cleopatra', null);
  expectMatch('rome', 'Charlemagne', null);
  const p = G.PROMPTS.find(x => x.id === 'rome');
  assert.equal(G.matchAnswer(p, '   ').type, 'amb');
  assert.equal(G.matchAnswer(p, 'the').type, 'amb'); // only stop words
});

// Spec 09: real names that are not on the list must not be "corrected" into another answer
test('matching: a different real name is not credited as an answer', () => {
  expectMatch('mesogods', 'Kubaba', null);                           // not Zababa (other first letter)
  expectMatch('greekgods', 'Horme', null);                           // not Horae (short name, other letter)
  expectMatch('mesogods', 'Kus', null);                              // three letters must be exact (not Kusu)
  expectMatch('mesogods', 'Ishtar Gate', null);
  expectMatch('greekgods', 'Dike', null);                            // not Nike
  expectMatch('greekgods', 'Semele', null);                          // not Selene
  expectMatch('greekgods', 'Apollo 13', null);
  expectMatch('norsegods', 'Lyngvi', null);                          // not Freyr via "Yngvi" (whole words only)
  expectMatch('wars', 'Muscovite Civil War', null);                  // not the American Civil War
  expectMatch('wars', 'Thirteen Years War', null);                   // not the Thirty Years' War
  expectMatch('naval', 'Second Battle of the Philippine Sea', null);
  expectMatch('rome', 'Arch of Constantine', null);
  expectMatch('rome', 'Publius Aelius Hadrianus Augustus', null);   // Hadrian's full name, not Augustus
});

// Spec 10: answers and aliases added from Wikipedia (the examples that started it)
test('matching: answers and aliases from Wikipedia are accepted', () => {
  expectMatch('mesogods', 'Anzu', 'Anzû');
  expectMatch('mesogods', 'Mummu', 'Mummu');
  expectMatch('wars', 'French Revolutionary Wars', 'French Revolutionary Wars');
  expectMatch('wars', 'Mexican War of Independence', 'Mexican War of Independence');
  expectMatch('wars', 'Cisplatine War', 'Cisplatine War');
  expectMatch('wars', 'Third Punic War', 'Third Punic War');
  expectMatch('wars', '100 years war', "Hundred Years' War");
  expectMatch('wars', 'usa civil war', 'American Civil War');
  const p = G.PROMPTS.find(x => x.id === 'wars');
  assert.equal(G.matchAnswer(p, 'Mexican War').type, 'amb');         // two Mexican wars: the game asks which
});

// Spec 12: full lists of rulers. A name that several answers share asks which one; with a number it is that one.
test('matching: full ruler lists ask which one for a shared name', () => {
  const kind = (id, input) => G.matchAnswer(G.PROMPTS.find(x => x.id === id), input).type;
  for (const [id, input] of [['pope', 'Sixtus'], ['pope', 'Gregory'], ['pope', 'Hadrian'], ['pope', 'Calixtus'],
                             ['france', 'Dagobert'], ['france', 'Clotaire'], ['byzantine', 'Theodore']]) assert.equal(kind(id, input), 'amb', `${id}: "${input}" should ask which one`);
  expectMatch('pope', 'Sixtus V', 'Sixtus V');
  expectMatch('pope', 'Gregory 2', 'Gregory II');
  expectMatch('pope', 'Anicetus', 'Anicetus');                       // before: credited as Anacletus
  expectMatch('japanemp', 'Daigo', 'Daigo');
  expectMatch('japanemp', 'Go-Daigo', 'Go-Daigo');
  expectMatch('japanemp', 'Go-Fukakusa', 'Go-Fukakusa');
  expectMatch('japanemp', 'Ogimachi', 'Ōgimachi');
  expectMatch('japanemp', 'Murakami', 'Murakami');
  expectMatch('japanemp', 'Go-Murakami', 'Go-Murakami');            // before: credited as Murakami
  expectMatch('france', 'Clovis', 'Clovis I');                       // kept on purpose, like Justinian
  expectMatch('france', 'Dagobert III', 'Dagobert III');
  expectMatch('byzantine', 'Justinian', 'Justinian I');
  expectMatch('byzantine', 'Theodore Laskaris', null);
  assert.equal(kind('byzantine', 'Constantine'), 'nope');           // still "ruled before the split"
});

test('matching: rulers from Wikidata (Spec 17)', () => {
  const kind = (id, input) => G.matchAnswer(G.PROMPTS.find(x => x.id === id), input).type;
  for (const input of ['Shoshenq', 'Osorkon', 'Senusret', 'Mentuhotep', 'Takelot']) assert.equal(kind('pharaoh', input), 'amb', `pharaoh: "${input}" should ask which one`);
  expectMatch('pharaoh', 'Cleopatra', 'Cleopatra');                  // kept on purpose: the answer's own name
  expectMatch('pharaoh', 'Cleopatra III', 'Cleopatra III');
  expectMatch('pharaoh', 'Shoshenq III', 'Shoshenq III');
  expectMatch('pharaoh', 'Menkare', 'Menkare');                      // before: credited as Menkaure
  expectMatch('pharaoh', 'Menkaure', 'Menkaure');
  expectMatch('chinaemp', 'Emperor Daizong of Tang', 'Emperor Daizong of Tang');   // before: credited as Taizong of Tang
  expectMatch('chinaemp', 'Emperor Taizong of Tang', 'Emperor Taizong of Tang');
  expectMatch('chinaemp', 'Emperor Taizong of Liao', 'Emperor Taizong of Liao');
  expectMatch('chinaemp', 'Emperor Cheng of Han', 'Emperor Cheng of Han');       // before: credited as Chenghua Emperor
  expectMatch('chinaemp', 'Kangxi', 'Kangxi Emperor');
  expectMatch('chinaemp', 'Son of Heaven', null);
});

/* ---------- rotation (invariant 1) ---------- */

const SNAP = readSnapshot();
const LOCKED = lockedDigsOf(SNAP);
// Frozen seasons with the stream position they start at.
const seasonStarts = rot => { let pos = 0; return rot.map((ids, i) => { const s = { n: i + 1, ids, start: pos }; pos += ids.length; return s; }); };
const futureSeasons = g => seasonStarts(g.ROTATION).filter(s => s.start >= LOCKED * ROUND_SIZE);

test('rotation: every dig has 7 unique, non-practice prompts', () => {
  for (let n = 1; n <= frozenDigsOf(G) + 30; n++){
    const ids = G.dailyPrompts(n).map(p => p.id);
    assert.equal(ids.length, ROUND_SIZE, `dig ${n}`);
    assert.equal(new Set(ids).size, ROUND_SIZE, `dig ${n} repeats a prompt: ${ids.join(', ')}`);
    assert.ok(ids.every(id => !G.PRACTICE_IDS.includes(id)), `dig ${n} contains a practice prompt`);
  }
});

test('rotation: every dig in tools/rotation-snapshot.json is unchanged', () => {
  assert.ok(SNAP.length > 0, 'snapshot missing — run: node tools/check.mjs --write-snapshot');
  const now = rotationOf(G, SNAP.length);
  for (let i = 0; i < SNAP.length; i++){
    assert.deepEqual(now[i], SNAP[i], `Dig #${i + 1} changed — this would change a published daily dig (invariant 1)`);
  }
});

test('rotation: ROTATION only lists known prompts, once per season', () => {
  const ids = new Set(G.PROMPTS.map(p => p.id));
  assert.ok(G.ROTATION.length >= 1, 'ROTATION is missing or empty');
  G.ROTATION.forEach((season, i) => {
    const unknown = season.filter(id => !ids.has(id));
    assert.deepEqual(unknown, [], `season ${i + 1} lists unknown prompt ids (typo, or the prompt was removed)`);
    const dupes = season.filter((id, j) => season.indexOf(id) !== j);
    assert.deepEqual(dupes, [], `season ${i + 1} lists a prompt twice`);
  });
});

test('rotation: every daily prompt is in a frozen season (run: node tools/check.mjs --add-prompt <id>)', () => {
  const listed = new Set(G.ROTATION.flat());
  assert.deepEqual(dailyIds(G).filter(id => !listed.has(id)), []);
});

test('rotation: every frozen season that has not started holds every daily prompt', () => {
  const daily = dailyIds(G).sort();
  for (const s of futureSeasons(G)) assert.deepEqual([...s.ids].sort(), daily, `season ${s.n} is missing or has extra prompts — run --add-prompt for new ones`);
});

test(`rotation: a frozen season starts after the locked digs (today + ${FREEZE_AHEAD_DAYS} days)`, () => {
  const frozen = frozenDigsOf(G);
  assert.ok(frozen >= LOCKED, `only Dig #1–#${frozen} are frozen, need #${LOCKED} — run: node tools/check.mjs --freeze-until <date a year ahead>`);
  assert.ok(futureSeasons(G).length > 0, `no frozen season starts after Dig #${LOCKED}, so --add-prompt has nowhere to put new prompts — run: node tools/check.mjs --freeze-until <date a year ahead>`);
});

test('rotation: --add-prompt leaves locked digs unchanged and spreads the prompt over future seasons', () => {
  const src = DATA.code, dataEnd = src.lastIndexOf('\n);', src.indexOf('const ROTATION = [')); // end of PROMPT_DATA
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const withPrompt = src.slice(0, dataEnd) + `,${eol}{id:'zzdummy', cat:'Rulers', q:'Name a test answer', hint:'test', list:\`${eol}1|Test Answer||test${eol}\`}` + src.slice(dataEnd);
  const { src: edited, touched } = addPromptTo(withPrompt, 'zzdummy', LOCKED);
  const g = loadGame(HTML, { [DATA.name]: edited });
  assert.ok(g.PROMPTS.some(p => p.id === 'zzdummy'), 'dummy prompt was not added');
  assert.deepEqual(rotationOf(g, LOCKED), rotationOf(G, LOCKED), 'a locked dig changed');
  const future = futureSeasons(g);
  assert.deepEqual(touched, future.map(s => s.n));
  for (const s of seasonStarts(g.ROTATION)){
    const at = s.ids.indexOf('zzdummy');
    if (!future.some(f => f.n === s.n)){ assert.equal(at, -1, `added to season ${s.n}, which has started`); continue; }
    assert.equal(s.ids.filter(id => id === 'zzdummy').length, 1, `season ${s.n}`);
    assert.ok(at >= SEAM && at <= s.ids.length - 1 - SEAM, `season ${s.n}: inserted at ${at}, inside the seam`);
  }
  for (let n = 1; n <= frozenDigsOf(g); n++) assert.equal(new Set(g.dailyPrompts(n).map(p => p.id)).size, ROUND_SIZE, `dig ${n} repeats a prompt`);
  assert.throws(() => addPromptTo(edited, 'zzdummy', LOCKED), /already in ROTATION/);
});

test('rotation: --freeze-until freezes exactly what the app would generate', () => {
  const res = freezeSeasons(DATA.code, loadGame(HTML), { count: 2 });
  const g = loadGame(HTML, { [DATA.name]: res.src });
  assert.equal(g.FROZEN_SEASONS, G.FROZEN_SEASONS + 2);
  const n = frozenDigsOf(g) + 30;
  assert.deepEqual(rotationOf(g, n), rotationOf(loadGame(HTML), n));
});

test('rotation: generated seasons are complete and never repeat a prompt across the seam', () => {
  const n = G.FROZEN_SEASONS + 1, prev = Array.from(G.seasonIds(n - 1)), next = Array.from(G.seasonIds(n));
  const daily = Array.from(G.PROMPTS).filter(p => !G.PRACTICE_IDS.includes(p.id)).map(p => p.id).sort();
  assert.deepEqual([...next].sort(), daily);
  const seam = prev.slice(-ROUND_SIZE * 2).filter(id => next.slice(0, ROUND_SIZE * 2).includes(id));
  assert.deepEqual(seam, [], `season ${n} starts with prompts from the end of season ${n - 1}`);
});

/* ---------- rarity (Spec 05) ---------- */

test('rarity: rankPrompt uses the quantile rule and needs enough answers with views', () => {
  const answers = Array.from({ length: 12 }, (_, i) => ({ display: 'A' + i, wiki: 'W' + i }));
  const views = {}; for (let i = 0; i < 10; i++) views['W' + i] = 1000 - i * 100; // W10, W11 have no views
  const r = rankPrompt(answers, views);
  assert.deepEqual(answers.slice(0, 10).map(a => r[a.display][0]), [1, 2, 2, 3, 3, 4, 4, 5, 6, 6]);
  assert.deepEqual(r.A0, [1, 1000]);
  assert.equal(r.A10, undefined);
  const few = {}; for (let i = 0; i < 6; i++) few['W' + i] = 10 + i; // 6 of 12 < max(3, floor(12 * 0.6))
  assert.equal(rankPrompt(answers, few), null);
});

test('rarity: js/data/rarity.js only lists existing prompts and answers, with tiers 1–6', () => {
  assert.ok(G.RARITY && G.RARITY.p, 'RARITY missing — run: node tools/rarity.mjs');
  assert.match(G.RARITY.updated, /^\d{4}-\d{2}-\d{2}$/);
  const bad = [];
  for (const id of Object.keys(G.RARITY.p)){
    const p = G.PROMPTS.find(x => x.id === id);
    if (!p){ bad.push(`unknown prompt "${id}"`); continue; }
    const displays = new Set(Array.from(p.answers, a => a.display));
    for (const [d, e] of Object.entries(G.RARITY.p[id])){
      if (!displays.has(d)) bad.push(`${id}: unknown answer "${d}" (renamed? run node tools/rarity.mjs)`);
      if (!(Number.isInteger(e[0]) && e[0] >= 1 && e[0] <= 6 && Number.isInteger(e[1]) && e[1] >= 0)) bad.push(`${id}: bad entry for "${d}"`);
    }
  }
  assert.deepEqual(bad, []);
});

test('rarity: the app uses RARITY tiers and views', () => {
  const [id, entries] = Object.entries(G.RARITY.p)[0], [d, [tier, views]] = Object.entries(entries)[0];
  const a = Array.from(G.PROMPTS.find(x => x.id === id).answers).find(x => x.display === d);
  assert.equal(a.liveTier, tier);
  assert.equal(a.views, views);
  const [y, m] = G.RARITY.updated.split('-');
  assert.equal(G.RARITY_MONTH, ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m - 1] + ' ' + y, 'badge month');
});

test('rarity: the app starts without rarity.js and keeps the offline tiers (invariant 7)', () => {
  const g = loadGame(HTML, { 'js/data/rarity.js': '' });
  assert.equal(g.RARITY, null);
  assert.ok(Array.from(g.PROMPTS).every(p => Array.from(p.answers).every(a => !a.liveTier && a.tier >= 1 && a.tier <= 6)));
  assert.equal(g.dailyPrompts(1).length, ROUND_SIZE);
});

test('rarity: the game itself never calls fetch (no Wikipedia requests while playing)', () => {
  for (const s of pageScripts(HTML)) assert.ok(!/\bfetch\s*\(/.test(s.code), `${s.name} calls fetch()`);
});

test('installable app: the manifest, its icons and every file the service worker keeps exist and are published (Spec 34)', () => {
  const root = ROOT;
  const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.ok(man.name && man.short_name && man.start_url === './' && man.display === 'standalone');
  for (const ic of man.icons){
    const buf = fs.readFileSync(path.join(root, ic.src)), [w, h] = [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    assert.equal(w + 'x' + h, ic.sizes, `${ic.src} is ${w}x${h}`);
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const core = JSON.parse(sw.match(/const CORE = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  for (const f of core) if (f !== './') assert.ok(fs.existsSync(path.join(root, f)), `sw.js keeps ${f}, which does not exist`);
  for (const s of pageScripts(HTML).filter(s => s.file)) assert.ok(core.includes(s.name), `sw.js does not keep ${s.name}`);
  assert.match(sw, /url\.origin !== self\.location\.origin/, 'the service worker must leave other sites alone');
  assert.match(sw, /\/_vercel\//, 'the service worker must leave Vercel Analytics alone');
  const ignored = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']) assert.ok(!ignored.some(i => i.replace(/^\//, '') === f), `${f} is not published`);
});

/* ---------- reveal summaries (Spec 06) ---------- */

test('summaries: trimSummary strips brackets, keeps one or two sentences and drops useless intros', () => {
  assert.equal(trimSummary('Henry VIII (28 June 1491 – 28 January 1547) was King of England from 22 April 1509 until his death in 1547. Henry is known for his six marriages.'),
    'Henry VIII was King of England from 22 April 1509 until his death in 1547. Henry is known for his six marriages.');
  assert.equal(trimSummary('Jackson\'s Valley campaign was Confederate Maj. Gen. Thomas J. Jackson\'s spring 1862 campaign through the Shenandoah Valley in Virginia during the American Civil War.'),
    'Jackson\'s Valley campaign was Confederate Maj. Gen. Thomas J. Jackson\'s spring 1862 campaign through the Shenandoah Valley in Virginia during the American Civil War.');
  const long = trimSummary('Someone was ' + 'a very long and winding description '.repeat(10) + 'of a person.');
  assert.ok(long.length <= MAX_LEN + 1 && long.endsWith('…'), long);
  assert.equal(trimSummary('Mercury may refer to:'), null);
  assert.equal(trimSummary('Ur was a city.'), null);                  // too short to be worth showing
  assert.equal(trimSummary('X (Greek: Κ; c. 980/c. 1000 was a king.'), null); // unbalanced bracket
  assert.equal(trimSummary(''), null);
});

test('summaries: js/data/summaries.js only lists existing rare-candidate answers, as short plain text', () => {
  const S = G.SUMMARIES;
  assert.ok(S && S.p, 'SUMMARIES missing — run: node tools/summaries.mjs');
  const bad = [];
  for (const id of Object.keys(S.p)){
    const p = G.PROMPTS.find(x => x.id === id);
    if (!p){ bad.push(`unknown prompt "${id}"`); continue; }
    const displays = new Set(Array.from(p.answers, a => a.display));
    for (const [d, t] of Object.entries(S.p[id])){
      if (!displays.has(d)) bad.push(`${id}: unknown answer "${d}"`);
      if (typeof t !== 'string' || t.length > MAX_LEN + 1 || /[<>()\[\]]/.test(t)) bad.push(`${id}: bad summary for "${d}"`);
    }
  }
  assert.deepEqual(bad, []);
});

test('summaries: the reveal shows a summary only for finds with tier >= 4, and nothing without the file', () => {
  const rare = [], common = [];
  for (const p of G.PROMPTS) for (const a of p.answers){
    const t = a.liveTier || a.tier;
    if (t >= MIN_TIER && G.summaryFor(p, a)) rare.push(a); else if (t < MIN_TIER) common.push([p, a]);
  }
  assert.ok(rare.length > 1000, `only ${rare.length} rare answers have a summary`);
  assert.ok(common.every(([p, a]) => G.summaryFor(p, a) === ''), 'a common answer got a summary');
  const g = loadGame(HTML, { 'js/data/summaries.js': '' });
  assert.ok(Array.from(g.PROMPTS).every(p => Array.from(p.answers).every(a => g.summaryFor(p, a) === '')));
});

test('backup: a code restores exactly the same progress, and replaces what was there (Spec 16)', () => {
  const g = loadGame(HTML);
  const res = { mode: 'daily', key: '2026-11-25', num: 4, score: 185, live: true,
    rows: [{ q: 'Name a Roman emperor', cat: 'Rulers', input: 'pertinax', answer: 'Pertinax', wiki: 'Pertinax', tier: 5, pts: 85, timeout: false, views: 1234 }] };
  const before = {
    'dugup:stats': { streak: 3, last: '2026-11-25', best: 400, digs: 4, bestStreak: 3, maxDepth: 400, perfect: 0 },
    'dugup:museum': { 'japanemp|Ōgimachi': { t: 6, p: 'japanemp', q: 'Name an emperor of Japan', w: 'Emperor Ōgimachi', a: 'Ōgimachi', n: 2, d: '2026-11-25' } },
    'dugup:daily:2026-11-25': res, 'dugup:skin': 'viking', 'dugup:muted': true
  };
  const set = obj => { for (const k in obj) g.localStorage.setItem(k, JSON.stringify(obj[k])); };
  set(before);
  const code = g.backupCode();
  assert.match(code, /^DUGUP1\.[A-Za-z0-9+/=]+$/);
  // another device with other progress, plus a key the backup does not touch
  for (const k of Object.keys(before)) g.localStorage.removeItem(k);
  set({ 'dugup:stats': { streak: 9, digs: 9 }, 'dugup:daily:2026-11-20': res });
  g.restoreBackup(code.replace(/(.{40})/g, '$1\n'));   // line breaks from copying are fine
  const after = {};
  for (let i = 0; i < g.localStorage.length; i++){ const k = g.localStorage.key(i); after[k] = JSON.parse(g.localStorage.getItem(k)); }
  assert.deepEqual(after, JSON.parse(JSON.stringify(before)));
});

test('backup: bad codes are refused and change nothing; strings lose <>" and wrong types are dropped (Spec 16)', () => {
  const g = loadGame(HTML);
  g.localStorage.setItem('dugup:stats', JSON.stringify({ streak: 5 }));
  for (const bad of ['', 'hello', 'DUGUP1.not-base64!!', g.encodeBackup('x'), g.encodeBackup({ 'other:key': 1 })]){
    assert.throws(() => g.restoreBackup(bad));
  }
  assert.equal(g.localStorage.getItem('dugup:stats'), JSON.stringify({ streak: 5 }));
  const data = g.decodeBackup(g.encodeBackup({
    'dugup:stats': { streak: '<img src=x onerror=alert(1)>', best: 50, last: '<b>' },
    'dugup:museum': { 'rome|Nero': { t: 6, p: 'rome', q: 'q', w: 'Nero', a: '<script>"x"</script>', n: 1 }, 'rome|Bad': { t: '<i>', p: 'rome', q: 'q', w: 'w', a: 'a' } },
    'dugup:daily:2026-11-24': { score: '<b>9</b>', rows: [] },
    'dugup:skin': 'pharaoh', 'dugup:evil': '<x>'
  }));
  assert.deepEqual(JSON.parse(JSON.stringify(data)), {
    'dugup:stats': { best: 50 },
    'dugup:museum': { 'rome|Nero': { t: 6, p: 'rome', q: 'q', w: 'Nero', a: 'scriptx/script', n: 1 } },
    'dugup:skin': 'pharaoh'
  });
});

test('outfits: unique ids, 12-wide torso rows and a goal the game knows (Spec 19)', () => {
  const ids = G.SKINS.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length, 'two outfits share an id');
  assert.equal(ids[0], 'explorer');
  for (const s of G.SKINS){
    for (const k in s.rows || {}){ assert.ok(+k >= 0 && +k < 14, `${s.id}: row ${k}`); assert.equal(s.rows[k].length, 12, `${s.id}: row ${k} is not 12 wide`); }
    if (s.req){ assert.ok(G.GOALS.includes(s.req.type), `${s.id}: goal ${s.req.type}`); assert.ok(s.req.n >= 1); }
    if (s.req && s.req.type === 'depth') assert.ok(s.req.n <= 7 * 100, `${s.id}: deeper than a perfect dig can reach`);
    for (const c of Object.values(s.pal || {})) assert.match(c, /^#[0-9a-f]{6}$/i, `${s.id}: colour ${c}`);
  }
  for (const id of ['aviator', 'samurai', 'monk', 'pirate']) assert.ok(ids.includes(id), `${id} is missing`);
});

test('dig sites: unique ids, meadow first, valid colours and sprites drawn only from their own palette (Spec 21)', () => {
  const ids = G.SITES.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length, 'two sites share an id');
  assert.equal(ids[0], 'meadow');
  for (const id of ['yule', 'fjord', 'giza', 'sakura', 'maya', 'henge', 'wall', 'forum', 'haunted', 'atlantis', 'easter', 'lunar']) assert.ok(ids.includes(id), `${id} is missing`);
  const hex = /^#[0-9a-f]{6}$/i;
  const sprite = (s, rows, pal, what, max) => {
    assert.ok(rows.length >= 1 && rows.length <= max, `${s.id}: ${what} is ${rows.length} tall`);
    for (const r of rows){
      assert.equal(r.length, rows[0].length, `${s.id}: ragged ${what} row "${r}"`);
      for (const ch of r) assert.ok(ch === '.' || (pal && pal[ch]), `${s.id}: "${ch}" in ${what} is not in its palette`);
    }
  };
  for (const s of G.SITES){
    assert.ok(!('req' in s), `${s.id}: dig sites have no goals`);
    assert.ok(['hills', 'fjord', 'dunes', 'fuji', 'ridges', 'sea'].includes(s.land), `${s.id}: land ${s.land}`);
    assert.equal(s.hills.length, 4, `${s.id}: hills`); assert.equal(s.ground.length, 3, `${s.id}: ground`); assert.equal(s.tent.length, 2, `${s.id}: tent`);
    assert.ok(['pine', 'xmas', 'spruce', 'palm', 'sakura', ...Object.keys(G.TREES)].includes(s.tree), `${s.id}: tree ${s.tree}`);
    if (s.land === 'fjord') assert.ok(s.water && s.ship, `${s.id}: a fjord needs water and a ship`);
    if (s.land === 'sea') assert.equal(s.water.length, 2, `${s.id}: the sea needs water`);
    if (s.land === 'ridges') assert.equal(s.wall.length, 3, `${s.id}: the ridges carry a wall`);
    if (s.land === 'fuji') assert.equal(s.fuji.length, 4, `${s.id}: fuji`);
    if (s.land === 'dunes') assert.equal(s.pyramid.length, 3, `${s.id}: pyramid`);
    if (s.fall) assert.ok(['snow', 'petals', 'rain', 'leaves'].includes(s.fall), `${s.id}: fall ${s.fall}`);
    if (s.tint){ assert.match(s.tint[0], hex, `${s.id}: tint`); assert.ok(s.tint[1] > 0 && s.tint[1] < 1, `${s.id}: tint amount`); }
    const cols = [s.hills, s.ground, s.tent, s.treeCols, s.flowers || [], s.water || [], s.wall || [], s.fuji || [], s.pyramid || [], Object.values(s.ppal || {}),
      Object.values(s.fpal || {}), Object.values(s.soil || {}).flat(), [s.flag], s.bird ? [s.bird] : []].flat();
    for (const c of cols) assert.match(c, hex, `${s.id}: colour ${c}`);
    for (const rows of [...(s.props || []), ...(s.ship ? [s.ship] : [])]) sprite(s, rows, s.ppal, 'a prop', 16);
    for (const f of s.far || []){
      assert.ok(Number.isInteger(f.x) && Math.abs(f.x) <= 70 && Number.isInteger(f.y || 0), `${s.id}: landmark position`);
      sprite(s, f.rows, s.fpal, 'a landmark', 24);
    }
    // a tree sprite only uses the colours its site gives it (a leaves, b light, c trunk, d shade)
    if (G.TREES[s.tree]) for (const ch of G.TREES[s.tree].join('').replace(/\./g, '')) assert.ok(s.treeCols['abcd'.indexOf(ch)], `${s.id}: tree colour "${ch}"`);
  }
});

test('dig sites: the choice is in the backup, and anything but a string is dropped (Spec 21)', () => {
  const ok = G.decodeBackup(G.encodeBackup({ 'dugup:site': 'fjord', 'dugup:skin': 'viking' }));
  assert.equal(ok['dugup:site'], 'fjord');
  const bad = G.decodeBackup(G.encodeBackup({ 'dugup:site': { x: 1 }, 'dugup:skin': 'viking' }));
  assert.ok(!('dugup:site' in bad));
  assert.equal(G.currentSite(), G.defaultSite(), 'no choice stored means the default site');
});

test('december: Christmas Camp is the default in December only, and a site the player picked always wins (Spec 22)', () => {
  assert.equal(G.defaultSite(new Date(2026, 11, 1)), 'yule');
  assert.equal(G.defaultSite(new Date(2026, 11, 31, 23, 59)), 'yule');
  assert.equal(G.defaultSite(new Date(2026, 10, 30, 23, 59)), 'meadow');
  assert.equal(G.defaultSite(new Date(2027, 0, 1)), 'meadow');
  const g = loadGame(HTML);
  for (const id of ['meadow', 'fjord']){ g.localStorage.setItem('dugup:site', JSON.stringify(id)); assert.equal(g.currentSite(), id); }
  g.localStorage.setItem('dugup:site', JSON.stringify('nowhere'));
  assert.equal(g.currentSite(), g.defaultSite(), 'an unknown site falls back to the default');
});

test('seasons: Easter Meadow from Palm Sunday to Easter Monday, Lantern Festival for 15 days from the Lunar New Year (Spec 35)', () => {
  const day = (y, m, d) => G.defaultSite(new Date(y, m - 1, d, 9));
  // Easter Sundays from published tables
  for (const [y, m, d] of [[2027, 3, 28], [2028, 4, 16], [2029, 4, 1], [2030, 4, 21], [2031, 4, 13], [2032, 3, 28], [2033, 4, 17], [2035, 3, 25], [2038, 4, 25]]){
    assert.equal(day(y, m, d), 'easter', `Easter ${y}`);
    const e = new Date(y, m - 1, d, 12);
    const at = k => { const x = new Date(e); x.setDate(x.getDate() + k); return G.defaultSite(x); };
    assert.equal(at(-7), 'easter', `Palm Sunday ${y}`); assert.equal(at(1), 'easter', `Easter Monday ${y}`);
    assert.equal(at(-8), 'meadow', `the day before Palm Sunday ${y}`); assert.equal(at(2), 'meadow', `the Tuesday after Easter ${y}`);
  }
  assert.equal(day(2027, 2, 5), 'meadow'); assert.equal(day(2027, 2, 6), 'lunar'); assert.equal(day(2027, 2, 20), 'lunar'); assert.equal(day(2027, 2, 21), 'meadow');
  assert.equal(day(2031, 1, 23), 'lunar', 'a New Year in January');
  assert.equal(day(2040, 2, 12), 'meadow', 'after the table there is no Lantern Festival default');
  assert.equal(day(2027, 12, 1), 'yule');
});

test('december: only a dig saved under a December date unlocks Father Christmas (Spec 22)', () => {
  const g = loadGame(HTML);
  const res = { mode: 'daily', score: 10, rows: [{ tier: 1, pts: 10 }] };
  assert.ok(g.SKINS.some(s => s.id === 'santa' && s.req.type === 'december'));
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 40, streak: 3, bestStreak: 3, maxDepth: 300, perfect: 0 }));
  g.localStorage.setItem('dugup:daily:2026-11-30', JSON.stringify(res));
  assert.ok(!g.unlockedIds().includes('santa'), 'a November dig unlocked it');
  g.localStorage.setItem('dugup:daily:2026-12-05', JSON.stringify(res));
  assert.ok(g.unlockedIds().includes('santa'), 'a December dig did not unlock it');
});

test('goals: every goal type has a text and is counted by goalHave (Spec 22–23, 29)', () => {
  assert.deepEqual([...G.GOALS].sort(), ['badges', 'cats', 'december', 'depth', 'digs', 'legend', 'museum', 'perfect', 'streak', 'tiers', 'total']);
  const pr = { st: { digs: 1, streak: 2, bestStreak: 3, maxDepth: 4, perfect: 5 }, museum: 6, legend: 7, december: 8, total: 9, tiers: 10, cats: 11, badges: 12 };
  const want = { digs: 1, streak: 3, depth: 4, perfect: 5, museum: 6, legend: 7, december: 8, total: 9, tiers: 10, cats: 11, badges: 12 };
  for (const type of G.GOALS) assert.equal(G.goalHave({ type, n: 1 }, pr), want[type], type);
});

test('badges: unique ids, goals the game knows (never a badge goal) and emblems that fit the medal (Spec 29)', () => {
  const ids = G.BADGES.map(b => b.id);
  assert.equal(new Set(ids).size, ids.length, 'two badges share an id');
  assert.ok(ids.length >= 12, 'too few badges');
  for (const b of G.BADGES){
    assert.ok(b.name && b.desc && !/[<>]/.test(b.name + b.desc), `${b.id}: name and description`);
    assert.ok(b.req && G.GOALS.includes(b.req.type) && b.req.n >= 1, `${b.id}: goal`);
    assert.notEqual(b.req.type, 'badges', `${b.id}: a badge goal would count itself`);
    if (b.req.type === 'depth') assert.ok(b.req.n <= 7 * 100, `${b.id}: deeper than a perfect dig can reach`);
    if (b.req.type === 'tiers') assert.ok(b.req.n <= 6, `${b.id}: more rarities than there are`);
    if (b.req.type === 'cats') assert.ok(b.req.n <= new Set(G.PROMPTS.filter(p => !G.PRACTICE_IDS.includes(p.id)).map(p => p.cat)).size, `${b.id}: more categories than there are`);
    assert.ok(G.MEDAL[b.metal], `${b.id}: metal`);
    const rows = G.SPR[b.emb];
    assert.ok(rows && rows.length <= 8 && rows[0].length <= 9, `${b.id}: emblem "${b.emb}" missing or too big`);
  }
});

test('badges: total depth, rarities and categories come from saved digs and the museum; practice never counts (Spec 29)', () => {
  const g = loadGame(HTML);
  assert.equal(g.progress().badges, 0, 'a new player has no badges');
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 1, streak: 1, bestStreak: 1, maxDepth: 600, perfect: 0 }));
  g.localStorage.setItem('dugup:daily:2026-11-28', JSON.stringify({ mode: 'daily', score: 600, rows: [] }));
  g.localStorage.setItem('dugup:daily:2026-11-29', JSON.stringify({ mode: 'archive', score: 450, rows: [] }));
  g.localStorage.setItem('dugup:daily:2026-11-30', JSON.stringify({ mode: 'daily', score: 'x', rows: [] }));
  g.localStorage.setItem('dugup:practice', JSON.stringify({ score: 999 }));
  const cat = id => G.PROMPTS.find(p => p.id === id).cat;
  const find = (p, t) => ({ t, p, q: 'q', w: 'w', a: p + t, n: 1 });
  const museum = { a: find('rome', 1), b: find('rome', 6), c: find('pharaoh', 3), d: find('nope-gone', 5) };
  g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  const pr = g.progress();
  assert.equal(pr.total, 1050, 'total depth');
  assert.equal(pr.tiers, 4, 'rarities');
  assert.equal(pr.cats, new Set([cat('rome'), cat('pharaoh')]).size, 'categories (an unknown prompt is skipped)');
  const got = [...g.unlockedKeys()].filter(k => k.startsWith('badge:')).sort();
  assert.deepEqual(got, ['badge:deep', 'badge:first', 'badge:fossil', 'badge:km']);
  assert.equal(pr.badges, 4);
});

test('tools: unique ids, the spade first and free, and goals the game knows (Spec 23)', () => {
  const ids = G.TOOLS.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length, 'two tools share an id');
  assert.equal(ids[0], 'spade'); assert.equal(G.TOOLS[0].req, null);
  for (const id of ['trowel', 'pickaxe', 'antler', 'hammer', 'excalibur']) assert.ok(ids.includes(id), `${id} is missing`);
  for (const t of G.TOOLS.slice(1)){
    assert.ok(t.req && G.GOALS.includes(t.req.type) && t.req.n >= 1, `${t.id}: goal`);
    if (t.req.type === 'depth') assert.ok(t.req.n <= 7 * 100, `${t.id}: deeper than a perfect dig can reach`);
    assert.ok(t.name && t.desc, `${t.id}: name and description`);
  }
  // every tool can be drawn: a fake canvas counts the pixels each one puts down
  for (const id of ids){
    let px = 0;
    const ctx = new Proxy({}, { get: (o, k) => k === 'fillRect' ? () => { px++; } : (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
    G.Scene.previewTool({ width: 20, height: 20, getContext: () => ctx }, id);
    assert.ok(px > 20, `${id}: only ${px} pixels drawn`);
  }
  // a hand-drawn icon (Spec 28) fits the 20×20 picture and uses only its own palette and the outline
  for (const t of G.TOOLS.filter(x => x.icon)){
    assert.ok(t.icon.length <= 20 && t.icon[0].length <= 20, `${t.id}: icon too big`);
    for (const r of t.icon){
      assert.equal(r.length, t.icon[0].length, `${t.id}: ragged icon row "${r}"`);
      for (const ch of r) assert.ok(ch === '.' || ch === 'o' || (t.ipal && t.ipal[ch]), `${t.id}: "${ch}" is not in its palette`);
    }
  }
  assert.ok(G.TOOLS.find(t => t.id === 'pickaxe').icon && G.TOOLS.find(t => t.id === 'excalibur').icon, 'pickaxe and Excalibur have icons');
});

test('tools: legend counts only tier-6 finds, and a locked or unknown tool falls back to the spade (Spec 23)', () => {
  const g = loadGame(HTML);
  const find = t => ({ t, p: 'rome', q: 'q', w: 'w', a: 'a', n: 1 });
  const museum = {}; for (let i = 0; i < 4; i++) museum['rome|L' + i] = find(6); museum['rome|R'] = find(5);
  g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 5, maxDepth: 310, perfect: 0, streak: 0, bestStreak: 0 }));
  assert.equal(g.progress().legend, 4);
  assert.deepEqual([...g.unlockedKeys()].filter(k => k.startsWith('tool:')), ['tool:spade', 'tool:trowel', 'tool:pickaxe']);
  for (const [stored, want] of [['pickaxe', 'pickaxe'], ['excalibur', 'spade'], ['laser', 'spade']]){
    g.localStorage.setItem('dugup:tool', JSON.stringify(stored)); assert.equal(g.currentOf('tool'), want, stored);
  }
  museum['rome|L4'] = find(6); g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  g.localStorage.setItem('dugup:tool', JSON.stringify('excalibur'));
  assert.equal(g.currentOf('tool'), 'excalibur', 'five tier-6 finds unlock Excalibur');
});

test('tools: the choice is in the backup, and anything but a string is dropped (Spec 23)', () => {
  assert.equal(G.decodeBackup(G.encodeBackup({ 'dugup:tool': 'trowel' }))['dugup:tool'], 'trowel');
  assert.ok(!('dugup:tool' in G.decodeBackup(G.encodeBackup({ 'dugup:tool': ['x'], 'dugup:skin': 'miner' }))));
});

test('pets: unique ids, "No pet" first and free, two frames of the same size drawn from their own palette (Spec 24)', () => {
  const ids = G.PETS.map(p => p.id);
  assert.equal(new Set(ids).size, ids.length, 'two pets share an id');
  assert.equal(ids[0], 'none'); assert.equal(G.PETS[0].req, null); assert.ok(!G.PETS[0].frames && G.PETS[0].icon, 'no pet has only an icon');
  for (const id of ['dog', 'cat', 'raven', 'dino']) assert.ok(ids.includes(id), `${id} is missing`);
  const hex = /^#[0-9a-f]{6}$/i;
  for (const p of G.PETS){
    if (p.req) assert.ok(G.GOALS.includes(p.req.type) && p.req.n >= 1, `${p.id}: goal`);
    for (const c of Object.values(p.pal)) assert.match(c, hex, `${p.id}: colour ${c}`);
    const sprites = p.frames ? Array.from(p.frames) : [p.icon];
    if (p.frames) assert.equal(sprites.length, 2, `${p.id}: two frames`);
    for (const rows of sprites){
      assert.equal(rows.length, sprites[0].length, `${p.id}: frames of different height`);
      assert.ok(rows.length <= 12, `${p.id}: taller than 12`);
      for (const r of rows){
        assert.equal(r.length, sprites[0][0].length, `${p.id}: ragged row "${r}"`);
        for (const ch of r) assert.ok(ch === '.' || ch === 'o' || p.pal[ch], `${p.id}: "${ch}" is not in its palette`);
      }
    }
  }
});

test('pets: a pet that is not unlocked gives "No pet", and the choice is in the backup (Spec 24)', () => {
  const g = loadGame(HTML);
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 15, streak: 2, bestStreak: 2 }));
  for (const [stored, want] of [['dog', 'dog'], ['raven', 'none'], ['unicorn', 'none']]){
    g.localStorage.setItem('dugup:pet', JSON.stringify(stored)); assert.equal(g.currentOf('pet'), want, stored);
  }
  assert.equal(G.decodeBackup(G.encodeBackup({ 'dugup:pet': 'cat' }))['dugup:pet'], 'cat');
  assert.ok(!('dugup:pet' in G.decodeBackup(G.encodeBackup({ 'dugup:pet': 7, 'dugup:skin': 'miner' }))));
});

test('effects: unique ids, confetti first and free, each with a goal and an icon drawn from its own palette (Spec 25)', () => {
  const ids = G.EFFECTS.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length, 'two effects share an id');
  assert.equal(ids[0], 'confetti'); assert.equal(G.EFFECTS[0].req, null);
  for (const id of ['fireworks', 'goldrain', 'lightning']) assert.ok(ids.includes(id), `${id} is missing`);
  for (const e of G.EFFECTS){
    if (e.req) assert.ok(G.GOALS.includes(e.req.type) && e.req.n >= 1, `${e.id}: goal`);
    for (const c of Object.values(e.pal)) assert.match(c, /^#[0-9a-f]{6}$/i, `${e.id}: colour ${c}`);
    assert.ok(e.icon.length >= 1 && e.icon.length <= 13, `${e.id}: icon height`);
    for (const r of e.icon){
      assert.equal(r.length, e.icon[0].length, `${e.id}: ragged row "${r}"`);
      for (const ch of r) assert.ok(ch === '.' || ch === 'o' || e.pal[ch], `${e.id}: "${ch}" is not in its palette`);
    }
  }
});

test('effects: an effect that is not unlocked gives confetti, and the choice is in the backup (Spec 25)', () => {
  const g = loadGame(HTML);
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 20, streak: 3, bestStreak: 3 }));
  for (const [stored, want] of [['fireworks', 'fireworks'], ['lightning', 'confetti'], ['sparkles', 'confetti']]){
    g.localStorage.setItem('dugup:fx', JSON.stringify(stored)); assert.equal(g.currentOf('fx'), want, stored);
  }
  assert.ok(g.unlockedKeys().includes('fx:fireworks') && !g.unlockedKeys().includes('fx:goldrain'));
  assert.equal(G.decodeBackup(G.encodeBackup({ 'dugup:fx': 'goldrain' }))['dugup:fx'], 'goldrain');
  assert.ok(!('dugup:fx' in G.decodeBackup(G.encodeBackup({ 'dugup:fx': ['x'], 'dugup:skin': 'miner' }))));
});

test('camp decorations: "Plain Camp" first and free, badge goals that can be reached, and a fallback when locked (Spec 30)', () => {
  const ids = G.DECOS.map(d => d.id);
  assert.equal(new Set(ids).size, ids.length, 'two decorations share an id');
  assert.equal(ids[0], 'none'); assert.equal(G.DECOS[0].req, null);
  for (const d of G.DECOS.slice(1)){
    assert.ok(d.name && d.desc, `${d.id}: name and description`);
    assert.ok(d.req.type === 'badges' && d.req.n >= 1 && d.req.n <= G.BADGES.length, `${d.id}: goal`);
  }
  const g = loadGame(HTML);
  g.localStorage.setItem('dugup:stats', JSON.stringify({ digs: 10, streak: 7, bestStreak: 7, maxDepth: 100, perfect: 0 }));
  assert.equal(g.progress().badges, 3, 'First Dig, Regular and Seven Days');
  for (const [stored, want] of [['bunting', 'bunting'], ['campfire', 'none'], ['disco', 'none']]){
    g.localStorage.setItem('dugup:deco', JSON.stringify(stored)); assert.equal(g.currentOf('deco'), want, stored);
  }
  assert.equal(G.decodeBackup(G.encodeBackup({ 'dugup:deco': 'lanterns' }))['dugup:deco'], 'lanterns');
  assert.ok(!('dugup:deco' in G.decodeBackup(G.encodeBackup({ 'dugup:deco': 3, 'dugup:skin': 'miner' }))));
});

test('stats: categories count every prompt dug and every hit, best rate first, and skip rows without a category (Spec 33)', () => {
  const row = (cat, tier) => ({ cat, tier, pts: 0 });
  const digs = [{ key: 'a', res: { score: 0, rows: [row('Rulers', 1), row('Rulers', 0), row('Asia', 6), row(undefined, 3)] } },
                { key: 'b', res: { score: 0, rows: [row('Rulers', 0), row('Places', 0), null] } }];
  const got = [...G.catStats(digs)].map(c => c.cat + ' ' + c.hit + '/' + c.n);
  assert.deepEqual(got, ['Asia 1/1', 'Rulers 1/3', 'Places 0/1']);
});

test('share picture: the pixel font has every character the card writes (Spec 31)', () => {
  for (const [ch, bits] of Object.entries(G.FONT)) assert.match(bits, /^[01]{15}$/, `glyph "${ch}"`);
  const text = 'DUG UP DIG 0123456789 PRACTICE DUGUP.EU 700M';
  for (const ch of text) assert.ok(G.FONT[ch], `"${ch}" is missing from FONT`);
});

test('trophy: every tier with finds has a small sprite that fits on the crate (Spec 26)', () => {
  for (let t = 1; t < G.TIERS.length; t++){
    const name = G.TIERS[t].mini, rows = G.SPR[name];
    assert.ok(rows, `tier ${t}: no sprite "${name}"`);
    assert.ok(rows.length >= 4 && rows.length <= 8, `${name}: height ${rows.length}`);
    for (const r of rows){
      assert.equal(r.length, 7, `${name}: row "${r}" is not as wide as the crate`);
      for (const ch of r) assert.ok(ch === '.' || G.PAL[ch], `${name}: "${ch}" is not in PAL`);
    }
  }
  assert.ok(!G.TIERS[0].mini, 'a rock is never a trophy');
});

test('trophy: the best find is the highest tier, then the newest, then by name; none without finds (Spec 26)', () => {
  const g = loadGame(HTML);
  assert.equal(g.bestFind(), null);
  const f = (t, a, d) => ({ t, p: 'rome', q: 'q', w: a, a, n: 1, ...(d ? { d } : {}) });
  const museum = { 'a|Nero': f(3, 'Nero', '2026-11-29'), 'a|Otho': f(5, 'Otho'), 'a|Galba': f(5, 'Galba', '2026-11-20'), 'a|Vitellius': f(5, 'Vitellius', '2026-11-25'), 'a|Bad': { t: 9, a: 'Bad' } };
  g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  assert.equal(g.bestFind().a, 'Vitellius');
  museum['a|Agrippa'] = f(5, 'Agrippa', '2026-11-25'); g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  assert.equal(g.bestFind().a, 'Agrippa', 'same tier and day: by name');
  museum['a|Pertinax'] = f(6, 'Pertinax'); g.localStorage.setItem('dugup:museum', JSON.stringify(museum));
  assert.equal(g.bestFind().a, 'Pertinax', 'a higher tier wins even without a date');
});

test('feedback: "Should this count?" opens a prefilled GitHub issue with the prompt and the answer (Spec 14)', () => {
  const p = G.PROMPTS.find(x => x.id === 'rome');
  const u = new URL(G.suggestURL(p, '  Nerva <b>"&</b>  '));
  assert.equal(u.origin + u.pathname, 'https://github.com/testpython231111/DugUp/issues/new');
  assert.equal(u.searchParams.get('title'), 'Should "Nerva <b>"&</b>" count? (rome)');
  assert.match(u.searchParams.get('body'), /^Prompt: Name a Roman emperor\nAnswer: Nerva <b>"&<\/b>\nPrompt id: rome\n/);
  assert.ok(!/[<>"\s]/.test(G.suggestURL(p, '<x> "y"')), 'the URL has raw characters');
  assert.equal(new URL(G.suggestURL(p, 'x'.repeat(500))).searchParams.get('title').length, 'Should "" count? (rome)'.length + 80);
});
