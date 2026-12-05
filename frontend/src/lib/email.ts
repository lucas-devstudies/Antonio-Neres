import nodemailer from "nodemailer";

type EmailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

type EmailOptions = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachment[];
};

export async function sendEmail(options: EmailOptions) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || "Antonio Neres";

  if (!user || !pass) {
    throw new Error("Credenciais SMTP não configuradas.");
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user,
      pass,
    },
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  const result = await transporter.sendMail({
    from: {
      name: from,
      address: user,
    },
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    attachments: options.attachments,
  });

  if (!result.accepted.length) {
    throw new Error("E-mail não aceito pelo servidor SMTP.");
  }

  return result.messageId;
}