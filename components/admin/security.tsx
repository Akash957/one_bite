"use client";
import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { Copy, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { request, errorMessage } from "@/lib/request";
import { Field } from "./fields";
import { EditorCard, EditorHeading, EditorLayout } from "./editor";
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
      <EditorHeading
        eyebrow="Restaurant CMS"
        title="Security"
        description="Protect the staff dashboard with a strong password and two-factor authentication."
      />
      <EditorLayout
        aside={
          <EditorCard
            title="Protection status"
            description="A quick look at this account’s security."
          >
            <ul className="security-list">
              <li>
                <span>Password</span>
                <strong className="security-pill is-on">Set</strong>
              </li>
              <li>
                <span>Two-factor authentication</span>
                {status === null ? (
                  <span className="security-pill">Checking…</span>
                ) : status.totpEnabled ? (
                  <span className="security-pill is-on">Enabled</span>
                ) : (
                  <span className="security-pill is-off">Off</span>
                )}
              </li>
              <li>
                <span>Recovery codes</span>
                <strong className="security-code-count">
                  {status ? status.recoveryCodesRemaining : "—"}
                </strong>
              </li>
            </ul>
            <p className="field-hint">
              Recovery codes are single-use keys that get you back in if you
              lose your authenticator app.
            </p>
          </EditorCard>
        }
      >
        <form className="form-stack" onSubmit={changePassword}>
          <fieldset className="editor-fieldset" disabled={busy}>
            <EditorCard
              step="01"
              title="Password"
              description="At least 12 characters. Changing your password signs out every other browser session."
            >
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
                  hint="Use a mix of letters, numbers and symbols."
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
              <div className="editor-actions">
                <Button disabled={busy}>Change password</Button>
              </div>
            </EditorCard>
          </fieldset>
        </form>

        <section className="panel editor-card">
          <header className="editor-card-head">
            <span className="editor-step" aria-hidden="true">
              02
            </span>
            <div className="editor-card-title">
              <h2>Two-factor authentication</h2>
              <p>
                A second step at sign-in, powered by an authenticator app.
              </p>
            </div>
          </header>
          <div className="editor-card-body">
            {status === null ? (
              <p className="field-hint">Loading security status…</p>
            ) : status.totpEnabled ? (
              <>
                <div className="security-banner is-on">
                  <ShieldCheck size={20} aria-hidden="true" />
                  <div>
                    <strong>Two-factor authentication is on</strong>
                    <p>
                      Signing in requires your password plus a 6-digit code from
                      your authenticator app.{" "}
                      {status.recoveryCodesRemaining} recovery code
                      {status.recoveryCodesRemaining === 1 ? "" : "s"}{" "}
                      remaining.
                    </p>
                  </div>
                </div>
                <form
                  className="form-stack"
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
                  <fieldset className="editor-fieldset" disabled={busy}>
                    <div className="editor-subcard">
                      <div className="editor-subcard-head">
                        <h3>Recovery codes</h3>
                        <p>
                          Generate a fresh set if you have used or lost your
                          current codes.
                        </p>
                      </div>
                      <div className="field-grid">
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
                      </div>
                      <div className="editor-actions">
                        <Button variant="outline" disabled={busy}>
                          Generate new recovery codes
                        </Button>
                      </div>
                    </div>
                  </fieldset>
                </form>
                <form
                  className="form-stack"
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
                  <fieldset className="editor-fieldset" disabled={busy}>
                    <div className="editor-subcard">
                      <div className="editor-subcard-head">
                        <h3>Turn off two-factor authentication</h3>
                        <p>
                          You will only need your password to sign in after
                          this.
                        </p>
                      </div>
                      <div className="field-grid">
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
                      </div>
                      <div className="editor-actions">
                        <Button variant="outline" disabled={busy}>
                          Disable two-factor authentication
                        </Button>
                      </div>
                    </div>
                  </fieldset>
                </form>
              </>
            ) : setup ? (
              <>
                <p className="field-hint">
                  Scan this QR code with your authenticator app, or enter the
                  secret key manually, then confirm with a 6-digit code.
                </p>
                <div className="security-qr">
                  <Image
                    src={setup.qr}
                    alt="QR code for authenticator app setup"
                    width={200}
                    height={200}
                    unoptimized
                  />
                  <div className="security-qr-copy">
                    <span>Secret key</span>
                    <code>{setup.secret}</code>
                    <button
                      type="button"
                      className="text-link"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(setup.secret);
                          toast.success("Secret copied");
                        } catch {
                          toast.error(
                            "Copy failed — select the key to copy it.",
                          );
                        }
                      }}
                    >
                      <Copy size={14} /> Copy key
                    </button>
                  </div>
                </div>
                <form
                  className="form-stack"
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
                  <fieldset className="editor-fieldset" disabled={busy}>
                    <Field
                      title="6-digit code from your app"
                      name="code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                    />
                    <div className="editor-actions">
                      <Button disabled={busy}>
                        Enable two-factor authentication
                      </Button>
                    </div>
                  </fieldset>
                </form>
              </>
            ) : (
              <>
                <div className="security-banner is-off">
                  <KeyRound size={20} aria-hidden="true" />
                  <div>
                    <strong>Two-factor authentication is off</strong>
                    <p>
                      Add a second step to sign-in. After enabling, you will
                      need a 6-digit code from your phone in addition to your
                      password.
                    </p>
                  </div>
                </div>
                <div className="editor-actions">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () =>
                          request<Setup>("/api/admin/security", "POST", {
                            action: "totp_setup",
                          }),
                        setSetup,
                        "Setup code generated.",
                      )
                    }
                  >
                    Set up authenticator app
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>

        {codes && (
          <EditorCard
            title="Save your recovery codes"
            description="Each code works once if you lose access to your authenticator app."
          >
            <p className="field-hint">
              They are shown only now — store them somewhere safe.
            </p>
            <pre className="recovery-codes">{codes.join("\n")}</pre>
            <div className="editor-actions">
              <Button onClick={() => setCodes(null)}>I saved them</Button>
            </div>
          </EditorCard>
        )}
      </EditorLayout>
    </>
  );
}
