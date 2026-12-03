const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('design-system.css', 'utf8');

test('wheel supports tap-to-open, immediate drag while open and tap-to-select', () => {
  assert.match(html, /field\.addEventListener\('pointerdown'/);
  assert.match(html, /field\.addEventListener\('pointermove'/);
  assert.match(html, /setPointerCapture/);
  assert.match(html, /carry\+=delta/);
  assert.match(html, /else if\(tap\)openWheel\(field\)/);
  assert.match(html, /wheel\.addEventListener\('click'/);
  assert.match(html, /wheel\.addEventListener\('keydown'/);
});

test('weight and reps inherit forward only to matching fields', () => {
  assert.match(html, /function mirrorSetValue\(sourceInput\)/);
  assert.match(html, /rows\.slice\(start\+1\)/);
  assert.match(html, /function setWheelValue\(wheel,input,value\)/);
  assert.match(html, /mirrorSetValue\(input\)/);
});

test('wheel state is accessible and responsive without forced scroll snapping', () => {
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-label="Tap to change/);
  assert.match(css, /#routineStickyBar\s*\{/);
  assert.doesNotMatch(css, /scroll-snap-type:y mandatory!important/);
});
