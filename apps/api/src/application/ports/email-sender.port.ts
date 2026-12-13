export interface EmailMessage {
  to: string;
  subject: string;
  /** Plain-text version, for mail apps that don't show HTML. */
  text: string;
  html: string;
}

/** Sends one email. Throws if the provider refuses it. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
