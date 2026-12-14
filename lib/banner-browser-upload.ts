import { acceptBanner,bannerLimits,type MediaType } from "./banner-types";
import { request } from "./request";

export function fileError(file: File, type: MediaType) {
  if(!acceptBanner[type].split(",").includes(file.type)) return type==="image"?"Choose a JPG, PNG or WebP image.":"Choose an MP4 or WebM video.";
  if(!file.size || file.size>bannerLimits[type]) return "Choose a nonempty file up to "+(bannerLimits[type]/1024**2)+" MiB.";
  return "";
}
type Signature={id:string;endpoint:string;fields:Record<string,string>};
export async function directUpload(file:File,type:MediaType,onProgress:(value:number)=>void,signal:AbortSignal,reserved:(id:string)=>void){
  const error=fileError(file,type);if(error)throw Error(error);
  const signed=await request<Signature>("/api/admin/banner-uploads","POST",{mediaType:type,mime:file.type,bytes:file.size});
  reserved(signed.id);
  const chunkSize=8*1024**2;
  const chunked=type==="video" && file.size>chunkSize;
  for(let start=0; start<file.size;){
    signal.throwIfAborted();
    const end=chunked?Math.min(file.size,start+chunkSize):file.size;
    const form=new FormData();
    for(const [key,value] of Object.entries(signed.fields))form.append(key,value);
    form.append("file",chunked?file.slice(start,end,file.type):file,file.name);
    await new Promise<void>((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      const abort=()=>xhr.abort();
      xhr.open("POST",signed.endpoint);
      if(chunked){
        xhr.setRequestHeader("X-Unique-Upload-Id",signed.id);
        xhr.setRequestHeader("Content-Range","bytes "+start+"-"+(end-1)+"/"+file.size);
      }
      xhr.timeout=180000;
      xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.min(99,Math.round((start+(end-start)*e.loaded/e.total)*100/file.size)));};
      xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error("Cloudinary rejected the upload. Check the file and account size limit, then retry."));
      xhr.onerror=()=>reject(Error("The upload connection was interrupted. Please retry."));
      xhr.ontimeout=()=>reject(Error("The upload timed out. Please retry."));
      xhr.onabort=()=>reject(Error("Upload cancelled."));
      xhr.onloadend=()=>signal.removeEventListener("abort",abort);
      signal.addEventListener("abort",abort,{once:true});
      xhr.send(form);
    });
    start=end;
  }
  onProgress(100);return signed.id;
}
