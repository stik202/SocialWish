"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE, Wishlist, apiRequest, formatMoney, getToken } from "@/lib/api";

type GuestMode = { itemId: string; action: "reserve" | "contribute" } | null;
type ContribMode = { itemId: string; mode: "choose" | "partial" } | null;

export default function PublicWishlistPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [wishlist, setWishlist] = useState<Wishlist | null>(null);
  const [guestMode, setGuestMode] = useState<GuestMode>(null);
  const [guestName, setGuestName] = useState("");
  const [amountMap, setAmountMap] = useState<Record<string, number>>({});
  const [contribMode, setContribMode] = useState<ContribMode>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<"ru" | "en">("ru");
  const isAuthed = !!getToken();
  const t = {
    ru: {
      loading: "Загрузка...",
      notFound: "Вишлист не найден",
      signInHint: "Чтобы резервировать мгновенно, войдите. Также можно продолжить как гость.",
      completed: "Вишлист завершен",
      noItems: "Пока нет подарков",
      collected: "Собрано",
      of: "из",
      reserved: "Уже зарезервировано",
      available: "Доступно для резерва",
      openProduct: "Открыть товар",
      payFull: "Оплатить полностью",
      payPart: "Оплатить частично",
      amount: "Сумма (RUB)",
      confirmPart: "Подтвердить частичную оплату",
      cancel: "Отмена",
      contribute: "Скинуться",
      reserve: "Зарезервировать",
      signIn: "Войти / Регистрация",
      yourName: "Ваше имя",
      reserveGuest: "Зарезервировать как гость",
      payFullGuest: "Оплатить полностью как гость",
      continueGuest: "Зарезервировать без авторизации"
    },
    en: {
      loading: "Loading...",
      notFound: "Wishlist not found",
      signInHint: "To reserve instantly, sign in. You can also continue as guest.",
      completed: "Wishlist completed",
      noItems: "No items yet",
      collected: "Collected",
      of: "of",
      reserved: "Already reserved",
      available: "Available for reserve",
      openProduct: "Open product",
      payFull: "Pay full",
      payPart: "Pay partially",
      amount: "Your amount (RUB)",
      confirmPart: "Confirm partial payment",
      cancel: "Cancel",
      contribute: "Contribute",
      reserve: "Reserve",
      signIn: "Sign in / Register",
      yourName: "Your name",
      reserveGuest: "Reserve as guest",
      payFullGuest: "Pay full as guest",
      continueGuest: "Continue as guest"
    }
  }[lang];

  function centsFromRub(value: number): number {
    return Math.max(0, Math.round(value * 100));
  }

  async function load() {
    const data = await apiRequest<Wishlist>(`/public/w/${slug}`, {}, isAuthed);
    setWishlist(data);
  }

  useEffect(() => {
    const savedLang = localStorage.getItem("socialwish_lang");
    if (savedLang === "ru" || savedLang === "en") setLang(savedLang);
    load()
      .catch((e) => setError((e as Error).message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    if (!wishlist) return;
    const ws = new WebSocket(`${API_BASE.replace("http", "ws")}/ws/w/${wishlist.public_slug}`);
    ws.onmessage = () => {
      load().catch(() => null);
    };
    return () => ws.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishlist?.public_slug]);

  async function reserve(itemId: string, asGuest = false) {
    try {
      setError("");
      await apiRequest(
        `/public/w/${slug}/items/${itemId}/reserve`,
        {
          method: "POST",
          body: JSON.stringify({
            guest_name: asGuest ? guestName : undefined
          })
        },
        isAuthed
      );
      setGuestMode(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function contribute(itemId: string, asGuest = false, amountCentsOverride?: number) {
    try {
      setError("");
      await apiRequest(
        `/public/w/${slug}/items/${itemId}/contribute`,
        {
          method: "POST",
          body: JSON.stringify({
            amount_cents: amountCentsOverride ?? centsFromRub(amountMap[itemId] || 0),
            guest_name: asGuest ? guestName : undefined
          })
        },
        isAuthed
      );
      setGuestMode(null);
      setContribMode(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <main className="container">{t.loading}</main>;
  if (!wishlist) return <main className="container">{t.notFound}</main>;

  return (
    <main className="container stack">
      <section className="glass panel">
        <h1 style={{ marginBottom: 0 }}>{wishlist.title}</h1>
        <p className="muted">
          {wishlist.occasion}
          {wishlist.description ? ` - ${wishlist.description}` : ""}
        </p>
        {!wishlist.owner_view && !isAuthed && (
          <p className="muted" style={{ marginBottom: 0 }}>
            {t.signInHint}
          </p>
        )}
        {wishlist.is_locked && (
          <p className="chip" style={{ marginTop: 8 }}>
            {t.completed}
          </p>
        )}
      </section>

      <section className="item-grid">
        {wishlist.items.length === 0 && (
          <article className="glass panel">
            <h3 style={{ marginTop: 0 }}>{t.noItems}</h3>
          </article>
        )}
        {wishlist.items.map((item) => {
          const guestForThisItem = guestMode?.itemId === item.id;
          const contribForThisItem = contribMode?.itemId === item.id;
          const remainingCents = Math.max(0, item.price_cents - item.contributed_cents);
          return (
            <article key={item.id} className="glass panel">
              {item.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image_url} alt={item.title} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 14 }} />
              )}
              <h3>{item.title}</h3>
              <p style={{ margin: "8px 0" }}>{formatMoney(item.price_cents, item.currency)}</p>
              {item.allow_group_gift ? (
                <>
                  <div className="progress">
                    <div style={{ width: `${item.progress_percent}%` }} />
                  </div>
                  <p className="muted">
                    {t.collected}: {formatMoney(item.contributed_cents, item.currency)} {t.of} {formatMoney(item.price_cents, item.currency)}
                  </p>
                </>
              ) : (
                <p className="muted">{item.is_reserved ? t.reserved : t.available}</p>
              )}
              {!!item.product_url && (
                <a href={item.product_url} target="_blank" rel="noreferrer" className="muted">
                  {t.openProduct}
                </a>
              )}

              {!wishlist.owner_view && !wishlist.is_locked && (
                <div className="stack" style={{ marginTop: 8 }}>
                  {isAuthed ? (
                    item.allow_group_gift ? (
                      contribForThisItem ? (
                        <div className="stack">
                              {contribMode?.mode === "choose" && (
                                <>
                                  <button onClick={() => contribute(item.id, false, remainingCents)}>{t.payFull}</button>
                                  <button className="secondary" onClick={() => setContribMode({ itemId: item.id, mode: "partial" })}>
                                    {t.payPart}
                                  </button>
                                </>
                              )}
                              {contribMode?.mode === "partial" && (
                                <>
                                  <label>{t.amount}</label>
                                  <input
                                    type="number"
                                    value={amountMap[item.id] || ""}
                                    onChange={(e) => setAmountMap((s) => ({ ...s, [item.id]: Number(e.target.value) || 0 }))}
                                  />
                                  <button onClick={() => contribute(item.id)}>{t.confirmPart}</button>
                                </>
                              )}
                              <button className="ghost" onClick={() => setContribMode(null)}>
                                {t.cancel}
                              </button>
                            </div>
                          ) : (
                            <button onClick={() => setContribMode({ itemId: item.id, mode: "choose" })}>{t.contribute}</button>
                          )
                        ) : (
                          !item.is_reserved && <button onClick={() => reserve(item.id)}>{t.reserve}</button>
                        )
                      ) : (
                        <>
                          <Link href={`/login?next=/w/${slug}`} className="button">
                            {t.signIn}
                          </Link>
                          {guestForThisItem ? (
                            <>
                              <label>{t.yourName}</label>
                              <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder={t.yourName} />
                              {guestMode?.action === "reserve" ? (
                                <button onClick={() => reserve(item.id, true)}>{t.reserveGuest}</button>
                              ) : (
                                <div className="stack">
                                  {contribForThisItem && contribMode?.mode === "partial" ? (
                                    <>
                                      <label>{t.amount}</label>
                                      <input
                                        type="number"
                                        value={amountMap[item.id] || ""}
                                        onChange={(e) => setAmountMap((s) => ({ ...s, [item.id]: Number(e.target.value) || 0 }))}
                                      />
                                      <button onClick={() => contribute(item.id, true)}>{t.confirmPart}</button>
                                    </>
                                  ) : (
                                    <>
                                      <button onClick={() => contribute(item.id, true, remainingCents)}>{t.payFullGuest}</button>
                                      <button className="secondary" onClick={() => setContribMode({ itemId: item.id, mode: "partial" })}>
                                        {t.payPart}
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                              <button className="ghost" onClick={() => setGuestMode(null)}>
                                {t.cancel}
                              </button>
                            </>
                          ) : (
                            <button
                              className="secondary"
                              onClick={() => setGuestMode({ itemId: item.id, action: item.allow_group_gift ? "contribute" : "reserve" })}
                            >
                              {t.continueGuest}
                            </button>
                          )}
                        </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {error && <p className="error">{error}</p>}
    </main>
  );
}
