import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function key(): Buffer {
  const secret = process.env.ACCOUNT_ORDER_ENCRYPTION_KEY?.trim();
  if (!secret) throw new Error("ACCOUNT_ORDER_ENCRYPTION_KEY is required for account handover.");
  const bytes = /^[a-f0-9]{64}$/i.test(secret) ? Buffer.from(secret, "hex") : Buffer.from(secret, "base64");
  if (bytes.length !== 32) throw new Error("ACCOUNT_ORDER_ENCRYPTION_KEY must encode exactly 32 bytes (64 hex characters recommended).");
  return bytes;
}

export function encryptOrderSecret(value: string): { version: 1; iv: string; tag: string; data: string } {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return { version: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") };
}

export function decryptOrderSecret(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const item = value as { version?: number; iv?: string; tag?: string; data?: string };
  if (item.version !== 1 || !item.iv || !item.tag || !item.data) return null;
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(item.iv, "base64"));
  decipher.setAuthTag(Buffer.from(item.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(item.data, "base64")), decipher.final()]).toString("utf8");
}

export function createOrderNumber(): string {
  return `TFO-${Date.now().toString().slice(-8)}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export const ACCOUNT_ORDER_SELECT = "id,order_number,clerk_user_id,customer_email,customer_name,product_id,product_title,product_slug,price_inr,payment_status,utr_reference,paid_at,fulfillment_status,delivered_credentials,credentials_delivered_at,riot_otp_code,riot_otp_requested_at,riot_otp_provided_at,completed_at,created_at,updated_at,youpi_payment_id";

export function publicAccountOrder(row: Record<string, unknown>, includeSecrets = false) {
  const credentials = includeSecrets ? decryptOrderSecret(row.delivered_credentials) : null;
  const otp = includeSecrets ? decryptOrderSecret(row.riot_otp_code) : null;
  return {
    ...row,
    delivered_credentials: credentials ? JSON.parse(credentials) : null,
    riot_otp_code: otp,
  };
}
