export interface EmailMessage {
  to: string;
  subject: string;
  /** Plain-text version, for mail apps that don't show HTML. */
  text: string;
  html: string;
  /** Extra headers, e.g. List-Unsubscribe on emails people can turn off. */
  headers?: Record<string, string>;
}

/** Sends one email. Throws if the provider refuses it. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
