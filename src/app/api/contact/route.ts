import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, renderTemplate } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';
import { siteConfig } from '@/config/site.config';
import { z } from 'zod';

const APP_URL = siteConfig.url;

// GET /api/contact - List all contact messages (super admin only)
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const pageSize = parseInt(searchParams.get('pageSize') || '20');
  const status = searchParams.get('status') || undefined;

  const where = status ? { status: status as 'UNREAD' | 'READ' | 'REPLIED' } : {};

  const [messages, total] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.contactMessage.count({ where }),
  ]);

  return NextResponse.json({
    success: true,
    data: messages,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

// POST /api/contact - Submit a contact message (public)
export async function POST(request: NextRequest) {
  try {
    const parsed = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), subject: z.string().trim().min(2).max(150), message: z.string().trim().min(5).max(5000) }).strict().safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ success: false, error: 'Please provide a valid name, email, subject and message.' }, { status: 400 });
    const { name, email, subject, message } = parsed.data;

    if (!name || !email || !subject || !message) {
      return NextResponse.json(
        { success: false, error: 'All fields are required' },
        { status: 400 }
      );
    }

    // Save to database
    await prisma.contactMessage.create({
      data: { name, email, subject, message },
    });

    const supportEmail = process.env.EMAIL_USER || siteConfig.contact.email;
    const receivedAt = new Date().toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const notificationHtml = renderTemplate('contact-notification.html', {
      name,
      email,
      subject,
      message,
      receivedAt,
    });

    try { await sendEmail({
      to: supportEmail,
      subject: `[Contact Form] ${subject}`,
      body: `New contact message from ${name} (${email})\n\nSubject: ${subject}\n\nMessage:\n${message}\n\nReceived: ${receivedAt}`,
      html: notificationHtml,
    });

    const autoreplyHtml = renderTemplate('contact-autoreply.html', {
      name,
      email,
      subject,
      message,
      appUrl: APP_URL,
    });

    await sendEmail({
      to: email,
      subject: `We received your message — ${siteConfig.name} Support`,
      body: `Hello ${name},\n\nThank you for reaching out! We received your message and will get back to you ${siteConfig.contact.responseTime}.\n\nYour subject: ${subject}\n\nFor urgent matters, call us at ${siteConfig.contact.phone} or email ${siteConfig.contact.email}\n\n— The ${siteConfig.email.supportTeamName}`,
      html: autoreplyHtml,
    });
    } catch {
      // The message is already persisted and visible to administrators. Do not invite a duplicate submission.
      return NextResponse.json({ success: true, message: 'Message received. Email notification is delayed.' }, { status: 202 });
    }

    return NextResponse.json(
      { success: true, message: 'Message sent successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to send message. Please try again.' },
      { status: 500 }
    );
  }
}
