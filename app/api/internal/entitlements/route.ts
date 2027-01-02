import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/server";

// ملاحظة: المشروع مفعّل عليه cacheComponents، لذلك لا نستخدم segment config مثل runtime/dynamic.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "internal-compare").update(a).digest();
  const hb = createHmac("sha256", "internal-compare").update(b).digest();
  return timingSafeEqual(ha, hb);
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, 200);
}

/**
 * POST /api/internal/entitlements
 * Webhook داخلي يُستدعى من نظام المدفوعات/متجر الشراء عند إتمام الشراء أو تغيير الخطة.
 *
 * Headers:
 *   x-internal-secret: <SAAS_INTERNAL_WEBHOOK_SECRET>
 *
 * Body:
 *   {
 *     "tenant_id": "uuid",                 // أو tenantId
 *     "features": ["shipping", "loyalty"],  // أو featureKeys
 *     "source": "checkout" | "plan"         // افتراضي checkout
 *   }
 *
 * ملاحظات أمان:
 * - يستخدم Service Role بعد التحقق من السر الداخلي.
 * - ينفذ RPC saas_apply_tenant_entitlements (idempotent upsert).
 * - لا يستطيع الكتابة فوق manual_override (قرار المالك اليدوي له الأولوية).
 */
export async function POST(request: Request) {
  const secret = process.env.SAAS_INTERNAL_WEBHOOK_SECRET || "";
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "webhook_not_configured" },
      { status: 503 }
    );
  }

  const provided = request.headers.get("x-internal-secret") || "";
  if (!provided || !safeEqual(provided, secret)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { ok: false, error: "supabase_service_role_not_configured" },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const tenantId = String(body.tenant_id ?? body.tenantId ?? "").trim();
  if (!UUID_RE.test(tenantId)) {
    return NextResponse.json({ ok: false, error: "invalid_tenant_id" }, { status: 400 });
  }

  const rawFeatures = body.features ?? body.featureKeys;
  const features = normalizeStringArray(rawFeatures);
  if (features.length === 0) {
    return NextResponse.json({ ok: false, error: "features_required" }, { status: 400 });
  }

  const rawSource = String(body.source ?? "checkout").trim();
  const source = rawSource === "plan" ? "plan" : rawSource === "checkout" ? "checkout" : null;
  if (!source) {
    return NextResponse.json(
      { ok: false, error: "invalid_source" },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "supabase_service_role_not_configured" },
      { status: 503 }
    );
  }

  const { data, error } = await admin.rpc("saas_apply_tenant_entitlements", {
    p_tenant_id: tenantId,
    p_features: features,
    p_source: source,
  });

  if (error) {
    const message = error.message || "entitlement_sync_failed";
    const isUnknownFeature = /unknown or inactive features/i.test(message);
    const isBadSource = /source must be/i.test(message);
    return NextResponse.json(
      {
        ok: false,
        error: isUnknownFeature
          ? "unknown_or_inactive_features"
          : isBadSource
            ? "invalid_source"
            : "entitlement_sync_failed",
      },
      { status: isUnknownFeature || isBadSource ? 400 : 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    tenant_id: tenantId,
    source,
    applied: typeof data === "number" ? data : 0,
  });
}

export async function GET() {
  return NextResponse.json(
    { ok: false, error: "method_not_allowed" },
    { status: 405, headers: { Allow: "POST" } }
  );
}
