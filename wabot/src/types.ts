export type TenantPlan = "starter" | "bisnis";
export type TenantStatus = "active" | "paused" | "expired";
export type ConnectionState = "DISCONNECTED" | "CONNECTING" | "QR_READY" | "CONNECTED";

export interface CatalogItem {
  name: string;
  price: number;
  unit: string;
  in_stock: boolean;
  note?: string;
}

export interface TenantRecord {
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
  created_at: string;
  updated_at: string;
}

export interface TenantRuntimeStatus {
  connectionState: ConnectionState;
  botPhone: string | null;
  botName: string | null;
  qrDataUrl: string | null;
  qrUpdatedAt: string | null;
  connectedAt: string | null;
  lastDisconnectReason: string | null;
  hasStoredSession: boolean;
}

export interface TenantWithRuntime extends TenantRecord {
  runtime: TenantRuntimeStatus;
}

export interface MessageLogRecord {
  id: number;
  tenant_id: string;
  sender_jid: string;
  sender_phone: string;
  user_message: string;
  bot_reply: string;
  order_summary: string;
  cache_hit: boolean;
  latency_ms: number;
  created_at: string;
}

export interface CreateTenantInput {
  id?: string;
  name: string;
  plan?: TenantPlan;
  status?: TenantStatus;
  monthly_quota?: number;
  expires_at?: string | null;
  business_profile?: string;
  faq_text?: string;
  catalog?: CatalogItem[];
  shipping_rules?: string;
  admin_forward_phone?: string;
  handover_minutes?: number;
  auto_reply_enabled?: boolean;
}

export interface UpdateTenantInput {
  name?: string;
  plan?: TenantPlan;
  status?: TenantStatus;
  monthly_quota?: number;
  expires_at?: string | null;
  business_profile?: string;
  faq_text?: string;
  catalog?: CatalogItem[];
  shipping_rules?: string;
  admin_forward_phone?: string;
  handover_minutes?: number;
  auto_reply_enabled?: boolean;
}
