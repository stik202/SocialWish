"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiRequest, setToken } from "@/lib/api";

type Mode = "login" | "register";

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const search = useSearchParams();
  const nextUrl = search.get("next") || "/app";

  async function submit() {
    setError("");
    setLoading(true);
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : {
              email,
              password,
              display_name: displayName
            };
      const data = await apiRequest<{ access_token: string }>(path, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setToken(data.access_token);
      router.push(nextUrl);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <section className="glass panel" style={{ maxWidth: 460, margin: "16vh auto 0" }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <button className={mode === "login" ? "" : "secondary"} onClick={() => setMode("login")}>
            Login
          </button>
          <button className={mode === "register" ? "" : "secondary"} onClick={() => setMode("register")}>
            Register
          </button>
        </div>
        {mode === "register" && (
          <>
            <label>Name</label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </>
        )}
        <label>Email</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} />
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="error">{error}</p>}
        <button style={{ marginTop: 12, width: "100%" }} onClick={submit} disabled={loading}>
          {loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </section>
    </main>
  );
}
