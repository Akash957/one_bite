"use client";
import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Copy, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { request, errorMessage } from "@/lib/request";
import { Field } from "./fields";
import { Button } from "../ui/button";

type Status = { totpEnabled: boolean; recoveryCodesRemaining: number };
type Setup = { secret: string; otpauthUri: string; qr: string };

export function SecurityPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setStatus(await request<Status>("/api/admin/security", "GET"));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }
  useEffect(() => {
    let alive = true;
    request<Status>("/api/admin/security", "GET")
      .then((s) => {
        if (alive) setStatus(s);
      })
      .catch((err) => {
        if (alive) toast.error(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, []);

  async function act<T>(
    run: () => Promise<T>,
    done: (result: T) => void,
    success: string,
  ) {
    setBusy(true);
    try {
      done(await run());
      toast.success(success);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    if (fields.next !== fields.confirm) {
      toast.error("New passwords do not match.");
      return;
    }
    void act(
      () =>
        request("/api/admin/security", "POST", {
          action: "password",
          current: fields.current,
          next: fields.next,
        }),
      () => e.currentTarget.reset(),
      "Password changed. Other sessions were signed out.",
    );
  }

  return (
    <>
      <div className="admin-heading">
        <div className="eyebrow">Restaurant CMS</div>
        <h1>
          Security<i>.</i>
        </h1>
      </div>

      <form className="panel editor form-stack" onSubmit={changePassword}>
        <h2>
          <KeyRound size={18} /> Password
        </h2>
        <p>
          At least 12 characters. Changing your password signs out every other
          browser session.
        </p>
        <Field
          title="Current password"
          name="current"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
        <div className="field-grid">
          <Field
            title="New password"
            name="next"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
          <Field
            title="Confirm new password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
        </div>
        <Button disabled={busy}>Change password</Button>
      </form>

      <section className="panel editor form-stack">
        <h2>
          <ShieldCheck size={18} /> Two-factor authentication
        </h2>
        {status === null ? (
          <p>Loading…</p>
        ) : status.totpEnabled ? (
          <>
            <p>
              Enabled. Signing in requires your password plus a code from your
              authenticator app (or a recovery code).{" "}
              {status.recoveryCodesRemaining} recovery code
              {status.recoveryCodesRemaining === 1 ? "" : "s"} remaining.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                void act(
                  () =>
                    request<{ ok: boolean; recoveryCodes: string[] }>(
                      "/api/admin/security",
                      "POST",
                      {
                        action: "recovery_regenerate",
                        password: f.password,
                        code: f.code,
                      },
                    ),
                  (res) => {
                    setCodes(res.recoveryCodes);
                    e.currentTarget.reset();
                    void load();
                  },
                  "New recovery codes generated. Old ones no longer work.",
                );
              }}
            >
              <div className="form-stack">
                <Field
                  title="Password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
                <Field
                  title="Current verification code"
                  name="code"
                  type="text"
                  autoComplete="one-time-code"
                  required
                  maxLength={32}
                />
                <Button disabled={busy} variant="outline">
                  Generate new recovery codes
                </Button>
              </div>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                void act(
                  () =>
                    request("/api/admin/security", "POST", {
                      action: "totp_disable",
                      password: f.password,
                      code: f.code,
                    }),
                  () => {
                    e.currentTarget.reset();
                    void load();
                  },
                  "Two-factor authentication disabled.",
                );
              }}
            >
              <div className="form-stack">
                <Field
                  title="Password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
                <Field
                  title="Verification code or recovery code"
                  name="code"
                  type="text"
                  autoComplete="one-time-code"
                  required
                  maxLength={32}
                />
                <Button disabled={busy} variant="outline">
                  Disable two-factor authentication
                </Button>
              </div>
            </form>
          </>
        ) : setup ? (
          <>
            <p>
              Scan this QR code with your authenticator app (or enter the
              secret key manually), then confirm with a 6-digit code.
            </p>
            <Image
              src={setup.qr}
              alt="QR code for authenticator app setup"
              width={220}
              height={220}
              unoptimized
            />
            <p>
              Secret key: <code>{setup.secret}</code>{" "}
              <button
                type="button"
                className="text-link"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(setup.secret);
                    toast.success("Secret copied");
                  } catch {
                    toast.error("Copy failed — select the key to copy it.");
                  }
                }}
              >
                <Copy size={14} /> Copy
              </button>
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(new FormData(e.currentTarget));
                void act(
                  () =>
                    request<{ ok: boolean; recoveryCodes: string[] }>(
                      "/api/admin/security",
                      "POST",
                      { action: "totp_enable", code: f.code },
                    ),
                  (res) => {
                    setCodes(res.recoveryCodes);
                    setSetup(null);
                    void load();
                  },
                  "Two-factor authentication enabled.",
                );
              }}
            >
              <div className="form-stack">
                <Field
                  title="6-digit code from your app"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                />
                <Button disabled={busy}>Enable two-factor authentication</Button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p>
              Not enabled yet. After enabling, sign-in needs a 6-digit code
              from an authenticator app on your phone in addition to your
              password.
            </p>
            <Button
              disabled={busy}
              onClick={() =>
                void act(
                  () => request<Setup>("/api/admin/security", "POST", { action: "totp_setup" }),
                  setSetup,
                  "Setup code generated.",
                )
              }
            >
              Set up authenticator app
            </Button>
          </>
        )}
      </section>

      {codes && (
        <section className="panel editor form-stack" role="alert">
          <h2>Save your recovery codes</h2>
          <p>
            Each code works once if you lose access to your authenticator app.
            They are shown only now — store them somewhere safe.
          </p>
          <pre>{codes.join("\n")}</pre>
          <Button onClick={() => setCodes(null)}>I saved them</Button>
        </section>
      )}
    </>
  );
}
