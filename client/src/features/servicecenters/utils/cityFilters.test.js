import test from 'node:test';
import assert from 'node:assert/strict';
import { filterCentersByCity } from './cityFilters.js';

test('filters service centers to the selected city only', () => {
  const centers = [
    { name: 'Prime Auto Care Multan', city: 'Multan' },
    { name: 'Lahore Premium Auto Service', city: 'Lahore' },
    { name: 'Karachi Auto Care', city: 'Karachi' },
  ];

  const filtered = filterCentersByCity(centers, 'Multan');

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, 'Prime Auto Care Multan');
});

test('returns all centers when no city is provided', () => {
  const centers = [{ name: 'One', city: 'Multan' }];
  assert.equal(filterCentersByCity(centers, '').length, 1);
});

test('skips centers with no city when filtering', () => {
  const centers = [
    { name: 'Prime Auto Care Multan', city: 'Multan' },
    { name: 'NoCity Garage' },
  ];

  const filtered = filterCentersByCity(centers, 'Multan');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, 'Prime Auto Care Multan');
});
