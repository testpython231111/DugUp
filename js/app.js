(function(){
'use strict';

/* =========================================================
   CONFIG
   ========================================================= */
const ROUND_SIZE = 7;
const TIME_LIMIT = 30;           // seconds per prompt
const SHARE_URL = 'dugup.eu';
const EPOCH = Date.UTC(2026, 10, 22); // Dig #1 = 22 Nov 2026
const FEEDBACK_URL = 'https://github.com/testpython231111/DugUp/issues/new'; // "Should this count?" (Spec 14): a link, no backend

// mini: the small version that stands on the crate at camp when it is the best find in the museum (Spec 26)
const TIERS = [
  {name:'Just a Rock',          pts:0,   emoji:'🪨', spr:'rock'},
  {name:'Topsoil',              pts:10,  emoji:'🟫', spr:'soil',   mini:'soilM'},
  {name:'Pottery Shard',        pts:15,  emoji:'🏺', spr:'shard',  mini:'shardM'},
  {name:'Old Coin',             pts:30,  emoji:'🪙', spr:'coin',   mini:'coinM'},
  {name:'Relic',                pts:60,  emoji:'🗿', spr:'relic',  mini:'relicM'},
  {name:'Lost Scroll',          pts:85,  emoji:'📜', spr:'scroll', mini:'scrollM'},
  {name:'Forgotten by History', pts:100, emoji:'👑', spr:'crown',  mini:'crownM'}
];
const TIER_BLURB = [
  '', 'Everybody digs this one up.', 'A common find &mdash; still counts!', 'Now we\'re getting somewhere.',
  'A proper find. The museum will want this.', 'Very few diggers reach this deep.', 'Almost nobody remembers this one. Magnificent.'
];

/* =========================================================
   SMALL UTILS
   ========================================================= */
const $ = id => document.getElementById(id);
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
  remove(k){ try{ localStorage.removeItem(k); }catch(e){} },
  keys(){ try{ const out = []; for (let i=0;i<localStorage.length;i++){ const k = localStorage.key(i); if (k && k.indexOf('dugup:') === 0) out.push(k); } return out; }catch(e){ return []; } }
};
function hashStr(s){ let h = 2166136261 >>> 0; for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(arr, rnd){ for (let i=arr.length-1;i>0;i--){ const j = Math.floor(rnd()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; } return arr; }
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function pad2(n){ return (n<10?'0':'') + n; }
function dateKey(d){ d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate()); }
function dayNumber(d){ d = d || new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86400000) + 1; }
function yesterdayKey(){ const d = new Date(); d.setDate(d.getDate()-1); return dateKey(d); }
function wikiURL(title){ return 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replace(/ /g,'_')); }
function suggestURL(p, input){
  const ans = String(input).trim().slice(0, 80);
  const title = 'Should "' + ans + '" count? (' + p.id + ')';
  const body = 'Prompt: ' + p.q + '\nAnswer: ' + ans + '\nPrompt id: ' + p.id + '\n\nWhy it should count (a Wikipedia link helps):\n';
  return FEEDBACK_URL + '?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
}
function hx(h){ h = h.replace('#',''); return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)]; }
function mix(a, b, t){ const A = hx(a), B = hx(b); return '#' + A.map((v,i) => Math.round(v + (B[i]-v)*t).toString(16).padStart(2,'0')).join(''); }

/* =========================================================
   PIXEL ART
   ========================================================= */
const PAL = {
  o:'#2b1a10', h:'#d9a35b', H:'#a8743e', b:'#7a3b1e', s:'#f5c79a', S:'#d99a6c', e:'#2b1a10',
  r:'#c8442f', R:'#8f2a1f', c:'#7d9a3c', C:'#5b7330', p:'#8a5a36', P:'#654024', k:'#4a3020',
  w:'#b07a42', W:'#7d5230', m:'#dfe6e9', M:'#8f9ca3', y:'#ffd84a', Y:'#d79a1e', g:'#fff6c9',
  t:'#c96b3a', T:'#8e4424', q:'#f2e2b8', Q:'#cfb57e', d:'#7a5134', D:'#55361f', G:'#6abe30', L:'#99e550',
  x:'#9aa0a6', X:'#6b7177', z:'#c9ced2', v:'#e04848', V:'#a02a2a', u:'#4aa3df', n:'#efe6d2', N:'#c7b997',
  K:'#1f1b1b', j:'#62b06d', J:'#3e7d4b', f:'#ffb347',
  a:'#efc47c', B:'#5a3a20', l:'#9cb85a', i:'#6b4a33'
};
const SPR = {
  torso:[
    '....oooo....',
    '...ohhhHo...',
    '..obbbbbbo..',
    'oohhhhhhhhoo',
    'oHHHHHHHHHHo',
    '..oSSSSSSo..',
    '..oSsssessso',
    '..oSsssssSo.',
    '...oSSSSo...',
    '..orrrrRRo..',
    '..occllcCo..',
    '..occcBcCo..',
    '..occBccCo..',
    '..obBbybbo..'
  ],
  legs:[
    '..oPPPpppo..',
    '..oPPoppo...',
    '..oPPoppo...',
    '..okkokkko..',
    '..oooooooo..'
  ],
  legsC:[
    '..oPPPpppo..',
    '..oPPoppo...',
    '..okkokkko..',
    '..oooooooo..'
  ],
  spk:[
    '....Y......',
    '...Yy...g..',
    'YYYyy.g..g.',
    'Yyyyy..g..g',
    'Yyyyy..g..g',
    'Yyyyy..g..g',
    'YYYyy.g..g.',
    '...Yy...g..',
    '....Y......'
  ],
  spkOff:[
    '....Y......',
    '...Yy......',
    'YYYyy.v...v',
    'Yyyyy..v.v.',
    'Yyyyy...v..',
    'Yyyyy..v.v.',
    'YYYyy.v...v',
    '...Yy......',
    '....Y......'
  ],
  rock:[
    '............',
    '............',
    '....oooo....',
    '..ooxzzxoo..',
    '.oxzzzxxxXo.',
    '.oxzxxxxXXo.',
    'oxxxxxxXXXXo',
    'oXxxxxXXXXXo',
    '.oXXXXXXXXo.',
    '..oooooooo..',
    '............',
    '............'
  ],
  soil:[
    '....oo..oo..',
    '...oLLooLGo.',
    '....oGLGGo..',
    '.....oGGo...',
    '..ooooGoooo.',
    '.oddddGdddDo',
    'odddDddddDDo',
    'oddxdddDdDDo',
    'oDdddddDDDDo',
    '.oDDDDDDDDo.',
    '..oooooooo..',
    '............'
  ],
  shard:[
    '............',
    '...ooo......',
    '..ottToo....',
    '.otttttToo..',
    '.oqqqqqqqTo.',
    'ottttttttTo.',
    'otTqtTqtTTo.',
    'otttttttTTo.',
    '.oTTttTTTo..',
    '..ooTTTTo...',
    '....oooo....',
    '............'
  ],
  coin:[
    '............',
    '....oooo....',
    '..ooyyyyoo..',
    '.oygyyyyyYo.',
    '.oyyYYYYyYo.',
    'oyyYyyyyYyYo',
    'oyyYyYYyYyYo',
    'oyyYyyyyYyYo',
    '.oyyYYYYyYo.',
    '.oYyyyyyYYo.',
    '..ooYYYYoo..',
    '....oooo....'
  ],
  relic:[
    '.....oo.....',
    '....oyYo....',
    '....oYYo....',
    '...ooyyoo...',
    '..oyyyyyYo..',
    '.oygyvvyyYo.',
    '.oyyvgvVyYo.',
    '.oyyvVVVyYo.',
    '.oYyyvVyyYo.',
    '..oYyyyyYo..',
    '...oYYYYo...',
    '....oooo....'
  ],
  scroll:[
    '.oooooooooo.',
    'oqqqqqqqqqQo',
    'oQQQQQQQQQQo',
    '.oqqqqqqqqo.',
    '.oqDDqDDDqo.',
    '.oqqqqqqqqo.',
    '.oqDDDqDDqo.',
    '.oqqqvvqqqo.',
    '.oqqqVVqqqo.',
    'oqqqqqqqqqQo',
    'oQQQQQQQQQQo',
    '.oooooooooo.'
  ],
  crown:[
    '............',
    '.o...oo...o.',
    'oyo.oyyo.oyo',
    'oyyoyyyyoyyo',
    'oyyyyyyyyyYo',
    'oyvyyuuyyvYo',
    'oyyyyyyyyyYo',
    'oYYYYYYYYYYo',
    'oyygyyyygyYo',
    'oYYYYYYYYYYo',
    '.oooooooooo.',
    '............'
  ],
  bone:['N...N','nnnnn','N...N'],
  skull:['.nnn.','nnnnn','nDnDn','.nnn.','.N.N.'],
  amphora:['.T.T.','TtttT','.ttt.','ttttt','tttTT','.tTT.','..T..'],
  coinS:['.y.','yYy','.Y.'],
  coal:['KK.','KKK'],
  gear:['x.x.x','.xxx.','xx.xx','.xxx.','x.x.x'],
  bottle:['.j.','.j.','jjj','jJj','jjj','jjJ'],
  sword:['y.......','YmmmmmmM','y.......'],
  arrow:['.z.','zxz','xXx','.X.'],
  shardS:['tt..','tTt.','.TT.'],
  ammonite:['.zzzz.','z....x','z.zx.x','z.z..x','.z.xx.','..x...'],
  dino:[
    '....nnnnnnn...',
    '..nnnNnnnnnnn.',
    '.nnDDnnnnnnnnn',
    'nnnDDnnnnNNnnn',
    'nnnnnnnnnNNNn.',
    'nnnnnnnn......',
    '.n.n.n.nnnnnn.',
    '..............'
  ],
  lantern:['.o.','oyo','yfy','.o.'],
  // the trophies on the crate (Spec 26): at most as wide as the crate (7)
  soilM:['..L.L..','...G...','..oGo..','.oddDo.','oddDdDo','.ooooo.'],
  shardM:['.oo....','otToo..','oqqqqo.','ottTTTo','.oTtTo.','..ooo..'],
  coinM:['..ooo..','.oyyyo.','oygyYYo','oyYyyYo','oyyYYYo','.oYYYo.','..ooo..'],
  relicM:['...o...','..oyo..','.oyyYo.','oyvvyYo','oyvVYYo','.oyYYo.','..ooo..'],
  scrollM:['ooooooo','oQqqqQo','.oDDqo.','.oqqqo.','.oqDDo.','.oqvqo.','oQqqqQo','ooooooo'],
  crownM:['o..o..o','oyoyoyo','oyyyyYo','oyvyuYo','oYYYYYo','.ooooo.']
};

const sprCache = {};
function sprCanvas(name){
  if (sprCache[name]) return sprCache[name];
  const rows = SPR[name], h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let j=0;j<h;j++) for (let i=0;i<w;i++){ const ch = rows[j][i]; if (ch === '.' || !PAL[ch]) continue; g.fillStyle = PAL[ch]; g.fillRect(i,j,1,1); }
  sprCache[name] = c; return c;
}
const urlCache = {};
function sprURL(name){
  if (!urlCache[name]){ try{ urlCache[name] = sprCanvas(name).toDataURL(); }catch(e){ urlCache[name] = ''; } }
  return urlCache[name];
}
function headURL(sk){
  const src = skinCanvas('torso', sk); const c = document.createElement('canvas'); c.width = 12; c.height = 12;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0, 12, 9, 0, 2, 12, 9);
  try{ return c.toDataURL(); }catch(e){ return ''; }
}

/* =========================================================
   OUTFITS — palette swaps + replacement rows for the 12x14 torso
   ========================================================= */
const SKINS = [
  {id:'explorer', name:'Explorer', desc:'Your trusty field kit.', req:null},
  {id:'miner', name:'Miner', desc:'Hard hat and headlamp &mdash; lights up the deep.', req:{type:'digs', n:3},
   pal:{c:'#4f6d8f', C:'#3b5370', l:'#a9bfd6', B:'#2e3440', P:'#3b5370', p:'#4f6d8f', k:'#2b2b2b'},
   rows:{0:'...oooooo...', 1:'..oyyyyyyo..', 2:'..oyyyyyoggo', 3:'.oyyyyyyyyoo', 4:'oYYYYYYYYYYo'},
   arms:['#3b5370', '#4f6d8f'], lamp:true},
  {id:'roman', name:'Legionary', desc:'Veni, vidi, fodi &mdash; I came, I saw, I dug.', req:{type:'digs', n:10},
   pal:{c:'#c8442f', C:'#8f2a1f', l:'#ffd84a', B:'#7a5134', b:'#b07a42', r:'#cfd6da', R:'#8f9ca3', P:'#d99a6c', p:'#f5c79a', k:'#7a5134'},
   rows:{0:'..ovvvvvo...', 1:'...ommmmo...', 2:'..ommmmmmo..', 3:'.ommmmmmmmo.', 4:'oMMMMMMMMMMo'},
   arms:['#8f2a1f', '#c8442f']},
  {id:'viking', name:'Historically Inaccurate Viking', desc:'Real Vikings never wore horned helmets &mdash; that was a 19th-century opera costume. We don\'t care.', req:{type:'streak', n:7},
   pal:{c:'#6b4a33', C:'#4a3020', l:'#9aa0a6', B:'#8a5a36', r:'#5b7330', R:'#3e5a26', P:'#7a5134', p:'#9a6a44', k:'#4a3020'},
   rows:{0:'.q..oooo..q.', 1:'.qoommmmooq.', 2:'..ommmmmmo..', 3:'.oMmmmmmmmo.', 4:'oMMMMMMMMMMo', 7:'..oStttttto.', 8:'...ottttto..'},
   arms:['#4a3020', '#6b4a33']},
  {id:'pharaoh', name:'Pharaoh', desc:'Striped nemes, golden collar, zero regrets.', req:{type:'digs', n:25},
   pal:{u:'#3a6fd8', c:'#efe6d2', C:'#c7b997', l:'#ffd84a', B:'#d79a1e', b:'#3a6fd8', r:'#ffd84a', R:'#d79a1e', P:'#efe6d2', p:'#c7b997', k:'#d79a1e'},
   rows:{0:'....oooo....', 1:'...oyuyuo...', 2:'..oyuyuyuo..', 3:'.oyuyuyuyuo.', 4:'ouyuyuyuyuyo'},
   arms:['#d99a6c', '#f5c79a']},
  {id:'knight', name:'Knight', desc:'Fifty finds on your shelves earns you the armour.', req:{type:'museum', n:50},
   pal:{c:'#efe6d2', C:'#c7b997', l:'#c8442f', B:'#8a5a36', r:'#9aa0a6', R:'#6b7177', P:'#9aa0a6', p:'#b8bec3', k:'#6b7177'},
   rows:{0:'...oooooo...', 1:'..ommmmmmo..', 2:'.ommmmmmmmo.', 3:'.ommmmmmmmo.', 4:'.oMmmmmmmmo.', 5:'.oMmmKKKKKo.', 6:'.oMmmmmmzmo.', 7:'.oMMmmmmmMo.', 8:'..oMMMMMMo..'},
   arms:['#6b7177', '#9aa0a6'], hands:['#6b7177', '#b8bec3'], noBlink:true},
  {id:'victorian', name:'Gentleman Antiquarian', desc:'Top hat, tweed and a moustache, c. 1880.', req:{type:'digs', n:50},
   pal:{v:'#7a1f2a', c:'#5a3a20', C:'#3e2a18', l:'#efe6d2', B:'#2b1a10', b:'#2b1a10', r:'#efe6d2', R:'#c7b997', P:'#4a4440', p:'#5e5852', k:'#1f1b1b'},
   rows:{0:'...oKKKKo...', 1:'...oKKKKo...', 2:'...ovvvvo...', 3:'...oKKKKo...', 4:'.oKKKKKKKKo.', 7:'..oSsssKKKo.'},
   arms:['#3e2a18', '#5a3a20']},
  {id:'dino', name:'Dino Suit', desc:'Dig all the way down to the fossil beds and come back as one.', req:{type:'depth', n:580},
   pal:{c:'#62b06d', C:'#3e7d4b', l:'#f2e2b8', B:'#3e7d4b', b:'#3e7d4b', r:'#3e7d4b', R:'#2b5a35', P:'#3e7d4b', p:'#62b06d', k:'#2b5a35'},
   rows:{0:'...oooooo...', 1:'..ojjjjjjoo.', 2:'.ojjjjjjKjjo', 3:'ojjjjjjnjnjo', 4:'oJJJJJJJJJJo'},
   arms:['#3e7d4b', '#62b06d']},
  {id:'royal', name:'Royal', desc:'A perfect dig deserves a crown.', req:{type:'perfect', n:1},
   pal:{c:'#7b3fa0', C:'#58287a', l:'#ffd84a', B:'#efe6d2', b:'#ffd84a', r:'#efe6d2', R:'#c7b997', P:'#58287a', p:'#7b3fa0', k:'#2b1a10'},
   rows:{0:'...y.yy.y...', 1:'..oyyyyyyo..', 2:'..oyvyyuyo..', 3:'.oddddddddo.', 4:'.oddddddddo.'},
   arms:['#58287a', '#7b3fa0']},
  // Spec 19: four more, with goals spread between the existing ones
  {id:'aviator', name:'Aviator', desc:'Leather cap, goggles and a scarf that never stops flapping, c. 1927.', req:{type:'depth', n:400},
   pal:{d:'#5a3a20', D:'#3e2a18', m:'#cfd6da', u:'#4aa3df', r:'#efe6d2', R:'#c7b997', c:'#5a3a20', C:'#3e2a18', l:'#d9a35b', B:'#2b1a10', P:'#857353', p:'#a08c64', k:'#2b1a10'},
   rows:{0:'....oooo....', 1:'...oddddo...', 2:'..oddddddo..', 3:'.oddmuumddo.', 4:'.oDDDDDDDDo.'},
   arms:['#3e2a18', '#5a3a20']},
  {id:'samurai', name:'Samurai', desc:'Lacquered armour and a helmet with golden horns. Two weeks of discipline.', req:{type:'streak', n:14},
   pal:{d:'#8f2a1f', r:'#efe6d2', R:'#c7b997', c:'#8f2a1f', C:'#5e1a14', l:'#ffd84a', B:'#1f1b1b', P:'#2e3452', p:'#3d4569', k:'#1f1b1b'},
   rows:{0:'.y..oooo..y.', 1:'..yoKKKKoy..', 2:'..oKKKKKKo..', 3:'.oKKKKKKKKo.', 4:'oddddddddddo'},
   arms:['#5e1a14', '#8f2a1f']},
  {id:'monk', name:'Monk', desc:'Seventy-five digs, copied out by candlelight like a proper manuscript.', req:{type:'digs', n:75},
   // the hood (d/D) runs down the back of the head (rows 5–8), so it reads as a hood and not a cap
   pal:{d:'#9a6a44', D:'#7a5134', r:'#7a5134', R:'#654024', c:'#9a6a44', C:'#7a5134', l:'#efc47c', B:'#efc47c', y:'#c7b997', P:'#7a5134', p:'#9a6a44', k:'#a8743e'},
   rows:{0:'....oooo....', 1:'...oddddo...', 2:'..oddddddo..', 3:'.oddddddddo.', 4:'.oDDDDDDDdo.', 5:'.odSSSSSSo..', 6:'.odSsssessso', 7:'.odSsssssSo.', 8:'..odSSSSo...'},
   arms:['#7a5134', '#9a6a44']},
  {id:'pirate', name:'Pirate', desc:'A hundred finds on your shelves. Some of them were even yours to take.', req:{type:'museum', n:100},
   pal:{n:'#efe6d2', r:'#c8442f', R:'#8f2a1f', c:'#efe6d2', C:'#c7b997', l:'#c8442f', B:'#7a5134', P:'#3b3f5c', p:'#4d5275', k:'#2b1a10'},
   rows:{0:'....oooo....', 1:'..ooKKKKoo..', 2:'.oKKKnKKKKo.', 3:'ooKKKKKKKKoo', 4:'oaaaaaaaaaao', 6:'..oSssKKKsso'},
   arms:['#c7b997', '#efe6d2'], noBlink:true},
  // Spec 22: only a dig played in December unlocks it (a December result in dugup:daily), and then it stays
  {id:'santa', name:'Father Christmas', desc:'Red coat, white beard, one spade. The elves dig the other eleven months.', req:{type:'december', n:1},
   pal:{r:'#c8442f', R:'#8f2a1f', n:'#f4f1e8', N:'#cfc6b4', c:'#c8442f', C:'#8f2a1f', K:'#1f1b1b', y:'#ffd84a', P:'#8f2a1f', p:'#c8442f', k:'#1f1b1b'},
   // the hat flops to the back with the bobble at ear height; the beard covers the chin and the collar
   rows:{0:'....oooo....', 1:'...orrrrRo..', 2:'.oorrrrrrRo.', 3:'nnrrrrrrrRRo', 4:'nnonnnnnnnNo',
         7:'..oSnnnnnnno', 8:'...onnnnnNo.', 9:'..ornnnnRo..', 10:'..occcccCo..', 11:'..occcccCo..', 12:'..oKKyyKKo..', 13:'..onnnnnNo..'},
   arms:['#8f2a1f', '#c8442f'], hands:['#cfc6b4', '#f4f1e8']},
  {id:'golden', name:'Golden Digger', desc:'One hundred digs. Solid gold, shovel included.', req:{type:'digs', n:100},
   pal:{h:'#ffd84a', H:'#d79a1e', b:'#fff6c9', c:'#ffd84a', C:'#d79a1e', l:'#fff6c9', B:'#d79a1e', r:'#fff6c9', R:'#efc47c', P:'#d79a1e', p:'#ffd84a', k:'#a87a1e'},
   arms:['#d79a1e', '#ffd84a'], blade:'#ffd84a', bladeHi:'#fff6c9', sparkle:true}
];
// Tools (Spec 23): the Scene draws each one along the handle (drawTool), so the data is only names and goals.
// A tool whose thin parts break up when drawn at a slant has a hand-drawn icon (18×18) for the wardrobe and the unlock box.
const TOOLS = [
  {id:'spade', name:'Spade', desc:'The trusty spade. Nothing fancy, never lets you down.', req:null},
  {id:'trowel', name:'Trowel', desc:'The archaeologist\'s real best friend. Careful work, one scrape at a time.', req:{type:'digs', n:5}},
  {id:'pickaxe', name:'Pickaxe', desc:'For when the ground fights back.', req:{type:'depth', n:300},
   ipal:{h:'#b07a42', H:'#7a5134', m:'#c3ccd1', s:'#f2f6f7', d:'#8f9ca3'},
   icon:['....omso..........', '.....omsooo.......', '......omsmso......', '......ododmso.....', '.......o.odmso....', '..........odmmo...',
     '..........ohdmmo..', '.........ohHodmmo.', '........ohHo.odmmo', '.......ohHo...odo.', '......ohHo....ommo', '.....ohHo.....odmm',
     '....ohHo.......oom', '...ohHo..........o', '..ohHo............', '.ohHo.............', 'oHHo..............', '.oo...............']},
  {id:'antler', name:'Antler Pick', desc:'Stone Age flint miners dug with red-deer antlers. Now so can you.', req:{type:'depth', n:470}},
  {id:'hammer', name:'Mjölnir', desc:'Thor\'s hammer. Not technically a digging tool. Works anyway.', req:{type:'perfect', n:3}},
  {id:'excalibur', name:'Excalibur', desc:'Pulled from the stone, and now going back into the ground.', req:{type:'legend', n:5},
   ipal:{y:'#ffd84a', Y:'#d79a1e', b:'#3a6fd8', B:'#2a4f9e', r:'#e04848', s:'#f2f6f7', m:'#aab4ba'},
   icon:['................o.', '...............oso', '..............osmo', '.............osmo.', '............osmo..', '...........osmo...',
     '..........osmo....', '.........osmo.....', '..oo....osmo......', '.oyYo..osmo.......', '..oyYoosmo........', '...oyYsmo.........',
     '....ormo..........', '...obBYYo.........', '..obBooYYo........', '.obBo..oYYo.......', 'oyYo....oo........', '.oo...............']}
];
// Find effects (Spec 25): what bursts out when you dig up something rare. Confetti is the original (only on tier 6);
// the others play from tier 4 (Relic) and grow with the tier. The icon is only for the wardrobe.
const EFFECTS = [
  {id:'confetti', name:'Confetti', desc:'The classic: a shower of paper for the finds history forgot.', req:null,
   pal:{r:'#e04848', y:'#ffd84a', b:'#4aa3df', g:'#6abe30', p:'#ef7fa0'},
   icon:['..r.....y....', '..r..g..y..b.', 'y.....g.....b', 'y..b......p..', '...b..r...p..', '.g....r..y...', '.g.p.....y.g.', '...p..b......', 'y.....b..r...', 'y..g.....r.b.', '...g..y.....b']},
  {id:'fireworks', name:'Fireworks', desc:'Rockets for every proper find. Mind the tent.', req:{type:'digs', n:20},
   pal:{y:'#ffd84a', r:'#e04848', w:'#fff6dc'},
   icon:['......y......', '..y...y...y..', '...y.....y...', '......r......', '....r.w.r....', 'yy.r.www.r.yy', '....r.w.r....', '......r......', '...y.....y...', '..y...y...y..', '......y......']},
  {id:'goldrain', name:'Gold Rain', desc:'It rains coins. Do not tell the tax collector.', req:{type:'museum', n:75},
   pal:{y:'#ffd84a', Y:'#d79a1e', g:'#fff6c9'},
   icon:['..oo.........', '.ogyo........', '.oyYo....oo..', '..oo....ogyo.', '........oyYo.', '...oo....oo..', '..ogyo.......', '..oyYo...o...', '...oo...oyo..', '........oYo..', '.........o...']},
  {id:'lightning', name:'Lightning', desc:'The sky itself approves of your find.', req:{type:'streak', n:21},
   pal:{y:'#ffd84a', w:'#fff6c9'},
   icon:['.......oooo..', '......owyo...', '.....owyo....', '....owyo.....', '...owyyyyo...', '...ooooyo....', '.....owyo....', '....owyo.....', '...owo.......', '..owo........', '..oo.........']}
];
// Pets (Spec 24): two frames facing the shaft (the second wags the tail or ruffles the feathers), outline 'o' from PAL.
// "No pet" has only an icon for the wardrobe (an empty bowl) and nothing in the scene.
const PETS = [
  {id:'none', name:'No pet', desc:'Just you and the dirt.', req:null, pal:{r:'#c8442f', R:'#8f2a1f', y:'#ffd84a'},
   icon:['oooooooooo', 'orrrrrrrRo', '.oryrrrRo.', '..oooooo..']},
  {id:'dog', name:'Dog', desc:'A good dog who has never met a bone it didn\'t like.', req:{type:'digs', n:15},
   pal:{b:'#c98d4c', B:'#8a5a36', w:'#f2e2b8', K:'#1f1b1b', n:'#2b1a10', t:'#e04848'},
   frames:[['.....oooo...', '....oBbbbo..', '...oBBbKbboo', '...oBbbbbbbn', '....obbwwoo.', 'o...obwwo...', 'bo.obbwwbo..', 'obobbbbbbo..', '.obbbbbBbo..', '..oooooooo..'],
           ['.....oooo...', '....oBbbbo..', '...oBBbKbboo', '...oBbbbbbbn', '....obbwwot.', '....obwwo...', 'oo.obbwwbo..', 'bbobbbbbbo..', '.obbbbbBbo..', '..oooooooo..']]},
  {id:'cat', name:'Temple Cat', desc:'Sacred in ancient Egypt, and it has not forgotten.', req:{type:'museum', n:25},
   pal:{k:'#2e2a33', K:'#1a171d', y:'#ffd84a', g:'#7fd05a', p:'#e88aa0'},
   frames:[['......o.o...', '.....okokk..', '.....okkkko.', '.....okgkgo.', '......okpo..', 'o.....oyyo..', 'ko...okkko..', 'oko.okkkkko.', '.okokkkKkko.', '..oooooooo..'],
           ['......o.o...', '.....okokk..', '.....okkkko.', '.....okgkgo.', '......okpo..', '......oyyo..', 'oo...okkko..', 'kko.okkkkko.', '.okokkkKkko.', '..oooooooo..']]},
  {id:'raven', name:'Raven', desc:'One of Odin\'s two ravens. The other one is busy.', req:{type:'streak', n:10},
   pal:{k:'#26232e', s:'#43405e', w:'#ffffff', x:'#8f9ca3', X:'#6b7177'},
   frames:[['....ooo.....', '...okkko....', '...okwkooo..', '...okkkxxxo.', '...okkkooo..', '..okskkko...', '.oksskkko...', 'oksskkkko...', 'okkkkkko....', '.ooxooxo....', '...X..X.....'],
           ['............', '....ooo.....', '...okkkoo...', '...okwkxxo..', '..okkkkoxo..', '.oksskkko...', 'oksssskko...', 'okssskkko...', 'okkkkkko....', '.ooxooxo....', '...X..X.....']]},
  {id:'dino', name:'Baby Dino', desc:'Dug up from the fossil beds. It followed you home.', req:{type:'legend', n:3},
   pal:{j:'#62b06d', J:'#3e7d4b', n:'#f2e2b8', K:'#1f1b1b', w:'#ffffff'},
   frames:[['.....oooo...', '....ojjjjo..', '....ojwKjjo.', '....ojjjjjjo', '.....oJjnnoo', 'o....ojjo...', 'jo..ojjjjo..', 'ojoojjjnnjo.', '.ojjjjjnnjo.', '..oJoooJoo..'],
           ['.....oooo...', '....ojjjjo..', '....ojwKjjo.', '....ojjjjjjo', '.....oJjnnoo', '.....ojjo...', '....ojjjjo..', 'ooooojjnnjo.', 'jjjjjjjnnjo.', '..oJoooJoo..']]}
];
// Badges (Spec 29): goals to collect, worked out from what is already stored. The picture is a medal in one of
// three metals (MEDAL) with a sprite from SPR as its emblem, at most 9×8 so it fits inside the disc.
const BADGES = [
  {id:'first',     name:'First Dig',      desc:'Every dig site starts with one hole.', req:{type:'digs', n:1}, metal:'bronze', emb:'soilM'},
  {id:'regular',   name:'Regular',        desc:'Ten digs. The spade knows your hands by now.', req:{type:'digs', n:10}, metal:'bronze', emb:'shardM'},
  {id:'veteran',   name:'Veteran',        desc:'Fifty digs and still curious.', req:{type:'digs', n:50}, metal:'silver', emb:'coinM'},
  {id:'centurion', name:'Centurion',      desc:'A hundred digs. Rome would give you a legion.', req:{type:'digs', n:100}, metal:'gold', emb:'sword'},
  {id:'week',      name:'Seven Days',     desc:'A whole week without missing a dig.', req:{type:'streak', n:7}, metal:'bronze', emb:'lantern'},
  {id:'month',     name:'Thirty Days',    desc:'A month of digs in a row. The lantern never went out.', req:{type:'streak', n:30}, metal:'gold', emb:'lantern'},
  {id:'deep',      name:'Deep Digger',    desc:'Down past the Romans in a single dig.', req:{type:'depth', n:400}, metal:'silver', emb:'amphora'},
  {id:'fossil',    name:'Fossil Hunter',  desc:'All the way down to the fossil beds in one go.', req:{type:'depth', n:580}, metal:'gold', emb:'ammonite'},
  {id:'flawless',  name:'Flawless',       desc:'Something found on all seven prompts.', req:{type:'perfect', n:1}, metal:'silver', emb:'relicM'},
  {id:'collector', name:'Collector',      desc:'Fifty finds on your shelves.', req:{type:'museum', n:50}, metal:'bronze', emb:'scrollM'},
  {id:'curator',   name:'Curator',        desc:'Two hundred and fifty finds. You need a bigger museum.', req:{type:'museum', n:250}, metal:'gold', emb:'scrollM'},
  {id:'fullset',   name:'Full Set',       desc:'One find of every rarity, from Topsoil to Forgotten by History.', req:{type:'tiers', n:6}, metal:'silver', emb:'crownM'},
  {id:'legend',    name:'Legend Hunter',  desc:'Ten finds that history forgot. You did not.', req:{type:'legend', n:10}, metal:'gold', emb:'crownM'},
  {id:'polymath',  name:'Polymath',       desc:'Finds from ten different corners of history.', req:{type:'cats', n:10}, metal:'silver', emb:'gear'},
  {id:'km',        name:'Kilometre Down', desc:'A thousand metres dug, all told.', req:{type:'total', n:1000}, metal:'bronze', emb:'bone'},
  {id:'tenkm',     name:'Ten Kilometres', desc:'Ten thousand metres. You could have dug to the bottom of the sea.', req:{type:'total', n:10000}, metal:'gold', emb:'skull'}
];
const MEDAL = {bronze:['#d08a4a', '#9a5a2a', '#f2c08a'], silver:['#c9ced2', '#8f9ca3', '#f6f8f9'], gold:['#ffd84a', '#d79a1e', '#fff6c9']};
// Camp decorations (Spec 30), unlocked by badges. The Scene draws them (drawDeco), so the data is only names and goals.
const DECOS = [
  {id:'none', name:'Plain Camp', desc:'Just the tent and the supply crate.', req:null},
  {id:'bunting', name:'Bunting', desc:'Little flags on the tent ropes. Every dig is a festival.', req:{type:'badges', n:3}},
  {id:'lanterns', name:'Paper Lanterns', desc:'Red lanterns on the tent ropes. They glow when the sun goes down.', req:{type:'badges', n:6}},
  {id:'campfire', name:'Campfire', desc:'Somewhere warm to sit after a long day underground.', req:{type:'badges', n:9}}
];
const REQ_TEXT = {
  digs: n => 'Play ' + n + ' digs',
  streak: n => 'Keep a ' + n + '-day streak',
  museum: n => 'Put ' + n + ' finds in your museum',
  depth: n => 'Dig ' + n + ' m deep in one go',
  perfect: () => 'Find something on all 7 prompts in one dig',
  december: () => 'Only in December: play a dig that month',
  legend: n => 'Put ' + n + ' Forgotten by History finds in your museum',
  // Spec 29
  total: n => 'Dig ' + n.toLocaleString('en-US') + ' m in total',
  tiers: () => 'Find something of every rarity',
  cats: n => 'Find something in ' + n + ' categories',
  badges: n => 'Earn ' + n + ' badges'
};
function skinById(id){ return SKINS.find(s => s.id === id) || SKINS[0]; }
const skinCache = {};
function skinCanvas(name, sk){
  sk = sk || SKINS[0];
  if (!sk.pal && !sk.rows) return sprCanvas(name);
  const key = name + '|' + sk.id;
  if (skinCache[key]) return skinCache[key];
  const rows = SPR[name].slice();
  if (name === 'torso' && sk.rows) for (const k in sk.rows) rows[+k] = sk.rows[k];
  const pal = Object.assign({}, PAL, sk.pal || {});
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let j=0;j<h;j++) for (let i=0;i<w;i++){ const ch = rows[j][i]; if (ch === '.' || !pal[ch]) continue; g.fillStyle = pal[ch]; g.fillRect(i,j,1,1); }
  skinCache[key] = c; return c;
}

