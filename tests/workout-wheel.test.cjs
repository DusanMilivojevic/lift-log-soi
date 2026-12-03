const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('design-system.css', 'utf8');

test('workout wheels use native vertical scrolling on touch devices', () => {
  assert.match(html, /wheel\.addEventListener\('scroll'/);
  assert.match(css, /overflow-y:auto!important/);
  assert.match(css, /touch-action:pan-y!important/);
  assert.match(css, /scroll-snap-type:y mandatory!important/);
});

test('weight and rep values synchronize across matching set wheels', () => {
  assert.match(html, /function addSet\(/);
  assert.match(html, /bindWheel\(fields\[0\]\.querySelector\('\.wheel'\)/);
  assert.match(html, /bindWheel\(fields\[1\]\.querySelector\('\.wheel'\)/);
  assert.match(html, /function applyWheelValue\(/);\n  assert.match(html, /sets\.querySelectorAll\('\.wheel-field'\)/);\n  assert.match(html, /scheduleCollapse/);
});

test('workout category dock contains its own back control', () => {
  assert.match(html, /id="routineStickyBar">\s*<button id="routineBackButton"[^>]*onclick="goBack\(\)"/);
  assert.match(css, /#routineStickyBar\s*\{[\s\S]*?position:sticky/);
});
