const test = require('node:test');
const assert = require('node:assert/strict');

const vehicleController = require('../controllers/vehicle.controller');
const vehicleModel = require('../models/vehicle.model');
const socket = require('../socket');

function makeResponse() {
  let statusCode = 200;
  let body = null;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

function makeReq({ user = {}, query = {}, params = {}, body = {} } = {}) {
  return { user, query, params, body };
}

test('create blocks OWNER role and enforces admin/service-only creation', async () => {
  const req = makeReq({ user: { role: 'owner', id: 'owner-1' }, body: { make: 'Toyota', model: 'Corolla', year: 2024, owner_id: 'owner-1' } });
  const res = makeResponse();
  await vehicleController.create(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'Only admin or service staff can create vehicles');
});

test('create requires owner_id when a service or admin creates a vehicle', async () => {
  const req = makeReq({ user: { role: 'service', id: 'service-1' }, body: { make: 'Toyota', model: 'Corolla', year: 2024 } });
  const res = makeResponse();
  await vehicleController.create(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'Owner ID is required');
});

test('create emits vehicle created events to admin and owner rooms', async () => {
  const events = [];
  const mockIO = {
    to(room) {
      this.currentRoom = room;
      return this;
    },
    emit(event, payload) {
      events.push({ room: this.currentRoom, event, payload });
      return this;
    },
  };

  const originalGetIO = socket.getIO;
  socket.getIO = () => mockIO;
  delete require.cache[require.resolve('../controllers/vehicle.controller')];
  const vehicleControllerWithMockSocket = require('../controllers/vehicle.controller');

  const originalCreateVehicle = vehicleModel.createVehicle;
  vehicleModel.createVehicle = async (body) => ({ id: 'v1', ...body, current_owner_id: body.owner_id });

  const req = makeReq({
    user: { role: 'admin', id: 'admin-1' },
    body: { make: 'Honda', model: 'Civic', year: 2025, owner_id: 'owner-22' },
  });
  const res = makeResponse();

  await vehicleControllerWithMockSocket.create(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.owner_id, 'owner-22');
  assert.ok(events.some((e) => e.room === 'admin:feed' && e.event === 'vehicle:created'));
  assert.ok(events.some((e) => e.room === 'user:owner-22' && e.event === 'vehicle:created'));

  socket.getIO = originalGetIO;
  vehicleModel.createVehicle = originalCreateVehicle;
});

test('getAll prioritizes VIN lookup before other filters', async () => {
  const originalGetVehicleByVin = vehicleModel.getVehicleByVin;
  vehicleModel.getVehicleByVin = async (vin) => ({ id: 'v2', vin, make: 'Ford', model: 'F-150' });

  const req = makeReq({ user: { role: 'admin', id: 'admin-1' }, query: { vin: 'VIN-123' } });
  const res = makeResponse();
  await vehicleController.getAll(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].vin, 'VIN-123');

  vehicleModel.getVehicleByVin = originalGetVehicleByVin;
});

test('getAll blocks owner_id search for OWNER and allows it for SERVICE', async () => {
  const originalListVehiclesByOwner = vehicleModel.listVehiclesByOwner;
  vehicleModel.listVehiclesByOwner = async () => ({ vehicles: [{ id: 'v3' }], total: 1 });

  const ownerReq = makeReq({ user: { role: 'owner', id: 'owner-1' }, query: { owner_id: 'owner-1' } });
  const ownerRes = makeResponse();
  await vehicleController.getAll(ownerReq, ownerRes, (err) => { throw err; });
  assert.equal(ownerRes.statusCode, 403);
  assert.equal(ownerRes.body.success, false);
  assert.equal(ownerRes.body.error, 'Only admin or service can search by owner_id');

  const serviceReq = makeReq({ user: { role: 'service', id: 'service-2' }, query: { owner_id: 'owner-1' } });
  const serviceRes = makeResponse();
  await vehicleController.getAll(serviceReq, serviceRes, (err) => { throw err; });
  assert.equal(serviceRes.statusCode, 200);
  assert.equal(serviceRes.body.success, true);
  assert.equal(serviceRes.body.data.length, 1);

  vehicleModel.listVehiclesByOwner = originalListVehiclesByOwner;
});

test('getById forbids OWNER from viewing another owner\'s vehicle', async () => {
  const originalGetVehicleById = vehicleModel.getVehicleById;
  vehicleModel.getVehicleById = async () => ({ id: 'v4', current_owner_id: 'owner-2' });

  const req = makeReq({ user: { role: 'owner', id: 'owner-1' }, params: { id: 'v4' } });
  const res = makeResponse();
  await vehicleController.getById(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'Forbidden');

  vehicleModel.getVehicleById = originalGetVehicleById;
});

test('transferVehicle requires to_user_id and only allows admin/service users', async () => {
  const req = makeReq({ user: { role: 'admin', id: 'admin-1' }, params: { id: 'v5' }, body: { transfer_reason: 'sale' } });
  const res = makeResponse();
  await vehicleController.transferVehicle(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'to_user_id is required');
});

test('transferVehicle blocks OWNER from transferring a vehicle', async () => {
  const req = makeReq({ user: { role: 'owner', id: 'owner-1' }, params: { id: 'v5' }, body: { to_user_id: 'owner-2', transfer_reason: 'sale' } });
  const res = makeResponse();
  await vehicleController.transferVehicle(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'Only admin or service can transfer vehicles');
});

test('remove returns disabled deletion response', async () => {
  const req = makeReq({ user: { role: 'admin', id: 'admin-1' } });
  const res = makeResponse();
  await vehicleController.remove(req, res, (err) => { throw err; });

  assert.equal(res.statusCode, 405);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'Vehicle deletion is disabled. Use status controls instead.');
});
