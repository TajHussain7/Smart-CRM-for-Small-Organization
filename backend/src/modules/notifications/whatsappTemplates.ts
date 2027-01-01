/**
 * Central registry of Meta WhatsApp Cloud API Utility templates.
 *
 * Meta requires template body parameter values to:
 *   - be non-empty strings
 *   - contain NO newlines (\n, \r), tabs (\t), or more than 4 consecutive spaces
 */
export function sanitizeTemplateParam(value: unknown, fallback = "N/A"): string {
  const cleaned = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || fallback;
}

export const WHATSAPP_TEMPLATE_NAMES = {
  ATTENDANCE_ABSENT: "crm_attendance_absent",
  FEE_REMINDER: "crm_fee_reminder",
  MEMBERSHIP_REMINDER: "crm_membership_reminder",
  MEMBERSHIP_RENEWED: "crm_membership_renewed",
  APPOINTMENT_REMINDER: "crm_appointment_reminder",
  SUBSCRIPTION_REMINDER: "crm_subscription_reminder",
} as const;

export type WhatsAppTemplateName =
  (typeof WHATSAPP_TEMPLATE_NAMES)[keyof typeof WHATSAPP_TEMPLATE_NAMES];

export function buildAttendanceAbsentTemplate(params: {
  organizationName: string;
  guardianName: string;
  studentName: string;
  date: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.organizationName, "Smart CRM"),
    sanitizeTemplateParam(params.guardianName, "Guardian"),
    sanitizeTemplateParam(params.studentName, "Student"),
    sanitizeTemplateParam(params.date),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, your child ${templateParams[2]} was marked absent on ${templateParams[3]}. Please contact the school office if you have any questions.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.ATTENDANCE_ABSENT,
    templateParams,
    message,
  };
}

export function buildFeeReminderTemplate(params: {
  organizationName: string;
  guardianName: string;
  studentName: string;
  invoiceNumber: string;
  amountRemaining: string;
  dueDate: string;
  statusLabel: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.organizationName, "Smart CRM"),
    sanitizeTemplateParam(params.guardianName, "Guardian"),
    sanitizeTemplateParam(params.studentName, "Student"),
    sanitizeTemplateParam(params.invoiceNumber),
    sanitizeTemplateParam(params.amountRemaining),
    sanitizeTemplateParam(params.dueDate),
    sanitizeTemplateParam(params.statusLabel),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, fee reminder (${templateParams[6]}) for ${templateParams[2]}. Invoice: ${templateParams[3]}, Remaining Amount: ${templateParams[4]}, Due Date: ${templateParams[5]}. Please settle it at your earliest convenience.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.FEE_REMINDER,
    templateParams,
    message,
  };
}

export function buildMembershipReminderTemplate(params: {
  organizationName: string;
  memberName: string;
  plan: string;
  expiryDate: string;
  statusLabel: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.organizationName, "Smart CRM"),
    sanitizeTemplateParam(params.memberName, "Member"),
    sanitizeTemplateParam(params.plan),
    sanitizeTemplateParam(params.expiryDate),
    sanitizeTemplateParam(params.statusLabel),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, your ${templateParams[2]} membership reminder (${templateParams[4]}). Expiry Date: ${templateParams[3]}. Please contact us to renew.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.MEMBERSHIP_REMINDER,
    templateParams,
    message,
  };
}

export function buildMembershipRenewedTemplate(params: {
  organizationName: string;
  memberName: string;
  plan: string;
  expiryDate: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.organizationName, "Smart CRM"),
    sanitizeTemplateParam(params.memberName, "Member"),
    sanitizeTemplateParam(params.plan),
    sanitizeTemplateParam(params.expiryDate),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, your ${templateParams[2]} membership has been successfully renewed until ${templateParams[3]}.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.MEMBERSHIP_RENEWED,
    templateParams,
    message,
  };
}

export function buildAppointmentReminderTemplate(params: {
  organizationName: string;
  recipientName: string;
  details: string;
  dateTime: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.organizationName, "Smart CRM"),
    sanitizeTemplateParam(params.recipientName, "Valued Client"),
    sanitizeTemplateParam(params.details, "Scheduled Appointment"),
    sanitizeTemplateParam(params.dateTime),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, this is a reminder for your upcoming ${templateParams[2]} scheduled at ${templateParams[3]}.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.APPOINTMENT_REMINDER,
    templateParams,
    message,
  };
}

export function buildSubscriptionReminderTemplate(params: {
  appName: string;
  ownerName: string;
  workspaceName: string;
  statusLabel: string;
  expiry: string;
}) {
  const templateParams = [
    sanitizeTemplateParam(params.appName, "Smart CRM"),
    sanitizeTemplateParam(params.ownerName, "Admin"),
    sanitizeTemplateParam(params.workspaceName, "your workspace"),
    sanitizeTemplateParam(params.statusLabel),
    sanitizeTemplateParam(params.expiry),
  ];
  const message = `[${templateParams[0]}] Dear ${templateParams[1]}, the Basic plan for ${templateParams[2]} ends ${templateParams[3]}. Valid until: ${templateParams[4]}. Please contact your Super Admin to renew it and keep your access.`;
  return {
    templateName: WHATSAPP_TEMPLATE_NAMES.SUBSCRIPTION_REMINDER,
    templateParams,
    message,
  };
}