/* =========================================================
   DIG SITES — themes for the scene above ground (Spec 21), all open from the start
   ========================================================= */
// hills: [far, far ridge, near, near ridge]. ground: the grass rows [top, middle, low]. land picks the backdrop shape.
// Props are small sprites in the site's own palette (ppal), put only where they cover nothing (see drawCamp).
const SITES = [
  {id:'meadow', name:'Meadow', desc:'The original dig site: green hills, pine trees and a striped tent.',
   land:'hills', hills:['#a7cf85', '#c3e3a0', '#7cb35a', '#98cc6e'], ground:['#8fd14f', '#6abe30', '#4e9a2c'],
   tree:'pine', treeCols:['#3f7d3a', '#56994a', '#5a3a20'], tent:['#d9594a', '#b2463a'], flag:'#c8442f',
   flowers:['#fff6dc', '#ffd84a', '#ef7fa0', '#9fd6ff']},
  {id:'yule', name:'Christmas Camp', desc:'Fresh snow, a snowman and a tree with all the trimmings. Dig carefully around the presents.',
   land:'hills', hills:['#cfdcea', '#eef4fa', '#e2ebf4', '#ffffff'], ground:['#ffffff', '#e6eef6', '#c5d3e0'],
   tree:'xmas', treeCols:['#2f6b4a', '#3f8a5e', '#5a3a20'], tent:['#c8442f', '#9e3326'], flag:'#2f8a4a', snowy:true, fall:'snow',
   ppal:{w:'#f4f8fc', W:'#c5d3e0', K:'#2b2b33', r:'#c8442f', f:'#f08a2c', g:'#3f8a5e', G:'#2f6b4a', y:'#ffd84a', v:'#e04848', u:'#4aa3df', T:'#5a3a20'},
   props:[
     ['..KKK..', '..KKK..', '.KKKKK.', '..wwW..', '.wKwKW.', '.wwfff.', '..wwW..', '.rrrrr.', '.wwrwW.', 'wwwKwwW', 'wwwwwwW', 'wwwKwwW', '.wwwwW.'],
     ['....y....', '...yyy...', '....y....', '...wgG...', '...gvG...', '..wggGG..', '..gugyG..', '.wgggGGG.', '..ggvgG..', '.wgyggGG.', 'wggggguGG', 'gvggyggGG', '....T....', '....T....']
   ]},
  {id:'fjord', name:'Viking Fjord', desc:'Mountains, a longship on the water and a runestone nobody here can read.',
   land:'fjord', hills:['#66738a', '#eef2f6', '#5f8a4a', '#77a35a'], water:['#3f6f95', '#79a6c4'], ground:['#7fbf4a', '#5fa03a', '#46802c'],
   tree:'spruce', treeCols:['#24513a', '#336b4a', '#4a2e1a'], tent:['#3a6fd8', '#2d58ad'], flag:'#c8442f', bird:'#f4f4f0',
   flowers:['#b07ac8', '#8e5aa8', '#fff6dc'],
   ppal:{x:'#9aa0a6', z:'#c9ced2', X:'#6b7177', v:'#c8442f', w:'#efe6d2', B:'#4a2e1a', b:'#7d5230', k:'#3b2312', y:'#ffd84a', s:'#3a6fd8'},
   props:[
     ['..xx..', '.xzxX.', '.xvxX.', 'xxvxXX', 'xvxvXX', 'xxvxXX', 'xvxxXX', 'xxvxXX', 'XXXXXX'],
     ['..BBB..', '.BvvwB.', 'BvvvwwB', 'BvvywwB', 'BwwvvvB', '.BwvvB.', '..BBB..']
   ],
   ship:['........k........', '...vvvvvkvvvvv...', '...wwwwwkwwwww...', '...vvvvvkvvvvv...', '...wwwwwkwwwww...', '...vvvvvkvvvvv...',
         '.B......k......B.', 'BB......k......BB', '.BysysysysysysyB.', '..BbbbbbbbbbbbB..', '...BBBBBBBBBBB...']},
  {id:'giza', name:'Giza', desc:'Sand dunes, two pyramids, palm trees and an obelisk. Bring water.',
   land:'dunes', hills:['#e2c084', '#f0d6a0', '#d1a868', '#e6c487'], pyramid:['#ecd09a', '#c09a5e', '#d8b87e'], ground:['#ecd296', '#d6b475', '#b9965a'],
   soil:{0:['#c49a5c', '#a47c44', '#d8b27a']}, clouds:1,
   tree:'palm', treeCols:['#4e9a2c', '#6abe30', '#8a5a36', '#6b4024'], tent:['#3a6fd8', '#2d58ad'], flag:'#ffd84a',
   ppal:{y:'#ffd84a', Y:'#d79a1e', q:'#e3c890', Q:'#b8935a', t:'#8a6a3a', a:'#c96b3a', A:'#8e4424'},
   props:[
     ['.yy.', 'yyyY', 'qqqQ', 'qtqQ', 'qqqQ', 'qqtQ', 'qtqQ', 'qqqQ', 'qtqQ', 'qqtQ', 'qqqQ', 'qtqQ', 'qqqQ', 'QQQQ'],
     ['.A.A...A.A.', 'AaaaA.AaaaA', '.aaa...aaa.', 'aaaaa.aaaaa', 'aaaAA.aaaAA', '.aAA...aAA.', '..A.....A..']
   ]},
  {id:'sakura', name:'Cherry Blossom', desc:'Mount Fuji, a red torii gate and petals on the wind.',
   land:'fuji', hills:['#a7cf85', '#c3e3a0', '#7cb35a', '#98cc6e'], fuji:['#7a86b0', '#f4f6fb', '#5f6a94', '#d4dbe8'], ground:['#8fd14f', '#6abe30', '#4e9a2c'],
   tree:'sakura', treeCols:['#f4a7c0', '#ffd0de', '#d77fa0', '#4a2e22'], tent:['#d9594a', '#b2463a'], flag:'#f4f6fb', fall:'petals',
   flowers:['#f7b6cb', '#ffd6e2', '#fff6dc'],
   ppal:{v:'#d9452f', V:'#a8321f', K:'#2b1a10', x:'#9aa0a6', z:'#c9ced2', X:'#6b7177', f:'#ffcf6a'},
   props:[
     ['K...........K', 'KKKKKKKKKKKKK', '.vvvvvvvvvvv.', '..v...v...v..', 'vvvvvvvvvvvvv', '..v.......v..', '..v.......v..', '..v.......v..', '..v.......v..', '..v.......v..', '..V.......V..', '.KKK.....KKK.'],
     ['..x..', '.xxx.', 'xxxxX', '.zfX.', '.xxX.', '..x..', '.xxX.', 'xxxxX']
   ]},
  // Spec 27. far: landmarks on the horizon in the site's far palette (fpal); x is the centre's offset from the middle
  // of the scene, and y sinks the landmark into the land it stands on (see farLayer). tint: [colour, amount] over the sky.
  {id:'maya', name:'Maya Jungle', desc:'A stepped temple above the treetops, a carved stela and macaws that never stop talking.',
   land:'hills', hills:['#6aa35f', '#86bd72', '#3f7d3a', '#529a45'], ground:['#6abe30', '#4e9a2c', '#3a7a24'],
   tree:'kapok', treeCols:['#3f8a3a', '#62b04f', '#6b4a33', '#2f6b2c'], tent:['#d9a84a', '#b88a35'], flag:'#2f8a4a', bird:'#e04848',
   flowers:['#ff6fae', '#ffd84a', '#ff8a3c'],
   fpal:{l:'#d6d2b8', a:'#b8b49a', b:'#8f8c78', h:'#cdc9ae', H:'#a6a28a', d:'#4f4c40', v:'#6f9a5a'},
   far:[{x:13, y:2, rows:['........bbbbb........', '.......aaaabbb.......', '.......aaadbbb.......', '.......aaadbbb.......', '......lllhhhaaa......', '......aaaHHHbbb......',
     '......avahhhbbb......', '....lllllHHHaaaaa....', '....aaaaahhhbbvbb....', '....aavaaHHHbbbbb....', '..lllllllhhhaaaaaaa..', '..aaaaaaaHHHbbbbbbb..',
     '..aaavaaahhhbbbbvbb..', 'lllllllllHHHaaaaaaaaa', 'aaaaaaaaahhhbbbbbbbbb', 'avaaaaaaaHHHbbbbbbvbb', 'aaaaaaaaahhhbbbbbbbbb']}],
   ppal:{x:'#9aa08a', z:'#bfc4ac', X:'#6f7563', m:'#5f9a4a', a:'#d9823a', A:'#a85f28', k:'#2b1a10', r:'#c8442f'},
   props:[
     ['.xxxx.', 'xzzzzX', 'xzXXzX', 'xzXzzX', 'xzzzzX', 'xXzXzX', 'xzzzzX', 'xzXXzX', 'xzzXzX', 'xzzzzX', 'mxxxxm', 'XXXXXX'],
     ['.kkkkk.', '..aaA..', '.aaaaA.', 'akrkrkA', 'aaaaaaA', 'arrrrrA', '.aaaAA.', '..AAA..']
   ]},
  {id:'henge', name:'Stonehenge', desc:'Standing stones on Salisbury Plain, a few sheep and the famous English weather.',
   land:'hills', hills:['#a3c486', '#bbd69c', '#86b35f', '#9cc874'], ground:['#8fd14f', '#6abe30', '#4e9a2c'],
   tree:'oak', treeCols:['#4e8a3a', '#6cab4f', '#5a3a20', '#3a6b2c'], tent:['#4e8a4a', '#3a6f38'], flag:'#c8442f',
   flowers:['#fff6dc', '#ffd84a'], fall:'rain', tint:['#8a929a', 0.35],
   fpal:{s:'#b4b4aa', S:'#8c8c84'},
   far:[{x:-23, y:2, rows:['...sssssssss.........ssssssss.......', '...SSSSSSSSS.........SSSSSSSS.......', '....sS...sS..........sS...sS........',
     '....sS...sS....sS....sS...sS........', '....sS...sS....sS....sS...sS....sS..', 'sS..sS...sS....sS....sS...sS....sS..', 'sS..sS...sS....sS....sS...sS....sS..',
     'sS..sS...sS....sS....sS...sS....sS..', 'sS..sS...sS....sS....sS...sS....sS..', 'sS..sS...sS....sS....sS...sS....sS..', 'sS..sS...sS....sS....sS...sS....sS..',
     'sS..sS...sS....sS....sS...sS..ssssSS']}],
   ppal:{w:'#f4f1e8', W:'#cfc6b4', k:'#2b2b33', s:'#b4b4aa', S:'#8c8c84', m:'#6a9a4a'},
   props:[
     ['...wwww...', '.wwwwwwwkk', 'wwwwwwwwkk', 'wwwwwwwWk.', '.WWWWWWW..', '.k.k..k.k.'],
     ['..ss..', '.sssS.', '.ssSS.', 'sssSSS', 'ssmSSS', 'sssSSS', 'smsSSS', 'ssSSSS']
   ]},
  {id:'wall', name:'Great Wall', desc:'The wall runs along every ridge in sight. A stone lion guards the camp.',
   land:'ridges', hills:['#7fa878', '#9cc292', '#5f9a4a', '#77b05a'], wall:['#d2c09a', '#a8977a', '#6e6048'], ground:['#7fc84a', '#5fae3a', '#46902c'],
   tree:'pine', treeCols:['#2f6b3a', '#4a8a4a', '#5a3a20'], tent:['#c8442f', '#9e3326'], flag:'#ffd84a',
   flowers:['#ffd84a', '#ff6f6f'],
   ppal:{x:'#9a9488', z:'#c4beb0', X:'#6e6a60', k:'#3a3630', b:'#5a3a20', r:'#e04848', R:'#a02a2a', y:'#ffd84a', K:'#2b1a10'},
   props:[
     ['.xxxx....', 'xzxzxx...', 'xkzzkX...', 'xzzzzX...', '.xXXx....', 'xxxxxxx..', 'xzxxxxXx.', 'xzxxxxXX.', '.xXxxXX..', 'XXXXXXXXX', 'xxxxxxxxX'],
     ['bbbbbb.', 'b...K..', 'b..rrr.', 'b.rryrR', 'b.ryyrR', 'b.rrrRR', 'b..rRR.', 'b...K..', 'b......', 'b......', 'b......', 'bb.....']
   ]},
  {id:'forum', name:'Roman Forum', desc:'Temple columns, a triumphal arch and cypress trees. All roads lead here.',
   land:'hills', hills:['#a9b98a', '#c3cfa0', '#8aa85f', '#a0bf72'], ground:['#a7c95a', '#86b041', '#6a9133'],
   tree:'cypress', treeCols:['#2f5a32', '#4a7a45', '#5a3a20'], tent:['#c8442f', '#9e3326'], flag:'#ffd84a',
   flowers:['#e04848', '#fff6dc'],
   fpal:{m:'#e2dac6', M:'#bfb59c', k:'#8a806a'},
   far:[{x:14, y:2, rows:['.........mmmmmM.........', '......mmmmmmmmmmmM......', '...mmmmmmmmmmmmmmmmmM...', 'kkkkkkkkkkkkkkkkkkkkkkkk', '.mmmmmmmmmmmmmmmmmmmmmM.',
       '.MMMMMMMMMMMMMMMMMMMMMM.', '..mM..mM..mM..mM..mM.mM.', '..mM..mM..mM..mM..mM.mM.', '..mM..mM..mM..mM..mM.mM.', '..mM..mM..mM..mM..mM.mM.', '..mM..mM..mM..mM..mM.mM.',
       '..mM..mM..mM..mM..mM.mM.', '..mM..mM..mM..mM..mM.mM.', '.mmmmmmmmmmmmmmmmmmmmmM.', 'mmmmmmmmmmmmmmmmmmmmmmMM']},
     {x:-37, y:2, rows:['mmmmmmmmmmmmmmM', 'mkkkkkkkkkkkkkM', 'mmmmmmmmmmmmmmM', 'kkkkkkkkkkkkkkk', 'mmmmmm...mmmmmM', 'mmmmm.....mmmmM', 'mmmm.......mmmM',
       'mkmm.......mkmM', 'mmmm.......mmmM', 'mkmm.......mkmM', 'mmmm.......mmmM', 'mmmm.......mmmM', 'MMMM.......MMMM']}],
   ppal:{m:'#e8e0cc', M:'#bfb59c', k:'#7a7060'},
   props:[
     ['.m.M.', 'mmmMM', 'mmMmM', 'mMmMM', 'mmMmM', 'mMmMM', 'mmMmM', 'mMmMM', 'MMMMM', 'mmmmM'],
     ['..mmm..', '.mmmmM.', '.mkmkM.', '.mmmmM.', '..mmM..', '.mmmmM.', 'mmmmmMM', '..mMM..', '..mMM..', '.mmmMM.', 'mmmmMMM']
   ]},
  {id:'haunted', name:'Haunted Hill', desc:'Crooked gravestones, a grinning pumpkin and bats. Some things are better left buried.',
   land:'hills', hills:['#4a3f5e', '#5c4e72', '#2f2a3d', '#3d354f'], ground:['#6a7a4a', '#55643a', '#424e2e'],
   tree:'bare', treeCols:['#2a2230', '#3d3346', '#2a2230'], tent:['#6a4a8a', '#523a6c'], flag:'#ff8a2c',
   fall:'leaves', tint:['#3a2a4a', 0.45], bats:true, bird:'#1c1626',
   fpal:{k:'#2a2236', K:'#1d1828', y:'#ffd84a'},
   far:[{x:13, y:2, rows:['...K.............', '...K.............', '..KKK............', '.KKKKK......k....', '.kkykk......k....', '.kkkkk....KKKK...', '.kkkkk...KKKKKK..',
     '.kkkkk..KKKKKKKK.', '.kkkkkkKKKKKKKKKK', '.kkykkkkkkkkkkkk.', '.kkkkkkkykkkykkk.', '.kkkkkkkkkkkkkkk.', '.kkykkkkkkkkkkkk.', '.kkkkkkkkkkykkkk.', '.kkkkkkkkkkkkkkk.']}],
   ppal:{x:'#8a8696', z:'#aaa6b6', X:'#5e5a6a', m:'#5a6a3a', p:'#e07a2c', P:'#b05a1c', y:'#ffd84a', g:'#4e7a2c'},
   props:[
     ['.xxxxx.', 'xzzzzzX', 'xzzXzzX', 'xzXXXzX', 'xzzXzzX', 'xzzzzzX', 'xzXXXzX', 'xzzzzzX', 'mxxxxxm'],
     ['...g...', '.ppgpP.', 'pypppyP', 'ppppPPP', 'pyyyyyP', 'ppyPyPP', '.pPPPP.'],
     ['..x..', '.xxX.', 'xxxxX', '.xxX.', '..xX.', '..xX.', '..xX.', '.XXXX']
   ]},
  {id:'atlantis', name:'Atlantis', desc:'Columns of a sunken city rise from the sea. The gulls have seen everything.',
   land:'sea', hills:['#8fb08a', '#a8c8a0', '#e6cc90', '#f0dca8'], water:['#3f86b8', '#8fd0ea'], ground:['#ecd296', '#d6b475', '#b9965a'],
   soil:{0:['#c49a5c', '#a47c44', '#d8b27a']}, clouds:2,
   tree:'palm', treeCols:['#4e9a2c', '#6abe30', '#8a5a36', '#6b4024'], tent:['#4aa3df', '#2f7fb0'], flag:'#e04848', bird:'#f4f4f0',
   fpal:{m:'#d8d2c0', M:'#a8a290', w:'#cfeaf5'},
   far:[{x:13, y:10, rows:['mmmmmmmmmmmmmM.............', 'MMMMMMMMMMMMMM.............', 'mmmmM....mmmmM.............', '.mmM......mmM..............',
       '.mmM......mmM..............', '.mmM......mmM.......m......', '.mmM......mmM......mmM.....', '.mmM......mmM......mmM.....', '.mmM......mmM......mmM.....',
       '.mmM......mmM......mmM..mM.', '.mmM......mmM......mmM.mmM.', '.mmM......mmM......mmM.mmM.', 'wwwww....wwwww....wwwwwwwww']},
     {x:-62, y:10, rows:['mmmmM.....', '.mmM...m..', '.mmM..mmM.', '.mmM..mmM.', 'wwwww.wwww']}],
   ppal:{a:'#4a5058', A:'#2f343a', t:'#c96b3a', T:'#8e4424'},
   props:[
     ['..aaa..', '..a.A..', '..aaA..', 'aaaaaAA', '...aA..', '...aA..', 'a..aA.A', 'aa.aAAA', '.aaaAA.'],
     ['.T.T.', 'TtttT', '.ttt.', 'ttttT', 'tttTT', 'ttTTT', '.tTT.', '..T..']
   ]},
  // Spec 35: two seasonal camps, the default for a few days a year (defaultSite), and open all year like the rest
  {id:'easter', name:'Easter Meadow', desc:'Pastel hills, blossom on the trees and a basket of painted eggs. The rabbit says it found them.',
   land:'hills', hills:['#b5dd95', '#cdeeb0', '#8cc56a', '#a6d880'], ground:['#9be05a', '#74c43a', '#58a032'],
   tree:'sakura', treeCols:['#fbe3ee', '#ffffff', '#e8b4c8', '#5a3a20'], tent:['#ef9ab8', '#d77fa0'], flag:'#ffd84a',
   flowers:['#ffd84a', '#fff6dc', '#b9a0e8', '#ef7fa0'],
   ppal:{w:'#f6f2ea', W:'#cfc6b4', k:'#2b1a10', p:'#ef9ab0', u:'#7fc4f0', y:'#ffd84a', q:'#ef7fa0', b:'#c98d4c', B:'#7a5134'},
   props:[
     ['.w.w...', '.wpwp..', '.w.w...', '.www...', 'wkwwww.', 'pwwwwwW', '.wwwwwW', '.wWwwW.'],
     ['..u..y..q..', '.uwuywyqwq.', '.uuuyyyqqq.', 'BbbbbbbbbbB', '.bBbBbBbBb.', '.bbbbbbbbb.', '..BBBBBBB..']
   ]},
  {id:'lunar', name:'Lantern Festival', desc:'Red lanterns, plum blossom and a pagoda on the hill. Firecrackers scare off the bad luck.',
   land:'hills', hills:['#a9b98a', '#c3cfa0', '#8aa85f', '#a0bf72'], ground:['#a7c95a', '#86b041', '#6a9133'],
   tree:'sakura', treeCols:['#e86a8a', '#ffb0c4', '#b04a6a', '#4a2e22'], tent:['#c8442f', '#9e3326'], flag:'#ffd84a', fall:'petals',
   flowers:['#e04848', '#ffd84a'],
   fpal:{a:'#8f7a8c', b:'#c4a4a0', c:'#7a5a62'},
   far:[{x:15, y:2, rows:['.......a.......', '.......a.......', '....aaaaaaa....', '...a.aaaaa.a...', '.....bbbbb.....', '.....bcbcb.....', '..aaaaaaaaaaa..', '.a.aaaaaaaaa.a.',
     '....bbbbbbb....', '....bcbbbcb....', '....bbbbbbb....', 'aaaaaaaaaaaaaaa', '.aaaaaaaaaaaaa.', '...bbbbbbbbb...', '...bcbbcbbcb...', '...bbbbbbbbb...', '...bbbbbbbbb...']}],
   ppal:{b:'#5a3a20', K:'#2b1a10', r:'#e04848', R:'#a02a2a', y:'#ffd84a', g:'#7a9a3a'},
   props:[
     ['bbbbbb.', 'b...K..', 'b..rrr.', 'b.rryrR', 'b.ryyrR', 'b.rrrRR', 'b..rRR.', 'b...K..', 'b......', 'b......', 'b......', 'bb.....'],
     ['g.....', 'gggg..', 'g..K..', 'g.rr..', 'g.rR..', 'g..rr.', 'g..rR.', 'g.rr..', 'g.rR..', 'g..y..', 'g.....', 'gg....']
   ]}
];
// Trees added in Spec 27, drawn from the site's treeCols: a leaves (or bare wood), b light, c trunk, d shade
const TREES = {
  kapok:   ['...bbbbb...', '.bbabbbabb.', 'aaaaaaaaaaa', '.ddaddddad.', '....dcd....', '.....c.....', '.....c.....', '....cc.....', '.....c.....', '.....c.....', '.....c.....', '....ccc....'],
  oak:     ['..bbbaa..', '.bbbaaaa.', 'bbaaaaaad', 'baaaaaadd', 'aaaaaaddd', '.adaaddd.', '...dcd...', '....c....', '....cc...', '....c....', '...ccc...'],
  cypress: ['.a.', '.a.', 'baa', 'baa', 'baa', 'baa', 'baa', 'baa', 'baa', 'baa', '.a.', '.c.'],
  bare:    ['a.......a', '.a..a..a.', '..a.a.a..', 'a..aaa..a', '.a..a..a.', '..a.aaa..', '...aa....', '....a....', '....ab...', '....ab...', '...aab...']
};
function siteById(id){ return SITES.find(s => s.id === id) || SITES[0]; }

