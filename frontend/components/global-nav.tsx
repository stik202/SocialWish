"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest, getToken, UserProfile } from "@/lib/api";
import { applyTheme, ThemeKey } from "@/lib/theme";

export default function GlobalNav() {
  const pathname = usePathname();
  const [isAuthed, setIsAuthed] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [lang, setLang] = useState<"ru" | "en">("ru");
  const isAppRoute = pathname?.startsWith("/app");

  useEffect(() => {
    setIsAuthed(!!getToken());
    const savedLang = localStorage.getItem("socialwish_lang");
    if (savedLang === "ru" || savedLang === "en") setLang(savedLang);
    const savedTheme = (localStorage.getItem("socialwish_theme") as ThemeKey | null) || "blue";
    applyTheme(savedTheme);
  }, [pathname]);

  useEffect(() => {
    if (!isAuthed) {
      setDisplayName("");
      return;
    }
    apiRequest<UserProfile>("/me", {}, true)
      .then((me) => setDisplayName(me.display_name))
      .catch(() => setDisplayName(""));
  }, [isAuthed, pathname]);

  return (
    <header className="global-nav-wrap">
      <div className="container global-nav">
        <Link href="/" className="brand">
          SocialWish
        </Link>
        <div className="row">
          {isAuthed && <span className="muted nav-user">{displayName || "User"}</span>}
          {!isAuthed && !isAppRoute && (
            <a href="/login" className="button secondary profile-link">
              {lang === "ru" ? "Войти" : "Sign in"}
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
