import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../app.js';
import { Service, Check, Incident } from '../models/index.js';

const uri = process.env.TEST_MONGO_URI;

test('MongoDB API lifecycle: create, diagnose, deduplicate, recover, read, edit, delete', { skip: !uri && 'Set TEST_MONGO_URI to a separate database ending in _test.' }, async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    // Never delete an entire database or unrelated documents.
    assert.ok(mongoose.connection.name.endsWith('_test'), 'TEST_MONGO_URI must select a database ending in _test');
    await Promise.all([Service.init(), Check.init(), Incident.init()]);
    const app = request(createApp());
    const label = 'Integration ' + Date.now();
    const created = await app.post('/api/services').send({ name: label, mode: 'lab', thresholdMs: 800 });
    assert.equal(created.status, 201);
    const id = created.body._id;
    try {
      const rollback = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'not-valid' });
      assert.equal(rollback.status, 400);
      const first = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'server-error' });
      assert.equal(first.status, 200); assert.equal(first.body.status, 'down');
      assert.equal(first.body.lastDiagnosis.code, 'SERVER_ERROR');
      const second = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'timeout' });
      assert.equal(second.body.status, 'down');
      const open = await Incident.find({ service: id, status: 'open' }).lean();
      assert.equal(open.length, 1);
      assert.equal(open[0].observationCount, 2);
      assert.equal(open[0].initialDiagnosis.code, 'SERVER_ERROR');
      assert.equal(open[0].latestDiagnosis.code, 'TIMEOUT');
      const recovery = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'healthy' });
      assert.equal(recovery.body.status, 'healthy');
      const resolved = await Incident.findById(open[0]._id).lean();
      assert.equal(resolved.status, 'resolved'); assert.ok(resolved.resolvedAt);
      const checks = await app.get('/api/services/' + id + '/checks');
      assert.equal(checks.body.length, 3);
      const services = await app.get('/api/services');
      const service = services.body.find(s => s._id === id);
      assert.equal(service.metrics.uptime, 33.3);
      assert.equal(service.metrics.averageMs, 115);
      const edited = await app.put('/api/services/' + id).send({ name: label + ' edited', mode: 'lab', thresholdMs: 950 });
      assert.equal(edited.status, 200); assert.equal(edited.body.thresholdMs, 950);
      const deleted = await app.delete('/api/services/' + id);
      assert.equal(deleted.status, 204);
      assert.equal(await Service.countDocuments({ _id: id }), 0);
      assert.equal(await Check.countDocuments({ service: id }), 0);
      assert.equal(await Incident.countDocuments({ service: id }), 0);
      assert.equal((await app.get('/api/services/' + id + '/checks')).status, 404);
    } finally {
      await Promise.all([Service.deleteOne({ _id: id }), Check.deleteMany({ service: id }), Incident.deleteMany({ service: id })]);
    }
  } finally { await mongoose.disconnect(); }
});

async function withTestDb(testFn) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    assert.ok(mongoose.connection.name.endsWith('_test'), 'TEST_MONGO_URI must select a database ending in _test');
    await Promise.all([Service.init(), Check.init(), Incident.init()]);
    await testFn();
  } finally { await mongoose.disconnect(); }
}

test('new incident is created after a previously resolved incident', { skip: !uri && 'Set TEST_MONGO_URI to a separate database ending in _test.' }, async () => {
  await withTestDb(async () => {
    const app = request(createApp());
    const label = 'Recurrence ' + Date.now();
    const created = await app.post('/api/services').send({ name: label, mode: 'lab', thresholdMs: 800 });
    assert.equal(created.status, 201);
    const id = created.body._id;
    try {
      await app.post('/api/services/' + id + '/scenario').send({ scenario: 'unavailable' });
      assert.equal((await app.post('/api/services/' + id + '/scenario').send({ scenario: 'healthy' })).body.status, 'healthy');
      const second = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'server-error' });
      assert.equal(second.status, 200); assert.equal(second.body.status, 'down');
      const open = await Incident.find({ service: id, status: 'open' }).lean();
      assert.equal(open.length, 1);
      assert.equal(open[0].initialDiagnosis.code, 'SERVER_ERROR');
      assert.equal(open[0].latestDiagnosis.code, 'SERVER_ERROR');
      assert.equal(open[0].observationCount, 1);
      const resolved = await Incident.findOne({ service: id, status: 'resolved' });
      assert.ok(resolved);
      assert.ok(resolved.resolvedAt);
      const history = await Incident.find({ service: id }).sort({ startedAt: 1 }).lean();
      assert.equal(history.length, 2);
      assert.equal(history[0].status, 'resolved');
      assert.equal(history[1].status, 'open');
    } finally {
      await Promise.all([Service.deleteOne({ _id: id }), Check.deleteMany({ service: id }), Incident.deleteMany({ service: id })]);
    }
  });
});

test('repeated failures do not create duplicate open incidents', { skip: !uri && 'Set TEST_MONGO_URI to a separate database ending in _test.' }, async () => {
  await withTestDb(async () => {
    const app = request(createApp());
    const label = 'Dedup ' + Date.now();
    const created = await app.post('/api/services').send({ name: label, mode: 'lab', thresholdMs: 800 });
    assert.equal(created.status, 201);
    const id = created.body._id;
    try {
      await app.post('/api/services/' + id + '/scenario').send({ scenario: 'unavailable' });
      for (let i = 0; i < 5; i++) {
        await app.post('/api/services/' + id + '/scenario').send({ scenario: 'timeout' });
      }
      const open = await Incident.find({ service: id, status: 'open' }).lean();
      assert.equal(open.length, 1);
      assert.equal(open[0].observationCount, 6);
      assert.equal(open[0].initialDiagnosis.code, 'UNAVAILABLE');
      assert.equal(open[0].latestDiagnosis.code, 'TIMEOUT');
      assert.ok(open[0].startedAt);
    } finally {
      await Promise.all([Service.deleteOne({ _id: id }), Check.deleteMany({ service: id }), Incident.deleteMany({ service: id })]);
    }
  });
});

test('concurrent health-check requests for the same service: one succeeds, others conflict', { skip: !uri && 'Set TEST_MONGO_URI to a separate database ending in _test.' }, async () => {
  await withTestDb(async () => {
    const app = request(createApp());
    const created = await app.post('/api/services').send({ name: 'Concurrency ' + Date.now(), mode: 'lab', thresholdMs: 800 });
    assert.equal(created.status, 201);
    const id = created.body._id;
    try {
      const scenario = async () => {
        const r = await app.post('/api/services/' + id + '/scenario').send({ scenario: 'healthy' });
        return r.status;
      };
      const results = await Promise.allSettled(Array.from({ length: 5 }, scenario));
      const statuses = results.map(r => r.status === 'fulfilled' ? r.value : 'rejected');
      assert.equal(statuses.filter(s => s === 200).length, 1);
      assert.equal(statuses.filter(s => s === 409).length, 4);
      const open = await Incident.find({ service: id, status: 'open' }).lean();
      assert.equal(open.length, 0);
    } finally {
      await Promise.all([Service.deleteOne({ _id: id }), Check.deleteMany({ service: id }), Incident.deleteMany({ service: id })]);
    }
  });
});
