import { Router } from "express";
import { Schema, model } from "mongoose";
import { z } from "zod";
import { AttendanceStatus } from "../../../common/constants/attendanceStatus";
import { BadRequestError, NotFoundError, ConflictError } from "../../../common/errors";
import { authenticate } from "../../../common/middleware/auth.middleware";
import { attachTenant } from "../../../common/middleware/tenant.middleware";
import { sendSuccess } from "../../../common/utils/apiResponse";
import { Teacher } from "./teacher.model";

const schema = new Schema({
  workspaceId: { type: Schema.Types.ObjectId, required: true },
  teacherId: { type: Schema.Types.ObjectId, ref: "Teacher", required: true },
  date: { type: String, required: true },
  status: { type: String, enum: Object.values(AttendanceStatus), required: true },
  notes: { type: String, maxlength: 500, default: "" },
  markedBy: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: true });
schema.index({ workspaceId: 1, date: 1, teacherId: 1 }, { unique: true });
const Record = model("TeacherAttendance", schema);

const id = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const day = z.iso.date();
const register = z.object({
  date: day,
  records: z.array(z.object({
    teacherId: id,
    status: z.nativeEnum(AttendanceStatus),
    notes: z.string().trim().max(500).optional(),
  }).strict()).min(1).max(500),
}).strict();

// Each workspace manages its own teachers: the workspace always comes from the token.
const router = Router();
router.use(authenticate, attachTenant);

router.get("/", async (req, res, next) => {
  try {
    const date = day.safeParse(req.query.date);
    if (!date.success) throw new BadRequestError("Select a valid date.");
    const { workspaceId } = req.user!;
    const [teachers, records] = await Promise.all([
      Teacher.find({ workspaceId }).select("name subject").sort({ name: 1 }).lean(),
      Record.find({ workspaceId, date: date.data }).lean(),
    ]);
    sendSuccess(res, 200, "Teacher attendance", { teachers, records });
  } catch (error) { next(error); }
});

// Marks or updates any number of teachers for one day.
router.post("/", async (req, res, next) => {
  try {
    const body = register.safeParse(req.body);
    if (!body.success) throw new BadRequestError("Invalid teacher, date, status or notes.");
    const { userId, workspaceId } = req.user!;
    const { date, records } = body.data;
    const ids = [...new Set(records.map(r => r.teacherId))];
    if (ids.length !== records.length) throw new BadRequestError("Each teacher can be marked once per day.");
    if (await Teacher.countDocuments({ _id: { $in: ids }, workspaceId }) !== ids.length) {
      throw new NotFoundError("Teacher not found.");
    }
    await Record.bulkWrite(records.map(({ teacherId, status, notes }) => ({
      updateOne: {
        filter: { workspaceId, date, teacherId },
        update: { $set: { status, markedBy: userId, ...(notes !== undefined && { notes }) } },
        upsert: true,
      },
    })) as unknown as Parameters<typeof Record.bulkWrite>[0]);
    sendSuccess(res, 200, "Attendance saved", await Record.find({ workspaceId, date, teacherId: { $in: ids } }).lean());
  } catch (error) {
    next((error as { code?: number }).code === 11000 ? new ConflictError("Attendance changed. Refresh and try again.") : error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!id.safeParse(req.params.id).success) throw new BadRequestError("Invalid attendance ID.");
    const row = await Record.findOneAndDelete({ _id: req.params.id, workspaceId: req.user!.workspaceId });
    if (!row) throw new NotFoundError("Attendance not found.");
    sendSuccess(res, 200, "Attendance removed", null);
  } catch (error) { next(error); }
});

export default router;
