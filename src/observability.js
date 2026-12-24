const crypto = require('crypto');
const client = require('prom-client');

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2],
  registers: [register],
});

const tasksTotalGauge = new client.Gauge({
  name: 'tasks_total',
  help: 'Current number of tasks stored in memory',
  registers: [register],
});

function logJson(level, payload) {
  const entry = { ts: new Date().toISOString(), level, service: 'devops-task-api', ...payload };
  const stream = level === 'error' ? process.stderr : process.stdout;
  stream.write(`${JSON.stringify(entry)}\n`);
}

function observabilityMiddleware(tasksMap) {
  return (req, res, next) => {
    const startNs = process.hrtime.bigint();
    const incomingTrace = req.headers['x-trace-id'];
    const traceId =
      typeof incomingTrace === 'string' && incomingTrace.length > 0
        ? incomingTrace
        : crypto.randomBytes(16).toString('hex');
    const spanId = crypto.randomBytes(8).toString('hex');

    req.traceId = traceId;
    req.spanId = spanId;
    res.setHeader('X-Trace-Id', traceId);
    res.setHeader('traceparent', `00-${traceId.slice(0, 32).padEnd(32, '0')}-${spanId}-01`);
    res.setHeader('Cache-Control', 'no-store');

    res.on('finish', () => {
      const durationSec = Number(process.hrtime.bigint() - startNs) / 1e9;
      const route = req.route && req.route.path ? req.route.path : req.path;
      const status = String(res.statusCode);

      if (req.path !== '/metrics') {
        httpRequestsTotal.inc({ method: req.method, route, status_code: status });
        httpRequestDuration.observe({ method: req.method, route, status_code: status }, durationSec);
        tasksTotalGauge.set(tasksMap.size);

        logJson(res.statusCode >= 500 ? 'error' : 'info', {
          msg: 'http_request',
          traceId,
          spanId,
          method: req.method,
          path: req.originalUrl,
          route,
          statusCode: res.statusCode,
          durationMs: Math.round(durationSec * 1000 * 100) / 100,
        });
      }
    });

    next();
  };
}

async function metricsHandler(_req, res) {
  res.setHeader('Content-Type', register.contentType);
  res.end(await register.metrics());
}

module.exports = { register, observabilityMiddleware, metricsHandler, logJson };