/* 9-slice pixel frames for CSS border-image */
function frameURL(n, rings, fill){
  // grid (2n+1)^2, ring d = distance to edge; ring entries are [topLeftColor, bottomRightColor]
  const S = 2*n + 1; let r = '';
  for (let y=0;y<S;y++) for (let x=0;x<S;x++){
    const d = Math.min(x, y, S-1-x, S-1-y);
    if (d === 0 && (x===0||x===S-1) && (y===0||y===S-1)) continue; // notched corner
    let col;
    if (d >= n) col = fill;
    else { const ring = rings[d]; const tl = (y===d) ? true : (y===S-1-d) ? false : (x===d); col = tl ? ring[0] : ring[1]; }
    r += '<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="'+col+'"/>';
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+S+'" height="'+S+'" viewBox="0 0 '+S+' '+S+'" shape-rendering="crispEdges">'+r+'</svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
function installFrames(){
  const root = document.documentElement.style;
  const O = '#3b1d0c';
  root.setProperty('--f-parch', frameURL(4, [[O,O],['#e09a58','#8a4a1c'],['#b4692c','#b4692c'],['#fff4d6','#e2c186']], '#f7e4b5'));
  root.setProperty('--f-wood',  frameURL(4, [[O,O],['#c98544','#5e3114'],['#8a4c1f','#8a4c1f'],['#4a2511','#4a2511']], '#2a1a10'));
  root.setProperty('--f-gold',  frameURL(4, [[O,O],['#ffe28f','#a85e08'],['#f6b627','#f6b627'],['#ffd35f','#e3971c']], '#f6b627'));
  root.setProperty('--f-woodbtn', frameURL(4, [[O,O],['#d58a43','#4f2710'],['#9a5524','#9a5524'],['#b06a33','#844419']], '#9a5524'));
  root.setProperty('--f-inset', frameURL(3, [['#5a3a20','#5a3a20'],['#b98d55','#f3dcae'],['#fff7df','#fff7df']], '#fff7df'));
  // background dirt tile
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d');
  const rnd = mulberry32(77); g.fillStyle = '#3a2414'; g.fillRect(0,0,32,32);
  for (let i=0;i<70;i++){ g.fillStyle = rnd()<0.5 ? '#432a18' : '#311d10'; g.fillRect(Math.floor(rnd()*32), Math.floor(rnd()*32), 1, 1); }
  for (let i=0;i<4;i++){ const x = Math.floor(rnd()*30), y = Math.floor(rnd()*31); g.fillStyle = '#4f3423'; g.fillRect(x,y,2,1); g.fillStyle='#2a180c'; g.fillRect(x,y+1,2,1); }
  try{ root.setProperty('--bgtile', 'url("' + c.toDataURL() + '")'); }catch(e){}
}

/* 3x5 pixel font for the scene */
const FONT = {
A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',
G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',
M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',
S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',
Y:'101101010010010',Z:'111001010100111','0':'111101101101111','1':'010110010010111','2':'110001010100111','3':'110001010001110',
'4':'101101111001001','5':'111100110001110','6':'011100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001110',
'-':'000000111000000','.':'000000000000010',':':'000010000010000','/':'001001010100100','+':'000010111010000',' ':'000000000000000',
'!':'010010010000010'
};
function textW(s, z){ z = z || 1; return (String(s).length*4 - 1) * z; }
function drawText(g, s, x, y, color, shadow, z){
  s = String(s).toUpperCase(); z = z || 1; x = Math.round(x); y = Math.round(y);
  const pass = (col, oy) => { g.fillStyle = col; for (let k=0;k<s.length;k++){ const f = FONT[s[k]] || FONT[' ']; for (let i=0;i<15;i++) if (f[i]==='1') g.fillRect(x + (k*4 + i%3)*z, y + oy + (i/3|0)*z, z, z); } };
  if (shadow) pass(shadow, z);
  pass(color, 0);
}

/* =========================================================
   TEXT NORMALISATION & MATCHING
   ========================================================= */
const STOP = new Set(['the','of','a','an','and','at','in','on','battle','battles','siege','sieges','operation','dynasty','period','era',
  'revolution','revolutions','crusade','crusades','king','queen','emperor','empress','tsar','czar','tsarina','tsaritsa','sultan',
  'pharaoh','president','sir','pope','prince','princess','lord','lady','hms','rms','uss','ss','ms','mv','sms','hmhs','ps','dr',
  'captain','capt','mr','mrs','general','admiral']);
const NUMW = {first:'1',second:'2',third:'3',fourth:'4',fifth:'5',sixth:'6',seventh:'7',eighth:'8',ninth:'9',tenth:'10',eleventh:'11',twelfth:'12',thirteenth:'13',fourteenth:'14',fifteenth:'15'};
const ROMAN_RE = /^(x{0,3})(ix|iv|v?i{0,3})$/;
function romanToInt(s){ const v = {i:1,v:5,x:10}; let n = 0; for (let i=0;i<s.length;i++){ const a = v[s[i]], b = v[s[i+1]] || 0; n += a < b ? -a : a; } return n; }
function normalize(str){
  let s = String(str || '').toLowerCase();
  s = s.replace(/[øØ]/g,'o').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/ß/g,'ss').replace(/[ðđ]/g,'d').replace(/þ/g,'th').replace(/ł/g,'l').replace(/ı/g,'i');
  s = s.normalize('NFD').replace(/[̀-ͯ]/g,'');
  s = s.replace(/[’'`ʻʼ‘]/g,'');
  s = s.replace(/[^a-z0-9]+/g,' ').trim();
  // words: the remaining words; ofs[i]: "of"/"at"/"in"/"on"/"and" stood right before words[i] ("Arch of Constantine");
  // numAt[j]: how many words came before nums[j] (0 = a leading ordinal, as in "Second Battle of …")
  const words = [], nums = [], ofs = [], numAt = [];
  let gap = false;
  for (let t of s.split(' ')){
    if (!t) continue;
    if (NUMW[t]) t = NUMW[t];
    const m = t.match(/^(\d+)(st|nd|rd|th)$/);
    if (m) t = m[1];
    else if (/^[ivx]+$/.test(t) && ROMAN_RE.test(t)) t = String(romanToInt(t));
    if (STOP.has(t)){ if (PREP.has(t)) gap = true; continue; }
    if (/^\d+$/.test(t)){ nums.push(t); numAt.push(words.length); }
    else { words.push(t); ofs.push(gap); gap = false; }
  }
  const letters = words.join('');
  const digits = nums.join(',');
  // bag: the same words in any order ("Bucket War" = "War of the Bucket")
  return {letters, digits, key: letters + '#' + digits, words, ofs, nums, numAt, bag: words.slice().sort().join(' ') + '#' + digits};
}
const PREP = new Set(['of', 'at', 'in', 'on', 'and']);
// Edit distance where swapping two neighbouring letters ("Zues") counts as one typo, not two.
function lev(a, b, max){
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let pp = new Array(lb+1).fill(0), prev = new Array(lb+1), cur = new Array(lb+1);
  for (let j=0;j<=lb;j++) prev[j] = j;
  for (let i=1;i<=la;i++){
    cur[0] = i; let best = cur[0];
    for (let j=1;j<=lb;j++){
      const cost = a.charCodeAt(i-1) === b.charCodeAt(j-1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + cost);
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) cur[j] = Math.min(cur[j], pp[j-2] + 1);
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    const t = pp; pp = prev; prev = cur; cur = t;
  }
  return prev[lb];
}
// Typos allowed by length. Short names get one: many short names differ by two letters (Kubaba/Zababa, Phoebus/Phobos).
function allowed(n){ return n <= 3 ? 0 : n <= 7 ? 1 : n <= 11 ? 2 : 3; }
// A typo rarely changes the first sound, so a fuzzy match must start alike. Letters that spell the same
// sound at the start of a name count as equal (Kronos/Cronus, Xerxes/Zerxes, Aeschylus/Eschylus).
const HEAD = {c:'k', q:'k', z:'s', x:'s', y:'i', j:'i', w:'v', u:'v', e:'a', o:'a', f:'p'};
function head(s){ return HEAD[s[0]] || s[0]; }

function buildPrompts(){
  return PROMPT_DATA.map(p => {
    const answers = [];
    p.list.trim().split('\n').forEach(line => {
      line = line.trim(); if (!line) return;
      const parts = line.split('|');
      const disp = parts[1].trim(); let wk = (parts[2] && parts[2].trim()) || disp;
      if (wk === '*') wk = p.wf ? p.wf.replace('{}', disp) : disp;
      // group: a named series ("Punic Wars"), so "Third Punic War" may match it despite the extra number
      // dw, dn: the display's words and numbers ("Battle of Lissa (1866)", "Gordian III");
      // solo: a one-word name ("Hadrian", "Theodosius I"), not "Battle of the Sound"
      const dn = normalize(disp);
      const a = {tier: +parts[0], display: disp, wiki: wk, keys: [], group: /\b(wars|battles)\b/i.test(disp), dw: dn.words,
        dn: dn.nums, solo: dn.words.length === 1 && !/\b(of|the|at|in|on)\b/i.test(disp)};
      const seen = new Set();
      [a.display].concat(parts[3] ? parts[3].split(';') : []).forEach(sv => {
        const n = normalize(sv); if (!n.letters && !n.digits) return;
        if (seen.has(n.key)) return; seen.add(n.key); a.keys.push(n);
      });
      answers.push(a);
    });
    const nopeList = [];
    Object.keys(p.nope || {}).forEach(k => k.split('|').forEach(sv => { const n = normalize(sv); if (n.letters || n.digits) nopeList.push({n, msg: p.nope[k]}); }));
    const ambMap = {};
    Object.keys(p.amb || {}).forEach(k => k.split('|').forEach(sv => { const n = normalize(sv); ambMap[n.key] = p.amb[k]; }));
    // names: one-word keys → their answers ("nero" → Nero), to spot a second answer inside one input
    const names = new Map();
    answers.forEach(a => a.keys.forEach(k => { if (k.words.length === 1){ if (!names.has(k.words[0])) names.set(k.words[0], new Set()); names.get(k.words[0]).add(a); } }));
    return {id:p.id, cat:p.cat, q:p.q, hint:p.hint || '', answers, nopeList, ambMap, names};
  });
}

function matchAnswer(p, input){
  const n = normalize(input);
  if (!n.letters && !n.digits) return {type:'amb', msg:'Be a little more specific!'};
  if (p.ambMap[n.key]) return {type:'amb', msg:p.ambMap[n.key]};
  // 1. exact valid
  for (const a of p.answers) for (const k of a.keys) if (k.key === n.key) return {type:'ok', answer:a};
  // 2. exact nope
  for (const e of p.nopeList) if (e.n.key === n.key) return {type:'nope', msg:e.msg};
  // 2b. a name the game knows from another prompt: the same thing (same article) counts, anything else is not
  //     "corrected" into this prompt's answers below (Gorgias is not Gordian III, Apollo 14 is not Apollo)
  const known = KNOWN.get(n.key);
  if (known){ const a = p.answers.find(x => known.has(x.wiki)); if (a) return {type:'ok', answer:a}; }
  // 3. fuzzy valid; then once more without misspelt little words ("Battle og Midway", "Batle of the Nile")
  if (n.letters && !known){
    const lo = loosen(n), lk = lo && KNOWN.get(lo.key);
    const best = fuzzyFind(p, n) || (lo && (lk ? p.answers.find(x => lk.has(x.wiki)) : fuzzyFind(p, lo)));
    if (best) return {type:'ok', answer:best, fuzzy:true};
  }
  // 4. fuzzy nope
  if (n.letters){
    for (const e of p.nopeList){
      if (e.n.digits !== n.digits || !e.n.letters) continue;
      const max = Math.min(1, allowed(Math.min(e.n.letters.length, n.letters.length)));
      if (max && lev(n.letters, e.n.letters, max) <= max) return {type:'nope', msg:e.msg};
    }
  }
  // 5. a known name inside a longer answer, as whole words only:
  //    - the name first, extra words after ("hadrian the roman one", "Richard I of England")
  //    - a one-word name last, first names or initials before ("Charles Robert Darwin", "N. Tesla"),
  //      but not "X of Y" ("Arch of Constantine", "Fall of Paris")
  //    - initials for the first names ("R. Strauss" is Richard, not Johann)
  //    Words in front of a longer name make it something else ("Muscovite Civil War", "Mexican War of
  //    Independence"), so they don't count. A leading ordinal does too ("Second Battle of the Philippine Sea",
  //    "First Barons' War"), except for a named series ("Third Punic War"), and so does another year than the
  //    answer's ("Battle of Lissa (1811)"). Other numbers after a word are fine ("Frederick II the Great").
  if (n.letters.length >= 6 && !known){
    const W = n.words;
    let best = null, bestLen = 0;
    let s0 = 0; while (s0 < W.length - 1 && nearStop(W[s0])) s0++;          // "Batle of Midway"
    let s1 = s0; while (s1 < W.length - 1 && W[s1].length === 1) s1++;      // "P. Scipio Africanus"
    const same = (w, x) => w === x || w + 's' === x || w === x + 's';       // "Anglo-Ashanti War" ~ "… Wars"
    for (const a of p.answers) for (const k of a.keys){
      const kw = k.words;
      if (k.letters.length < 5 || k.letters.length <= bestLen || !kw.length) continue;
      const kd = k.digits ? k.digits.split(',') : [];
      if (kd.some(d => n.nums.indexOf(d) === -1)) continue;
      if (n.nums.some((d, j) => kd.indexOf(d) === -1 && (n.numAt[j] === 0 && d.length < 3 && !a.group || a.dn.length && a.dn.indexOf(d) === -1))) continue;
      // a one-word name followed by a different kind of event: "American Indian Wars" is not the American Revolution
      if (kw.length === 1 && W.some(w => w !== kw[0] && EVENT.has(w))) continue;
      const first = kw.length <= W.length - s1 && kw.every((w, i) => same(w, W[s1 + i]));
      // a name at the end only when it IS the answer's surname ("Charles Robert Darwin") or whole one-word name
      // ("Marcus Ulpius Trajan", "Roman emperor Hadrian"); not "Albemarle Sound", "Code of Ur-Nammu", and not
      // after another answer's name ("Ra-Horus", "Hermes and Apollo", "Publius Aelius Hadrianus Augustus")
      const sur = (a.dw.length > 1 ? a.dw[a.dw.length - 1] === kw[0] && !n.ofs[W.length - 1] : a.solo && !n.ofs.some(Boolean)) &&
        !W.slice(s0, -1).some(w => otherName(p, w, a));
      const last = sur && kw.length === 1 && W.length - s0 > 1 && W[W.length - 1] === kw[0];
      const inits = kw.length === W.length - s0 && kw.length > 1 && kw.every((w, i) => i === kw.length - 1 ? w === W[s0 + i] : (W[s0 + i] === w || W[s0 + i] === w[0]));
      if (first || last || inits){ best = a; bestLen = k.letters.length; }
    }
    if (best) return {type:'ok', answer:best, fuzzy:true};
  }
  return {type:'none'};
}
// Closest answer within the allowed typos. Digits must match exactly, and the name must start with the same sound;
// only a long name (8+ letters) may have its one typo in the first letter ("Battle of rafalgar").
function fuzzyFind(p, n){
  let best = null, bestD = 99, bestLen = 0;
  for (const a of p.answers) for (const k of a.keys){
    if (k.key === n.key || (k.words.length > 1 && k.bag === n.bag)) return a;   // exact (loosened input), or words reordered
    if (k.digits !== n.digits || !k.letters) continue;
    // the answer's length decides ("Betoven" for Beethoven); three letters or fewer must be exact ("Abu" is not Apsu)
    const len = n.letters.length <= 3 ? 0 : k.letters.length;
    const max = head(k.letters) === head(n.letters) ? allowed(len) : len >= 8 ? 1 : 0;
    if (!max) continue;
    // several words: a typo may bend each word but not swap one for another ("Thirteen Years' War" ≠ "Thirty …")
    if (k.words.length > 1 && k.words.length === n.words.length &&
        k.words.some((w, i) => { const x = n.words[i], m = Math.min(w.length, x.length) >= 7 ? 2 : 1; return w.length < 3 ? w !== x : lev(w, x, m) > m; })) continue;
    const d = lev(n.letters, k.letters, max);
    if (d === 1 && len <= 7 && !typoLike(n.letters, k.letters, len)) continue;
    if (d <= max && (d < bestD || (d === bestD && k.letters.length > bestLen))){ best = a; bestD = d; bestLen = k.letters.length; }
  }
  return best;
}
// One changed letter in a short name is a typo only if it hit a neighbouring key, swapped a vowel ("Zeis") or a
// letter for one that sounds the same ("Okeanus", "Titvs"); in four letters not a neighbouring key. Otherwise it is usually
// another name: Anzu/Abzu, Logi/Loki, Horme/Horae. Swapped, dropped and doubled letters always pass.
const KEYROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], VOWEL = /[aeiouy]/;
const SOUND = new Set(['ck', 'kc', 'kq', 'qk', 'cq', 'qc', 'sz', 'zs', 'iy', 'yi', 'uv', 'vu', 'vw', 'wv', 'uw', 'wu']);
function keyNear(x, y){
  const r1 = KEYROWS.findIndex(r => r.includes(x)), r2 = KEYROWS.findIndex(r => r.includes(y));
  if (r1 < 0 || r2 < 0 || Math.abs(r1 - r2) > 1) return false;
  const c1 = KEYROWS[r1].indexOf(x), c2 = KEYROWS[r2].indexOf(y);
  return r1 === r2 ? Math.abs(c1 - c2) === 1 : r2 > r1 ? (c2 === c1 || c2 === c1 - 1) : (c1 === c2 || c1 === c2 - 1);
}
function typoLike(a, b, len){
  if (a.length !== b.length) return true;
  let i = 0; while (a[i] === b[i]) i++;
  if (a[i + 1] !== b[i + 1]) return true;   // two neighbouring letters swapped
  const x = a[i], y = b[i];
  return VOWEL.test(x) && VOWEL.test(y) || SOUND.has(x + y) || len > 4 && keyNear(x, y);
}
// w is (or starts with, as Latin "Hadrianus") the one-word name of another answer than a
function otherName(p, w, a){
  for (let L = w.length; L >= Math.min(5, w.length); L--){ const s = p.names.get(w.slice(0, L)); if (s && !s.has(a)) return true; }
  return false;
}
const EVENT = new Set(['war', 'wars', 'rebellion', 'revolt', 'uprising', 'rising', 'conquest', 'invasion', 'mutiny', 'massacre', 'treaty', 'campaign']);
// a misspelt stop word: a long one ("batle", "seige", "emporer") or of/the/and ("og", "te", "tje", "amd")
const LONGSTOP = [...STOP].filter(w => w.length >= 5), SHORTSTOP = ['of', 'the', 'and'];
function nearStop(w){ return w === 'o' || w === 'f' || (w.length >= 4 ? LONGSTOP : w.length >= 2 ? SHORTSTOP : []).some(s => lev(w, s, 1) <= 1); }
// the input without misspelt stop words, or null when there are none to drop
function loosen(n){
  const words = n.words.filter(w => !nearStop(w));
  if (!words.length || words.length === n.words.length) return null;
  const letters = words.join('');
  return {letters, digits: n.digits, key: letters + '#' + n.digits, words, bag: words.slice().sort().join(' ') + '#' + n.digits};
}

const PROMPTS = buildPrompts();
// Every name the game knows, across all prompts → the articles it can mean.
const KNOWN = new Map();
for (const p of PROMPTS) for (const a of p.answers) for (const k of a.keys){ if (!KNOWN.has(k.key)) KNOWN.set(k.key, new Set()); KNOWN.get(k.key).add(a.wiki); }
function tierOf(a){ return a.liveTier || a.tier; }

function pickRound(seed){
  const rnd = mulberry32(hashStr(seed));
  const idx = shuffle(PROMPTS.map((_, i) => i), rnd);
  const out = [], cats = {};
  for (const i of idx){
    const p = PROMPTS[i];
    if ((cats[p.cat] || 0) >= 2) continue;
    cats[p.cat] = (cats[p.cat] || 0) + 1; out.push(p);
    if (out.length === ROUND_SIZE) break;
  }
  return out;
}

/* Practice is always the same seven prompts, and they never appear in a daily dig, so practice can't spoil anything. */
const PRACTICE_IDS = ['uspres', 'greekgods', 'inv2', 'castles', 'pirates', 'ww2', 'explorers'];
function practicePrompts(){ return PRACTICE_IDS.map(id => PROMPTS.find(p => p.id === id)).filter(Boolean); }

/* Daily rotation: the frozen seasons in ROTATION (data script) are played back to back, seven ids per dig.
   A dig only depends on the ids before it, so appending to the last season never moves a published dig.
   When the frozen seasons run out, the next season is generated from seed 'dugup-order-v<season>'
   (freeze it with `node tools/check.mjs --freeze-season` so new prompts can't reshuffle it). */
const PROMPT_BY_ID = {};
PROMPTS.forEach(p => { PROMPT_BY_ID[p.id] = p; });
// One category-spread order of every non-practice prompt (the algorithm season 1 was made with).
function seasonOrder(seed){
  const rnd = mulberry32(hashStr(seed));
  const byCat = {};
  PROMPTS.forEach(p => { if (!PRACTICE_IDS.includes(p.id)) (byCat[p.cat] = byCat[p.cat] || []).push(p.id); });
  const items = [];
  Object.keys(byCat).sort().forEach(c => {
    const arr = shuffle(byCat[c].slice(), rnd), off = rnd();
    arr.forEach((id, j) => items.push({id, pos: (j + off) / arr.length, tie: rnd()}));
  });
  items.sort((a, b) => a.pos - b.pos || a.tie - b.tie);
  return items.map(x => x.id);
}
const FROZEN_SEASONS = (typeof ROTATION !== 'undefined' && Array.isArray(ROTATION)) ? ROTATION.length : 0;
// Unknown or practice ids are skipped so a data mistake can't crash the page (tools/check.mjs reports them).
const STREAM = [].concat.apply([], FROZEN_SEASONS ? ROTATION : []).filter(id => PROMPT_BY_ID[id] && !PRACTICE_IDS.includes(id));
const SEASON_START = [0];
(FROZEN_SEASONS ? ROTATION : []).forEach(s => SEASON_START.push(SEASON_START[SEASON_START.length - 1] + s.filter(id => PROMPT_BY_ID[id] && !PRACTICE_IDS.includes(id)).length));
// Next season after the stream so far; nothing from the last two digs comes back in the first two digs of the new one.
function generateSeason(s){
  const order = seasonOrder('dugup-order-v' + s), W = ROUND_SIZE * 2, recent = STREAM.slice(-W);
  const head = order.filter(id => !recent.includes(id)).slice(0, W);
  return head.concat(order.filter(id => !head.includes(id)));
}
function extendStream(pos){
  while (pos >= STREAM.length){
    const next = generateSeason(SEASON_START.length);
    if (!next.length) break;
    next.forEach(id => STREAM.push(id));
    SEASON_START.push(STREAM.length);
  }
}
function seasonIds(s){ // ids of season s (1-based), generating it if needed
  while (SEASON_START.length <= s) extendStream(STREAM.length);
  return STREAM.slice(SEASON_START[s - 1], SEASON_START[s]);
}
function dailyPrompts(n){
  const start = (Math.max(1, n) - 1) * ROUND_SIZE, out = [];
  extendStream(start + ROUND_SIZE - 1);
  for (let k = 0; k < ROUND_SIZE; k++) out.push(PROMPT_BY_ID[STREAM[start + k]]);
  return out;
}
function dateKeyAgo(k){ const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - k); return dateKey(d); }

/* =========================================================
   RARITY — tiers and Wikipedia page views, precomputed monthly by tools/rarity.mjs into js/data/rarity.js
   (Feature Spec 05). The game never calls Wikipedia; answers missing from RARITY keep their PROMPT_DATA tier.
   ========================================================= */
const RARITY_DATA = (typeof RARITY !== 'undefined' && RARITY && RARITY.p) ? RARITY : null;
const RARITY_MONTH = (function(){
  const m = RARITY_DATA && /^(\d{4})-(\d{2})/.exec(RARITY_DATA.updated || '');
  return m ? ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m[2] - 1] + ' ' + m[1] : '';
})();
(function applyRarity(){
  if (!RARITY_DATA) return;
  PROMPTS.forEach(p => {
    const r = RARITY_DATA.p[p.id];
    if (r) p.answers.forEach(a => {
      const e = r[a.display];
      if (e && e[0] >= 1 && e[0] <= 6){ a.liveTier = e[0]; a.views = e[1] || 0; }
    });
  });
})();
/* Reveal summaries (Feature Spec 06): one or two sentences from Wikipedia for rare finds, precomputed by
   tools/summaries.mjs into js/data/summaries.js. That file loads async, so until it has arrived there is no summary. */
const SUMMARY_MIN_TIER = 4;
function summaryFor(p, a){
  if (!a || tierOf(a) < SUMMARY_MIN_TIER) return '';
  const S = (typeof SUMMARIES !== 'undefined' && SUMMARIES && SUMMARIES.p) ? SUMMARIES.p : null;
  const t = S && S[p.id] && S[p.id][a.display];
  return typeof t === 'string' ? t : '';
}
function updateBadge(){
  const b = $('dataBadge');
  if (RARITY_DATA){ b.textContent = '● Rarity from Wikipedia · ' + RARITY_MONTH; b.classList.add('live'); b.title = 'Rarity is ranked from Wikipedia page views over 60 days, updated monthly (last: ' + RARITY_MONTH + ').'; }
  else { b.textContent = 'Rarity estimated'; b.classList.remove('live'); b.title = 'Built-in rarity estimates are used.'; }
}


/* =========================================================
   SOUND — everything is synthesised with Web Audio (no files)
   ========================================================= */
const Sound = (function(){
  let ac = null, master = null, bus = null, noiseBuf = null;
  let muted = !!store.get('dugup:muted', false);
  const VOL = 0.8;

  function init(){
    if (ac){ if (ac.state === 'suspended') ac.resume().catch(() => {}); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try{
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
      master = ac.createGain(); master.gain.value = muted ? 0 : VOL;
      master.connect(comp); comp.connect(ac.destination);
      // little echo for the chimes and jingles
      const delay = ac.createDelay(0.5); delay.delayTime.value = 0.13;
      const fb = ac.createGain(); fb.gain.value = 0.28;
      const wet = ac.createGain(); wet.gain.value = 0.22;
      bus = ac.createGain();
      bus.connect(master); bus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate), ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = Math.random()*2 - 1;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      return true;
    }catch(e){ ac = null; return false; }
  }
  const ready = () => !!ac && !muted && ac.state === 'running';
  const N = m => 440 * Math.pow(2, (m - 69) / 12);

  function env(g, t0, a, peak, dur){
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function tone(o){
    const t0 = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator(); osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + (o.glide || o.dur));
    if (o.vib){
      const lfo = ac.createOscillator(), lg = ac.createGain();
      lfo.frequency.value = o.vib; lg.gain.value = o.f * 0.012;
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + o.dur + 0.05);
    }
    const g = ac.createGain(); env(g, t0, o.a || 0.005, o.vol || 0.2, o.dur);
    osc.connect(g); g.connect(o.dest || master);
    osc.start(t0); osc.stop(t0 + o.dur + 0.05);
  }
  function noise(o){
    const t0 = ac.currentTime + (o.at || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const fl = ac.createBiquadFilter(); fl.type = o.type || 'lowpass';
    fl.frequency.setValueAtTime(o.f || 1000, t0);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t0 + o.dur);
    fl.Q.value = o.q || 0.8;
    const g = ac.createGain(); env(g, t0, o.a || 0.003, o.vol || 0.3, o.dur);
    src.connect(fl); fl.connect(g); g.connect(o.dest || master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + o.dur + 0.05);
  }
  function sparkle(at, n, vol){
    const pent = [84, 86, 88, 91, 93, 96, 98, 100];
    for (let i=0;i<n;i++) tone({type:'sine', f:N(pent[Math.floor(Math.random()*pent.length)]), at: at + i*0.055 + Math.random()*0.02, dur:0.13, vol: vol || 0.05, dest:bus});
  }
  const safe = fn => function(){ if (!ready()) return; try{ fn.apply(null, arguments); }catch(e){ if (window.__dugupDebug) console.error('sound error', e && e.message); } };

  const api = {
    init,
    state: () => ac ? ac.state : 'none',
    isMuted: () => muted,
    setMuted(m){
      muted = !!m; store.set('dugup:muted', muted);
      if (ac && master){ const t = ac.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(muted ? 0 : VOL, t, 0.02); }
    },
    // shovel bites into the ground — lower and crunchier the deeper you are
    dig: safe(function(depthM){
      const k = 1 - Math.min(0.35, (depthM || 0) / 2000), r = 0.9 + Math.random()*0.2;
      tone({type:'sine', f:150*k*r, f2:46*k, dur:0.15, vol:0.6, a:0.002});
      noise({type:'lowpass', f:1500*r, f2:280, dur:0.14, vol:0.55, q:0.7});
      noise({type:'bandpass', f:3200*r, dur:0.05, vol:0.16, q:1.2});
      noise({type:'bandpass', f:900*r, f2:480, at:0.05, dur:0.1, vol:0.12, q:2});
    }),
    toss: safe(function(){
      noise({type:'bandpass', f:500, f2:1700, dur:0.15, vol:0.06, q:1.4});
      noise({type:'lowpass', at:0.16, f:1100, f2:350, dur:0.12, vol:0.09});
    }),
    clonk: safe(function(){
      tone({type:'square', f:262, dur:0.07, vol:0.15});
      tone({type:'square', f:277, dur:0.07, vol:0.12});
      tone({type:'triangle', f:1250, f2:880, dur:0.38, vol:0.24, a:0.001});
      tone({type:'sine', f:2490, f2:2200, dur:0.26, vol:0.07});
      noise({type:'highpass', f:2600, dur:0.06, vol:0.32});
      tone({type:'triangle', f:N(55), f2:N(47), at:0.34, dur:0.34, vol:0.2});
    }),
    find: safe(function(tier){
      if (tier === 1){
        tone({type:'triangle', f:N(76), dur:0.12, vol:0.24, dest:bus});
        tone({type:'triangle', f:N(79), at:0.08, dur:0.2, vol:0.24, dest:bus});
      } else if (tier === 2){
        [N(84), N(88)].forEach((f, i) => {
          tone({type:'triangle', f, at:i*0.09, dur:0.18, vol:0.2, dest:bus});
          tone({type:'sine', f:f*2.01, at:i*0.09, dur:0.1, vol:0.06, dest:bus});
        });
        noise({type:'highpass', f:5000, dur:0.03, vol:0.12});
      } else if (tier === 3){
        tone({type:'square', f:N(83), dur:0.08, vol:0.13, dest:bus});
        tone({type:'square', f:N(88), at:0.075, dur:0.5, vol:0.13, a:0.002, dest:bus});
        tone({type:'triangle', f:N(88), at:0.075, dur:0.5, vol:0.12, dest:bus});
      } else if (tier === 4){
        [72, 76, 79, 84].forEach((m, i) => tone({type: i%2 ? 'triangle' : 'square', f:N(m), at:i*0.065, dur: i === 3 ? 0.65 : 0.14, vol: i === 3 ? 0.14 : 0.11, dest:bus}));
        tone({type:'triangle', f:N(96), at:0.26, dur:0.55, vol:0.06, vib:7, dest:bus});
        sparkle(0.25, 5);
      } else if (tier === 5){
        noise({type:'bandpass', f:2400, f2:700, dur:0.3, vol:0.08, q:1.2});
        [74, 78, 81, 86, 90].forEach((m, i) => tone({type:'triangle', f:N(m), at:0.05 + i*0.06, dur: i === 4 ? 0.75 : 0.16, vol:0.13, dest:bus}));
        tone({type:'square', f:N(86), at:0.35, dur:0.6, vol:0.05, vib:6, dest:bus});
        sparkle(0.3, 8);
      } else if (tier === 6){
        tone({type:'sine', f:90, f2:38, dur:0.55, vol:0.45});
        [[67,0,0.1],[72,0.1,0.1],[76,0.2,0.1],[79,0.3,0.2],[76,0.5,0.1],[79,0.6,0.1]].forEach(([m, at, d]) => {
          tone({type:'square', f:N(m), at, dur:d + 0.05, vol:0.11, dest:bus});
          tone({type:'triangle', f:N(m - 12), at, dur:d + 0.05, vol:0.12, dest:bus});
        });
        [72, 76, 79, 84].forEach(m => tone({type: m === 84 ? 'square' : 'triangle', f:N(m), at:0.72, dur:1.1, vol: m === 84 ? 0.08 : 0.1, vib:5.5, dest:bus}));
        tone({type:'triangle', f:N(48), at:0.72, dur:1.1, vol:0.16, dest:bus});
        sparkle(0.75, 14, 0.055);
      }
    }),
    tick: safe(function(urgent){
      tone({type:'square', f: urgent ? 1560 : 1120, dur:0.03, vol: urgent ? 0.075 : 0.055});
      noise({type:'highpass', f:4200, dur:0.015, vol:0.05});
    }),
    timeout: safe(function(){
      tone({type:'square', f:N(69), f2:N(65), dur:0.22, vol:0.1, vib:9});
      tone({type:'square', f:N(64), f2:N(57), at:0.22, dur:0.42, vol:0.1, vib:9});
    }),
    click: safe(function(){
      tone({type:'triangle', f:640, f2:430, dur:0.06, vol:0.15});
      noise({type:'bandpass', f:2000, dur:0.02, vol:0.06});
    }),
    key: safe(function(){
      noise({type:'bandpass', f:3300 + Math.random()*900, dur:0.014, vol:0.035, q:3});
    }),
    amb: safe(function(){
      tone({type:'square', f:N(67), dur:0.08, vol:0.07});
      tone({type:'square', f:N(72), at:0.09, dur:0.13, vol:0.07});
    }),
    start: safe(function(){
      [72, 79, 84].forEach((m, i) => tone({type:'square', f:N(m), at:i*0.07, dur:0.12, vol:0.08, dest:bus}));
    }),
    finish: safe(function(score){
      const mel = score >= 300 ? [72,76,79,84,79,84,88] : score >= 150 ? [72,76,79,84] : [67,72,71,67];
      mel.forEach((m, i) => {
        const last = i === mel.length - 1;
        tone({type:'square', f:N(m), at:i*0.11, dur: last ? 0.55 : 0.12, vol:0.09, dest:bus});
        tone({type:'triangle', f:N(m - 12), at:i*0.11, dur: last ? 0.55 : 0.12, vol:0.1, dest:bus});
      });
      if (score >= 300) sparkle(0.75, 8);
    })
  };
  return api;
})();

