"use client";

// واجهات المجموعة (4): خدمات النمو والأدوات المؤسسية — 5 ميزات.

import React, { useState } from "react";
import {
  GRANULAR_CAPABILITIES,
  GRANULAR_ROLES,
  LOYALTY_TIERS,
  SHIPPING_ZONES,
  adjustPoints,
  advanceShipment,
  applyAutoUpgrade,
  awardPoints,
  compareShippingQuotes,
  computeOverageQuote,
  createShipment,
  deleteAbandonedCart,
  deleteRecoveryTemplate,
  deleteShipment,
  getAbandonedCarts,
  getCartRecoveryStats,
  getGranularMatrix,
  getLoyaltyConfig,
  getLoyaltyMembers,
  getLoyaltySummary,
  getLoyaltyTransactions,
  getOverageConfig,
  getRecoveryTemplates,
  getShipments,
  getShippingCarriers,
  getTierUpgradeHistory,
  logAbandonedCart,
  markCartLost,
  markCartRecovered,
  redeemPoints,
  resetGranularMatrix,
  returnShipment,
  saveLoyaltyConfig,
  saveRecoveryTemplate,
  scanStorefrontCart,
  sendCartReminder,
  setGranularPermission,
  setOverageConfig,
  tierForLifetimePoints,
  toggleShippingCarrier,
  type GranularCapability,
  type GranularRole,
  type RecoveryChannel,
  type ShippingZone,
} from "@/lib/owner/saasPlatform";
import { getCustomers } from "@/lib/customerAuth";
import {
  BTN,
  BTN_GHOST,
  EmptyState,
  FIELD,
  FeatureCard,
  LABEL,
  Meter,
  MsgLine,
  Pill,
  SMALL_BTN,
  Stat,
  TEXTAREA,
  fmtDate,
  fmtDateShort,
  fmtNum,
  useSaasTick,
  type Msg,
  type Tone,
} from "./SaasUi";

/* ============================ 14) Abandoned Cart Recovery ============================ */

const CART_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "بانتظار التذكير", tone: "amber" },
  contacted: { label: "تم التواصل", tone: "sky" },
  recovered: { label: "تم الاسترجاع", tone: "emerald" },
  lost: { label: "مفقودة", tone: "rose" },
};

