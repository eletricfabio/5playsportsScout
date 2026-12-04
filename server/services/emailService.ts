import type { Request } from 'express';
import { env } from '../config/env.ts';
import type { RbacRole } from '../types/domain.ts';

const ROLE_DISPLAY_NAMES: Record<RbacRole, string> = {
  diretor: 'Diretor',
  coordenador_tecnico: 'Coordenador Técnico',
  scout_analista: 'Analista de Scout',
  medico_fisiologia: 'Médico / Fisiologia',
  responsavel_legal: 'Responsável Legal',
};

export interface EmailDeliveryResult {
  sent: boolean;
  provider: 'resend' | 'manual';
  reason?: string;
  inviteUrl: string;
  mailtoUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolvePublicAppUrl(req: Request): string {
  const originHeader = req.header('origin');
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed origin header
    }
  }

  const forwardedHost = (req.header('x-forwarded-host') || req.header('host') || '')
    .split(',')[0]
    .trim();
  if (forwardedHost) {
    const proto = (req.header('x-forwarded-proto') || 'https').split(',')[0].trim();
    const safeProto = proto === 'http' ? 'http' : 'https';
    return `${safeProto}://${forwardedHost}`;
  }

  if (env.APP_URL && !env.APP_URL.includes('MY_APP_URL')) {
    try {
      return new URL(env.APP_URL).origin;
    } catch {
      // Ignore invalid APP_URL
    }
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return vercelProd.startsWith('http') ? vercelProd : `https://${vercelProd}`;
  }

  return `http://localhost:${env.PORT}`;
}

export async function dispatchClubInvitationEmail(params: {
  req: Request;
  toEmail: string;
  clubName: string;
  clubShortCode: string;
  role: RbacRole;
  categoryName: string | null;
  inviterName: string;
}): Promise<EmailDeliveryResult> {
  const baseUrl = resolvePublicAppUrl(params.req);
  const inviteUrl = `${baseUrl}/?inviteEmail=${encodeURIComponent(params.toEmail)}`;
  const roleLabel = ROLE_DISPLAY_NAMES[params.role];
  const categoryLabel = params.categoryName || 'Todas as categorias';

  const subject = `[5Play Sports Scout] Acesso liberado — ${params.clubName} (${roleLabel})`;
  const textBody = [
    `Olá!`,
    ``,
    `${params.inviterName} liberou seu acesso ao clube ${params.clubName} (${params.clubShortCode}) no 5Play Sports Scout.`,
    `Perfil atribuído: ${roleLabel}`,
    `Escopo de categoria: ${categoryLabel}`,
    ``,
    `Para acessar:`,
    `1. Abra: ${inviteUrl}`,
    `2. Clique em "Entrar com Google" (ou crie sua conta) usando exatamente o e-mail ${params.toEmail}.`,
    `3. Seu vínculo com o clube será ativado automaticamente.`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #111827; max-width: 560px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden;">
      <div style="background: #111827; color: #ffffff; padding: 18px 24px; border-bottom: 4px solid #F2C811;">
        <h2 style="margin: 0; font-size: 18px;">5Play Sports Scout</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #d1d5db;">${escapeHtml(params.clubName)} (${escapeHtml(params.clubShortCode)})</p>
      </div>
      <div style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 14px;">Olá,</p>
        <p style="margin: 0 0 16px; font-size: 14px;">
          <strong>${escapeHtml(params.inviterName)}</strong> liberou seu acesso ao <strong>5Play Sports Scout</strong>.
        </p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px 16px; margin-bottom: 18px; font-size: 13px;">
          <div><strong>Clube:</strong> ${escapeHtml(params.clubName)}</div>
          <div><strong>Perfil RBAC:</strong> ${escapeHtml(roleLabel)}</div>
          <div><strong>Categoria:</strong> ${escapeHtml(categoryLabel)}</div>
          <div><strong>E-mail autorizado:</strong> ${escapeHtml(params.toEmail)}</div>
        </div>
        <p style="margin: 0 0 18px; font-size: 13px; color: #4b5563;">
          Acesse a plataforma e faça login com Google (ou e-mail e senha) usando exatamente o endereço autorizado acima para ativar seu vínculo automaticamente.
        </p>
        <a href="${escapeHtml(inviteUrl)}" style="display: inline-block; background: #111827; color: #F2C811; text-decoration: none; font-weight: bold; font-size: 13px; padding: 10px 18px; border-radius: 6px;">
          Acessar 5Play Sports Scout
        </a>
      </div>
    </div>
  `;

  const mailtoUrl = `mailto:${encodeURIComponent(params.toEmail)}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(textBody)}`;

  const resendKey = env.RESEND_API_KEY.trim();
  if (!resendKey) {
    return {
      sent: false,
      provider: 'manual',
      reason: 'Envio automático não configurado no servidor (RESEND_API_KEY ausente). Utilize os botões de envio direto ou cópia abaixo.',
      inviteUrl,
      mailtoUrl,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.MAIL_FROM.trim() || '5Play Sports Scout <onboarding@resend.dev>',
        to: [params.toEmail],
        subject,
        html: htmlBody,
        text: textBody,
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      return {
        sent: false,
        provider: 'manual',
        reason: `Provedor de e-mail retornou HTTP ${response.status}. Você pode enviar manualmente pelos botões abaixo.${errorText ? '' : ''}`,
        inviteUrl,
        mailtoUrl,
      };
    }

    return {
      sent: true,
      provider: 'resend',
      inviteUrl,
      mailtoUrl,
    };
  } catch (err) {
    return {
      sent: false,
      provider: 'manual',
      reason:
        err instanceof Error
          ? `Falha ao contatar provedor de e-mail (${err.message}). Utilize o envio manual abaixo.`
          : 'Não foi possível disparar automaticamente; utilize o envio manual abaixo.',
      inviteUrl,
      mailtoUrl,
    };
  }
}