/* =========================================================
   SCENE — the dig site
   ========================================================= */
const ERAS = [
  {label:'MODERN',      short:'MODERN',   name:'the Modern Era',    top:0,   c:['#7c4f2c','#5e3a1f','#95633a'], obj:['bottle','bottle','gear']},
  {label:'INDUSTRIAL',  short:'INDUSTRY', name:'the Industrial Age',top:50,  c:['#6b4630','#4c3020','#82593c'], obj:['coal','coal','gear']},
  {label:'RENAISSANCE', short:'RENAISS.', name:'the Renaissance',   top:120, c:['#9a6a3d','#734a28','#b27e4c'], obj:['coinS','shardS']},
  {label:'MEDIEVAL',    short:'MEDIEVAL', name:'the Middle Ages',   top:200, c:['#7b5b41','#5a412c','#93714f'], obj:['sword','coinS','skull']},
  {label:'ROMAN',       short:'ROMAN',    name:'the Roman Era',     top:290, c:['#a15d3a','#7a4229','#b8734b'], obj:['amphora','coinS','shardS']},
  {label:'BRONZE AGE',  short:'BRONZE',   name:'the Bronze Age',    top:380, c:['#6d5a49','#4e3f33','#857060'], obj:['arrow','coinS']},
  {label:'STONE AGE',   short:'STONE AGE',name:'the Stone Age',     top:470, c:['#5b504b','#413936','#70645d'], obj:['bone','arrow','skull']},
  {label:'FOSSILS',     short:'FOSSILS',  name:'the Fossil Beds',   top:580, c:['#4b4349','#332d32','#5f565d'], obj:['ammonite','bone','ammonite']},
  {label:'BEDROCK',     short:'BEDROCK',  name:'bedrock',           top:760, c:['#33303a','#24222a','#45414d'], obj:[]}
];
function eraAt(m){ let e = ERAS[0]; for (const x of ERAS) if (m >= x.top) e = x; return e; }

/* Time of day, from the player's local clock (no location needed) */
const PHASES = {
  night:  {bands:['#0e1330','#121a3c','#172148','#1c2954','#223160','#29396a','#314272'], cloud:['#3b4675','#2d365e'], amb:'rgba(14,18,52,0.42)', moon:true, stars:1, birds:false, lights:true},
  dawn:   {bands:['#3a4c8e','#5f5b9d','#9a6a9e','#d4828f','#f3a184','#fbc58e','#ffe2ad'], cloud:['#ffd9cc','#e3aec0'], amb:'rgba(110,70,120,0.16)', sun:{x:0.3, y:-19, c:['#fff4d6','#ffcf7d','#ffb47e']}, stars:0.25, birds:true, lights:true},
  day:    {bands:['#4fa6d8','#66b6e0','#83c7e8','#a3d7ec','#c6e6e6','#e9e9cf','#fbe2ad'], cloud:['#ffffff','#dceef5'], amb:null, sun:{x:-42, y:14, c:['#fffbe6','#fff0a8','#fde7a6']}, birds:true},
  golden: {bands:['#5b9ccc','#77afd3','#9cc2d3','#c9d2c0','#ecd3a0','#f9c58a','#fdb675'], cloud:['#fff2e0','#f2d0b2'], amb:'rgba(255,160,80,0.07)', sun:{x:-30, y:28, c:['#fff3d0','#ffd27a','#ffbb6a']}, birds:true},
  dusk:   {bands:['#252f68','#3c3b7a','#6a4885','#a25880','#da6f71','#f29462','#fac078'], cloud:['#ee9f98','#b1728b'], amb:'rgba(60,34,90,0.26)', sun:{x:0.7, y:-17, c:['#ffe7c2','#ff9f63','#f57a5a']}, stars:0.35, birds:false, lights:true}
};
function phaseAt(d){
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 5 || h >= 21.5) return 'night';
  if (h < 7) return 'dawn';
  if (h < 17) return 'day';
  if (h < 19) return 'golden';
  return 'dusk';
}

