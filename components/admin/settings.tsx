"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { type SiteSettings, type MediaView } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Field, Area, MediaSelect } from "./fields";
import { Button } from "../ui/button";
export function SettingsForm({
  site,
  media,
}: {
  site: SiteSettings;
  media: MediaView[];
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await request("/api/admin/settings", "PUT", {
        ...fields,
        logoId: fields.logoId || null,
        footerLogoId: fields.footerLogoId || null,
      });
      toast.success("Website settings saved");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="admin-heading">
        <div className="eyebrow">Restaurant CMS</div>
        <h1>
          Website settings<i>.</i>
        </h1>
      </div>
      <form className="panel editor form-stack" onSubmit={save}>
        <h2>Restaurant identity</h2>
        <Field
          title="Restaurant name"
          name="name"
          defaultValue={site.name}
          required
          maxLength={70}
        />
        <div className="field-grid">
          <MediaSelect
            items={media}
            name="logoId"
            title="Header logo"
            value={site.logoId}
          />
          <MediaSelect
            items={media}
            name="footerLogoId"
            title="Footer logo"
            value={site.footerLogoId}
          />
        </div>
        <Field
          title="About headline"
          name="aboutTitle"
          defaultValue={site.aboutTitle}
          required
          maxLength={100}
        />
        <Area
          title="About the restaurant"
          name="aboutText"
          defaultValue={site.aboutText}
          required
          maxLength={4000}
        />
        <h2>Homepage sections</h2>
        <Field
          title="Featured menu heading"
          name="menuHeading"
          defaultValue={site.menuHeading}
          required
          maxLength={80}
        />
        <Field
          title="Offers heading"
          name="offersHeading"
          defaultValue={site.offersHeading}
          required
          maxLength={80}
        />
        <Field
          title="Testimonials heading"
          name="reviewsHeading"
          defaultValue={site.reviewsHeading}
          required
          maxLength={80}
        />
        <h2>Contact & directions</h2>
        <Field
          title="Location or street address"
          name="location"
          defaultValue={site.location}
          required
          maxLength={150}
        />
        <Field
          title="Google Maps search (place name, address or coordinates)"
          name="mapQuery"
          defaultValue={site.mapQuery}
          required
          maxLength={200}
        />
        <div className="field-grid">
          <Field
            title="Mobile number"
            name="phone"
            type="tel"
            defaultValue={site.phone}
          />
          <Field
            title="WhatsApp number with country code"
            name="whatsapp"
            defaultValue={site.whatsapp}
            pattern="[1-9][0-9]{6,14}"
            inputMode="tel"
          />
        </div>
        <Field
          title="Email address"
          name="email"
          type="email"
          defaultValue={site.email}
        />
        <div className="field-grid">
          <Field
            title="Short opening hours (footer)"
            name="openingHoursShort"
            defaultValue={site.openingHoursShort}
            placeholder="Mon–Sun · 11am–11pm"
            maxLength={120}
          />
          <Field
            title="Full opening hours (contact page)"
            name="openingHours"
            defaultValue={site.openingHours}
            placeholder="Monday to Sunday, 11:00 am – 11:00 pm"
            maxLength={180}
          />
        </div>
        <h2>Social media</h2>
        <div className="field-grid">
          <Field
            title="Facebook page URL"
            name="facebookUrl"
            type="url"
            defaultValue={site.facebookUrl}
            placeholder="https://www.facebook.com/your-page"
            maxLength={2048}
          />
          <Field
            title="Instagram profile URL"
            name="instagramUrl"
            type="url"
            defaultValue={site.instagramUrl}
            placeholder="https://www.instagram.com/your-profile"
            maxLength={2048}
          />
        </div>
        <h2>Legal pages</h2>
        <Area
          title="Privacy Policy (leave empty for the standard policy)"
          name="privacyText"
          defaultValue={site.privacyText}
          maxLength={8000}
          rows={6}
        />
        <Area
          title="Terms & Conditions (leave empty for the standard terms)"
          name="termsText"
          defaultValue={site.termsText}
          maxLength={8000}
          rows={6}
        />
        <h2>Search appearance</h2>
        <Field
          title="Homepage title"
          name="seoTitle"
          defaultValue={site.seoTitle}
          required
          maxLength={100}
        />
        <Area
          title="Meta description"
          name="seoDescription"
          defaultValue={site.seoDescription}
          required
          maxLength={300}
        />
        <Button disabled={busy}>
          <Save size={16} />
          {busy ? "Saving…" : "Save settings"}
        </Button>
      </form>
    </>
  );
}
