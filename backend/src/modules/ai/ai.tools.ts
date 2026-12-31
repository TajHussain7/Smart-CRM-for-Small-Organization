import { allowedModules, workspaceAccess } from "../subscriptions/access";
import { z } from "zod";
import { Student } from "../school/students/student.model";
import { Invoice } from "../school/invoices/invoice.model";
import { Attendance } from "../school/attendance/attendance.model";
import { ClassSchedule } from "../school/schedule/classSchedule.model";
import { getSchoolDashboardSummary } from "../school/dashboard/dashboard.service";
import { Member } from "../school/gym/members/member.model";
import { TrainingSession } from "../school/gym/sessions/session.model";
import { Appointment } from "../school/barber/appointments/appointment.model";
import { BarberAppointment } from "../school/barber/bookings/booking.model";
import { Client } from "../school/barber/clients/client.model";
import { Notification } from "../notifications/notification.model";
import { InvoiceStatus } from "../../common/constants/invoiceStatus";
import { AttendanceStatus } from "../../common/constants/attendanceStatus";
import { AppointmentStatus } from "../../common/constants/appointmentStatus";
import { NotificationStatus } from "../../common/constants/notificationStatus";
import { DayOfWeek } from "../../common/constants/dayOfWeek";
import { escapeRegex } from "../../common/utils/escapeRegex";
import { getAppTimezone } from "../../common/utils/timezone";

export interface DeepLink {
  label: string;
  href: string;
}

export interface ToolExecutionResult {
  toolName: string;
  data: Record<string, unknown>;
  links: DeepLink[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  schema: z.ZodType<Record<string, unknown>>;
}

const MAX_ITEMS = 15;

const DAY_NAMES: DayOfWeek[] = [
  DayOfWeek.SUNDAY,
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
];

function getTodayDateString(now: Date = new Date()): string {
  const timeZone = getAppTimezone();
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function getTodayDayOfWeek(now: Date = new Date()): DayOfWeek {
  const timeZone = getAppTimezone();
  try {
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
    })
      .format(now)
      .toUpperCase();
    const matched = DAY_NAMES.find((d) => d === weekday);
    if (matched) return matched;
  } catch {
    // Fallback to UTC day index
  }
  return DAY_NAMES[now.getDay()];
}

function formatIsoDate(value?: Date | string | null): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function addUniqueLinks(target: DeepLink[], additions: DeepLink[]): DeepLink[] {
  const seen = new Set(target.map((l) => l.href));
  for (const link of additions) {
    if (!seen.has(link.href)) {
      seen.add(link.href);
      target.push(link);
    }
  }
  return target;
}

const emptySchema = z.object({}).passthrough();

