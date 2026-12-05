import "server-only";

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordTicketNotification {
  title: string;
  description?: string;
  ticketCode: string;
  color?: number;
  fields?: DiscordEmbedField[];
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

function truncate(text: string, max: number): string {
  const clean = text.trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 3)}...`;
}

/**
 * Sends a rich Discord embed notification to DISCORD_WEBHOOK_URL.
 * Never throws so webhook failures cannot disrupt ticket operations.
 */
export async function sendDiscordTicketWebhook(
  payload: DiscordTicketNotification,
): Promise<{ success: boolean; error?: string }> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { success: false, error: "DISCORD_WEBHOOK_URL is not configured" };
  }

  try {
    const adminUrl = `${siteUrl()}/admin/tickets/${encodeURIComponent(payload.ticketCode)}`;

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "TEAM FURY Support",
        embeds: [
          {
            title: truncate(payload.title, 250),
            url: adminUrl,
            description: payload.description ? truncate(payload.description, 1000) : undefined,
            color: payload.color ?? 0xef4444,
            fields: [
              ...(payload.fields ?? []).map((f) => ({
                name: truncate(f.name, 250),
                value: truncate(f.value || "—", 1020),
                inline: f.inline ?? true,
              })),
              {
                name: "Admin Link",
                value: `[Open #${payload.ticketCode} in Admin Portal](${adminUrl})`,
                inline: false,
              },
            ],
            footer: { text: "TEAM FURY · Support Operations" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn(`[discord] webhook returned ${res.status}: ${errText}`);
      return { success: false, error: `HTTP ${res.status}` };
    }

    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[discord] webhook failed:", msg);
    return { success: false, error: msg };
  }
}
