import { settings } from "@/lib/content";
import { PageHead } from "@/components/sections";
import { LegalContact, PolicyBody } from "@/components/legal";
export const metadata = { title: "Terms & Conditions" };
export default async function Terms() {
  const site = await settings();
  return (
    <>
      <PageHead label="The fine print" title="Terms & Conditions" />
      <article className="wrap sub-section legal-page">
        <p className="legal-updated">
          Last updated{" "}
          {new Date().toLocaleDateString("en-IN", {
            year: "numeric",
            month: "long",
          })}
        </p>
        {site.termsText.trim() ? (
          <PolicyBody text={site.termsText} />
        ) : (
          <div className="legal-prose">
            <p>
              These terms govern your use of the {site.name} website. By
              browsing the site or sending an enquiry, you agree to use it
              lawfully and respectfully. If you do not agree, please stop using
              the website.
            </p>
            <p>
              Menu items, prices, offers and opening hours are shown for
              information and may change without notice. Photographs are
              illustrative, and sample content is labelled in the staff system.
              Please contact the restaurant for current prices, availability and
              allergy information before ordering.
            </p>
            <p>
              An online enquiry is a request for the restaurant to contact you;
              it is not a confirmed table reservation. A booking is confirmed
              only after the restaurant speaks with you by phone, WhatsApp or
              another agreed channel.
            </p>
            <p>
              The site&apos;s text, photographs, logo and design belong to{" "}
              {site.name} or their respective owners. You may view and share
              links to the site, but you may not copy, resell or misrepresent
              its content without permission. Links to third-party websites are
              provided for convenience and do not imply endorsement.
            </p>
            <p>
              We work to keep the website accurate and available, but it is
              provided on an &quot;as is&quot; basis. To the extent permitted by
              law, {site.name} is not liable for indirect loss arising from use
              of the website or reliance on its content. These terms are
              governed by the laws of India, with courts in Bihar having
              jurisdiction.
            </p>
          </div>
        )}
        <LegalContact site={site} />
      </article>
    </>
  );
}
