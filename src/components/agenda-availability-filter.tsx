"use client";
import {createContext,useContext,useEffect,useMemo,useState,type CSSProperties,type ReactNode} from "react";
import {agendaVisibility,type AgendaVisibleRange} from "@/lib/calendar/agenda-visibility";

const AvailabilityContext=createContext<{hidden:boolean;toggle:()=>void}|null>(null);
function useAvailability(){const value=useContext(AvailabilityContext);if(!value)throw Error("Filtro de disponibilidade fora da agenda.");return value;}
export function AgendaAvailabilityProvider({arenaId,children}:{arenaId:string;children:ReactNode}){
  const [hidden,setHidden]=useState(false);
  const key=`vx4:agenda:hide-unavailable:${arenaId}`;
  useEffect(()=>{try{setHidden(localStorage.getItem(key)==="true");}catch{setHidden(false);}},[key]);
  const toggle=()=>setHidden(previous=>{const next=!previous;try{localStorage.setItem(key,String(next));}catch{/* Filtering still works when storage is unavailable. */}return next;});
  return <AvailabilityContext.Provider value={{hidden,toggle}}>{children}</AvailabilityContext.Provider>;
}
export function AgendaAvailabilityToggle(){
  const {hidden,toggle}=useAvailability();const label=hidden?"Mostrar horários indisponíveis":"Ocultar horários indisponíveis";
  return <button type="button" onClick={toggle} aria-label={label} title={label} aria-pressed={hidden} className="tw:inline-flex tw:size-9 tw:shrink-0 tw:cursor-pointer tw:items-center tw:justify-center tw:rounded-[5px] tw:border-0 tw:bg-transparent tw:p-0 tw:text-[var(--brand)] tw:shadow-none tw:hover:text-[var(--brand-strong)] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[var(--brand)]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="tw:size-5" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{!hidden?<path d="m3 3 18 18"/>:null}</svg></button>;
}
export function AgendaAvailabilityGrid({start,end,ranges,hasCourts,children}:{start:number;end:number;ranges:AgendaVisibleRange[];hasCourts:boolean;children:ReactNode}){
  const {hidden}=useAvailability();
  const layout=useMemo(()=>agendaVisibility(start,end,ranges,hidden),[start,end,ranges,hidden]);
  const style:CSSProperties={"--agenda-time-rows":layout.tracks} as CSSProperties;
  for(const hour of layout.hours){Object.assign(style,{[`--agenda-hour-${hour.minute}-top`]:`calc(${hour.offset} * var(--agenda-minute-height))`,[`--agenda-hour-${hour.minute}-display`]:hour.visible?"block":"none"});}
  return <div data-hide-unavailable={hidden} style={style} className={`tw:contents ${hidden?"tw:[&_[data-agenda-unavailable]]:hidden!":""}`}>{hasCourts&&hidden&&!layout.visibleMinutes?<p role="status" className="tw:col-span-full tw:m-0 tw:py-3 tw:text-sm tw:text-[var(--muted)]">Sem horários disponíveis neste dia.</p>:null}{children}</div>;
}
