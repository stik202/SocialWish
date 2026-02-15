export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

export type WishlistItem = {
  id: string;
  title: string;
  product_url: string;
  image_url: string;
  price_cents: number;
  currency: string;
  allow_group_gift: boolean;
  min_contribution_cents: number;
  status: string;
  is_reserved: boolean;
  can_edit: boolean;
  contributed_cents: number;
  contributors_count: number;
  progress_percent: number;
  contributors: { name: string; amount_cents: number }[];
};

export type Wishlist = {
  id: string;
  title: string;
  occasion: string;
  event_date: string | null;
  description: string;
  public_slug: string;
  is_public: boolean;
  is_locked: boolean;
  owner_view: boolean;
  items: WishlistItem[];
};

export type UserProfile = {
  id: string;
  email: string;
  display_name: string;
};

export type MyActivity = {
  reservations: {
    item_id: string;
    item_title: string;
    price_cents: number;
    currency: string;
    wishlist_title: string;
    wishlist_owner_name: string;
    public_slug: string;
    reserved_at: string;
  }[];
  contributions: {
    item_id: string;
    item_title: string;
    my_amount_cents: number;
    total_contributed_cents: number;
    price_cents: number;
    currency: string;
    wishlist_title: string;
    wishlist_owner_name: string;
    public_slug: string;
    contributed_at: string;
    participants: { name: string; amount_cents: number }[];
  }[];
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("socialwish_token");
}

export function setToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (!token) {
    localStorage.removeItem("socialwish_token");
    return;
  }
  localStorage.setItem("socialwish_token", token);
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  withAuth = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (withAuth) {
    const token = getToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, cache: "no-store" });
  if (!response.ok) {
    let message = "Unexpected API error";
    try {
      const body = await response.json();
      if (Array.isArray(body.detail)) {
        message = body.detail
          .map((d: { loc?: unknown[]; msg?: string }) => {
            const loc = Array.isArray(d.loc) ? d.loc.join(".") : "field";
            return `${loc}: ${d.msg || "invalid value"}`;
          })
          .join("; ");
      } else {
        message = body.detail || message;
      }
    } catch {}
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency }).format(cents / 100);
}
