import mongoose from "mongoose";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { BarberAppointment } from "../../src/modules/school/barber/bookings/booking.model";
import { Appointment } from "../../src/modules/school/barber/appointments/appointment.model";
import { TrainingSession } from "../../src/modules/school/gym/sessions/session.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import { NotificationSettings } from "../../src/modules/notifications/notificationSettings.model";
import { queueAppointmentRemindersJob } from "../../src/jobs/queueAppointmentReminders.job";
import { updateBarberAppointmentStatus } from "../../src/modules/school/barber/bookings/booking.service";
import { updateAppointmentStatus } from "../../src/modules/school/barber/appointments/appointment.service";
import { updateSessionStatus } from "../../src/modules/school/gym/sessions/session.service";
import { AppointmentStatus } from "../../src/common/constants/appointmentStatus";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationStatus } from "../../src/common/constants/notificationStatus";

describe("Appointment & training session reminders", () => {
  const wsId = new mongoose.Types.ObjectId();

  test("queues reminders for all 3 models with Asia/Karachi timing, org name, and unique eventIds", async () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(Workspace, "find").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue([{ _id: wsId, name: "Elite Hub" }]),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);

    // now = 2026-12-27 10:00 UTC (15:00 PKT)
    const now = new Date("2026-12-27T10:00:00.000Z");

    const bookingId = new mongoose.Types.ObjectId();
    jest.spyOn(BarberAppointment, "find").mockReturnValue({
      populate: () => ({
        populate: () => ({
          populate: jest.fn().mockResolvedValue([
            {
              _id: bookingId,
              date: "2026-12-27",
              time: "16:30", // 1.5h from 15:00 PKT => before:2h
              clientId: {
                name: "Fahad",
                phone: "03001112233",
                email: "fahad@example.com",
              },
              serviceId: { name: "Haircut" },
              barberId: { name: "Nadeem" },
            },
          ]),
        }),
      }),
    } as any);

    const schoolApptId = new mongoose.Types.ObjectId();
    jest.spyOn(Appointment, "find").mockReturnValue({
      populate: jest.fn().mockResolvedValue([
        {
          _id: schoolApptId,
          staffName: "Rashid",
          scheduledAt: new Date("2026-12-28T09:00:00.000Z"), // +23h => before:24h
          studentId: {
            name: "Omar",
            guardianName: "Saeed",
            guardianPhone: "03214445566",
          },
        },
      ]),
    } as any);

    const sessionId = new mongoose.Types.ObjectId();
    jest.spyOn(TrainingSession, "find").mockReturnValue({
      populate: jest.fn().mockResolvedValue([
        {
          _id: sessionId,
          staffName: "Coach Zain",
          scheduledAt: new Date("2026-12-27T11:30:00.000Z"), // +1.5h => before:2h
          studentId: {
            name: "Hina",
            guardianName: "Tariq",
            guardianPhone: "03337778899",
          },
        },
      ]),
    } as any);

    const upsertSpy = jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValue({} as any);

    const stats = await queueAppointmentRemindersJob(now);
    expect(stats.checked).toBe(3);
    expect(stats.queued).toBe(4); // booking WA + email, schoolAppt WA, session WA

    const eventIds = upsertSpy.mock.calls.map((c) => (c[0] as any).eventId);
    expect(eventIds).toEqual([
      `appt:barber_booking:${bookingId.toString()}:before:2h:${NotificationChannel.WHATSAPP}`,
      `appt:barber_booking:${bookingId.toString()}:before:2h:${NotificationChannel.EMAIL}`,
      `appt:school_appointment:${schoolApptId.toString()}:before:24h:${NotificationChannel.WHATSAPP}`,
      `appt:gym_session:${sessionId.toString()}:before:2h:${NotificationChannel.WHATSAPP}`,
    ]);
    expect((upsertSpy.mock.calls[0][1] as any).$setOnInsert.templateParams[0]).toBe("Elite Hub");
  });

  test("cancels pending reminders when barber booking, school appointment, or session is cancelled", async () => {
    const bookingId = new mongoose.Types.ObjectId();
    const schoolApptId = new mongoose.Types.ObjectId();
    const sessionId = new mongoose.Types.ObjectId();

    const makeDoc = (id: mongoose.Types.ObjectId) => ({
      _id: id,
      status: AppointmentStatus.CONFIRMED,
      save: jest.fn().mockResolvedValue(true),
    });

    jest.spyOn(BarberAppointment, "findOne").mockResolvedValue(makeDoc(bookingId) as any);
    jest.spyOn(BarberAppointment, "findById").mockReturnValue({
      populate: () => ({
        populate: () => ({
          populate: jest.fn().mockResolvedValue({ _id: bookingId, status: AppointmentStatus.CANCELLED }),
        }),
      }),
    } as any);
    jest.spyOn(Appointment, "findOne").mockResolvedValue(makeDoc(schoolApptId) as any);
    jest.spyOn(TrainingSession, "findOne").mockResolvedValue(makeDoc(sessionId) as any);

    const cancelSpy = jest
      .spyOn(Notification, "updateMany")
      .mockResolvedValue({ modifiedCount: 1 } as any);

    await updateBarberAppointmentStatus(wsId.toString(), bookingId.toString(), AppointmentStatus.CANCELLED);
    await updateAppointmentStatus(wsId.toString(), schoolApptId.toString(), AppointmentStatus.CANCELLED);
    await updateSessionStatus(wsId.toString(), sessionId.toString(), AppointmentStatus.CANCELLED);

    expect(cancelSpy).toHaveBeenCalledTimes(3);
    expect(cancelSpy).toHaveBeenNthCalledWith(
      1,
      { workspaceId: wsId.toString(), sourceType: "barber_booking", sourceId: bookingId, status: NotificationStatus.PENDING },
      expect.any(Object)
    );
    expect(cancelSpy).toHaveBeenNthCalledWith(
      2,
      { workspaceId: wsId.toString(), sourceType: "school_appointment", sourceId: schoolApptId, status: NotificationStatus.PENDING },
      expect.any(Object)
    );
    expect(cancelSpy).toHaveBeenNthCalledWith(
      3,
      { workspaceId: wsId.toString(), sourceType: "gym_session", sourceId: sessionId, status: NotificationStatus.PENDING },
      expect.any(Object)
    );
  });
});
