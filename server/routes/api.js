import express from 'express';
import mongoose from 'mongoose';
import { Service, Check, Incident } from '../models/index.js';
import { HttpError } from '../errors.js';
import { validateUrl } from '../services/probe.js';
import { runCheck, removeService, isChecking } from '../services/monitor.js';

const router = express.Router();
router.param('id', (req, res, next, id) => mongoose.isObjectIdOrHexString(id) ? next() : next(new HttpError(400, 'Invalid service ID.')));

router.get('/health', (req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));

router.get('/services', async (req, res) => {
  const since = new Date(Date.now() - 86400000);
  const [services, summary] = await Promise.all([
    Service.find().sort({ createdAt: 1 }).lean(),
    Check.aggregate([
      { $match: { checkedAt: { $gte: since } } },
      { $group: { _id: '$service', count: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ['$status', 'down'] }, 0, 1] } }, averageMs: { $avg: '$responseMs' } } },
    ]),
  ]);
  const metrics = new Map(summary.map(r => [String(r._id), r]));
  res.json(services.map(service => {
    const m = metrics.get(String(service._id));
    return { ...service, metrics: {
      count: m?.count ?? 0, uptime: m ? Math.round(m.available / m.count * 1000) / 10 : null,
      averageMs: m?.averageMs == null ? null : Math.round(m.averageMs),
    } };
  }));
});

function input(body, current) {
  const { name, url, mode = current?.mode ?? 'live', thresholdMs = current?.thresholdMs ?? 800 } = body ?? {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) throw new HttpError(400, 'Name is required (1–60 characters).');
  if (!['live', 'lab'].includes(mode) || (current && mode !== current.mode)) throw new HttpError(400, 'Invalid service mode.');
  if (!Number.isInteger(thresholdMs) || thresholdMs < 100 || thresholdMs > 5000) throw new HttpError(400, 'Latency threshold must be an integer from 100 to 5000 ms.');
  if (mode === 'live' && (typeof url !== 'string' || url.length > 2048)) throw new HttpError(400, 'A valid URL is required.');
  return { name: name.trim(), url: mode === 'lab' ? 'simulation://scenario-lab' : validateUrl(url).href, mode, thresholdMs };
}

router.post('/services', async (req, res) => {
  const data = input(req.body);
  if (await Service.countDocuments() >= 20) throw new HttpError(400, 'This demo supports up to 20 services.');
  const service = await Service.create(data);
  res.status(201).json(service);
});

router.put('/services/:id', async (req, res) => {
  if (isChecking(req.params.id)) throw new HttpError(409, 'Wait for this check to finish before editing.');
  const existing = await Service.findById(req.params.id);
  if (!existing) throw new HttpError(404, 'Service not found.');
  const data = input(req.body, existing);
  if (data.url !== existing.url) throw new HttpError(400, 'To preserve check history, create a new service for a different URL.');
  existing.set(data);
  await existing.save();
  res.json(existing);
});

router.delete('/services/:id', async (req, res) => {
  await removeService(req.params.id);
  res.status(204).end();
});

router.post('/services/:id/check', async (req, res) => res.json(await runCheck(req.params.id)));
router.post('/services/:id/scenario', async (req, res) => {
  if (typeof req.body?.scenario !== 'string') throw new HttpError(400, 'A scenario is required.');
  res.json(await runCheck(req.params.id, req.body.scenario));
});
router.get('/services/:id/checks', async (req, res) => {
  if (!await Service.exists({ _id: req.params.id })) throw new HttpError(404, 'Service not found.');
  res.json(await Check.find({ service: req.params.id }).sort({ checkedAt: -1 }).limit(60).lean());
});
router.get('/incidents', async (req, res) => {
  const filter = {};
  if (req.query.status !== undefined) {
    if (!['open', 'resolved'].includes(req.query.status)) throw new HttpError(400, 'Invalid incident status.');
    filter.status = req.query.status;
  }
  res.json(await Incident.find(filter).sort({ startedAt: -1 }).limit(100).lean());
});
export default router;
