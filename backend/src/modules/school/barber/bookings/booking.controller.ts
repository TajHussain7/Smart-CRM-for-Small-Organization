import { Request, Response, NextFunction } from "express";
import {
  createBarberAppointment,
  getBarberAppointments,
  getBarberAppointmentById,
  updateBarberAppointmentStatus,
} from "./booking.service";
import { sendSuccess } from "../../../../common/utils/apiResponse";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await createBarberAppointment({
      workspaceId: req.user!.workspaceId,
      ...req.body,
    });
    return sendSuccess(res, 201, "Appointment booked successfully", appointment);
  } catch (error) {
    next(error);
  }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date, barberId, clientId, status } = req.query as Record<string, string | undefined>;
    const appointments = await getBarberAppointments(req.user!.workspaceId, {
      date,
      barberId,
      clientId,
      status,
    });
    return sendSuccess(res, 200, "Appointments fetched successfully", appointments);
  } catch (error) {
    next(error);
  }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await getBarberAppointmentById(
      req.user!.workspaceId,
      req.params.id as string
    );
    return sendSuccess(res, 200, "Appointment fetched successfully", appointment);
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await updateBarberAppointmentStatus(
      req.user!.workspaceId,
      req.params.id as string,
      req.body.status
    );
    return sendSuccess(res, 200, "Appointment status updated", appointment);
  } catch (error) {
    next(error);
  }
};
