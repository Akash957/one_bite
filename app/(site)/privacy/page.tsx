import { settings } from "@/lib/content";
import { PageHead } from "@/components/sections";
import { LegalContact, PolicyBody } from "@/components/legal";
export const metadata = { title: "Privacy Policy" };
export default async function Privacy() {
  const site = await settings();
  return (
    <>
      <PageHead label="Your details, respected" title="Privacy Policy" />
      <article className="wrap sub-section legal-page">
        <p className="legal-updated">
          Last updated{" "}
          {new Date().toLocaleDateString("en-IN", {
            year: "numeric",
            month: "long",
          })}
        </p>
        {site.privacyText.trim() ? (
          <PolicyBody text={site.privacyText} />
        ) : (
          <div className="legal-prose">
            <p>
              {site.name} respects your privacy. This policy explains what we
              collect through this website, why we collect it and the choices
              you have. It applies to the public website and the staff content
              system.
            </p>
            <p>
              When you send an enquiry, we collect the name, email address and
              message you choose to share. We use those details only to respond
              to your question, help with a booking or keep a record of the
              conversation. Enquiries are not used for advertising.
            </p>
            <p>
              The public website stores your light or dark theme preference in
              your browser. Staff sign-in uses a secure, HTTP-only session
              cookie that expires after eight hours. We do not run advertising
              trackers or sell personal information.
            </p>
            <p>
              We use service providers for hosting, the database and media
              delivery. Cloudinary delivers restaurant photos and videos, and
              Google Maps supplies the embedded map on the contact page. Those
              providers may process technical data such as your IP address to
              deliver their services. Following an external link takes you to a
              site with its own privacy policy.
            </p>
            <p>
              We keep enquiries only as long as needed for restaurant
              operations and delete them when they are no longer useful. You can
              ask us to access, correct or remove the details you sent by
              contacting the restaurant. If you are a minor, please use this
              website with a parent or guardian.
            </p>
          </div>
        )}
        <LegalContact site={site} />
      </article>
    </>
  );
}