export const CRM_TOOLS: ToolDefinition[] = [
  {
    name: "get_workspace_overview",
    description:
      "Get a live summary of the workspace: total students, monthly fee collection, pending/overdue invoices, today's classes, gym sessions count, and active barber bookings.",
    parameters: {
      type: "object",
      properties: {},
    },
    schema: emptySchema,
  },
  {
    name: "get_overdue_invoices",
    description:
      "List overdue, partial, or pending fee invoices with student name, class, section, remaining PKR balance, and due date. Defaults to overdue+pending+partial.",
    parameters: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["ALL_UNPAID", "OVERDUE", "PENDING", "PARTIAL"],
          description: "Filter by invoice status.",
        },
        limit: {
          type: "number",
          description: "Maximum invoices to return (1-15).",
        },
      },
    },
    schema: z.object({
      status: z.enum(["ALL_UNPAID", "OVERDUE", "PENDING", "PARTIAL"]).optional().default("ALL_UNPAID"),
      limit: z.number().int().min(1).max(MAX_ITEMS).optional().default(10),
    }),
  },
  {
    name: "search_students",
    description:
      "Search students in this workspace by name, studentId, classLevel, section, or feeStatus (Paid, Pending, Overdue). Returns up to 15 students.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Student name or student code (e.g. S102)." },
        classLevel: { type: "string", description: "Class level filter (e.g. 10th, 9th)." },
        section: { type: "string", description: "Section filter (e.g. A, B)." },
        feeStatus: {
          type: "string",
          enum: ["Paid", "Pending", "Overdue"],
          description: "Filter by fee status.",
        },
        limit: { type: "number", description: "Max results (1-15)." },
      },
    },
    schema: z.object({
      query: z.string().trim().max(80).optional(),
      classLevel: z.string().trim().max(40).optional(),
      section: z.string().trim().max(20).optional(),
      feeStatus: z.enum(["Paid", "Pending", "Overdue"]).optional(),
      limit: z.number().int().min(1).max(MAX_ITEMS).optional().default(10),
    }),
  },
  {
    name: "get_attendance_summary",
    description:
      "Get attendance counts (present, absent, late, leave) for a date (YYYY-MM-DD, defaults to today) plus up to 15 absent students.",
    parameters: {
      type: "object",
      properties: {
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format. Defaults to today.",
        },
      },
    },
    schema: z.object({
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    }),
  },
  {
    name: "get_class_schedule",
    description:
      "Get scheduled school classes for today or a specified day of the week.",
    parameters: {
      type: "object",
      properties: {
        dayOfWeek: {
          type: "string",
          enum: Object.values(DayOfWeek),
          description: "Day of week (defaults to today).",
        },
      },
    },
    schema: z.object({
      dayOfWeek: z.nativeEnum(DayOfWeek).optional(),
    }),
  },
  {
    name: "get_gym_status",
    description:
      "Get gym membership status (active, expired, expiring within N days) and upcoming student training sessions.",
    parameters: {
      type: "object",
      properties: {
        expiringWithinDays: {
          type: "number",
          description: "Lookahead window for expiring memberships (1-60 days, default 14).",
        },
      },
    },
    schema: z.object({
      expiringWithinDays: z.number().int().min(1).max(60).optional().default(14),
    }),
  },
  {
    name: "get_barber_overview",
    description:
      "Get barber module overview: active student barber visits, client bookings, and clients who have not visited in N+ days.",
    parameters: {
      type: "object",
      properties: {
        inactiveDays: {
          type: "number",
          description: "Threshold in days for inactive clients (7-180, default 30).",
        },
      },
    },
    schema: z.object({
      inactiveDays: z.number().int().min(7).max(180).optional().default(30),
    }),
  },
  {
    name: "get_recent_alerts",
    description:
      "Get unread and failed notification alert counts plus the latest 10 alerts across school, gym, and barber.",
    parameters: {
      type: "object",
      properties: {},
    },
    schema: emptySchema,
  },
];

export const TOOL_NAMES = new Set(CRM_TOOLS.map((t) => t.name));

