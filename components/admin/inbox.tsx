"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { type EnquiryView, statuses } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Field, Area, StatusField } from "./fields";
import {
  EditorCard,
  EditorHeading,
  EditorLayout,
  SaveBar,
} from "./editor";
import { Button } from "../ui/button";
import { Confirm } from "../ui/confirm";

export function Inbox({ messages }: { messages: EnquiryView[] }) {
  const [edit, setEdit] = useState<EnquiryView | "new" | null>(null);
  const [remove, setRemove] = useState<EnquiryView | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const router = useRouter();
  const row = edit === "new" ? null : edit;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await request(
        "/api/admin/enquiries" + (row ? "/" + row.id : ""),
        row ? "PUT" : "POST",
        data,
      );
      setEdit(null);
      toast.success("Enquiry saved");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  async function destroy() {
    if (!remove) return;
    setBusy(true);
    try {
      await request("/api/admin/enquiries/" + remove.id, "DELETE");
      toast.success("Enquiry deleted");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemove(null);
      setBusy(false);
    }
  }
  const visible = messages.filter((m) => !filter || m.status === filter);
  if (edit)
    return (
      <>
        <EditorHeading
          eyebrow="Restaurant inbox"
          title={row ? "Edit enquiry" : "New enquiry"}
          description="Keep the guest details, message and follow-up status together."
          action={
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              <ArrowLeft size={16} />
              Back to enquiries
            </Button>
          }
        />
        <form className="admin-editor form-stack" onSubmit={save}>
          <fieldset className="editor-fieldset" disabled={busy}>
            <EditorLayout
              aside={
                <EditorCard
                  step="03"
                  title="Status"
                  description="Track where this enquiry stands."
                >
                  <StatusField value={row?.status ?? "New"} />
                </EditorCard>
              }
            >
              <EditorCard
                step="01"
                title="Guest details"
                description="Who sent the message."
              >
                <div className="field-grid">
                  <Field
                    title="Name"
                    name="name"
                    defaultValue={row?.name}
                    required
                    maxLength={100}
                  />
                  <Field
                    title="Email"
                    name="email"
                    type="email"
                    defaultValue={row?.email}
                    required
                    maxLength={254}
                  />
                </div>
              </EditorCard>
              <EditorCard
                step="02"
                title="Message"
                description="The enquiry as it was received from the website."
              >
                <Area
                  title="Message"
                  name="message"
                  defaultValue={row?.message}
                  required
                  minLength={8}
                  maxLength={3000}
                  rows={7}
                />
              </EditorCard>
            </EditorLayout>
          </fieldset>
          <SaveBar
            note={
              row
                ? "Changes are saved to the enquiry log."
                : "The enquiry appears in the inbox once saved."
            }
            busy={busy}
            onCancel={() => setEdit(null)}
            saveLabel="Save enquiry"
          />
        </form>
      </>
    );
  return (
    <>
      <EditorHeading
        eyebrow="Restaurant inbox"
        title="Enquiries"
        description="Messages and requests submitted through the website contact form."
        action={
          <Button onClick={() => setEdit("new")}>
            <Plus size={16} />
            Add enquiry
          </Button>
        }
      />
      <div className="panel records">
        <label className="form-stack">
          Filter by status
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {visible.map((m) => (
          <div className="record" key={m.id}>
            <div className="record-title">
              <strong>{m.name}</strong>
              <small>
                {m.email} ·{" "}
                {new Intl.DateTimeFormat("en-IN", {
                  timeZone: "Asia/Kolkata",
                }).format(new Date(m.createdAt))}
              </small>
              <p>{m.message}</p>
            </div>
            <span className="record-status">{m.status}</span>
            <div className="row-actions">
              <button
                aria-label={"Edit enquiry from " + m.name}
                onClick={() => setEdit(m)}
              >
                <Pencil size={16} />
              </button>
              <button
                disabled={busy}
                aria-label={"Delete enquiry from " + m.name}
                onClick={() => setRemove(m)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
        {!visible.length && (
          <p className="empty-list">No enquiries in this view.</p>
        )}
      </div>
      <Confirm
        open={!!remove}
        onOpenChange={(o) => {
          if (!o) setRemove(null);
        }}
        title="Delete enquiry?"
        onConfirm={destroy}
      >
        The message from {remove?.name} will be permanently removed.
      </Confirm>
    </>
  );
}
