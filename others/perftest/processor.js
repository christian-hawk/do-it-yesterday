const http = require('http');
const https = require('https');

/**
 * Artillery processor for Q&C API performance tests.
 * Logs in exactly once and shares the token across all virtual users.
 */

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';
const API_PREFIX = '/api/v1';
const EMAIL = process.env.TEST_EMAIL || 'admin@teammateai.com';
const PASSWORD = process.env.TEST_PASSWORD || 'ADmin@1234567';

// Single shared login promise — ensures only one login request is made
let loginPromise = null;

function doPost(urlStr, payload) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const isHttps = url.protocol === 'https:';
    const transport = isHttps ? https : http;
    const body = JSON.stringify(payload);

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    };

    const req = transport.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Failed to parse response: ${data.substring(0, 200)}`));
        }
      });
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

/**
 * Perform a single login and return the access token.
 * Called once and shared via promise across all VUs in this worker.
 */
function doLogin() {
  return doPost(`${BASE_URL}${API_PREFIX}/auth/login`, {
    email: EMAIL,
    password: PASSWORD,
    rememberMe: false,
  }).then((body) => {
    const result = body.data || body;
    if (result.accessToken) {
      console.log('[auth] Login successful, token cached for all VUs');
      return result.accessToken;
    }
    if (result.authChallengeToken) {
      console.error('[auth] MFA/device challenge returned. Set MFA_REQUIRED=false and DEVICE_VERIFICATION_REQUIRED=false');
    } else {
      console.error('[auth] Unexpected response:', JSON.stringify(body).substring(0, 200));
    }
    return '';
  });
}

/**
 * beforeScenario hook — all VUs share one login call per worker process.
 */
async function authenticateUser(context, events) {
  if (!loginPromise) {
    loginPromise = doLogin();
  }
  context.vars.accessToken = await loginPromise;
}

/**
 * Capture a shipment ID from a list response for detail requests.
 */
function captureShipmentId(req, res, context, events) {
  try {
    const body = typeof res.body === 'string' ? JSON.parse(res.body) : res.body;
    const result = body.data || body;
    const items = result.items || result;
    if (Array.isArray(items) && items.length > 0) {
      context.vars.shipmentId = items[0].id;
    } else {
      context.vars.shipmentId = '00000000-0000-0000-0000-000000000000';
    }
  } catch {
    context.vars.shipmentId = '00000000-0000-0000-0000-000000000000';
  }
}

module.exports = {
  authenticateUser,
  captureShipmentId,
};
