import { Router } from "express";
import { Schema, model } from "mongoose";
import { z } from "zod";
import { AttendanceStatus } from "../../common/constants/attendanceStatus";
import { BadRequestError, NotFoundError, ForbiddenError, ConflictError } from "../../common/errors";
import { sendSuccess } from "../../common/utils/apiResponse";
import { Teacher } from "../school/teachers/teacher.model";
import { access } from "./policy";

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
const id = z.string().regex(/^[a-f\d]{24}$/i);
const day = z.iso.date();
const fields = z.object({
  status: z.nativeEnum(AttendanceStatus),
  notes: z.string().trim().max(500).optional(),
}).strict();
const create = fields.extend({ teacherId: id, date: day });
const router = Router();

router.use((_req, res, next) => {
  if (!access(res.locals.workspace).school) return next(new ForbiddenError("School access is inactive."));
  next();
});

router.get("/", async (req, res, next) => {
  try {
    const date = day.safeParse(req.query.date);
    if (!date.success) throw new BadRequestError("Select a valid date.");
    const workspaceId = res.locals.workspace._id;
    const [teachers, records] = await Promise.all([
      Teacher.find({ workspaceId }).select("name subject").sort({ name: 1 }).lean(),
      Record.find({ workspaceId, date: date.data }).lean(),
    ]);
    sendSuccess(res, 200, "Teacher attendance", { teachers, records });
  } catch (error) { next(error); }
});

router.post("/", async (req, res, next) => {
  try {
    const body = create.safeParse(req.body);
    if (!body.success) throw new BadRequestError("Invalid teacher, date, status or notes.");
    const workspaceId = res.locals.workspace._id;
    if (!await Teacher.exists({ _id: body.data.teacherId, workspaceId })) throw new NotFoundError("Teacher not found.");
    const row = await Record.create({ ...body.data, workspaceId, markedBy: req.user!.userId });
    sendSuccess(res, 201, "Attendance marked", row);
  } catch (error) {
    next((error as {code?: number}).code === 11000 ? new ConflictError("Attendance already marked for this day.") : error);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const body = fields.safeParse(req.body);
    if (!body.success || !id.safeParse(req.params.id).success) throw new BadRequestError("Invalid attendance update.");
    const row = await Record.findOneAndUpdate(
      { _id: req.params.id, workspaceId: res.locals.workspace._id },
      { $set: { ...body.data, markedBy: req.user!.userId } },
      { returnDocument: "after", runValidators: true },
    );
    if (!row) throw new NotFoundError("Attendance not found.");
    sendSuccess(res, 200, "Attendance updated", row);
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!id.safeParse(req.params.id).success) throw new BadRequestError("Invalid attendance ID.");
    const row = await Record.findOneAndDelete({ _id: req.params.id, workspaceId: res.locals.workspace._id });
    if (!row) throw new NotFoundError("Attendance not found.");
    sendSuccess(res, 200, "Attendance removed", null);
  } catch (error) { next(error); }
});

export default router;
