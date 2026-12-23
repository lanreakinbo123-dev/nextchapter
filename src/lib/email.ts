export type OutboundEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export function getResendApiKey(): string {
  return (process.env.RESEND_API_KEY || "").trim();
}

export function getEmailFrom(): string {
  return (process.env.EMAIL_FROM || "").trim();
}

export function resendApiBase(): string {
  return (process.env.RESEND_API_BASE || "https://api.resend.com").replace(/\/$/, "");
}

export function isEmailSendingConfigured(): boolean {
  return getResendApiKey().length > 0 && getEmailFrom().length > 0;
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Email sending is not configured.");
    this.name = "EmailNotConfiguredError";
  }
}

export class EmailSendError extends Error {
  constructor(message = "Could not send email.") {
    super(message);
    this.name = "EmailSendError";
  }
}

export async function sendEmail(message: OutboundEmail): Promise<void> {
  const apiKey = getResendApiKey();
  const from = getEmailFrom();
  if (!apiKey || !from) {
    throw new EmailNotConfiguredError();
  }

  let response: Response;
  try {
    response = await fetch(`${resendApiBase()}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });
  } catch (err) {
    console.error("Could not reach the email service:", err);
    throw new EmailSendError();
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Email service rejected the message:", response.status, detail.slice(0, 300));
    throw new EmailSendError();
  }
}
