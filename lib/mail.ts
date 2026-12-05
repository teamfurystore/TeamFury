import "server-only";

import nodemailer from "nodemailer";
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * ============================================================================
 * TEAM FURY — PROFESSIONAL TRANSACTIONAL EMAIL ENGINE
 * ============================================================================
 * Supports both:
 *  1. Resend (via RESEND_API_KEY)
 *  2. SMTP / Nodemailer (via SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE)
 *
 * Fallback:
 *  If no mail provider credentials exist yet, logs to console and stores in
 *  public.email_outbox table (with sent = false) so no ticket flow ever breaks.
 *
 * Every sent email is recorded in public.email_outbox for audit history.
 * ============================================================================
 */

export interface TicketEmailOptions {
  heading: string;
  intro: string;
  ticketCode: string;
  audience: "user" | "admin";
  message?: string | null;
  meta?: { label: string; value: string }[];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamfury.store").replace(/\/$/, "");
  if (
    process.env.NODE_ENV === "production" &&
    (raw.includes("localhost") || raw.includes("127.0.0.1"))
  ) {
    return "https://www.teamfury.store";
  }
  return raw;
}

export function getAdminNotifyEmail(): string | null {
  return process.env.ADMIN_NOTIFY_EMAIL?.trim() || null;
}

export function getAdminEmails(): string[] {
  const envList = process.env.ADMIN_EMAILS || "";
  const list = envList
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const fallback = getAdminNotifyEmail()?.toLowerCase();
  if (fallback && !list.includes(fallback)) {
    list.unshift(fallback);
  }

  return list;
}

export function getEmailProviderStatus(): {
  provider: "resend" | "smtp" | "simulated";
  from: string;
  configured: boolean;
} {
  if (process.env.RESEND_API_KEY?.trim()) {
    return {
      provider: "resend",
      from: process.env.EMAIL_FROM?.trim() || "Team Fury Support <onboarding@resend.dev>",
      configured: true,
    };
  }

  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim()) {
    return {
      provider: "smtp",
      from: process.env.EMAIL_FROM?.trim() || `Team Fury Support <${process.env.SMTP_USER.trim()}>`,
      configured: true,
    };
  }

  return {
    provider: "simulated",
    from: process.env.EMAIL_FROM?.trim() || "support@teamfury.store",
    configured: false,
  };
}

