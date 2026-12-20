// @ts-ignore -- mongoose dependency/type declarations may be unavailable in the current workspace.
import mongoose, { Schema } from "mongoose";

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

// Har school ke liye alag counter: STD-0001, STD-0002...
export const nextStudentCode = async (workspaceId: string): Promise<string> => {
  const counter = await Counter.findOneAndUpdate(
    { _id: `student:${workspaceId}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `STD-${String(counter!.seq).padStart(4, "0")}`;
};