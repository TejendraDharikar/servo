import type { Logger } from "pino";
import type { EmailMessage, EmailSender } from "../../application/ports/email-sender.port.js";

/**
 * Used when no email provider is configured: writes each email to the log instead of sending it.
 * The address and body are personal data, so they appear only at debug level.
 */
export class LogEmailSender implements EmailSender {
  constructor(private readonly logger: Logger) {}

  async send(message: EmailMessage): Promise<void> {
    this.logger.info({ subject: message.subject }, "email not sent: no email provider configured");
    this.logger.debug({ to: message.to, text: message.text }, "email content");
  }
}
