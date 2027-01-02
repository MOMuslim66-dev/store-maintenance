"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Customer,
  CustomerReview,
  addReview,
  changeCustomerPassword,
  getCurrentCustomer,
  getFavoriteIds,
  getProductRating,
  getProductReviews,
  loginCustomer,
  logoutCustomer,
  mergeGuestFavoritesToCustomer,
  registerCustomer,
  requestCustomerReset,
  toggleFavorite,
  updateCustomerProfile,
} from "@/lib/customerAuth";
import { DesignerTexts } from "@/lib/designerConfig";
import { Product, getEffectiveProductPrice } from "@/lib/storeStorage";
import {
  ORDERS_UPDATED_EVENT,
  OrderStatus,
  PaymentMethod,
  StoreOrder,
  getOrdersByCustomer,
  linkGuestOrdersToCustomer,
} from "@/lib/ordersStorage";
import { Language, getLanguageDir } from "@/lib/i18n";
import {
  getLoyaltyConfig,
  getLoyaltyMembers,
  getShipments,
  tierForLifetimePoints,
  type Shipment,
} from "@/lib/owner/saasGrowth";

// ألوان اللوحة تُمرَّر من استوديو التصميم عبر متغيرات CSS (مع قيم افتراضية).
const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[var(--cp-field-bg,#0b0c10)] px-3 py-2.5 text-sm text-[var(--cp-text,#fff)] outline-none focus:border-[var(--cp-accent,#34d399)]";
const LABEL = "block text-xs font-semibold text-[var(--cp-muted,#a1a1aa)]";
const BTN =
  "w-full rounded-xl bg-[var(--cp-btn-bg,#fff)] px-4 py-2.5 text-sm font-extrabold text-[var(--cp-btn-text,#09090b)] transition hover:brightness-95 disabled:opacity-40";
const BTN_GHOST =
  "rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-[var(--cp-text,#e4e4e7)] transition hover:bg-white/10";

export interface CustomerPanelTheme {
  surfaceColor?: string;
  textColor?: string;
  mutedTextColor?: string;
  accentColor?: string;
  buttonBgColor?: string;
  buttonTextColor?: string;
}

function PasswordInput({
  className = FIELD,
  wrapperClassName = "relative",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className={wrapperClassName}>
      <input {...props} type={show ? "text" : "password"} className={`${className} pe-10`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        title={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-[var(--cp-muted,#a1a1aa)] transition hover:text-[var(--cp-text,#fff)]"
      >
        {show ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.1A10.7 10.7 0 0112 5c5 0 9 4.5 10 7-0.4 1-1.2 2.2-2.3 3.2M6.2 6.7C4.2 8 2.7 9.8 2 12c1 2.5 5 7 10 7 1.7 0 3.3-0.5 4.7-1.3" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

type Mode = "login" | "register" | "forgot" | "account";
type AccountTab = "favorites" | "orders" | "settings";

// نصوص إضافية للوحة الحساب حسب اللغة (مع العربية كافتراضي).
const EXTRA_LABELS: Record<
  string,
  Partial<Record<Language, string>>
> = {
  favorites: { ar: "المفضلة", en: "Favorites", fr: "Favoris", de: "Favoriten", es: "Favoritos", tr: "Favoriler" },
  orders: { ar: "طلباتي", en: "My Orders", fr: "Mes commandes", de: "Meine Bestellungen", es: "Mis pedidos", tr: "Siparişlerim" },
  settings: { ar: "إعدادات الحساب", en: "Account Settings", fr: "Paramètres du compte", de: "Kontoeinstellungen", es: "Configuración de cuenta", tr: "Hesap Ayarları" },
  myAccount: { ar: "حسابي", en: "My Account", fr: "Mon compte", de: "Mein Konto", es: "Mi cuenta", tr: "Hesabım" },
  ordersEmpty: { ar: "لا توجد طلبات بعد.", en: "You have no orders yet.", fr: "Vous n'avez aucune commande pour le moment.", de: "Sie haben noch keine Bestellungen.", es: "Aún no tienes pedidos.", tr: "Henüz siparişiniz yok." },
  orderNo: { ar: "رقم الطلب", en: "Order No.", fr: "N° de commande", de: "Bestellnr.", es: "N.º de pedido", tr: "Sipariş No" },
  date: { ar: "التاريخ", en: "Date", fr: "Date", de: "Datum", es: "Fecha", tr: "Tarih" },
  payment: { ar: "طريقة الدفع", en: "Payment method", fr: "Mode de paiement", de: "Zahlungsmethode", es: "Método de pago", tr: "Ödeme yöntemi" },
  qty: { ar: "الكمية", en: "Qty", fr: "Qté", de: "Menge", es: "Cant.", tr: "Adet" },
  price: { ar: "السعر", en: "Price", fr: "Prix", de: "Preis", es: "Precio", tr: "Fiyat" },
  total: { ar: "الإجمالي", en: "Total", fr: "Total", de: "Gesamt", es: "Total", tr: "Toplam" },
  status: { ar: "الحالة", en: "Status", fr: "Statut", de: "Status", es: "Estado", tr: "Durum" },
  orderStatusNew: { ar: "جديد", en: "New", fr: "Nouvelle", de: "Neu", es: "Nuevo", tr: "Yeni" },
  orderStatusProcessing: { ar: "قيد التنفيذ", en: "Processing", fr: "En cours", de: "In Bearbeitung", es: "En proceso", tr: "Hazırlanıyor" },
  orderStatusCompleted: { ar: "مكتمل", en: "Completed", fr: "Terminée", de: "Abgeschlossen", es: "Completado", tr: "Tamamlandı" },
  orderStatusCancelled: { ar: "ملغي", en: "Cancelled", fr: "Annulée", de: "Storniert", es: "Cancelado", tr: "İptal edildi" },
  paymentCashOnDelivery: { ar: "الدفع عند الاستلام", en: "Cash on delivery", fr: "Paiement à la livraison", de: "Nachnahme", es: "Pago contra entrega", tr: "Kapıda ödeme" },
  paymentBankTransfer: { ar: "تحويل بنكي", en: "Bank transfer", fr: "Virement bancaire", de: "Banküberweisung", es: "Transferencia bancaria", tr: "Havale" },
  paymentVodafoneCash: { ar: "فودافون كاش", en: "Vodafone Cash", fr: "Vodafone Cash", de: "Vodafone Cash", es: "Vodafone Cash", tr: "Vodafone Cash" },
  paymentInstapay: { ar: "إنستاباي", en: "InstaPay", fr: "InstaPay", de: "InstaPay", es: "InstaPay", tr: "InstaPay" },
  paymentWhatsapp: { ar: "تأكيد عبر واتساب", en: "Confirm via WhatsApp", fr: "Confirmer via WhatsApp", de: "Per WhatsApp bestätigen", es: "Confirmar por WhatsApp", tr: "WhatsApp ile onayla" },
  profileTitle: { ar: "بيانات الحساب", en: "Profile Information", fr: "Informations du compte", de: "Kontoinformationen", es: "Información de la cuenta", tr: "Hesap Bilgileri" },
  save: { ar: "حفظ التعديلات", en: "Save changes", fr: "Enregistrer", de: "Speichern", es: "Guardar cambios", tr: "Değişiklikleri kaydet" },
  saved: { ar: "تم تحديث بيانات الحساب بنجاح.", en: "Profile updated successfully.", fr: "Profil mis à jour avec succès.", de: "Profil erfolgreich aktualisiert.", es: "Perfil actualizado correctamente.", tr: "Profil başarıyla güncellendi." },
  changePassword: { ar: "تغيير كلمة السر", en: "Change Password", fr: "Changer le mot de passe", de: "Passwort ändern", es: "Cambiar contraseña", tr: "Şifre Değiştir" },
  currentPassword: { ar: "كلمة السر الحالية", en: "Current password", fr: "Mot de passe actuel", de: "Aktuelles Passwort", es: "Contraseña actual", tr: "Mevcut şifre" },
  newPassword: { ar: "كلمة السر الجديدة", en: "New password", fr: "Nouveau mot de passe", de: "Neues Passwort", es: "Nueva contraseña", tr: "Yeni şifre" },
  confirmPassword: { ar: "تأكيد كلمة السر الجديدة", en: "Confirm new password", fr: "Confirmer le nouveau mot de passe", de: "Neues Passwort bestätigen", es: "Confirmar nueva contraseña", tr: "Yeni şifreyi onayla" },
  passwordChanged: { ar: "تم تغيير كلمة السر بنجاح.", en: "Password changed successfully.", fr: "Mot de passe modifié avec succès.", de: "Passwort erfolgreich geändert.", es: "Contraseña cambiada correctamente.", tr: "Şifre başarıyla değiştirildi." },
  passwordMismatch: { ar: "تأكيد كلمة السر غير مطابق.", en: "Password confirmation does not match.", fr: "La confirmation ne correspond pas.", de: "Die Passwortbestätigung stimmt nicht überein.", es: "La confirmación no coincide.", tr: "Şifre onayı eşleşmiyor." },
  loginToSeeOrders: { ar: "سجّل الدخول لعرض طلباتك السابقة.", en: "Sign in to view your orders.", fr: "Connectez-vous pour voir vos commandes.", de: "Melden Sie sich an, um Ihre Bestellungen zu sehen.", es: "Inicia sesión para ver tus pedidos.", tr: "Siparişlerinizi görmek için giriş yapın." },
  accountInfo: { ar: "بيانات الحساب", en: "Account info", fr: "Infos du compte", de: "Kontoinformationen", es: "Datos de la cuenta", tr: "Hesap bilgileri" },
  pointsBalance: { ar: "رصيد نقاط الولاء", en: "Loyalty points balance", fr: "Solde de points de fidélité", de: "Treuepunkte-Guthaben", es: "Saldo de puntos de fidelidad", tr: "Sadakat puan bakiyesi" },
  pointsUnit: { ar: "نقطة", en: "pts", fr: "pts", de: "Pkt.", es: "pts", tr: "puan" },
  tierLabel: { ar: "المستوى", en: "Tier", fr: "Niveau", de: "Stufe", es: "Nivel", tr: "Seviye" },
  shipments: { ar: "شحناتي", en: "My shipments", fr: "Mes expéditions", de: "Meine Sendungen", es: "Mis envíos", tr: "Kargolarım" },
  trackingNo: { ar: "رقم التتبع (AWB)", en: "Tracking No. (AWB)", fr: "N° de suivi (AWB)", de: "Sendungsnr. (AWB)", es: "N.º de seguimiento (AWB)", tr: "Takip No (AWB)" },
  carrier: { ar: "شركة الشحن", en: "Carrier", fr: "Transporteur", de: "Versanddienst", es: "Transportista", tr: "Kargo firması" },
  noShipments: { ar: "لا توجد شحنات مسجلة لطلباتك بعد.", en: "No shipments recorded for your orders yet.", fr: "Aucune expédition enregistrée pour vos commandes.", de: "Noch keine Sendungen für Ihre Bestellungen erfasst.", es: "Aún no hay envíos registrados para tus pedidos.", tr: "Siparişleriniz için henüz kargo kaydı yok." },
  shipmentCreated: { ar: "تم الإنشاء", en: "Created", fr: "Créée", de: "Erstellt", es: "Creado", tr: "Oluşturuldu" },
  shipmentPickedUp: { ar: "تم الاستلام", en: "Picked up", fr: "Collectée", de: "Abgeholt", es: "Recogido", tr: "Teslim alındı" },
  shipmentInTransit: { ar: "قيد التوصيل", en: "In transit", fr: "En transit", de: "Unterwegs", es: "En tránsito", tr: "Yolda" },
  shipmentDelivered: { ar: "تم التسليم", en: "Delivered", fr: "Livrée", de: "Zugestellt", es: "Entregado", tr: "Teslim edildi" },
  shipmentReturned: { ar: "مرتجعة", en: "Returned", fr: "Retournée", de: "Zurückgesandt", es: "Devuelto", tr: "İade edildi" },
  latestUpdate: { ar: "آخر تحديث", en: "Latest update", fr: "Dernière mise à jour", de: "Letzte Aktualisierung", es: "Última actualización", tr: "Son güncelleme" },
};

function shipmentStatusLabel(status: Shipment["status"], lang: Language): string {
  const map: Record<Shipment["status"], string> = {
    created: "shipmentCreated",
    picked_up: "shipmentPickedUp",
    in_transit: "shipmentInTransit",
    delivered: "shipmentDelivered",
    returned: "shipmentReturned",
  };
  return label(map[status], lang);
}

function label(key: string, lang: Language, fallback = ""): string {
  return EXTRA_LABELS[key]?.[lang] || EXTRA_LABELS[key]?.ar || fallback || key;
}

function paymentLabel(method: PaymentMethod, lang: Language): string {
  const map: Record<PaymentMethod, string> = {
    cash_on_delivery: "paymentCashOnDelivery",
    bank_transfer: "paymentBankTransfer",
    vodafone_cash: "paymentVodafoneCash",
    instapay: "paymentInstapay",
    whatsapp: "paymentWhatsapp",
  };
  return label(map[method], lang);
}

function statusLabel(status: OrderStatus, lang: Language): string {
  const map: Record<OrderStatus, string> = {
    new: "orderStatusNew",
    processing: "orderStatusProcessing",
    completed: "orderStatusCompleted",
    cancelled: "orderStatusCancelled",
  };
  return label(map[status], lang);
}

export function CustomerPanel({
  texts,
  products,
  onClose,
  onCustomerChange,
  onSelectProduct,
  onAddToCart,
  lang = "ar",
  theme,
}: {
  texts: DesignerTexts;
  products: Product[];
  onClose: () => void;
  onCustomerChange?: (customer: Customer | null) => void;
  onSelectProduct?: (product: Product) => void;
  onAddToCart?: (product: Product) => void;
  lang?: Language;
  theme?: CustomerPanelTheme;
}) {
  const dir = getLanguageDir(lang);
  const isRtl = dir === "rtl";
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [mode, setMode] = useState<Mode>("login");
  const [tab, setTab] = useState<AccountTab>("favorites");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  // (15) رصيد نقاط الولاء و(16) شحنات العميل — للعرض فقط من بيانات المتجر.
  const [loyalty, setLoyalty] = useState<{ enabled: boolean; points: number; tierName: string; tierColor: string }>({
    enabled: false,
    points: 0,
    tierName: "",
    tierColor: "#a1a1aa",
  });
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  // تسجيل الدخول / التسجيل
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [resetContact, setResetContact] = useState("");
  const [resetMethod, setResetMethod] = useState<"phone" | "email">("phone");

  // إعدادات الحساب
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOrders = (customerId: string | null) => {
    setOrders(getOrdersByCustomer(customerId));
  };

  const loadLoyaltyAndShipments = (customerId: string | null) => {
    const cfg = getLoyaltyConfig();
    const member = customerId ? getLoyaltyMembers().find((m) => m.customerId === customerId) : undefined;
    const tier = tierForLifetimePoints(member?.lifetimePoints || 0);
    setLoyalty({
      enabled: cfg.enabled,
      points: cfg.enabled ? member?.points || 0 : 0,
      tierName: tier.name,
      tierColor: tier.color,
    });
    setShipments(getShipments());
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = getCurrentCustomer();
      if (current) {
        linkGuestOrdersToCustomer(current);
        mergeGuestFavoritesToCustomer(current.id);
      }
      setCustomer(current);
      setFavorites(getFavoriteIds(current?.id ?? null));
      loadOrders(current?.id ?? null);
      loadLoyaltyAndShipments(current?.id ?? null);
      if (current) {
        setEditName(current.name);
        setEditPhone(current.phone);
        setEditEmail(current.email || "");
      }
      setMode(current ? "account" : "login");
    }, 0);

    const onOrders = () => {
      const current = getCurrentCustomer();
      loadOrders(current?.id ?? null);
    };
    const onData = () => {
      const current = getCurrentCustomer();
      loadLoyaltyAndShipments(current?.id ?? null);
      loadOrders(current?.id ?? null);
    };
    window.addEventListener(ORDERS_UPDATED_EVENT, onOrders);
    window.addEventListener("owner-saas-updated", onData);
    window.addEventListener("storage", onData);

    // إغلاق بزر Escape
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(ORDERS_UPDATED_EVENT, onOrders);
      window.removeEventListener("owner-saas-updated", onData);
      window.removeEventListener("storage", onData);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const syncCustomer = (next: Customer | null) => {
    if (next) {
      linkGuestOrdersToCustomer(next);
      mergeGuestFavoritesToCustomer(next.id);
    }
    setCustomer(next);
    setFavorites(getFavoriteIds(next?.id ?? null));
    loadOrders(next?.id ?? null);
    loadLoyaltyAndShipments(next?.id ?? null);
    if (next) {
      setEditName(next.name);
      setEditPhone(next.phone);
      setEditEmail(next.email || "");
    }
    onCustomerChange?.(next);
  };

  const clearMessages = () => {
    setError("");
    setInfo("");
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setProfileMsg(null);
    setPassMsg(null);
    const res = loginCustomer(identifier, password);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    syncCustomer(res.customer ?? getCurrentCustomer());
    setMode("account");
    setPassword("");
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    const res = registerCustomer({ name, phone, email, password });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    syncCustomer(res.customer ?? getCurrentCustomer());
    setMode("account");
    setPassword("");
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    const res = requestCustomerReset({ contact: resetContact, method: resetMethod });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setInfo(texts.accountResetDoneText);
    setResetContact("");
  };

  const handleLogout = () => {
    logoutCustomer();
    syncCustomer(null);
    setMode("login");
    setTab("favorites");
    setProfileMsg(null);
    setPassMsg(null);
    clearMessages();
  };

  const handleRemoveFavorite = (productId: number) => {
    if (!customer) return;
    const res = toggleFavorite(customer.id, productId);
    setFavorites(res.ids);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    setProfileMsg(null);
    const res = updateCustomerProfile(customer.id, {
      name: editName,
      phone: editPhone,
      email: editEmail,
    });
    if (!res.ok) {
      setProfileMsg({ ok: false, text: res.message });
      return;
    }
    if (res.customer) {
      setCustomer(res.customer);
      setEditName(res.customer.name);
      setEditPhone(res.customer.phone);
      setEditEmail(res.customer.email || "");
      onCustomerChange?.(res.customer);
    }
    setProfileMsg({ ok: true, text: label("saved", lang) });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    setPassMsg(null);
    if (newPassword !== confirmPassword) {
      setPassMsg({ ok: false, text: label("passwordMismatch", lang) });
      return;
    }
    const res = changeCustomerPassword(customer.id, oldPassword, newPassword);
    if (!res.ok) {
      setPassMsg({ ok: false, text: res.message });
      return;
    }
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPassMsg({ ok: true, text: label("passwordChanged", lang) });
  };

  const favoriteProducts = useMemo(
    () => products.filter((p) => favorites.includes(p.id)),
    [products, favorites]
  );

  const shipmentsForOrder = (order: StoreOrder) =>
    shipments.filter((s) => s.orderId === order.id || s.orderId === order.orderNumber);
  const linkedShipmentIds = new Set(orders.flatMap((o) => shipmentsForOrder(o).map((s) => s.id)));
  const otherShipments = shipments.filter(
    (s) =>
      !linkedShipmentIds.has(s.id) &&
      customer &&
      s.customerName.trim() !== "" &&
      s.customerName.trim() === customer.name.trim()
  );

  const renderShipmentCard = (sh: Shipment) => (
    <div
      key={sh.id}
      className="space-y-2 rounded-xl border border-sky-400/25 bg-sky-500/[0.06] p-3 text-[11px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sky-200">{sh.carrierName}</span>
        <span className="rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-bold text-sky-200">
          {shipmentStatusLabel(sh.status, lang)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="text-zinc-500">{label("trackingNo", lang)}</p>
          <p className="font-mono font-bold text-zinc-100" dir="ltr">
            {sh.awb}
          </p>
        </div>
        <div>
          <p className="text-zinc-500">{label("carrier", lang)}</p>
          <p className="font-semibold text-zinc-200">{sh.carrierName}</p>
        </div>
      </div>
      {sh.trackingEvents.length > 0 && (
        <div className="border-t border-white/10 pt-2">
          <p className="text-zinc-400">
            {label("latestUpdate", lang)}:{" "}
            <span className="font-semibold text-zinc-100">
              {sh.trackingEvents[sh.trackingEvents.length - 1].label}
            </span>
          </p>
          <ul className="mt-1 space-y-0.5">
            {sh.trackingEvents
              .slice(-3)
              .reverse()
              .map((ev, idx) => (
                <li key={`${sh.id}-ev-${idx}`} className="text-zinc-500">
                  • {ev.label} — {ev.location}
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );

  const title =
    mode === "login"
      ? texts.accountLoginTitle
      : mode === "register"
        ? texts.accountRegisterTitle
        : mode === "forgot"
          ? texts.accountResetTitle
          : `${texts.accountWelcomePrefix} ${customer?.name ?? ""}`;

  const tabButton = (key: AccountTab, text: string, count?: number) => (
    <button
      key={key}
      type="button"
      onClick={() => setTab(key)}
      className={`flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition ${
        tab === key
          ? "bg-white text-zinc-950"
          : "border border-white/15 bg-white/[0.04] text-zinc-300 hover:bg-white/10"
      }`}
    >
      {text}
      {typeof count === "number" && count > 0 ? (
        <span
          className={`rounded-full px-1.5 text-[10px] font-black ${
            tab === key ? "bg-zinc-950/10 text-zinc-950" : "bg-white/10 text-white"
          }`}
        >
          {count}
        </span>
      ) : null}
    </button>
  );

  return (
    <div
      dir={dir}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={label("myAccount", lang)}
        style={
          {
            "--cp-surface": theme?.surfaceColor || "#0b0c10",
            "--cp-card": theme?.surfaceColor || "#12141a",
            "--cp-field-bg": theme?.surfaceColor || "#0b0c10",
            "--cp-text": theme?.textColor || "#ffffff",
            "--cp-muted": theme?.mutedTextColor || "#a1a1aa",
            "--cp-accent": theme?.accentColor || "#34d399",
            "--cp-btn-bg": theme?.buttonBgColor || "#ffffff",
            "--cp-btn-text": theme?.buttonTextColor || "#09090b",
            backgroundColor: theme?.surfaceColor || "#0b0c10",
            color: theme?.textColor || "#ffffff",
          } as React.CSSProperties
        }
        className={`absolute inset-y-0 flex w-full max-w-md flex-col overflow-y-auto border-white/10 shadow-2xl ${
          isRtl ? "left-0 border-r" : "right-0 border-l"
        }`}
      >
        {/* رأس اللوحة */}
        <div
          style={{ backgroundColor: theme?.surfaceColor || "#0b0c10" }}
          className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 px-6 py-5 backdrop-blur"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-widest text-[var(--cp-accent,#34d399)] uppercase">
              {label("myAccount", lang)}
            </p>
            <h2 className="truncate text-lg font-extrabold text-[var(--cp-text,#fff)]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={texts.closeLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-lg font-bold text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>

        <div className="space-y-5 p-6">
          {error ? (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
              {error}
            </p>
          ) : null}
          {info ? (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
              {info}
            </p>
          ) : null}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className={LABEL}>{texts.accountIdentifierLabel}</label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={FIELD}
                  required
                />
              </div>
              <div>
                <label className={LABEL}>{texts.accountPasswordLabel}</label>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className={BTN}>
                {texts.accountLoginSubmit}
              </button>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-zinc-400">
                <button type="button" onClick={() => setMode("register")} className="hover:text-white">
                  {texts.accountGoRegister}
                </button>
                <button type="button" onClick={() => setMode("forgot")} className="hover:text-white">
                  {texts.accountGoForgot}
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className={LABEL}>{texts.accountNameLabel}</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className={FIELD} required />
              </div>
              <div>
                <label className={LABEL}>{texts.accountPhoneLabel}</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={FIELD} required />
              </div>
              <div>
                <label className={LABEL}>{texts.accountEmailLabel}</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
              </div>
              <div>
                <label className={LABEL}>{texts.accountPasswordLabel}</label>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className={BTN}>
                {texts.accountRegisterSubmit}
              </button>
              <button type="button" onClick={() => setMode("login")} className={`${BTN_GHOST} w-full`}>
                {texts.accountGoLogin}
              </button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetMethod("phone")}
                  className={`flex-1 ${resetMethod === "phone" ? BTN : BTN_GHOST}`}
                >
                  {texts.accountPhoneLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setResetMethod("email")}
                  className={`flex-1 ${resetMethod === "email" ? BTN : BTN_GHOST}`}
                >
                  {texts.accountEmailLabel}
                </button>
              </div>
              <input
                value={resetContact}
                onChange={(e) => setResetContact(e.target.value)}
                className={FIELD}
                required
              />
              <button type="submit" className={BTN}>
                {texts.accountResetSubmit}
              </button>
              <button type="button" onClick={() => setMode("login")} className={`${BTN_GHOST} w-full`}>
                {texts.accountGoLogin}
              </button>
            </form>
          )}

          {mode === "account" && customer && (
            <>
              {/* التبويبات */}
              <div className="grid grid-cols-3 gap-2">
                {tabButton("favorites", label("favorites", lang), favoriteProducts.length)}
                {tabButton("orders", label("orders", lang), orders.length)}
                {tabButton("settings", label("settings", lang))}
              </div>

              {/* المفضلة */}
              {tab === "favorites" && (
                <section className="space-y-3">
                  <h3 className="text-sm font-extrabold text-white">{texts.favoritesTitle}</h3>
                  {favoriteProducts.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-zinc-400">
                      {texts.favoritesEmptyText}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {favoriteProducts.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[var(--cp-card,#12141a)] p-3 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectProduct?.(p);
                              onClose();
                            }}
                            className="min-w-0 flex-1 text-start"
                          >
                            <span className="block truncate text-sm font-bold text-white hover:underline">
                              {p.name}
                            </span>
                            <span className="mt-0.5 block text-zinc-400">
                              {getEffectiveProductPrice(p)} {texts.priceCurrency}
                            </span>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {onAddToCart ? (
                              <button
                                type="button"
                                onClick={() => onAddToCart(p)}
                                disabled={typeof p.quantity === "number" && p.quantity <= 0}
                                className="rounded-full border border-emerald-500/35 px-2.5 py-1 font-bold text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-40"
                              >
                                {texts.addToCartLabel}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => handleRemoveFavorite(p.id)}
                              className="rounded-full border border-rose-500/35 px-3 py-1 font-bold text-rose-300 transition hover:bg-rose-500/10"
                            >
                              {texts.removeLabel}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* طلباتي */}
              {tab === "orders" && (
                <section className="space-y-3">
                  <h3 className="text-sm font-extrabold text-white">{label("orders", lang)}</h3>
                  {loyalty.enabled && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3.5 py-2.5 text-[11px]">
                      <span className="text-zinc-400">{label("pointsBalance", lang)}</span>
                      <span className="font-bold text-zinc-200">
                        <span className="font-mono text-sm font-black text-emerald-300">
                          {loyalty.points}
                        </span>{" "}
                        {label("pointsUnit", lang)}
                        <span className="mx-1.5 text-zinc-600">•</span>
                        <span className="text-zinc-400">{label("tierLabel", lang)}: </span>
                        <span style={{ color: loyalty.tierColor }}>{loyalty.tierName}</span>
                      </span>
                    </div>
                  )}
                  {orders.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-zinc-400">
                      {label("ordersEmpty", lang)}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {orders.map((order) => (
                        <article
                          key={order.id}
                          className="space-y-3 rounded-2xl border border-white/10 bg-[var(--cp-card,#12141a)] p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-3">
                            <div>
                              <p className="text-[11px] text-zinc-500">{label("orderNo", lang)}</p>
                              <p className="font-mono text-sm font-extrabold text-white" dir="ltr">
                                {order.orderNumber}
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                                order.status === "cancelled"
                                  ? "bg-rose-500/15 text-rose-300"
                                  : order.status === "completed"
                                    ? "bg-emerald-500/15 text-emerald-300"
                                    : order.status === "processing"
                                      ? "bg-sky-500/15 text-sky-300"
                                      : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {statusLabel(order.status, lang)}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div>
                              <p className="text-zinc-500">{label("date", lang)}</p>
                              <p className="font-semibold text-zinc-200">{order.createdAt}</p>
                            </div>
                            <div>
                              <p className="text-zinc-500">{label("payment", lang)}</p>
                              <p className="font-semibold text-zinc-200">
                                {paymentLabel(order.paymentMethod, lang)}
                              </p>
                            </div>
                          </div>

                          <ul className="space-y-1.5 border-t border-white/10 pt-3">
                            {order.items.map((item, idx) => (
                              <li
                                key={`${order.id}-${item.productId}-${idx}`}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="min-w-0 flex-1 truncate text-zinc-200">
                                  {item.name}
                                  <span className="text-zinc-500">
                                    {" "}
                                    × {item.qty}
                                  </span>
                                </span>
                                <span className="shrink-0 font-bold text-zinc-100">
                                  {item.lineTotal} {order.currency}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {shipmentsForOrder(order).length > 0 && (
                            <div className="space-y-2 border-t border-white/10 pt-3">
                              {shipmentsForOrder(order).map(renderShipmentCard)}
                            </div>
                          )}

                          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm font-extrabold text-white">
                            <span>{label("total", lang)}</span>
                            <span>
                              {order.total} {order.currency}
                            </span>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}

                  {otherShipments.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-extrabold text-white">{label("shipments", lang)}</h3>
                      {otherShipments.map(renderShipmentCard)}
                    </div>
                  )}
                </section>
              )}

              {/* إعدادات الحساب */}
              {tab === "settings" && (
                <section className="space-y-5">
                  <form
                    onSubmit={handleSaveProfile}
                    className="space-y-3 rounded-2xl border border-white/10 bg-[var(--cp-card,#12141a)] p-4"
                  >
                    <h3 className="text-sm font-extrabold text-white">{label("profileTitle", lang)}</h3>
                    <div>
                      <label className={LABEL}>{texts.accountNameLabel}</label>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className={FIELD}
                        required
                      />
                    </div>
                    <div>
                      <label className={LABEL}>{texts.accountPhoneLabel}</label>
                      <input
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className={FIELD}
                        required
                      />
                    </div>
                    <div>
                      <label className={LABEL}>{texts.accountEmailLabel}</label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        className={FIELD}
                      />
                    </div>
                    {profileMsg ? (
                      <p
                        className={`text-xs font-semibold ${
                          profileMsg.ok ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {profileMsg.text}
                      </p>
                    ) : null}
                    <button type="submit" className={BTN}>
                      {label("save", lang)}
                    </button>
                  </form>

                  <form
                    onSubmit={handleChangePassword}
                    className="space-y-3 rounded-2xl border border-white/10 bg-[var(--cp-card,#12141a)] p-4"
                  >
                    <h3 className="text-sm font-extrabold text-white">{label("changePassword", lang)}</h3>
                    <div>
                      <label className={LABEL}>{label("currentPassword", lang)}</label>
                      <PasswordInput
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className={LABEL}>{label("newPassword", lang)}</label>
                      <PasswordInput
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        minLength={6}
                        required
                      />
                    </div>
                    <div>
                      <label className={LABEL}>{label("confirmPassword", lang)}</label>
                      <PasswordInput
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        minLength={6}
                        required
                      />
                    </div>
                    {passMsg ? (
                      <p
                        className={`text-xs font-semibold ${
                          passMsg.ok ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {passMsg.text}
                      </p>
                    ) : null}
                    <button type="submit" className={BTN}>
                      {label("changePassword", lang)}
                    </button>
                  </form>
                </section>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-xl border border-rose-500/35 px-4 py-2.5 text-sm font-bold text-rose-300 transition hover:bg-rose-500/10"
              >
                {texts.accountLogoutLabel}
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

export function ProductReviewsSection({
  productId,
  texts,
  customer,
  onRequireLogin,
}: {
  productId: number;
  texts: DesignerTexts;
  customer: Customer | null;
  onRequireLogin: () => void;
}) {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const sync = () => setReviews(getProductReviews(productId));
    sync();
    window.addEventListener("reviews-updated", sync);
    return () => window.removeEventListener("reviews-updated", sync);
  }, [productId]);

  const summary = getProductRating(productId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) {
      onRequireLogin();
      return;
    }
    const res = addReview({
      productId,
      customerId: customer.id,
      customerName: customer.name,
      rating,
      comment,
    });
    setMsg(res.ok ? texts.reviewThanksText : res.message);
    if (res.ok) setComment("");
  };

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[var(--cp-card,#12141a)] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">{texts.reviewsTitle}</h3>
        <span className="text-xs text-amber-300">
          {summary.count > 0 ? `${summary.average} / 5 (${summary.count})` : texts.reviewEmptyText}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400">{texts.ratingLabel}:</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              className={`rounded-lg px-2 py-1 text-xs font-bold ${
                rating >= n ? "bg-amber-400 text-black" : "bg-white/10 text-zinc-400"
              }`}
            >
              {n}★
            </button>
          ))}
        </div>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={texts.reviewPlaceholder}
          className={FIELD}
          rows={2}
        />
        {msg ? <p className="text-xs text-emerald-400">{msg}</p> : null}
        <button type="submit" className={BTN}>
          {texts.reviewSubmitLabel}
        </button>
      </form>

      <div className="space-y-2">
        {reviews.map((r) => (
          <div key={r.id} className="rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">{r.customerName}</span>
              <span className="text-amber-300">{r.rating}★</span>
            </div>
            {r.comment ? <p className="mt-1 text-zinc-300">{r.comment}</p> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
