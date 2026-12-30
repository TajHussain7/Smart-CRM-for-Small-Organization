import mongoose, { Schema, Document, Types } from "mongoose";
import { MembershipPlan } from "../../../../common/constants/membershipPlan";

export interface IMember extends Document {
  workspaceId: Types.ObjectId;
  studentId?: Types.ObjectId;
  membershipId: string;
  name: string;
  phone: string;
  email?: string;
  plan: MembershipPlan;
  startDate: Date;
  expiryDate: Date;
  classes: string[];
  notes?: string;
}

const memberSchema = new Schema<IMember>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", index: true },
    membershipId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    plan: { type: String, enum: Object.values(MembershipPlan), required: true },
    startDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true },
    classes: { type: [String], default: [] },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

memberSchema.index(
  { workspaceId: 1, studentId: 1 },
  {
    unique: true,
    partialFilterExpression: { studentId: { $type: "objectId" } },
  }
);
memberSchema.index({ workspaceId: 1, phone: 1 });
memberSchema.index({ workspaceId: 1, membershipId: 1 }, { unique: true });
memberSchema.index({ workspaceId: 1, expiryDate: 1 });
memberSchema.index({ workspaceId: 1, plan: 1 });

export const Member = mongoose.model<IMember>("Member", memberSchema);
