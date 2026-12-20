import { createTransport, type Transporter } from "nodemailer";
import type { EmailMessage, EmailSender } from "../../application/ports/email-sender.port.js";

/**
 * Sends through any SMTP server, e.g. smtp://mailpit:1025 to catch mail locally, or a
 * provider's SMTP relay (smtps://user:pass@smtp.example.com:465).
 */
export class SmtpEmailSender implements EmailSender {
  private readonly transport: Transporter;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    this.transport = createTransport({ url, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
      attachments: message.attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
    });
  }
}
