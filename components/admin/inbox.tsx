"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { type EnquiryView, statuses } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Field, Area } from "./fields";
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
  return (
    <>
      <div className="admin-heading header-row">
        <div>
          <div className="eyebrow">Restaurant inbox</div>
          <h1>
            Enquiries<i>.</i>
          </h1>
        </div>
        {!edit && (
          <Button onClick={() => setEdit("new")}>
            <Plus size={16} />
            Add enquiry
          </Button>
        )}
      </div>
      {edit ? (
        <form className="panel editor form-stack" onSubmit={save}>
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
          <Area
            title="Message"
            name="message"
            defaultValue={row?.message}
            required
            minLength={8}
            maxLength={3000}
          />
          <label>
            Status
            <select name="status" defaultValue={row?.status || "New"}>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEdit(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button disabled={busy}>{busy ? "Saving…" : "Save enquiry"}</Button>
          </div>
        </form>
      ) : (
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
      )}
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
