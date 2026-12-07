const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTypeScript } = require('./load-runtime-typescript.cjs');
const sizing = loadTypeScript('runtime/island/sizing.ts');
const geometry = loadTypeScript('runtime/island/geometry.ts');
const transitions = loadTypeScript('runtime/island/transitions.ts');
const placement = loadTypeScript('runtime/island/placement.ts');
const liquid = loadTypeScript('runtime/characters/liquid-geometry.ts');

test('Placement snaps to the closest edge and keeps narrow work areas usable', () => {
  assert.deepEqual(placement.snapPreview(0.01, 0.61, 320, 180), {mode:'left',x:0,y:.61});
  assert.deepEqual(placement.snapPreview(.72,.96,320,180), {mode:'bottom',x:.72,y:1});
  assert.deepEqual(placement.snapPreview(.8,.25,320,180), {mode:'floating',x:.8,y:.25});
  const panel = placement.fitPlacedPanel(680,336,374,300);
  assert(Math.abs(panel.width - 374) < .001);
  assert.equal(panel.scale,.55);
  assert(panel.height < 300);
  assert.equal(placement.openingDirection({mode:'right', x:1,y:.5,up:false},false),'left');
  assert.equal(placement.openingDirection({mode:'floating',x:.6,y:.72,up:true},false),'up');
});

test('The liquid cursor transform is the inverse of every painted edge transform', () => {
  for (const direction of ['up','down','left','right']) {
    const axis = liquid.liquidAxis(direction,84,160);
    const [x,y] = axis.point(22,34);
    assert.deepEqual(axis.cursor(x,y),[22,34]);
    assert.deepEqual(axis.cursor(...axis.point(13,91)),[13,91]);
  }
});

function fixture(extra = {}) {
  return {
    palette: false, expanded: false, dictating: false, peek: false, recording: false,
    updating: false, downloads: false, mediaLive: false, shelfCount: 0, status: false,
    paletteMeasure: { rows: 0, answer: false }, peekContent: null, tall: false, externalChat: false,
    viewportHeight: 900, homeSize: null, widgets: {}, mediaPill: 'normal', dragOver: false,
    dropZoneCount: 2, devicePixelRatio: 1, ...extra,
  };
}

test('Widget/music geometry matches measurements captured before the migration', () => {
  // Golden values from main 9a3d929: all five views, with faces, slots and status widgets.
  const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/island-sizing.json'), 'utf8'));
  for (const { options, expected } of golden) {
    for (const [name, result] of Object.entries(expected)) assert.deepEqual(sizing[name](options), result, `${name}: ${JSON.stringify(options)}`);
  }
});

test('Character slots preserve aspect ratio with the old minimum and width cap', () => {
  assert.equal(sizing.characterSlotWidth(null), 60);
  assert.equal(sizing.characterSlotWidth([0, 0, 80, 40]), 68);
  assert.equal(sizing.characterSlotWidth([0, 0, 80, 40], 44), 88);
  assert.equal(sizing.characterSlotWidth([0, 0, 200, 20]), 150);
  assert.equal(sizing.characterSlotWidth([0, 0, 200, 20], 44), 194);
  assert.equal(sizing.characterSlotWidth([0, 0, 0, 0], 44), 78);
});

test('A short lyric releases the unused title-width reservation while keeping a fixed viewport height',()=>{
  assert.deepEqual(sizing.lyricsMediaSize({words:96}),[368,44]);
  assert.deepEqual(sizing.lyricsMediaSize({words:1000}),[680,44]);
  assert.equal(sizing.lyricsMediaSize({words:96,compact:244})[0]>368,true);
});

test('Compact PC load indicators use a single balanced row instead of doubling the wide side', () => {
  assert.deepEqual(sizing.idleSize({ clock: true, weather: true, compact: 328 }), [470, 30]);
  assert.deepEqual(sizing.idleSize({ clock: true, compact: 244 }), [318, 30]);
});

