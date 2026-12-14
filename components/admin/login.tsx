"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { request, errorMessage } from "@/lib/request";
import { Button } from "../ui/button";
export function Login() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<"password" | "code">("password");
  async function finish() {
    router.replace("/admin");
    router.refresh();
  }
  async function submitPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await request<{ ok: boolean; totpRequired?: boolean }>(
        "/api/session",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      if (res.totpRequired) {
        setStep("code");
        setBusy(false);
        return;
      }
      await finish();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  async function submitCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await request(
        "/api/session/totp",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      await finish();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }
  if (step === "code")
    return (
      <form onSubmit={submitCode} className="form-stack panel login-form">
        <div className="login-card-head">
          <span className="admin-tile">
            <ShieldCheck />
          </span>
          <p className="login-kicker">Two-factor check</p>
          <h1>
            Verification code<i>.</i>
          </h1>
          <p className="login-lede">
            Enter the 6-digit code from your authenticator app, or one of your
            recovery codes.
          </p>
        </div>
        <div className="login-field">
          <label htmlFor="login-code">Authentication code</label>
          <span className="login-input">
            <ShieldCheck size={17} aria-hidden="true" />
            <input
              id="login-code"
              name="code"
              type="text"
              inputMode="text"
              autoComplete="one-time-code"
              autoFocus
              required
              maxLength={32}
              placeholder="000 000"
              className="login-code-input"
            />
          </span>
        </div>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <Button disabled={busy} className="login-submit">
          {busy ? "Verifying…" : "Verify and sign in"} <ArrowRight size={16} />
        </Button>
        <button
          type="button"
          className="text-link login-back"
          onClick={() => {
            setError("");
            setStep("password");
          }}
        >
          <ArrowLeft size={15} /> Back to sign in
        </button>
      </form>
    );
  return (
    <form onSubmit={submitPassword} className="form-stack panel login-form">
      <div className="login-card-head">
        <span className="admin-tile">
          <LockKeyhole />
        </span>
        <p className="login-kicker">Secure staff access</p>
        <h1>
          Staff sign in<i>.</i>
        </h1>
        <p className="login-lede">
          Welcome back. Sign in to manage menus, banners and everything behind
          the counter.
        </p>
      </div>
      <div className="login-field">
        <label htmlFor="login-email">Email address</label>
        <span className="login-input">
          <Mail size={17} aria-hidden="true" />
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="you@onebite.local"
            required
            maxLength={254}
          />
        </span>
      </div>
      <div className="login-field">
        <label htmlFor="login-password">Password</label>
        <span className="login-input">
          <KeyRound size={17} aria-hidden="true" />
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            maxLength={128}
          />
          <button
            type="button"
            className="login-reveal"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </span>
      </div>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <Button disabled={busy} className="login-submit">
        {busy ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
      </Button>
      <p className="login-trust">
        <ShieldCheck size={14} aria-hidden="true" /> Protected by two-factor
        authentication
      </p>
    </form>
  );
}
