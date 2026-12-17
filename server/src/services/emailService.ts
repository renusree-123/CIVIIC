import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  sent: boolean;
  reason?: 'not_configured' | 'delivery_failed';
}

let cachedTransporter: Transporter | null = null;
let overrideTransporter: Transporter | null = null;

export function isEmailConfigured(): boolean {
  return Boolean(overrideTransporter || env.SMTP_HOST);
}

/**
 * Allows tests to inject a mock Nodemailer transporter cleanly.
 */
export function setEmailTransporterForTesting(
  transporter: Transporter | null,
): void {
  overrideTransporter = transporter;
}

function getTransporter(): Transporter | null {
  if (overrideTransporter) {
    return overrideTransporter;
  }

  if (!env.SMTP_HOST) {
    return null;
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_SECURE ?? false,
      ...(env.SMTP_USER && env.SMTP_PASS
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            },
          }
        : {}),
    });
  }

  return cachedTransporter;
}

/**
 * Sends an email via Nodemailer. Gracefully skips if SMTP is not configured
 * and logs delivery failures safely without exposing credentials or sensitive bodies.
 */
export async function sendEmail(
  input: SendEmailInput,
): Promise<SendEmailResult> {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, reason: 'not_configured' };
  }

  try {
    await transporter.sendMail({
      from: env.SMTP_FROM ?? 'CIVIIC <no-reply@civiic.local>',
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown SMTP error';
    console.error(`Email delivery failed: ${message}`);
    return { sent: false, reason: 'delivery_failed' };
  }
}

export function buildComplaintActionUrl(
  role: string,
  issueId: string,
): string {
  const baseUrl = env.CLIENT_ORIGIN.replace(/\/+$/, '');
  if (role === 'admin') {
    return `${baseUrl}/admin/issues/${issueId}`;
  }
  if (role === 'department_staff') {
    return `${baseUrl}/staff/issues/${issueId}`;
  }
  return `${baseUrl}/issues/${issueId}`;
}
