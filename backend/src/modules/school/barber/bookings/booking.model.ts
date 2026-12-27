import mongoose, { Schema, Document, Types } from "mongoose";
import { AppointmentStatus } from "../../../../common/constants/appointmentStatus";

export interface IBarberAppointment extends Document {
  workspaceId: Types.ObjectId;
  clientId: Types.ObjectId;
  serviceId: Types.ObjectId;
  barberId: Types.ObjectId;
  date: string;
  time: string;
  status: AppointmentStatus;
  notes?: string;
}

const barberAppointmentSchema = new Schema<IBarberAppointment>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true },
    clientId: { type: Schema.Types.ObjectId, ref: "Client", required: true },
    serviceId: { type: Schema.Types.ObjectId, ref: "BarberService", required: true },
    barberId: { type: Schema.Types.ObjectId, ref: "Admin", required: true },
    date: { type: String, required: true, trim: true },
    time: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: Object.values(AppointmentStatus),
      default: AppointmentStatus.CONFIRMED,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

barberAppointmentSchema.index({ workspaceId: 1, date: 1, time: 1 });
barberAppointmentSchema.index({ workspaceId: 1, barberId: 1, date: 1, time: 1 });
barberAppointmentSchema.index({ workspaceId: 1, clientId: 1 });

export const BarberAppointment = mongoose.model<IBarberAppointment>(
  "BarberAppointment",
  barberAppointmentSchema
);