const Scene = (function(){
  const cv = $('scene'); let ctx = cv.getContext('2d');
  const MPX = 2, SKY = 64, DEPTH = 440, SHOVEL = 14;
  let W = 120, H = 84, S = 3, cx = 60, sL = 47, sR = 72, off = null;
  let depth = 0, depthT = 0, cam = -60, t = 0, last = 0;
  let parts = [], clouds = [], birds = [];
  let shakeT = 0, flashA = 0, gloomA = 0, blink = 3, exclT = -9, sweatT = -9;
  let item = null, floatTxt = null, job = null;
  let skin = SKINS[0], lampPos = null, tool = 'spade', effect = 'confetti';
  let phase = phaseAt(new Date()), PH = PHASES[phase], phaseCheck = 0, forcedPhase = null, stars = [];
  let site = SITES[0], fall = [];
  let pet = null, petPal = null, petX = null, petHopT = -9, petHops = 0;
  let trophy = 0;   // tier of the best find in the museum, shown on the crate (Spec 26); 0 = none
  let deco = 'none', fireAt = null, decoLights = [];   // camp decoration (Spec 30): where the fire and the lanterns are, set by drawCamp
  const hooks = {impact(){}, toss(){}, clonk(){}, find(){}};
  // soil colours of an era; a site may recolour a layer (Giza's sandy topsoil)
  const ecol = e => (site.soil && site.soil[ERAS.indexOf(e)]) || e.c;
  // a site may tint the sky, the sun and the clouds (Spec 27: grey English weather, the gloom of Haunted Hill)
  const tint = c => site.tint ? mix(c, site.tint[0], site.tint[1]) : c;

  /* ---------- poses: shovel = grip point + angle; hands = point on the shovel (t) or free (x,y) ---------- */
  const RAW = {
    idle:   {lean:0,  crouch:0, tip:[6,3],    ang:90,   hf:{t:1.5},          hb:{x:-3,y:-5}},
    windup: {lean:-1, crouch:0, p0:[2,-5],    ang:-135, hf:{t:2},            hb:{t:5}},
    strike: {lean:1,  crouch:1, tip:[9,3],    ang:68,   hf:{t:2},            hb:{t:3.5}},
    scoop:  {lean:1,  crouch:1, p0:[-2,-6],   ang:15,   hf:{t:5},            hb:{t:2}, dirt:1},
    toss:   {lean:0,  crouch:0, p0:[-1,-5],   ang:-50,  hf:{t:6},            hb:{t:2.5}, dirt:1},
    recoil: {lean:-1, crouch:0, p0:[1,-9],    ang:35,   hf:{t:2},            hb:{t:4.5}},
    holdup: {lean:0,  crouch:0, tip:[-9,3],   ang:95,   hf:{x:5,y:-15},      hb:{x:-5,y:-15}},
    shrug:  {lean:0,  crouch:0, tip:[8,3],    ang:92,   hf:{x:5,y:-10},      hb:{x:-6,y:-10}}
  };
  function compile(p){
    const a = p.ang * Math.PI / 180, d = [Math.cos(a), Math.sin(a)];
    const p0 = p.p0 ? p.p0.slice() : [p.tip[0] - SHOVEL*d[0], p.tip[1] - SHOVEL*d[1]];
    const hand = h => h.t != null ? [p0[0] + h.t*d[0], p0[1] + h.t*d[1]] : [h.x, h.y];
    return {lean:p.lean, crouch:p.crouch, p0, ang:p.ang, hf:hand(p.hf), hb:hand(p.hb), dirt:!!p.dirt};
  }
  const P = {}; for (const k in RAW) P[k] = compile(RAW[k]);
  const lerp = (a, b, e) => a + (b - a) * e;
  const lerp2 = (A, B, e) => [lerp(A[0], B[0], e), lerp(A[1], B[1], e)];
  function mixPose(A, B, e){
    return {lean:lerp(A.lean, B.lean, e), crouch:lerp(A.crouch, B.crouch, e), p0:lerp2(A.p0, B.p0, e), ang:lerp(A.ang, B.ang, e),
            hf:lerp2(A.hf, B.hf, e), hb:lerp2(A.hb, B.hb, e), dirt: e < 0.5 ? A.dirt : B.dirt};
  }
  const EASE = {in: k => k*k, out: k => 1 - (1-k)*(1-k), io: k => k < 0.5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2)/2, lin: k => k};
  let pose = P.idle, seg = null, track = [];
  function queue(name, dur, e, on){ track.push({to: P[name], dur, e: EASE[e || 'io'], on}); }
  function clearAnim(){ track = []; seg = null; }
  function stepAnim(dt){
    if (!seg && track.length){ const n = track.shift(); seg = {from: pose, to: n.to, dur: n.dur, k: 0, e: n.e, on: n.on}; }
    if (seg){
      seg.k += dt / seg.dur;
      if (seg.k >= 1){ pose = seg.to; const on = seg.on; seg = null; if (on) on(); }
      else pose = mixPose(seg.from, seg.to, seg.e(seg.k));
    }
  }

  /* ---------- pixel primitives (integer pixels only, so it stays crisp) ---------- */
  function line(x0, y0, x1, y1, size, col){
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy; const o = -((size - 1) >> 1);
    ctx.fillStyle = col;
    for (let guard = 0; guard < 400; guard++){
      ctx.fillRect(x0 + o, y0 + o, size, size);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2*err;
      if (e2 >= dy){ err += dy; x0 += sx; }
      if (e2 <= dx){ err += dx; y0 += sy; }
    }
  }
  function inside(x, y, pts){
    let c = false;
    for (let i=0, j=pts.length-1; i<pts.length; j=i++){
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi)*(y - yi)/(yj - yi) + xi)) c = !c;
    }
    return c;
  }
  function poly(pts, col){
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts){ x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    ctx.fillStyle = col;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) if (inside(x + 0.5, y + 0.5, pts)) ctx.fillRect(x, y, 1, 1);
  }

  /* ---------- the digger ---------- */
  function arm(Sh, Hd, cols){
    const a = 3.6, b = 3.6;
    let dx = Hd[0] - Sh[0], dy = Hd[1] - Sh[1], d = Math.hypot(dx, dy) || 0.001;
    if (d > a + b - 0.2){ const k = (a + b - 0.2) / d; dx *= k; dy *= k; d = a + b - 0.2; Hd = [Sh[0] + dx, Sh[1] + dy]; }
    const ang = Math.atan2(dy, dx), off = Math.acos(Math.max(-1, Math.min(1, (a*a + d*d - b*b) / (2*a*d))));
    const e1 = [Sh[0] + a*Math.cos(ang + off), Sh[1] + a*Math.sin(ang + off)];
    const e2 = [Sh[0] + a*Math.cos(ang - off), Sh[1] + a*Math.sin(ang - off)];
    const E = e1[1] >= e2[1] ? e1 : e2;  // elbows hang downwards
    line(Sh[0], Sh[1], E[0], E[1], 3, cols.o); line(E[0], E[1], Hd[0], Hd[1], 3, cols.o);
    line(Sh[0], Sh[1], E[0], E[1], 1, cols.sl); line(E[0], E[1], Hd[0], Hd[1], 1, cols.sl);
    ctx.fillStyle = cols.hand; ctx.fillRect(Math.round(Hd[0]), Math.round(Hd[1]), 1, 1);
  }
  const TOOL_LIFT = {trowel: 2, pickaxe: 4, antler: 1, hammer: 4};
  // The tool in the hands, drawn along the handle so it turns with every pose (Spec 23). s = distance from the grip,
  // k = sideways. The spade is the original code, pixel for pixel. Metal takes the outfit's colours (Golden Digger).
  function drawTool(p0, angDeg, dirt, eraCols){
    const a = angDeg * Math.PI / 180, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
    const at = (s, k) => [p0[0] + d[0]*s + n[0]*(k || 0), p0[1] + d[1]*s + n[1]*(k || 0)];
    const metal = skin.blade || '#c3ccd1', shine = skin.bladeHi || '#f2f6f7';
    const edge = pts => { for (let i=0;i<pts.length;i++){ const A = pts[i], B = pts[(i + 1) % pts.length]; line(A[0], A[1], B[0], B[1], 1, PAL.o); } };
    const seg = (s0, k0, s1, k1, size, col) => { const A = at(s0, k0), B = at(s1, k1); line(A[0], A[1], B[0], B[1], size, col); };
    if (tool === 'trowel'){
      seg(0, 0, 4.5, 0, 3, PAL.o); seg(4.5, 0, 8.4, 0, 3, PAL.o);
      seg(0, 0, 4.5, 0, 1, '#9a5b2e'); seg(4.5, 0, 8.4, 0, 1, '#8f9ca3');
      const pts = [at(8.2, -0.9), at(10.4, -2.4), at(SHOVEL + 0.6, 0), at(10.4, 2.4), at(8.2, 0.9)];
      poly(pts, metal); seg(9.2, -0.7, 12.4, -0.7, 1, shine); edge(pts);
    } else if (tool === 'pickaxe'){
      seg(0, 0, 12.6, 0, 3, PAL.o); seg(0, 0, 12.6, 0, 1, '#b07a42');
      const pts = [at(12.2, 0), at(12.4, -1.6), at(13.4, -5.2), at(14.4, -1.6), at(14.8, 0), at(14.4, 1.6), at(13.4, 5.2), at(12.4, 1.6)];
      poly(pts, metal); seg(13.2, -3.4, 13.6, -1.2, 1, shine); edge(pts);
      seg(13.3, 0, 13.3, 0, 1, '#6b7177');
    } else if (tool === 'antler'){
      // a curved beam with two tines; all outlines first, so a tine never cuts through the beam
      const bone = '#e9dcc0', boneS = '#c7b38a';
      const parts = [[0, 0, 7, 0.9], [7, 0.9, SHOVEL + 0.4, 0], [4.6, 0.7, 6.6, 3.4], [9.4, 0.6, 11.2, 3.2]];
      parts.forEach(q => seg(q[0], q[1], q[2], q[3], 3, PAL.o));
      parts.forEach((q, i) => seg(q[0], q[1], q[2], q[3], 1, i < 2 ? bone : boneS));
      seg(0, 0, 0.8, 0, 1, boneS);
    } else if (tool === 'hammer'){
      seg(0, 0, 9.6, 0, 3, PAL.o); seg(0, 0, 9.6, 0, 1, '#7a5134');
      for (let s=1.5;s<9;s+=2.2) seg(s, 0, s, 0, 1, '#4a3020');
      const pts = [at(9.2, -3.6), at(SHOVEL + 0.6, -3.6), at(SHOVEL + 0.6, 3.6), at(9.2, 3.6)];
      poly(pts, metal); seg(10.2, -2.8, 10.2, 2.8, 1, shine); seg(12.4, -0.6, 12.4, 0.6, 1, '#6b7177'); edge(pts);
    } else if (tool === 'excalibur'){
      seg(0.8, 0, 3.8, 0, 3, PAL.o); seg(4.2, -3.2, 4.2, 3.2, 3, PAL.o);
      seg(0.8, 0, 3.8, 0, 1, '#3a6fd8'); seg(4.2, -3.2, 4.2, 3.2, 1, '#ffd84a'); seg(0, 0, 0.4, 0, 2, '#d79a1e');
      const pts = [at(4.8, -1.3), at(13.6, -1.1), at(SHOVEL + 1.2, 0), at(13.6, 1.1), at(4.8, 1.3)];
      poly(pts, metal); seg(5.6, 0, 12.8, 0, 1, shine); edge(pts);
      // a glint runs along the blade now and then
      const gl = (t * 0.7) % 3;
      if (gl < 0.5){ const g = at(5.5 + gl * 16, 0); ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(g[0]) - 1, Math.round(g[1]), 3, 1); ctx.fillRect(Math.round(g[0]), Math.round(g[1]) - 1, 1, 3); }
    } else {
      const g0 = at(0), h1 = at(9);
      const gA = [g0[0] + n[0]*1.2, g0[1] + n[1]*1.2], gB = [g0[0] - n[0]*1.2, g0[1] - n[1]*1.2];
      line(g0[0], g0[1], h1[0], h1[1], 3, PAL.o);
      line(gA[0], gA[1], gB[0], gB[1], 3, PAL.o);
      line(g0[0], g0[1], h1[0], h1[1], 1, '#b07a42');
      line(gA[0], gA[1], gB[0], gB[1], 1, '#c98d4c');
      const b0 = at(8.8), b1 = at(11.8), tip = at(SHOVEL + 0.6);
      const pts = [[b0[0] + n[0]*1.5, b0[1] + n[1]*1.5], [b1[0] + n[0]*1.8, b1[1] + n[1]*1.8], tip, [b1[0] - n[0]*1.8, b1[1] - n[1]*1.8], [b0[0] - n[0]*1.5, b0[1] - n[1]*1.5]];
      poly(pts, metal);
      const hA = at(9.6), hB = at(12.2);
      line(hA[0] + n[0]*0.7, hA[1] + n[1]*0.7, hB[0] + n[0]*0.7, hB[1] + n[1]*0.7, 1, shine);
      edge(pts);
    }
    if (dirt){
      const c = at(11), up = n[1] <= 0 ? n : [-n[0], -n[1]];
      for (let i=-1;i<=1;i++) for (let j=1;j<=2;j++){
        if (j === 2 && i !== 0) continue;
        ctx.fillStyle = (i + j) % 2 ? eraCols[0] : eraCols[2];
        ctx.fillRect(Math.round(c[0] + d[0]*i + up[0]*j), Math.round(c[1] + d[1]*i + up[1]*j), 1, 1);
      }
    }
  }
  function charX(){ return cx - 2; }
  function feetW(){ return depth / MPX; }
  function drawRig(fx, fy){
    const p = pose;
    const idleNow = !seg && !track.length && !job;
    const breathe = idleNow && !item ? (Math.floor(t * 1.25) % 2) : 0;
    const lean = Math.round(p.lean), cr = Math.round(p.crouch);
    const legs = cr >= 1 ? 'legsC' : 'legs', lh = SPR[legs].length;
    const lx = fx - 6, ly = fy - lh;
    const tx = lx + lean, ty = ly - 14 + breathe;
    ctx.drawImage(skinCanvas(legs, skin), lx, ly);
    ctx.drawImage(skinCanvas('torso', skin), tx, ty);
    if (blink < 0 && !skin.noBlink){ ctx.fillStyle = PAL.s; ctx.fillRect(tx + 7, ty + 6, 1, 1); }
    lampPos = skin.lamp ? [tx + 10, ty + 2] : null;
    const ac = skin.arms || ['#5b7330', '#7d9a3c'], hc = skin.hands || ['#d99a6c', '#f5c79a'];
    const SF = [tx + 6, ty + 10], SB = [tx + 4, ty + 10];
    const HF = [fx + p.hf[0], fy + p.hf[1]], HB = [fx + p.hb[0], fy + p.hb[1]];
    arm(SB, HB, {o: PAL.o, sl: ac[0], hand: hc[0]});
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, fy); ctx.clip();
    // tools with a head across the end are held a little higher, so the head rests on the ground instead of in it
    const lift = TOOL_LIFT[tool] || 0, la = p.ang * Math.PI / 180;
    drawTool([fx + p.p0[0] - Math.cos(la)*lift, fy + p.p0[1] - Math.sin(la)*lift], p.ang, p.dirt, ecol(eraAt(depth)));
    ctx.restore();
    arm(SF, HF, {o: PAL.o, sl: ac[1], hand: hc[1]});
    // sweat drop (timeout / miss)
    const sw = t - sweatT;
    if (sw < 1.2){ ctx.fillStyle = '#9fd6ff'; ctx.fillRect(tx + 1, ty + 6 + Math.floor(sw * 5), 1, 2); }
    // "!" on a clonk
    if (t - exclT < 0.7) drawText(ctx, '!', fx - 1, fy - 27, '#ffd84a', PAL.o);
  }

  /* ---------- particles ---------- */
  function emit(o){ o.max = o.life; parts.push(o); }
  function impactFX(tipX, floorY, rock){
    const ec = ecol(eraAt(depth));
    for (let i=0;i<9;i++) emit({type:'dirt', x: tipX + Math.random()*3 - 1.5, y: floorY - 1, vx: (Math.random()*2 - 1)*34 + 6, vy: -42 - Math.random()*62, g: 320, life: 0.5 + Math.random()*0.3, size: Math.random() < 0.2 ? 2 : 1, col: ec[Math.random() < 0.5 ? 0 : 2]});
    for (let i=0;i<2;i++) emit({type:'dust', x: tipX + Math.random()*4 - 2, y: floorY - 2, vx: (Math.random()*2 - 1)*10, vy: -6 - Math.random()*6, g: 0, life: 0.4, size: 1, col: mix(ec[2], '#fff1d0', 0.4)});
    shakeT = Math.max(shakeT, 0.09);
    if (tool === 'hammer') for (let i=0;i<4;i++){ const a = -Math.PI*Math.random(), sp = 30 + Math.random()*40; emit({type:'spark', x: tipX, y: floorY - 2, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, g: 120, life: 0.18 + Math.random()*0.12, size: 1, col: Math.random() < 0.5 ? '#bfe6ff' : '#4aa3df'}); }
    if (rock){
      for (let i=0;i<12;i++){ const a = -Math.PI*Math.random(), sp = 45 + Math.random()*75; emit({type:'spark', x: tipX, y: floorY - 1, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, g: 180, life: 0.22 + Math.random()*0.18, size: 1, col: Math.random() < 0.5 ? '#fff6c9' : '#ffd84a'}); }
      shakeT = 0.2;
    }
  }
  function tossFX(){
    const a = pose.ang * Math.PI / 180;
    const x = charX() + pose.p0[0] + Math.cos(a)*12, y = feetW() + pose.p0[1] + Math.sin(a)*12;
    const ec = ecol(eraAt(depth));
    emit({type:'clump', x, y, vx: 14 + Math.random()*10, vy: -95 - Math.random()*25, g: 250, life: 0.45, size: 2, col: ec[0]});
    for (let i=0;i<4;i++) emit({type:'dirt', x, y, vx: 6 + Math.random()*24, vy: -75 - Math.random()*35, g: 250, life: 0.45, size: 1, col: ec[2]});
    hooks.toss();
  }
  function celebrateFX(tier){
    const fx = charX(), fy = feetW();
    const n = tier >= 6 ? 14 : tier >= 4 ? 8 : tier >= 3 ? 5 : 3;
    for (let i=0;i<n;i++) emit({type:'twinkle', x: fx + Math.random()*28 - 13, y: fy - 32 + Math.random()*18, vx: 0, vy: -4, g: 0, life: 0.5 + Math.random()*0.9, size: 1, col: '#fff6c9', ph: Math.random()*6});
    if (tier >= 5) flashA = tier === 6 ? 0.6 : 0.28;
    if (effect !== 'confetti'){ if (tier >= 4) effectFX(tier, fx, fy); if (tier === 6) shakeT = 0.25; return; }
    if (tier === 6){
      const cols = ['#ffd84a','#e04848','#4aa3df','#6abe30','#fff6dc','#ef7fa0'];
      for (let i=0;i<40;i++) emit({type:'confetti', x: fx + Math.random()*56 - 28, y: fy - 56 - Math.random()*24, vx: 0, vy: 18 + Math.random()*24, g: 6, life: 1.8 + Math.random()*1.2, size: 1, col: cols[i % cols.length], ph: Math.random()*6});
      shakeT = 0.25;
    }
  }
  // find effects (Spec 25), from tier 4 and more the rarer the find: rockets, falling coins or bolts onto the find.
  // A particle with `wait` sits still and unseen until its turn, so the bursts come one after another.
  const FW_COLS = ['#ffd84a', '#e04848', '#4aa3df', '#6abe30', '#ef7fa0'], FX_TYPES = ['rocket', 'ember', 'pop', 'coin', 'bolt'];
  function effectFX(tier, fx, fy){
    // `top` is the top of the picture once the camera has settled, so the effect fits short screens too
    const k = tier === 6 ? 4 : tier === 5 ? 2 : 1, top = Math.round(camTarget()), deep = fy >= 0.5;
    if (effect === 'fireworks'){
      // at camp the rockets fly up on both sides of the digger, in the shaft they stay between its walls
      for (let i=0;i<k;i++) emit({type:'rocket', x: fx + (i % 2 ? 1 : -1) * (deep ? 3 + Math.random()*6 : 8 + Math.random()*18), y: fy - 3, vx: (Math.random()*2 - 1)*(deep ? 3 : 6), vy: -70 - Math.random()*15, g: 40, life: 1.5, size: 1, col: FW_COLS[(i + Math.floor(Math.random()*5)) % FW_COLS.length], wait: i * 0.22, top: top + 18 + Math.random()*6});
    } else if (effect === 'goldrain'){
      // coins fall from the top of the picture, land on the ground (or the floor of the shaft) and blink out
      for (let i=0;i<k*10;i++) emit({type:'coin', x: deep ? sL + 1 + Math.random()*(sR - sL - 3) : fx + Math.random()*76 - 38, y: top - 3 - Math.random()*24, vx: 0, vy: 18 + Math.random()*22, g: 45, life: 2 + Math.random()*0.7, size: 2, col: '#ffd84a', ph: Math.random()*6, wait: Math.random()*0.6});
    } else if (effect === 'lightning'){
      gloomA = 0.45;   // the sky goes dark for a moment, so the bolts stand out
      for (let i=0;i<Math.min(3, k);i++){
        const pts = [], y1 = fy - 29; let x = fx + Math.round(Math.random()*20 - 10);
        for (let y = top - 2; y < y1 - 2; y += 4 + Math.floor(Math.random()*3)){ pts.push([x, y]); x += Math.round(Math.random()*6 - 3) + Math.sign(fx - x); }
        pts.push([fx, y1]);
        // a short fork from somewhere in the middle, going down and away
        const m = pts[Math.max(1, Math.floor(pts.length / 2) - 1)], side = Math.random() < 0.5 ? -1 : 1, branch = [m.slice()];
        for (let j=0;j<3;j++){ const b = branch[j]; branch.push([b[0] + side*(2 + Math.floor(Math.random()*3)), b[1] + 3 + Math.floor(Math.random()*2)]); }
        emit({type:'bolt', x: fx, y: y1, vx: 0, vy: 0, g: 0, life: 0.34, size: 1, col: '#fff6c9', pts, branch, wait: i * 0.3});
      }
    }
  }
  function updateParts(dt){
    const floor = feetW(), surfaceLevel = floor < 0.5, born = [];
    for (const p of parts){
      if (p.wait > 0){ p.wait -= dt; continue; }
      if (p.type === 'bolt' && !p.lit){
        p.lit = true; flashA = Math.max(flashA, 0.22); shakeT = Math.max(shakeT, 0.12);
        for (let i=0;i<8;i++){ const a = -Math.PI*Math.random(), sp = 25 + Math.random()*35; born.push({type:'spark', x: p.x, y: p.y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, g: 120, life: 0.2 + Math.random()*0.15, size: 1, col: i % 2 ? '#ffffff' : '#ffd84a'}); }
      }
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'ember'){ p.vx *= 1 - 1.8*dt; p.vy *= 1 - 1.8*dt; }   // air drag: the burst opens fast, then hangs and droops
      if (p.type === 'rocket'){
        // sparks trail behind the climbing rocket; at its height (or at the top of its climb) it pops into two rings of embers
        p.tr = (p.tr || 0) + dt;
        for (; p.tr > 0.03; p.tr -= 0.03) born.push({type:'ember', x: p.x, y: p.y + 2, vx: 0, vy: 4, g: 0, life: 0.2, size: 1, col: '#ffb347', ph: 0});
        if (p.y <= p.top || p.vy >= 0 || p.life <= 0){
          p.life = 0;
          born.push({type:'pop', x: p.x, y: p.y, vx: 0, vy: 0, g: 0, life: 0.14, size: 1, col: p.col});
          for (let i=0;i<24;i++){
            const a = i / 24 * Math.PI * 2 + Math.random()*0.15, sp = i % 2 ? 18 + Math.random()*6 : 30 + Math.random()*8;
            born.push({type:'ember', x: p.x, y: p.y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, g: 22, life: 0.8 + Math.random()*0.4, size: 1, col: i % 4 ? p.col : '#fff6dc', ph: Math.random()*6});
          }
        }
      }
      if (p.type === 'confetti') p.x += Math.sin(t*6 + p.ph) * 14 * dt;
      if (p.type === 'coin' && p.vy > 0 && p.y >= floor - 2 && p.y < floor + 4 && (surfaceLevel || (p.x >= sL && p.x <= sR))){
        p.y = floor - 2; p.vy = p.vy > 30 ? -p.vy*0.3 : 0; p.still = p.vy === 0;
      }
      if (p.type === 'dirt' || p.type === 'clump'){
        const inShaft = p.x >= sL && p.x <= sR;
        if ((inShaft || surfaceLevel) && p.vy > 0 && p.y >= floor - 0.5 && p.y < floor + 4){ p.y = floor - 0.5; p.vy = Math.abs(p.vy) > 40 ? -p.vy*0.25 : 0; p.vx *= 0.5; }
        if (p.y > 0.5 && !surfaceLevel){ if (p.x < sL + 1){ p.x = sL + 1; p.vx = -p.vx*0.4; } if (p.x > sR - 1){ p.x = sR - 1; p.vx = -p.vx*0.4; } }
      }
    }
    parts = parts.filter(p => p.life > 0);
    born.forEach(emit);
  }
  function drawParts(camR, front){
    for (const p of parts){
      const isFront = p.type === 'spark' || p.type === 'confetti' || p.type === 'twinkle' || p.type === 'heart' || FX_TYPES.includes(p.type);
      if (isFront !== front || p.wait > 0) continue;
      const x = Math.round(p.x), y = Math.round(p.y - camR), k = Math.max(0, p.life / p.max);
      if (p.type === 'rocket'){
        ctx.fillStyle = p.col; ctx.fillRect(x, y + 1, 1, 2); ctx.fillStyle = '#fff6dc'; ctx.fillRect(x, y, 1, 1);
      } else if (p.type === 'ember'){
        if (k < 0.35 && Math.floor(t * 20 + p.ph) % 2) continue;
        ctx.globalAlpha = 0.45; line(p.x - p.vx*0.07, p.y - p.vy*0.07 - camR, x, y, 1, p.col); ctx.globalAlpha = 1;   // a faint tail
        ctx.fillStyle = p.col; ctx.fillRect(x, y, 1, 1);
      } else if (p.type === 'pop'){
        ctx.fillStyle = p.col; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
      } else if (p.type === 'coin'){
        if (k < 0.25 && Math.floor(t * 16) % 2) continue;
        if (p.still || Math.floor(t * 7 + p.ph) % 2){ ctx.fillStyle = '#ffd84a'; ctx.fillRect(x, y, 2, 2); ctx.fillStyle = '#fff6c9'; ctx.fillRect(x, y, 1, 1); ctx.fillStyle = '#d79a1e'; ctx.fillRect(x + 1, y + 1, 1, 1); }
        else { ctx.fillStyle = '#d79a1e'; ctx.fillRect(x, y, 1, 2); }   // seen edge-on while it spins
      } else if (p.type === 'bolt'){
        if (Math.floor(t * 30) % 3 === 0) continue;   // flickers
        for (const [pts, size, col] of [[p.pts, 3, 'rgba(160,210,255,0.55)'], [p.branch, 3, 'rgba(160,210,255,0.4)'], [p.pts, 1, '#ffffff'], [p.branch, 1, '#d8ecff']])
          for (let i=1;i<pts.length;i++) line(pts[i - 1][0], pts[i - 1][1] - camR, pts[i][0], pts[i][1] - camR, size, col);
      } else if (p.type === 'heart'){
        if (k < 0.3 && Math.floor(t * 16) % 2) continue;
        ctx.fillStyle = p.col; ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x - 1, y + 1, 3, 1); ctx.fillRect(x, y + 2, 1, 1);
      } else if (p.type === 'dust'){
        ctx.globalAlpha = 0.5 * k; ctx.fillStyle = p.col;
        const r = 1 + Math.round((1 - k) * 2);
        ctx.fillRect(x - r, y, r*2 + 1, 1); ctx.fillRect(x, y - r, 1, r*2 + 1);
        if (r > 1){ ctx.fillRect(x - r + 1, y - 1, r*2 - 1, 3); ctx.fillRect(x - 1, y - r + 1, 3, r*2 - 1); }
        ctx.globalAlpha = 1;
      } else if (p.type === 'twinkle'){
        if (Math.floor((t + p.ph) * 10) % 3 === 0) continue;
        ctx.fillStyle = p.col; ctx.fillRect(x, y - 1, 1, 3); ctx.fillRect(x - 1, y, 3, 1);
      } else if (p.type === 'confetti'){
        ctx.fillStyle = p.col; if (Math.floor((t + p.ph) * 8) % 2) ctx.fillRect(x, y, 2, 1); else ctx.fillRect(x, y, 1, 2);
      } else {
        if (p.type === 'clump' && k < 0.3) ctx.globalAlpha = k / 0.3;
        ctx.fillStyle = p.col; ctx.fillRect(x, y, p.size, p.size);
        if (p.type === 'clump'){ ctx.fillStyle = mix(p.col, '#000000', 0.3); ctx.fillRect(x, y + p.size - 1, p.size, 1); }
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ---------- found item ---------- */
  function drawItem(fx, fy, camR){
    if (!item) return;
    const age = t - item.t0, tgt = [fx - 6, fy - 29];
    let x, y;
    if (age < 0.25 && item.from){ const k = age / 0.25; x = lerp(item.from[0] - 6, tgt[0], k); y = lerp(item.from[1] - camR - 6, tgt[1], k) - Math.sin(k*Math.PI)*9; }
    else { x = tgt[0]; y = tgt[1] + (Math.floor(age * 2.5) % 2); }
    if (item.released != null){
      const r = t - item.released; y -= r * 26;
      if (r > 0.55){ item = null; return; }
      if (Math.floor(r * 18) % 2) return;
    }
    const cx2 = x + 6, cy2 = y + 6;
    if (item.tier >= 3 && age >= 0.2 && item.released == null){
      const n = item.tier >= 5 ? 12 : 8, R = item.tier === 6 ? 25 : item.tier === 5 ? 20 : item.tier === 4 ? 16 : 12;
      const rot = age * 0.9;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (age - 0.2) * 4) * (item.tier === 6 ? 0.34 : 0.24);
      ctx.fillStyle = item.tier === 6 ? '#fff1a8' : '#ffe9b0';
      for (let i=0;i<n;i++){
        const a0 = rot + i*2*Math.PI/n, a1 = a0 + Math.PI/n*0.55;
        ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(cx2 + Math.cos(a0)*R, cy2 + Math.sin(a0)*R); ctx.lineTo(cx2 + Math.cos(a1)*R, cy2 + Math.sin(a1)*R); ctx.closePath(); ctx.fill();
      }
      const g = ctx.createRadialGradient(cx2, cy2, 1, cx2, cy2, R*0.6);
      g.addColorStop(0, 'rgba(255,246,205,0.95)'); g.addColorStop(1, 'rgba(255,246,205,0)');
      ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(cx2 - R, cy2 - R, R*2, R*2);
      ctx.restore();
    }
    ctx.drawImage(sprCanvas(TIERS[item.tier].spr), Math.round(x), Math.round(y));
  }

  /* ---------- world building (static layers drawn once) ---------- */
  function layout(){
    const frame = cv.parentElement;
    const avail = Math.max(200, frame.clientWidth);
    S = avail < 300 ? 2 : 3;
    W = Math.floor(avail / S);
    H = (window.innerHeight || 800) >= 760 ? 84 : 64;
    cv.width = W; cv.height = H;
    cv.style.width = (W * S) + 'px'; cv.style.height = (H * S) + 'px';
    cx = Math.floor(W / 2); sL = cx - 13; sR = cx + 12;
    build();
    const r = mulberry32(5);
    clouds = []; for (let i=0;i<3;i++) clouds.push({x: r()*W, y: 6 + Math.floor(r()*16), w: 10 + Math.floor(r()*10), v: 1.5 + r()*2});
    birds = []; for (let i=0;i<2;i++) birds.push({x: r()*W, y: 10 + Math.floor(r()*14), v: 4 + r()*4, ph: r()*6});
    initFall(); snapCam();
  }
  function boundary(i, x){ return Math.floor(ERAS[i].top / MPX) + Math.round(1.3*Math.sin(x*0.23 + i*1.7) + 0.9*Math.sin(x*0.071 + i*0.9)); }
  function h2(x, y, s){ let h = Math.imul(x*374761393 + y*668265263 + (s || 0)*2147483647, 1274126177); h = (h ^ (h >>> 13)) >>> 0; return (h % 10000) / 10000; }
  function stamp(g, rows, pal, x, y){
    for (let j=0;j<rows.length;j++) for (let i=0;i<rows[j].length;i++){ const ch = rows[j][i]; if (ch === '.' || !pal[ch]) continue; g.fillStyle = pal[ch]; g.fillRect(x + i, y + j, 1, 1); }
  }

  /* ---------- dig sites: the land behind the camp (Spec 21) ---------- */
  function backdrop(put, bay){
    const L = site.land, c = site.hills.map(hx), cS = site.hills.map(h => hx(mix(h, '#1c2233', 0.22)));
    const tri = k => Math.abs(((k % 2) + 2) % 2 - 1);
    const peak = x => SKY - 14 - Math.round(14*tri(x*0.045 + 0.3) + 5*tri(x*0.13 + 1.1));
    // Spec 27: green ridges for the Great Wall, with a watchtower on every peak of the far one
    const ridgeH = x => 9*tri(x*0.03 + 0.15) + 3*tri(x*0.11 + 0.8), ridge = x => SKY - 20 - Math.round(ridgeH(x));
    const towers = []; if (L === 'ridges') for (let x = 28; x < W + 3; x += 67) towers.push(x);
    const fc = site.fuji && site.fuji.map(hx), fx = Math.round(W * 0.3);
    const pc = site.pyramid && site.pyramid.map(hx), px = Math.round(W * 0.72), pyrs = [[px + 26, 13], [px, 24]];
    const wc = site.water && site.water.map(hx), wl = site.wall && site.wall.map(hx);
    // the top of the far land at x; the landmarks of a site (site.far) stand on it
    const farTop = x => L === 'fjord' ? peak(x) : L === 'ridges' ? ridge(x) : L === 'sea' ? SKY - 17
      : L === 'dunes' ? SKY - 13 - Math.round(3*Math.sin(x*0.03 + 0.5) + 2*Math.sin(x*0.09 + 2))
      : SKY - 16 - Math.round(4*Math.sin(x*0.045 + 0.5) + 3*Math.sin(x*0.11 + 2));
    const farPix = site.far ? farLayer(farTop, c[0]) : null;
    for (let x=0;x<W;x++){
      let hf = farTop(x);
      let hn = SKY - 8 - Math.round(3*Math.sin(x*0.07 + 1.3) + 2*Math.sin(x*0.19));
      if (fc && Math.abs(x - fx) <= 40){
        // Fuji: a flat crater top and concave slopes, snow above a ragged line, the right side in shade
        const d = Math.abs(x - fx), top = SKY - 36 + (d <= 2 ? 0 : Math.round(Math.pow(d - 2, 1.5) / 8.4)), sh = x > fx;
        const snowLine = SKY - 28 + Math.round(1.5 + 1.5*Math.sin(x*1.3));
        for (let y=top;y<SKY;y++) put(x, y, y < snowLine ? fc[sh ? 3 : 1] : fc[sh ? 2 : 0]);
      }
      if (L === 'fjord'){
        // jagged mountains with snow above a fixed height, then the water and a low shore
        const sh = peak(x + 1) > hf;
        for (let y=hf;y<SKY;y++){ const snow = y < SKY - 25 + (bay[y%4][x%4] < 6 ? 1 : 0); put(x, y, snow ? (sh ? cS[1] : c[1]) : (sh ? cS[0] : c[0])); }
        for (let y=SKY-13;y<SKY;y++) put(x, y, h2(x >> 2, y, 21) < 0.16 ? wc[1] : wc[0]);
        hn = SKY - 5 - Math.round(2*Math.sin(x*0.07 + 1.3) + 2*Math.sin(x*0.17));
      } else if (L === 'sea'){
        // open sea up to a low horizon, glinting here and there; the near land is a strip of beach
        for (let y=hf;y<SKY;y++) put(x, y, y === hf || h2(x >> 2, y, 21) < 0.12 ? wc[1] : wc[0]);
        hn = SKY - 4 - Math.round(Math.sin(x*0.06 + 1.3) + Math.sin(x*0.17));
      } else if (L === 'ridges'){
        // the slopes facing right are in shade (read from the smooth curve, so shallow slopes do not stripe);
        // the wall is two rows on the ridge with crenels on every other column
        const sh = ridgeH(x + 1) < ridgeH(x);
        for (let y=hf;y<SKY;y++) put(x, y, sh ? cS[0] : c[0]);
        put(x, hf - 1, wl[1]); put(x, hf - 2, wl[0]); if (x % 2 === 0) put(x, hf - 3, wl[0]);
        for (const tw of towers){
          const d = x - tw; if (d < -2 || d > 2) continue;
          const b = ridge(tw) - 2;
          for (let y=b-6;y<=b;y++) if (y > b - 6 || d % 2 === 0) put(x, y, d === 0 && (y === b - 3 || y === b - 4) ? wl[2] : d > 0 ? wl[1] : wl[0]);
        }
        hn = SKY - 7 - Math.round(3*Math.sin(x*0.08 + 0.4) + 2*Math.sin(x*0.21));
      } else {
        if (L === 'dunes') hn = SKY - 6 - Math.round(2*Math.sin(x*0.05 + 1.3) + Math.sin(x*0.13));
        for (let y=hf;y<SKY;y++) put(x, y, y === hf ? c[1] : c[0]);
      }
      if (pc) for (const [p, hw] of pyrs){
        const d = Math.abs(x - p); if (d > hw) continue;
        const top = SKY - 7 - (hw - d), lit = x <= p;
        for (let y=top;y<SKY;y++) put(x, y, lit ? ((SKY - y) % 3 === 0 && y > top ? pc[2] : pc[0]) : pc[1]);
      }
      if (farPix) for (let y=0;y<SKY;y++){ const v = farPix[y*W + x]; if (v) put(x, y, v); }
      for (let y=hn;y<SKY;y++) put(x, y, y === hn ? c[3] : c[2]);
    }
  }
  // Spec 27: landmarks as sprites in the site's far palette. Each stands on the far land below its centre (cx + f.x),
  // sunk f.y rows into it, and where the land drops away under the landmark it gets a mound of the land's colour.
  function farLayer(top, fill){
    const pix = new Array(W * SKY).fill(null), pal = {};
    for (const k in site.fpal) pal[k] = hx(site.fpal[k]);
    const set = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < SKY) pix[y*W + x] = v; };
    for (const f of site.far){
      const w = f.rows[0].length, h = f.rows.length, x0 = cx + f.x - (w >> 1), base = top(cx + f.x) + (f.y || 0);
      for (let i=0;i<w;i++) for (let y=base;y<top(x0 + i);y++) set(x0 + i, y, fill);
      f.rows.forEach((r, j) => { for (let i=0;i<w;i++) if (pal[r[i]]) set(x0 + i, base - h + j, pal[r[i]]); });
    }
    return pix;
  }
  function drawTree(g, x, ty){
    const k = site.tree, c = site.treeCols, base = ty + 9;
    if (TREES[k]){ const rows = TREES[k]; stamp(g, rows, {a: c[0], b: c[1], c: c[2], d: c[3]}, x - (rows[0].length >> 1), base - rows.length); }
    else if (k === 'pine' || k === 'xmas' || k === 'spruce'){
      const rows = k === 'spruce' ? [1,3,3,5,5,7,7,9] : [1,3,3,5,5,7], y0 = ty - 1 - (rows.length - 6);
      g.fillStyle = c[2]; g.fillRect(x, ty + 6, 1, 3);
      rows.forEach((w, r) => {
        g.fillStyle = c[0]; g.fillRect(x - (w >> 1), y0 + r, w, 1);
        g.fillStyle = k === 'xmas' ? '#f4f8fc' : c[1]; g.fillRect(x - (w >> 1), y0 + r, 1, 1);
        if (k === 'xmas' && r >= 2 && h2(x, r, 31) < 0.6){ g.fillStyle = ['#e04848', '#ffd84a', '#4aa3df'][Math.floor(h2(x, r, 32) * 3)]; g.fillRect(x - (w >> 1) + 1 + Math.floor(h2(x, r, 33) * (w - 1)), y0 + r, 1, 1); }
      });
      if (k === 'xmas'){ g.fillStyle = '#ffd84a'; g.fillRect(x, y0 - 1, 1, 1); }
    } else if (k === 'palm'){
      for (let j=0;j<11;j++){ g.fillStyle = c[j % 2 ? 2 : 3]; g.fillRect(x + (j > 6 ? 1 : 0), base - 1 - j, 1, 1); }
      const tx = x + 1, top = base - 12;
      g.fillStyle = c[0];
      [[-1,0],[-2,0],[-3,1],[-4,2],[-5,3],[1,0],[2,0],[3,1],[4,2],[5,3],[0,-1],[-1,-2],[1,-2]].forEach(o => g.fillRect(tx + o[0], top + o[1], 1, 1));
      g.fillStyle = c[1];
      [[-1,-1],[-2,-1],[-3,-1],[-4,0],[1,-1],[2,-1],[3,-1],[4,0],[0,0]].forEach(o => g.fillRect(tx + o[0], top + o[1], 1, 1));
      g.fillStyle = c[3]; g.fillRect(tx - 1, top + 1, 1, 1); g.fillRect(tx + 1, top + 1, 1, 1);
    } else if (k === 'sakura'){
      g.fillStyle = c[3]; g.fillRect(x, ty + 3, 1, 6); g.fillRect(x - 1, ty + 4, 1, 1); g.fillRect(x + 1, ty + 3, 1, 1);
      [3,5,7,7,5].forEach((w, r) => {
        for (let i=0;i<w;i++){
          const px = x - (w >> 1) + i, v = h2(px, r, 34);
          g.fillStyle = r === 4 || (i === w - 1 && r > 1) ? c[2] : (r <= 1 && i < 2) || v < 0.2 ? c[1] : c[0];
          g.fillRect(px, ty - 2 + r, 1, 1);
        }
      });
    }
  }

  // shallow: the soil is filled in only just below the grass. The wardrobe's previews never show deeper, and with
  // eleven sites (Spec 27) filling it all made the wardrobe slow to open. Everything else is drawn the same.
  function build(shallow){
    off = document.createElement('canvas'); off.width = W; off.height = SKY + DEPTH;
    const g = off.getContext('2d');
    const img = g.createImageData(W, SKY + DEPTH), D = img.data;
    const put = (x, y, c) => { const k = (y*W + x)*4; D[k] = c[0]; D[k+1] = c[1]; D[k+2] = c[2]; D[k+3] = 255; };
    const bay = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
    const bands = PH.bands.map(b => hx(tint(b)));
    for (let y=0;y<SKY;y++){
      const f = (y / (SKY - 1)) * (bands.length - 1), base = Math.floor(f), fr = f - base;
      for (let x=0;x<W;x++) put(x, y, (fr > bay[y%4][x%4]/16 && base + 1 < bands.length) ? bands[base + 1] : bands[base]);
    }
    stars = [];
    if (PH.stars){
      const sr = mulberry32(77), n = Math.round(W * (SKY - 18) / 55 * PH.stars);
      for (let i=0;i<n;i++){
        const x = Math.floor(sr()*W), y = Math.floor(sr()*(SKY - 20)), b = sr();
        put(x, y, hx(b < 0.15 ? '#ffffff' : b < 0.55 ? '#c9d3ff' : '#8d98c8'));
        if (b < 0.3) stars.push({x, y, ph: sr()*6.28, c: b < 0.15 ? '#ffffff' : '#dfe5ff'});
      }
    }
    if (PH.sun){
      const sx = PH.sun.x < 1 && PH.sun.x > 0 ? Math.round(W * PH.sun.x) : (PH.sun.x < 0 ? W + PH.sun.x : PH.sun.x);
      const sy = PH.sun.y < 0 ? SKY + PH.sun.y : PH.sun.y, c = PH.sun.c.map(s => hx(tint(s)));
      for (let y=sy-11;y<=sy+11;y++) for (let x=sx-11;x<=sx+11;x++){
        if (x < 0 || x >= W || y < 0 || y >= SKY) continue; const d = Math.hypot(x - sx, y - sy);
        if (d <= 4.5) put(x, y, c[0]); else if (d <= 6.5) put(x, y, c[1]); else if (d <= 9 && bay[y%4][x%4] < 6) put(x, y, c[2]);
      }
    }
    if (PH.moon){
      const mx = Math.round(W * 0.62), my = 12;
      for (let y=my-9;y<=my+9;y++) for (let x=mx-9;x<=mx+9;x++){
        if (x < 0 || x >= W || y < 0) continue;
        const d = Math.hypot(x - mx, y - my), cut = Math.hypot(x - mx - 2.5, y - my + 1.5);
        if (d <= 4.6 && cut > 4.1) put(x, y, hx(d > 3.6 ? '#e8e2bd' : '#fbf6d8'));
        else if (d <= 7.5 && d > 4.6 && bay[y%4][x%4] < 3) put(x, y, hx('#3a4677'));
      }
    }
    backdrop(put, bay);
    const gc = site.ground.map(hx);
    const eraCols = ERAS.map(e => ecol(e).map(hx)), lineCols = ERAS.map(e => hx(mix(ecol(e)[1], '#000000', 0.25)));
    for (let x=0;x<W;x++){
      const bnd = ERAS.map((_, i) => i === 0 ? 0 : boundary(i, x));
      for (let y=0;y<(shallow ? 4 : DEPTH);y++){
        let ei = 0; for (let i=1;i<ERAS.length;i++) if (y >= bnd[i]) ei = i;
        const cols = eraCols[ei], hv = h2(x, y, 1);
        let col = cols[0];
        if (ei > 0 && y === bnd[ei]) col = lineCols[ei];
        else {
          const band = (y + Math.round(2*Math.sin(x*0.09 + ei*2))) % 11;
          if (band === 0 && hv < 0.75) col = cols[1];
          else if (band === 1 && hv < 0.35) col = cols[2];
          else if (hv < 0.06) col = cols[1];
          else if (hv > 0.95) col = cols[2];
        }
        put(x, SKY + y, col);
      }
      put(x, SKY, gc[h2(x, 0, 2) < 0.25 ? 1 : 0]);
      put(x, SKY + 1, gc[1]);
      put(x, SKY + 2, gc[2]);
      if (h2(x, 1, 3) < 0.3) put(x, SKY + 3, gc[2]);
    }
    g.putImageData(img, 0, 0);
    if (site.ship) stamp(g, site.ship, site.ppal, cx + 5, SKY - 12 - site.ship.length + 1);  // in the gap between the digger and the sign

    const rnd = mulberry32(20261122);
    const nearShaft = (x0, x1) => x1 > sL - 3 && x0 < sR + 3;
    // keep the era labels (left) and depth marks (right) readable: nothing is drawn over them
    const room = sL - 5, labels = [];
    for (let i=0;i<ERAS.length;i++){
      const e = ERAS[i], y = SKY + Math.floor(e.top / MPX) + (i === 0 ? 6 : 4);
      const lab = textW(e.label) <= room ? e.label : e.short;
      labels.push({lab, y, rect: [0, y - 2, Math.max(textW(lab), textW(e.top + 'M')) + 4, y + 14]});
    }
    const busy = labels.map(l => l.rect);
    for (let m=100;m<=860;m+=100){ const y = SKY + Math.floor(m / MPX), s = m + 'M'; busy.push([W - 7 - textW(s), y - 4, W, y + 5]); }
    const onLabel = (x0, y0, x1, y1) => busy.some(r => x1 > r[0] && x0 < r[2] && y1 > r[1] && y0 < r[3]);
    g.fillStyle = '#3e2614';
    for (let i=0;i<Math.floor(W/8);i++){
      let x = Math.floor(rnd()*W); const len = 4 + Math.floor(rnd()*12);
      if (onLabel(x - 2, SKY + 3, x + 3, SKY + 3 + len)) continue;
      for (let k=0;k<len;k++){ g.fillRect(x, SKY + 3 + k, 1, 1); if (rnd() < 0.3) x += rnd() < 0.5 ? -1 : 1; }
    }
    for (let i=0;i<ERAS.length-1;i++){
      const top = Math.floor(ERAS[i].top / MPX) + 4, bot = Math.floor(ERAS[i+1].top / MPX) - 3;
      const n = Math.round(W * (bot - top) / (i >= 6 ? 120 : 220));
      for (let k=0;k<n;k++){
        const x = Math.floor(rnd()*(W - 3)), y = SKY + top + Math.floor(rnd()*(bot - top));
        const w = 2 + (rnd() < 0.4 ? 1 : 0), hh = rnd() < 0.5 ? 1 : 2;
        if (onLabel(x, y, x + w, y + hh + 1)) continue;
        const base = mix(ecol(ERAS[i])[2], '#9a9288', 0.55);
        g.fillStyle = base; g.fillRect(x, y, w, hh);
        g.fillStyle = mix(base, '#ffffff', 0.3); g.fillRect(x, y, 1, 1);
        g.fillStyle = mix(base, '#000000', 0.35); g.fillRect(x, y + hh, w, 1);
      }
    }
    for (let i=0;i<ERAS.length-1;i++){
      const e = ERAS[i]; if (!e.obj.length) continue;
      const top = Math.floor(e.top / MPX) + 6, bot = Math.floor(ERAS[i+1].top / MPX) - 9;
      const n = Math.max(2, Math.round(W / 38));
      for (let k=0;k<n;k++){
        const sp = sprCanvas(e.obj[Math.floor(rnd()*e.obj.length)]);
        let x, y, tries = 0;
        const bad = () => nearShaft(x, x + sp.width) || onLabel(x - 1, y - 1, x + sp.width + 1, y + sp.height + 1);
        do { x = 3 + Math.floor(rnd()*(W - sp.width - 6)); y = SKY + top + Math.floor(rnd()*Math.max(1, bot - top)); tries++; } while (bad() && tries < 14);
        if (bad()) continue;
        g.drawImage(sp, x, y);
      }
    }
    { const sp = sprCanvas('dino'); const x = sR + 6 + sp.width < W - 2 ? sR + 6 : 2; g.drawImage(sp, x, SKY + Math.floor(650 / MPX)); }
    for (let i=0;i<ERAS.length;i++){
      const e = ERAS[i], y = labels[i].y, lab = labels[i].lab;
      const dark = mix(ecol(e)[1], '#000000', 0.3);
      drawText(g, lab, 2, y, mix(ecol(e)[2], '#fff1d0', 0.5), dark);
      drawText(g, e.top + 'M', 2, y + 7, mix(ecol(e)[2], '#fff1d0', 0.25), dark);
    }
    for (let m=50;m<=860;m+=50){
      const y = SKY + Math.floor(m / MPX), e = eraAt(m);
      g.fillStyle = mix(ecol(e)[2], '#fff1d0', 0.35); g.fillRect(W - 3, y, 3, 1);
      if (m % 100 === 0){ const s = m + 'M'; drawText(g, s, W - 5 - textW(s), y - 2, mix(ecol(e)[2], '#fff1d0', 0.3), mix(ecol(e)[1], '#000000', 0.3)); }
    }
    drawCamp(g, rnd);
  }

  // the supply crate right of the tent: its left edge, and how high its top (with snow) is above the ground
  function crateX(){ return Math.max(3, cx - 46) + 21; }
  function crateH(){ return site.snowy ? 7 : 6; }
  function drawCamp(g, rnd){
    const base = SKY;
    for (let i=0;i<4;i++){
      const x = Math.floor(rnd()*W); if (x > cx - 30 && x < cx + 30) continue;
      const ty = base - 9 - Math.floor(rnd()*3);
      drawTree(g, x, ty);
    }
    const snow = '#f4f8fc', snowS = '#d8e3ee';
    const tx = Math.max(3, cx - 46), th = 12, apex = tx + 9;
    for (let r=0;r<th;r++){
      const half = Math.floor(r * 9 / (th - 1)), y = base - th + r;
      for (let x=apex-half;x<=apex+half;x++){
        let col = x < apex ? '#f1e3bd' : '#d7c38f';
        if (r % 4 === 2) col = site.tent[x < apex ? 0 : 1];
        if (x === apex - half || x === apex + half) col = '#5a3a20';
        if (site.snowy && r <= 2 - (x % 2)) col = x < apex ? snow : snowS;
        g.fillStyle = col; g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = PH.lights ? '#ffcf6a' : '#3e2614';
    for (let r=6;r<th;r++){ const half = Math.floor((r - 6)*3/5); g.fillRect(apex - half, base - th + r, half*2 + 1, 1); }
    g.fillStyle = '#5a3a20'; g.fillRect(apex, base - th - 3, 1, 3);
    g.fillStyle = site.flag; g.fillRect(apex + 1, base - th - 3, 3, 2);
    const crx = crateX();
    g.fillStyle = '#5a3a20'; g.fillRect(crx, base - 6, 7, 6);
    g.fillStyle = '#b07a42'; g.fillRect(crx + 1, base - 5, 5, 4);
    g.fillStyle = '#7d5230'; g.fillRect(crx + 1, base - 3, 5, 1); g.fillRect(crx + 3, base - 5, 1, 4);
    if (site.snowy){ g.fillStyle = snow; g.fillRect(crx, base - 7, 7, 1); if (!trophy) g.fillRect(crx + 1, base - 8, 4, 1); }
    // the best find in the museum on a red cushion on the crate (Spec 26)
    if (trophy){
      const top = base - crateH(), mini = TIERS[trophy].mini;
      g.fillStyle = '#a02a2a'; g.fillRect(crx + 1, top - 1, 5, 1); g.fillStyle = '#e04848'; g.fillRect(crx + 2, top - 1, 3, 1);
      g.drawImage(sprCanvas(mini), crx, top - 1 - SPR[mini].length);
    }
    const s = 'DUG UP', bw = textW(s) + 6, sx = cx + 22;
    if (sx + bw < W - 2){
      g.fillStyle = '#6e4524'; g.fillRect(sx + 2, base - 8, 1, 8); g.fillRect(sx + bw - 3, base - 8, 1, 8);
      g.fillStyle = '#5a3a20'; g.fillRect(sx, base - 17, bw, 10);
      g.fillStyle = '#c98a4a'; g.fillRect(sx + 1, base - 16, bw - 2, 8);
      g.fillStyle = '#e2a866'; g.fillRect(sx + 1, base - 16, bw - 2, 1);
      drawText(g, s, sx + 3, base - 14, '#3b2312');
      if (site.snowy){ g.fillStyle = snow; g.fillRect(sx, base - 18, bw, 1); g.fillRect(sx + 2, base - 19, bw - 7, 1); }
    }
    const fcols = site.flowers;
    for (let x=1;x<W-1;x++){
      if (x > sL - 2 && x < sR + 10) continue;
      const v = h2(x, 7, 9);
      if (v < 0.12){ g.fillStyle = site.ground[1]; g.fillRect(x, base - 1, 1, 1); if (v < 0.05) g.fillRect(x + 1, base - 2, 1, 1); }
      else if (v > 0.94 && fcols){ g.fillStyle = site.ground[2]; g.fillRect(x, base - 2, 1, 2); g.fillStyle = fcols[Math.floor(h2(x, 3, 4) * fcols.length)]; g.fillRect(x, base - 3, 1, 1); }
    }
    // props: left of the tent first, then right of the sign, so they never cover the shaft, the sign or the digger
    let left = tx - 2, right = sx + bw + 2;
    fireAt = null; decoLights = [];
    if (deco === 'bunting' || deco === 'lanterns'){
      // two ropes from the tent pole (below the flag) down to pegs on both sides of the tent; the crate starts at tx + 21
      const ropes = [[apex, base - th - 1, tx - 2, base - 1], [apex, base - th - 1, tx + 20, base - 1]];
      const cols = ['#e04848', '#ffd84a', '#4aa3df', '#6abe30'];
      ropes.forEach(([x0, y0, x1, y1], side) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        for (let k=0;k<=n;k++){
          const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n);
          g.fillStyle = '#e8d8b0'; g.fillRect(x, y, 1, 1);
          if (k < 2 || k > n - 2) continue;
          if (deco === 'bunting' && k % 3 === 0){
            g.fillStyle = cols[(k / 3 + side) % cols.length]; g.fillRect(x, y + 1, 2, 1); g.fillRect(x + (side ? 0 : 1), y + 2, 1, 1);
          } else if (deco === 'lanterns' && k % 5 === 2){
            g.fillStyle = '#5a3a20'; g.fillRect(x, y + 1, 2, 1);
            g.fillStyle = '#e04848'; g.fillRect(x, y + 2, 2, 2); g.fillStyle = '#ffcf6a'; g.fillRect(x, y + 2, 1, 1);
            g.fillStyle = '#a02a2a'; g.fillRect(x + 1, y + 3, 1, 1);
            decoLights.push([x + 1, y + 3]);
          }
        }
      });
    }
    if (deco === 'campfire'){
      // stones and two crossed logs; the flames are drawn every frame (drawFire). It takes the first place left of the tent.
      const w = 7, at = left - w >= 1 ? left - w : right + w <= W - 2 ? right : -1;
      if (at >= 0){
        if (at < tx) left -= w + 3; else right += w + 3;
        stamp(g, ['.BbbbB.', 'xBbBbBx', 'zxXxXxz'], {b: '#9a6a44', B: '#5a3a20', x: '#9aa0a6', X: '#6b7177', z: '#c9ced2'}, at, base - 3);
        fireAt = [at + 1, base - 3];
      }
    }
    (site.props || []).forEach((rows, i) => {
      const w = rows[0].length, y = base - rows.length;
      const fitL = left - w >= 1, fitR = right + w <= W - 2;
      if (fitL && (i % 2 === 0 || !fitR)){ stamp(g, rows, site.ppal, left - w, y); left -= w + 3; }
      else if (fitR){ stamp(g, rows, site.ppal, right, y); right += w + 3; }
    });
  }

  // the campfire's flames (Spec 30): two frames over the logs at (x, y), the top of the logs on screen
  const FLAMES = [['..w..', '.yw..', '.yfy.', 'yffry', 'rfrfr'], ['...w.', '..wy.', '.yfy.', 'yfffy', 'rffrr']];
  const FLAME_PAL = {w: '#fff6c9', y: '#ffd84a', f: '#ff9a3c', r: '#e04848'};
  function drawFire(g, x, y, frame){ const rows = FLAMES[frame % 2]; stamp(g, rows, FLAME_PAL, x, y - rows.length + 1); }
  // flames and night glow for the decoration, every frame; y in the static layer is SKY-based, on screen it is - SKY - camR
  function drawDecoLive(camR, glow){
    const oy = -SKY - camR;
    if (fireAt && !glow){
      drawFire(ctx, fireAt[0], fireAt[1] + oy, Math.floor(t * 6) + (Math.floor(t * 2.3) % 3 === 0 ? 1 : 0));
      if (Math.floor(t * 3) % 4 === 0){ ctx.fillStyle = '#ffb347'; ctx.fillRect(fireAt[0] + 2 + (Math.floor(t * 7) % 3) - 1, fireAt[1] + oy - 6 - Math.floor((t * 9) % 4), 1, 1); }
    }
    if (!glow || !PH.lights) return;
    const lights = decoLights.map(p => [p[0], p[1], 6, 0.3]).concat(fireAt ? [[fireAt[0] + 2, fireAt[1] - 2, 16, 0.38]] : []);
    for (const [x, y0, r, a] of lights){
      const y = y0 + oy; if (y < -r || y > H + r) continue;
      const gl = ctx.createRadialGradient(x, y, 1, x, y, r); gl.addColorStop(0, 'rgba(255,196,110,' + a + ')'); gl.addColorStop(1, 'rgba(255,196,110,0)');
      ctx.fillStyle = gl; ctx.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
    }
  }

  /* ---------- per-frame drawing ---------- */
  function camTarget(){ return Math.max(-SKY, Math.min(feetW() - H * 0.64, DEPTH - H)); }
  function snapCam(){ cam = camTarget(); }

  function drawShaft(camR, feet){
    const top = -camR, bot = feet - camR;
    if (feet <= 0) return;
    const y0 = Math.max(top, 0), y1 = Math.min(bot, H);
    for (let y=y0;y<y1;y++){
      const wy = y + camR;
      const l = sL + (h2(1, wy, 11) < 0.35 ? 1 : 0), r = sR - (h2(2, wy, 12) < 0.35 ? 1 : 0);
      ctx.fillStyle = '#21140b'; ctx.fillRect(l, y, r - l + 1, 1);
      ctx.fillStyle = '#170d07'; ctx.fillRect(l, y, 2, 1); ctx.fillRect(r - 1, y, 2, 1);
      ctx.fillStyle = '#4a2e1a'; ctx.fillRect(l - 1, y, 1, 1); ctx.fillRect(r + 1, y, 1, 1);
      if (h2(3, wy, 5) < 0.4){ ctx.fillStyle = '#2c1b0f'; ctx.fillRect(l + 2 + Math.floor(h2(4, wy, 6) * (r - l - 4)), y, 1, 1); }
    }
    // support posts
    ctx.fillStyle = '#6e4524'; ctx.fillRect(sL + 1, y0, 1, y1 - y0); ctx.fillRect(sR - 1, y0, 1, y1 - y0);
    // ladder
    ctx.fillStyle = '#7d5230'; ctx.fillRect(sL + 3, y0, 1, y1 - y0); ctx.fillRect(sL + 7, y0, 1, y1 - y0);
    ctx.fillStyle = '#b07a42';
    for (let y=y0;y<y1;y++) if (((y + camR) % 4) === 0){ ctx.fillRect(sL + 3, y, 5, 1); }
    // beams + lanterns
    for (let wy = 34; wy < feet - 4; wy += 60){
      const y = wy - camR; if (y < -8 || y > H + 8) continue;
      ctx.fillStyle = '#a8743e'; ctx.fillRect(sL + 1, y, sR - sL - 1, 1);
      ctx.fillStyle = '#7d5230'; ctx.fillRect(sL + 1, y + 1, sR - sL - 1, 2);
      ctx.fillStyle = '#4a2e18'; ctx.fillRect(sL + 1, y + 3, sR - sL - 1, 1);
      const lx = sR - 4, ly = y + 5;
      ctx.fillStyle = 'rgba(255,190,90,0.10)'; ctx.beginPath(); ctx.arc(lx + 1, ly + 2, 10, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,205,120,0.16)'; ctx.beginPath(); ctx.arc(lx + 1, ly + 2, 5, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#3b2312'; ctx.fillRect(lx + 1, y + 4, 1, 1);
      ctx.drawImage(sprCanvas('lantern'), lx, ly);
    }
    // rim + floor
    if (top >= 0 && top < H){ ctx.fillStyle = ecol(ERAS[0])[1]; ctx.fillRect(sL - 1, top, sR - sL + 3, 1); }
    if (bot >= 0 && bot < H){
      const ec = ecol(eraAt(depth));
      ctx.fillStyle = ec[1]; ctx.fillRect(sL, bot, sR - sL + 1, 1);
      ctx.fillStyle = ec[2];
      for (let x=sL+1;x<sR;x++) if (h2(x, feet, 7) < 0.25) ctx.fillRect(x, bot - 1, 1, 1);
    }
  }
  function drawHeap(camR){
    const mh = Math.min(8, Math.floor(depth / 45)); if (!mh) return;
    const gy = -camR, hc = ecol(ERAS[0]);
    for (let r=0;r<mh;r++){
      const y = gy - 1 - r; if (y < 0 || y >= H) continue;
      const w = (mh - r) * 2 + 1;
      for (let k=0;k<w;k++){ const x = sR + 2 + k; ctx.fillStyle = h2(x, r, 8) < 0.2 ? hc[1] : (r === mh - 1 || k === w - 1 ? hc[2] : hc[0]); ctx.fillRect(x, y, 1, 1); }
    }
  }
  /* ---------- the pet (Spec 24): next to the digger at camp, at the rim of the shaft while digging, hops on a find ----------
     It keeps to the right of the digger and faces left, towards the digger or down the shaft (Spec 28): on the left
     it stood in front of the supply crate and the trophy on it. */
  function petSpot(){ return depth > 0.5 || job ? sR + 2 : cx + 7; }
  function updatePet(dt){
    if (!pet) return;
    const to = petSpot();
    if (petX == null || Math.abs(to - petX) < 0.5) petX = to;
    else petX += Math.sign(to - petX) * Math.min(Math.abs(to - petX), 26 * dt);
  }
  function petHop(tier){
    if (!pet || tier <= 0) return;
    petHopT = t; petHops = tier >= 5 ? 3 : tier >= 3 ? 2 : 1;
    if (tier >= 4 && petX != null) emit({type:'heart', x: petX + 3, y: -pet.frames[0].length - 2, vx: 0, vy: -9, g: 0, life: 1.3, size: 1, col: '#e04848'});
  }
  function drawPet(camR){
    if (!pet || petX == null) return;
    const gy = -camR; if (gy < -2 || gy > H + 14) return;
    const to = petSpot(), moving = Math.abs(to - petX) >= 0.5;
    const hk = (t - petHopT) / 0.3, hopping = hk >= 0 && hk < petHops;
    const wag = (t % 4) < 1.2 && Math.floor(t * 5) % 2 === 1;   // wags in short bursts, not all the time
    let rows = pet.frames[(moving ? Math.floor(t * 8) % 2 === 1 : hopping || wag) ? 1 : 0];
    if (!moving || to < petX) rows = rows.map(r => r.split('').reverse().join(''));   // faces left, except while walking right
    const dy = hopping ? -Math.round(Math.sin((hk % 1) * Math.PI) * 4) : 0;
    stamp(ctx, rows, petPal, Math.round(petX), gy - rows.length + dy);
  }

  // snow or petals over the camp; cosmetic, so Math.random is fine (nothing here has to match between players)
  const LEAVES = ['#e07a2c', '#c8442f', '#d9a03a', '#8a5a36'];
  function initFall(){
    fall = [];
    if (!site.fall) return;
    if (site.fall === 'rain' || site.fall === 'leaves'){
      // Spec 27: fast, slanting rain over Stonehenge; slow autumn leaves drifting over Haunted Hill
      const rain = site.fall === 'rain', n = Math.round(W * (rain ? 0.3 : 0.12));
      for (let i=0;i<n;i++) fall.push({x: Math.random() * W, y: -Math.random() * SKY, v: rain ? 70 + Math.random() * 30 : 5 + Math.random() * 5,
        drift: rain ? -14 : 4 + Math.random() * 6, ph: Math.random() * 6.28, big: Math.random() < 0.3});
      return;
    }
    const petals = site.fall === 'petals', n = Math.round(W * (petals ? 0.18 : 0.35));
    for (let i=0;i<n;i++) fall.push({x: Math.random() * W, y: -Math.random() * SKY, v: petals ? 4 + Math.random() * 4 : 5 + Math.random() * 7,
      drift: petals ? 5 + Math.random() * 4 : 0, ph: Math.random() * 6.28, big: Math.random() < 0.2});
  }
  function drawFall(camR){
    if (!fall.length || camR >= 0) return;
    const petals = site.fall === 'petals';
    for (const f of fall){
      const x = Math.round(f.x), y = Math.round(f.y - camR); if (y < 0 || y >= H) continue;
      if (site.fall === 'rain'){ ctx.globalAlpha = 0.55; ctx.fillStyle = '#d4e2f0'; ctx.fillRect(x, y, 1, f.big ? 3 : 2); ctx.globalAlpha = 1; }
      else if (site.fall === 'leaves'){ ctx.fillStyle = LEAVES[Math.floor(f.ph) % LEAVES.length]; if (Math.floor(t * 2.5 + f.ph) % 2) ctx.fillRect(x, y, 2, 1); else ctx.fillRect(x, y, 1, 2); }
      else if (petals){ ctx.fillStyle = f.big ? '#f7b6cb' : '#ffd6e2'; if (Math.floor(t * 3 + f.ph) % 2) ctx.fillRect(x, y, 2, 1); else ctx.fillRect(x, y, 1, 1); }
      else { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 1, 1); if (f.big){ ctx.globalAlpha = 0.5; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); ctx.globalAlpha = 1; } }
    }
  }
  function drawSky(camR){
    for (const c of clouds.slice(0, site.clouds != null ? site.clouds : clouds.length)){
      const y = Math.round(c.y - SKY - camR); if (y > H || y < -8) continue;
      const x = Math.round(c.x), w = c.w;
      ctx.fillStyle = tint(PH.cloud[0]); ctx.fillRect(x + 3, y, w - 7, 1); ctx.fillRect(x + 1, y + 1, w - 3, 1); ctx.fillRect(x, y + 2, w, 2);
      ctx.fillStyle = tint(PH.cloud[1]); ctx.fillRect(x + 1, y + 4, w - 2, 1);
    }
    for (const s of stars){
      const y = s.y - SKY - camR; if (y < 0 || y >= H) continue;
      const v = Math.sin(t * 1.7 + s.ph);
      if (v > 0.55){ ctx.fillStyle = s.c; ctx.fillRect(s.x, y, 1, 1); if (v > 0.93){ ctx.globalAlpha = 0.5; ctx.fillRect(s.x - 1, y, 3, 1); ctx.fillRect(s.x, y - 1, 1, 3); ctx.globalAlpha = 1; } }
    }
    if (!PH.birds && !site.bats) return;   // bats (Spec 27) are out at any hour
    ctx.fillStyle = site.bird || '#3b2a2a';
    for (const b of birds){
      const y = Math.round(b.y - SKY - camR), x = Math.round(b.x); if (y > H || y < -4) continue;
      if (Math.floor(t * (site.bats ? 9 : 4) + b.ph) % 2){ ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); }
      else { ctx.fillRect(x - 2, y + 1, 2, 1); ctx.fillRect(x + 1, y + 1, 2, 1); ctx.fillRect(x, y, 1, 1); }
      if (site.bats) ctx.fillRect(x, y + 1, 1, 1);   // a body between the wings
    }
  }

  function update(dt){
    t += dt;
    phaseCheck -= dt;
    if (phaseCheck <= 0){ phaseCheck = 20; const ph = forcedPhase || phaseAt(new Date()); if (ph !== phase){ phase = ph; PH = PHASES[ph]; build(); } }
    stepAnim(dt);
    const diff = depthT - depth;
    depth = Math.abs(diff) < 0.05 ? depthT : depth + diff * Math.min(1, dt * 9);
    cam += (camTarget() - cam) * Math.min(1, dt * 7);
    updateParts(dt);
    updatePet(dt);
    for (const c of clouds){ c.x += c.v * dt; if (c.x > W + 4) c.x = -c.w - 4; }
    for (const b of birds){ b.x += b.v * dt; if (b.x > W + 6){ b.x = -6; b.y = 12 + Math.random()*22; } }
    for (const f of fall){
      f.y += f.v * dt; f.x += (Math.sin(t * 1.4 + f.ph) * 3 + f.drift) * dt;
      if (f.y >= -0.5){ f.y = -SKY - Math.random() * 8; f.x = Math.random() * W; }
      if (f.x > W + 2) f.x -= W + 4; else if (f.x < -2) f.x += W + 4;
    }
    blink -= dt; if (blink < -0.14) blink = 2.5 + Math.random()*3;
    if (skin.sparkle && Math.random() < dt * 2.2) emit({type:'twinkle', x: charX() + Math.random()*16 - 8, y: feetW() - 3 - Math.random()*18, vx: 0, vy: -5, g: 0, life: 0.5, size: 1, col: '#fff6c9', ph: Math.random()*6});
    shakeT = Math.max(0, shakeT - dt);
    flashA = Math.max(0, flashA - dt * 1.6);
    gloomA = Math.max(0, gloomA - dt * 0.45);
  }

  function draw(){
    const camR = Math.round(cam), feet = Math.round(feetW());
    const sh = shakeT > 0 ? ((Math.floor(t * 60) % 2) ? 1 : -1) : 0;
    ctx.save(); ctx.translate(sh, shakeT > 0.1 ? (Math.floor(t * 50) % 2) : 0);
    ctx.drawImage(off, 0, camR + SKY, W, H, 0, 0, W, H);
    drawSky(camR);
    // a crown on the crate glints now and then, on one of its three points in turn
    if (trophy === 6 && t % 2.6 < 0.36){
      const k = t % 2.6, gx = crateX() + [1, 3, 5][Math.floor(t / 2.6) % 3], gy = -camR - crateH() - 1 - SPR.crownM.length + 1;
      if (gy > -2 && gy < H + 2){
        ctx.fillStyle = '#ffffff';
        if (k < 0.08 || k > 0.28) ctx.fillRect(gx, gy, 1, 1); else { ctx.fillRect(gx - 1, gy, 3, 1); ctx.fillRect(gx, gy - 1, 1, 3); }
      }
    }
    if (deco !== 'none') drawDecoLive(camR, false);
    drawShaft(camR, feet);
    drawHeap(camR);
    drawPet(camR);
    const fx = charX(), fy = feet - camR;
    drawRig(fx, fy);
    drawParts(camR, false);
    drawFall(camR);
    if (PH.amb){
      const gy = -camR + 4;
      if (gy > 0){
        ctx.fillStyle = PH.amb; ctx.fillRect(-2, -2, W + 4, Math.min(H + 2, gy + 2));
        const fade = ctx.createLinearGradient(0, gy, 0, gy + 12); fade.addColorStop(0, PH.amb); fade.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fade; ctx.fillRect(-2, gy, W + 4, 12);
      }
      if (PH.lights && -camR > 0){
        const tx = Math.max(3, cx - 46) + 9, ty = -camR - 3;
        const gl = ctx.createRadialGradient(tx, ty, 1, tx, ty, 14); gl.addColorStop(0, 'rgba(255,196,110,0.32)'); gl.addColorStop(1, 'rgba(255,196,110,0)');
        ctx.fillStyle = gl; ctx.fillRect(tx - 15, ty - 15, 30, 30);
        if (deco !== 'none') drawDecoLive(camR, true);
      }
    }
    if (feet <= 6 && lampPos && PH.lights){
      const [x0, y0] = lampPos;
      ctx.fillStyle = 'rgba(255,236,170,0.14)'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 30, y0 + 2); ctx.lineTo(x0 + 26, y0 + 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,200,0.13)'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 18, y0 + 4); ctx.lineTo(x0 + 15, y0 + 13); ctx.closePath(); ctx.fill();
    }
    if (feet > 6){
      const surf = Math.max(0, -camR), dark = Math.min(0.52, 0.1 + depth / 1400);
      const gx = fx, gy = fy - 10;
      const grad = ctx.createRadialGradient(gx, gy, 5, gx, gy, 52);
      grad.addColorStop(0, 'rgba(255,196,120,0.10)');
      grad.addColorStop(0.32, 'rgba(18,10,28,0)');
      grad.addColorStop(1, 'rgba(18,10,28,' + dark.toFixed(3) + ')');
      ctx.fillStyle = grad; ctx.fillRect(-2, surf, W + 4, H - surf + 2);
      if (lampPos){
        const [x0, y0] = lampPos, k = Math.max(Math.min(1, depth / 160), PH.lights ? 0.7 : 0);
        ctx.fillStyle = 'rgba(255,236,170,' + (0.2 * k).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 30, y0 + 2); ctx.lineTo(x0 + 26, y0 + 22); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,246,200,' + (0.18 * k).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 18, y0 + 4); ctx.lineTo(x0 + 15, y0 + 13); ctx.closePath(); ctx.fill();
      }
    }
    if (gloomA > 0){ ctx.fillStyle = 'rgba(16,20,44,' + gloomA.toFixed(3) + ')'; ctx.fillRect(-2, -2, W + 4, H + 4); }
    drawItem(fx, fy, camR);
    drawParts(camR, true);
    if (floatTxt){
      const a = t - floatTxt.t0;
      if (a > 1.6) floatTxt = null;
      else if (!(a > 1.2 && Math.floor(a * 16) % 2)) drawText(ctx, floatTxt.s, fx + 1 - textW(floatTxt.s) / 2, fy - 38 - Math.min(8, a * 16), '#ffd84a', PAL.o);
    }
    ctx.restore();
    if (flashA > 0){ ctx.fillStyle = 'rgba(255,250,225,' + flashA.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    // HUD
    const label = Math.round(depth) + 'M', bw = textW(label) + 5;
    ctx.fillStyle = 'rgba(30,18,10,0.78)'; ctx.fillRect(W - bw - 6, 3, bw, 9);
    drawText(ctx, label, W - bw - 3, 5, '#ffd84a');
  }

  function loop(now){
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  /* ---------- digging jobs ---------- */
  function strikeLanded(per, lastHit){
    if (!job) return;
    const a = pose.ang * Math.PI / 180;
    const tipX = charX() + pose.p0[0] + Math.cos(a)*SHOVEL, fl = feetW();
    const rock = lastHit && job.tier === 0;
    depthT = Math.min(job.target, depthT + per);
    impactFX(tipX, fl, rock);
    hooks.impact(depthT);
    if (!lastHit) return;
    if (rock){
      hooks.clonk(); exclT = t;
      queue('recoil', 0.1, 'out'); queue('shrug', 0.18, 'out', resolve); queue('shrug', 0.9, 'lin'); queue('idle', 0.3, 'io');
    } else {
      depthT = job.target;
      item = {tier: job.tier, t0: t, from: [tipX, fl - 2]};
      for (let i=0;i<6;i++) emit({type:'twinkle', x: tipX + Math.random()*8 - 4, y: fl - 2 - Math.random()*6, vx: 0, vy: -10, g: 0, life: 0.4, size: 1, col: '#fff6c9', ph: Math.random()*6});
      queue('holdup', 0.24, 'out', resolve); queue('holdup', 1.4, 'lin'); queue('idle', 0.3, 'io', release);
    }
  }
  function resolve(){
    if (!job || job.done) return;
    job.done = true;
    if (job.tier > 0){ floatTxt = {s: '+' + TIERS[job.tier].pts + 'M', t0: t}; celebrateFX(job.tier); petHop(job.tier); }
    hooks.find(job.tier);
    const cb = job.onFind; job.onFind = null; if (cb) cb();
  }
  function release(){ if (item) item.released = t; }

  return {
    hooks,
    init(){
      layout();
      let rz, lastW = window.innerWidth;
      window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) > 2 || !job){ lastW = window.innerWidth; layout(); } }, 200); });
      requestAnimationFrame(n => { last = n; loop(n); });
    },
    setDepth(m, instant){
      clearAnim(); job = null; item = null; floatTxt = null; pose = P.idle;
      depthT = Math.max(0, Math.min(m, 840));
      if (instant){ depth = depthT; parts = []; gloomA = 0; snapCam(); petX = null; }
    },
    dig(opts){
      if (job && !job.done) this.skip();
      clearAnim(); item = null; floatTxt = null;
      const tier = opts.tier, meters = opts.meters || 0, N = [2,2,2,3,3,4,5][tier] || 2, per = meters / N;
      job = {tier, onFind: opts.onFind, done: false, target: depthT + meters};
      queue('windup', 0.16, 'out');
      for (let i=0;i<N;i++){
        const lastHit = i === N - 1;
        queue('strike', 0.07, 'in', () => strikeLanded(per, lastHit));
        if (!lastHit){ queue('strike', 0.05, 'lin'); queue('scoop', 0.09, 'out'); queue('toss', 0.1, 'out', tossFX); queue('windup', 0.13, 'io'); }
      }
    },
    skip(){
      if (!job || job.done) return false;
      clearAnim(); depthT = job.target; depth = depthT; snapCam();
      if (job.tier === 0){ pose = P.shrug; exclT = t; hooks.clonk(); resolve(); queue('shrug', 0.8, 'lin'); queue('idle', 0.3, 'io'); }
      else { pose = P.holdup; item = {tier: job.tier, t0: t - 0.3, from: null}; resolve(); queue('holdup', 1.1, 'lin'); queue('idle', 0.3, 'io', release); }
      return true;
    },
    busy(){ return !!job && !job.done; },
    shrug(){
      clearAnim(); job = null; item = null; sweatT = t;
      queue('shrug', 0.2, 'out'); queue('shrug', 1.0, 'lin'); queue('idle', 0.3, 'io');
    },
    celebrate(tier){
      clearAnim(); job = null; floatTxt = null;
      if (!tier){ this.shrug(); return; }
      item = {tier, t0: t, from: [charX() + 8, feetW() - 2]};
      queue('holdup', 0.24, 'out', () => { celebrateFX(tier); petHop(tier); }); queue('holdup', 1.8, 'lin'); queue('idle', 0.3, 'io', release);
    },
    setSkin(id){ skin = skinById(id); },
    setTool(id){ tool = id || 'spade'; },
    setEffect(id){ effect = EFFECTS.some(x => x.id === id) ? id : 'confetti'; },
    // the tier of the best find in the museum, for the crate at camp (Spec 26); before init() it is only remembered
    setTrophy(tier){ tier = tier > 0 && TIERS[tier] ? tier : 0; if (tier === trophy) return; trophy = tier; if (off) build(); },
    // the icon of a find effect, centred in a small canvas (wardrobe, unlock box)
    previewEffect(c2, id){
      const e = EFFECTS.find(x => x.id === id) || EFFECTS[0], g = c2.getContext('2d');
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, c2.width, c2.height);
      stamp(g, e.icon, Object.assign({o: PAL.o}, e.pal), Math.floor((c2.width - e.icon[0].length) / 2), Math.floor((c2.height - e.icon.length) / 2));
    },
    setPet(id){ const p = PETS.find(x => x.id === id); pet = p && p.frames ? p : null; petPal = pet ? Object.assign({o: PAL.o}, pet.pal) : null; petX = null; },
    // a pet (or the empty bowl of "No pet") standing at the bottom of a small canvas
    previewPet(c2, id){
      const p = PETS.find(x => x.id === id) || PETS[0], rows = p.frames ? p.frames[0] : p.icon, g = c2.getContext('2d');
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, c2.width, c2.height);
      stamp(g, rows, Object.assign({o: PAL.o}, p.pal), Math.floor((c2.width - rows[0].length) / 2), c2.height - 1 - rows.length);
    },
    // dig site (Spec 21); before init() it is only remembered, and layout() builds it
    setSite(id){ const s = siteById(id); if (s === site) return; site = s; if (off){ build(); initFall(); } },
    site(){ return site.id; },
    // the camp of a site with the digger in front, for the wardrobe; the real scene is put back afterwards
    previewSite(c2, id, skinId, toolId, petId, decoId){
      const keep = [ctx, site, skin, tool, pose, blink, sweatT, exclT, lampPos, W, cx, sL, sR, off, stars, deco, fireAt, decoLights];
      try{
        W = c2.width; cx = Math.floor(W / 2); sL = cx - 13; sR = cx + 12; site = siteById(id);
        if (decoId !== undefined) deco = DECOS.some(x => x.id === decoId) ? decoId : 'none';
        build(true);
        ctx = c2.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, W, c2.height);
        const top = SKY + 4 - c2.height;
        ctx.drawImage(off, 0, top, W, c2.height, 0, 0, W, c2.height);
        if (fireAt) drawFire(ctx, fireAt[0], fireAt[1] - top, 0);
        const pp = PETS.find(x => x.id === petId);
        if (pp && pp.frames){ const rows = pp.frames[0].map(r => r.split('').reverse().join('')); stamp(ctx, rows, Object.assign({o: PAL.o}, pp.pal), cx + 7, SKY - top - rows.length); }
        skin = skinById(skinId); tool = toolId || 'spade'; pose = P.idle; blink = 1; sweatT = -99; exclT = -99;
        drawRig(charX(), SKY - top);
      } finally { [ctx, site, skin, tool, pose, blink, sweatT, exclT, lampPos, W, cx, sL, sR, off, stars, deco, fireAt, decoLights] = keep; }
    },
    // camp decoration (Spec 30); before init() it is only remembered
    setDeco(id){ id = DECOS.some(x => x.id === id) ? id : 'none'; if (id === deco) return; deco = id; if (off) build(); },
    // the tent of the current site with a decoration, cut from a site preview (wardrobe, unlock box)
    previewDeco(c2, id){
      const big = document.createElement('canvas'); big.width = 150; big.height = c2.height;
      this.previewSite(big, site.id, 'explorer', 'spade', 'none', id);
      const tx = Math.max(3, 75 - 46), g = c2.getContext('2d');
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, c2.width, c2.height);
      g.drawImage(big, tx - 12, 0, c2.width, c2.height, 0, 0, c2.width, c2.height);   // from left of the fire to the crate
    },
    // a tool on its own, slanting up to the right like an icon (wardrobe, unlock box)
    previewTool(c2, id){
      const keep = [ctx, skin, tool];
      try{
        ctx = c2.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, c2.width, c2.height);
        skin = SKINS[0]; tool = id;
        const tl = TOOLS.find(x => x.id === id);
        if (tl && tl.icon) stamp(ctx, tl.icon, Object.assign({o: PAL.o}, tl.ipal), (c2.width - tl.icon[0].length) >> 1, (c2.height - tl.icon.length) >> 1);
        else drawTool([3, c2.height - 4], -45, false, ERAS[0].c);
      } finally { [ctx, skin, tool] = keep; }
    },
    // force a time of day (tests); null goes back to the clock
    setPhase(name){ forcedPhase = PHASES[name] ? name : null; phaseCheck = 0; },
    phase(){ return phase; },
    // draw the archaeologist (idle, standing) into another canvas — used by the wardrobe
    preview(c2, id, toolId){
      const keep = [ctx, skin, tool, pose, blink, sweatT, exclT, lampPos];
      try{
        ctx = c2.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, c2.width, c2.height);
        skin = skinById(id); tool = toolId || 'spade'; pose = P.idle; blink = 1; sweatT = -99; exclT = -99;
        drawRig(Math.round(c2.width / 2) + 1, c2.height - 1);
      } finally { [ctx, skin, tool, pose, blink, sweatT, exclT, lampPos] = keep; }
    },
    // test helper: draw a pose at the surface without animating
    _pose(name){ clearAnim(); job = null; pose = P[name] || P.idle; }
  };
})();

