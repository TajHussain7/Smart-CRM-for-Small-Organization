import cron from "node-cron";
import { Invoice } from "../modules/school/invoices/invoice.model";
import { InvoiceStatus } from "../common/constants/invoiceStatus";

export const markOverdueInvoicesJob = async () => {
  await Invoice.updateMany(
    {
      dueDate: { $lt: new Date() },
      status: { $in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] },
    },
    { $set: { status: InvoiceStatus.OVERDUE } }
  );
};

export const scheduleOverdueInvoicesJob = () => {
  cron.schedule("5 0 * * *", async () => {
    try {
      await markOverdueInvoicesJob();
    } catch (error) {
      console.error("[Overdue Job] Failed:", error instanceof Error ? error.message : error);
    }
  });
};