require('dotenv').config({ path: require('node:path').join(__dirname, '.env') });

const app = require('./app');
const connectDB = require('./app/config/db');
const mongoose = require('mongoose');

async function main() {
  const port = process.env.PORT || 4000;
  const host = process.env.HOST || '127.0.0.1';

  await connectDB();
  if (!process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is required in server/.env');
  await require('./app/models/notification').init();
  await require('./app/models/defenceNotice').init();
  await require('./app/models/department').init();
  await require('./app/models/supervisor').init();
  await require('./app/models/student').init();
  await require('./app/models/examiner').init();
  await require('./app/models/workspace').init();
  await require('./app/models/chatPage').init();
  await require('./app/models/chatRead').init();
  await require('./app/models/supervisionLedger').init();

  const server = app.listen(port, host, () => {
    console.log(`Server running at http://${host}:${port}`);
  });

  server.on('error', async (error) => {
    console.error('Failed to start server:', error.message);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
}

main().catch(async (error) => {
  console.error('Failed to bootstrap server:', error.message);
  process.exitCode = 1;
  await mongoose.disconnect();
});
