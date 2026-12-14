import { published } from "@/lib/content";
import { PageHead } from "@/components/sections";
import { Picture } from "@/components/picture";
export const metadata = { title: "Restaurant gallery" };
export default async function Page() {
  const images = await published("gallery");
  return (
    <>
      <PageHead label="Inside One Bite" title="The gallery" />
      <div className="wrap sub-section gallery-grid">
        {images.length ? (
          images.map((g) => (
            <figure key={g.id}>
              <div>
                <Picture
                  media={g.media}
                  sizes="(max-width: 620px) 100vw, 50vw"
                />
              </div>
              <figcaption>{g.title}</figcaption>
            </figure>
          ))
        ) : (
          <p>Restaurant photos will appear here.</p>
        )}
      </div>
    </>
  );
}
