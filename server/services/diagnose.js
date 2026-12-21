// Rule-based hypotheses, not root-cause proof. Keep rules deterministic and testable.
const result = (status, code, title, explanation, action) => ({
  status, diagnosis: { code, title, explanation, action }
});

export function diagnose({ httpStatus, responseMs, errorCode }, thresholdMs) {
  if (errorCode === 'BLOCKED_TARGET') return result('down', 'POLICY', 'Target blocked', 'The URL resolved to a non-public address or violated the monitoring policy.', 'Use a public HTTP(S) endpoint; private network addresses are intentionally blocked.');
  if (errorCode === 'TIMEOUT') return result('down', 'TIMEOUT', 'Request timed out', 'No response headers arrived within the timeout window.', 'Check reachability, server load and recent network changes.');
  if (['ENOTFOUND', 'EAI_AGAIN', 'DNS'].includes(errorCode)) return result('down', 'DNS', 'DNS resolution failed', 'The hostname could not be resolved.', 'Verify the domain name and its DNS records.');
  if (errorCode) return result('down', 'CONNECTION', 'Connection failure', 'The monitor could not establish a successful HTTP connection.', 'Inspect network connectivity, TLS configuration and server availability.');
  if (httpStatus === 401 || httpStatus === 403) return result('down', 'AUTH', 'Access rejected', 'The endpoint rejected an unauthenticated request.', 'Check access rules or use a public health endpoint.');
  if (httpStatus === 503) return result('down', 'UNAVAILABLE', 'Service unavailable', 'The endpoint returned HTTP 503; overload or maintenance are possible.', 'Inspect capacity, health probes and deployment events.');
  if (httpStatus >= 500) return result('down', 'SERVER_ERROR', 'Server-side error', 'The endpoint returned a 5xx response.', 'Review application logs, dependencies and recent deployments.');
  if (httpStatus >= 400) return result('down', 'CLIENT_ERROR', 'Request rejected', 'The endpoint returned a 4xx response.', 'Verify the endpoint path, request permissions and rate limits.');
  if (httpStatus >= 300) return result('degraded', 'REDIRECT', 'Redirect detected', 'The endpoint returned a redirect; the monitor does not follow it.', 'Register the final public health endpoint.');
  if (httpStatus < 200 || !httpStatus) return result('down', 'INVALID', 'Unexpected response', 'The endpoint did not return a successful final HTTP status.', 'Confirm the server provides an HTTP health response.');
  if (responseMs > thresholdMs) return result('degraded', 'LATENCY', 'Latency above threshold', 'The service responded successfully but slower than its configured threshold.', 'Inspect response-time trends, database queries and upstream dependencies.');
  return result('healthy', 'OK', 'Operating normally', 'The endpoint returned a 2xx response within the threshold.', 'No intervention required. Continue monitoring.');
}

export const LAB_SCENARIOS = Object.freeze({
  healthy: { httpStatus: 200, responseMs: 92 },
  slow: { httpStatus: 200, responseMs: 5300 },
  'server-error': { httpStatus: 500, responseMs: 138 },
  unavailable: { httpStatus: 503, responseMs: 260 },
  auth: { httpStatus: 403, responseMs: 106 },
  timeout: { errorCode: 'TIMEOUT', responseMs: null },
  dns: { errorCode: 'ENOTFOUND', responseMs: null },
});

export function summarizeChecks(checks) {
  const count = checks.length;
  const available = checks.filter(c => c.status !== 'down').length;
  const measured = checks.filter(c => Number.isFinite(c.responseMs));
  return {
    count,
    uptime: count ? Math.round(available / count * 1000) / 10 : null,
    averageMs: measured.length ? Math.round(measured.reduce((sum, c) => sum + c.responseMs, 0) / measured.length) : null,
  };
}
