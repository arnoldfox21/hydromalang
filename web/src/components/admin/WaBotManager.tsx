import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type TenantPlan = "starter" | "bisnis";
type TenantStatus = "active" | "paused" | "expired";
type ConnectionState = "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";

interface CatalogItem {
  name: string;
  price: number;
  unit: string;
  in_stock: boolean;
  note?: string;
}

interface TenantRuntimeStatus {
  connectionState: ConnectionState;
  botPhone: string | null;
  botName: string | null;
  qrDataUrl: string | null;
  qrUpdatedAt: string | null;
  connectedAt: string | null;
  lastDisconnectReason: string | null;
  hasStoredSession: boolean;
}

interface Tenant {
  id: string;
  name: string;
  plan: TenantPlan;
  status: TenantStatus;
  monthly_quota: number;
  monthly_used: number;
  usage_month: string;
  expires_at: string | null;
  business_profile: string;
  faq_text: string;
  catalog: CatalogItem[];
  shipping_rules: string;
  admin_forward_phone: string;
  handover_minutes: number;
  auto_reply_enabled: boolean;
  runtime: TenantRuntimeStatus;
}

interface MessageLog {
  id: number;
  sender_phone: string;
  sender_jid: string;
  user_message: string;
  bot_reply: string;
  order_summary: string;
  cache_hit: boolean;
  latency_ms: number;
  created_at: string;
}

interface WaBotManagerProps {
  onNotify: (msg: string, isError?: boolean) => void;
}

const CONNECTION_BADGE: Record<ConnectionState, { label: string; cls: string }> = {
  CONNECTED: { label: "Terhubung", cls: "bg-emerald-100 text-emerald-800" },
  QR_READY: { label: "Siap Scan QR", cls: "bg-amber-100 text-amber-800" },
  CONNECTING: { label: "Menghubungkan...", cls: "bg-sky-100 text-sky-800" },
  DISCONNECTED: { label: "Terputus", cls: "bg-slate-100 text-slate-600" },
};

