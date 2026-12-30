import { z } from "zod";
import { MembershipPlan } from "../../../../common/constants/membershipPlan";

export const createMemberSchema = z.object({
  studentId: z
    .string()
    .trim()
    .min(1, "A registered student must be selected for gym membership"),
  plan: z.nativeEnum(MembershipPlan),
  classes: z.array(z.string()).optional(),
  notes: z.string().trim().optional(),
});

export const updateMemberSchema = z.object({
  plan: z.nativeEnum(MembershipPlan).optional(),
  classes: z.array(z.string()).optional(),
  notes: z.string().trim().optional(),
});

export const renewMemberSchema = z.object({
  plan: z.nativeEnum(MembershipPlan),
});
