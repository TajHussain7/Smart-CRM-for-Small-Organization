import mongoose, { Schema, Document } from "mongoose";
import { access, type Subscription } from "../subscriptions/policy";
export interface IWorkspace extends Document {
  subscription?: Subscription;
  name: string;
  ownerName: string;
  ownerEmail: string;
  isDemo: boolean;
  schoolEnabled: boolean;
  gymEnabled: boolean;
  barberEnabled: boolean;
  schoolFeatures: string[];
  gymFeatures: string[];
  barberFeatures: string[];
  createdAt: Date;
  updatedAt: Date;
}
const workspaceSchema = new Schema<IWorkspace>(
  {
    name: { type: String, required: true, trim: true },
    ownerName: { type: String, default: "", trim: true },
    ownerEmail: { type: String, default: "", trim: true, lowercase: true },
    subscription: {
      type: new Schema({
        // STANDARD and PREMIUM are retired but may exist in stored records.
        plan: { type: String, enum: ["LEGACY", "TRIAL", "BASIC", "STANDARD", "PREMIUM"], required: true },
        status: { type: String, enum: ["ACTIVE", "SUSPENDED", "EXPIRED"], required: true },
        expiresAt: Date,
        changedBy: { type: String, select: false },
        revision: { type: Number, required: true },
      }, { _id: false }),
      default: undefined,
    },
    isDemo: { type: Boolean, default: false },
    schoolEnabled: { type: Boolean, default: true },
    gymEnabled: { type: Boolean, default: true },
    barberEnabled: { type: Boolean, default: true },
    schoolFeatures: {
      type: [String],
      default: ["students", "teachers", "attendance", "invoices", "schedule", "reports"],
    },
    gymFeatures: {
      type: [String],
      default: ["members", "renewal", "training", "reports"],
    },
    barberFeatures: {
      type: [String],
      default: ["clients", "payments", "appointments", "services", "reports"],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, any>) => {
        const rights = access(_doc);
        if (ret.subscription) {
          ret.subscription.plan = rights.plan;
          ret.subscription.status = rights.status;
          delete ret.subscription.changedBy;
          ret.gymEnabled = rights.gym;
          ret.schoolEnabled = rights.school;
          ret.barberEnabled = rights.barber;
        }
        ret.gym = ret.gymEnabled;
        ret.barber = ret.barberEnabled;
        ret.school = ret.schoolEnabled;
        return ret;
      },
    },
  }
);

export const Workspace = mongoose.model<IWorkspace>("Workspace", workspaceSchema);
