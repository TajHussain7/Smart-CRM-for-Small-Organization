import cron from "node-cron";
import { Workspace } from "../modules/workspaces/workspace.model";
import { access } from "../modules/subscriptions/policy";
import { DUE_DAY_OF_MONTH, generateMonthlyInvoices } from "../modules/school/invoices/invoice.service";
import { getDateStringInTimezone } from "../common/utils/timezone";
import { env } from "../config/env";

/**
 * Creates this month's fee invoices for every active school. It is safe to
 * repeat: students who already have an invoice are skipped. Repeating it until
 * the due date covers a server that was down on the 1st, a plan renewed a few
 * days late and students admitted early in the month. After the due date a new
 * invoice would be overdue at once, so that is left to the admin.
 */
export const generateMonthlyInvoicesJob = async (
  now: Date = new Date()
): Promise<{ workspaces: number; created: number }> => {
  const [year, month, day] = getDateStringInTimezone(now).split("-").map(Number);
  const result = { workspaces: 0, created: 0 };
  if (day > DUE_DAY_OF_MONTH) return result;

  const workspaces = await Workspace.find({ isDemo: { $ne: true } })
    .select("_id schoolEnabled gymEnabled barberEnabled subscription")
    .lean();

  for (const workspace of workspaces) {
    if (!access(workspace, now).school) continue;
    try {
      const { created } = await generateMonthlyInvoices({
        workspaceId: String(workspace._id),
        month,
        year,
        students: {
          monthlyFee: { $gt: 0 },
          // Students admitted from a later month are not charged for this one.
          admissionDate: { $not: { $gte: new Date(Date.UTC(year, month, 1)) } },
        },
      });
      result.workspaces += 1;
      result.created += created;
    } catch (error) {
      // One school's failure must not stop the others. The next run tries again.
      console.error(
        `[Monthly Invoices Job] Workspace ${workspace._id} failed:`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return result;
};

export const scheduleMonthlyInvoicesJob = () => {
  if (!env.cronEnabled) {
    return;
  }

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const { created } = await generateMonthlyInvoicesJob();
      if (created) console.log(`[Monthly Invoices Job] Created ${created} invoice(s).`);
    } catch (error) {
      console.error("[Monthly Invoices Job] Failed:", error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };

  cron.schedule("10 * * * *", run);
  // A host that sleeps when idle can miss every scheduled run, so also check at startup.
  void run();
};
