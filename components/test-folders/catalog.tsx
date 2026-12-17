"use client";

import { useId, useState } from "react";
import { ArrowLeft, ChevronRight, Ellipsis, FolderPlus, Search, SlidersHorizontal } from "lucide-react";
import type { Direction, TestsDateFilter, TestStatusFilter } from "@/lib/student/tests-types";
import type { Folder, Navigation } from "@/lib/bff/test-folders";
import { TESTS_STATUS_FILTER_OPTIONS } from "../student/tests/tests-filter-options";
import css from "./folders.module.css";

export const colors = ["#fb9157","#9c7aea","#5fabed","#54c4a7","#ef839c","#a3a6b5"];
function count(n:number) {
  return n+" "+(n%100>=11&&n%100<=14?"тестов":n%10===1?"тест":n%10===2||n%10===3||n%10===4?"теста":"тестов");
}

export function FolderIcon({color}:{color:number}) {
  const id=useId(),fill=colors[color]??colors[0];
  return <svg className={css.icon} viewBox="0 0 64 54" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="white" stopOpacity=".34"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient></defs>
    <path fill={fill} d="M4 11Q4 4 11 4H23C29 4 29 11 35 11H53Q60 11 60 18V43Q60 50 53 50H11Q4 50 4 43Z"/>
    <rect x="9" y="14" width="45" height="28" fill="white" rx="3" transform="rotate(-3 31 27)"/>
    <path fill={fill} d="M2 24Q1 18 8 18H56Q63 18 62 24L60 44Q59 51 52 51H12Q5 51 4 44Z"/>
    <path fill={"url(#"+id+")"} d="M2 24Q1 18 8 18H56Q63 18 62 24L60 44Q59 51 52 51H12Q5 51 4 44Z"/>
  </svg>;
}
type Props={
  navigation:Navigation; directions:Direction[]; direction?:Direction; folder?:Folder;
  onOpen:(name:string,folder?:Folder)=>void;
  manage?:{onEdit:(folder?:Folder)=>void; onMove:(ids:string[],id:string)=>void};
  admin?:boolean; filtered?:boolean; dragging?:boolean;
};
export const dragType="application/x-cpm-tests";
export function CatalogFolders({navigation:nav,directions,direction,folder,onOpen,manage,admin,filtered,dragging}:Props) {
  const [over,setOver]=useState("");
  const here=direction?.name??"";
  const groups=nav.folders.filter(f=>f.direction_id===direction?.id);
  const loose=(nav.directions.find(d=>d.id===direction?.id)?.count??0)-groups.reduce((n,g)=>n+g.count,0);
  function tile(id:string,title:string,color:number,n:number,open:()=>void,item?:Folder){
    const target=!!manage&&!!direction;
    return <div key={id} className={css.tile} data-over={over===id}
      onDragOver={e=>{if(target&&e.dataTransfer.types.includes(dragType)){e.preventDefault();setOver(id);}}}
      onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setOver("");}}
      onDrop={e=>{
        if(!target)return;
        e.preventDefault();setOver("");
        const ids=e.dataTransfer.getData(dragType).split(",");
        if(ids.every(v=>/^[0-9a-f]{24}$/.test(v)))manage.onMove(ids,id==="none"?"":id);
      }}>
      <button type="button" className={css.open} onClick={open}>
        <FolderIcon color={color}/><span><b>{title}</b><small>{count(n)}</small></span>
        {(!manage||!direction)&&<ChevronRight size={18}/>}
      </button>
      {item&&manage&&!dragging&&<button type="button" className={css.more} onClick={()=>manage.onEdit(item)} aria-label={"Изменить папку "+title}><Ellipsis size={19}/></button>}
    </div>;
  }
  if(!direction){
    const counts=new Map(nav.directions.map(d=>[d.id,d.count]));
    const list=directions.filter(d=>d.id&&counts.has(d.id));
    const total=nav.directions.reduce((sum,d)=>sum+d.count,0);
    return <div className={css.section}>
      <div className={css.line}><h3>Направления</h3><span>{count(total)}</span></div>
      <div className={css.grid}>{list.map((d,i)=>tile(String(d.id),d.name,i%5,counts.get(d.id)??0,()=>onOpen(d.name)))}</div>
      {!list.length&&<p>По выбранным условиям тестов нет.</p>}
    </div>;
  }
  const unfiled = { id: "none", title: "Без папки", count: loose, color: 5, direction_id: direction.id };
  const destinations = groups.filter(g => g.id !== folder?.id && (dragging || !filtered || g.count));
  if (folder?.id !== "none" && (admin || loose > 0)) destinations.push(unfiled);
  return <div className={css.section}>
    <div className={css.line}>
      <nav className={css.path} data-student={!admin && !manage} aria-label="Путь в каталоге">
        <button type="button" className={css.back} aria-label="Назад" onClick={() => onOpen(folder ? here : "")}>
          <ArrowLeft size={16} aria-hidden/><span>Назад</span>
        </button>
        <button type="button" onClick={() => onOpen("")}>Направления</button>
        <ChevronRight size={15} aria-hidden/>
        {folder && <>
          <button type="button" onClick={() => onOpen(here)}>{here}</button>
          <ChevronRight size={15} aria-hidden/>
        </>}
        <b aria-current="page">{folder?.title ?? here}</b>
      </nav>
      {manage && !folder && <button type="button" className={css.primary} onClick={()=>manage.onEdit()}><FolderPlus size={18}/>Создать папку</button>}
    </div>
    {(!folder || dragging) && destinations.length > 0 && <div className={dragging ? css.dropTargets : css.grid}>
      {destinations.map(g => tile(g.id, g.title, g.color, g.count, () => onOpen(here, g), g.id === "none" ? undefined : g))}
    </div>}
    {!folder && !destinations.length && <p>По выбранным условиям тестов нет.</p>}
  </div>;
}

export function CatalogSearch({value,dates,status,change}:{
  value:string; dates:TestsDateFilter;status:TestStatusFilter;
  change:(text:string,status:TestStatusFilter,dates:TestsDateFilter)=>void;
}){
 const [expanded,setExpanded]=useState(false);
 const active=Number(!!dates.startDate)+Number(!!dates.endDate)+Number(status!=="all");
 return <div className={css.toolbar}>
  <div className={css.row}>
   <label className={css.search}><Search size={18}/><input type="search" maxLength={100} aria-label="Найти тест" placeholder="Поиск по всем тестам" value={value} onChange={e=>change(e.target.value,status,dates)}/></label>
   <button className={css.filters} type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><SlidersHorizontal size={17}/>Фильтры{active>0?" · "+active:""}</button>
  </div>
  <div className={css.fields} data-open={expanded}>
   <label>Статус<select aria-label="Статус" value={status} onChange={e=>change(value,e.target.value as TestStatusFilter,dates)}>{TESTS_STATUS_FILTER_OPTIONS.map(o=><option key={o.value} value={o.value}>{o.value==="all"?"Все статусы":o.label}</option>)}</select></label>
   <label>С даты<input type="date" value={dates.startDate} max={dates.endDate||undefined} onChange={e=>change(value,status,{...dates,startDate:e.target.value})}/></label>
   <label>По дату<input type="date" value={dates.endDate} min={dates.startDate||undefined} onChange={e=>change(value,status,{...dates,endDate:e.target.value})}/></label>
   <button type="button" disabled={!value&&!active} onClick={()=>change("","all",{startDate:"",endDate:""})}>Сбросить</button>
  </div>
 </div>;
}
