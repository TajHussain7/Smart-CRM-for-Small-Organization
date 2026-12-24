import { Request, Response, NextFunction } from "express";
import {
  createAppointment,
  getAppointments,
  getAppointmentById,
  updateAppointmentStatus,
} from "./appointment.service";
import { sendSuccess } from "../../../../common/utils/apiResponse";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await createAppointment({
      workspaceId: req.user!.workspaceId,
      ...req.body,
    });
    return sendSuccess(res, 201, "Appointment created", appointment);
  } catch (error) {
    next(error);
  }
};

export const list = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointments = await getAppointments(req.user!.workspaceId);
    return sendSuccess(res, 200, "Appointments fetched", appointments);
  } catch (error) {
    next(error);
  }
};

export const getOne = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await getAppointmentById(req.user!.workspaceId, req.params.id as string);
    return sendSuccess(res, 200, "Appointment fetched", appointment);
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const appointment = await updateAppointmentStatus(
      req.user!.workspaceId,
      req.params.id as string,
      req.body.status
    );
    return sendSuccess(res, 200, "Appointment status updated", appointment);
  } catch (error) {
    next(error);
  }
};