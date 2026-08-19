const test = require('node:test');
const assert = require('node:assert/strict');

const { calculateNextService } = require('../models/maintenance.model');
const { estimateMileageFromDailyUsage } = require('../services/ownershipTransfer.service');

test('calculateNextService returns deterministic next date/mileage', () => {
  const result = calculateNextService(new Date('2026-01-01'), 10000, 30, 1000, 20);
  assert.ok(result.next_service_date);
  assert.equal(result.next_service_mileage, 11000);
});

test('daily usage estimator returns integer mileage', () => {
  const yearly = estimateMileageFromDailyUsage(25, 'daily');
  assert.equal(typeof yearly, 'number');
  assert.equal(Number.isInteger(yearly), true);
  assert.ok(yearly > 0);
});
