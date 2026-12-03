const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('index.html', 'utf8');
const css = fs.readFileSync('design-system.css', 'utf8');

test('workout wheels restore the previous hold-and-drag interaction', () => {
  assert.match(html, /holdTimer=setTimeout\(\(\)=>\{held=true/);
  assert.match(html, /field\.addEventListener\('pointermove'/);
  assert.match(html, /function openWheel\(/);
  assert.doesNotMatch(html, /wheel\.addEventListener\('scroll'/);
  assert.doesNotMatch(css, /overflow-y:auto!important/);
});

test('weight and rep values remain independent for each set row', () => {
  assert.match(html, /function addSet\(/);
  assert.match(html, /bindWheel\(fields\[0\]\.querySelector\('\.wheel'\)/);
  assert.match(html, /bindWheel\(fields\[1\]\.querySelector\('\.wheel'\)/);
  assert.doesNotMatch(html, /mirrorSetValue/);
});

test('workout category dock contains its own back control', () => {
  assert.match(html, /id="routineStickyBar">\s*<button id="routineBackButton"[^>]*onclick="goBack\(\)"/);
  assert.match(css, /#routineStickyBar\s*\{[\s\S]*?position:sticky/);
});
