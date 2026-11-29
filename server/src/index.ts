import { getApp } from './app.js';
import { startScheduler } from './cron/scheduler.js';

const app = await getApp();

startScheduler();

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Dawai Yaad API running on http://localhost:${PORT}`);
});
