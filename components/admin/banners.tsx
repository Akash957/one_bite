"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowUp,ArrowDown,Film,ImageIcon,Plus,Pencil,Trash2,Eye,EyeOff} from "lucide-react";
import {toast} from "sonner";
import type {BannerView} from "@/lib/banner-types";
import type {MediaView} from "@/lib/catalog";
import {request,errorMessage} from "@/lib/request";
import {BannerEditor,bannerThumbnail,PreviewImage} from "./banner-editor";
import {Button} from "../ui/button";
import {Confirm} from "../ui/confirm";

export function Banners({rows,media}:{rows:BannerView[];media:MediaView[]}) {
  const router=useRouter();const [edit,setEdit]=useState<BannerView|"new"|null>(null);
  const [remove,setRemove]=useState<BannerView|null>(null),[busy,setBusy]=useState(false);
  function done(){setEdit(null);router.refresh();}
  async function change(row:BannerView,method:"DELETE"|"PATCH",data?:unknown){
    setBusy(true);try{await request("/api/admin/banners/"+row.id,method,data);toast.success(method==="DELETE"?"Banner deleted":"Banner updated");router.refresh();}
    catch(err){toast.error(errorMessage(err));}finally{setBusy(false);setRemove(null);}
  }
  if(edit)return <BannerEditor key={edit==="new"?"new":edit.id} row={edit==="new"?null:edit} media={media} position={Math.min(99999,(rows.at(-1)?.position??-1)+1)} done={done}/>;
  return <><div className="admin-heading header-row"><div><div className="eyebrow">Website content</div><h1>Hero banners<i>.</i></h1></div><Button onClick={()=>setEdit("new")}><Plus size={16}/>Add banner</Button></div>
    <div className="panel banner-list">{rows.map((row,index)=><article key={row.id} className="banner-row"><div className="banner-thumb"><PreviewImage src={bannerThumbnail(row)} alt=""/></div>
    <div className="record-title"><strong>{row.title} {row.subtitle}</strong><small className="banner-status">{row.banner?.mediaType==="video"?<Film size={14}/>:<ImageIcon size={14}/>} {row.banner?.mediaType==="video"?"Video":"Image"} · {row.published?"Active":"Inactive"}</small></div>
    <div className="row-actions"><button disabled={busy||index===0} aria-label={"Move up "+row.title} onClick={()=>change(row,"PATCH",{move:"up"})}><ArrowUp size={16}/></button><button disabled={busy||index===rows.length-1} aria-label={"Move down "+row.title} onClick={()=>change(row,"PATCH",{move:"down"})}><ArrowDown size={16}/></button>
    <button disabled={busy} aria-label={(row.published?"Deactivate ":"Activate ")+row.title} title={row.published?"Deactivate":"Activate"} onClick={()=>change(row,"PATCH",{published:!row.published})}>{row.published?<Eye size={16}/>:<EyeOff size={16}/>}</button><button disabled={busy} aria-label={"Edit "+row.title} onClick={()=>setEdit(row)}><Pencil size={16}/></button><button disabled={busy} aria-label={"Delete "+row.title} onClick={()=>setRemove(row)}><Trash2 size={16}/></button></div></article>)}{!rows.length&&<p className="empty-list">Add an image or video to create your first banner.</p>}</div>
    <Confirm open={!!remove} onOpenChange={open=>{if(!open)setRemove(null);}} title="Delete banner?" onConfirm={()=>{if(remove)void change(remove,"DELETE");}}>“{remove?.title}” and its dedicated uploads will be removed. Shared library images stay in the library.</Confirm></>;
}
