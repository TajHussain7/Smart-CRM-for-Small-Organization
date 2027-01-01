import cron from "node-cron";
import { Invoice } from "../modules/school/invoices/invoice.model";
import { InvoiceStatus } from "../common/constants/invoiceStatus";
import { getDateStringInTimezone, parseLocalDateTimeToUtc } from "../common/utils/timezone";

/** An invoice can be paid for the whole of its due date, so it is overdue from the next day. */
export const markOverdueInvoicesJob = async (now: Date = new Date()) => {
  const startOfToday = parseLocalDateTimeToUtc(getDateStringInTimezone(now), "00:00")!;
  await Invoice.updateMany(
    {
      dueDate: { $lt: startOfToday },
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