export function AbandonedCartsPanel() {
  useSaasTick();
  const [showForm, setShowForm] = useState(false);
  const [showTplForm, setShowTplForm] = useState(false);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<RecoveryChannel>("whatsapp");
  const [value, setValue] = useState("750");
  const [tplName, setTplName] = useState("");
  const [tplChannel, setTplChannel] = useState<RecoveryChannel>("email");
  const [tplDelay, setTplDelay] = useState("6");
  const [tplMessage, setTplMessage] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const stats = getCartRecoveryStats();
  const carts = getAbandonedCarts();
  const templates = getRecoveryTemplates();

  return (
    <FeatureCard
      id="carts"
      num={14}
      icon="🛒"
      title="استرداد السلات المتروكة — Abandoned Cart Recovery"
      subtitle="رسائل آلية عبر البريد أو واتساب على مراحل زمنية لاسترجاع العملاء الذين لم يكملوا الطلب."
      badge={<Pill tone={stats.open > 0 ? "amber" : "emerald"}>{stats.open} سلة مفتوحة بقيمة {fmtNum(stats.openValue)} ج.م</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="سلات مفتوحة" value={fmtNum(stats.open)} hint={`قيمة معلّقة ${fmtNum(stats.openValue)} ج.م`} tone="amber" />
        <Stat label="تم استرجاعها" value={fmtNum(stats.recovered)} hint={`إيراد مستعاد ${fmtNum(stats.recoveredValue)} ج.م`} tone="emerald" />
        <Stat label="معدل الاسترجاع" value={`${stats.recoveryRatePct}%`} tone="sky" />
        <Stat label="سلات مفقودة" value={fmtNum(stats.lost)} tone="zinc" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-4">
        <button
          type="button"
          className={BTN}
          onClick={() => {
            const res = scanStorefrontCart();
            setMsg({ ok: res.ok, text: res.message });
          }}
        >
          فحص سلة المتجر الحالية
        </button>
        <button type="button" className={BTN_GHOST} onClick={() => setShowForm((v) => !v)}>
          {showForm ? "إغلاق" : "＋ تسجيل سلة متروكة"}
        </button>
        <button type="button" className={BTN_GHOST} onClick={() => setShowTplForm((v) => !v)}>
          {showTplForm ? "إغلاق القوالب" : "قوالب الرسائل"}
        </button>
        <span className="text-[11px] text-zinc-500">«فحص السلة» يقرأ سلة المتجر الحقيقية من <code className="font-mono" dir="ltr">bebo_masr_cart_v1</code>.</span>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = logAbandonedCart({ customerName: name, contact, channel, itemsCount: 1, value: Number(value) });
            setMsg({ ok: res.ok, text: res.message });
            if (res.ok) { setName(""); setContact(""); }
          }}
          className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        >
          <label className={LABEL}>
            اسم العميل
            <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} placeholder="سارة محمد" />
          </label>
          <label className={LABEL}>
            بريد أو واتساب
            <input dir="ltr" value={contact} onChange={(e) => setContact(e.target.value)} className={FIELD} placeholder="01012345678 أو sara@mail.com" />
          </label>
          <label className={LABEL}>
            القناة
            <select value={channel} onChange={(e) => setChannel(e.target.value as RecoveryChannel)} className={FIELD}>
              <option value="whatsapp">واتساب</option>
              <option value="email">بريد إلكتروني</option>
            </select>
          </label>
          <label className={LABEL}>
            قيمة السلة (ج.م)
            <input type="number" min="1" value={value} onChange={(e) => setValue(e.target.value)} className={FIELD} />
          </label>
          <button type="submit" className={BTN}>حفظ السلة</button>
        </form>
      )}

      {showTplForm && (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {templates.map((t) => (
              <div key={t.id} className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black text-zinc-200">{t.name}</span>
                  <Pill tone={t.channel === "whatsapp" ? "emerald" : "sky"}>{t.channel === "whatsapp" ? "واتساب" : "بريد"}</Pill>
                </div>
                <p className="mt-1 text-[10px] text-zinc-500">بعد {t.delayHours} ساعة</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">{t.message}</p>
                {!t.builtIn && (
                  <button type="button" className="mt-2 text-[10px] font-bold text-rose-300 hover:underline" onClick={() => deleteRecoveryTemplate(t.id)}>
                    حذف القالب
                  </button>
                )}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = saveRecoveryTemplate({ name: tplName, channel: tplChannel, delayHours: Number(tplDelay), message: tplMessage });
              setMsg({ ok: res.ok, text: res.message });
              if (res.ok) { setTplName(""); setTplMessage(""); }
            }}
            className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-4 sm:items-end"
          >
            <label className={LABEL}>
              اسم القالب
              <input value={tplName} onChange={(e) => setTplName(e.target.value)} className={FIELD} placeholder="تذكير بعد 6 ساعات" />
            </label>
            <label className={LABEL}>
              القناة
              <select value={tplChannel} onChange={(e) => setTplChannel(e.target.value as RecoveryChannel)} className={FIELD}>
                <option value="email">بريد</option>
                <option value="whatsapp">واتساب</option>
              </select>
            </label>
            <label className={LABEL}>
              التأخير (ساعة)
              <input type="number" min={1} max={720} value={tplDelay} onChange={(e) => setTplDelay(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              نص الرسالة (استخدم {"{name}"} للاسم)
              <textarea value={tplMessage} onChange={(e) => setTplMessage(e.target.value)} className={`${TEXTAREA} min-h-[42px]`} rows={1} />
            </label>
            <div className="sm:col-span-4"><button type="submit" className={BTN}>إضافة قالب</button></div>
          </form>
        </div>
      )}

      {carts.length === 0 ? (
        <EmptyState icon="🛒" text="لا توجد سلات متروكة — افحص سلة المتجر أو سجّل سلة يدويًا." />
      ) : (
        <div className="space-y-2.5">
          {carts.map((c) => {
            const st = CART_STATUS[c.status] || CART_STATUS.pending;
            return (
              <div key={c.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-white">{c.customerName}</span>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <span className="text-sm font-black text-emerald-300">{fmtNum(c.value)} ج.م</span>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {c.contact} • {c.itemsCount} قطعة • عبر {c.channel === "whatsapp" ? "واتساب" : "البريد"} • متروكة منذ {fmtDate(c.abandonedAtMs)}
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      تذكيرات مُرسلة: {c.remindersSent}{c.lastReminderAtMs ? ` • آخر تذكير ${fmtDate(c.lastReminderAtMs)}` : ""}
                      {c.recoveredAtMs ? ` • استُرجعت ${fmtDate(c.recoveredAtMs)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {c.status !== "recovered" && c.status !== "lost" && (
                      <>
                        <button
                          type="button"
                          className={SMALL_BTN}
                          onClick={() => {
                            const res = sendCartReminder(c.id);
                            setMsg({ ok: res.ok, text: res.message });
                          }}
                        >
                          إرسال تذكير
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-emerald-400/30 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/10"
                          onClick={() => { markCartRecovered(c.id); setMsg({ ok: true, text: `تم تسجيل استرجاع سلة ${c.customerName} بقيمة ${fmtNum(c.value)} ج.م.` }); }}
                        >
                          تم الاسترجاع
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-zinc-400 hover:bg-white/10"
                          onClick={() => { markCartLost(c.id); setMsg({ ok: true, text: "تم وسم السلة كمفقودة." }); }}
                        >
                          مفقودة
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                      onClick={() => deleteAbandonedCart(c.id)}
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 15) Loyalty & Rewards ============================ */

const TIER_TONE: Record<string, Tone> = { bronze: "amber", silver: "zinc", gold: "amber", platinum: "sky" };

export function LoyaltyPanel() {
  useSaasTick();
  const cfg = getLoyaltyConfig();
  const [pointsPerEgp, setPointsPerEgp] = useState(String(cfg.pointsPerEgp));
  const [redeemValue, setRedeemValue] = useState(String(cfg.redeemValueEgp));
  const [minRedeem, setMinRedeem] = useState(String(cfg.minRedeemPoints));
  const [customerId, setCustomerId] = useState("");
  const [spend, setSpend] = useState("500");
  const [redeemCustomer, setRedeemCustomer] = useState("");
  const [redeemPointsInput, setRedeemPointsInput] = useState("100");
  const [msg, setMsg] = useState<Msg>(null);
  const summary = getLoyaltySummary();
  const members = getLoyaltyMembers();
  const customers = getCustomers();
  const txns = getLoyaltyTransactions().slice(0, 6);
  const customerName = (id: string) => customers.find((c) => c.id === id)?.name || id;
  const effectiveCustomerId = customers.some((c) => c.id === customerId) ? customerId : customers[0]?.id || "";
  const effectiveRedeemId = members.some((m) => m.customerId === redeemCustomer) ? redeemCustomer : members[0]?.customerId || "";

  return (
    <FeatureCard
      id="loyalty"
      num={15}
      icon="🎁"
      title="نظام الولاء والنقاط — Loyalty & Rewards"
      subtitle="منح نقاط على كل شراء، ترقية تلقائية بين المستويات (برونزي ← بلاتيني) واستبدال النقاط برصيد خصم."
      badge={<Pill tone={cfg.enabled ? "emerald" : "zinc"}>{cfg.enabled ? "البرنامج مفعّل" : "البرنامج معطّل"}</Pill>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="أعضاء البرنامج" value={fmtNum(summary.membersCount)} tone="emerald" hint={`${summary.tierCounts.gold + summary.tierCounts.platinum} عضو ذهبي/بلاتيني`} />
        <Stat label="النقاط الحالية" value={fmtNum(summary.totalPoints)} tone="sky" />
        <Stat label="إجمالي النقاط الممنوحة" value={fmtNum(summary.lifetimePoints)} tone="violet" />
        <Stat label="قيمة النقاط المستبدلة" value={`${fmtNum(summary.redeemedValueEgp)} ج.م`} tone="amber" hint={`${fmtNum(summary.redeemedPoints)} نقطة`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-black text-white">إعدادات النقاط</p>
            <button
              type="button"
              className={SMALL_BTN}
              onClick={() => { const res = saveLoyaltyConfig({ enabled: !cfg.enabled }); setMsg({ ok: res.ok, text: res.message }); }}
            >
              {cfg.enabled ? "تعطيل البرنامج" : "تفعيل البرنامج"}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className={LABEL}>
              نقطة لكل 1 ج.م
              <input type="number" step="0.01" min="0.001" value={pointsPerEgp} onChange={(e) => setPointsPerEgp(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              قيمة النقطة (ج.م)
              <input type="number" step="0.01" min="0.001" value={redeemValue} onChange={(e) => setRedeemValue(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              أدنى استبدال
              <input type="number" min="1" value={minRedeem} onChange={(e) => setMinRedeem(e.target.value)} className={FIELD} />
            </label>
          </div>
          <button
            type="button"
            className={BTN}
            onClick={() => {
              const res = saveLoyaltyConfig({ pointsPerEgp: Number(pointsPerEgp), redeemValueEgp: Number(redeemValue), minRedeemPoints: Number(minRedeem) });
              setMsg({ ok: res.ok, text: res.message });
            }}
          >
            حفظ إعدادات الولاء
          </button>
          <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
            {LOYALTY_TIERS.map((t) => (
              <span key={t.id} className="rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] font-bold text-zinc-300">
                <span style={{ color: t.color }}>●</span> {t.name}: من {fmtNum(t.minPoints)} نقطة ×{t.multiplier}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-4">
          <p className="text-xs font-black text-white">منح واستبدال النقاط</p>
          {customers.length === 0 ? (
            <EmptyState icon="👤" text="لا يوجد عملاء مسجلون بعد — التسجيل يتم من المتجر." />
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
                <label className={LABEL}>
                  العميل (منح نقاط شراء)
                  <select value={effectiveCustomerId} onChange={(e) => setCustomerId(e.target.value)} className={FIELD}>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>
                    ))}
                  </select>
                </label>
                <label className={LABEL}>
                  قيمة الشراء (ج.م)
                  <input type="number" min="1" value={spend} onChange={(e) => setSpend(e.target.value)} className={FIELD} />
                </label>
                <button
                  type="button"
                  className={BTN}
                  onClick={() => {
                    const res = awardPoints(effectiveCustomerId, Number(spend));
                    setMsg({ ok: res.ok, text: res.message });
                  }}
                >
                  منح نقاط
                </button>
              </div>
              {members.length > 0 && (
                <div className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
                  <label className={LABEL}>
                    العميل (استبدال نقاط)
                    <select value={effectiveRedeemId} onChange={(e) => setRedeemCustomer(e.target.value)} className={FIELD}>
                      {members.map((m) => (
                        <option key={m.customerId} value={m.customerId}>{customerName(m.customerId)} — رصيد {fmtNum(m.points)} نقطة</option>
                      ))}
                    </select>
                  </label>
                  <label className={LABEL}>
                    النقاط المطلوبة
                    <input type="number" min="1" value={redeemPointsInput} onChange={(e) => setRedeemPointsInput(e.target.value)} className={FIELD} />
                  </label>
                  <button
                    type="button"
                    className={BTN_GHOST}
                    onClick={() => {
                      const res = redeemPoints(effectiveRedeemId, Number(redeemPointsInput));
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    استبدال
                  </button>
                </div>
              )}
              {members.length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    className={SMALL_BTN}
                    onClick={() => {
                      const res = adjustPoints(effectiveCustomerId, 50, "مكافأة إدارية");
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    +50 نقطة مكافأة
                  </button>
                  <button
                    type="button"
                    className={SMALL_BTN}
                    onClick={() => {
                      const res = adjustPoints(effectiveCustomerId, -50, "خصم إداري");
                      setMsg({ ok: res.ok, text: res.message });
                    }}
                  >
                    -50 نقطة تسوية
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {members.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[620px] text-right text-[11px]">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-bold">العميل</th>
                <th className="px-3 py-2 font-bold">المستوى</th>
                <th className="px-3 py-2 font-bold">الرصيد الحالي</th>
                <th className="px-3 py-2 font-bold">إجمالي النقاط</th>
                <th className="px-3 py-2 font-bold">التقدم للمستوى التالي</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const tier = tierForLifetimePoints(m.lifetimePoints);
                const idx = LOYALTY_TIERS.findIndex((t) => t.id === tier.id);
                const next = LOYALTY_TIERS[idx + 1];
                const pct = next ? Math.round(((m.lifetimePoints - tier.minPoints) / Math.max(1, next.minPoints - tier.minPoints)) * 100) : 100;
                return (
                  <tr key={m.customerId} className="border-t border-white/5">
                    <td className="px-3 py-2 font-bold text-zinc-200">{customerName(m.customerId)}</td>
                    <td className="px-3 py-2"><Pill tone={TIER_TONE[tier.id]}>{tier.name}</Pill></td>
                    <td className="px-3 py-2 font-mono font-black text-emerald-300">{fmtNum(m.points)}</td>
                    <td className="px-3 py-2 font-mono text-zinc-400">{fmtNum(m.lifetimePoints)}</td>
                    <td className="w-40 px-3 py-2">
                      <Meter percent={pct} tone="amber" />
                      <span className="mt-1 block text-[10px] text-zinc-500">{next ? `${fmtNum(Math.max(0, next.minPoints - m.lifetimePoints))} نقطة لـ ${next.name}` : "أعلى مستوى"}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {txns.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-zinc-400">آخر حركات النقاط</p>
          {txns.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-[11px]">
              <span className="text-zinc-300"><span className="font-bold">{customerName(t.customerId)}</span> — {t.reason}</span>
              <span className={`font-mono font-black ${t.points >= 0 ? "text-emerald-300" : "text-rose-300"}`} dir="ltr">{t.points > 0 ? "+" : ""}{fmtNum(t.points)} نقطة • {fmtDate(t.atMs)}</span>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 16) Shipping Aggregation ============================ */

const SHIP_STATUS: Record<string, { label: string; tone: Tone }> = {
  created: { label: "بوليصة منشأة", tone: "zinc" },
  picked_up: { label: "تم الاستلام", tone: "sky" },
  in_transit: { label: "في الطريق", tone: "amber" },
  delivered: { label: "تم التسليم", tone: "emerald" },
  returned: { label: "مرتجعة", tone: "rose" },
};

export function ShippingPanel({ canManageCarriers = true }: { canManageCarriers?: boolean } = {}) {
  useSaasTick();
  const [customerName, setCustomerName] = useState("");
  const [city, setCity] = useState("");
  const [orderId, setOrderId] = useState("");
  const [zone, setZone] = useState<ShippingZone>("EG_CITY");
  const [weight, setWeight] = useState("1");
  const [cod, setCod] = useState("0");
  const [msg, setMsg] = useState<Msg>(null);
  const carriers = getShippingCarriers();
  const shipments = getShipments();
  const quotes = compareShippingQuotes(zone, Number(weight) || 1, Number(cod) || 0);
  const activeCount = shipments.filter((s) => s.status !== "delivered" && s.status !== "returned").length;

  return (
    <FeatureCard
      id="shipping"
      num={16}
      icon="🚚"
      title="الربط اللوجستي والشحن — Shipping Aggregation"
      subtitle="مقارنة أسعار شركات الشحن ديناميكيًا حسب المنطقة والوزن والدفع عند الاستلام، وإصدار بوالص AWB وتتبعها."
      badge={<Pill tone={activeCount > 0 ? "sky" : "zinc"}>{activeCount} شحنة نشطة من {shipments.length}</Pill>}
    >
      <div className="flex flex-wrap items-center gap-2">
        {carriers.map((c) =>
          canManageCarriers ? (
            <button
              key={c.id}
              type="button"
              onClick={() => toggleShippingCarrier(c.id)}
              className={`rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition ${
                c.enabled ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-zinc-500 line-through"
              }`}
            >
              {c.name} • {c.etaDays}
            </button>
          ) : (
            <span
              key={c.id}
              className={`rounded-full border px-3.5 py-1.5 text-[11px] font-bold ${
                c.enabled ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 bg-white/[0.02] text-zinc-500 line-through"
              }`}
            >
              {c.name} • {c.etaDays}
            </span>
          )
        )}
        {!canManageCarriers && (
          <span className="text-[10px] font-bold text-zinc-500">عقود الشركات والأسعار الأساسية تُدار من صاحب المنصة.</span>
        )}
      </div>

      <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
        <label className={LABEL}>
          اسم المستلم
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={FIELD} placeholder="محمد علي" />
        </label>
        <label className={LABEL}>
          المدينة
          <input value={city} onChange={(e) => setCity(e.target.value)} className={FIELD} placeholder="الإسكندرية" />
        </label>
        <label className={LABEL}>
          المنطقة
          <select value={zone} onChange={(e) => setZone(e.target.value as ShippingZone)} className={FIELD}>
            {SHIPPING_ZONES.map((z) => (
              <option key={z.key} value={z.key}>{z.label}</option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          الوزن (كجم)
          <input type="number" step="0.1" min="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          مبلغ COD (ج.م)
          <input type="number" min="0" value={cod} onChange={(e) => setCod(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          رقم الطلب (اختياري)
          <input value={orderId} onChange={(e) => setOrderId(e.target.value)} className={FIELD} placeholder="ORD-1042" />
        </label>
      </div>

      {quotes.length === 0 ? (
        <EmptyState icon="🚚" text="فعّل شركة شحن واحدة على الأقل لعرض عروض الأسعار." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[640px] text-right text-[11px]">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-bold">الشركة</th>
                <th className="px-3 py-2 font-bold">المدة</th>
                <th className="px-3 py-2 font-bold">أجرة الشحن</th>
                <th className="px-3 py-2 font-bold">رسوم COD</th>
                <th className="px-3 py-2 font-bold">الإجمالي</th>
                <th className="px-3 py-2 font-bold">إصدار البوليصة</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q, i) => (
                <tr key={q.carrier.id} className={`border-t border-white/5 ${i === 0 ? "bg-emerald-500/[0.05]" : ""}`}>
                  <td className="px-3 py-2 font-black text-white">
                    {q.carrier.name} {i === 0 && <Pill tone="emerald">الأوفر</Pill>}
                  </td>
                  <td className="px-3 py-2 text-zinc-400">{q.etaDays}</td>
                  <td className="px-3 py-2 font-mono text-zinc-300">{fmtNum(q.baseCost, 2)} ج.م</td>
                  <td className="px-3 py-2 font-mono text-zinc-400">{fmtNum(q.codFee, 2)} ج.م</td>
                  <td className="px-3 py-2 font-mono font-black text-emerald-300">{fmtNum(q.total, 2)} ج.م</td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className={SMALL_BTN}
                      onClick={() => {
                        const res = createShipment({
                          orderId,
                          carrierId: q.carrier.id,
                          customerName,
                          city,
                          zone,
                          weightKg: Number(weight) || 1,
                          codAmount: Number(cod) || 0,
                        });
                        setMsg({ ok: res.ok, text: res.message });
                      }}
                    >
                      إصدار AWB
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shipments.length === 0 ? (
        <EmptyState icon="📦" text="لم تُصدر أي بوالص شحن بعد." />
      ) : (
        <div className="space-y-2.5">
          {shipments.slice(0, 8).map((s) => {
            const st = SHIP_STATUS[s.status] || SHIP_STATUS.created;
            const lastEvent = s.trackingEvents[s.trackingEvents.length - 1];
            return (
              <div key={s.id} className="rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-xs font-black text-white" dir="ltr">{s.awb}</code>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <span className="text-[11px] font-black text-emerald-300">{fmtNum(s.shippingCost, 2)} ج.م</span>
                    </div>
                    <p className="text-[11px] text-zinc-300">
                      {s.customerName} • {s.city} • {s.carrierName}
                      {s.orderId ? ` • طلب ${s.orderId}` : ""} • {fmtNum(s.weightKg, 1)} كجم • COD {fmtNum(s.codAmount)} ج.م
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      آخر حدث: {lastEvent?.label} ({lastEvent?.location}) • {fmtDate(lastEvent?.atMs)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {s.status !== "delivered" && s.status !== "returned" && (
                      <>
                        <button
                          type="button"
                          className={SMALL_BTN}
                          onClick={() => {
                            const res = advanceShipment(s.id);
                            setMsg({ ok: res.ok, text: res.message });
                          }}
                        >
                          تقدّم بالحالة
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-amber-400/30 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/10"
                          onClick={() => { returnShipment(s.id); setMsg({ ok: true, text: `تم وسم الشحنة ${s.awb} كمرتجعة.` }); }}
                        >
                          إرجاع
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="rounded-lg border border-rose-400/25 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                      onClick={() => deleteShipment(s.id)}
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 17) Granular Staff Permissions ============================ */

export function GranularPermsPanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const matrix = getGranularMatrix();
  const groups = Array.from(new Set(GRANULAR_CAPABILITIES.map((c) => c.group)));

  return (
    <FeatureCard
      id="permissions"
      num={17}
      icon="🔐"
      title="إدارة صلاحيات الموظفين الدقيقة — Granular Staff Permissions"
      subtitle="مصفوفة صلاحيات دقيقة لكل دور (كاشير، مخزن، مبيعات، فني، مدير) تتحكم في الخصم والاسترداد والمخزون والبيانات الحساسة."
      badge={<Pill tone="emerald">{GRANULAR_CAPABILITIES.length} صلاحية × {GRANULAR_ROLES.length} أدوار</Pill>}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-zinc-400">
          اضغط على أي خلية لتفعيل/تعطيل الصلاحية. صلاحيات صاحب المشروع مقفلة دائمًا للأمان.
        </p>
        <button
          type="button"
          className={BTN_GHOST}
          onClick={() => { resetGranularMatrix(); setMsg({ ok: true, text: "تمت استعادة المصفوفة الافتراضية." }); }}
        >
          استعادة الافتراضي
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-white/10">
        <table className="w-full min-w-[760px] text-right text-[11px]">
          <thead>
            <tr className="bg-white/[0.04]">
              <th className="sticky start-0 z-10 bg-[#12141a] px-3 py-3 font-bold text-zinc-400">الصلاحية</th>
              {GRANULAR_ROLES.map((r) => (
                <th key={r.key} className="px-2 py-3 text-center font-bold text-zinc-300">
                  <span className="me-1">{r.icon}</span>{r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const caps = GRANULAR_CAPABILITIES.filter((c) => c.group === group);
              return (
                <React.Fragment key={group}>
                  <tr className="border-t border-white/10 bg-white/[0.02]">
                    <td colSpan={GRANULAR_ROLES.length + 1} className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                      {group}
                    </td>
                  </tr>
                  {caps.map((cap) => (
                    <tr key={cap.key} className="border-t border-white/5 hover:bg-white/[0.02]">
                      <td className="sticky start-0 z-10 bg-[#12141a] px-3 py-2">
                        <span className="block font-bold text-zinc-200">{cap.label}</span>
                        <code className="font-mono text-[9px] text-zinc-500" dir="ltr">{cap.key}</code>
                      </td>
                      {GRANULAR_ROLES.map((role) => {
                        const allowed = matrix[role.key][cap.key];
                        const locked = role.key === "owner";
                        return (
                          <td key={role.key} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              disabled={locked}
                              aria-label={`${cap.label} — ${role.label}`}
                              onClick={() => {
                                const res = setGranularPermission(role.key as GranularRole, cap.key as GranularCapability, !allowed);
                                setMsg({ ok: res.ok, text: res.message });
                              }}
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-black transition ${
                                allowed
                                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                                  : "border-white/10 bg-white/[0.03] text-zinc-600 hover:border-white/25"
                              } ${locked ? "cursor-not-allowed opacity-60" : ""}`}
                            >
                              {allowed ? "✓" : "—"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}

/* ============================ 18) Overage Billing & Auto-upgrade ============================ */

export function OveragePanel() {
  useSaasTick();
  const [msg, setMsg] = useState<Msg>(null);
  const cfg = getOverageConfig();
  const quote = computeOverageQuote();
  const history = getTierUpgradeHistory();

  const save = (patch: Parameters<typeof setOverageConfig>[0]) => {
    const res = setOverageConfig(patch);
    setMsg({ ok: res.ok, text: res.message });
  };

  return (
    <FeatureCard
      id="overage"
      num={18}
      icon="📈"
      title="الفوترة التلقائية للزيادة — Overage Billing & Auto-upgrade"
      subtitle="احتساب الاستهلاك الإضافي على حدود الشريحة أو الترقية التلقائية للشريحة الأعلى دون إيقاف متجر العميل."
      badge={
        quote.suggestedPlanId ? (
          <Pill tone="amber">مقترح ترقية إلى {quote.suggestedPlanName}</Pill>
        ) : (
          <Pill tone="emerald">الشريحة الحالية مناسبة للاستهلاك</Pill>
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="الشريحة الحالية" value={quote.tierName} hint={`${fmtNum(quote.basePrice)} ج.م / شهر`} tone="sky" />
        <Stat label="قيمة الزيادة" value={`${fmtNum(quote.overageTotal, 2)} ج.م`} hint={`${quote.lines.length} مورد متجاوز`} tone={quote.overageTotal > 0 ? "amber" : "zinc"} />
        <Stat label="إجمالي الفاتورة القادمة" value={`${fmtNum(quote.grandTotal, 2)} ج.م`} hint={`تاريخ الفوترة ${fmtDateShort(quote.nextInvoiceDateMs)}`} tone="emerald" />
        <Stat
          label="الترقية المقترحة"
          value={quote.suggestedPlanName || "—"}
          hint={quote.suggestedPlanPrice !== null ? `${fmtNum(quote.suggestedPlanPrice)} ج.م / شهر` : "لا توجد شريحة أعلى تغطي الاستهلاك"}
          tone={quote.suggestedPlanId ? "violet" : "zinc"}
        />
      </div>

      {quote.lines.length === 0 ? (
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.05] px-4 py-3 text-xs font-bold text-emerald-200">
          الاستهلاك الحالي داخل كل حدود الشريحة — لا توجد زيادات للفوترة.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[560px] text-right text-[11px]">
            <thead className="bg-white/[0.04] text-zinc-400">
              <tr>
                <th className="px-3 py-2 font-bold">المورد</th>
                <th className="px-3 py-2 font-bold">المستخدم / الحد</th>
                <th className="px-3 py-2 font-bold">وحدات الزيادة</th>
                <th className="px-3 py-2 font-bold">سعر الوحدة</th>
                <th className="px-3 py-2 font-bold">التكلفة</th>
              </tr>
            </thead>
            <tbody>
              {quote.lines.map((l) => (
                <tr key={l.key} className="border-t border-white/5">
                  <td className="px-3 py-2 font-bold text-zinc-200">{l.label}</td>
                  <td className="px-3 py-2 font-mono text-zinc-400">{fmtNum(l.used, 2)} / {fmtNum(l.limit)}</td>
                  <td className="px-3 py-2 font-mono font-bold text-amber-300">+{fmtNum(l.units, 2)}</td>
                  <td className="px-3 py-2 font-mono text-zinc-400">{fmtNum(l.unitPrice, 2)} ج.م</td>
                  <td className="px-3 py-2 font-mono font-black text-white">{fmtNum(l.total, 2)} ج.م</td>
                </tr>
              ))}
              <tr className="border-t border-white/10 bg-white/[0.03]">
                <td colSpan={4} className="px-3 py-2 text-left font-black text-zinc-300">الإجمالي (أساس + زيادة)</td>
                <td className="px-3 py-2 font-mono font-black text-emerald-300">{fmtNum(quote.grandTotal, 2)} ج.م</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/25 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => save({ autoUpgrade: !cfg.autoUpgrade })}
            className={`rounded-full border px-4 py-2 text-[11px] font-bold ${cfg.autoUpgrade ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-white/10 text-zinc-500"}`}
          >
            الترقية التلقائية: {cfg.autoUpgrade ? "مفعّلة" : "معطّلة"}
          </button>
          <button
            type="button"
            onClick={() => save({ hardCap: !cfg.hardCap })}
            className={`rounded-full border px-4 py-2 text-[11px] font-bold ${cfg.hardCap ? "border-amber-400/40 bg-amber-500/10 text-amber-200" : "border-white/10 text-zinc-500"}`}
          >
            حد صارم للإيقاف: {cfg.hardCap ? "مفعّل" : "معطّل"}
          </button>
          <button
            type="button"
            onClick={() => save({ billingCycle: cfg.billingCycle === "monthly" ? "annual" : "monthly" })}
            className="rounded-full border border-sky-400/40 bg-sky-500/10 px-4 py-2 text-[11px] font-bold text-sky-200"
          >
            دورة الفوترة: {cfg.billingCycle === "monthly" ? "شهرية" : "سنوية"}
          </button>
        </div>
        <button
          type="button"
          className={BTN}
          onClick={() => {
            const res = applyAutoUpgrade();
            setMsg({ ok: res.ok, text: res.message });
          }}
        >
          تطبيق الترقية التلقائية الآن
        </button>
      </div>

      {history.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold text-zinc-400">سجل الترقيات التلقائية</p>
          {history.slice(0, 5).map((h) => (
            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="font-bold text-zinc-200">{h.fromTier} ← {h.toTier} <span className="font-normal text-zinc-500">• {h.reason}</span></span>
              <span className="text-zinc-500">{fmtDate(h.atMs)}</span>
            </div>
          ))}
        </div>
      )}
      <MsgLine msg={msg} />
    </FeatureCard>
  );
}
