import { v2 as cloudinary } from "cloudinary";
const url = new URL(process.env.CLOUDINARY_URL);
cloudinary.config({
  cloud_name: url.hostname,
  api_key: decodeURIComponent(url.username),
  api_secret: decodeURIComponent(url.password),
  secure: true,
});
const id = "onebite/banners/9e0b15d1-903e-457c-9785-61e353e24894";
for (const options of [
  { resource_type: "video", type: "upload" },
  { resource_type: "video", type: "upload", media_metadata: true },
  { resource_type: "video", type: "upload", image_metadata: true },
  { resource_type: "video", type: "upload", media_metadata: true, image_metadata: true },
]) {
  try {
    const asset = await cloudinary.api.resource(id, options);
    console.log("OPTIONS", JSON.stringify(options));
    console.log("KEYS", Object.keys(asset));
    console.log("DURATION", asset.duration, "MEDIA", asset.media_metadata);
  } catch (error) {
    console.log("ERROR", JSON.stringify(options), error.message);
  }
}
