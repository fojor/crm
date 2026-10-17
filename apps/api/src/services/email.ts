import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';
import { FeedbackType } from '@crm/validation';

export interface SendFeedbackNotificationPayload {
  id: string;
  type: FeedbackType;
  contact: string;
  shopUrl?: string;
  message?: string;
  ipAddress?: string;
  createdAt: Date;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT || 587,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
    return transporter;
  }

  return null;
}

const TYPE_LABELS: Record<FeedbackType, { title: string; badge: string }> = {
  PRO_WAITLIST: {
    title: '🚀 Нова заявка на PRO-тариф (ШІ-Автопілот)',
    badge: 'PRO Waitlist',
  },
  FEATURE_REQUEST: {
    title: '💡 Пропозиція нової функції / покращення',
    badge: 'Feature Request',
  },
  GENERAL_FEEDBACK: {
    title: '💬 Зворотний зв’язок / Питання',
    badge: 'General Feedback',
  },
};

export async function sendFeedbackNotification(
  payload: SendFeedbackNotificationPayload
): Promise<void> {
  const { title, badge } = TYPE_LABELS[payload.type] || {
    title: '📩 Нове звернення з сайту',
    badge: payload.type,
  };

  const subject = `[DirectCRM] ${badge}: ${payload.contact}`;
  const formattedDate = payload.createdAt.toLocaleString('uk-UA', {
    timeZone: 'Europe/Kyiv',
  });

  const textContent = `
${title}
----------------------------------------
Тип: ${badge}
Контакт: ${payload.contact}
Магазин: ${payload.shopUrl || 'Не вказано'}
Час: ${formattedDate}
IP: ${payload.ipAddress || 'Невідомо'}

Повідомлення:
${payload.message || '—'}
----------------------------------------
ID запису: ${payload.id}
`.trim();

  const htmlContent = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #0f172a; color: #f8fafc; border-radius: 16px; padding: 32px; border: 1px solid #1e293b;">
  <div style="margin-bottom: 24px;">
    <span style="background-color: #4f46e5; color: #ffffff; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 700; text-transform: uppercase;">
      ${badge}
    </span>
    <h2 style="font-size: 20px; font-weight: 700; color: #ffffff; margin-top: 16px; margin-bottom: 8px;">
      ${title}
    </h2>
    <p style="color: #94a3b8; font-size: 14px; margin: 0;">
      Отримано через лендінг DirectCRM о ${formattedDate}
    </p>
  </div>

  <div style="background-color: #1e293b; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
    <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
      <tr>
        <td style="padding: 8px 0; color: #94a3b8; width: 120px;">Контакт:</td>
        <td style="padding: 8px 0; color: #ffffff; font-weight: 600;">
          <a href="${payload.contact.includes('@') && !payload.contact.startsWith('@') ? `mailto:${payload.contact}` : `https://t.me/${payload.contact.replace('@', '')}`}" style="color: #818cf8; text-decoration: none;">
            ${payload.contact}
          </a>
        </td>
      </tr>
      ${
        payload.shopUrl
          ? `<tr>
        <td style="padding: 8px 0; color: #94a3b8;">Магазин:</td>
        <td style="padding: 8px 0; color: #ffffff;">
          <a href="${payload.shopUrl.startsWith('http') ? payload.shopUrl : `https://instagram.com/${payload.shopUrl.replace('@', '')}`}" target="_blank" style="color: #818cf8; text-decoration: none;">
            ${payload.shopUrl}
          </a>
        </td>
      </tr>`
          : ''
      }
      <tr>
        <td style="padding: 8px 0; color: #94a3b8;">ID:</td>
        <td style="padding: 8px 0; color: #64748b; font-family: monospace;">${payload.id}</td>
      </tr>
    </table>
  </div>

  ${
    payload.message
      ? `<div style="background-color: #1e293b; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
    <div style="font-size: 12px; font-weight: 600; color: #94a3b8; text-transform: uppercase; margin-bottom: 8px;">
      Текст повідомлення:
    </div>
    <div style="color: #f1f5f9; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">
      ${payload.message}
    </div>
  </div>`
      : ''
  }

  <div style="border-top: 1px solid #334155; padding-top: 16px; font-size: 12px; color: #64748b; text-align: center;">
    DirectCRM Automation &bull; Заявки та зворотний зв’язок
  </div>
</div>
`.trim();

  // 1. Спроба відправки через SMTP / Nodemailer
  const mailer = getTransporter();
  const recipient = env.ADMIN_EMAIL || env.SMTP_USER;

  if (mailer && recipient) {
    try {
      await mailer.sendMail({
        from: env.SMTP_FROM || 'DirectCRM <noreply@indirect.biz>',
        to: recipient,
        subject,
        text: textContent,
        html: htmlContent,
      });
      console.log(`[EmailService] ✓ Notification sent to ${recipient}`);
    } catch (err) {
      console.error('[EmailService] ✗ Failed to send email notification:', err);
    }
  } else {
    console.log('[EmailService] (Dev Mode - SMTP not configured). Notification details:');
    console.log(textContent);
  }

  // 2. Опціональна відправка в Telegram Bot
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_ADMIN_CHAT_ID) {
    try {
      const tgText = `
<b>${title}</b>
<b>Тип:</b> #${badge.replace(/\s+/g, '_')}
<b>Контакт:</b> <code>${payload.contact}</code>
${payload.shopUrl ? `<b>Магазин:</b> ${payload.shopUrl}\n` : ''}
${payload.message ? `\n<b>Повідомлення:</b>\n<i>${payload.message}</i>\n` : ''}
<i>${formattedDate}</i>
      `.trim();

      await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_ADMIN_CHAT_ID,
            text: tgText,
            parse_mode: 'HTML',
          }),
        }
      );
      console.log('[TelegramService] ✓ Notification sent to Telegram');
    } catch (tgErr) {
      console.error('[TelegramService] ✗ Failed to send Telegram notification:', tgErr);
    }
  }
}
