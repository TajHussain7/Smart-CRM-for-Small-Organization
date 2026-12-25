export interface EmailSender {
  address: string;
  name: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  category?: string;
}

export interface EmailSendResult {
  messageId?: string;
  accepted: string[];
  rejected: string[];
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
  category: string;
}
