import app from "./app";
import { connectDB } from "./database/connection";
import { env } from "./config/env";
import { scheduleOverdueInvoicesJob } from "./jobs/markOverdueInvoices.job";
import { schedulePendingAlertsJob } from "./jobs/sendPendingAlerts.job";

const startServer = async () => {
  await connectDB();
  scheduleOverdueInvoicesJob();
  schedulePendingAlertsJob();
  app.listen(env.port, () => {
    console.log(`Server running at http://localhost:${env.port}`);
  });
};

startServer();