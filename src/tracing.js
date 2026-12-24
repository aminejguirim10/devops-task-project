const crypto = require('crypto');

const SERVICE_NAME = 'devops-task-api';

function buildOtlpSpan({
  traceId,
  spanId,
  parentSpanId,
  name,
  kind = 2,
  startTimeUnixNano,
  endTimeUnixNano,
  attributes = {},
  statusCode = 1,
}) {
  const span = {
    traceId,
    spanId,
    name,
    kind,
    startTimeUnixNano: String(startTimeUnixNano),
    endTimeUnixNano: String(endTimeUnixNano),
    attributes: Object.entries(attributes).map(([key, value]) => ({
      key,
      value:
        typeof value === 'number'
          ? { intValue: String(Math.round(value)) }
          : { stringValue: String(value) },
    })),
    status: { code: statusCode },
  };
  if (parentSpanId) span.parentSpanId = parentSpanId;
  return span;
}

function buildOtlpPayload(spans) {
  return {
    resourceSpans: [
      {
        resource: {
          attributes: [
            { key: 'service.name', value: { stringValue: SERVICE_NAME } },
            { key: 'service.version', value: { stringValue: '1.0.0' } },
          ],
        },
        scopeSpans: [
          {
            scope: { name: 'devops-task-api-tracer', version: '1.0.0' },
            spans,
          },
        ],
      },
    ],
  };
}

function exportSpansToJaeger(spans) {
  const baseUrl = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!baseUrl || spans.length === 0) return;

  const url = `${baseUrl.replace(/\/+$/, '')}/v1/traces`;
  const payload = buildOtlpPayload(spans);

  // Fire-and-forget so tracing never blocks or fails an API response
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(1500),
  }).catch(() => {});
}

function normalizeTraceId(raw) {
  if (typeof raw === 'string' && /^[0-9a-f]{32}$/i.test(raw)) {
    return raw.toLowerCase();
  }
  return crypto.randomBytes(16).toString('hex');
}

function newSpanId() {
  return crypto.randomBytes(8).toString('hex');
}

module.exports = {
  buildOtlpSpan,
  buildOtlpPayload,
  exportSpansToJaeger,
  normalizeTraceId,
  newSpanId,
};
