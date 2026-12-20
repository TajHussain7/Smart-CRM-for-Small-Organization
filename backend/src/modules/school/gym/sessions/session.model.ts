import mongoose, { Schema, Document, Types } from "mongoose";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";

export interface ITrainingSession extends Document {
  workspaceId: Types.ObjectId;
  studentId: Types.ObjectId;
  staffName?: string;
  scheduledAt: Date;
  status: AppointmentStatus;
  notes?: string;
}

const trainingSessionSchema = new Schema<ITrainingSession>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    staffName: { type: String, trim: true },
    scheduledAt: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(AppointmentStatus),
      default: AppointmentStatus.CONFIRMED,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

trainingSessionSchema.index({ workspaceId: 1, staffName: 1, scheduledAt: 1 });
trainingSessionSchema.index({ workspaceId: 1, studentId: 1, scheduledAt: 1 });

export const TrainingSession = mongoose.model<ITrainingSession>(
  "TrainingSession",
  trainingSessionSchema
);