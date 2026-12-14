"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { request, errorMessage } from "@/lib/request";
import { Button } from "../ui/button";
export function Login() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
        <span className="admin-tile">
          <ShieldCheck />
        </span>
        <h1>
          Verification code<i>.</i>
        </h1>
        <p>
          Enter the 6-digit code from your authenticator app, or one of your
          recovery codes.
        </p>
        <label>
          Code
          <input
            name="code"
            type="text"
            inputMode="text"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={32}
          />
        </label>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <Button disabled={busy}>
          {busy ? "Verifying…" : "Verify and sign in"} <ArrowRight size={16} />
        </Button>
        <button
          type="button"
          className="text-link"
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
      <span className="admin-tile">
        <LockKeyhole />
      </span>
      <h1>
        Staff sign in<i>.</i>
      </h1>
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
      </label>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <Button disabled={busy}>
        {busy ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
      </Button>
    </form>
  );
}
