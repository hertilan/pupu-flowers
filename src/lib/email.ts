import nodemailer from "nodemailer";
import fs from "fs";
import path from "path";
import { siteConfig, emailLogoUrl } from "@/config/site.config";

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error('EMAIL_USER and EMAIL_PASS must be configured');
  }

  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  return transporter;
}

export const sendEmail = async ({
  to,
  subject,
  body,
  html,
}: {
  to: string;
  subject: string;
  body?: string;
  html?: string;
}) => {
  try {
    const mailer = getTransporter();
    const info = await mailer.sendMail({
      from: `"${siteConfig.email.fromName}" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text: body,
      html,
    });

    console.info('Email sent', {
      to,
      subject,
      messageId: info.messageId,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response,
    });

    return info;
  } catch (error) {
    const err = error as { message?: string; code?: string; response?: string };
    console.error('Email send failed', {
      to,
      subject,
      code: err?.code,
      message: err?.message,
      response: err?.response,
    });
    throw error;
  }
};

export type TemplateVars = Record<string, string | number | null | undefined>;

/** Brand variables available in every template (overridable per call). */
export function brandTemplateVars(): TemplateVars {
  return {
    appName: siteConfig.name,
    appTagline: siteConfig.tagline,
    appUrl: siteConfig.url,
    logoUrl: emailLogoUrl(),
    primaryColor: siteConfig.colors.primary,
    accentColor: siteConfig.colors.accent,
    successColor: siteConfig.colors.success,
    supportEmail: siteConfig.contact.email,
    supportPhone: siteConfig.contact.phone,
    address: siteConfig.contact.address,
    supportTeamName: siteConfig.email.supportTeamName,
    footerText: siteConfig.email.footerText,
    companyName: siteConfig.legal.companyName,
    year: new Date().getFullYear(),
  };
}

export const renderTemplate = (
  templateRelativePath: string,
  variables: TemplateVars,
): string => {
  const templatesDir = path.resolve(process.cwd(), "src", "templates");
  const templatePath = path.join(templatesDir, templateRelativePath);
  const raw = fs.readFileSync(templatePath, { encoding: "utf-8" });
  const merged: TemplateVars = { ...brandTemplateVars(), ...variables };
  return raw.replace(/{{\s*([\w.]+)\s*}}/g, (_match, key: string) => {
    const value = merged[key];
    return value === null || value === undefined ? "" : String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  });
};
