"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FolderInput, GripVertical, Plus, Trash2, X } from "lucide-react";
import type { Change, Folder } from "@/lib/bff/test-folders";
import { colors, FolderIcon } from "./catalog";
import css from "./folders.module.css";

export type FolderDialog = { mode:"move"|"edit"|"create"; folder?:Folder; ids:string[] };
export function FolderEditor({dialog,close,save,groups,busy,direction,error}:{
  dialog:FolderDialog;close:()=>void;save:(c:Change)=>void;groups:Folder[];busy:boolean;direction:string;error:string
}){
 const ref=useRef<HTMLDialogElement>(null);
 const {folder,ids}=dialog;
 const [mode,setMode]=useState<Change["action"]>(dialog.mode);
 const [title,setTitle]=useState(folder?.title??"");
 const [color,setColor]=useState(folder?.color??0);
 useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close();},[]);
 const duplicate=groups.some(g=>g.id!==folder?.id&&g.title.toLowerCase()===title.trim().toLowerCase())||title.trim().toLowerCase()==="без папки";
 return <dialog className={css.modal} ref={ref} aria-labelledby="folder-title" onCancel={e=>{e.preventDefault();if(!busy)close();}}>
  <header className={css.header}><h3 id="folder-title">{{move:"Переместить тесты",edit:"Изменить папку",create:"Новая папка",delete:"Удалить папку?"}[mode]}</h3>
   <button type="button" aria-label="Закрыть" onClick={close} disabled={busy}><X size={20}/></button></header>
  <p className={css.hint}>{direction}{ids.length?" · Выбрано "+ids.length:""}</p>
  {mode==="move"?<>
   <button className={css.primary} type="button" disabled={busy} onClick={()=>setMode("create")}><Plus size={18}/>Создать папку</button>
   {[...groups,{title:"Без папки",color:5,id:""}].map(g=><button key={g.id} type="button" className={css.dest} disabled={busy} onClick={()=>save({action:"move",folder_id:g.id,test_ids:ids})}><FolderIcon color={g.color}/>{g.title}</button>)}
  </>:mode==="delete"?<>
   <p>Папка «{folder?.title}» исчезнет. Все её тесты останутся в направлении.</p>
   <div className={css.actions}><button type="button" onClick={close} disabled={busy}>Отмена</button>
    <button type="button" className={css.primary} disabled={busy} onClick={()=>save({action:"delete",folder_id:folder?.id})}>Удалить папку</button></div>
  </>:<form onSubmit={event=>{
    event.preventDefault();
    if(!duplicate&&title.trim()&&!busy) save({action:mode,title:title.trim(),color,folder_id:folder?.id,test_ids:ids});
  }}>
   <div className={css.preview}><FolderIcon color={color}/>{title||"Новая папка"}</div>
   <label>Название папки<input required maxLength={80} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Например, Подготовка к зачёту"/></label>
   {duplicate&&<p role="alert">Название уже занято</p>}
   <div className={css.colors}>{colors.slice(0,5).map((c,i)=><button key={c} type="button" style={{background:c}} aria-pressed={i===color} aria-label={["Оранжевый","Сиреневый","Голубой","Зелёный","Розовый"][i]} onClick={()=>setColor(i)}>{i===color&&<Check size={16}/>}</button>)}</div>
   <p className={css.hint}>Ученики видят только папки с доступными им тестами.</p>
   <div className={css.actions}>{folder&&<button type="button" className={css.remove} aria-label="Удалить папку" disabled={busy} onClick={()=>setMode("delete")}><Trash2 size={18}/></button>}
    <button type="button" disabled={busy} onClick={close}>Отмена</button>
    <button className={css.primary} disabled={busy||duplicate||!title.trim()}>{folder?"Сохранить":ids.length?"Создать и переместить":"Создать папку"}</button>
   </div>
  </form>}
  {error&&<p role="alert">{error}</p>}
 </dialog>;
}
export function MoveTest({title,selected,select,move}:{title:string;selected:boolean;select:()=>void;move:()=>void}){
 return <div className={css.select}>
  <GripVertical size={17}/><input type="checkbox" aria-label={"Выбрать "+title} checked={selected} onChange={select}/>
  <button type="button" onClick={move}><FolderInput size={15}/>Переместить</button>
 </div>;
}