test('Palette, expansion, dictation and alerts retain priority over playback', () => {
  const state = fixture({ palette: true, expanded: true, dictating: true, peek: true, recording: true,
    updating: true, downloads: true, mediaLive: true, shelfCount: 2, status: true });
  const priority = [['palette', 'palette'], ['expanded', 'expanded'], ['dictating', 'liveDictation'],
    ['peek', 'peek'], ['recording', 'liveRecording'], ['updating', 'liveUpdating'],
    ['downloads', 'liveDownloads'], ['mediaLive', 'liveMedia'], ['shelfCount', 'liveShelf'], ['status', 'liveStatus']];
  for (const [flag, mode] of priority) {
    assert.equal(geometry.selectIslandMode(state), mode);
    state[flag] = flag === 'shelfCount' ? 0 : false;
  }
  assert.equal(geometry.selectIslandMode(state), 'idle');
});

test('DPI snapping uses even physical widths and preserves logical heights', () => {
  for (const scale of [1, 1.25, 1.5, 1.75, 2]) {
    const result = geometry.calculateIslandGeometry(fixture({ mediaLive: true, mediaPill: 'title', widgets: { clock: true, timer: 6 }, devicePixelRatio: scale }));
    assert.equal(result.w * scale % 2, 0);
    assert.equal(result.h, 44);
    assert.ok(Math.abs(result.w - sizing.titleMediaSize({ clock: true, timer: 6 })[0]) <= 1 / scale + 1e-9);
  }
  for (const invalid of [0, -1, Infinity, NaN]) assert.equal(sizing.snapWidth(421, invalid), 422);
});

test('Drag overlays retain open dimensions and replace folded dimensions', () => {
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ dragOver: true })), { mode: 'drop', w: 460, h: 128, wrap: false });
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ dragOver: true, dropZoneCount: 3 })), { mode: 'drop', w: 620, h: 128, wrap: false });
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ expanded: true, homeSize: [680, 400], dragOver: true })), { mode: 'drop', w: 680, h: 400, wrap: false });
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ palette: true, paletteMeasure: { rows: 0, answer: false }, dragOver: true })), { mode: 'drop', w: 640, h: 128, wrap: false });
});

test('Palette rows, external chat viewport and home sizes retain boundaries', () => {
  assert.equal(geometry.paletteHeight(-3, false), 56);
  assert.equal(geometry.paletteHeight(2, false), 148);
  assert.equal(geometry.paletteHeight(20, true), 330);
  assert.equal(geometry.chatHeight(300), 420);
  assert.equal(geometry.chatHeight(600), 540);
  assert.equal(geometry.chatHeight(1500), 780);
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ expanded: true, homeSize: [600, 342] })), { mode: 'expanded', w: 600, h: 342, wrap: false });
  assert.deepEqual(geometry.calculateIslandGeometry(fixture({ expanded: true, tall: true, externalChat: true, viewportHeight: 600, homeSize: [600, 342] })), { mode: 'expanded', w: 680, h: 540, wrap: false });
});

test('Peripheral cards fit the available viewport and retain a scrollable device row', () => {
  assert.deepEqual(geometry.homeWithPeripherals([680,342],42,1080),[680,394]);
  assert.deepEqual(geometry.homeWithPeripherals([680,342],380,480),[680,420]);
  assert.deepEqual(geometry.homeWithPeripherals([680,342],0,480),[680,342]);
  assert.equal(geometry.homeWithPeripherals(null,200,480),null);
  assert.equal(geometry.peripheralListHeight(342,1080),240);
  assert.equal(geometry.peripheralListHeight(342,600),68);
  assert.equal(geometry.peripheralListHeight(342,480),62);
  const history=transitions.updateSizeHistory({w:680,h:342,fold:transitions.LIQUID_FOLDED},680,740);
  const selected=transitions.selectSizeTransition('expanded',false,true,history.fold,true);
  assert.deepEqual(selected.height,history.fold.height);
  assert.deepEqual(selected.width,transitions.LIQUID_OPEN);
});

