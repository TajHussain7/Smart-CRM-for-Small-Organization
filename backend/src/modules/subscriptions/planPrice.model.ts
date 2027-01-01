import { Schema, model } from "mongoose";

// One record per plan, keyed by plan name. Prices are whole PKR per month.
const PlanPrice = model("PlanPrice", new Schema({
  _id: { type: String, enum: ["BASIC"], required: true },
  monthlyPrice: { type: Number, required: true, min: 1 },
  changedBy: { type: String, required: true },
}, { timestamps: true }));

export async function basicPrice(): Promise<number | null> {
  const row = await PlanPrice.findById("BASIC").select("monthlyPrice").lean();
  return row?.monthlyPrice ?? null;
}

export async function setBasicPrice(monthlyPrice: number, changedBy: string) {
  await PlanPrice.findOneAndUpdate(
    { _id: "BASIC" },
    { $set: { monthlyPrice, changedBy } },
    { upsert: true, runValidators: true },
  );
  return monthlyPrice;
}
