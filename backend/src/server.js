require('dotenv').config();

const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI;

async function startServer() {
  await connectDB(MONGO_URI);

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`Smart Lab Tracker API listening on port ${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
