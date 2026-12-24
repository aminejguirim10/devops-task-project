const { app } = require('./app');

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  process.stdout.write(
    `${JSON.stringify({ level: 'info', msg: 'Server started', port: PORT, ts: new Date().toISOString() })}\n`,
  );
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