/* =========================================================
   GAME
   ========================================================= */
const screens = {title: $('screen-title'), play: $('screen-play'), results: $('screen-results'), archive: $('screen-archive'), museum: $('screen-museum'), wardrobe: $('screen-wardrobe'), backup: $('screen-backup'), badges: $('screen-badges'), stats: $('screen-stats')};
function show(name){ for (const k in screens) screens[k].classList.toggle('hidden', k !== name); document.body.classList.toggle('playing', name === 'play' || name === 'results'); }

const state = {mode: null, prompts: [], idx: 0, rows: [], score: 0, t0: 0, timer: null, answered: false, revealAt: 0, dayKey: null, dayNum: 0, lastSec: 99, digging: false};
let toastTimer = null;

function getStats(){ return Object.assign({streak: 0, last: null, best: 0, digs: 0, bestStreak: 0, maxDepth: 0, perfect: 0}, store.get('dugup:stats', {})); }

/* ---------- museum: every real find, kept forever ---------- */
function museumGet(){ return store.get('dugup:museum', {}); }
// practice prompts never appear in real digs, so anything from them on the shelves came from practice
(function purgePractice(){ const m = museumGet(); let ch = false; for (const k in m) if (PRACTICE_IDS.includes(m[k].p)){ delete m[k]; ch = true; } if (ch) store.set('dugup:museum', m); })();
function museumAdd(p, a, tier){
  const m = museumGet(), k = p.id + '|' + a.display, e = m[k];
  if (e){ e.n = (e.n || 1) + 1; e.t = Math.max(e.t, tier); }
  else m[k] = {t: tier, p: p.id, q: p.q, w: a.wiki, a: a.display, n: 1, d: dateKey()};
  store.set('dugup:museum', m);
}
function museumCount(){ return Object.keys(museumGet()).length; }
// The find on display at camp (Spec 26): the highest tier, and of those the newest (finds saved before dates were
// kept count as the oldest), then by name, so the choice never depends on the order of the stored keys.
function bestFind(){
  const list = Object.values(museumGet()).filter(e => e && e.t > 0 && TIERS[e.t] && typeof e.a === 'string');
  list.sort((x, y) => y.t - x.t || String(y.d || '').localeCompare(String(x.d || '')) || x.a.localeCompare(y.a));
  return list[0] || null;
}
function applyTrophy(){ const b = bestFind(); Scene.setTrophy(b ? b.t : 0); }

