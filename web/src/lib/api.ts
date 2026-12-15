import { DEFAULT_SITE_DATA } from "./defaults";
import type { SiteData } from "./types";

export const API_URL = (
  import.meta.env.PUBLIC_API_URL || "https://api.hydromalang.com"
).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "hm_admin_token";

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export function resolveImageUrl(imagePath: string | null | undefined): string {
  if (!imagePath) return "https://cdn.hydromalang.com/cleo-galon-19L.webp";
  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://") ||
    imagePath.startsWith("data:")
  ) {
    return imagePath;
  }
  if (imagePath.startsWith("/uploads/")) {
    return `${API_URL}${imagePath}`;
  }
  return imagePath;
}

export async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = getAdminToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
}

export async function fetchSiteData(): Promise<SiteData> {
  try {
    const res = await fetch(`${API_URL}/api/site-data`, {
      cache: "no-store",
    });
    if (!res.ok) return DEFAULT_SITE_DATA;
    return (await res.json()) as SiteData;
  } catch {
    return DEFAULT_SITE_DATA;
  }
}
