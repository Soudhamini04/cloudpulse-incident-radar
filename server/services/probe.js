import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import ipaddr from 'ipaddr.js';
import { HttpError } from '../errors.js';

export const TIMEOUT_MS = 6000;

export function isPublicAddress(value) {
  try {
    const address = ipaddr.process(value);
    return address.range() === 'unicast';
  } catch { return false; }
}

export function validateUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new HttpError(400, 'Enter a valid HTTP or HTTPS URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new HttpError(400, 'Use an HTTP(S) URL without credentials or fragments.');
  }
  if (url.port) throw new HttpError(400, 'Only standard HTTP/HTTPS ports are supported.');
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (ipaddr.isValid(hostname) || !hostname.includes('.') || /(?:^|\.)(localhost|local|internal|test|invalid|onion|example)\.?$/i.test(hostname)) {
    throw new HttpError(400, 'Use a public domain name, not a local or IP address.');
  }
  return url;
}

function codedError(code) { return Object.assign(new Error(code), { code }); }

async function withTimeout(promise, ms) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(codedError('TIMEOUT')), ms);
    })]);
  } finally { clearTimeout(timer); }
}

// Resolve all results, reject non-public targets, then pin the approved IP.
// Do not follow redirects and do not fetch the body.
export async function probe(rawUrl) {
  const started = performance.now();
  try {
    const url = validateUrl(rawUrl);
    const results = await withTimeout(lookup(url.hostname, { all: true, verbatim: true }), TIMEOUT_MS);
    if (!results.length || results.some(r => !isPublicAddress(r.address))) throw codedError('BLOCKED_TARGET');
    const pinned = results.find(r => r.family === 4) || results[0];
    const remaining = Math.max(1, TIMEOUT_MS - (performance.now() - started));
    return await new Promise((resolve, reject) => {
      let timer;
      const request = (url.protocol === 'https:' ? https : http).request(url, {
        method: 'GET', agent: false, headers: { 'User-Agent': 'CloudPulse/1.0', Accept: '*/*' },
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, [pinned]);
          else callback(null, pinned.address, pinned.family);
        },
      }, response => {
        clearTimeout(timer);
        resolve({ httpStatus: response.statusCode, responseMs: Math.round(performance.now() - started) });
        response.destroy();
      });
      request.on('error', error => { clearTimeout(timer); reject(error); });
      timer = setTimeout(() => request.destroy(codedError('TIMEOUT')), remaining);
      request.end();
    });
  } catch (error) {
    return { errorCode: error instanceof HttpError ? 'BLOCKED_TARGET' : (error.code || 'CONNECTION'), responseMs: null };
  }
}