/* ---------- outfits ---------- */
// What the player has done so far, read once for checking many goals. December digs are counted from the saved
// results (dugup:daily:YYYY-12-DD), so the December outfit needs no storage of its own (Spec 22).
// Spec 29 adds the total depth of every saved dig, how many rarities and categories the museum holds, and the
// number of badges earned. Badges never have a badge goal themselves, so counting them cannot go round in circles.
function progress(){
  const m = museumGet(), finds = Object.keys(m), days = store.keys().filter(k => /^dugup:daily:\d{4}-\d{2}-\d{2}$/.test(k));
  const tiers = new Set(), cats = new Set();
  finds.forEach(k => { const e = m[k]; if (!e) return; if (e.t >= 1 && e.t <= 6) tiers.add(e.t); if (PROMPT_BY_ID[e.p]) cats.add(PROMPT_BY_ID[e.p].cat); });
  const pr = {st: getStats(), museum: finds.length, legend: finds.filter(k => m[k] && m[k].t === 6).length,
    december: days.filter(k => /-12-\d{2}$/.test(k)).length,
    total: days.reduce((s, k) => { const v = store.get(k, null); return s + (v && typeof v.score === 'number' && isFinite(v.score) ? v.score : 0); }, 0),
    tiers: tiers.size, cats: cats.size, badges: 0};
  pr.badges = BADGES.filter(b => goalMet(b.req, pr)).length;
  return pr;
}
function goalHave(req, pr){
  if (!req) return 0;
  const r = req.type, st = pr.st;
  return r === 'digs' ? st.digs : r === 'streak' ? Math.max(st.bestStreak, st.streak) : r === 'museum' ? pr.museum : r === 'depth' ? st.maxDepth
    : r === 'perfect' ? st.perfect : r === 'december' ? pr.december : r === 'legend' ? pr.legend
    : r === 'total' ? pr.total : r === 'tiers' ? pr.tiers : r === 'cats' ? pr.cats : r === 'badges' ? pr.badges : 0;
}
function goalMet(req, pr){ return !req || goalHave(req, pr) >= req.n; }

// Everything with goals (Spec 23): one list, a storage key and a default each. A stored id that is unknown or
// not unlocked (yet) gives the default, so old and restored data always shows something valid (invariant 5).
const KINDS = {
  skin: {list: SKINS, key: 'dugup:skin', def: 'explorer', word: 'outfit', words: 'outfits', grid: 'wardGrid', sum: 'wardSummary',
         w: 22, h: 23, cls: 'ward-pic', on: 'Wearing', use: 'Wear', pic: (cv, id) => Scene.preview(cv, id, currentOf('tool')), apply: () => applySkin()},
  tool: {list: TOOLS, key: 'dugup:tool', def: 'spade', word: 'tool', words: 'tools', grid: 'toolGrid', sum: 'toolSummary',
         w: 20, h: 20, cls: 'tool-pic', on: 'Using', use: 'Use', pic: (cv, id) => Scene.previewTool(cv, id), apply: () => applyTool()},
  pet:  {list: PETS, key: 'dugup:pet', def: 'none', word: 'pet', words: 'pets', grid: 'petGrid', sum: 'petSummary',
         w: 16, h: 13, cls: 'pet-pic', on: 'Chosen', use: 'Choose', pic: (cv, id) => Scene.previewPet(cv, id), apply: () => applyPet()},
  // choosing an effect shows it straight away: the digger holds up a Forgotten by History find, the only tier every effect plays on
  fx:   {list: EFFECTS, key: 'dugup:fx', def: 'confetti', word: 'effect', words: 'effects', grid: 'fxGrid', sum: 'fxSummary',
         w: 15, h: 13, cls: 'fx-pic', on: 'Chosen', use: 'Choose', pic: (cv, id) => Scene.previewEffect(cv, id), apply: () => { applyEffect(); Scene.celebrate(6); }},
  // Spec 30: unlocked by badges
  deco: {list: DECOS, key: 'dugup:deco', def: 'none', word: 'decoration', words: 'decorations', grid: 'decoGrid', sum: 'decoSummary',
         w: 44, h: 26, cls: 'deco-pic', on: 'Chosen', use: 'Choose', pic: (cv, id) => Scene.previewDeco(cv, id), apply: () => applyDeco()}
};
function itemOf(kind, id){ const L = KINDS[kind].list; return L.find(x => x.id === id) || L[0]; }
function unlockedOf(kind, pr){ return KINDS[kind].list.filter(x => goalMet(x.req, pr)).map(x => x.id); }
function currentOf(kind, pr){ const K = KINDS[kind], id = store.get(K.key, K.def); return unlockedOf(kind, pr || progress()).includes(id) ? id : K.def; }
// 'kind:id' for everything unlocked; compared before and after a dig to tell what is new
function unlockedKeys(){
  const pr = progress();
  return Object.keys(KINDS).reduce((a, k) => a.concat(unlockedOf(k, pr).map(id => k + ':' + id)), [])
    .concat(BADGES.filter(b => goalMet(b.req, pr)).map(b => 'badge:' + b.id));
}
function unlockedIds(){ return unlockedOf('skin', progress()); }
function currentSkin(){ return currentOf('skin'); }
function applySkin(){ const id = currentSkin(); Scene.setSkin(id); $('logoIcon').src = headURL(skinById(id)); }
function applyTool(){ Scene.setTool(currentOf('tool')); }
function applyPet(){ Scene.setPet(currentOf('pet')); }
function applyEffect(){ Scene.setEffect(currentOf('fx')); }
function applyDeco(){ Scene.setDeco(currentOf('deco')); }
// a small picture of anything with goals, for the unlock box
function itemURL(kind, id){
  if (kind === 'skin') return headURL(skinById(id));
  const K = KINDS[kind], c = document.createElement('canvas'); c.width = K.w; c.height = K.h; K.pic(c, id);
  try{ return c.toDataURL(); }catch(e){ return ''; }
}

/* ---------- badges (Spec 29) ---------- */
// A medal of 16×21: a striped ribbon, then a round disc in the badge's metal, lit from the top left, with a ring
// and the emblem in the middle. Drawn into a new canvas each time; the badge screen and the unlock box are rare.
function medalCanvas(b){
  const c = document.createElement('canvas'); c.width = 16; c.height = 21;
  const g = c.getContext('2d'), m = MEDAL[b.metal] || MEDAL.bronze;
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (let y=0;y<8;y++) for (let x=4;x<12;x++) px(x, y, x === 4 || x === 11 ? PAL.o : x < 6 || x > 9 ? '#3a6fd8' : '#c8442f');
  for (let y=6;y<21;y++) for (let x=0;x<16;x++){
    const d = Math.hypot(x - 7.5, y - 13.5);
    if (d > 7.6) continue;
    const lit = (x - 7.5) + (y - 13.5) < -3, dark = (x - 7.5) + (y - 13.5) > 4;
    px(x, y, d > 6.6 ? PAL.o : d > 5.6 && d <= 6.6 ? m[1] : lit ? m[2] : dark ? m[1] : m[0]);
  }
  const e = sprCanvas(b.emb);
  g.drawImage(e, 8 - Math.ceil(e.width / 2), 14 - Math.ceil(e.height / 2));
  return c;
}
function medalURL(b){ try{ return medalCanvas(b).toDataURL(); }catch(e){ return ''; } }
function openBadges(){
  const pr = progress(), g = $('badgeGrid'); g.innerHTML = '';
  for (const b of BADGES){
    const ok = goalMet(b.req, pr), have = goalHave(b.req, pr);
    const card = document.createElement('div'); card.className = 'ward-card badge-card' + (ok ? ' on' : ' locked');
    const cv = medalCanvas(b); cv.className = 'px badge-pic';
    if (!ok){ const x = cv.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(43,26,16,0.82)'; x.fillRect(0, 0, cv.width, cv.height); }
    card.appendChild(cv);
    const info = document.createElement('div'); info.className = 'ward-info';
    let h = '<b>' + esc(b.name) + '</b>';
    if (ok) h += '<span class="ward-desc">' + esc(b.desc) + '</span>';
    else {
      const pct = Math.min(100, Math.round(100 * have / b.req.n));
      h += '<span class="ward-req">' + REQ_TEXT[b.req.type](b.req.n) + '</span><span class="ward-bar"><i style="width:' + pct + '%"></i></span><span class="ward-prog">' +
        Math.min(have, b.req.n).toLocaleString('en-US') + ' / ' + b.req.n.toLocaleString('en-US') + (b.req.type === 'depth' || b.req.type === 'total' ? ' m' : '') + '</span>';
    }
    info.innerHTML = h; card.appendChild(info);
    g.appendChild(card);
  }
  $('badgeSummary').textContent = pr.badges + ' of ' + BADGES.length + ' badges earned.';
  show('badges'); window.scrollTo(0, 0);
}

/* ---------- stats (Spec 33): from the saved digs and the museum ---------- */
function savedDigs(){
  return store.keys().filter(k => /^dugup:daily:\d{4}-\d{2}-\d{2}$/.test(k)).map(k => ({key: k.slice(12), res: store.get(k, null)}))
    .filter(d => d.res && typeof d.res.score === 'number' && isFinite(d.res.score) && Array.isArray(d.res.rows));
}
// rows of the categories: {cat, n prompts dug, hit = something found}, best first; rows without a category are skipped
function catStats(digs){
  const by = {};
  digs.forEach(d => d.res.rows.forEach(r => {
    if (!r || typeof r.cat !== 'string') return;
    const c = by[r.cat] || (by[r.cat] = {cat: r.cat, n: 0, hit: 0}); c.n++; if (r.tier > 0) c.hit++;
  }));
  return Object.values(by).sort((a, b) => b.hit / b.n - a.hit / a.n || b.n - a.n || a.cat.localeCompare(b.cat));
}
function openStats(){
  const st = getStats(), digs = savedDigs(), m = Object.values(museumGet());
  const total = digs.reduce((s, d) => s + d.res.score, 0);
  const tile = (v, l) => '<div class="stat"><b>' + v + '</b><span>' + l + '</span></div>';
  $('statTiles').innerHTML = tile(st.digs || 0, 'digs') + tile(total.toLocaleString('en-US') + ' m', 'dug in total') +
    tile((digs.length ? Math.round(total / digs.length) : 0) + ' m', 'average dig') + tile((st.maxDepth || 0) + ' m', 'deepest dig') +
    tile(m.length, 'finds') + tile(Math.max(st.bestStreak || 0, st.streak || 0), 'best streak');
  // depth per day: one bar per day, no bar on a day without a dig, scaled to the deepest possible dig (700 m)
  const byKey = {}; digs.forEach(d => { byKey[d.key] = d.res.score; });
  const today = new Date(); today.setHours(12, 0, 0, 0);
  let h = '', played = 0;
  for (let k = 29; k >= 0; k--){
    const d = new Date(today); d.setDate(d.getDate() - k);
    const key = dateKey(d), s = byKey[key], label = DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + ': ' + (s == null ? 'no dig' : s + ' m');
    if (s != null) played++;
    h += '<span class="dbar' + (s == null ? ' none' : '') + '" title="' + esc(label) + '"><i style="height:' + (s == null ? 0 : Math.max(2, Math.round(s / (ROUND_SIZE * 100) * 100))) + '%"></i></span>';
  }
  $('depthChart').innerHTML = h;
  $('depthChart').setAttribute('aria-label', 'Depth per day for the last 30 days: ' + played + ' digs.');
  const first = new Date(today); first.setDate(first.getDate() - 29);
  $('depthFrom').textContent = first.getDate() + ' ' + MON[first.getMonth()];
  // finds by rarity, rarest first
  const byTier = [0,0,0,0,0,0,0]; m.forEach(e => { if (e && e.t >= 1 && e.t <= 6) byTier[e.t]++; });
  const maxT = Math.max(1, ...byTier);
  let tb = '';
  for (let t = 6; t >= 1; t--) tb += '<div class="hbar"><span class="hb-name"><img class="px" src="' + sprURL(TIERS[t].spr) + '" alt="">' + TIERS[t].name + '</span>' +
    '<span class="hb-track"><i style="width:' + Math.round(byTier[t] / maxT * 100) + '%"></i></span><span class="hb-val">' + byTier[t] + '</span></div>';
  $('tierBars').innerHTML = tb;
  const cats = catStats(digs);
  $('catBars').innerHTML = cats.length ? cats.map(c => '<div class="hbar"><span class="hb-name">' + esc(c.cat) + '</span><span class="hb-track"><i style="width:' + Math.round(c.hit / c.n * 100) + '%"></i></span>' +
    '<span class="hb-val">' + c.hit + ' of ' + c.n + '</span></div>').join('') : '<p class="small">Play a dig to see your categories.</p>';
  show('stats'); window.scrollTo(0, 0);
}

/* ---------- dig sites (Spec 21): no goals, every site is open ---------- */
// Christmas Camp is the default in December, but only for players who have not picked a site themselves (Spec 22).
// Spec 35: the same for Easter (Palm Sunday to Easter Monday) and the Lunar New Year (New Year's Day to the Lantern
// Festival, 15 days). Easter is worked out (the Gregorian computus); the lunar dates are a table, and after its last
// year the camp simply stays on the Meadow then.
const LUNAR_NY = {2027: [1, 6], 2028: [0, 26], 2029: [1, 13], 2030: [1, 3], 2031: [0, 23], 2032: [1, 11], 2033: [0, 31], 2034: [1, 19], 2035: [1, 8], 2036: [0, 28]};
function easterDate(y){
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19*a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2*e + 2*i - h - k) % 7, m = Math.floor((a + 11*h + 22*l) / 451);
  const month = Math.floor((h + l - 7*m + 114) / 31), day = (h + l - 7*m + 114) % 31 + 1;
  return new Date(y, month - 1, day, 12);
}
function defaultSite(d){
  d = d || new Date();
  if (d.getMonth() === 11) return 'yule';
  const y = d.getFullYear(), day = new Date(y, d.getMonth(), d.getDate(), 12), diff = (a, b) => Math.round((a - b) / 86400000);
  const ed = diff(day, easterDate(y)); if (ed >= -7 && ed <= 1) return 'easter';
  const ny = LUNAR_NY[y]; if (ny){ const ld = diff(day, new Date(y, ny[0], ny[1], 12)); if (ld >= 0 && ld <= 14) return 'lunar'; }
  return 'meadow';
}
function currentSite(){ const id = store.get('dugup:site', null); return SITES.some(s => s.id === id) ? id : defaultSite(); }
function applySite(){ Scene.setSite(currentSite()); }

