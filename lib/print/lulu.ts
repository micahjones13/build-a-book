export type LuluConfig = { baseUrl: string; clientKey: string; clientSecret: string };

type Item = { podPackageId: string; pageCount: number };
export type Address = Record<string, string>;
export type PrintJob = {
  id: number;
  external_id: string;
  status: { name: string };
  line_items: { tracking_urls?: string[] | null }[];
};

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

  /** Prices a job without creating one. Amounts are decimal strings. */
  quote(input: Item & { shippingOption: string; address: Address }) {
    return this.request<{ total_cost_incl_tax: string; shipping_cost: { total_cost_incl_tax: string } }>("/print-job-cost-calculations/", {
      line_items: [{ pod_package_id: input.podPackageId, page_count: input.pageCount, quantity: 1 }],
      shipping_address: input.address,
      shipping_option: input.shippingOption,
    });
  }

  shippingOptions(input: Item & { address: Address }) {
    const { country_code: country, state_code: state, ...address } = input.address;
    return this.request<{ level: string; min_delivery_date: string; max_delivery_date: string }[]>("/shipping-options/", {
      currency: "USD",
      line_items: [{ pod_package_id: input.podPackageId, page_count: input.pageCount, quantity: 1 }],
      shipping_address: { ...address, country, state },
    });
  }

  createPrintJob(input: { externalId: string; podPackageId: string; title: string; interiorUrl: string; coverUrl: string; shippingOption: string; contactEmail: string; address: Address }) {
    return this.request<PrintJob>("/print-jobs/", {
      external_id: input.externalId,
      contact_email: input.contactEmail,
      shipping_level: input.shippingOption,
      shipping_address: input.address,
      line_items: [{
        external_id: input.externalId,
        title: input.title,
        quantity: 1,
        printable_normalization: {
          pod_package_id: input.podPackageId,
          interior: { source_url: input.interiorUrl },
          cover: { source_url: input.coverUrl },
        },
      }],
    });
  }

  printJob(id: string) {
    return this.request<PrintJob>(`/print-jobs/${encodeURIComponent(id)}/`);
  }

  async findPrintJob(externalId: string) {
    const { results } = await this.request<{ results: PrintJob[] }>(`/print-jobs/?search=${encodeURIComponent(externalId)}`);
    return results.find((job) => job.external_id === externalId);
  }

  /** Posts the body, or gets when there is none. */
  private async request<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(this.config.baseUrl + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${await this.accessToken()}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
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
