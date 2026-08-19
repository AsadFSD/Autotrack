const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateReviewAggregate } = require('../models/serviceCenter.model');

test('calculateReviewAggregate returns the average rating and total review count', () => {
  const result = calculateReviewAggregate([
    { rating: 5 },
    { rating: 4 },
    { rating: 4 },
  ]);

  assert.equal(result.reviewCount, 3);
  assert.equal(result.averageRating, 4.33);
});

test('calculateReviewAggregate returns zero values for empty reviews', () => {
  const result = calculateReviewAggregate([]);

  assert.equal(result.reviewCount, 0);
  assert.equal(result.averageRating, 0);
});
