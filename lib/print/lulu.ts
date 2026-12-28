import { createHmac, timingSafeEqual } from "node:crypto";

export type LuluConfig = { baseUrl: string; clientKey: string; clientSecret: string };

export const LULU_SANDBOX = "https://api.sandbox.lulu.com";

export class LuluClient {
  private token?: { value: string; expiresAt: number };

  constructor(private config: LuluConfig) {}

  /** Full cover size (back + spine + front, with wrap) in PDF points. */
  async coverDimensions(podPackageId: string, pageCount: number) {
    const result = await this.request<{ width: string; height: string }>("/cover-dimensions/", {
      pod_package_id: podPackageId,
      interior_page_count: pageCount,
      unit: "pt",
    });
    return { width: Number(result.width), height: Number(result.height) };
  }

  /** Prices a job without creating one. */
  quote(input: { podPackageId: string; pageCount: number; shippingOption: string; address: Record<string, string> }) {
    return this.request<Record<string, unknown>>("/print-job-cost-calculations/", {
      line_items: [{ pod_package_id: input.podPackageId, page_count: input.pageCount, quantity: 1 }],
      shipping_address: input.address,
      shipping_option: input.shippingOption,
    });
  }

  private async request<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(this.config.baseUrl + path, {
      method: "POST",
      headers: { Authorization: `Bearer ${await this.accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Lulu ${path} failed (${response.status}): ${await response.text()}`);
    return response.json() as Promise<T>;
  }

  private async accessToken() {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    const { baseUrl, clientKey, clientSecret } = this.config;
    const response = await fetch(`${baseUrl}/auth/realms/glasstree/protocol/openid-connect/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${clientKey}:${clientSecret}`).toString("base64")}` },
      body: new URLSearchParams({ grant_type: "client_credentials" }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Lulu sign-in failed (${response.status})`);
    const { access_token, expires_in } = (await response.json()) as { access_token: string; expires_in: number };
    // Renew a minute early so a token never expires mid-request.
    this.token = { value: access_token, expiresAt: Date.now() + (expires_in - 60) * 1000 };
    return access_token;
  }
}

/** Checks the Lulu-HMAC-SHA256 header against the raw, unparsed body. */
export function isValidLuluSignature(rawBody: string, signature: string, clientSecret: string) {
  const expected = createHmac("sha256", clientSecret).update(rawBody, "utf8").digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
