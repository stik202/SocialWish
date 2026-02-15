"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  API_BASE,
  MyActivity,
  UserProfile,
  Wishlist,
  WishlistItem,
  apiRequest,
  formatMoney,
  getToken,
  setToken
} from "@/lib/api";
import { applyTheme, THEMES, ThemeKey } from "@/lib/theme";

type Tab = "wishlist" | "activity" | "profile";
type Lang = "ru" | "en";

type WishlistSummary = {
  id: string;
  title: string;
  occasion: string;
  created_at?: string;
  event_date: string | null;
  description: string;
  public_slug: string;
  is_public: boolean;
  is_locked: boolean;
};

type ItemDraft = {
  title: string;
  product_url: string;
  image_url: string;
  price_rub: number;
  currency: string;
  allow_group_gift: boolean;
  min_contribution_rub: number;
};

const emptyItem: ItemDraft = {
  title: "",
  product_url: "",
  image_url: "",
  price_rub: 0,
  currency: "RUB",
  allow_group_gift: false,
  min_contribution_rub: 100
};

const i18n = {
  ru: {
    wishlist: "Вишлисты",
    activity: "Мои резервы",
    activityShort: "Зарезервировано",
    profile: "Профиль",
    create: "Создание",
    plus: "+",
    myWishlists: "Мои вишлисты",
    createWishlist: "Создать вишлист",
    title: "Название",
    occasion: "Повод",
    description: "Описание",
    update: "Сохранить",
    lock: "Завершить",
    unlock: "Разблокировать",
    addGift: "Добавить подарок",
    editGift: "Редактировать подарок",
    autofill: "Автозаполнение",
    productUrl: "Ссылка на товар",
    imageUrl: "Ссылка на картинку",
    priceRub: "Цена (руб)",
    currency: "Валюта",
    split: "Можно скинуться вместе",
    minContribution: "Минимальный взнос (руб)",
    add: "Добавить",
    save: "Сохранить",
    cancel: "Отмена",
    reserved: "Зарезервировано",
    openReserve: "Свободно для резерва",
    collected: "Собрано",
    of: "из",
    delete: "Удалить",
    publicLink: "Публичная ссылка",
    descriptionBlock: "Описание",
    eventDate: "Дата события",
    completed: "Завершен",
    profileTitle: "Профиль",
    language: "Язык",
    designColor: "Цвет дизайна",
    name: "Имя",
    email: "Email",
    saveProfile: "Сохранить профиль",
    currentPassword: "Текущий пароль",
    newPassword: "Новый пароль",
    updatePassword: "Сменить пароль",
    signOut: "Выйти",
    reservedByMe: "Что я зарезервировал",
    noReserved: "Пока нет резервов",
    groupJoined: "Куда я скинулся",
    noContrib: "Пока нет взносов",
    openWishlist: "Открыть вишлист",
    myPart: "Мой взнос"
  },
  en: {
    wishlist: "Wishlists",
    activity: "My reservations",
    activityShort: "Reserved",
    profile: "Profile",
    create: "Create",
    plus: "+",
    myWishlists: "My wishlists",
    createWishlist: "Create wishlist",
    title: "Title",
    occasion: "Occasion",
    description: "Description",
    update: "Save",
    lock: "Complete",
    unlock: "Unlock",
    addGift: "Add gift",
    editGift: "Edit gift",
    autofill: "Autofill",
    productUrl: "Product URL",
    imageUrl: "Image URL",
    priceRub: "Price (RUB)",
    currency: "Currency",
    split: "Allow split contributions",
    minContribution: "Minimum contribution (RUB)",
    add: "Add",
    save: "Save",
    cancel: "Cancel",
    reserved: "Reserved",
    openReserve: "Open for reserve",
    collected: "Collected",
    of: "of",
    delete: "Delete",
    publicLink: "Public link",
    descriptionBlock: "Description",
    eventDate: "Event date",
    completed: "Completed",
    profileTitle: "Profile",
    language: "Language",
    designColor: "Theme color",
    name: "Name",
    email: "Email",
    saveProfile: "Save profile",
    currentPassword: "Current password",
    newPassword: "New password",
    updatePassword: "Update password",
    signOut: "Sign out",
    reservedByMe: "Reserved by me",
    noReserved: "No reserved gifts yet",
    groupJoined: "Group gifts I joined",
    noContrib: "No contributions yet",
    openWishlist: "Open wishlist",
    myPart: "My part"
  }
} as const;

