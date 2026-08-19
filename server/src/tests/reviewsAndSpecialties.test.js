const test = require('node:test');
const assert = require('node:assert/strict');

const { formatAverageRating, normalizeSpecialty, getSpecialtyFromIssue } = require('../utils/reviewUtils');

test('formats average ratings to one decimal place', () => {
  assert.equal(formatAverageRating(4.35), 4.4);
  assert.equal(formatAverageRating(4.25), 4.3);
  assert.equal(formatAverageRating(null, 0), 0);
});

test('normalizes specialty values to the fixed list', () => {
  assert.equal(normalizeSpecialty('engine'), 'Engine');
  assert.equal(normalizeSpecialty('  brakes  '), 'Brakes');
  assert.equal(normalizeSpecialty('Unknown'), null);
});

test('maps natural issue text to a specialty keyword', () => {
  assert.equal(getSpecialtyFromIssue('My engine is making a loud noise'), 'Engine');
  assert.equal(getSpecialtyFromIssue('The AC is not cooling properly'), 'AC/Heating');
  assert.equal(getSpecialtyFromIssue('I need a general service checkup'), 'General Maintenance');
  assert.equal(getSpecialtyFromIssue('I have a random issue'), null);
});
