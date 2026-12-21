import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnose, LAB_SCENARIOS, summarizeChecks } from '../services/diagnose.js';
import { validateUrl, isPublicAddress } from '../services/probe.js';
import { createApp } from '../app.js';
import request from 'supertest';

test('2xx at or under the latency threshold is healthy', () => {
  assert.equal(diagnose({ httpStatus: 200, responseMs: 800 }, 800).status, 'healthy');
});
test('slow successful response is degraded, not offline', () => {
  assert.equal(diagnose({ httpStatus: 200, responseMs: 801 }, 800).diagnosis.code, 'LATENCY');
});
test('HTTP failures take precedence over latency', () => {
  assert.equal(diagnose({ httpStatus: 500, responseMs: 1500 }, 800).diagnosis.code, 'SERVER_ERROR');
  assert.equal(diagnose({ httpStatus: 503, responseMs: 1 }, 800).diagnosis.code, 'UNAVAILABLE');
  assert.equal(diagnose({ httpStatus: 401, responseMs: 1 }, 800).diagnosis.code, 'AUTH');
  assert.equal(diagnose({ httpStatus: 404, responseMs: 1 }, 800).diagnosis.code, 'CLIENT_ERROR');
});
test('DNS, timeouts, policy and connection errors have distinct diagnoses', () => {
  for (const [errorCode, code] of [['ENOTFOUND','DNS'], ['TIMEOUT','TIMEOUT'], ['BLOCKED_TARGET','POLICY'], ['ECONNREFUSED','CONNECTION']]) {
    assert.equal(diagnose({ errorCode }, 800).diagnosis.code, code);
  }
});
test('redirect is degraded and never reported as healthy', () => {
  assert.equal(diagnose({ httpStatus: 301, responseMs: 20 }, 800).status, 'degraded');
});
test('all lab scenarios have the expected diagnosis', () => {
  const expected = { healthy: 'OK', slow: 'LATENCY', 'server-error': 'SERVER_ERROR', unavailable: 'UNAVAILABLE', auth: 'AUTH', timeout: 'TIMEOUT', dns: 'DNS' };
  for (const [scenario, observation] of Object.entries(LAB_SCENARIOS)) assert.equal(diagnose(observation, 800).diagnosis.code, expected[scenario]);
});
test('availability samples exclude down checks, null response times do not affect average', () => {
  assert.deepEqual(summarizeChecks([{ status: 'healthy', responseMs: 100 }, { status: 'degraded', responseMs: 300 }, { status: 'down', responseMs: null }]), { count: 3, uptime: 66.7, averageMs: 200 });
  assert.deepEqual(summarizeChecks([]), { count: 0, uptime: null, averageMs: null });
});
test('URL validation accepts standard public HTTP(S) domain names', () => {
  assert.equal(validateUrl('https://example.com/health').href, 'https://example.com/health');
  assert.equal(validateUrl('http://example.org:80/').port, '');
});
test('URL validation rejects credentials, fragments, arbitrary ports, IPs and local names', () => {
  for (const url of ['ftp://example.com', 'https://user:pass@example.com', 'https://example.com/#x', 'http://example.com:8080', 'http://localhost', 'http://localhost.local', 'http://127.0.0.1', 'http://2130706433', 'http://0x7f000001', 'http://[::1]', 'not-a-url']) assert.throws(() => validateUrl(url), { status: 400 }, url);
});
test('public IP policy rejects private, loopback, link-local, multicast and mapped addresses', () => {
  for (const ip of ['127.0.0.1','10.1.2.3','172.16.0.1','192.168.1.1','169.254.169.254','100.64.0.1','224.0.0.1','0.0.0.0','::1','::ffff:127.0.0.1','fc00::1','fe80::1','ff02::1']) assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress('8.8.8.8'), true);
  assert.equal(isPublicAddress('2606:4700:4700::1111'), true);
});
test('invalid API body and ID are rejected before querying database', async () => {
  const app = createApp();
  const response = await request(app).post('/api/services').send({ name: '', mode: 'live', url: 'http://localhost' });
  assert.equal(response.status, 400);
  assert.equal((await request(app).post('/api/services/not-valid/check')).status, 400);
  assert.equal((await request(app).get('/api/unknown')).status, 404);
  assert.equal((await request(app).post('/api/services').set('Content-Type','application/json').send('{')).status, 400);
});

test('latency threshold boundary: responseMs equal to threshold is healthy (not degraded)', () => {
  assert.equal(diagnose({ httpStatus: 200, responseMs: 100 }, 100).status, 'healthy');
  assert.equal(diagnose({ httpStatus: 200, responseMs: 800 }, 800).status, 'healthy');
});

test('latency threshold boundary: one ms above threshold is degraded', () => {
  assert.equal(diagnose({ httpStatus: 200, responseMs: 101 }, 100).diagnosis.code, 'LATENCY');
  assert.equal(diagnose({ httpStatus: 200, responseMs: 801 }, 800).diagnosis.code, 'LATENCY');
});
test('service input validation rejects invalid name, mode and threshold values', async () => {
  const app = createApp();
  const bad = [
    { mode: 'lab' },
    { name: '', mode: 'lab' },
    { name: 'x'.repeat(61), mode: 'lab' },
    { name: 'x', mode: 'bogus' },
    { name: 'x', mode: 'lab', thresholdMs: 99 },
    { name: 'x', mode: 'lab', thresholdMs: 5001 },
    { name: 'x', mode: 'lab', thresholdMs: 800.5 },
    { name: 'x', mode: 'lab', thresholdMs: '800' }
  ];
  for (const body of bad) {
    const r = await request(app).post('/api/services').send(body);
    assert.equal(r.status, 400, JSON.stringify(body));
  }
});
