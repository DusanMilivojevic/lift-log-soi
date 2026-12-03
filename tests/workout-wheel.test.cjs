const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('design-system.css', 'utf8');

test('workout wheel uses hold-and-drag pointer interaction', () => {
  assert.match(html, /field\.addEventListener\('pointerdown'/);
  assert.match(html, /field\.addEventListener\('pointermove'/);
  assert.match(html, /setPointerCapture/);
  assert.match(html, /carry\+=delta/);
  assert.match(html, /if\(held\)closeWheel\(field\)/);
});

test('weight and reps mirror to matching wheels in every set row', () => {
  assert.match(html, /function mirrorSetValue\(sourceInput\)/);
  assert.match(html, /mirrorSetValue\(input\)/);
  assert.match(html, /const index=\[\.\.\.row\.querySelectorAll\('\.wheel-field input'\)\]\.indexOf\(sourceInput\)/);
  assert.match(html, /function setWheelValue\(wheel,input,value\)/);
});

test('wheel open/close behavior remains controlled by the hold gesture', () => {
  assert.match(html, /holdTimer=setTimeout\(\(\)=>\{held=true;field\.classList\.add\('dragging'\);openWheel\(field\)\},260\)/);
  assert.doesNotMatch(css, /scroll-snap-type:y mandatory!important/);
});
