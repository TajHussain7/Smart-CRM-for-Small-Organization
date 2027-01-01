import app from "./app";
import { connectDB } from "./database/connection";
import { env } from "./config/env";
import { scheduleOverdueInvoicesJob } from "./jobs/markOverdueInvoices.job";
import { scheduleMonthlyInvoicesJob } from "./jobs/generateMonthlyInvoices.job";
import { schedulePendingAlertsJob } from "./jobs/sendPendingAlerts.job";
import { scheduleFeeRemindersJob } from "./jobs/queueFeeReminders.job";
import { scheduleMembershipRemindersJob } from "./jobs/queueMembershipReminders.job";
import { scheduleAppointmentRemindersJob } from "./jobs/queueAppointmentReminders.job";
import { scheduleSubscriptionRemindersJob } from "./jobs/queueSubscriptionReminders.job";

const startServer = async () => {
  await connectDB();
  scheduleOverdueInvoicesJob();
  scheduleMonthlyInvoicesJob();
  schedulePendingAlertsJob();
  scheduleFeeRemindersJob();
  scheduleMembershipRemindersJob();
  scheduleAppointmentRemindersJob();
  scheduleSubscriptionRemindersJob();
  app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port} (${env.nodeEnv})`);
  });
};

startServer();