/** Branded Team Fury dark glass email body. Inline styles keep it email-client safe. */
export function renderTicketEmail(options: TicketEmailOptions): string {
  const { heading, intro, ticketCode, audience, message, meta = [] } = options;
  const base = siteUrl();
  const logoBase =
    base.includes("localhost") || base.includes("127.0.0.1")
      ? "https://www.teamfury.store"
      : base;
  const logoUrl = `${logoBase}/email-logo.png`;
  const link =
    audience === "admin"
      ? `${base}/admin/tickets/${encodeURIComponent(ticketCode)}`
      : `${base}/support/tickets/${encodeURIComponent(ticketCode)}`;
  const cta = audience === "admin" ? "Open in Admin Dashboard" : "View Ticket in Portal";

  const metaRows = meta
    .map(
      (item) => `
        <tr>
          <td style="padding:8px 0;color:#a1a1aa;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;border-bottom:1px solid #232329;">${escapeHtml(item.label)}</td>
          <td style="padding:8px 0;color:#fafafa;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #232329;">${escapeHtml(item.value)}</td>
        </tr>`,
    )
    .join("");

  const messageBlock = message
    ? `<div style="margin:22px 0 0;padding:16px 18px;border-left:3px solid #ef4444;background:#18181d;border-radius:0 12px 12px 0;color:#e4e4e7;font-size:13px;line-height:1.65;white-space:pre-wrap;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${escapeHtml(message)}</div>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background:transparent;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,sans-serif;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:transparent;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#111115;border:1px solid #27272e;border-top:4px solid #ef4444;border-radius:16px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.65);">
            
            <!-- Brand Header -->
            <tr>
              <td style="padding:20px 28px;border-bottom:1px solid #222229;background:#15151b;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" style="vertical-align:middle;">
                      <table role="presentation" cellspacing="0" cellpadding="0">
                        <tr>
                          <td style="padding-right:12px;vertical-align:middle;">
                            <img src="${logoUrl}" alt="TEAM FURY" width="38" height="38" style="display:block;width:38px;height:38px;border-radius:10px;border:1px solid rgba(239,68,68,0.35);object-fit:cover;background:#09090b;" />
                          </td>
                          <td style="vertical-align:middle;">
                            <div style="color:#ffffff;font-size:15px;font-weight:900;letter-spacing:2px;text-transform:uppercase;line-height:1.1;">TEAM FURY</div>
                            <div style="color:#71717a;font-size:10px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;margin-top:3px;">VALORANT STORE &amp; SUPPORT</div>
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td align="right" style="vertical-align:middle;">
                      <span style="display:inline-block;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.35);color:#f87171;font-size:10px;font-weight:800;letter-spacing:1.2px;padding:5px 11px;border-radius:9999px;text-transform:uppercase;">${audience === "admin" ? "ADMIN ALERT" : "SUPPORT"}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content Area -->
            <tr>
              <td style="padding:30px 28px;">
                <div style="display:inline-block;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.28);color:#f87171;font-size:11px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;padding:4px 10px;border-radius:6px;margin-bottom:14px;">CASE #${escapeHtml(ticketCode)}</div>
                <h1 style="margin:0 0 12px;color:#ffffff;font-size:22px;font-weight:800;line-height:1.3;letter-spacing:-0.3px;">${escapeHtml(heading)}</h1>
                <p style="margin:0;color:#b4b4bd;font-size:14px;line-height:1.65;">${escapeHtml(intro)}</p>
                
                ${
                  metaRows
                    ? `<div style="margin-top:22px;background:#16161c;border:1px solid #26262f;border-radius:12px;padding:8px 18px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0">${metaRows}</table></div>`
                    : ""
                }
                
                ${messageBlock}

                <!-- Action CTA -->
                <div style="margin-top:28px;">
                  <a href="${link}" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:0.4px;padding:13px 28px;border-radius:9999px;box-shadow:0 6px 18px rgba(220,38,38,0.35);text-align:center;">
                    ${cta} &rarr;
                  </a>
                </div>

                <p style="margin:26px 0 0;color:#71717a;font-size:12px;line-height:1.6;">
                  You received this notification because of activity on Team Fury Support ticket <strong style="color:#a1a1aa;">#${escapeHtml(ticketCode)}</strong>.
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="padding:18px 28px;border-top:1px solid #222229;background:#0c0c10;color:#71717a;font-size:11px;line-height:1.5;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left">
                      &copy; ${new Date().getFullYear()} <a href="${base}" style="color:#a1a1aa;text-decoration:none;font-weight:600;">TEAM FURY</a> · All rights reserved.
                    </td>
                    <td align="right" style="color:#52525b;">
                      Automated Support Dispatch
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Send an email through Resend or SMTP, with Supabase email_outbox recording and error tolerance.
 * Never throws: mail delivery issues must never crash or block ticket workflows.
 */
export async function sendMail(
  to: string,
  subject: string,
  html: string,
): Promise<{ success: boolean; error?: string }> {
  if (!to || !to.trim()) {
    console.warn("[mail] skipped email with empty recipient:", subject);
    return { success: false, error: "Recipient is empty" };
  }

  const cleanTo = to.trim();
  const supabase = getSupabaseAdmin();
  let outboxId: string | null = null;

  // 1. Always record in email_outbox first
  try {
    const { data, error: insertError } = await supabase
      .from("email_outbox")
      .insert({
        to: cleanTo,
        subject,
        html,
        sent: false,
      })
      .select("id")
      .single();

    if (!insertError && data) {
      outboxId = data.id;
    } else if (insertError) {
      console.warn("[mail] outbox insert notice:", insertError.message);
    }
  } catch (err) {
    console.warn("[mail] outbox record non-fatal error:", err);
  }

  const { provider, from, configured } = getEmailProviderStatus();

  // 2. Simulated delivery if no provider credentials
  if (!configured || provider === "simulated") {
    console.info(`[mail:simulated] Provider not configured. Queueing to outbox only.`);
    console.info(`  To: ${cleanTo}`);
    console.info(`  Subject: ${subject}`);

    if (outboxId) {
      await supabase
        .from("email_outbox")
        .update({
          error: "No email provider configured. Add RESEND_API_KEY or SMTP credentials to .env.local to send live emails.",
        })
        .eq("id", outboxId);
    }

    return {
      success: false,
      error: "No email provider configured in .env.local (RESEND_API_KEY or SMTP)",
    };
  }

  // 3. Live sending via Resend
  if (provider === "resend") {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY!.trim());
      const res = await resend.emails.send({
        from,
        to: cleanTo,
        subject,
        html,
      });

      if (res.error) {
        // If Resend free tier restriction (only sending to registered account email):
        if (
          res.error.message.includes("You can only send testing emails to your own email address") &&
          cleanTo.toLowerCase() !== "teamfury.store@gmail.com"
        ) {
          console.warn(
            `[mail:resend] Testing limitation hit for ${cleanTo}. Delivering mirrored test copy to teamfury.store@gmail.com.`,
          );
          const devCopy = await resend.emails.send({
            from,
            to: "teamfury.store@gmail.com",
            subject: `[Client Test Copy: ${cleanTo}] ${subject}`,
            html:
              `<div style="background:#dc2626;color:white;padding:12px 16px;margin-bottom:16px;border-radius:8px;font-family:sans-serif;font-size:12px;line-height:1.5;"><strong>[RESEND TESTING REDIRECT]</strong> This email was dispatched to <code>${cleanTo}</code>. Until your domain (teamfury.store) DNS records are verified in Resend, testing emails are mirrored to your registered address (teamfury.store@gmail.com).</div>` +
              html,
          });

          if (!devCopy.error) {
            console.info(`[mail:resend] Test copy delivered to teamfury.store@gmail.com (id: ${devCopy.data?.id})`);
            if (outboxId) {
              await supabase
                .from("email_outbox")
                .update({
                  sent: true,
                  sent_at: new Date().toISOString(),
                  error: `Delivered to teamfury.store@gmail.com (Resend testing redirect for: ${cleanTo})`,
                })
                .eq("id", outboxId);
            }
            return { success: true };
          }
        }

        throw new Error(res.error.message);
      }

      console.info(`[mail:resend] Delivered successfully to ${cleanTo} (id: ${res.data?.id})`);

      if (outboxId) {
        await supabase
          .from("email_outbox")
          .update({
            sent: true,
            sent_at: new Date().toISOString(),
            error: null,
          })
          .eq("id", outboxId);
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[mail:resend] Send failure:`, msg);

      if (outboxId) {
        await supabase
          .from("email_outbox")
          .update({
            sent: false,
            error: `Resend error: ${msg}`,
          })
          .eq("id", outboxId);
      }

      return { success: false, error: msg };
    }
  }

  // 4. Live sending via SMTP / Nodemailer
  if (provider === "smtp") {
    try {
      const port = Number(process.env.SMTP_PORT) || 587;
      const secure = process.env.SMTP_SECURE === "true" || port === 465;

      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST!.trim(),
        port,
        secure,
        auth: {
          user: process.env.SMTP_USER!.trim(),
          pass: process.env.SMTP_PASS?.trim() || "",
        },
      });

      await transporter.sendMail({
        from,
        to: cleanTo,
        subject,
        html,
      });

      console.info(`[mail:smtp] Delivered successfully to ${cleanTo}`);

      if (outboxId) {
        await supabase
          .from("email_outbox")
          .update({
            sent: true,
            sent_at: new Date().toISOString(),
            error: null,
          })
          .eq("id", outboxId);
      }

      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[mail:smtp] Send failure:`, msg);

      if (outboxId) {
        await supabase
          .from("email_outbox")
          .update({
            sent: false,
            error: `SMTP error: ${msg}`,
          })
          .eq("id", outboxId);
      }

      return { success: false, error: msg };
    }
  }

  return { success: false, error: "Unknown provider" };
}

/**
 * Quick self-test helper for admins to verify email connectivity
 */
export async function testMailConnection(targetEmail: string): Promise<{
  success: boolean;
  provider: string;
  message: string;
}> {
  const { provider, from, configured } = getEmailProviderStatus();

  if (!configured) {
    return {
      success: false,
      provider: "none",
      message:
        "No email service configured. Please provide RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS in your environment.",
    };
  }

  const testSubject = `[Team Fury] Test Email Verification - ${new Date().toLocaleTimeString()}`;
  const testHtml = renderTicketEmail({
    heading: "Mail System Connection Test",
    intro: `This is a test notification confirming that your ${provider.toUpperCase()} email provider is configured and sending successfully from ${from}.`,
    ticketCode: "TEST-0000",
    audience: "admin",
    meta: [
      { label: "Provider", value: provider.toUpperCase() },
      { label: "Sender", value: from },
      { label: "Recipient", value: targetEmail },
      { label: "Timestamp", value: new Date().toISOString() },
    ],
  });

  const res = await sendMail(targetEmail, testSubject, testHtml);

  if (res.success) {
    return {
      success: true,
      provider,
      message: `Test email successfully dispatched to ${targetEmail} via ${provider.toUpperCase()}.`,
    };
  }

  return {
    success: false,
    provider,
    message: `Delivery failed: ${res.error || "Unknown error"}`,
  };
}
