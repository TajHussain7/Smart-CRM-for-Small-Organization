import mongoose, { Schema } from "mongoose";
import { Invoice } from "../../modules/school/invoices/invoice.model";

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String },
  seq: { type: Number, default: 0 },
});

const Counter =
  (mongoose.models.Counter as mongoose.Model<ICounter>) ||
  mongoose.model<ICounter>("Counter", counterSchema);

export const generateInvoiceNumber = (year: number, month: number, sequence: number): string => {
  const paddedMonth = month.toString().padStart(2, "0");
  const paddedSeq = sequence.toString().padStart(4, "0");
  return `INV-${year}${paddedMonth}-${paddedSeq}`;
};

// Generates a globally unique, collision-safe invoice number (INV-YYYYMM-NNNN)
// matching the unique index on invoices.invoiceNumber across all workspaces.
export const nextInvoiceNumber = async (year: number, month: number): Promise<string> => {
  const paddedMonth = month.toString().padStart(2, "0");
  const counterId = `invoice:${year}${paddedMonth}`;

  for (let attempt = 0; attempt < 50; attempt++) {
    const counter = await Counter.findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const candidate = generateInvoiceNumber(year, month, counter!.seq);
    const exists = await Invoice.exists({ invoiceNumber: candidate });
    if (!exists) return candidate;
  }

  // Fallback suffix if an unusually large block of pre-existing numbers exists
  return `INV-${year}${paddedMonth}-${Date.now().toString(36).toUpperCase()}`;
};