test('Lyrics wrapping is derived from reserved song width and capped at 680 px', () => {
  const short = geometry.calculateIslandGeometry(fixture({ mediaLive: true, mediaPill: 'lyrics', widgets: { words: 176 } }));
  const long = geometry.calculateIslandGeometry(fixture({ mediaLive: true, mediaPill: 'lyrics', widgets: { words: 1000 } }));
  assert.equal(short.wrap, false); assert.equal(short.h, 44);
  assert.equal(long.wrap, true); assert.equal(long.w, 680); assert.equal(long.h, 44);
  assert.equal(geometry.calculateIslandGeometry(fixture({ mediaLive: true, mediaPill: 'title', widgets: { words: 1000 } })).wrap, false);
  assert.equal(geometry.calculateIslandGeometry(fixture({ mediaPill: 'lyrics', widgets: { words: 1000 } })).wrap, false);
});

test('Alert size handles multiline, Unicode labels and question steps', () => {
  assert.deepEqual(geometry.peekSize({ kind: 'notification' }), [440, 54]);
  assert.deepEqual(geometry.peekSize({ kind: 'notification', noteBody: 'hello' }), [440, 64]);
  assert.deepEqual(geometry.peekSize({ kind: 'notification', noteBody: 'hello\nworld' }), [440, 80]);
  assert.deepEqual(geometry.peekSize({ kind: 'notification', noteBody: 'a'.repeat(49) }), [440, 80]);
  assert.deepEqual(geometry.peekSize({ kind: 'done', label: '🌲'.repeat(25) }), [308, 52]);
  assert.deepEqual(geometry.peekSize({ kind: 'done', label: 'x'.repeat(100) }), [460, 52]);
  const ask = { questions: [{ question: 'Short?', options: [1, 2], multiSelect: false },
    { question: 'x'.repeat(57), options: [1, 2, 3], multiSelect: true }] };
  assert.equal(geometry.agentQuestionHeight(ask), 171);
  assert.equal(geometry.agentQuestionHeight(ask, 1), 268);
  assert.equal(geometry.agentQuestionHeight(ask, 100), 268);
  assert.deepEqual(geometry.peekSize({ kind: 'agentAsk', question: true, questionHeight: 268 }), [500, 268]);
});

test('Spring history changes only with size; lyrics always uses its fixed transition', () => {
  const initial = { w: 150, h: 30, fold: transitions.LIQUID_FOLDED };
  assert.equal(transitions.updateSizeHistory(initial, 150, 30), initial);
  const changed = transitions.updateSizeHistory(initial, 680, 336);
  assert.deepEqual(changed.fold.width, transitions.amplitudeSpring(530, 16));
  assert.deepEqual(changed.fold.height, transitions.amplitudeSpring(306, 7));
  assert.equal(transitions.selectSizeTransition('idle', false, true, changed.fold), changed.fold);
  assert.equal(transitions.selectSizeTransition('expanded', false, true, changed.fold), transitions.LIQUID_OPEN);
  assert.equal(transitions.selectSizeTransition('expanded', false, false, changed.fold), transitions.PLAIN_OPEN);
  assert.equal(transitions.selectSizeTransition('idle', false, false, changed.fold), transitions.PLAIN_FOLDED);
  assert.equal(transitions.selectSizeTransition('liveMedia', true, false, changed.fold), transitions.LYRICS_SIZE);
  assert.equal(transitions.selectSizeTransition('liveMedia', true, true, changed.fold), transitions.LYRICS_SIZE);
  assert.equal(transitions.selectSizeTransition('expanded', true, false, changed.fold), transitions.PLAIN_OPEN);
  assert.ok(transitions.amplitudeSpring(1000, 7).damping > transitions.amplitudeSpring(10, 7).damping);
});
