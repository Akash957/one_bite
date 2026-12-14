import type { ReactNode } from "react";
import { Save } from "lucide-react";
import { Button } from "../ui/button";

export function EditorHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-heading header-row">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title}
          <i>.</i>
        </h1>
        {description && <p className="admin-subtitle">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EditorLayout({
  children,
  aside,
  sideFirst = false,
  stickySide = true,
}: {
  children: ReactNode;
  aside?: ReactNode;
  sideFirst?: boolean;
  stickySide?: boolean;
}) {
  return (
    <div
      className={
        "editor-layout" +
        (sideFirst ? " side-first" : "") +
        (stickySide ? "" : " side-static")
      }
    >
      <div className="editor-layout-main">{children}</div>
      {aside && <aside className="editor-layout-side">{aside}</aside>}
    </div>
  );
}

export function EditorCard({
  step,
  title,
  description,
  aside,
  className,
  children,
}: {
  step?: string;
  title: string;
  description?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={"panel editor-card" + (className ? " " + className : "")}
    >
      <header className="editor-card-head">
        {step && (
          <span className="editor-step" aria-hidden="true">
            {step}
          </span>
        )}
        <div className="editor-card-title">
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {aside}
      </header>
      <div className="editor-card-body">{children}</div>
    </section>
  );
}

export function SwitchField({
  name,
  title,
  description,
  defaultChecked,
}: {
  name: string;
  title: string;
  description?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="switch-row">
      <span className="switch-copy">
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="switch">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} />
        <span aria-hidden="true" />
      </span>
    </label>
  );
}

export function SaveBar({
  note,
  busy,
  onCancel,
  cancelLabel = "Cancel",
  saveLabel,
  savingLabel = "Saving…",
}: {
  note: string;
  busy: boolean;
  onCancel?: () => void;
  cancelLabel?: string;
  saveLabel: string;
  savingLabel?: string;
}) {
  return (
    <div className="admin-savebar">
      <div className="savebar-status" role="status" aria-live="polite">
        <span className="savebar-note">{note}</span>
      </div>
      <div className="savebar-actions">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
        <Button disabled={busy}>
          {busy ? (
            savingLabel
          ) : (
            <>
              <Save size={16} />
              {saveLabel}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
