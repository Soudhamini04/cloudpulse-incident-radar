import { Service, Check, Incident } from '../models/index.js';
import { diagnose, LAB_SCENARIOS } from './diagnose.js';
import { probe } from './probe.js';
import { HttpError } from '../errors.js';

const running = new Set();

export function isChecking(id) { return running.has(String(id)); }

export async function runCheck(id, scenario) {
  const key = String(id);
  if (running.has(key)) throw new HttpError(409, 'A check is already running for this service.');
  running.add(key);
  try {
    const service = await Service.findById(id);
    if (!service) throw new HttpError(404, 'Service not found.');
    if (scenario !== undefined) {
      if (service.mode !== 'lab' || !Object.hasOwn(LAB_SCENARIOS, scenario)) throw new HttpError(400, 'Invalid lab scenario.');
      service.scenario = scenario;
    }
    const observation = service.mode === 'lab' ? LAB_SCENARIOS[service.scenario] : await probe(service.url);
    const { status, diagnosis } = diagnose(observation, service.thresholdMs);
    const checkedAt = new Date();
    await Check.create({ service: id, status, diagnosis, checkedAt, httpStatus: observation.httpStatus ?? null, responseMs: observation.responseMs });
    if (status === 'healthy') {
      await Incident.updateOne({ service: id, status: 'open' }, { $set: { status: 'resolved', resolvedAt: checkedAt, lastSeenAt: checkedAt } });
    } else {
      await Incident.updateOne({ service: id, status: 'open' }, {
        $set: { serviceName: service.name, latestDiagnosis: diagnosis, lastSeenAt: checkedAt, severity: status === 'down' ? 'critical' : 'warning' },
        $inc: { observationCount: 1 },
        $setOnInsert: { initialDiagnosis: diagnosis, startedAt: checkedAt, service: id, status: 'open' },
      }, { upsert: true, runValidators: true });
    }
    Object.assign(service, { status, lastDiagnosis: diagnosis, lastCheckedAt: checkedAt, responseMs: observation.responseMs });
    await service.save();
    return service.toObject();
  } finally { running.delete(key); }
}

export async function removeService(id) {
  const key = String(id);
  if (running.has(key)) throw new HttpError(409, 'Wait for this check to finish before deleting.');
  running.add(key);
  try {
    const service = await Service.findByIdAndDelete(id);
    if (!service) throw new HttpError(404, 'Service not found.');
    await Promise.all([Check.deleteMany({ service: id }), Incident.deleteMany({ service: id })]);
  } finally { running.delete(key); }
}

export function startMonitor(intervalMs) {
  let stopped = false;
  let timer;
  const tick = async () => {
    try {
      const due = await Service.find({ mode: 'live', $or: [
        { lastCheckedAt: null }, { lastCheckedAt: { $lte: new Date(Date.now() - intervalMs) } }
      ] }).select('_id').lean();
      // Small, bounded batch to avoid flooding targets.
      for (let i = 0; i < due.length && !stopped; i += 4) {
        const results = await Promise.allSettled(due.slice(i, i + 4).map(s => runCheck(s._id)));
        for (const r of results) if (r.status === 'rejected' && r.reason.status !== 409) console.error('Monitor:', r.reason.message);
      }
    } catch (error) { console.error('Monitor:', error.message); }
    finally { if (!stopped) timer = setTimeout(tick, intervalMs); }
  };
  timer = setTimeout(tick, 1000);
  return () => { stopped = true; clearTimeout(timer); };
}
