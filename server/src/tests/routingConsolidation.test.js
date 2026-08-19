const test = require('node:test');
const assert = require('node:assert/strict');

const serviceRecordAdminRoutes = require('../routes/serviceRecordAdmin.routes');
const adminControlRoutes = require('../routes/adminControl.routes');

function extractPaths(router) {
  return router.stack
    .filter((layer) => layer.route && layer.route.path)
    .map((layer) => layer.route.path);
}

test('service record admin routes are mounted without duplicated prefixes', () => {
  const paths = extractPaths(serviceRecordAdminRoutes);
  for (const path of paths) {
    assert.equal(path.includes('/service-records/'), false);
  }
  assert.ok(paths.includes('/'));
  assert.ok(paths.includes('/:id'));
  assert.ok(paths.includes('/vehicles/:vehicle_id'));
});

test('admin control routes do not duplicate audit log surface', () => {
  const paths = extractPaths(adminControlRoutes);
  assert.equal(paths.includes('/audit-logs'), false);
});
