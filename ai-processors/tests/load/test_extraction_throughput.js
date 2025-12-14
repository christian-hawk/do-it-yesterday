import http from 'k6/http';
import { check, sleep } from 'k6';

const API_URL = __ENV.API_URL || 'https://6nqyxwa2ekrplqbh35afaamjde0pdriy.lambda-url.eu-central-1.on.aws';

export const options = {
  scenarios: {
    load_test: {
      executor: 'shared-iterations',
      vus: 20,
      iterations: 40,
      maxDuration: '120m',
    },
  },
  thresholds: {
    'http_req_duration{type:submit}': ['p(95)<500'],
    'checks{type:submitted}': ['rate>0.99'],
    'checks{type:completed}': ['rate>0.95'],
  },
};

const schema = JSON.parse(open('../fixtures/schemas/invoice.json'));

const PAYLOAD_TEMPLATE = {
  fileUrl: __ENV.FILE_URL || 's3://dev-qc-pdf-parser/test-docs/sample_invoice.pdf',
  callbackUrl: __ENV.CALLBACK_URL || 'https://example.com/webhook',
  schema: schema,
};

export default function () {
  // sleep(__VU * 1.5)
  // 1. Submit job
  const submitRes = http.post(
    `${API_URL}/jobs`,
    JSON.stringify(PAYLOAD_TEMPLATE),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { type: 'submit' },
    }
  );

  const submitted = check(
    submitRes,
    { 'job submitted': (r) => r.status === 202 },
    { type: 'submitted' }
  );

  if (!submitted) {
    console.error(`Submit failed: ${submitRes.status} - ${submitRes.body}`);
    return;
  }

  const jobId = submitRes.json('jobId');

  // 2. Poll until terminal state
  let status = 'PENDING';
  let attempts = 0;
  const maxAttempts = 120; // 10 min with 5s interval
  const pollInterval = 5;

  while (status !== 'COMPLETED' && status !== 'FAILED' && attempts < maxAttempts) {
    sleep(pollInterval);

    const pollRes = http.get(`${API_URL}/jobs/${jobId}`, {
      tags: { type: 'poll' },
    });

    if (pollRes.status === 200) {
      status = pollRes.json('status');
    }

    attempts++;
  }

  // 3. Check final status
  check(
    { status },
    { 'job completed': (s) => s.status === 'COMPLETED' },
    { type: 'completed' }
  );

  if (status === 'FAILED') {
    console.warn(`Job ${jobId} failed`);
  } else if (status !== 'COMPLETED') {
    console.error(`Job ${jobId} timeout - last status: ${status}`);
  }
}
