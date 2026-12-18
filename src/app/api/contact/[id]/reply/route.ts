import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth-middleware';
import { sendEmail, renderTemplate } from '@/lib/email';
import { siteConfig } from '@/config/site.config';

const APP_URL = siteConfig.url;

// POST /api/contact/[id]/reply - Send a reply to a contact message (super admin only)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request, ['ADMIN']);
  if (auth.error) return auth.error;

  const { id } = await params;
  const { replyMessage } = await request.json();

  if (!replyMessage?.trim()) {
    return NextResponse.json({ success: false, error: 'Reply message is required' }, { status: 400 });
  }

  const contact = await prisma.contactMessage.findUnique({ where: { id } });
  if (!contact) {
    return NextResponse.json({ success: false, error: 'Message not found' }, { status: 404 });
  }

  // Send reply email
  const replyHtml = renderTemplate('contact-reply.html', {
    name: contact.name,
    originalSubject: contact.subject,
    originalMessage: contact.message,
    replyMessage,
    appUrl: APP_URL,
  });

  await sendEmail({
    to: contact.email,
    subject: `Re: ${contact.subject} — ${siteConfig.name} Support`,
    body: `Hello ${contact.name},\n\n${replyMessage}\n\n— The ${siteConfig.email.supportTeamName}`,
    html: replyHtml,
  });

  // Update record
  const updated = await prisma.contactMessage.update({
    where: { id },
    data: {
      status: 'REPLIED',
      replyMessage,
      repliedAt: new Date(),
    },
  });

  return NextResponse.json({ success: true, data: updated });
}
