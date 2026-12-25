import cron from "node-cron";
import { Invoice } from "../modules/school/invoices/invoice.model";
import { InvoiceStatus } from "../common/constants/invoiceStatus";

export const markOverdueInvoicesJob = async () => {
  const result = await Invoice.updateMany(
    {
      dueDate: { $lt: new Date() },
      status: { $in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL] },
    },
    { $set: { status: InvoiceStatus.OVERDUE } }
  );
  console.log(`[Overdue Job] Invoices marked overdue: ${result.modifiedCount}`);
};

export const scheduleOverdueInvoicesJob = () => {
  cron.schedule("5 0 * * *", async () => {
    try {
      await markOverdueInvoicesJob();
    } catch (error) {
      console.error("[Overdue Job] Failed:", error);
    }
  });
  console.log("Overdue job scheduled (runs daily at 00:05)");
};