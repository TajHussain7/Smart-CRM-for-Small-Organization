import { Student } from "../students/student.model";
import { Invoice } from "../invoices/invoice.model";
import { InvoiceStatus } from "../../../common/constants/invoiceStatus";
import { NotFoundError, ForbiddenError } from "../../../common/errors";

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000; // Pakistan UTC+5

// Student isi school ka ho aur us mahine ki fee PAID ho, tabhi gym/barber access
export const assertFacilityAccess = async (
  workspaceId: string,
  studentId: string,
  visitAt: Date
) => {
  const student = await Student.findOne({ _id: studentId, workspaceId });
  if (!student) throw new NotFoundError("Student not found");

  const local = new Date(visitAt.getTime() + PKT_OFFSET_MS);
  const month = local.getUTCMonth() + 1;
  const year = local.getUTCFullYear();

  const invoice = await Invoice.findOne({ workspaceId, studentId, month, year });
  if (!invoice) {
    throw new ForbiddenError("No fee invoice for this month. Facility access is locked");
  }
  if (invoice.status !== InvoiceStatus.PAID) {
    throw new ForbiddenError("Fee not paid for this month. Facility access is locked");
  }
  return student;
};