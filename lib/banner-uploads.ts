import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { cloud } from "./cloud";
import { HttpError } from "./http";
import { cleanMedia } from "./media";
import { bannerLimits, bannerMime, type MediaType } from "./banner-types";
import type { Prisma } from "@/generated/prisma/client";

const declaration = z.object({
  mediaType: z.enum(["image","video"]), mime: z.enum(Object.keys(bannerMime) as [keyof typeof bannerMime,...(keyof typeof bannerMime)[]]),
  bytes: z.number().int().positive(),
}).strict();

export async function signBannerUpload(adminId: string, input: unknown) {
  const { mediaType, mime, bytes } = declaration.parse(input);
  if (!mime.startsWith(mediaType + "/") || bytes > bannerLimits[mediaType]) throw new HttpError(422,"Unsupported file type or size.");
  const format = bannerMime[mime];
  const client = cloud();
  const {cloud_name, api_key, api_secret} = client.config();
  // Cloudinary excludes max_file_size from the signature string; it still
  // rejects files above the limit, and verification checks the actual bytes.
  const params = {
    public_id: "onebite/banners/"+randomUUID(),
    timestamp: String(Math.floor(Date.now()/1000)),
    allowed_formats: format,
    overwrite: "false",
  };
  const signature = client.utils.api_sign_request(params, api_secret!);
  const ticket = await db.bannerUpload.create({data:{adminId,publicId:params.public_id,mediaType,format,bytes,expiresAt:new Date(Date.now()+2*3600000)}});
  return {id:ticket.id,endpoint:"https://api.cloudinary.com/v1_1/"+cloud_name+"/"+mediaType+"/upload",fields:{...params,max_file_size:String(bannerLimits[mediaType]),api_key:api_key!,signature}};
}

export async function verifyBannerUpload(id:string,adminId:string,expected:MediaType) {
  const ticket = await db.bannerUpload.findFirst({where:{id,adminId,abandoned:false,expiresAt:{gt:new Date()},mediaType:expected}});
  if(!ticket) throw new HttpError(422,"Upload expired or unavailable. Choose the file again.");
  let asset;
  try {
    asset = await cloud().api.resource(ticket.publicId,{
      resource_type:expected,
      type:"upload",
      // Cloudinary only reports duration when media metadata is requested.
      ...(expected==="video"?{media_metadata:true}:{}),
    });
  }
  catch { throw new HttpError(422,"Cloudinary could not verify the upload. Wait a moment and retry."); }
  if(asset.public_id!==ticket.publicId || asset.resource_type!==expected || asset.type!=="upload" || asset.format!==ticket.format ||
    !Number.isSafeInteger(asset.bytes) || asset.bytes<=0 || asset.bytes>bannerLimits[expected] || asset.bytes!==ticket.bytes ||
    !(asset.width>0 && asset.height>0) || (expected==="video" && !(asset.duration>0)) ||
    typeof asset.secure_url!=="string" || !asset.secure_url.startsWith("https://res.cloudinary.com/")) {
    throw new HttpError(422,"Uploaded media did not match its declared format, size or dimensions.");
  }
  return {id,publicId:ticket.publicId,mediaType:expected,url:asset.secure_url as string};
}

export async function consumeUpload(tx:Prisma.TransactionClient,id:string,adminId:string){
  const used=await tx.bannerUpload.deleteMany({where:{id,adminId,abandoned:false,expiresAt:{gt:new Date()}}});
  if(!used.count) throw new HttpError(409,"Upload has already been used or expired.");
}
export async function queueRemoval(tx:Prisma.TransactionClient, publicId:string, resourceType:MediaType) {
  await tx.mediaCleanup.upsert({where:{publicId},create:{publicId,resourceType},update:{}});
}
export async function abandonUpload(id:string,adminId:string) {
  const ticket=await db.bannerUpload.update({where:{id,adminId},data:{abandoned:true}});
  // Keep the ticket until its signature expires in case an in-flight upload finishes after cancellation.
  try {await cloud().uploader.destroy(ticket.publicId,{resource_type:ticket.mediaType,invalidate:true});} catch { /* The expired-ticket sweep will retry. */ }
}
export async function sweepBannerUploads() {
  const expired=await db.bannerUpload.findMany({where:{expiresAt:{lte:new Date()}},take:25,orderBy:{expiresAt:"asc"}});
  await db.$transaction(async tx=>{
    for(const t of expired){
      const removed=await tx.bannerUpload.deleteMany({where:{id:t.id,expiresAt:{lte:new Date()}}});
      if(removed.count) await queueRemoval(tx,t.publicId,t.mediaType);
    }
  });
  await cleanMedia();
}
