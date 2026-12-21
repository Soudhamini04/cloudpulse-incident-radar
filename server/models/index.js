import mongoose from 'mongoose';

const { Schema } = mongoose;
const diagnosis = new Schema({
  code: { type: String, required: true },
  title: { type: String, required: true },
  explanation: { type: String, required: true },
  action: { type: String, required: true },
}, { _id: false });

const service = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  url: { type: String, required: true, maxlength: 2048 },
  mode: { type: String, enum: ['live', 'lab'], default: 'live' },
  scenario: { type: String, enum: ['healthy', 'slow', 'server-error', 'unavailable', 'auth', 'timeout', 'dns'], default: 'healthy' },
  status: { type: String, enum: ['unknown', 'healthy', 'degraded', 'down'], default: 'unknown' },
  thresholdMs: { type: Number, min: 100, max: 5000, default: 800 },
  responseMs: { type: Number, default: null },
  lastCheckedAt: { type: Date, default: null },
  lastDiagnosis: { type: diagnosis, default: null },
}, { timestamps: true });

const check = new Schema({
  service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
  status: { type: String, enum: ['healthy', 'degraded', 'down'], required: true },
  responseMs: { type: Number, default: null },
  httpStatus: { type: Number, default: null },
  diagnosis: { type: diagnosis, required: true },
  checkedAt: { type: Date, default: Date.now },
});
check.index({ service: 1, checkedAt: -1 });
check.index({ checkedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

const incident = new Schema({
  service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
  serviceName: { type: String, required: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  severity: { type: String, enum: ['warning', 'critical'], required: true },
  initialDiagnosis: { type: diagnosis, required: true },
  latestDiagnosis: { type: diagnosis, required: true },
  startedAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true },
  resolvedAt: { type: Date, default: null },
  observationCount: { type: Number, default: 0 },
});
incident.index({ service: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });
incident.index({ startedAt: -1 });

export const Service = mongoose.model('Service', service);
export const Check = mongoose.model('Check', check);
export const Incident = mongoose.model('Incident', incident);
