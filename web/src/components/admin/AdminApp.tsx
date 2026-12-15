import { useEffect, useState } from "react";
import { apiFetch, clearAdminToken, getAdminToken } from "@/lib/api";
import type { SiteData } from "@/lib/types";
import AdminDashboard from "./AdminDashboard";

export default function AdminApp() {
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState("");
  const [initialData, setInitialData] = useState<SiteData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      window.location.href = "/admin/login";
      return;
    }

    let active = true;
    (async () => {
      try {
        const meRes = await apiFetch("/api/auth/me");
        if (meRes.status === 401) {
          clearAdminToken();
          window.location.href = "/admin/login";
          return;
        }
        const meJson = await meRes.json();

        const dataRes = await apiFetch("/api/admin/site-data");
        if (!dataRes.ok) {
          throw new Error("Gagal mengambil data admin dari API.");
        }
        const siteData = (await dataRes.json()) as SiteData;

        if (active) {
          setUserEmail(meJson.user?.email || "admin@hydromalang.com");
          setInitialData(siteData);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal terhubung ke server API."
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="inline-block w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-600">
            Memuat Dashboard Admin...
          </p>
        </div>
      </div>
    );
  }

  if (error || !initialData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-rose-700">
            {error || "Gagal memuat data."}
          </p>
          <a
            href="/admin/login"
            className="inline-block px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold"
          >
            Kembali ke Login
          </a>
        </div>
      </div>
    );
  }

  return (
    <AdminDashboard
      userEmail={userEmail}
      isSeeded={true}
      dbError={null}
      initialData={initialData}
    />
  );
}
