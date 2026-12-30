import mongoose, { Schema, Document, Types } from "mongoose";

export interface IAdmin extends Document {
  workspaceId: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  isEmailVerified: boolean;
  emailVerifiedAt?: Date | null;
  passwordChangedAt?: Date | null;
  tokenVersion: number;
  phone?: string;
  address?: string;
  bio?: string;
}

const adminSchema = new Schema<IAdmin>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    // Default true preserves backward compatibility for existing accounts and seeded demo admins.
    // New registrations explicitly require OTP verification before Admin creation.
    isEmailVerified: { type: Boolean, default: true },
    emailVerifiedAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    bio: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

export const Admin = mongoose.model<IAdmin>("Admin", adminSchema);