function IconPencil() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M4 20h4l10-10-4-4L4 16v4Z" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconLock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 10V8a4 4 0 1 1 8 0v2" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconLink() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M10 14 8 16a4 4 0 1 1-6-6l2-2a4 4 0 0 1 6 0" stroke="currentColor" strokeWidth="2" />
      <path d="m14 10 2-2a4 4 0 1 1 6 6l-2 2a4 4 0 0 1-6 0" stroke="currentColor" strokeWidth="2" />
      <path d="m8 12 8 0" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconWishlist() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="5" width="16" height="15" rx="3" stroke="currentColor" strokeWidth="2" />
      <path d="M8 10h8M8 14h5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconReserve() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" stroke="currentColor" strokeWidth="2" />
      <rect x="4" y="11" width="16" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M12 11V20" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
      <path d="M4 20a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function IconCreate() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 3.5 13.8 8l4.7.2-3.6 3 1.2 4.6L12 13.2 8 15.8l1.2-4.6-3.6-3L10.2 8 12 3.5Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M19 15.5v5M16.5 18h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function AppPage() {
  const searchParams = useSearchParams();
  const [lang, setLang] = useState<Lang>("ru");
  const [theme, setTheme] = useState<ThemeKey>("blue");
  const [isMobile, setIsMobile] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("wishlist");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [wishlists, setWishlists] = useState<WishlistSummary[]>([]);
  const [activeWishlistId, setActiveWishlistId] = useState("");
  const [activeWishlist, setActiveWishlist] = useState<Wishlist | null>(null);
  const [editingWishlistId, setEditingWishlistId] = useState<string | null>(null);
  const [isCreatingWishlist, setIsCreatingWishlist] = useState(false);
  const [wishlistForm, setWishlistForm] = useState({ title: "", occasion: "", event_date: "", description: "" });
  const [itemDraft, setItemDraft] = useState<ItemDraft>(emptyItem);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [wishlistPage, setWishlistPage] = useState(0);

  const [me, setMe] = useState<UserProfile | null>(null);
  const [activity, setActivity] = useState<MyActivity>({ reservations: [], contributions: [] });
  const [profileForm, setProfileForm] = useState({ email: "", display_name: "" });
  const [passwordForm, setPasswordForm] = useState({ current_password: "", new_password: "" });

  const t = i18n[lang];
  const shareUrl = useMemo(() => {
    if (!activeWishlist) return "";
    if (typeof window === "undefined") return `/w/${activeWishlist.public_slug}`;
    return `${window.location.origin}/w/${activeWishlist.public_slug}`;
  }, [activeWishlist]);
  const createMode = activeTab === "wishlist" && isCreatingWishlist;
  const wishlistMode = activeTab === "wishlist" && !isCreatingWishlist;

  const wishlistPageSize = 5;
  const wishlistTotalPages = Math.max(1, Math.ceil(wishlists.length / wishlistPageSize));
  const visibleWishlists = useMemo(
    () => wishlists.slice(wishlistPage * wishlistPageSize, wishlistPage * wishlistPageSize + wishlistPageSize),
    [wishlists, wishlistPage]
  );

  function centsFromRub(value: number): number {
    return Math.max(0, Math.round(value * 100));
  }

  function rubFromCents(value: number): number {
    return Math.max(0, value / 100);
  }

  async function loadMe() {
    const data = await apiRequest<UserProfile>("/me", {}, true);
    setMe(data);
    setProfileForm({ email: data.email, display_name: data.display_name });
  }

  async function loadWishlists() {
    const data = await apiRequest<WishlistSummary[]>("/wishlists/mine", {}, true);
    setWishlists(data);
    if (!activeWishlistId && data.length) setActiveWishlistId(data[0].id);
  }

  async function loadActiveWishlist(id: string) {
    const data = await apiRequest<Wishlist>(`/wishlists/${id}`, {}, true);
    setActiveWishlist(data);
  }

  async function loadActivity() {
    const data = await apiRequest<MyActivity>("/me/activity", {}, true);
    setActivity(data);
  }

  async function init() {
    try {
      if (!getToken()) {
        window.location.href = "/login";
        return;
      }
      const savedLang = localStorage.getItem("socialwish_lang");
      if (savedLang === "ru" || savedLang === "en") setLang(savedLang);
      const savedTheme = localStorage.getItem("socialwish_theme");
      if (savedTheme && savedTheme in THEMES) {
        setTheme(savedTheme as ThemeKey);
        applyTheme(savedTheme as ThemeKey);
      }
      setIsMobile(window.matchMedia("(max-width: 820px)").matches);
      await Promise.all([loadMe(), loadWishlists(), loadActivity()]);
    } catch {
      setToken(null);
      window.location.href = "/login";
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const mm = window.matchMedia("(max-width: 820px)");
    const cb = () => setIsMobile(mm.matches);
    mm.addEventListener("change", cb);
    return () => mm.removeEventListener("change", cb);
  }, []);

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "wishlist" || tab === "activity" || tab === "profile") setActiveTab(tab);
    if (tab === "create") {
      setActiveTab("wishlist");
      startCreateWishlistInline();
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeWishlistId) loadActiveWishlist(activeWishlistId).catch((e) => setError((e as Error).message));
  }, [activeWishlistId]);

  useEffect(() => {
    if (wishlistPage > wishlistTotalPages - 1) setWishlistPage(Math.max(0, wishlistTotalPages - 1));
  }, [wishlistPage, wishlistTotalPages]);

  useEffect(() => {
    if (!activeWishlist) return;
    const ws = new WebSocket(`${API_BASE.replace("http", "ws")}/ws/w/${activeWishlist.public_slug}`);
    ws.onmessage = () => {
      loadActiveWishlist(activeWishlist.id).catch(() => null);
      loadWishlists().catch(() => null);
      loadActivity().catch(() => null);
    };
    return () => ws.close();
  }, [activeWishlist]);

  async function createWishlist() {
    try {
      setError("");
      await apiRequest(
        "/wishlists",
        {
          method: "POST",
          body: JSON.stringify({
            title: wishlistForm.title,
            occasion: wishlistForm.occasion,
            event_date: wishlistForm.event_date || null,
            description: wishlistForm.description,
            is_public: true
          })
        },
        true
      );
      setWishlistForm({ title: "", occasion: "", event_date: "", description: "" });
      await loadWishlists();
      setIsCreatingWishlist(false);
      setActiveTab("wishlist");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function startEditWishlist(w: WishlistSummary) {
    setActiveWishlistId(w.id);
    setEditingWishlistId(w.id);
    setIsCreatingWishlist(false);
    setWishlistForm({ title: w.title, occasion: w.occasion, event_date: w.event_date || "", description: w.description || "" });
    setActiveTab("wishlist");
  }

  async function saveWishlistEdit() {
    if (!editingWishlistId) return;
    try {
      setError("");
      await apiRequest(
        `/wishlists/${editingWishlistId}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: wishlistForm.title,
            occasion: wishlistForm.occasion,
            event_date: wishlistForm.event_date || null,
            description: wishlistForm.description,
            is_public: true
          })
        },
        true
      );
      setEditingWishlistId(null);
      setWishlistForm({ title: "", occasion: "", event_date: "", description: "" });
      await loadWishlists();
      setActiveTab("wishlist");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function toggleLockWishlist(id: string) {
    try {
      setError("");
      await apiRequest(`/wishlists/${id}/lock`, { method: "POST" }, true);
      await loadWishlists();
      if (activeWishlistId === id) await loadActiveWishlist(id);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function autofillByUrl() {
    if (!itemDraft.product_url) return;
    try {
      setError("");
      const data = await apiRequest<{ title?: string; image_url?: string; price_cents?: number }>("/utils/parse-product-url", {
        method: "POST",
        body: JSON.stringify({ url: itemDraft.product_url })
      });
      setItemDraft((s) => ({
        ...s,
        title: data.title || s.title,
        image_url: data.image_url || s.image_url,
        price_rub: data.price_cents ? rubFromCents(data.price_cents) : s.price_rub
      }));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function startEditItem(item: WishlistItem) {
    setEditingItemId(item.id);
    setShowItemForm(false);
    setItemDraft({
      title: item.title,
      product_url: item.product_url,
      image_url: item.image_url,
      price_rub: rubFromCents(item.price_cents),
      currency: item.currency,
      allow_group_gift: item.allow_group_gift,
      min_contribution_rub: rubFromCents(item.min_contribution_cents)
    });
  }

  function resetItemForm() {
    setEditingItemId(null);
    setItemDraft(emptyItem);
    setShowItemForm(false);
  }

  function startCreateWishlistInline() {
    setActiveTab("wishlist");
    setIsCreatingWishlist(true);
    setEditingWishlistId(null);
    setWishlistForm({ title: "", occasion: "", event_date: "", description: "" });
  }

  async function copyWishlistLink(slug: string) {
    try {
      const origin = window.location.origin;
      await navigator.clipboard.writeText(`${origin}/w/${slug}`);
    } catch {}
  }

  async function saveItem() {
    if (!activeWishlist) return;
    try {
      setError("");
      const payload = {
        title: itemDraft.title,
        product_url: itemDraft.product_url,
        image_url: itemDraft.image_url,
        price_cents: centsFromRub(itemDraft.price_rub),
        currency: itemDraft.currency,
        allow_group_gift: itemDraft.allow_group_gift,
        min_contribution_cents: centsFromRub(itemDraft.min_contribution_rub)
      };
      if (editingItemId) {
        await apiRequest(`/items/${editingItemId}`, { method: "PUT", body: JSON.stringify(payload) }, true);
      } else {
        await apiRequest(`/wishlists/${activeWishlist.id}/items`, { method: "POST", body: JSON.stringify(payload) }, true);
      }
      resetItemForm();
      await loadActiveWishlist(activeWishlist.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteItem(item: WishlistItem) {
    if (!activeWishlist) return;
    try {
      setError("");
      await apiRequest(`/items/${item.id}`, { method: "DELETE" }, true);
      await loadActiveWishlist(activeWishlist.id);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveProfile() {
    try {
      setError("");
      const data = await apiRequest<UserProfile>("/me", { method: "PUT", body: JSON.stringify(profileForm) }, true);
      setMe(data);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function changePassword() {
    try {
      setError("");
      await apiRequest("/me/change-password", { method: "POST", body: JSON.stringify(passwordForm) }, true);
      setPasswordForm({ current_password: "", new_password: "" });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function updateLang(next: Lang) {
    setLang(next);
    localStorage.setItem("socialwish_lang", next);
  }

  function updateTheme(next: ThemeKey) {
    setTheme(next);
    localStorage.setItem("socialwish_theme", next);
    applyTheme(next);
  }

  function logout() {
    setToken(null);
    window.location.href = "/login";
  }

  if (isLoading) return <main className="container app-main">Loading...</main>;

  return (
    <main className="container stack app-main">
      {(activeTab === "wishlist" || !isMobile) && (
        <div className="dashboard-grid">
          <aside className="glass panel stack" style={{ alignSelf: "start" }}>
            {!isMobile && (
              <div className="desktop-tab-list">
                <button className={`secondary side-tab-btn ${wishlistMode ? "is-active" : ""}`} onClick={() => { setActiveTab("wishlist"); setIsCreatingWishlist(false); }}>
                  <IconWishlist /> <span>{t.wishlist}</span>
                </button>
                <button className={`secondary side-tab-btn ${activeTab === "activity" ? "is-active" : ""}`} onClick={() => setActiveTab("activity")}>
                  <IconReserve /> <span>{t.activityShort}</span>
                </button>
                <button className={`secondary side-tab-btn ${createMode ? "is-active" : ""}`} onClick={startCreateWishlistInline}>
                  <IconCreate /> <span>New</span>
                </button>
                <button className={`secondary side-tab-btn ${activeTab === "profile" ? "is-active" : ""}`} onClick={() => setActiveTab("profile")}>
                  <IconProfile /> <span>{t.profile}</span>
                </button>
              </div>
            )}
            {wishlistMode && (
              <>
                <h3 style={{ margin: 0 }}>{t.myWishlists}</h3>
                <div className="stack">
                  {visibleWishlists.map((w) => (
                    <div key={w.id} className="row" style={{ flexWrap: "nowrap" }}>
                      <button
                        onClick={() => setActiveWishlistId(w.id)}
                        className={activeWishlistId === w.id ? "sidebar-list-btn is-active" : "sidebar-list-btn"}
                      >
                        {w.title} {w.is_locked ? `(${t.completed})` : ""}
                      </button>
                      <button className="secondary icon-btn" onClick={() => startEditWishlist(w)} title="edit" disabled={w.is_locked}>
                        <IconPencil />
                      </button>
                      <button className="secondary icon-btn" onClick={() => copyWishlistLink(w.public_slug)} title="link" disabled={w.is_locked}>
                        <IconLink />
                      </button>
                      <button className="secondary icon-btn" onClick={() => toggleLockWishlist(w.id)} title="lock">
                        <IconLock />
                      </button>
                    </div>
                  ))}
                </div>
                {wishlists.length > wishlistPageSize && (
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <button className="secondary icon-btn" onClick={() => setWishlistPage((p) => Math.max(0, p - 1))} disabled={wishlistPage === 0}>
                      {"<"}
                    </button>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {wishlistPage + 1}/{wishlistTotalPages}
                    </span>
                    <button
                      className="secondary icon-btn"
                      onClick={() => setWishlistPage((p) => Math.min(wishlistTotalPages - 1, p + 1))}
                      disabled={wishlistPage >= wishlistTotalPages - 1}
                    >
                      {">"}
                    </button>
                  </div>
                )}
              </>
            )}
          </aside>

          <section className="stack">
            {createMode && (
              <section className="glass panel stack">
                <h3 style={{ margin: 0 }}>{t.createWishlist}</h3>
                <label>{t.title}</label>
                <input value={wishlistForm.title} onChange={(e) => setWishlistForm((s) => ({ ...s, title: e.target.value }))} />
                <label>{t.occasion}</label>
                <input value={wishlistForm.occasion} onChange={(e) => setWishlistForm((s) => ({ ...s, occasion: e.target.value }))} />
                <label>{t.eventDate}</label>
                <input type="date" value={wishlistForm.event_date} onChange={(e) => setWishlistForm((s) => ({ ...s, event_date: e.target.value }))} />
                <label>{t.description}</label>
                <textarea value={wishlistForm.description} onChange={(e) => setWishlistForm((s) => ({ ...s, description: e.target.value }))} rows={4} />
                <div className="row">
                  <button onClick={createWishlist}>{t.createWishlist}</button>
                  <button
                    className="secondary"
                    onClick={() => {
                      setIsCreatingWishlist(false);
                      setWishlistForm({ title: "", occasion: "", event_date: "", description: "" });
                    }}
                  >
                    {t.cancel}
                  </button>
                </div>
              </section>
            )}
            {wishlistMode && activeWishlist && (
              <>
                <section className="glass panel stack">
                  <h3 style={{ margin: 0 }}>{t.descriptionBlock}</h3>
                  {editingWishlistId === activeWishlist.id ? (
                    <>
                      <label>{t.title}</label>
                      <input value={wishlistForm.title} onChange={(e) => setWishlistForm((s) => ({ ...s, title: e.target.value }))} />
                      <label>{t.occasion}</label>
                      <input value={wishlistForm.occasion} onChange={(e) => setWishlistForm((s) => ({ ...s, occasion: e.target.value }))} />
                      <label>{t.eventDate}</label>
                      <input
                        type="date"
                        value={wishlistForm.event_date}
                        onChange={(e) => setWishlistForm((s) => ({ ...s, event_date: e.target.value }))}
                      />
                      <label>{t.description}</label>
                      <textarea value={wishlistForm.description} onChange={(e) => setWishlistForm((s) => ({ ...s, description: e.target.value }))} rows={4} />
                      <div className="row">
                        <button onClick={saveWishlistEdit}>{t.update}</button>
                        <button
                          className="secondary"
                          onClick={() => {
                            setEditingWishlistId(null);
                            setWishlistForm({ title: "", occasion: "", event_date: "", description: "" });
                          }}
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 style={{ margin: 0 }}>{activeWishlist.title}</h2>
                      <p className="muted" style={{ margin: 0 }}>
                        {activeWishlist.occasion}
                      </p>
                      <p style={{ margin: "2px 0 0" }}>{activeWishlist.description || "-"}</p>
                      <p className="muted" style={{ margin: 0 }}>
                        {t.eventDate}: {activeWishlist.event_date || "-"}
                      </p>
                      {activeWishlist.is_locked && <span className="chip">{t.completed}</span>}
                    </>
                  )}
                </section>

                <section className="item-grid">
                  {activeWishlist.items.map((item) => (
                    <article key={item.id} className={`glass panel gift-card ${editingItemId === item.id ? "is-editing" : ""}`}>
                      {item.product_url ? (
                        <a href={item.product_url} target="_blank" rel="noreferrer" className="gift-card-thumb gift-card-link">
                          {item.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image_url} alt={item.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            <div className="gift-card-empty" />
                          )}
                          <span className="gift-card-price">{formatMoney(item.price_cents, item.currency)}</span>
                        </a>
                      ) : (
                        <div className="gift-card-thumb">
                          {item.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image_url} alt={item.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            <div className="gift-card-empty" />
                          )}
                          <span className="gift-card-price">{formatMoney(item.price_cents, item.currency)}</span>
                        </div>
                      )}
                      <div className="gift-card-content">
                        <div className="gift-card-head">
                          {item.product_url ? (
                            <a href={item.product_url} target="_blank" rel="noreferrer" className="gift-card-title-link">
                              <h4 className="gift-card-title">{item.title}</h4>
                            </a>
                          ) : (
                            <h4 className="gift-card-title">{item.title}</h4>
                          )}
                          {!activeWishlist.is_locked && (
                            <div className="gift-card-actions">
                              {item.can_edit && (
                                <button className="secondary icon-btn" onClick={() => startEditItem(item)} title="edit">
                                  <IconPencil />
                                </button>
                              )}
                              {!item.is_reserved && item.contributed_cents === 0 && (
                                <button className="secondary icon-btn" onClick={() => deleteItem(item)} title="delete">
                                  <IconTrash />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="gift-card-foot">
                          {item.is_reserved ? <span className="chip">{t.reserved}</span> : <span />}
                        </div>
                        {item.allow_group_gift && (
                          <div className="progress" style={{ marginTop: 8 }}>
                            <div style={{ width: `${item.progress_percent}%` }} />
                          </div>
                        )}
                        {editingItemId === item.id && !activeWishlist.is_locked && (
                          <div className="gift-card-editor stack">
                            <label>{t.productUrl}</label>
                            <div className="row" style={{ alignItems: "stretch" }}>
                              <input value={itemDraft.product_url} onChange={(e) => setItemDraft({ ...itemDraft, product_url: e.target.value })} />
                              <button className="secondary" onClick={autofillByUrl}>
                                {t.autofill}
                              </button>
                            </div>
                            <label>{t.title}</label>
                            <input value={itemDraft.title} onChange={(e) => setItemDraft({ ...itemDraft, title: e.target.value })} />
                            <label>{t.imageUrl}</label>
                            <input value={itemDraft.image_url} onChange={(e) => setItemDraft({ ...itemDraft, image_url: e.target.value })} />
                            <div className="row">
                              <div style={{ flex: 1 }}>
                                <label>{t.priceRub}</label>
                                <input
                                  type="number"
                                  value={itemDraft.price_rub}
                                  onChange={(e) => setItemDraft({ ...itemDraft, price_rub: Number(e.target.value) || 0 })}
                                />
                              </div>
                              <div style={{ width: 120 }}>
                                <label>{t.currency}</label>
                                <input value={itemDraft.currency} onChange={(e) => setItemDraft({ ...itemDraft, currency: e.target.value })} />
                              </div>
                            </div>
                            <div className="row" style={{ marginTop: 8 }}>
                              <input
                                style={{ width: 18, height: 18 }}
                                type="checkbox"
                                checked={itemDraft.allow_group_gift}
                                onChange={(e) => setItemDraft({ ...itemDraft, allow_group_gift: e.target.checked })}
                              />
                              <span>{t.split}</span>
                            </div>
                            {itemDraft.allow_group_gift && (
                              <>
                                <label>{t.minContribution}</label>
                                <input
                                  type="number"
                                  value={itemDraft.min_contribution_rub}
                                  onChange={(e) => setItemDraft({ ...itemDraft, min_contribution_rub: Number(e.target.value) || 0 })}
                                />
                              </>
                            )}
                            <div className="row" style={{ marginTop: 10 }}>
                              <button onClick={saveItem}>{t.save}</button>
                              <button className="secondary" onClick={resetItemForm}>
                                {t.cancel}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </section>
                {!activeWishlist.is_locked && (
                  <section className="glass panel stack">
                    <button
                      className="secondary"
                      onClick={() => {
                        if (showItemForm) {
                          setShowItemForm(false);
                          return;
                        }
                        setEditingItemId(null);
                        setItemDraft(emptyItem);
                        setShowItemForm(true);
                      }}
                    >
                      {t.addGift}
                    </button>
                    {showItemForm && (
                      <>
                        <label>{t.productUrl}</label>
                        <div className="row" style={{ alignItems: "stretch" }}>
                          <input value={itemDraft.product_url} onChange={(e) => setItemDraft({ ...itemDraft, product_url: e.target.value })} />
                          <button className="secondary" onClick={autofillByUrl}>
                            {t.autofill}
                          </button>
                        </div>
                        <label>{t.title}</label>
                        <input value={itemDraft.title} onChange={(e) => setItemDraft({ ...itemDraft, title: e.target.value })} />
                        <label>{t.imageUrl}</label>
                        <input value={itemDraft.image_url} onChange={(e) => setItemDraft({ ...itemDraft, image_url: e.target.value })} />
                        <div className="row">
                          <div style={{ flex: 1 }}>
                            <label>{t.priceRub}</label>
                            <input
                              type="number"
                              value={itemDraft.price_rub}
                              onChange={(e) => setItemDraft({ ...itemDraft, price_rub: Number(e.target.value) || 0 })}
                            />
                          </div>
                          <div style={{ width: 120 }}>
                            <label>{t.currency}</label>
                            <input value={itemDraft.currency} onChange={(e) => setItemDraft({ ...itemDraft, currency: e.target.value })} />
                          </div>
                        </div>
                        <div className="row" style={{ marginTop: 8 }}>
                          <input
                            style={{ width: 18, height: 18 }}
                            type="checkbox"
                            checked={itemDraft.allow_group_gift}
                            onChange={(e) => setItemDraft({ ...itemDraft, allow_group_gift: e.target.checked })}
                          />
                          <span>{t.split}</span>
                        </div>
                        {itemDraft.allow_group_gift && (
                          <>
                            <label>{t.minContribution}</label>
                            <input
                              type="number"
                              value={itemDraft.min_contribution_rub}
                              onChange={(e) => setItemDraft({ ...itemDraft, min_contribution_rub: Number(e.target.value) || 0 })}
                            />
                          </>
                        )}
                        <div className="row" style={{ marginTop: 10 }}>
                          <button onClick={saveItem}>{editingItemId ? t.save : t.add}</button>
                          <button className="secondary" onClick={resetItemForm}>
                            {t.cancel}
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                )}
                <div className="list-end-spacer" />
              </>
            )}
            {activeTab === "activity" && (
              <>
                <section className="glass panel">
                  <h3 style={{ marginTop: 0 }}>{t.reservedByMe}</h3>
                  {activity.reservations.length === 0 && <p className="muted">{t.noReserved}</p>}
                  {activity.reservations.map((entry) => (
                    <div key={`${entry.item_id}-${entry.reserved_at}`} className="stack" style={{ marginBottom: 10 }}>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <strong>{entry.item_title}</strong>
                        <span className="chip">{formatMoney(entry.price_cents, entry.currency)}</span>
                      </div>
                      <p className="muted" style={{ margin: 0 }}>
                        {entry.wishlist_title} В· РІРёС€Р»РёСЃС‚ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ {entry.wishlist_owner_name}
                      </p>
                      <Link href={`/w/${entry.public_slug}`} target="_blank" className="muted">
                        {t.openWishlist}
                      </Link>
                    </div>
                  ))}
                </section>

                <section className="glass panel">
                  <h3 style={{ marginTop: 0 }}>{t.groupJoined}</h3>
                  {activity.contributions.length === 0 && <p className="muted">{t.noContrib}</p>}
                  {activity.contributions.map((entry) => (
                    <div key={`${entry.item_id}-${entry.contributed_at}`} className="stack" style={{ marginBottom: 14 }}>
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <strong>{entry.item_title}</strong>
                        <span className="chip">
                          {t.myPart}: {formatMoney(entry.my_amount_cents, entry.currency)}
                        </span>
                      </div>
                      <p className="muted" style={{ margin: 0 }}>
                        РџРѕР»РЅР°СЏ С†РµРЅР°: {formatMoney(entry.price_cents, entry.currency)}
                      </p>
                      <div className="progress">
                        <div style={{ width: `${Math.min(100, Math.floor((entry.total_contributed_cents / Math.max(entry.price_cents, 1)) * 100))}%` }} />
                      </div>
                      <p className="muted" style={{ margin: 0 }}>
                        {entry.wishlist_title} В· РІРёС€Р»РёСЃС‚ РїРѕР»СЊР·РѕРІР°С‚РµР»СЏ {entry.wishlist_owner_name}
                      </p>
                      <Link href={`/w/${entry.public_slug}`} target="_blank" className="muted">
                        {t.openWishlist}
                      </Link>
                      {entry.participants.length > 0 && (
                        <div className="stack">
                          {entry.participants.map((p, idx) => (
                            <span key={`${entry.item_id}-${idx}`} className="chip">
                              {p.name}: {formatMoney(p.amount_cents, entry.currency)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              </>
            )}
            {activeTab === "profile" && (
              <>
                <section className="glass panel">
                  <h3 style={{ marginTop: 0 }}>{t.profileTitle}</h3>
                  <label>{t.language}</label>
                  <select value={lang} onChange={(e) => { const v = e.target.value as Lang; setLang(v); localStorage.setItem("socialwish_lang", v); }}>
                    <option value="ru">Русский</option>
                    <option value="en">English</option>
                  </select>
                  <label>{t.designColor}</label>
                  <select value={theme} onChange={(e) => updateTheme(e.target.value as ThemeKey)}>
                    {Object.entries(THEMES).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label}
                      </option>
                    ))}
                  </select>
                  <label>{t.name}</label>
                  <input value={profileForm.display_name} onChange={(e) => setProfileForm((s) => ({ ...s, display_name: e.target.value }))} />
                  <label>{t.email}</label>
                  <input value={profileForm.email} onChange={(e) => setProfileForm((s) => ({ ...s, email: e.target.value }))} />
                  <button style={{ marginTop: 10 }} onClick={saveProfile}>
                    {t.saveProfile}
                  </button>
                </section>
                <section className="glass panel">
                  <label>{t.currentPassword}</label>
                  <input
                    type="password"
                    value={passwordForm.current_password}
                    onChange={(e) => setPasswordForm((s) => ({ ...s, current_password: e.target.value }))}
                  />
                  <label>{t.newPassword}</label>
                  <input
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) => setPasswordForm((s) => ({ ...s, new_password: e.target.value }))}
                  />
                  <div className="row" style={{ marginTop: 10 }}>
                    <button onClick={changePassword}>{t.updatePassword}</button>
                    <button className="danger" onClick={logout}>
                      {t.signOut}
                    </button>
                  </div>
                </section>
              </>
            )}
          </section>
        </div>
      )}

      {isMobile && activeTab === "activity" && (
        <section className="stack">
          <section className="glass panel">
            <h3 style={{ marginTop: 0 }}>{t.reservedByMe}</h3>
            {activity.reservations.length === 0 && <p className="muted">{t.noReserved}</p>}
            {activity.reservations.map((entry) => (
              <div key={`${entry.item_id}-${entry.reserved_at}`} className="stack" style={{ marginBottom: 10 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{entry.item_title}</strong>
                  <span className="chip">{formatMoney(entry.price_cents, entry.currency)}</span>
                </div>
                <p className="muted" style={{ margin: 0 }}>
                  {entry.wishlist_title} · вишлист пользователя {entry.wishlist_owner_name}
                </p>
                <Link href={`/w/${entry.public_slug}`} target="_blank" className="muted">
                  {t.openWishlist}
                </Link>
              </div>
            ))}
          </section>

          <section className="glass panel">
            <h3 style={{ marginTop: 0 }}>{t.groupJoined}</h3>
            {activity.contributions.length === 0 && <p className="muted">{t.noContrib}</p>}
            {activity.contributions.map((entry) => (
              <div key={`${entry.item_id}-${entry.contributed_at}`} className="stack" style={{ marginBottom: 14 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{entry.item_title}</strong>
                  <span className="chip">
                    {t.myPart}: {formatMoney(entry.my_amount_cents, entry.currency)}
                  </span>
                </div>
                <p className="muted" style={{ margin: 0 }}>
                  Полная цена: {formatMoney(entry.price_cents, entry.currency)}
                </p>
                <div className="progress">
                  <div style={{ width: `${Math.min(100, Math.floor((entry.total_contributed_cents / Math.max(entry.price_cents, 1)) * 100))}%` }} />
                </div>
                <p className="muted" style={{ margin: 0 }}>
                  {entry.wishlist_title} · вишлист пользователя {entry.wishlist_owner_name}
                </p>
                <Link href={`/w/${entry.public_slug}`} target="_blank" className="muted">
                  {t.openWishlist}
                </Link>
                {entry.participants.length > 0 && (
                  <div className="stack">
                    {entry.participants.map((p, idx) => (
                      <span key={`${entry.item_id}-${idx}`} className="chip">
                        {p.name}: {formatMoney(p.amount_cents, entry.currency)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
        </section>
      )}

      {isMobile && activeTab === "profile" && (
        <section className="stack">
          <section className="glass panel">
            <h3 style={{ marginTop: 0 }}>{t.profileTitle}</h3>
            <label>{t.language}</label>
            <select value={lang} onChange={(e) => { const v = e.target.value as Lang; setLang(v); localStorage.setItem("socialwish_lang", v); }}>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
            <label>{t.designColor}</label>
            <select value={theme} onChange={(e) => updateTheme(e.target.value as ThemeKey)}>
              {Object.entries(THEMES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.label}
                </option>
              ))}
            </select>
            <label>{t.name}</label>
            <input value={profileForm.display_name} onChange={(e) => setProfileForm((s) => ({ ...s, display_name: e.target.value }))} />
            <label>{t.email}</label>
            <input value={profileForm.email} onChange={(e) => setProfileForm((s) => ({ ...s, email: e.target.value }))} />
            <button style={{ marginTop: 10 }} onClick={saveProfile}>
              {t.saveProfile}
            </button>
          </section>
          <section className="glass panel">
            <label>{t.currentPassword}</label>
            <input
              type="password"
              value={passwordForm.current_password}
              onChange={(e) => setPasswordForm((s) => ({ ...s, current_password: e.target.value }))}
            />
            <label>{t.newPassword}</label>
            <input
              type="password"
              value={passwordForm.new_password}
              onChange={(e) => setPasswordForm((s) => ({ ...s, new_password: e.target.value }))}
            />
            <div className="row" style={{ marginTop: 10 }}>
              <button onClick={changePassword}>{t.updatePassword}</button>
              <button className="danger" onClick={logout}>
                {t.signOut}
              </button>
            </div>
          </section>
        </section>
      )}

      <nav className="bottom-nav">
        <div className="bottom-nav-inner bottom-nav-inner-4">
          <button className={`tab-btn ${wishlistMode ? "active" : ""}`} onClick={() => { setActiveTab("wishlist"); setIsCreatingWishlist(false); }}>
            <span className="tab-icon">
              <IconWishlist />
            </span>
            <span>{t.wishlist}</span>
          </button>
          <button className={`tab-btn ${activeTab === "activity" ? "active" : ""}`} onClick={() => setActiveTab("activity")}>
            <span className="tab-icon">
              <IconReserve />
            </span>
            <span>{t.activityShort}</span>
          </button>
          <button className={`tab-btn tab-btn-plus ${createMode ? "active" : ""}`} onClick={startCreateWishlistInline}>
            <span className="tab-icon tab-icon-plus">
              <IconCreate />
            </span>
            <span>{lang === "ru" ? "New" : "New"}</span>
          </button>
          <button className={`tab-btn ${activeTab === "profile" ? "active" : ""}`} onClick={() => setActiveTab("profile")}>
            <span className="tab-icon">
              <IconProfile />
            </span>
            <span>{t.profile}</span>
          </button>
        </div>
      </nav>

      {error && <p className="error">{error}</p>}
      {me && <span style={{ display: "none" }}>{me.display_name}</span>}
    </main>
  );
}
