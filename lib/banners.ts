import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { order,withMedia } from "./content";
import { HttpError } from "./http";
import { entryInput } from "./validation";
import { consumeUpload,queueRemoval,verifyBannerUpload } from "./banner-uploads";
import { cleanMedia } from "./media";

export const withBanner = {...withMedia,banner:true} as const;
export function listBanners(activeOnly=false){
  return db.entry.findMany({where:{kind:"banners",...(activeOnly?{published:true}:{})},include:withBanner,orderBy:[...order]});
}
const buttonUrl=z.string().trim().min(1).max(2048).refine(value=>{
  if(/[\\\s\u0000-\u001f]/u.test(value)) return false;
  if(value.startsWith("/")) return !value.startsWith("//");
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}
},"Use a site path such as /menu or a full HTTPS URL.");
const inputSchema=entryInput("banners").safeExtend({
  mediaType:z.enum(["image","video"]).optional(),uploadId:z.uuid().optional(),posterUploadId:z.uuid().optional(),clearPoster:z.boolean().optional(),
  buttonText:z.string().trim().min(1).max(80).optional(),buttonUrl:buttonUrl.optional(),autoplay:z.boolean().optional(),loop:z.boolean().optional(),muted:z.boolean().optional(),
  expectedUpdatedAt:z.iso.datetime().optional(),
});
const whereBanner=(id:string)=>({id,kind:"banners" as const});
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable} as const;

export async function saveBanner(id:string|undefined,adminId:string,input:unknown){
  const data=inputSchema.parse(input);
  const {mediaType,uploadId,posterUploadId,clearPoster,buttonText,buttonUrl,autoplay,loop,muted,expectedUpdatedAt,mediaId,...entry}=data;
  if(uploadId && mediaId) throw new HttpError(422,"Choose one primary asset.");
  if(posterUploadId && clearPoster) throw new HttpError(422,"Choose or clear the poster.");
  const [upload,poster]=await Promise.all([
    uploadId?verifyBannerUpload(uploadId,adminId,mediaType??"image"):null,
    posterUploadId?verifyBannerUpload(posterUploadId,adminId,"image"):null,
  ]);
  const result=await db.$transaction(async tx=>{
    const previous=id ? await tx.entry.findUniqueOrThrow({where:whereBanner(id),include:withBanner}):null;
    if(previous && expectedUpdatedAt && previous.updatedAt.toISOString()!==expectedUpdatedAt) throw new HttpError(409,"Banner changed in another editor. Reopen it to see the latest version.");
    const old=previous?.banner;
    const library=mediaId ? await tx.media.findUniqueOrThrow({where:{id:mediaId}}):null;
    const type=upload?.mediaType??(library?"image":old?.mediaType??"image");
    const url=upload?.url??library?.url??old?.mediaUrl??previous?.media?.url;
    if(!url || (mediaType && type!==mediaType)) throw new HttpError(422,"Choose a matching banner image or video.");
    const linkedMedia=upload?null:library?.id??previous?.mediaId??null;
    const publicId=upload?.publicId??(library?library.publicId:old?.publicId??null);
    if(upload) await consumeUpload(tx,upload.id,adminId);
    if(poster) await consumeUpload(tx,poster.id,adminId);
    const fields={mediaType:type,mediaUrl:url,publicId,posterUrl:poster?.url??(clearPoster?null:old?.posterUrl??null),posterPublicId:poster?.publicId??(clearPoster?null:old?.posterPublicId??null),
      buttonText:buttonText??old?.buttonText??"Explore menu",buttonUrl:buttonUrl??old?.buttonUrl??"/menu",autoplay:autoplay??old?.autoplay??true,loop:loop??old?.loop??true,muted:muted??old?.muted??true};
    const updated=id ? await tx.entry.update({where:whereBanner(id),data:{...entry,mediaId:linkedMedia,banner:{upsert:{create:fields,update:fields}}},include:withBanner})
      :await tx.entry.create({data:{...entry,kind:"banners",mediaId:linkedMedia,banner:{create:fields}},include:withBanner});
    if(old?.publicId && !previous?.mediaId && old.publicId!==publicId) await queueRemoval(tx,old.publicId,old.mediaType);
    if(old?.posterPublicId && old.posterPublicId!==fields.posterPublicId) await queueRemoval(tx,old.posterPublicId,"image");
    return updated;
  },serial);
  await cleanMedia();return result;
}
export async function deleteBanner(id:string) {
  await db.$transaction(async tx=>{
    const row=await tx.entry.delete({where:whereBanner(id),include:{banner:true}});
    if(row.banner?.publicId && !row.mediaId) await queueRemoval(tx,row.banner.publicId,row.banner.mediaType);
    if(row.banner?.posterPublicId) await queueRemoval(tx,row.banner.posterPublicId,"image");
  },serial);
  await cleanMedia();return {ok:true};
}
export async function changeBanner(id:string,input:unknown){
  const action=z.union([z.object({published:z.boolean()}).strict(),z.object({move:z.enum(["up","down"])}).strict()]).parse(input);
  if("published" in action) return db.entry.update({where:whereBanner(id),data:action,include:withBanner});
  await db.$transaction(async tx=>{
    const rows=await tx.entry.findMany({where:{kind:"banners"},orderBy:[...order],select:{id:true,position:true}});
    const index=rows.findIndex(row=>row.id===id);
    if(index<0)throw new HttpError(404,"Banner no longer exists.");
    const other=index+(action.move==="up"?-1:1);
    if(other<0||other>=rows.length)return;
    [rows[index],rows[other]]=[rows[other],rows[index]];
    for(const [position,row] of rows.entries())if(row.position!==position) await tx.entry.update({where:{id:row.id},data:{position}});
  },serial);
  return {ok:true};
}
