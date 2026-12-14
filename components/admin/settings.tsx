"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { type SiteSettings, type MediaView } from "@/lib/catalog";
import { request, errorMessage } from "@/lib/request";
import { Field, Area, MediaSelect } from "./fields";
import {
  EditorCard,
  EditorHeading,
  EditorLayout,
  SaveBar,
} from "./editor";

export function SettingsForm({
  site,
  media,
}: {
  site: SiteSettings;
  media: MediaView[];
}) {
  const [busy, setBusy] = useState(false);
  const [seoTitle, setSeoTitle] = useState(site.seoTitle);
  const [seoDescription, setSeoDescription] = useState(site.seoDescription);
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
      <EditorHeading
        eyebrow="Restaurant CMS"
        title="Website settings"
        description="Restaurant details, homepage copy and contact information used across the public website."
      />
      <form className="admin-editor form-stack" onSubmit={save}>
        <fieldset className="editor-fieldset" disabled={busy}>
          <EditorLayout
            stickySide={false}
            aside={
              <>
                <EditorCard
                  step="05"
                  title="Social media"
                  description="Links used in the footer and on the contact page."
                >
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
                </EditorCard>
                <EditorCard
                  step="06"
                  title="Search appearance"
                  description="How the homepage appears in search results."
                >
                  <Field
                    title="Homepage title"
                    name="seoTitle"
                    defaultValue={site.seoTitle}
                    onInput={(e) => setSeoTitle(e.currentTarget.value)}
                    required
                    maxLength={100}
                    hint="Keep it under 60 characters for the best fit."
                  />
                  <Area
                    title="Meta description"
                    name="seoDescription"
                    defaultValue={site.seoDescription}
                    onInput={(e) => setSeoDescription(e.currentTarget.value)}
                    required
                    maxLength={300}
                    hint="A short summary shown under the title."
                  />
                  <div className="seo-preview">
                    <span className="seo-preview-label">
                      Search preview
                    </span>
                    <strong>{seoTitle || "Homepage title"}</strong>
                    <p>
                      {seoDescription ||
                        "Add a short description to preview it here."}
                    </p>
                  </div>
                </EditorCard>
              </>
            }
          >
            <EditorCard
              step="01"
              title="Restaurant identity"
              description="The name, logo and story shown across the site."
            >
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
                  variant="strip"
                />
                <MediaSelect
                  items={media}
                  name="footerLogoId"
                  title="Footer logo"
                  value={site.footerLogoId}
                  variant="strip"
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
                rows={5}
              />
            </EditorCard>
            <EditorCard
              step="02"
              title="Homepage sections"
              description="Headings for the main blocks on the homepage."
            >
              <div className="field-grid">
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
              </div>
              <Field
                title="Testimonials heading"
                name="reviewsHeading"
                defaultValue={site.reviewsHeading}
                required
                maxLength={80}
              />
            </EditorCard>
            <EditorCard
              step="03"
              title="Contact & directions"
              description="Shown in the footer and on the contact page."
            >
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
                hint="Used to place the pin on the contact page map."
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
            </EditorCard>
            <EditorCard
              step="04"
              title="Legal pages"
              description="Leave a field empty to use the standard policy text."
            >
              <Area
                title="Privacy Policy"
                name="privacyText"
                defaultValue={site.privacyText}
                maxLength={8000}
                rows={6}
                hint="Shown on /privacy when filled in."
              />
              <Area
                title="Terms & Conditions"
                name="termsText"
                defaultValue={site.termsText}
                maxLength={8000}
                rows={6}
                hint="Shown on /terms when filled in."
              />
            </EditorCard>
          </EditorLayout>
        </fieldset>
        <SaveBar
          note="Changes update the public website immediately."
          busy={busy}
          saveLabel="Save settings"
        />
      </form>
    </>
  );
}