/* ---------- backup: all progress as one text code (Spec 16) ---------- */
// The storage format is unchanged; the code is just its keys and values. A code can come from anyone, and the
// renderers put stored numbers into HTML unescaped, so decodeBackup checks the types and strips <>" from strings.
const BACKUP_PREFIX = 'DUGUP1.';
const BACKUP_KEY = /^dugup:(stats|museum|skin|site|tool|pet|fx|deco|muted|daily:\d{4}-\d{2}-\d{2})$/;
const BACKUP_IDS = ['dugup:skin', 'dugup:site', 'dugup:tool', 'dugup:pet', 'dugup:fx', 'dugup:deco'];   // chosen ids: kept only when they are strings
const BACKUP_BAD = 'The code is damaged. Copy all of it and try again.';
function encodeBackup(data){
  const bytes = new TextEncoder().encode(JSON.stringify({v: 1, data}));
  let bin = ''; for (let i=0;i<bytes.length;i++) bin += String.fromCharCode(bytes[i]);
  return BACKUP_PREFIX + btoa(bin);
}
function decodeBackup(code){
  const s = String(code || '').replace(/\s+/g, '');
  if (s.indexOf(BACKUP_PREFIX) !== 0) throw new Error('That is not a Dug Up backup code.');
  let obj;
  try{
    const bin = atob(s.slice(BACKUP_PREFIX.length)), bytes = new Uint8Array(bin.length);
    for (let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    obj = JSON.parse(new TextDecoder().decode(bytes));
  }catch(e){ throw new Error(BACKUP_BAD); }
  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const isNum = x => typeof x === 'number' && isFinite(x);
  const isTier = x => Number.isInteger(x) && x >= 0 && x < TIERS.length;
  const clean = x => typeof x === 'string' ? x.replace(/[<>"]/g, '') : Array.isArray(x) ? x.map(clean)
    : isObj(x) ? Object.keys(x).reduce((o, k) => { o[clean(k)] = clean(x[k]); return o; }, {}) : (typeof x === 'number' && !isFinite(x)) ? 0 : x;
  if (!isObj(obj) || obj.v !== 1 || !isObj(obj.data)) throw new Error(BACKUP_BAD);
  const data = {};
  for (const k in obj.data){
    if (!BACKUP_KEY.test(k)) continue;
    const v = clean(obj.data[k]);
    if (BACKUP_IDS.includes(k)){ if (typeof v === 'string') data[k] = v; }
    else if (k === 'dugup:muted'){ if (typeof v === 'boolean') data[k] = v; }
    else if (k === 'dugup:stats'){
      if (!isObj(v)) throw new Error(BACKUP_BAD);
      const st = {};
      ['streak', 'best', 'digs', 'bestStreak', 'maxDepth', 'perfect'].forEach(f => { if (isNum(v[f])) st[f] = v[f]; });
      if (typeof v.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.last)) st.last = v.last;
      data[k] = st;
    } else if (k === 'dugup:museum'){
      if (!isObj(v)) throw new Error(BACKUP_BAD);
      const m = {};
      for (const mk in v){
        const e = v[mk];
        if (isObj(e) && isTier(e.t) && e.t >= 1 && ['p', 'q', 'w', 'a'].every(f => typeof e[f] === 'string') && (e.n === undefined || isNum(e.n))) m[mk] = e;
      }
      data[k] = m;
    } else {
      if (isObj(v) && isNum(v.score) && Array.isArray(v.rows) && v.rows.every(r => isObj(r) && isTier(r.tier) && isNum(r.pts))) data[k] = v;
    }
  }
  if (!Object.keys(data).length) throw new Error('The code holds no progress.');
  return data;
}
function backupCode(){ const data = {}; store.keys().filter(k => BACKUP_KEY.test(k)).forEach(k => { data[k] = store.get(k, null); }); return encodeBackup(data); }
// Replaces this device's progress with the code's. Throws (and changes nothing) when the code is bad.
function restoreBackup(code){
  const data = decodeBackup(code);
  store.keys().filter(k => BACKUP_KEY.test(k)).forEach(k => store.remove(k));
  for (const k in data) store.set(k, data[k]);
  return data;
}
function openBackup(){
  $('backupCode').value = backupCode();
  $('backupMsg').textContent = '';
  show('backup'); window.scrollTo(0, 0);
}

function renderTitle(){
  const key = dateKey(), num = dayNumber();
  const saved = store.get('dugup:daily:' + key, null);
  $('btnDaily').textContent = saved ? ("Today's Dig #" + num + ' ✓ — results') : ("Today's Dig #" + num);
  const st = getStats();
  const streak = (st.last === key || st.last === yesterdayKey()) ? st.streak : 0;
  $('btnArchive').classList.toggle('hidden', num <= 1);
  const mc = museumCount();
  $('btnMuseum').textContent = mc ? 'Museum (' + mc + ')' : 'Museum';
  $('stats').innerHTML =
    '<div class="stat"><b>' + streak + '</b><span>day streak</span></div>' +
    '<div class="stat"><b>' + (st.best || 0) + ' m</b><span>deepest dig</span></div>' +
    '<div class="stat"><b>' + (st.digs || 0) + '</b><span>digs</span></div>';
}
function renderTierList(){
  let h = '';
  for (let i=1;i<TIERS.length;i++) h += '<li><img class="px" src="' + sprURL(TIERS[i].spr) + '" alt=""><span>' + TIERS[i].name + '<span class="pts">+' + TIERS[i].pts + ' m</span></span></li>';
  h += '<li><img class="px" src="' + sprURL('rock') + '" alt=""><span>Wrong or too slow<span class="pts">+0 m</span></span></li>';
  $('tierList').innerHTML = h;
}
function renderSoundBtn(){
  const m = Sound.isMuted(), b = $('btnSound');
  $('soundIcon').src = sprURL(m ? 'spkOff' : 'spk');
  b.setAttribute('aria-pressed', m ? 'false' : 'true');
  b.setAttribute('aria-label', m ? 'Sound is off — turn on' : 'Sound is on — turn off');
  b.title = m ? 'Sound off' : 'Sound on';
}

function startRound(mode, opt){
  if (mode === 'daily' || mode === 'archive'){
    const key = mode === 'daily' ? dateKey() : opt.key, num = mode === 'daily' ? dayNumber() : opt.num;
    const saved = store.get('dugup:daily:' + key, null);
    if (saved){ renderResults(saved, false); show('results'); window.scrollTo(0, 0); return; }
    state.dayKey = key; state.dayNum = num;
    state.prompts = dailyPrompts(num);
  } else {
    state.dayKey = null; state.dayNum = 0;
    state.prompts = practicePrompts();
  }
  Sound.start();
  state.mode = mode; state.idx = 0; state.rows = []; state.score = 0; state.unlocked0 = unlockedKeys();
  Scene.setDepth(0, true);
  show('play');
  window.scrollTo(0, 0);
  nextPrompt();
}

function nextPrompt(){
  const p = state.prompts[state.idx];
  $('digNum').textContent = 'DIG ' + (state.idx + 1) + '/' + ROUND_SIZE;
  $('promptCat').textContent = p.cat;
  $('promptText').textContent = p.q;
  $('promptHint').innerHTML = p.hint;
  $('scoreVal').textContent = state.score;
  $('revealArea').classList.add('hidden');
  $('digStatus').classList.add('hidden');
  $('askArea').classList.remove('hidden');
  $('toast').innerHTML = '';
  const inp = $('answer'); inp.value = ''; inp.disabled = false;
  inp.focus();
  state.answered = false; state.digging = false; state.lastSec = 99;
  state.t0 = performance.now();
  clearInterval(state.timer);
  tick();
  state.timer = setInterval(tick, 100);
}

function tick(){
  const left = Math.max(0, TIME_LIMIT - (performance.now() - state.t0) / 1000);
  const sec = Math.ceil(left);
  $('timerFill').style.width = (left / TIME_LIMIT * 100) + '%';
  $('timerSecs').textContent = sec;
  const tm = $('timer'); tm.classList.toggle('warn', left <= 15 && left > 7); tm.classList.toggle('low', left <= 7);
  if (sec !== state.lastSec){ if (sec <= 5 && sec > 0) Sound.tick(sec <= 3); state.lastSec = sec; }
  if (left <= 0) finishPrompt(null, true);
}

function toast(msg){
  const el = $('toast'); el.innerHTML = msg;
  const f = $('answerForm'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  Sound.amb();
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.innerHTML = ''; }, 3500);
}

function onSubmit(e){
  e.preventDefault();
  if (state.answered) return;
  const v = $('answer').value.trim();
  if (!v){ toast('Type an answer first!'); return; }
  const p = state.prompts[state.idx];
  const r = matchAnswer(p, v);
  if (r.type === 'amb'){ toast(r.msg); try{ $('answer').select(); }catch(_){} return; }
  finishPrompt(v, false, r);
}

function finishPrompt(input, timeout, res){
  if (state.answered) return;
  state.answered = true;
  clearInterval(state.timer);
  const p = state.prompts[state.idx];
  let tier = 0, a = null;
  if (!timeout && res && res.type === 'ok'){ a = res.answer; tier = tierOf(a); if (state.mode !== 'practice') museumAdd(p, a, tier); }
  const pts = TIERS[tier].pts;
  state.score += pts;
  state.rows.push({q: p.q, cat: p.cat, input: input || '', answer: a ? a.display : null, wiki: a ? a.wiki : null, tier, pts, timeout: !!timeout, views: a && a.views ? a.views : null});
  $('askArea').classList.add('hidden');
  try{ $('answer').blur(); }catch(e){}
  try{ window.scrollTo({top: 0, behavior: 'smooth'}); }catch(e){ window.scrollTo(0, 0); }
  const reveal = () => { state.digging = false; $('digStatus').classList.add('hidden'); renderReveal(p, input, timeout, res, a, tier); };
  if (timeout){ Sound.timeout(); Scene.shrug(); reveal(); return; }
  state.digging = true;
  $('digStatus').classList.remove('hidden');
  Scene.dig({tier, meters: pts, onFind: reveal});
}

function skipDig(){ if (state.digging) Scene.skip(); }

function sampleFinds(p, exclude, minTier, n){
  const pool = p.answers.filter(a => a !== exclude && tierOf(a) >= minTier);
  return shuffle(pool.slice(), Math.random).slice(0, n);
}
function findLinks(list){ return list.map(a => '<a href="' + wikiURL(a.wiki) + '" target="_blank" rel="noopener">' + esc(a.display) + '</a>').join(' · '); }

function renderReveal(p, input, timeout, res, a, tier){
  const T = TIERS[tier];
  const area = $('revealArea');
  area.className = 'reveal tier-' + tier;
  $('revealIcon').src = sprURL(T.spr);
  $('revealTier').textContent = timeout ? 'Out of time!' : T.name;
  $('revealPts').textContent = '+' + T.pts + ' m';
  let h = '';
  if (a){
    h += '<p class="found">You dug up <a href="' + wikiURL(a.wiki) + '" target="_blank" rel="noopener"><b>' + esc(a.display) + '</b></a></p>';
    const sum = summaryFor(p, a);
    if (sum) h += '<p class="summary">' + esc(sum) + ' <a href="' + wikiURL(a.wiki) + '" target="_blank" rel="noopener">Wikipedia</a></p>';
    h += '<p>' + TIER_BLURB[tier] + '</p>';
    if (a.views) h += '<p class="note">≈ ' + a.views.toLocaleString('en-US') + ' Wikipedia reads in 60 days (' + RARITY_MONTH + ')</p>';
    else h += '<p class="note">Rarity estimated from Wikipedia popularity.</p>';
    const deeper = sampleFinds(p, a, Math.max(5, Math.min(6, tier + 1)), 3);
    if (tier < 6 && deeper.length) h += '<p class="deeper">Deeper finds: ' + findLinks(deeper) + '</p>';
    else if (tier === 6) h += '<p class="deeper">Top of the dig. Nobody gets deeper than that.</p>';
  } else {
    if (timeout) h += '<p>The whistle blew before you struck anything.</p>';
    else if (res && res.type === 'nope') h += '<p class="found">' + esc(input) + '?</p><p>' + res.msg + '</p>';
    else {
      h += '<p class="found">' + esc(input) + '?</p><p>Not in our dig records for this one. Check your spelling &mdash; or our records may be missing it.</p>';
      if (String(input).trim()) h += '<p class="note"><a href="' + esc(suggestURL(p, input)) + '" target="_blank" rel="noopener">Should this count? Tell us</a></p>';
    }
    const ex = [];
    const common = p.answers.filter(x => tierOf(x) <= 2), mid = p.answers.filter(x => tierOf(x) >= 3 && tierOf(x) <= 4), rare = p.answers.filter(x => tierOf(x) >= 5);
    [common, mid, rare].forEach(arr => { if (arr.length) ex.push(arr[Math.floor(Math.random()*arr.length)]); });
    if (ex.length) h += '<p class="deeper">Real finds include: ' + findLinks(ex) + '</p>';
  }
  $('revealBody').innerHTML = h;
  $('scoreVal').textContent = state.score;
  $('btnNext').textContent = state.idx + 1 >= ROUND_SIZE ? 'See my dig' : 'Keep digging';
  area.classList.remove('hidden');
  state.revealAt = performance.now();
  setTimeout(() => { try{ $('btnNext').focus({preventScroll: true}); }catch(e){} }, 30);
}

function onNext(){
  if (performance.now() - state.revealAt < 350) return;
  Sound.click();
  state.idx++;
  if (state.idx >= ROUND_SIZE) finishRound();
  else nextPrompt();
}

function finishRound(){
  const res = {mode: state.mode, key: state.dayKey, num: state.dayNum, score: state.score, rows: state.rows, live: !!RARITY_DATA};
  const st = getStats();
  if (state.mode !== 'practice'){   // practice never counts toward the museum, stats or outfits
    st.digs = (st.digs || 0) + 1;
    st.maxDepth = Math.max(st.maxDepth || 0, state.score);
    if (state.rows.every(r => r.tier > 0)) st.perfect = (st.perfect || 0) + 1;
  }
  if (state.mode === 'daily'){
    const today = state.dayKey;
    if (st.last !== today){ st.streak = (st.last === yesterdayKey()) ? (st.streak || 0) + 1 : 1; st.last = today; }
    st.bestStreak = Math.max(st.bestStreak || 0, st.streak);
    st.best = Math.max(st.best || 0, state.score);
  }
  if (state.mode === 'daily' || state.mode === 'archive') store.set('dugup:daily:' + state.dayKey, res);
  store.set('dugup:stats', st);
  applyTrophy();   // a new best find goes on the crate
  const before = state.unlocked0 || [];
  res.unlocks = unlockedKeys().filter(k => !before.includes(k));
  renderResults(res, true);
  show('results');
  window.scrollTo(0, 0);
}

let countdown = null;
function renderResults(res, fresh){
  const era = eraAt(res.score);
  $('resTitle').textContent = res.mode === 'daily' ? ('Dig #' + res.num + ' complete!') : res.mode === 'archive' ? ('Past Dig #' + res.num + ' complete!') : 'Practice dig complete!';
  $('resDepth').textContent = res.score;
  $('resEra').textContent = res.score > 0 ? ('You dug down to ' + era.name + '.') : 'Nothing but rocks today.';
  $('resIcons').innerHTML = res.rows.map(r => '<img class="px" src="' + sprURL(TIERS[r.tier].spr) + '" alt="' + TIERS[r.tier].name + '" title="' + TIERS[r.tier].name + '">').join('');
  $('resRows').innerHTML = res.rows.map(r => {
    const ans = r.answer
      ? '<a href="' + wikiURL(r.wiki) + '" target="_blank" rel="noopener">' + esc(r.answer) + '</a>'
      : (r.timeout ? '<i>out of time</i>' : '<s>' + esc(r.input) + '</s>');
    return '<li><img class="px" src="' + sprURL(TIERS[r.tier].spr) + '" alt=""><span class="q">' + ans + '<small>' + esc(r.q) + '</small></span><span class="p">+' + r.pts + '</span></li>';
  }).join('');
  const head = res.mode === 'daily' ? ('Dug Up #' + res.num + ' ⛏️ ' + res.score + ' m') : res.mode === 'archive' ? ('Dug Up #' + res.num + ' (late dig) ⛏️ ' + res.score + ' m') : ('Dug Up · practice ⛏️ ' + res.score + ' m');
  const text = head + '\n' + res.rows.map(r => TIERS[r.tier].emoji).join('') + (SHARE_URL ? '\n' + SHARE_URL : '\n#DugUp');
  $('shareText').textContent = text;
  $('btnCopy').textContent = 'Copy result';
  lastRes = res; $('btnSharePic').textContent = 'Share picture';
  Scene.setDepth(res.score, true);
  const best = res.rows.reduce((m, r) => Math.max(m, r.tier), 0);
  Scene.celebrate(best);
  if (fresh) Sound.finish(res.score);
  const ub = $('unlockBox'), nu = fresh && res.unlocks ? res.unlocks : [];
  // 'kind:id' for new things in the wardrobe, 'badge:id' for new badges (Spec 29)
  const all = nu.map(k => ({kind: k.slice(0, k.indexOf(':')), id: k.slice(k.indexOf(':') + 1)}));
  const items = all.filter(x => KINDS[x.kind]), badges = all.map(x => x.kind === 'badge' && BADGES.find(b => b.id === x.id)).filter(Boolean);
  if (items.length || badges.length){
    let pic = '', h = '';
    if (items.length){
      // "New tool unlocked: Pickaxe!", or with the kind in brackets when different kinds come at once
      const first = items[0], K = KINDS[first.kind], one = items.every(x => x.kind === first.kind);
      const names = items.map(x => esc(itemOf(x.kind, x.id).name) + (one ? '' : ' (' + KINDS[x.kind].word + ')')).join(', ');
      const head = one ? 'New ' + (items.length > 1 ? K.words : K.word) + ' unlocked: ' : 'Unlocked: ';
      pic = itemURL(first.kind, first.id);
      h += '<b>' + head + names + '!</b><br><button type="button" class="linkish" id="btnTryOn">' + (first.kind === 'skin' ? 'Try it on' : 'Try it out') + ' in the wardrobe &rsaquo;</button>';
    }
    if (badges.length){
      if (!pic) pic = medalURL(badges[0]);
      h += (h ? '<br>' : '') + '<b>' + (badges.length > 1 ? 'Badges' : 'Badge') + ' earned: ' + badges.map(b => esc(b.name)).join(', ') + '!</b><br><button type="button" class="linkish" id="btnSeeBadges">See your badges &rsaquo;</button>';
    }
    ub.innerHTML = '<img class="px" src="' + pic + '" alt=""><div>' + h + '</div>';
    ub.classList.remove('hidden');
    if (items.length){ const first = items[0], K = KINDS[first.kind]; $('btnTryOn').addEventListener('click', () => { store.set(K.key, first.id); K.apply(); Sound.click(); openWardrobe(first.kind); }); }
    if (badges.length) $('btnSeeBadges').addEventListener('click', () => { Sound.click(); clearInterval(countdown); openBadges(); });
    if (fresh) setTimeout(() => Sound.find(5), 1500);
  } else { ub.classList.add('hidden'); ub.innerHTML = ''; }
  clearInterval(countdown);
  const nd = $('nextDig');
  if (res.mode === 'daily'){
    const upd = () => {
      const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
      const s = Math.max(0, Math.floor((mid - now) / 1000));
      nd.textContent = 'Next dig in ' + pad2(Math.floor(s/3600)) + ':' + pad2(Math.floor(s%3600/60)) + ':' + pad2(s%60);
      if (s === 0){ clearInterval(countdown); renderTitle(); }
    };
    upd(); countdown = setInterval(upd, 1000);
  } else nd.textContent = res.mode === 'archive' ? 'Late digs do not count toward your streak.' : '';
}

/* ---------- past digs ---------- */
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// Spec 32: a calendar of every dig since Dig #1, one month at a time (Monday first). A past day opens its dig, or
// its results when it was dug; today opens Today's Dig. It opens on this month, and the arrows step through the rest.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let calMonth = null;   // [year, month] on show
function openArchive(step){
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const first = new Date(EPOCH); const y0 = first.getUTCFullYear(), m0 = first.getUTCMonth();
  if (!calMonth || !step) calMonth = [today.getFullYear(), today.getMonth()];
  else {
    const m = calMonth[0] * 12 + calMonth[1] + step, lo = y0 * 12 + m0, hi = today.getFullYear() * 12 + today.getMonth();
    const c = Math.max(lo, Math.min(hi, m)); calMonth = [Math.floor(c / 12), c % 12];
  }
  const [y, mo] = calMonth, n0 = dayNumber(today), todayKey = dateKey(today);
  const days = new Date(y, mo + 1, 0).getDate(), lead = (new Date(y, mo, 1, 12).getDay() + 6) % 7;
  let h = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => '<span class="cal-dow" role="columnheader">' + d + '</span>').join('');
  for (let i=0;i<lead;i++) h += '<span class="cal-day out"></span>';
  let dug = 0, open = 0;
  for (let d=1; d<=days; d++){
    const date = new Date(y, mo, d, 12), key = dateKey(date), num = dayNumber(date);
    if (num < 1 || num > n0){ h += '<span class="cal-day out"><i>' + d + '</i></span>'; continue; }
    const saved = store.get('dugup:daily:' + key, null), isToday = key === todayKey;
    open++; if (saved) dug++;
    const label = DOW[date.getDay()] + ' ' + d + ' ' + MON[mo] + ', Dig #' + num + (saved ? ', ' + saved.score + ' m' : isToday ? ', today' : ', not dug');
    h += '<button type="button" class="cal-day' + (saved ? ' dug' : '') + (isToday ? ' today' : '') + '" data-key="' + key + '" data-num="' + num + '" aria-label="' + esc(label) + '">' +
      '<i>' + d + '</i><span>' + (saved ? (Number(saved.score) || 0) + 'm' : isToday ? 'today' : 'dig') + '</span></button>';
  }
  $('archCal').innerHTML = h;
  $('calMonth').textContent = MONTHS[mo] + ' ' + y;
  $('calPrev').disabled = y * 12 + mo <= y0 * 12 + m0;
  $('calNext').disabled = y * 12 + mo >= today.getFullYear() * 12 + today.getMonth();
  $('calSummary').textContent = dug + ' of ' + open + ' dig' + (open === 1 ? '' : 's') + ' done in ' + MONTHS[mo] + '.';
  $('archCal').querySelectorAll('button[data-key]').forEach(b => b.addEventListener('click', () => {
    Sound.click();
    if (b.dataset.key === todayKey) startRound('daily'); else startRound('archive', {key: b.dataset.key, num: +b.dataset.num});
  }));
  show('archive'); if (!step) window.scrollTo(0, 0);
}

/* ---------- museum ---------- */
function openMuseum(){
  const m = museumGet(), list = Object.values(m);
  const byTier = [0,0,0,0,0,0,0]; list.forEach(e => byTier[e.t]++);
  const prompts = new Set(list.map(e => e.p)).size;
  $('musSummary').innerHTML = list.length
    ? '<b>' + list.length + '</b> different find' + (list.length === 1 ? '' : 's') + ' from <b>' + prompts + '</b> prompt' + (prompts === 1 ? '' : 's') + '. Every real answer from your daily and past digs gets a place on these shelves.'
    : 'Your shelves are empty &mdash; go dig something up! Finds from daily and past digs are kept here (practice does not count).';
  let c = '';
  for (let t = 6; t >= 1; t--) c += '<span class="mc' + (byTier[t] ? '' : ' dim') + '" title="' + TIERS[t].name + '"><img class="px" src="' + sprURL(TIERS[t].spr) + '" alt="">' + byTier[t] + '</span>';
  $('musCounts').innerHTML = c;
  const b = bestFind();
  $('musTrophy').innerHTML = b ? 'On display at camp: <b>' + esc(b.a) + '</b>, your best find (' + TIERS[b.t].name + ').' : '';
  $('musTrophy').classList.toggle('hidden', !b);
  let h = '';
  for (let t = 6; t >= 1; t--){
    const items = list.filter(e => e.t === t).sort((x, y) => x.a.localeCompare(y.a));
    if (!items.length) continue;
    h += '<div class="shelf tier-' + t + '"><h3><img class="px" src="' + sprURL(TIERS[t].spr) + '" alt="">' + TIERS[t].name + ' <small>' + items.length + '</small></h3><div class="shelf-items">' +
      items.map(e => '<a href="' + wikiURL(e.w) + '" target="_blank" rel="noopener" title="' + esc(e.q) + (e.n > 1 ? ' — found ' + e.n + ' times' : '') + '">' + esc(e.a) + (e.n > 1 ? '<sup>×' + e.n + '</sup>' : '') + '</a>').join('') + '</div></div>';
  }
  $('musShelves').innerHTML = h;
  show('museum'); window.scrollTo(0, 0);
}

/* ---------- wardrobe: one tab per kind (Spec 23) ---------- */
let wardTab = 'skin';   // the tab stays where the player left it while the page is open
function showWardTab(tab){
  wardTab = tab;
  document.querySelectorAll('#wardTabs [data-tab]').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('btn-gold', on); b.classList.toggle('btn-wood', !on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('#screen-wardrobe .ward-sec').forEach(s => s.classList.toggle('hidden', s.id !== 'sec-' + tab));
}
// the cards of one kind: a picture, the goal and progress while locked, and a button once unlocked
function kindCards(kind, pr){
  const K = KINDS[kind], cur = currentOf(kind, pr), g = $(K.grid); g.innerHTML = '';
  for (const it of K.list){
    const ok = goalMet(it.req, pr), have = goalHave(it.req, pr);
    const card = document.createElement('div');
    card.className = 'ward-card' + (ok ? '' : ' locked') + (it.id === cur ? ' on' : '');
    const cv = document.createElement('canvas'); cv.width = K.w; cv.height = K.h; cv.className = 'px ' + K.cls;
    K.pic(cv, it.id);
    if (!ok){ const x = cv.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(43,26,16,0.82)'; x.fillRect(0, 0, cv.width, cv.height); }
    card.appendChild(cv);
    const info = document.createElement('div'); info.className = 'ward-info';
    let h = '<b>' + esc(it.name) + '</b>';
    if (ok) h += '<span class="ward-desc">' + it.desc + '</span>';
    if (it.req && !ok){
      const pct = Math.min(100, Math.round(100 * have / it.req.n));
      h += '<span class="ward-req">' + REQ_TEXT[it.req.type](it.req.n) + '</span><span class="ward-bar"><i style="width:' + pct + '%"></i></span><span class="ward-prog">' + Math.min(have, it.req.n) + ' / ' + it.req.n + (it.req.type === 'depth' ? ' m' : '') + '</span>';
    }
    info.innerHTML = h;
    card.appendChild(info);
    if (ok){
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'btn small-btn ' + (it.id === cur ? 'btn-wood' : 'btn-gold');
      b.textContent = it.id === cur ? K.on : K.use;
      b.disabled = it.id === cur;
      b.addEventListener('click', () => { store.set(K.key, it.id); K.apply(); Sound.click(); openWardrobe(); });
      card.appendChild(b);
    }
    g.appendChild(card);
  }
  $(K.sum).textContent = unlockedOf(kind, pr).length + ' of ' + K.list.length + ' ' + K.words + ' unlocked.';
}
function openWardrobe(tab){
  const pr = progress(), cur = currentSkin(), curTool = currentOf('tool', pr), curPet = currentOf('pet', pr), curSite = currentSite();
  const sg = $('siteGrid'); sg.innerHTML = '';
  for (const si of SITES){
    const card = document.createElement('div');
    card.className = 'ward-card site-card' + (si.id === curSite ? ' on' : '');
    const cv = document.createElement('canvas'); cv.width = 150; cv.height = 44; cv.className = 'px site-pic';
    Scene.previewSite(cv, si.id, cur, curTool, curPet, currentOf('deco', pr));
    card.appendChild(cv);
    const info = document.createElement('div'); info.className = 'ward-info';
    info.innerHTML = '<b>' + esc(si.name) + '</b><span class="ward-desc">' + esc(si.desc) + '</span>';
    card.appendChild(info);
    const b = document.createElement('button'); b.type = 'button';
    b.className = 'btn small-btn ' + (si.id === curSite ? 'btn-wood' : 'btn-gold');
    b.textContent = si.id === curSite ? 'Digging here' : 'Dig here';
    b.disabled = si.id === curSite;
    b.addEventListener('click', () => { store.set('dugup:site', si.id); applySite(); Sound.click(); openWardrobe(); });
    card.appendChild(b);
    sg.appendChild(card);
  }
  for (const kind in KINDS) kindCards(kind, pr);
  showWardTab(tab || wardTab);
  show('wardrobe');
}
function goCamp(){ Sound.click(); clearInterval(countdown); renderTitle(); Scene.setDepth(0, true); show('title'); window.scrollTo(0, 0); }

/* ---------- share picture (Spec 31) ---------- */
// The scene as it is right now (the digger down the shaft with the find), in a wood frame with the dig number,
// the depth and the seven finds below, drawn in the scene's own pixel font and blown up 4× with no smoothing.
let lastRes = null;
function shareCard(res){
  const sc = $('scene'), sw = Math.min(sc.width, 172), sh = sc.height, pad = 4, textH = 30, w = sw + pad*2, h = sh + pad*2 + textH;
  const k = document.createElement('canvas'); k.width = w; k.height = h;
  const q = k.getContext('2d');
  q.fillStyle = '#2a1a10'; q.fillRect(0, 0, w, h);
  q.fillStyle = '#8a4c1f'; q.fillRect(1, 1, w - 2, h - 2);
  q.fillStyle = '#4a2511'; q.fillRect(2, 2, w - 4, h - 4);
  q.drawImage(sc, (sc.width - sw) >> 1, 0, sw, sh, pad, pad, sw, sh);
  const ty = sh + pad + 2;
  q.fillStyle = '#f7e4b5'; q.fillRect(pad, ty, sw, h - ty - pad);
  q.fillStyle = '#e2c186'; q.fillRect(pad, h - pad - 1, sw, 1);
  const title = res.mode === 'practice' ? 'DUG UP PRACTICE' : 'DUG UP DIG ' + res.num, depth = res.score + 'M';
  drawText(q, title, pad + 3, ty + 3, '#3b2312');
  drawText(q, SHARE_URL, w - pad - 3 - textW(SHARE_URL), ty + 3, '#8a5a36');
  const icons = res.rows.slice(0, ROUND_SIZE), step = sw >= 150 ? 13 : 12;
  icons.forEach((r, i) => q.drawImage(sprCanvas(TIERS[r.tier].spr), pad + 2 + i * step, ty + 11));
  const z = pad + 4 + icons.length * step + textW(depth, 2) <= w - pad - 3 ? 2 : 1;
  drawText(q, depth, w - pad - 3 - textW(depth, z), ty + (z === 2 ? 12 : 15), '#d79a1e', '#3b2312', z);
  const Z = 4, c = document.createElement('canvas'); c.width = w * Z; c.height = h * Z;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(k, 0, 0, w * Z, h * Z);
  return c;
}
// Shares the picture with the phone's share sheet where it can take files; otherwise saves it as a png.
// The png is made synchronously (toDataURL), so the share still happens inside the tap that asked for it.
function sharePicture(){
  Sound.click();
  const res = lastRes; if (!res) return;
  const btn = $('btnSharePic'), name = 'dugup-' + (res.mode === 'practice' ? 'practice' : res.num) + '.png';
  let url;
  try{ url = shareCard(res).toDataURL('image/png'); }catch(e){ btn.textContent = 'No picture, sorry'; return; }
  const save = () => {
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    btn.textContent = 'Picture saved';
  };
  try{
    const bin = atob(url.split(',')[1]), bytes = new Uint8Array(bin.length);
    for (let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
    const file = new File([bytes], name, {type: 'image/png'}), data = {files: [file], text: $('shareText').textContent};
    if (navigator.canShare && navigator.canShare({files: [file]}) && navigator.share){
      navigator.share(data).then(() => { btn.textContent = 'Shared!'; }, e => { if (!e || e.name !== 'AbortError') save(); });
      return;
    }
  }catch(e){}
  save();
}

function copyShare(){
  Sound.click();
  const text = $('shareText').textContent; const btn = $('btnCopy');
  const fallback = () => {
    try{ const r = document.createRange(); r.selectNodeContents($('shareText')); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }catch(e){}
    btn.textContent = 'Selected — copy it!';
  };
  try{
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(() => { btn.textContent = 'Copied!'; }, fallback);
    } else fallback();
  }catch(e){ fallback(); }
}

/* =========================================================
   BOOT
   ========================================================= */
installFrames();
$('logoIcon').src = headURL();
renderTierList();
renderTitle();
renderSoundBtn();
Scene.hooks.impact = d => Sound.dig(d);
Scene.hooks.toss = () => Sound.toss();
Scene.hooks.clonk = () => Sound.clonk();
Scene.hooks.find = tier => Sound.find(tier);
applySite();
applyTrophy();
applyDeco();
Scene.init();
applySkin();
applyTool();
applyPet();
applyEffect();
updateBadge();

// installable app (Spec 34): only over http(s); file:// cannot load a manifest or a service worker. The install
// button shows only when the browser offers to install (Chrome, Edge, Android); iPhones use Share > Add to Home Screen.
if (/^https?:$/.test(location.protocol)){
  try{
    const ln = document.createElement('link'); ln.rel = 'manifest'; ln.href = 'manifest.webmanifest'; document.head.appendChild(ln);
    if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }catch(e){}
}
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('btnInstall').classList.remove('hidden'); });
window.addEventListener('appinstalled', () => { installEvt = null; $('btnInstall').classList.add('hidden'); });
$('btnInstall').addEventListener('click', () => {
  Sound.click(); if (!installEvt) return;
  installEvt.prompt(); const ev = installEvt; installEvt = null;
  ev.userChoice.then(() => $('btnInstall').classList.add('hidden'), () => {});
});

// audio may only start from a user gesture
['pointerdown', 'keydown', 'touchend'].forEach(ev => document.addEventListener(ev, () => Sound.init(), {capture: true, passive: true}));

$('btnDaily').addEventListener('click', () => startRound('daily'));
$('btnPractice').addEventListener('click', () => startRound('practice'));
$('btnAgain').addEventListener('click', () => startRound('practice'));
$('btnHome').addEventListener('click', goCamp);
$('btnArchive').addEventListener('click', () => { Sound.click(); openArchive(); });
$('calPrev').addEventListener('click', () => { Sound.click(); openArchive(-1); });
$('calNext').addEventListener('click', () => { Sound.click(); openArchive(1); });
$('btnMuseum').addEventListener('click', () => { Sound.click(); openMuseum(); });
$('btnWardrobe').addEventListener('click', () => { Sound.click(); openWardrobe(); });
document.querySelectorAll('#wardTabs [data-tab]').forEach(b => b.addEventListener('click', () => { Sound.click(); showWardTab(b.dataset.tab); }));
$('btnBackup').addEventListener('click', () => { Sound.click(); openBackup(); });
$('btnBadges').addEventListener('click', () => { Sound.click(); openBadges(); });
$('btnStats').addEventListener('click', () => { Sound.click(); openStats(); });
$('btnBackupCopy').addEventListener('click', () => {
  const ta = $('backupCode'), msg = $('backupMsg');
  const fallback = () => { ta.focus(); ta.select(); msg.textContent = 'Selected. Copy it and keep it somewhere safe.'; };
  try{
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(() => { msg.textContent = 'Copied. Keep it somewhere safe, like a note or an email to yourself.'; }, fallback);
    else fallback();
  }catch(e){ fallback(); }
});
$('btnBackupRestore').addEventListener('click', () => {
  const msg = $('backupMsg');
  try{ decodeBackup($('backupCode').value); }catch(e){ msg.textContent = e.message; return; }
  if (!window.confirm('Replace the progress on this device with the progress in this code?')) return;
  restoreBackup($('backupCode').value);
  location.reload(); // every screen, the outfit and the sound setting start again from the restored data
});
$('btnResMuseum').addEventListener('click', () => { Sound.click(); clearInterval(countdown); openMuseum(); });
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', goCamp));
$('btnSound').addEventListener('click', () => { Sound.init(); Sound.setMuted(!Sound.isMuted()); renderSoundBtn(); Sound.click(); });
$('answerForm').addEventListener('submit', onSubmit);
$('answer').addEventListener('input', () => Sound.key());
$('btnNext').addEventListener('click', onNext);
$('btnCopy').addEventListener('click', copyShare);
$('btnSharePic').addEventListener('click', sharePicture);
$('btnSkip').addEventListener('click', skipDig);
$('scene').addEventListener('click', skipDig);
document.addEventListener('keydown', e => {
  if (screens.play.classList.contains('hidden')) return;
  if (state.digging && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); skipDig(); return; }
  if (e.key === 'Enter' && !$('revealArea').classList.contains('hidden')){
    if (performance.now() - state.revealAt > 450 && document.activeElement !== $('btnNext')){ e.preventDefault(); onNext(); }
  }
});

// test hook (harmless in production)
window.__dugup = {PROMPTS, matchAnswer, normalize, pickRound, dailyPrompts, practicePrompts, seasonOrder, seasonIds, FROZEN_SEASONS, RARITY_MONTH, summaryFor, suggestURL, encodeBackup, decodeBackup, backupCode, restoreBackup, state, Scene, Sound, SKINS, SITES, TREES, TOOLS, PETS, EFFECTS, KINDS, TIERS, SPR, PAL, bestFind, GOALS: Object.keys(REQ_TEXT), progress, goalHave, currentOf, unlockedKeys, currentSite, defaultSite, unlockedIds, openWardrobe, openMuseum, openArchive,
  BADGES, MEDAL, openBadges, DECOS, shareCard, FONT, catStats, openStats};
})();

