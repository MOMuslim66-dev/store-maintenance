"use client";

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

        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-3">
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
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={FIELD}
                required
              />
            </div>
            <button type="submit" className={BTN}>
              {texts.accountLoginSubmit}
            </button>
            <div className="flex items-center justify-between pt-2 text-xs text-zinc-400">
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
          <form onSubmit={handleRegister} className="space-y-3">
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
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={FIELD}
                required
              />
            </div>
            <button type="submit" className={BTN}>
              {texts.accountRegisterSubmit}
            </button>
            <button type="button" onClick={() => setMode("login")} className={BTN_GHOST}>
              {texts.accountGoLogin}
            </button>
          </form>
        )}

        {mode === "forgot" && (
          <form onSubmit={handleForgot} className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setResetMethod("phone")}
                className={resetMethod === "phone" ? BTN : BTN_GHOST}
              >
                {texts.accountPhoneLabel}
              </button>
              <button
                type="button"
                onClick={() => setResetMethod("email")}
                className={resetMethod === "email" ? BTN : BTN_GHOST}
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
            <button type="button" onClick={() => setMode("login")} className={BTN_GHOST}>
              {texts.accountGoLogin}
            </button>
          </form>
        )}

        {mode === "account" && customer && (
          <div className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-300">
              <p>{customer.phone}</p>
              {customer.email ? <p className="text-zinc-400">{customer.email}</p> : null}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold text-white">{texts.favoritesTitle}</h3>
              {favoriteProducts.length === 0 ? (
                <p className="text-xs text-zinc-400">{texts.favoritesEmptyText}</p>
              ) : (
                <div className="space-y-2">
                  {favoriteProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProduct?.(p);
                          onClose();
                        }}
                        className="text-right font-semibold text-white hover:underline"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFavorite(p.id)}
                        className="text-rose-400 hover:underline"
                      >
                        {texts.removeLabel}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button type="button" onClick={handleLogout} className={BTN_GHOST}>
              {texts.accountLogoutLabel}
            </button>
          </div>
        )}
      </div>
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
    <div className="space-y-3 rounded-2xl border border-white/10 bg-[#12141a] p-4">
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