export async function executeTool(
  toolName: string,
  rawArgs: unknown,
  workspaceId: string
): Promise<ToolExecutionResult> {
  const def = CRM_TOOLS.find((t) => t.name === toolName);
  if (!def) {
    return {
      toolName,
      data: { error: `Unknown or disallowed tool: ${toolName}` },
      links: [],
    };
  }

  const parsed = def.schema.safeParse(rawArgs && typeof rawArgs === "object" ? rawArgs : {});
  const args = parsed.success ? parsed.data : {};
  const now = new Date();

  const rights = await workspaceAccess(workspaceId);
  if ((!rights.gym && toolName === "get_gym_status") ||
      (!rights.barber && toolName === "get_barber_overview")) {
    return { toolName, data: { error: "Module unavailable on this subscription." }, links: [] };
  }
  switch (toolName) {
    case "get_workspace_overview": {
      const [summary, gymActiveMembers, gymSessionsCount, studentBarberActive, clientBarberActive] =
        await Promise.all([
          getSchoolDashboardSummary(workspaceId),
          Member.countDocuments({ workspaceId, expiryDate: { $gte: now } }),
          TrainingSession.countDocuments({
            workspaceId,
            status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
          }),
          Appointment.countDocuments({
            workspaceId,
            status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
          }),
          BarberAppointment.countDocuments({
            workspaceId,
            status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
          }),
        ]);

      return {
        toolName,
        data: {
          period: summary.period,
          totalStudents: summary.totalStudents,
          fees: summary.fees,
          todayClassesCount: summary.today.classes.length,
          todayDay: summary.today.day,
          ...(rights.gym && { gymActiveMembers, activeGymSessions: gymSessionsCount }),
          ...(rights.barber && { activeBarberVisits: studentBarberActive + clientBarberActive }),
          currency: "PKR",
        },
        links: [
          { label: "Workspace Overview", href: "#school-dashboard" },
          { label: "Fee Management", href: "#school-fees" },
        ],
      };
    }

    case "get_overdue_invoices": {
      const statusFilter = (args.status as string) || "ALL_UNPAID";
      const limit = Math.min(Number(args.limit) || 10, MAX_ITEMS);

      const query: Record<string, unknown> = { workspaceId };
      if (statusFilter === "ALL_UNPAID") {
        query.status = {
          $in: [InvoiceStatus.OVERDUE, InvoiceStatus.PENDING, InvoiceStatus.PARTIAL],
        };
      } else {
        query.status = statusFilter;
      }

      const [totalMatching, invoices] = await Promise.all([
        Invoice.countDocuments(query),
        Invoice.find(query)
          .populate("studentId", "name studentId classLevel section grade")
          .sort({ dueDate: 1 })
          .limit(limit)
          .lean(),
      ]);

      const links: DeepLink[] = [{ label: "Fee Management", href: "#school-fees" }];
      const items = invoices.map((inv) => {
        const student = inv.studentId as unknown as {
          _id?: { toString(): string };
          name?: string;
          studentId?: string;
          classLevel?: string;
          section?: string;
        } | null;

        const remaining = Math.max(0, (inv.amountDue ?? 0) - (inv.amountPaid ?? 0));
        if (student?._id && links.length < 5) {
          addUniqueLinks(links, [
            {
              label: student.name || "Student Profile",
              href: `#student/${encodeURIComponent(student._id.toString())}`,
            },
          ]);
        }
        return {
          invoiceNumber: inv.invoiceNumber,
          studentName: student?.name || "Unknown Student",
          studentCode: student?.studentId || null,
          classLevel: student?.classLevel || null,
          section: student?.section || null,
          month: inv.month,
          year: inv.year,
          amountDue: inv.amountDue,
          amountPaid: inv.amountPaid,
          remaining,
          status: inv.status,
          dueDate: formatIsoDate(inv.dueDate),
        };
      });

      const totalRemainingReturned = items.reduce((sum, item) => sum + item.remaining, 0);

      return {
        toolName,
        data: {
          filter: statusFilter,
          totalMatching,
          returnedCount: items.length,
          totalRemainingInListPKR: totalRemainingReturned,
          invoices: items,
        },
        links,
      };
    }

    case "search_students": {
      const limit = Math.min(Number(args.limit) || 10, MAX_ITEMS);
      const query: Record<string, unknown> = { workspaceId };

      if (typeof args.query === "string" && args.query.trim()) {
        const regex = new RegExp(escapeRegex(args.query.trim()), "i");
        query.$or = [{ name: regex }, { studentId: regex }];
      }
      if (typeof args.classLevel === "string" && args.classLevel.trim()) {
        query.classLevel = new RegExp(escapeRegex(args.classLevel.trim()), "i");
      }
      if (typeof args.section === "string" && args.section.trim()) {
        query.section = args.section.trim().toUpperCase();
      }
      if (typeof args.feeStatus === "string") {
        query.feeStatus = args.feeStatus;
      }

      const [totalMatching, students] = await Promise.all([
        Student.countDocuments(query),
        Student.find(query)
          .select("studentId name grade classLevel section monthlyFee feeStatus guardianName")
          .sort({ name: 1 })
          .limit(limit)
          .lean(),
      ]);

      const links: DeepLink[] = [{ label: "Student Directory", href: "#students" }];
      const items = students.map((s) => {
        if (links.length < 5) {
          addUniqueLinks(links, [
            { label: s.name, href: `#student/${encodeURIComponent(s._id.toString())}` },
          ]);
        }
        return {
          studentCode: s.studentId,
          name: s.name,
          grade: s.grade,
          classLevel: s.classLevel,
          section: s.section,
          monthlyFeePKR: s.monthlyFee,
          feeStatus: s.feeStatus,
          guardianName: s.guardianName,
        };
      });

      return {
        toolName,
        data: {
          totalMatching,
          returnedCount: items.length,
          students: items,
        },
        links,
      };
    }

    case "get_attendance_summary": {
      const date =
        typeof args.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(args.date)
          ? args.date
          : getTodayDateString(now);

      const [totalStudents, records] = await Promise.all([
        Student.countDocuments({ workspaceId }),
        Attendance.find({ workspaceId, date })
          .populate("studentId", "name studentId classLevel section")
          .lean(),
      ]);

      const counts = { present: 0, absent: 0, late: 0, leave: 0 };
      const absentStudents: Array<{
        name: string;
        studentCode: string | null;
        classLevel: string | null;
        section: string | null;
      }> = [];

      const links: DeepLink[] = [{ label: "Attendance Management", href: "#school-attendance" }];

      for (const rec of records) {
        if (rec.status === AttendanceStatus.PRESENT) counts.present++;
        else if (rec.status === AttendanceStatus.ABSENT) {
          counts.absent++;
          if (absentStudents.length < MAX_ITEMS) {
            const stu = rec.studentId as unknown as {
              _id?: { toString(): string };
              name?: string;
              studentId?: string;
              classLevel?: string;
              section?: string;
            } | null;
            absentStudents.push({
              name: stu?.name || "Unknown Student",
              studentCode: stu?.studentId || null,
              classLevel: stu?.classLevel || null,
              section: stu?.section || null,
            });
            if (stu?._id && links.length < 4) {
              addUniqueLinks(links, [
                {
                  label: stu.name || "Absent Student",
                  href: `#student/${encodeURIComponent(stu._id.toString())}`,
                },
              ]);
            }
          }
        } else if (rec.status === AttendanceStatus.LATE) counts.late++;
        else if (rec.status === AttendanceStatus.LEAVE) counts.leave++;
      }

      return {
        toolName,
        data: {
          date,
          totalStudents,
          markedCount: records.length,
          unmarkedCount: Math.max(0, totalStudents - records.length),
          ...counts,
          absentStudents,
        },
        links,
      };
    }

    case "get_class_schedule": {
      const dayOfWeek = (args.dayOfWeek as DayOfWeek) || getTodayDayOfWeek(now);
      const classes = await ClassSchedule.find({ workspaceId, dayOfWeek })
        .populate("teacherId", "name subject")
        .sort({ startTime: 1 })
        .limit(MAX_ITEMS)
        .lean();

      return {
        toolName,
        data: {
          dayOfWeek,
          totalClasses: classes.length,
          classes: classes.map((c) => {
            const teacher = c.teacherId as unknown as { name?: string } | null;
            return {
              classLevel: c.classLevel,
              section: c.section,
              subject: c.subject,
              teacherName: teacher?.name || "Unassigned",
              startTime: c.startTime,
              endTime: c.endTime,
            };
          }),
        },
        links: [{ label: "Teacher Timetable", href: "#school-teachers" }],
      };
    }

    case "get_gym_status": {
      const expiringWithinDays = Math.min(Math.max(Number(args.expiringWithinDays) || 14, 1), 60);
      const horizon = new Date(now.getTime() + expiringWithinDays * 24 * 60 * 60 * 1000);

      const [activeCount, expiredCount, expiringSoon, upcomingSessions] = await Promise.all([
        Member.countDocuments({ workspaceId, expiryDate: { $gte: now } }),
        Member.countDocuments({ workspaceId, expiryDate: { $lt: now } }),
        Member.find({ workspaceId, expiryDate: { $gte: now, $lte: horizon } })
          .select("name membershipId plan expiryDate")
          .sort({ expiryDate: 1 })
          .limit(MAX_ITEMS)
          .lean(),
        TrainingSession.find({
          workspaceId,
          status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
        })
          .populate("studentId", "name studentId")
          .sort({ scheduledAt: 1 })
          .limit(10)
          .lean(),
      ]);

      return {
        toolName,
        data: {
          activeMembers: activeCount,
          expiredMembers: expiredCount,
          expiringWithinDays,
          expiringSoon: expiringSoon.map((m) => ({
            name: m.name,
            membershipId: m.membershipId,
            plan: m.plan,
            expiryDate: formatIsoDate(m.expiryDate),
          })),
          upcomingSessionsCount: upcomingSessions.length,
          upcomingSessions: upcomingSessions.map((s) => {
            const stu = s.studentId as unknown as { name?: string } | null;
            return {
              studentName: stu?.name || "Unknown Student",
              staffName: s.staffName || "Staff",
              scheduledAt: formatIsoDate(s.scheduledAt),
              status: s.status,
            };
          }),
        },
        links: [
          { label: "Gym Members", href: "#gym-members" },
          { label: "Gym Sessions", href: "#gym-sessions" },
        ],
      };
    }

    case "get_barber_overview": {
      const inactiveDays = Math.min(Math.max(Number(args.inactiveDays) || 30, 7), 180);
      const cutoff = new Date(now.getTime() - inactiveDays * 24 * 60 * 60 * 1000);

      const [
        totalClients,
        inactiveClients,
        studentVisitsActive,
        clientBookingsActive,
      ] = await Promise.all([
        Client.countDocuments({ workspaceId }),
        Client.find({
          workspaceId,
          $or: [{ lastVisit: { $lte: cutoff } }, { lastVisit: { $exists: false } }, { lastVisit: null }],
        })
          .select("name loyaltyTier loyaltyPoints lastVisit")
          .sort({ lastVisit: 1 })
          .limit(10)
          .lean(),
        Appointment.find({
          workspaceId,
          status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
        })
          .populate("studentId", "name")
          .sort({ scheduledAt: 1 })
          .limit(10)
          .lean(),
        BarberAppointment.find({
          workspaceId,
          status: { $in: [AppointmentStatus.CONFIRMED, AppointmentStatus.IN_PROGRESS] },
        })
          .populate("clientId", "name")
          .populate("serviceId", "name durationMinutes")
          .sort({ date: 1, time: 1 })
          .limit(10)
          .lean(),
      ]);

      return {
        toolName,
        data: {
          totalClients,
          inactiveDaysThreshold: inactiveDays,
          inactiveClients: inactiveClients.map((c) => ({
            name: c.name,
            loyaltyTier: c.loyaltyTier,
            loyaltyPoints: c.loyaltyPoints,
            lastVisit: formatIsoDate(c.lastVisit) || "Never recorded",
          })),
          activeStudentVisits: studentVisitsActive.map((a) => {
            const stu = a.studentId as unknown as { name?: string } | null;
            return {
              studentName: stu?.name || "Unknown Student",
              staffName: a.staffName || "Barber",
              scheduledAt: formatIsoDate(a.scheduledAt),
              status: a.status,
            };
          }),
          activeClientBookings: clientBookingsActive.map((b) => {
            const client = b.clientId as unknown as { name?: string } | null;
            const service = b.serviceId as unknown as { name?: string; durationMinutes?: number } | null;
            return {
              clientName: client?.name || "Client",
              serviceName: service?.name || "Service",
              date: b.date,
              time: b.time,
              status: b.status,
            };
          }),
        },
        links: [
          { label: "Barber Student Visits", href: "#barber-students" },
          { label: "Barber Clients", href: "#barber-clients" },
          { label: "Barber Appointments", href: "#barber-appointments" },
        ],
      };
    }

    case "get_recent_alerts": {
      const scope = { workspaceId, module: { $in: allowedModules(rights) } };
      const [unreadCount, failedCount, pendingCount, latest] = await Promise.all([
        Notification.countDocuments({ ...scope, read: false }),
        Notification.countDocuments({ ...scope, status: NotificationStatus.FAILED }),
        Notification.countDocuments({ ...scope, status: NotificationStatus.PENDING }),
        Notification.find(scope)
          .select("module type recipient channel status read createdAt")
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
      ]);

      return {
        toolName,
        data: {
          unreadCount,
          failedCount,
          pendingCount,
          latestAlerts: latest.map((n) => ({
            module: n.module,
            type: n.type,
            recipient: n.recipient,
            channel: n.channel,
            status: n.status,
            read: n.read,
            createdAt: formatIsoDate(n.createdAt),
          })),
        },
        links: [{ label: "Workspace Alerts", href: "#school-alerts" }],
      };
    }

    default:
      return {
        toolName,
        data: { error: `Tool not implemented: ${toolName}` },
        links: [],
      };
  }
}