export default function WaBotManager({ onNotify }: WaBotManagerProps) {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // New tenant modal/form state
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPlan, setNewPlan] = useState<TenantPlan>("starter");
  const [newQuota, setNewQuota] = useState(2000);
  const [newExpiresAt, setNewExpiresAt] = useState("");

  // Editable draft for selected tenant
  const [draft, setDraft] = useState<Tenant | null>(null);

  // Pairing code state
  const [pairingPhone, setPairingPhone] = useState("");
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  // Test reply & logs state
  const [testMsg, setTestMsg] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    reply: string;
    orderConfirmed: boolean;
    orderSummary: string;
    cacheHit: boolean;
    latencyMs: number;
  } | null>(null);
  const [logs, setLogs] = useState<MessageLog[]>([]);

  const loadTenants = async (keepSelection = true) => {
    try {
      const res = await apiFetch("/api/admin/wabot/tenants");
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Gagal memuat daftar klien Bot WA.", true);
        return;
      }
      const list = (json.tenants || []) as Tenant[];
      setTenants(list);
      if (!keepSelection || !selectedId || !list.some((t) => t.id === selectedId)) {
        if (list.length > 0) {
          setSelectedId(list[0].id);
          setDraft(list[0]);
        } else {
          setSelectedId("");
          setDraft(null);
        }
      } else {
        const current = list.find((t) => t.id === selectedId);
        if (current) {
          setDraft((prev) => (prev ? { ...prev, runtime: current.runtime, monthly_used: current.monthly_used } : current));
        }
      }
    } catch {
      onNotify("Gagal menghubungi layanan Bot WA.", true);
    } finally {
      setLoading(false);
    }
  };

  const loadLogs = async (tenantId: string) => {
    if (!tenantId) return;
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${tenantId}/logs?limit=20`);
      if (!res.ok) return;
      const json = await res.json();
      setLogs((json.logs || []) as MessageLog[]);
    } catch {
      // Ignore background log error
    }
  };

  useEffect(() => {
    void loadTenants(false);
  }, []);

  useEffect(() => {
    const found = tenants.find((t) => t.id === selectedId) || null;
    setDraft(found);
    setPairingCode(null);
    setTestResult(null);
    if (selectedId) {
      void loadLogs(selectedId);
    }
  }, [selectedId]);

  // Poll every 3s while connecting or waiting for QR scan
  const activeRuntimeState = tenants.find((t) => t.id === selectedId)?.runtime.connectionState;
  useEffect(() => {
    if (activeRuntimeState !== "CONNECTING" && activeRuntimeState !== "QR_READY") return;
    const timer = setInterval(() => {
      void loadTenants(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [activeRuntimeState, selectedId]);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/wabot/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          plan: newPlan,
          status: "paused",
          monthly_quota: newQuota,
          expires_at: newExpiresAt.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Gagal membuat klien baru.", true);
        return;
      }
      onNotify("Klien Bot WA berhasil dibuat!");
      setShowCreate(false);
      setNewName("");
      await loadTenants(true);
      if (json.tenant?.id) {
        setSelectedId(json.tenant.id);
        setDraft(json.tenant);
      }
    } catch {
      onNotify("Gagal menyimpan klien baru.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTenant = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name,
          plan: draft.plan,
          status: draft.status,
          monthly_quota: draft.monthly_quota,
          expires_at: draft.expires_at || null,
          business_profile: draft.business_profile,
          faq_text: draft.faq_text,
          catalog: draft.catalog,
          shipping_rules: draft.shipping_rules,
          admin_forward_phone: draft.admin_forward_phone,
          handover_minutes: draft.handover_minutes,
          auto_reply_enabled: draft.auto_reply_enabled,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Gagal menyimpan perubahan.", true);
        return;
      }
      onNotify("Konfigurasi klien tersimpan & cache AI di-reset!");
      await loadTenants(true);
      if (json.tenant) setDraft(json.tenant);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTenant = async () => {
    if (!draft) return;
    if (!window.confirm(`Hapus klien "${draft.name}" dan putuskan sesi WA-nya?`)) return;
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        onNotify("Gagal menghapus klien.", true);
        return;
      }
      onNotify("Klien dihapus.");
      await loadTenants(false);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    }
  };

  const handleConnect = async (forceReset = false) => {
    if (!draft) return;
    setConnecting(true);
    setPairingCode(null);
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceReset }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Gagal memulai koneksi WhatsApp.", true);
        return;
      }
      onNotify(forceReset ? "Sesi di-reset. Tunggu QR muncul." : "Menghubungkan WhatsApp...");
      await loadTenants(true);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async (logout = false) => {
    if (!draft) return;
    setConnecting(true);
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}/disconnect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logout }),
      });
      if (!res.ok) {
        onNotify("Gagal memutus koneksi.", true);
        return;
      }
      onNotify(logout ? "Sesi WhatsApp di-logout." : "Koneksi dijeda.");
      await loadTenants(true);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    } finally {
      setConnecting(false);
    }
  };

  const handleRequestPairingCode = async () => {
    if (!draft || !pairingPhone.trim()) return;
    setConnecting(true);
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}/pairing-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: pairingPhone.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Gagal membuat pairing code.", true);
        return;
      }
      setPairingCode(String(json.code || ""));
      onNotify("Kode pairing dibuat! Masukkan di WhatsApp > Perangkat Tertaut.");
      await loadTenants(true);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    } finally {
      setConnecting(false);
    }
  };

  const handleTestReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !testMsg.trim()) return;
    setTesting(true);
    try {
      const res = await apiFetch(`/api/admin/wabot/tenants/${draft.id}/test-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: testMsg.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || "Simulasi gagal.", true);
        return;
      }
      setTestResult(json);
    } catch {
      onNotify("Gagal menghubungi server.", true);
    } finally {
      setTesting(false);
    }
  };

  const addCatalogItem = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      catalog: [
        ...draft.catalog,
        { name: "", price: 0, unit: "/ pcs", in_stock: true, note: "" },
      ],
    });
  };

  const updateCatalogItem = (idx: number, patch: Partial<CatalogItem>) => {
    if (!draft) return;
    const next = draft.catalog.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    setDraft({ ...draft, catalog: next });
  };

  const removeCatalogItem = (idx: number) => {
    if (!draft) return;
    setDraft({ ...draft, catalog: draft.catalog.filter((_, i) => i !== idx) });
  };

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-sm text-slate-500">
        Memuat layanan Bot WhatsApp Multi-Tenant...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Add Client */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Manajemen Klien Bot WhatsApp (Starter &amp; Bisnis)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola koneksi QR/Pairing, pengetahuan AI, katalog harga, dan kuota bulanan tiap klien.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTenants(true)}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Refresh Status
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            {showCreate ? "Tutup Form" : "+ Tambah Klien"}
          </button>
        </div>
      </div>

      {/* Create Tenant Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateTenant}
          className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Bisnis Klien</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contoh: Toko Sembako Berkah"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Paket</label>
            <select
              value={newPlan}
              onChange={(e) => {
                const p = e.target.value === "bisnis" ? "bisnis" : "starter";
                setNewPlan(p);
                setNewQuota(p === "bisnis" ? 5000 : 2000);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            >
              <option value="starter">Starter (Rp 112rb)</option>
              <option value="bisnis">Bisnis (Rp 281rb)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kuota / Bulan</label>
            <input
              type="number"
              min={100}
              value={newQuota}
              onChange={(e) => setNewQuota(Number(e.target.value) || 2000)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Masa Aktif s/d</label>
            <input
              type="date"
              value={newExpiresAt}
              onChange={(e) => setNewExpiresAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              {saving ? "Menyimpan..." : "Simpan Klien Baru"}
            </button>
          </div>
        </form>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tenant List */}
        <div className="lg:col-span-4 space-y-2.5">
          {tenants.map((t) => {
            const conn = CONNECTION_BADGE[t.runtime.connectionState] || CONNECTION_BADGE.DISCONNECTED;
            const pct = Math.min(100, Math.round((t.monthly_used / Math.max(1, t.monthly_quota)) * 100));
            const active = t.id === selectedId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? "bg-white border-sky-500 ring-2 ring-sky-500/20 shadow-sm"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm text-slate-900">{t.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.runtime.botPhone ? `+${t.runtime.botPhone}` : "Belum tertaut WA"}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      t.plan === "bisnis"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {t.plan}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                  <span className={`px-2 py-0.5 rounded-full font-bold ${conn.cls}`}>
                    {conn.label}
                  </span>
                  <span
                    className={`font-bold ${
                      t.status === "active" ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    Bot: {t.status.toUpperCase()}
                  </span>
                </div>

                <div className="mt-2.5">
                  <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                    <span>Kuota {t.usage_month}</span>
                    <span>
                      {t.monthly_used} / {t.monthly_quota}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Tenant Workspace */}
        {draft && (
          <div className="lg:col-span-8 space-y-6">
            {/* 1. Koneksi WhatsApp */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    1. Koneksi WhatsApp ({draft.name})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Status:{" "}
                    <strong>{CONNECTION_BADGE[draft.runtime.connectionState].label}</strong>
                    {draft.runtime.botPhone ? ` • Nomor aktif: +${draft.runtime.botPhone}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {draft.runtime.connectionState !== "CONNECTED" && (
                    <button
                      type="button"
                      disabled={connecting}
                      onClick={() => void handleConnect(false)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {connecting ? "Memproses..." : "Hubungkan / Tampilkan QR"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void handleConnect(true)}
                    className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                  >
                    Reset Sesi QR
                  </button>
                  {draft.runtime.connectionState !== "DISCONNECTED" && (
                    <button
                      type="button"
                      disabled={connecting}
                      onClick={() => void handleDisconnect(false)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Putuskan
                    </button>
                  )}
                  {draft.runtime.hasStoredSession && (
                    <button
                      type="button"
                      disabled={connecting}
                      onClick={() => void handleDisconnect(true)}
                      className="px-3.5 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold cursor-pointer"
                    >
                      Logout WA
                    </button>
                  )}
                </div>
              </div>

              {draft.runtime.lastDisconnectReason && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Info terakhir: {draft.runtime.lastDisconnectReason}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 flex flex-col items-center justify-center min-h-[210px]">
                  {draft.runtime.qrDataUrl ? (
                    <>
                      <img
                        src={draft.runtime.qrDataUrl}
                        alt="QR Code WhatsApp"
                        className="w-44 h-44 rounded-lg bg-white p-1.5 border border-slate-200"
                      />
                      <span className="mt-2 text-[11px] font-semibold text-slate-600">
                        Scan lewat WhatsApp → Perangkat Tertaut
                      </span>
                    </>
                  ) : draft.runtime.connectionState === "CONNECTED" ? (
                    <div className="text-center space-y-1">
                      <div className="text-emerald-600 font-extrabold text-sm">
                        WhatsApp Bot Aktif &amp; Terhubung
                      </div>
                      <div className="text-xs text-slate-500">
                        Nomor: +{draft.runtime.botPhone || "-"} ({draft.runtime.botName || "Bot"})
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-xs text-slate-500">
                      Klik <strong>Hubungkan / Tampilkan QR</strong> atau gunakan Pairing Code di samping.
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="text-xs font-extrabold text-slate-800">
                    Alternatif: Tautkan dengan Nomor HP (8-Digit Code)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Cocok jika klien hanya punya 1 HP dan tidak bisa scan QR.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={pairingPhone}
                      onChange={(e) => setPairingPhone(e.target.value)}
                      placeholder="6281234567890"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                    <button
                      type="button"
                      disabled={connecting || !pairingPhone.trim()}
                      onClick={() => void handleRequestPairingCode()}
                      className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Minta Kode
                    </button>
                  </div>
                  {pairingCode && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                      <div className="text-[10px] uppercase font-bold text-emerald-700">
                        Kode Pairing WhatsApp
                      </div>
                      <div className="text-xl font-black tracking-widest text-emerald-900 mt-0.5">
                        {pairingCode}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Profil, FAQ & Pengaturan */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold text-base text-slate-900">
                  2. Profil Bisnis, FAQ &amp; Pengaturan
                </h3>
                <button
                  type="button"
                  onClick={() => void handleDeleteTenant()}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                >
                  Hapus Klien
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nama Bisnis</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Paket</label>
                  <select
                    value={draft.plan}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        plan: e.target.value === "bisnis" ? "bisnis" : "starter",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="starter">Starter (FAQ &amp; Info)</option>
                    <option value="bisnis">Bisnis (Katalog &amp; Rekap Order)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status Langganan</label>
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        status:
                          e.target.value === "active" || e.target.value === "expired"
                            ? e.target.value
                            : "paused",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  >
                    <option value="active">Active (Auto-Reply Jalan)</option>
                    <option value="paused">Paused (Sementara Dijeda)</option>
                    <option value="expired">Expired (Habis Masa Aktif)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Kuota Bulanan</label>
                  <input
                    type="number"
                    min={100}
                    value={draft.monthly_quota}
                    onChange={(e) =>
                      setDraft({ ...draft, monthly_quota: Number(e.target.value) || 2000 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Jeda Handover Admin (Menit)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={draft.handover_minutes}
                    onChange={(e) =>
                      setDraft({ ...draft, handover_minutes: Number(e.target.value) || 45 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Masa Aktif s/d</label>
                  <input
                    type="date"
                    value={draft.expires_at ? draft.expires_at.slice(0, 10) : ""}
                    onChange={(e) => setDraft({ ...draft, expires_at: e.target.value || null })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.auto_reply_enabled}
                  onChange={(e) =>
                    setDraft({ ...draft, auto_reply_enabled: e.target.checked })
                  }
                />
                Aktifkan Auto-Reply AI saat pesan masuk
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Profil Bisnis (Alamat, Jam Buka, Layanan, Kontak)
                </label>
                <textarea
                  rows={4}
                  value={draft.business_profile}
                  onChange={(e) => setDraft({ ...draft, business_profile: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  FAQ &amp; Aturan Layanan
                </label>
                <textarea
                  rows={4}
                  value={draft.faq_text}
                  onChange={(e) => setDraft({ ...draft, faq_text: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                />
              </div>

              {/* 3. Katalog & Rekap Order (Bisnis) */}
              {draft.plan === "bisnis" && (
                <div className="pt-3 border-t border-slate-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-extrabold text-sm text-emerald-800">
                        3. Katalog Harga &amp; Rekap Order (Paket Bisnis)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Dipakai AI untuk menghitung total belanja, cek gratis ongkir, dan meneruskan rekap order ke WA admin.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addCatalogItem}
                      className="px-3 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-bold cursor-pointer"
                    >
                      + Item Katalog
                    </button>
                  </div>

                  <div className="space-y-2">
                    {draft.catalog.map((item, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded-xl border border-slate-200"
                      >
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateCatalogItem(idx, { name: e.target.value })}
                          placeholder="Nama produk"
                          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="number"
                          value={item.price}
                          onChange={(e) =>
                            updateCatalogItem(idx, { price: Number(e.target.value) || 0 })
                          }
                          placeholder="Harga"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => updateCatalogItem(idx, { unit: e.target.value })}
                          placeholder="/ pcs"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={item.note || ""}
                          onChange={(e) => updateCatalogItem(idx, { note: e.target.value })}
                          placeholder="Catatan singkat"
                          className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <label className="sm:col-span-1 flex items-center gap-1 text-[11px] font-semibold">
                          <input
                            type="checkbox"
                            checked={item.in_stock}
                            onChange={(e) =>
                              updateCatalogItem(idx, { in_stock: e.target.checked })
                            }
                          />
                          Stok
                        </label>
                        <button
                          type="button"
                          onClick={() => removeCatalogItem(idx)}
                          className="sm:col-span-1 text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Aturan Ongkir &amp; Minimal Pembelian
                      </label>
                      <textarea
                        rows={2}
                        value={draft.shipping_rules}
                        onChange={(e) => setDraft({ ...draft, shipping_rules: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nomor WA Penerima Rekap Order
                      </label>
                      <input
                        type="text"
                        value={draft.admin_forward_phone}
                        onChange={(e) =>
                          setDraft({ ...draft, admin_forward_phone: e.target.value })
                        }
                        placeholder="628133332112"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveTenant()}
                  className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Semua Pengaturan"}
                </button>
              </div>
            </div>

            {/* 4. Simulasi Chat & Log */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-extrabold text-base text-slate-900">
                4. Simulasi Uji Jawaban AI &amp; Log Chat Terbaru
              </h3>

              <form onSubmit={handleTestReply} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={testMsg}
                  onChange={(e) => setTestMsg(e.target.value)}
                  placeholder="Contoh: Mau pesan 3 galon 15L ke Cluster Melati, berapa totalnya?"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={testing || !testMsg.trim()}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {testing ? "Menguji..." : "Uji Jawaban"}
                </button>
              </form>

              {testResult && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Latency: <strong>{testResult.latencyMs} ms</strong> • Cache:{" "}
                      <strong>{testResult.cacheHit ? "HIT" : "MISS"}</strong>
                    </span>
                    {testResult.orderConfirmed && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        Order Terdeteksi
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-line">
                    {testResult.reply}
                  </div>
                  {testResult.orderSummary && (
                    <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <strong>Rekap ke Admin:</strong> {testResult.orderSummary}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">
                    Log Pesan Masuk ({logs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadLogs(draft.id)}
                    className="text-xs font-bold text-sky-600 hover:underline cursor-pointer"
                  >
                    Muat Ulang Log
                  </button>
                </div>
                {logs.length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                    Belum ada riwayat chat WhatsApp untuk klien ini.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span className="font-bold text-slate-700">
                            +{log.sender_phone || log.sender_jid}
                          </span>
                          <span>
                            {log.latency_ms}ms {log.cache_hit ? "• CACHE" : ""} • {log.created_at}
                          </span>
                        </div>
                        <div className="text-slate-700">
                          <strong>Pelanggan:</strong> {log.user_message}
                        </div>
                        <div className="text-emerald-800 whitespace-pre-line">
                          <strong>Bot:</strong> {log.bot_reply}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
