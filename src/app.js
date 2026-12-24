const express = require('express');
const helmet = require('helmet');
const { observabilityMiddleware, metricsHandler, logJson } = require('./observability');

const app = express();
app.use(helmet());
app.use(express.json());

const tasks = new Map();
let nextId = 1;

app.use(observabilityMiddleware(tasks));

// Seed two sample tasks for immediate demo usability
tasks.set(nextId, { id: nextId++, title: 'Containerize API with Docker', completed: true });
tasks.set(nextId, { id: nextId++, title: 'Deploy to Minikube cluster', completed: false });

app.get('/', (req, res) => {
  res.json({
    service: 'devops-task-api',
    version: '1.0.0',
    status: 'running',
    endpoints: ['/health', '/ready', '/metrics', '/api/tasks'],
  });
});

app.get('/metrics', metricsHandler);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

app.get('/ready', (req, res) => {
  res.status(200).json({ status: 'ready' });
});

app.get('/api/tasks', (req, res) => {
  const { completed } = req.query;
  let list = Array.from(tasks.values());
  if (completed === 'true' || completed === 'false') {
    list = list.filter((t) => t.completed === (completed === 'true'));
  }
  res.json({ count: list.length, data: list });
});

app.get('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = tasks.get(id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  return res.json(task);
});

app.post('/api/tasks', (req, res) => {
  const { title, completed = false } = req.body || {};
  if (typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({ error: 'Field "title" must be a non-empty string' });
  }
  if (typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'Field "completed" must be a boolean' });
  }
  const task = { id: nextId++, title: title.trim(), completed };
  tasks.set(task.id, task);
  return res.status(201).json(task);
});

app.put('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const task = tasks.get(id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const { title, completed } = req.body || {};
  if (title !== undefined) {
    if (typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: 'Field "title" must be a non-empty string' });
    }
    task.title = title.trim();
  }
  if (completed !== undefined) {
    if (typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'Field "completed" must be a boolean' });
    }
    task.completed = completed;
  }
  tasks.set(id, task);
  return res.json(task);
});

app.delete('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!tasks.delete(id)) return res.status(404).json({ error: 'Task not found' });
  return res.status(204).send();
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, _next) => {
  logJson('error', { msg: 'unhandled_error', traceId: req.traceId, error: err.message });
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = { app, tasks };
