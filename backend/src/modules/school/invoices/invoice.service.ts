import { Invoice } from "./invoice.model";
import { FeePayment } from "./payment.model";
import { Student } from "../students/student.model";
import { InvoiceStatus } from "../../../common/constants/invoiceStatus";
import { PaymentMethod } from "../../../common/constants/paymentMethod";
import { nextInvoiceNumber } from "../../../common/utils/invoiceNumber";
import { NotFoundError, BadRequestError } from "../../../common/errors";
import { Workspace } from "../../workspaces/workspace.model";
import { cancelPendingNotifications } from "../../notifications/notificationQueue.service";
export const DUE_DAY_OF_MONTH = 10;

const mapInvoiceStatusToFeeStatus = (
  status: InvoiceStatus
): "Paid" | "Pending" | "Overdue" => {
  if (status === InvoiceStatus.PAID) return "Paid";
  if (status === InvoiceStatus.OVERDUE) return "Overdue";
  return "Pending";
};

export const syncStudentFeeStatus = async (
  workspaceId: string,
  studentId?: string | { toString(): string } | null
) => {
  if (!studentId) return null;
  const normalizedStudentId = String(studentId);
  const latestInvoice = await Invoice.findOne({ workspaceId, studentId: normalizedStudentId })
    .sort({ year: -1, month: -1, createdAt: -1 })
    .select("status")
    .lean();

  if (!latestInvoice) return null;

  const feeStatus = mapInvoiceStatusToFeeStatus(latestInvoice.status);
  await Student.updateOne(
    { _id: normalizedStudentId, workspaceId },
    { $set: { feeStatus } }
  );
  return feeStatus;
};

export const getLatestFeeStatusMap = async (
  workspaceId: string,
  studentIds: Array<string | { toString(): string }>
): Promise<Map<string, "Paid" | "Pending" | "Overdue">> => {
  const result = new Map<string, "Paid" | "Pending" | "Overdue">();
  if (!studentIds.length) return result;

  const normalizedIds = studentIds.map((id) => String(id));
  const invoices = await Invoice.find({
    workspaceId,
    studentId: { $in: normalizedIds },
  })
    .sort({ year: -1, month: -1, createdAt: -1 })
    .select("studentId status year month")
    .lean();

  for (const inv of invoices) {
    const key = String(inv.studentId);
    if (!result.has(key)) {
      result.set(key, mapInvoiceStatusToFeeStatus(inv.status));
    }
  }
  return result;
};

interface GenerateInvoicesInput {
  workspaceId: string;
  month: number;
  year: number;
  /** Limits which students are invoiced. Everyone is when it is left out. */
  students?: Record<string, unknown>;
}

export const generateMonthlyInvoices = async (input: GenerateInvoicesInput) => {
  const students = await Student.find({ ...input.students, workspaceId: input.workspaceId });
  const invoiced = new Set(
    (
      await Invoice.distinct("studentId", {
        workspaceId: input.workspaceId,
        month: input.month,
        year: input.year,
      })
    ).map(String)
  );
  const dueDate = new Date(input.year, input.month - 1, DUE_DAY_OF_MONTH);
  let created = 0;
  let skipped = 0;

  for (const student of students) {
    if (invoiced.has(String(student._id))) {
      skipped++;
      continue;
    }

    let createdForStudent = false;
    for (let attempt = 0; attempt < 10; attempt++) {
      const invoiceNumber = await nextInvoiceNumber(input.year, input.month);
      try {
        await Invoice.create({
          workspaceId: input.workspaceId,
          studentId: student._id,
          invoiceNumber,
          month: input.month,
          year: input.year,
          amountDue: student.monthlyFee,
          amountPaid: 0,
          status: InvoiceStatus.PENDING,
          dueDate,
        });
        created++;
        createdForStudent = true;
        await syncStudentFeeStatus(input.workspaceId, student._id);
        break;
      } catch (err: any) {
        if (err?.code === 11000) {
          const dupKeys = Object.keys(err?.keyPattern || {});
          const isDuplicateInvoiceNumber =
            dupKeys.includes("invoiceNumber") ||
            (typeof err?.message === "string" && err.message.includes("invoiceNumber"));

          if (isDuplicateInvoiceNumber) {
            continue;
          }

          // Duplicate (workspaceId, studentId, month, year) created by a concurrent request
          skipped++;
          createdForStudent = true;
          break;
        }
        throw err;
      }
    }

    if (!createdForStudent) {
      throw new Error("Could not assign a unique invoice number. Please try again.");
    }
  }

  return { created, skipped, totalStudents: students.length };
};

interface RecordPaymentInput {
  workspaceId: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
}

export const recordFeePayment = async (input: RecordPaymentInput) => {
  const invoice = await Invoice.findOne({ _id: input.invoiceId, workspaceId: input.workspaceId });
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }

  const remainingBalance = invoice.amountDue - invoice.amountPaid;
  if (input.amount > remainingBalance) {
    throw new BadRequestError(
      `Payment exceeds remaining balance. Remaining: ${remainingBalance}`
    );
  }

  const paymentCount = await FeePayment.countDocuments({ workspaceId: input.workspaceId });
  const receiptNumber = `RCP-${Date.now()}-${paymentCount + 1}`;

  const payment = await FeePayment.create({
    workspaceId: input.workspaceId,
    invoiceId: input.invoiceId,
    amount: input.amount,
    method: input.method,
    receiptNumber,
  });

  invoice.amountPaid += input.amount;
  invoice.status =
    invoice.amountPaid >= invoice.amountDue ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
  await invoice.save();

  const syncedFeeStatus = await syncStudentFeeStatus(input.workspaceId, invoice.studentId);

  if (invoice.status === InvoiceStatus.PAID) {
    await cancelPendingNotifications(
      input.workspaceId,
      "invoice",
      invoice._id,
      "Cancelled: invoice fully paid"
    );
  }

  return {
    payment,
    invoice,
    remainingBalance: invoice.amountDue - invoice.amountPaid,
    studentFeeStatus: syncedFeeStatus,
  };
};

export const getInvoices = async (workspaceId: string) => {
  return Invoice.find({ workspaceId })
    .populate("studentId", "name studentId grade section classLevel")
    .sort({ dueDate: -1 });
};

export const getPayments = async (workspaceId: string) => {
  return FeePayment.find({ workspaceId })
    .populate({ path: "invoiceId", populate: { path: "studentId", select: "name className" } })
    .sort({ paidAt: -1 });
};
export const getInvoiceForPdf = async (workspaceId: string, invoiceId: string) => {
  const invoice = await Invoice.findOne({ _id: invoiceId, workspaceId }).populate(
    "studentId",
    "name classLevel section"
  );
  if (!invoice) {
    throw new NotFoundError("Invoice not found");
  }
  return invoice;
};

export const getPaymentForReceipt = async (workspaceId: string, paymentId: string) => {
  const payment = await FeePayment.findOne({ _id: paymentId, workspaceId }).populate({
    path: "invoiceId",
    populate: { path: "studentId", select: "name" },
  });
  if (!payment) {
    throw new NotFoundError("Payment not found");
  }
  return payment;
};
export const getWorkspaceName = async (workspaceId: string) => {
  const workspace = await Workspace.findById(workspaceId).select("name");

  if (!workspace) {
    throw new NotFoundError("Workspace not found");
  }

  return workspace.name;
};