import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export function cloud() {
  if (!process.env.CLOUDINARY_URL)
    throw new Error("Cloudinary configuration is required");
  const url = new URL(process.env.CLOUDINARY_URL);
  cloudinary.config({
    cloud_name: url.hostname,
    api_key: decodeURIComponent(url.username),
    api_secret: decodeURIComponent(url.password),
    secure: true,
  });
  return cloudinary;
}
export async function uploadImage(buffer: Buffer) {
  const client = cloud();
  return new Promise<{ publicId: string; url: string }>((resolve, reject) => {
    client.uploader
      .upload_stream(
        {
          public_id: "onebite/uploads/" + randomUUID(),
          resource_type: "image",
          format: "webp",
          overwrite: false,
        },
        (err, result) => {
          if (err || !result) return reject(new Error("Image upload failed"));
          resolve({ publicId: result.public_id, url: result.secure_url });
        },
      )
      .end(buffer);
  });
}
