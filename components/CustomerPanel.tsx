"use client";

// مكوّنات العميل: نافذة الحساب (تسجيل/دخول/استعادة كلمة السر/المفضلة) + قسم تقييمات المنتج.
// كل الحفظ يتم عبر lib/customerAuth.ts (قابل للاستبدال بـ API + قاعدة بيانات لاحقًا بنفس التواقيع).

import React, { useEffect, useState } from "react";
import {
  Customer,
  CustomerReview,
  addReview,
  getCurrentCustomer,
  getFavoriteIds,
  getProductRating,
  getProductReviews,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  requestCustomerReset,
  toggleFavorite,
} from "@/lib/customerAuth";
import { DesignerTexts } from "@/lib/designerConfig";
import { Product } from "@/lib/storeStorage";

const FIELD =
  "mt-1 w-full rounded-xl border border-white/15 bg-[#0b0c10] px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400/60";
const LABEL = "block text-xs font-semibold text-zinc-400";
const BTN =
  "w-full rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-zinc-950 transition hover:bg-zinc-200 disabled:opacity-40";
const BTN_GHOST =
  "rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-zinc-300 transition hover:bg-white/10";

type Mode = "login" | "register" | "forgot" | "account";

/* ================================ نافذة الحساب ================================ */

export function CustomerPanel({
  texts,
  products,
  onClose,
  onCustomerChange,
  onSelectProduct,
}: {
  texts: DesignerTexts;
  products: Product[];
  onClose: () => void;
  onCustomerChange?: (customer: Customer | null) => void;
  onSelectProduct?: (product: Product) => void;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [resetContact, setResetContact] = useState("");
  const [resetMethod, setResetMethod] = useState<"phone" | "email">("phone");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = getCurrentCustomer();
      setCustomer(current);
      setFavorites(getFavoriteIds(current?.id ?? null));
      setMode(current ? "account" : "login");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const syncCustomer = (next: Customer | null) => {
    setCustomer(next);
    setFavorites(getFavoriteIds(next?.id ?? null));
    onCustomerChange?.(next);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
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
    setError("");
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
    setError("");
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
    setInfo("");
  };

  const handleRemoveFavorite = (productId: number) => {
    if (!customer) return;
    const res = toggleFavorite(customer.id, productId);
    setFavorites(res.ids);
  };

  const favoriteProducts = products.filter((p) => favorites.includes(p.id));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#12141a] p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">
            {mode === "login"
              ? texts.accountLoginTitle
              : mode === "register"
                ? texts.accountRegisterTitle
                : mode === "forgot"
                  ? texts.accountResetTitle
                  : `${texts.accountWelcomePrefix} ${customer?.name ?? ""}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-zinc-400 hover:text-white"
          >
            {texts.closeLabel}
          </button>
        </div>

        {error ? <p className="mb-3 text-xs text-red-400">{error}</p> : null}
        {info ? <p className="mb-3 text-xs text-emerald-400">{info}</p> : null}

        {/* تسجيل الدخول */}
        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className={LABEL}>{texts.accountPhoneLabel} / {texts.accountEmailLabel}</label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <div>
              <label className={LABEL}>{texts.accountPasswordLabel}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <button type="submit" className={BTN}>
              {texts.accountLoginButton}
            </button>
            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className="font-semibold text-emerald-400 hover:underline"
              >
                {texts.accountRegisterTitle}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError("");
                }}
                className="font-semibold text-zinc-400 hover:underline"
              >
                {texts.accountForgotLabel}
              </button>
            </div>
          </form>
        ) : null}

        {/* إنشاء حساب */}
        {mode === "register" ? (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className={LABEL}>{texts.accountNameLabel}</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={FIELD}
              />
            </div>
            <div>
              <label className={LABEL}>{texts.accountPhoneLabel}</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <div>
              <label className={LABEL}>{texts.accountEmailLabel}</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <div>
              <label className={LABEL}>{texts.accountPasswordLabel}</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <button type="submit" className={BTN}>
              {texts.accountRegisterButton}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className="w-full text-center text-xs font-semibold text-zinc-400 hover:underline"
            >
              {texts.accountLoginTitle}
            </button>
          </form>
        ) : null}

        {/* استعادة كلمة السر */}
        {mode === "forgot" ? (
          <form onSubmit={handleForgot} className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetMethod("phone")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  resetMethod === "phone"
                    ? "bg-emerald-500 text-black"
                    : "border border-white/15 text-zinc-300"
                }`}
              >
                {texts.accountPhoneLabel}
              </button>
              <button
                type="button"
                onClick={() => setResetMethod("email")}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  resetMethod === "email"
                    ? "bg-emerald-500 text-black"
                    : "border border-white/15 text-zinc-300"
                }`}
              >
                {texts.accountEmailLabel}
              </button>
            </div>
            <div>
              <label className={LABEL}>
                {resetMethod === "phone" ? texts.accountPhoneLabel : texts.accountEmailLabel}
              </label>
              <input
                type="text"
                value={resetContact}
                onChange={(e) => setResetContact(e.target.value)}
                className={FIELD}
                dir="ltr"
              />
            </div>
            <button type="submit" className={BTN}>
              {texts.accountResetButton}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
              }}
              className="w-full text-center text-xs font-semibold text-zinc-400 hover:underline"
            >
              {texts.accountLoginTitle}
            </button>
          </form>
        ) : null}

        {/* حسابي + المفضلة */}
        {mode === "account" && customer ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#0b0c10] p-4 text-sm">
              <p className="font-bold text-white">{customer.name}</p>
              <p className="mt-1 text-xs text-zinc-400" dir="ltr">
                {customer.phone}
                {customer.email ? ` · ${customer.email}` : ""}
              </p>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-extrabold text-white">{texts.favoritesTitle}</h3>
              {favoriteProducts.length === 0 ? (
                <p className="text-xs text-zinc-500">{texts.favoritesEmptyText}</p>
              ) : (
                <ul className="space-y-2">
                  {favoriteProducts.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0c10] p-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct?.(p);
                          onClose();
                        }}
                        className="min-w-0 flex-1 text-right"
                      >
                        <p className="truncate text-sm font-bold text-white">{p.name}</p>
                        <p className="text-xs text-zinc-400">{p.category}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFavorite(p.id)}
                        className="shrink-0 rounded-lg border border-rose-500/35 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/10"
                      >
                        {texts.removeFromFavoritesLabel}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button type="button" onClick={handleLogout} className={BTN_GHOST + " w-full"}>
              {texts.accountLogoutButton}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ================================ تقييمات المنتج ================================ */

export function ProductReviews({
  product,
  texts,
  customer,
}: {
  product: Product;
  texts: DesignerTexts;
  customer: Customer | null;
}) {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [thanks, setThanks] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setReviews(getProductReviews(product.id));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [product.id]);

  const summary = getProductRating(product.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) {
      setError("سجّل الدخول أولًا لإضافة تقييم.");
      return;
    }
    const res = addReview({
      productId: product.id,
      customerId: customer.id,
      customerName: customer.name,
      rating,
      comment,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setError("");
    setComment("");
    setRating(5);
    setThanks(true);
    setReviews(getProductReviews(product.id));
    window.setTimeout(() => setThanks(false), 2500);
  };

  return (
    <div className="border-t border-white/10 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-sm font-extrabold text-white">{texts.reviewsTitle}</h4>
        <span className="text-xs font-bold text-amber-400">
          {summary.count > 0 ? `★ ${summary.average.toFixed(1)} (${summary.count})` : "—"}
        </span>
      </div>

      {reviews.length === 0 ? (
        <p className="text-xs text-zinc-500">{texts.reviewEmptyText}</p>
      ) : (
        <ul className="mb-4 max-h-40 space-y-2 overflow-y-auto">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-xl border border-white/10 bg-[#0b0c10] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">{r.customerName}</span>
                <span className="text-xs text-amber-400">{"★".repeat(r.rating)}</span>
              </div>
              {r.comment ? (
                <p className="mt-1 text-xs text-zinc-300">{r.comment}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {customer ? (
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={`text-lg transition ${star <= rating ? "text-amber-400" : "text-zinc-600"}`}
                aria-label={`${texts.ratingLabel} ${star}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={texts.reviewPlaceholder}
            rows={2}
            maxLength={600}
            className={FIELD}
          />
          {error ? <p className="text-xs text-red-400">{error}</p> : null}
          {thanks ? <p className="text-xs text-emerald-400">{texts.reviewThanksText}</p> : null}
          <button type="submit" className={BTN}>
            {texts.reviewSubmitLabel}
          </button>
        </form>
      ) : (
        <p className="text-xs text-zinc-500">سجّل الدخول لإضافة تقييمك.</p>
      )}
    </div>
  );
}
