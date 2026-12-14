"use client";
import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { request, errorMessage } from "@/lib/request";
import { Button } from "./ui/button";
export function EnquiryForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      await request(
        "/api/enquiries",
        "POST",
        Object.fromEntries(new FormData(form)),
      );
      form.reset();
      setMessage("Your enquiry has reached the restaurant.");
      toast.success("Enquiry received");
    } catch (e) {
      setMessage(errorMessage(e));
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel form-stack" onSubmit={submit}>
      <h2>Send an enquiry</h2>
      <label>
        Your name
        <input required name="name" maxLength={100} autoComplete="name" />
      </label>
      <label>
        Email address
        <input
          required
          name="email"
          type="email"
          maxLength={254}
          autoComplete="email"
        />
      </label>
      <label>
        Message
        <textarea
          required
          name="message"
          rows={5}
          minLength={8}
          maxLength={3000}
        />
      </label>
      <Button disabled={busy}>
        {busy ? "Sending…" : "Send enquiry"}
        <Send size={16} />
      </Button>
      <div aria-live="polite">{message}</div>
    </form>
  );
}
