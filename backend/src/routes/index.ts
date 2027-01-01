import { Router } from "express";
import subscriptions, { requirePlan } from "../modules/subscriptions/routes";
import { authenticate } from "../common/middleware/auth.middleware";
import healthRoutes from "./health.routes";
import authRoutes from "../modules/auth/auth.routes";
import workspaceRoutes from "../modules/workspaces/workspace.routes";

// School
import schoolStudentRoutes from "../modules/school/students/student.routes";
import schoolTeacherRoutes from "../modules/school/teachers/teacher.routes";
import teacherAttendanceRoutes from "../modules/school/teachers/teacherAttendance.routes";
import schoolAttendanceRoutes from "../modules/school/attendance/attendance.routes";
import schoolInvoiceRoutes from "../modules/school/invoices/invoice.routes";
import classScheduleRoutes from "../modules/school/schedule/classSchedule.routes";
import schoolDashboardRoutes from "../modules/school/dashboard/dashboard.routes";

// Facilities (school ke andar)
import gymSessionRoutes from "../modules/school/gym/sessions/session.routes";
import gymMemberRoutes from "../modules/school/gym/members/member.routes";
import barberAppointmentRoutes from "../modules/school/barber/appointments/appointment.routes";
import barberClientRoutes from "../modules/school/barber/clients/client.routes";
import barberServiceRoutes from "../modules/school/barber/services/service.routes";
import barberBookingRoutes from "../modules/school/barber/bookings/booking.routes";
import userRoutes from "../modules/users/user.routes";

// Notifications / AI
import alertRoutes from "../modules/notifications/alert.routes";
import aiRoutes from "../modules/ai/ai.routes";

const router = Router();

// Base
router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/workspaces", workspaceRoutes);
router.use("/subscriptions", subscriptions);
router.use(authenticate, requirePlan);
router.use("/alerts", alertRoutes);
router.use("/ai", aiRoutes);

// School management
router.use("/school/students", schoolStudentRoutes);
router.use("/school/teachers", schoolTeacherRoutes);
router.use("/school/teacher-attendance", teacherAttendanceRoutes);
router.use("/school/attendance", schoolAttendanceRoutes);
router.use("/school/invoices", schoolInvoiceRoutes);
router.use("/school/schedule", classScheduleRoutes);
router.use("/school/dashboard", schoolDashboardRoutes);

// Gym + Barber (school facilities, fee-based access)
router.use("/school/gym/sessions", gymSessionRoutes);
router.use("/gym/members", gymMemberRoutes);
router.use("/school/barber/appointments", barberAppointmentRoutes);
router.use("/barber/clients", barberClientRoutes);
router.use("/barber/services", barberServiceRoutes);
router.use("/barber/appointments", barberBookingRoutes);
router.use("/users", userRoutes);

export default router;