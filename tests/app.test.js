const request = require('supertest');
const { app } = require('../src/app');

describe('Task Management REST API', () => {
  let createdId;

  test('GET / returns service metadata', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.service).toBe('devops-task-api');
  });

  test('GET /health and /ready return 200', async () => {
    const health = await request(app).get('/health');
    const ready = await request(app).get('/ready');
    expect(health.statusCode).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(ready.statusCode).toBe(200);
    expect(ready.body.status).toBe('ready');
  });

  test('GET /api/tasks returns seeded tasks', async () => {
    const res = await request(app).get('/api/tasks');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.count).toBeGreaterThanOrEqual(2);
  });

  test('POST /api/tasks creates a new task', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .send({ title: 'Write CI/CD pipeline', completed: false });
    expect(res.statusCode).toBe(201);
    expect(res.body.title).toBe('Write CI/CD pipeline');
    expect(res.body.completed).toBe(false);
    createdId = res.body.id;
  });

  test('POST /api/tasks rejects invalid payload', async () => {
    const res = await request(app).post('/api/tasks').send({ title: '' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('GET /api/tasks/:id returns created task', async () => {
    const res = await request(app).get(`/api/tasks/${createdId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBe(createdId);
  });

  test('PUT /api/tasks/:id updates a task', async () => {
    const res = await request(app)
      .put(`/api/tasks/${createdId}`)
      .send({ completed: true });
    expect(res.statusCode).toBe(200);
    expect(res.body.completed).toBe(true);
  });

  test('GET /api/tasks?completed=true filters tasks', async () => {
    const res = await request(app).get('/api/tasks?completed=true');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.every((t) => t.completed === true)).toBe(true);
  });

  test('DELETE /api/tasks/:id deletes a task', async () => {
    const del = await request(app).delete(`/api/tasks/${createdId}`);
    expect(del.statusCode).toBe(204);
    const after = await request(app).get(`/api/tasks/${createdId}`);
    expect(after.statusCode).toBe(404);
  });

  test('Unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Route not found');
  });

  test('GET /metrics exposes Prometheus metrics', async () => {
    const res = await request(app).get('/metrics');
    expect(res.statusCode).toBe(200);
    expect(res.text).toContain('http_requests_total');
    expect(res.text).toContain('http_request_duration_seconds');
    expect(res.text).toContain('tasks_total');
  });

  test('Responses propagate X-Trace-Id and traceparent headers', async () => {
    const customTrace = '4bf92f3577b34da6a3ce929d0e0e4736';
    const res = await request(app).get('/health').set('X-Trace-Id', customTrace);
    expect(res.headers['x-trace-id']).toBe(customTrace);
    expect(res.headers.traceparent).toMatch(new RegExp(`^00-${customTrace}-[0-9a-f]{16}-01$`));
  });

  test('Tracing helper builds valid OTLP/HTTP payload for Jaeger', () => {
    const { buildOtlpSpan, buildOtlpPayload } = require('../src/tracing');
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    const span = buildOtlpSpan({
      traceId,
      spanId: '00f067aa0ba902b7',
      name: 'GET /api/tasks',
      startTimeUnixNano: 1000000n,
      endTimeUnixNano: 2000000n,
      attributes: { 'http.status_code': 200 },
    });
    const payload = buildOtlpPayload([span]);
    expect(payload.resourceSpans[0].resource.attributes[0].value.stringValue).toBe('devops-task-api');
    expect(payload.resourceSpans[0].scopeSpans[0].spans[0].traceId).toBe(traceId);
  });
});
