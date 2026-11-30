"use client";
import { BookingReviewModal } from "@/components/portal/booking-review-modal";
import { BookingConfirmation } from "@/components/portal/booking-confirmation";
import { ShareGameButton } from "@/components/courts/share-game-button";
import { CalendarDragScroll } from "@/components/calendar-drag-scroll";
import { serviceRuleDetails } from "@/lib/calendar/service-booking-rules";
import { operationalWorkspace as ui } from "@/components/ui/operational-workspace";
import { servicePriceCents } from "@/lib/products/service-pricing";

import { eligibleBookingDurations, serviceBookingIssue, type PublicBookingCourt as Court } from "@/lib/calendar/public-booking-options";
import { peakServiceOccupancy, type PortalBookingService } from "@/lib/calendar/service-capacity";
import { cx } from "@/lib/ui/classes";
import { viewStyles } from "./public-court-booking-form.utilities";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { cancelPublicCourtBookingRequestAction, createPublicCourtBookingAction } from "@/lib/actions/calendar";
import { resolvePublicBookingSelection } from "@/lib/calendar/public-booking-selection";


function money(cents: number) { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100); }
function duration(minutes: number) { return minutes % 60 ? (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`) : `${minutes / 60}h`; }

function dateMinute(value: string) { const [, time = "00:00"] = value.split("T"); const [hour, minute] = time.split(":").map(Number); return hour * 60 + minute; }
function endLabel(startsAt: string, minutes: number) { const value = dateMinute(startsAt) + minutes; return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; }

type PendingReservation = { id: string; label: string; status: "PENDING_PAYMENT" | "PENDING_CONFIRMATION" };

export function PublicCourtBookingForm({ arenaSlug, datePicker, matchId, matchSummary, courts, services = [], currentClient, layout, paymentOnlineEnabled, reservedSlots, pendingReservation, bookingBlocked = false, embedded = false, canShareGames = false }: { arenaSlug: string; datePicker?: ReactNode; matchId?: string; matchSummary?: { title: string; athletes: string[] }; courts: Court[]; services?: PortalBookingService[]; currentClient: { name: string }; layout: string; paymentOnlineEnabled: boolean; reservedSlots: string[]; pendingReservation: PendingReservation | null; bookingBlocked?: boolean; embedded?: boolean; canShareGames?: boolean }) {
  const router = useRouter();
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const selectedServices = useMemo(()=>services.filter(service=>selectedServiceIds.includes(service.id)),[services,selectedServiceIds]);
  const [requestedCourtId, setCourtId] = useState(courts[0]?.id ?? "");
  const [requestedStartsAt, setStartsAt] = useState("");
  const [requestedDurationMinutes, setDurationMinutes] = useState(()=>courts.flatMap(court=>court.slots.flatMap(slot=>eligibleBookingDurations(court,slot,[])))[0] ?? 90);
  const options = useMemo(()=>courts.map(court=>({court,slots:court.slots.map(slot=>({slot,durations:eligibleBookingDurations(court,slot,selectedServices)}))})),[courts,selectedServices]);
  const allowedDurations = [...new Set(options.flatMap(option=>option.slots.flatMap(slot=>slot.durations)))].sort((a,b)=>a-b);
  const durationMinutes = allowedDurations.includes(requestedDurationMinutes) ? requestedDurationMinutes : allowedDurations[0] ?? requestedDurationMinutes;
  const availableCourts = options.map(option=>({...option,slots:option.slots.filter(slot=>slot.durations.includes(durationMinutes))})).filter(option=>option.slots.length);
  const chosen = availableCourts.find(option=>option.court.id===requestedCourtId) ?? availableCourts[0];
  const court = chosen?.court;
  const courtId = court?.id ?? "";
  const slot = chosen?.slots.find(option=>option.slot.startsAt===requestedStartsAt)?.slot ?? chosen?.slots[0]?.slot;
  const startsAt = slot?.startsAt ?? courts[0]?.slots[0]?.startsAt ?? "";
  const weekday = startsAt ? new Date(`${startsAt.slice(0,10)}T12:00:00`).getDay() : 0;
  const [serviceFeedbackId, setServiceFeedbackId] = useState<string | null>(null);
  useEffect(() => { setServiceFeedbackId(null); }, [courtId, startsAt, durationMinutes, selectedServiceIds, courts, services]);
  const [message, setMessage] = useState("");
  const [calendarUrl, setCalendarUrl] = useState("");
  const [createdGameId, setCreatedGameId] = useState("");
  const [pending, startTransition] = useTransition();
  const [reviewing, setReviewing] = useState(false);
  const [mobileReview, setMobileReview] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const reviewScroll = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (reviewing || !reviewScroll.current) return;
    const position = reviewScroll.current;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
      reviewScroll.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [reviewing]);
  useEffect(() => { const media=window.matchMedia("(max-width: 700px)"); const update=()=>setMobileReview(media.matches); update(); media.addEventListener("change",update); return ()=>media.removeEventListener("change",update); }, []);
  useEffect(() => { if(reviewing && !mobileReview) formRef.current?.scrollIntoView({block:"start",behavior:"instant"}); }, [reviewing,mobileReview]);
  const [completed, setCompleted] = useState<{ confirmed: boolean; calendarUrl: string } | null>(null);
  const submitting = useRef(false);
  const courtRail = useRef<HTMLDivElement>(null);
  const [railEdges, setRailEdges] = useState({ previous: false, next: false });
  useEffect(() => {
    const rail = courtRail.current;
    if (!rail) return;
    const update = () => setRailEdges({ previous: rail.scrollLeft > 2, next: rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2 });
    const observer = new ResizeObserver(update);
    observer.observe(rail);
    rail.addEventListener("scroll", update, { passive: true });
    update();
    return () => { observer.disconnect(); rail.removeEventListener("scroll", update); };
  }, [courts, reviewing, durationMinutes]);
  const scrollCourts = (direction: number) => {
    const rail = courtRail.current;
    if (!rail) return;
    const card = rail.querySelector<HTMLElement>("[data-selected-court]");
    rail.scrollBy({ left: direction * ((card?.offsetWidth ?? rail.clientWidth) + 12), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  useEffect(() => {
    if (reviewing) return;
    const rail=courtRail.current;
    const selected=rail?.querySelector<HTMLElement>("[data-selected-court=true]");
    if (rail && selected) rail.scrollTo({left:selected.offsetLeft-rail.offsetLeft,behavior:"instant"});
  },[courtId,reviewing]);
  const selection = useMemo(() => !court || !slot || !startsAt ? { selectedMinutes: [], conflictingMinutes: [], hasConflict: false } : resolvePublicBookingSelection({ startsAtMinute: dateMinute(startsAt), durationMinutes, slotMinutes: court.slotMinutes, availableMinutes: slot.availableMinutes, blockedMinutes: slot.blockedMinutes }), [court, durationMinutes, slot, startsAt]);

  const courtTotalCents = slot?.durationPrices[durationMinutes] ?? 0;
  const selectedTotalCents = courtTotalCents + selectedServices.reduce((sum, service) => sum + servicePriceCents(service.priceCents, Boolean(service.serviceHourly), durationMinutes), 0);
  const availableServices = services.map(service=>{
    const nextServices=[...selectedServices.filter(item=>item.id!==service.id),service];
    const compatible=court && slot ? eligibleBookingDurations(court,slot,nextServices) : [];
    const potential=courts.flatMap(candidate=>candidate.slots.map(time=>({court:candidate,slot:time,durations:eligibleBookingDurations(candidate,time,nextServices)}))).find(candidate=>candidate.durations.length);
    const available=Math.max(0,service.limit-peakServiceOccupancy(service.busy,dateMinute(startsAt),dateMinute(startsAt)+durationMinutes));
    const issue=serviceBookingIssue({service,court,slot,durationMinutes,selectedServices:nextServices,courts});
    return {...service,compatible,potential,available,issue};
  });
  const serviceConflict = !slot;
  const requiresPayment = paymentOnlineEnabled && selectedTotalCents > 0;

  const changeCourt = (nextCourtId: string) => { setCourtId(nextCourtId); };
  const changeSlot = (nextStartsAt: string) => { setStartsAt(nextStartsAt); };
  const submit = (form: HTMLFormElement) => { if (submitting.current || completed) return; submitting.current = true; const data = new FormData(form); data.set("arenaSlug", arenaSlug); if (matchId) data.set("matchId", matchId); data.set("courtId", courtId); data.set("startsAt", startsAt); data.set("durationMinutes", String(durationMinutes)); data.set("quotedTotalCents", String(selectedTotalCents)); for (const service of selectedServices) data.append("serviceIds", service.id); setMessage(""); setCalendarUrl(""); setCreatedGameId(""); startTransition(async () => { try { const result = await createPublicCourtBookingAction(data); if (!result.ok) { setMessage(result.error); router.refresh(); return; } if (result.checkoutUrl) { window.location.assign(result.checkoutUrl); return; } form.reset(); setReviewing(false); setCompleted({ confirmed: result.reservationStatus === "SCHEDULED", calendarUrl: result.reservationStatus === "SCHEDULED" ? result.calendarUrl : "" }); setCreatedGameId(result.reservationStatus === "SCHEDULED" ? result.occurrenceId : ""); setCalendarUrl(result.reservationStatus === "SCHEDULED" ? result.calendarUrl : ""); setMessage(result.reservationStatus === "SCHEDULED" ? "Reserva confirmada com sucesso." : "Reserva enviada com sucesso. A arena confirmará seu horário em breve."); } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível enviar sua reserva."); } finally { submitting.current = false; } }); };
  const cancelPendingReservation = () => { if (!pendingReservation) return; setMessage(""); startTransition(async () => { try { const data = new FormData(); data.set("arenaSlug", arenaSlug); data.set("occurrenceId", pendingReservation.id); await cancelPublicCourtBookingRequestAction(data); window.location.reload(); } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível cancelar a solicitação."); } }); };
  const pendingNotice = pendingReservation ? <section className={cx(viewStyles.public_booking_pending,"tw:[&_span]:text-black! tw:[&_small]:text-black! tw:dark:[&_strong]:text-[#9bc5ff]! tw:dark:[&_span]:text-[#eff3f8]! tw:dark:[&_small]:text-[#bdd9e6]!")}><strong>{pendingReservation.status === "PENDING_PAYMENT" ? "Aguardando pagamento" : "Aguardando confirmação"}</strong><span>{pendingReservation.label}</span><small>{pendingReservation.status === "PENDING_PAYMENT" ? "Conclua o pagamento para confirmar sua reserva." : "A arena avisará você assim que confirmar a reserva."}</small><div className={viewStyles.public_booking_pending_actions}>{pendingReservation.status === "PENDING_PAYMENT" ? <a className={viewStyles.button_button_small} href={`/reservar/${encodeURIComponent(arenaSlug)}/pagamento/${encodeURIComponent(pendingReservation.id)}`}>Concluir pagamento</a> : null}<button type="button" className={viewStyles.button_button_small} disabled={pending} onClick={cancelPendingReservation}>Cancelar solicitação</button></div></section> : null;

  if (completed) return <BookingConfirmation arenaSlug={arenaSlug} confirmed={completed.confirmed} calendarUrl={completed.calendarUrl}/>;

  if (!courts.length) return <div className="tw:grid tw:gap-3">{datePicker}<p className={viewStyles.public_booking_empty}>Não há horários disponíveis para reserva online nesta data.</p>{pendingNotice}{message ? <p className={viewStyles.public_booking_message} role="status">{message}</p> : null}</div>;

  const surface = "tw:min-w-0 tw:max-w-full tw:rounded-lg tw:border tw:border-[#d8e5e9] tw:bg-white tw:p-4 tw:dark:border-[#293648] tw:dark:bg-[#0b1a30]";
  const toggleService = (id: string, checked: boolean) => {
    const service=availableServices.find(item=>item.id===id);
    if (checked && service?.issue) { setServiceFeedbackId(id); return; }
    setServiceFeedbackId(null);
    setSelectedServiceIds(ids=>checked ? [...ids,id] : ids.filter(item=>item!==id));
  };
  const applyCompatibleService = (id: string) => {
    const next=availableServices.find(item=>item.id===id)?.potential;
    if (!next) return;
    setCourtId(next.court.id);
    setStartsAt(next.slot.startsAt);
    setDurationMinutes(next.durations.includes(durationMinutes) ? durationMinutes : next.durations[0]);
    setSelectedServiceIds(ids=>ids.includes(id) ? ids : [...ids,id]);
    setServiceFeedbackId(null);
  };
  const periods = [{ label: "Manhã", start: 0, end: 720 }, { label: "Tarde", start: 720, end: 1080 }, { label: "Noite", start: 1080, end: 1440 }];
  const slotButton = "tw:min-h-10 tw:min-w-0 tw:rounded-md tw:border tw:px-2 tw:py-2 tw:text-center tw:text-sm tw:font-normal tw:tabular-nums tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#1e5ea8]";
  return <><form ref={formRef} className="tw:grid tw:w-full tw:min-w-0 tw:max-w-full tw:grid-cols-[minmax(0,1fr)] tw:gap-6 tw:text-black tw:dark:text-[#eff3f8]" onSubmit={event => { event.preventDefault(); if (!reviewing) { if (mobileReview) reviewScroll.current = { x: window.scrollX, y: window.scrollY }; setReviewing(true); return; } submit(event.currentTarget); }}>
    <ol aria-label="Etapas da reserva" className="tw:m-0 tw:grid tw:list-none tw:grid-cols-3 tw:gap-3 tw:border-b tw:border-[#d8e5e9] tw:p-0 tw:pb-4 tw:dark:border-[#293648] tw:viewport-700:gap-2">
      {["Escolha seu horário", "Revise a reserva", "Confirme e jogue"].map((label,index) => <li key={label} aria-current={index === (reviewing ? 1 : 0) ? "step" : undefined} className={cx("tw:flex tw:items-center tw:gap-2 tw:text-sm tw:viewport-700:items-start tw:viewport-700:text-xs",index === (reviewing ? 1 : 0) ? "tw:font-medium tw:text-[#174983] tw:dark:text-[#9bc5ff]" : "tw:text-black tw:dark:text-[#bdd9e6]")}><span className={cx("tw:grid tw:size-7 tw:shrink-0 tw:place-items-center tw:rounded-full",index === (reviewing ? 1 : 0) ? "tw:bg-[#174983] tw:text-white" : "tw:bg-[#edf2f7] tw:dark:bg-[#213148]")}>{index+1}</span>{label}</li>)}
    </ol>
    <div className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)_300px] tw:items-start tw:gap-6 tw:max-[1000px]:grid-cols-1">
    <div className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)] tw:gap-5">
    {reviewing && !mobileReview ? <section className={surface} aria-label="Revisão da reserva"><h2 tabIndex={-1} className="tw:m-0 tw:text-xl tw:font-medium">Confira sua reserva</h2><dl className="tw:my-4 tw:grid tw:min-w-0 tw:grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] tw:gap-3">
      <div className="tw:min-w-0 tw:rounded-md tw:border tw:border-[#c5d8ef] tw:border-l-4 tw:border-l-[#215da5] tw:bg-[#f2f7fe] tw:p-4 tw:dark:border-[#3b4e66] tw:dark:border-l-[#78b3ff] tw:dark:bg-[#15263c]">
        <dt className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:font-normal"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="tw:size-4 tw:shrink-0 tw:text-[#215da5] tw:dark:text-[#9bc5ff]"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M3 12h18M7 5v14M17 5v14"/></svg>Quadra</dt>
        <dd className="tw:mx-0 tw:mb-0 tw:mt-2 tw:break-words tw:text-2xl tw:font-semibold tw:leading-tight tw:text-[#174983] tw:dark:text-[#9bc5ff]">{court?.name}</dd>
      </div>
      <div className="tw:min-w-0 tw:rounded-md tw:border tw:border-[#c5d8ef] tw:border-l-4 tw:border-l-[#215da5] tw:bg-[#f2f7fe] tw:p-4 tw:dark:border-[#3b4e66] tw:dark:border-l-[#78b3ff] tw:dark:bg-[#15263c]">
        <dt className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:font-normal"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="tw:size-4 tw:shrink-0 tw:text-[#215da5] tw:dark:text-[#9bc5ff]"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Horário</dt>
        <dd className="tw:mx-0 tw:mb-0 tw:mt-2 tw:text-2xl tw:font-semibold tw:leading-tight tw:tabular-nums tw:text-[#174983] tw:dark:text-[#9bc5ff]"><span className="tw:whitespace-nowrap">{slot?.label}</span><span className="tw:px-1 tw:text-base tw:font-normal">às</span><span className="tw:whitespace-nowrap">{endLabel(startsAt,durationMinutes)}</span></dd>
        <dd className="tw:mx-0 tw:mb-0 tw:mt-1 tw:text-xs tw:font-normal">Duração: {duration(durationMinutes)}</dd>
      </div>
    </dl><p className="tw:my-3 tw:text-sm">{selectedServices.length ? selectedServices.map(service => service.name).join(" · ") : "Sem serviços adicionais"}</p><button type="button" data-booking-edit className={"tw:min-h-11 tw:cursor-pointer tw:rounded-[5px] tw:border tw:border-[#c7d8ec] tw:bg-white tw:px-3 tw:py-2 tw:text-sm tw:font-normal tw:text-[#202c3c] tw:hover:bg-[#f3f5f7] tw:dark:border-[#3b4e66] tw:dark:bg-[#101c2d] tw:dark:text-[#eff3f8]"} onClick={() => { setReviewing(false); setCreatedGameId(""); setCalendarUrl(""); setMessage(""); }}>Alterar horário ou serviços</button></section> : <>
    <section aria-label="Horários disponíveis" className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)] tw:gap-3">
      <h2 className="tw:m-0 tw:text-xl tw:font-medium">Escolha quando jogar</h2>{datePicker}
    </section>
    <section aria-label="Duração da reserva" className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)] tw:gap-2">
      <span className="tw:text-sm tw:font-medium">Duração</span>
      <div className={cx(surface,"tw:flex tw:flex-wrap tw:gap-2 tw:shadow-sm")}>{allowedDurations.map(minutes=><button type="button" key={minutes} data-duration-minutes={minutes} aria-pressed={durationMinutes===minutes} className={cx(slotButton,"tw:min-w-14 tw:shrink-0 tw:rounded-[5px]",durationMinutes===minutes ? "tw:border-[#174983] tw:bg-[#174983] tw:text-white" : "tw:border-[#cad8e7] tw:bg-white tw:text-black tw:dark:border-[#3b4e66] tw:dark:bg-[#101c2d] tw:dark:text-[#eff3f8]")} onClick={()=>setDurationMinutes(minutes)}>{duration(minutes)}</button>)}</div>
      {selectedServices.some(service=>service.rules.minimumMinutes) ? <p className="tw:m-0 tw:basis-full tw:text-xs tw:text-black tw:dark:text-[#9bc5ff]">Durações liberadas pelos serviços selecionados.</p> : null}
    </section>
    <section aria-label="Quadras e horários" className="tw:min-w-0">
      {railEdges.previous || railEdges.next ? <div className="tw:mb-2 tw:flex tw:items-center tw:justify-end tw:gap-2"><span className="tw:mr-auto tw:text-xs">Deslize para ver as quadras</span>{([-1, 1] as const).map(direction => <button type="button" key={direction} aria-label={direction < 0 ? "Quadras anteriores" : "Próximas quadras"} disabled={direction < 0 ? !railEdges.previous : !railEdges.next} onClick={() => scrollCourts(direction)} className="tw:grid tw:size-8 tw:place-items-center tw:rounded-md tw:border tw:border-[#cad8e7] tw:bg-white tw:text-[#174983] tw:disabled:opacity-35 tw:dark:border-[#3b4e66] tw:dark:bg-[#15263c] tw:dark:text-[#9bc5ff]"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="tw:size-4"><path d={direction < 0 ? "m14 6-6 6 6 6" : "m10 6 6 6-6 6"}/></svg></button>)}</div> : null}
      <CalendarDragScroll scrollRef={courtRail} dragFromControls className="tw:relative tw:grid tw:w-full tw:min-w-0 tw:max-w-full tw:auto-cols-[max(210px,calc((100%-24px)/3))] tw:grid-rows-[auto_auto_auto_auto] tw:grid-flow-col tw:gap-3 tw:overflow-x-auto tw:pb-2 tw:snap-x tw:snap-mandatory tw:viewport-700:auto-cols-[85%] tw:viewport-700:grid-rows-1">
      {courts.map(item => <section key={item.id} data-selected-court={item.id === courtId} data-slot-minutes={item.slotMinutes} aria-label={`Horários da quadra ${item.name}`} className={cx("tw:row-span-4 tw:grid tw:min-w-0 tw:snap-start tw:grid-rows-subgrid tw:viewport-700:row-span-1 tw:viewport-700:self-start tw:viewport-700:grid-rows-[auto_auto_auto_auto] tw:overflow-hidden tw:rounded-lg tw:border",item.id === courtId ? "tw:border-[#174983] tw:ring-1 tw:ring-[#174983] tw:dark:border-[#9bc5ff] tw:dark:ring-[#9bc5ff]" : "tw:border-[#d8e5e9] tw:dark:border-[#3b4e66]")}>
        <h3 className="tw:m-0 tw:flex tw:items-center tw:gap-2 tw:border-b tw:border-[#d8e5e9] tw:bg-[#f3f7fc] tw:px-3 tw:py-4 tw:text-base tw:font-medium tw:dark:border-[#293648] tw:dark:bg-[#15263c]"><i className="tw:size-2.5 tw:shrink-0 tw:rounded-full" style={{backgroundColor:item.color}}/>{item.name}</h3>
        {periods.map(period => { const valid=availableCourts.find(option=>option.court.id===item.id)?.slots.map(option=>option.slot) ?? [];
          const times=[...valid.map(time=>({startsAt:time.startsAt,label:time.label,canStart:true})),...(item.id===courtId ? selection.selectedMinutes.filter(minute=>!valid.some(time=>dateMinute(time.startsAt)===minute)).map(minute=>({startsAt:`${startsAt.slice(0,10)}T${String(Math.floor(minute/60)).padStart(2,"0")}:${String(minute%60).padStart(2,"0")}`,label:`${String(Math.floor(minute/60)).padStart(2,"0")}:${String(minute%60).padStart(2,"0")}`,canStart:false})) : [])].filter(time=>dateMinute(time.startsAt)>=period.start && dateMinute(time.startsAt)<period.end).sort((a,b)=>a.startsAt.localeCompare(b.startsAt)); return <div key={period.label} className="tw:min-h-36 tw:viewport-700:min-h-0 tw:border-b tw:border-[#d8e5e9] tw:p-3 tw:last:border-b-0 tw:dark:border-[#293648]"><h4 className="tw:mb-3 tw:mt-0 tw:text-xs tw:font-medium tw:text-black tw:dark:text-[#bdd9e6]">{period.label}</h4>{times.length ? layout === "LIST" ? <label className={ui.field}><span className="tw:sr-only">{item.name} · {period.label}</span><select aria-label={`${item.name} · ${period.label}`} value={item.id === courtId && times.some(time=>time.startsAt===startsAt) ? startsAt : ""} onChange={event=>{ if(event.target.value) { changeCourt(item.id); changeSlot(event.target.value); } }}><option value="">Escolha um horário</option>{times.filter(time=>time.canStart).map(time=><option key={time.startsAt} value={time.startsAt}>{time.label}</option>)}</select></label> : <div className="tw:grid tw:grid-cols-3 tw:gap-2">{times.map(time => { const selected=item.id===courtId && selection.selectedMinutes.includes(dateMinute(time.startsAt)); if(!time.canStart) return <span key={time.startsAt} data-selected-minute={time.label} aria-label={`${time.label} · parte da reserva`} className={cx(slotButton,"tw:border-[#174983] tw:bg-[#174983] tw:text-white")}>{time.label}</span>; return <button key={time.startsAt} type="button" data-selected-minute={selected ? time.label : undefined} aria-label={`${item.name} às ${time.label}`} aria-pressed={selected} className={cx(slotButton,selected ? "tw:border-[#174983] tw:bg-[#174983] tw:text-white" : "tw:border-[#cad8e7] tw:bg-white tw:text-black tw:hover:border-[#174983] tw:dark:border-[#3b4e66] tw:dark:bg-[#101c2d] tw:dark:text-[#eff3f8]")} onClick={()=>{if(item.id!==courtId) changeCourt(item.id); changeSlot(time.startsAt);}}>{time.label}</button>; })}</div> : <p className="tw:m-0 tw:text-xs tw:text-black tw:dark:text-[#bdd9e6]">Sem horários disponíveis</p>}</div>; })}
      </section>)}
      </CalendarDragScroll>
    </section>
    {services.length ? <section aria-label="Serviços opcionais da reserva" className="tw:grid tw:min-w-0 tw:grid-cols-2 tw:gap-3 tw:viewport-700:grid-cols-1"><h2 className="tw:col-span-full tw:m-0 tw:text-xl tw:font-medium">Complete sua reserva</h2>{availableServices.map(service => {
      const checked=selectedServiceIds.includes(service.id);
      const details=service.conditions ?? serviceRuleDetails(service.rules,courts);
      const normalized=service.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      const illustration=normalized.includes("raquete") ? "rackets" : /lancador|bolinha|maquina.*(tenis|padel)/.test(normalized) ? "launcher" : null;
      const dayWindow=service.rules.dailyWindows === undefined ? service.rules : service.rules.dailyWindows.find(window=>window.weekday===weekday);
      const clock=(minute:number)=>`${String(Math.floor(minute/60)).padStart(2,"0")}:${String(minute%60).padStart(2,"0")}`;
      const windowLabel=dayWindow ? dayWindow.startMinute===0 && dayWindow.endMinute===1440 ? "Durante o funcionamento" : `${clock(dayWindow.startMinute)}–${clock(dayWindow.endMinute)}` : "Sem disponibilidade neste dia";
      return <article key={service.id} className={cx(surface,"tw:grid tw:min-w-0 tw:content-start tw:gap-3",checked && "tw:border-[#174983] tw:ring-1 tw:ring-[#174983] tw:dark:border-[#9bc5ff] tw:dark:ring-[#9bc5ff]")}>
        <label className="tw:flex tw:cursor-pointer tw:items-center tw:gap-3 tw:text-sm tw:font-medium tw:text-black tw:dark:text-[#eff3f8]"><input aria-label={`Adicionar ${service.name}`} type="checkbox" checked={checked} disabled={pending} aria-disabled={!checked && Boolean(service.issue)} aria-describedby={serviceFeedbackId === service.id && service.issue ? `booking-service-issue-${service.id}` : undefined} onChange={event=>toggleService(service.id,event.target.checked)} className="tw:size-4 tw:shrink-0 tw:accent-[#174983]"/>{service.name}</label>
        <div className="tw:grid tw:min-w-0 tw:grid-cols-[100px_minmax(0,1fr)] tw:gap-3 tw:viewport-700:grid-cols-[80px_minmax(0,1fr)]">
          <div className="tw:relative tw:aspect-square tw:self-start tw:overflow-hidden tw:rounded-md tw:bg-[#e8f0fb]" title="Imagem ilustrativa"><img alt="" loading="lazy" src={illustration ? "/images/booking-services.webp" : "/images/portal-padel-hero-768.webp"} className={cx("tw:absolute tw:top-0 tw:h-full tw:max-w-none tw:object-cover",illustration ? "tw:w-[200%]" : "tw:w-full",illustration==="rackets" ? "tw:right-0" : "tw:left-0")}/></div>
          <div className="tw:grid tw:min-w-0 tw:content-start tw:gap-2">
            <div><div className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2 tw:gap-y-1"><strong className="tw:text-2xl tw:font-bold tw:tabular-nums tw:text-[#087443] tw:dark:text-[#6ee7b7]">{money(servicePriceCents(service.priceCents,Boolean(service.serviceHourly),durationMinutes))}</strong><span className="tw:text-xs">{service.serviceHourly ? `por ${duration(durationMinutes)}` : "por reserva"}</span></div>{service.serviceHourly ? <span className="tw:mt-1 tw:block tw:text-xs">{money(service.priceCents)}/h</span> : null}</div>
            <span className="tw:w-fit tw:max-w-full tw:rounded tw:bg-[#174983] tw:px-2 tw:py-1 tw:text-xs tw:font-semibold tw:leading-relaxed tw:text-white">{details.find(detail=>detail.label==="Quadras")?.value}</span>
            <span className="tw:text-xs tw:leading-relaxed">{windowLabel}</span>
            {service.rules.minimumMinutes ? <span className="tw:text-xs">A partir de {duration(service.rules.minimumMinutes)}</span> : null}
            <span className="tw:text-xs">{service.compatible.includes(durationMinutes) ? `${service.available} disponível(is)` : service.potential ? "Escolha um horário compatível" : "Indisponível nesta data"}</span>
          </div>
        </div>
        {serviceFeedbackId === service.id && service.issue ? <div id={`booking-service-issue-${service.id}`} role="status" aria-live="polite" aria-atomic="true" className="tw:grid tw:gap-2 tw:rounded-[5px] tw:border tw:border-[#bd8b24] tw:bg-[#fff8e7] tw:p-3 tw:text-xs tw:leading-relaxed tw:text-[#654500] tw:dark:border-[#8f773f] tw:dark:bg-[#332b17] tw:dark:text-[#ffe2a1]">
          <p className="tw:m-0">{service.issue}</p>
          {service.potential ? <><p className="tw:m-0">Opção disponível: {service.potential.court.name} · {service.potential.slot.label} · {duration(service.potential.durations.includes(durationMinutes) ? durationMinutes : service.potential.durations[0])}</p><button type="button" disabled={pending} onClick={() => applyCompatibleService(service.id)} className="tw:min-h-10 tw:w-fit tw:cursor-pointer tw:rounded-[5px] tw:border-0 tw:bg-[#174983] tw:px-3 tw:py-2 tw:text-xs tw:font-normal tw:text-white tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:disabled:opacity-60">Usar horário compatível</button></> : null}
        </div> : null}
        <details className="tw:text-xs"><summary className="tw:w-fit tw:cursor-pointer tw:py-1 tw:text-[#174983] tw:underline-offset-2 tw:dark:text-[#9bc5ff]">Dias e horários</summary><dl className="tw:mb-0 tw:mt-2 tw:grid tw:gap-2">{service.rules.dailyWindows ? service.rules.dailyWindows.map(window=><div key={window.weekday} className="tw:flex tw:flex-wrap tw:justify-between tw:gap-2"><dt>{["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][window.weekday]}</dt><dd className="tw:m-0 tw:tabular-nums">{clock(window.startMinute)}–{clock(window.endMinute)}</dd></div>) : details.filter(detail=>detail.label!=="Quadras").map(detail=><div key={detail.label} className="tw:grid tw:grid-cols-[auto_minmax(0,1fr)] tw:gap-2"><dt>{detail.label}</dt><dd className="tw:m-0 tw:break-words">{detail.value}</dd></div>)}</dl></details>
      </article>;
    })}</section> : null}
    </>}
    {serviceConflict ? <p role="alert" className="tw:text-sm tw:text-red-700 tw:dark:text-red-300">Não há horários para esta duração. Escolha outra duração ou selecione um serviço compatível.</p> : null}
    {selection.hasConflict ? <p className={viewStyles.public_booking_conflict} role="alert">Há uma reserva conflitando com este período. Escolha outro horário ou uma duração menor.</p> : null}
    {pendingNotice}
    {createdGameId && canShareGames ? <ShareGameButton arenaSlug={arenaSlug} occurrenceId={createdGameId}/> : null}
    {message ? <p role="status" className="tw:text-sm">{message}{calendarUrl ? <> <a href={calendarUrl}>Adicionar ao meu calendário</a></> : null}</p> : null}
    </div>
    {<section aria-label="Resumo da reserva" className={cx(surface,"tw:sticky tw:top-5 tw:grid tw:min-w-0 tw:gap-4 tw:max-[1000px]:static")}>
      <header className="tw:grid tw:gap-2"><h2 className="tw:m-0 tw:text-xs tw:font-medium tw:uppercase tw:tracking-wider">Sua reserva</h2><time dateTime={startsAt.slice(0,10)} className="tw:text-lg tw:font-medium">{new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"2-digit",month:"long"}).format(new Date(`${startsAt.slice(0,10)}T12:00:00`))}</time><p className="tw:m-0 tw:break-words tw:text-xs tw:text-black tw:dark:text-[#bdd9e6]">Reserva para {matchSummary?.title ?? currentClient.name}</p>{matchSummary ? <p className="tw:m-0 tw:break-words tw:text-xs">{matchSummary.athletes.join(' · ')}</p> : null}<p className="tw:m-0 tw:text-sm">{slot?.label} às {endLabel(startsAt,durationMinutes)} · {duration(durationMinutes)}</p></header>
      <ul className="tw:m-0 tw:grid tw:list-none tw:gap-3 tw:border-y tw:border-[#d8e5e9] tw:px-0 tw:py-4 tw:dark:border-[#293648]">{[{ id: courtId, name: court ? `Quadra ${court.name}` : "Escolha um horário", priceCents: courtTotalCents, fixed: false }, ...selectedServices.map(service=>({id:service.id,name:service.name,priceCents:servicePriceCents(service.priceCents,Boolean(service.serviceHourly),durationMinutes),fixed:!service.serviceHourly}))].map(item=><li key={item.id} className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)_auto] tw:gap-2 tw:text-sm"><div className="tw:min-w-0 tw:break-words">{item.name}<small className="tw:block tw:text-xs tw:text-black tw:dark:text-[#bdd9e6]">{duration(durationMinutes)}{item.fixed ? " · valor fixo" : ""}</small></div><span className="tw:whitespace-nowrap tw:tabular-nums">{money(item.priceCents)}</span></li>)}</ul>
      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2"><span className="tw:text-sm">Valor total</span><output aria-label="Valor total da reserva" aria-live="polite" className="tw:text-2xl tw:font-bold tw:tabular-nums tw:text-[#087443]! tw:dark:text-[#6ee7b7]!">{money(selectedTotalCents)}</output></div>
      <button type="submit" className="tw:flex tw:min-h-12 tw:w-full tw:cursor-pointer tw:items-center tw:justify-center tw:gap-3 tw:rounded-[5px] tw:border-0 tw:bg-[#087443] tw:px-4 tw:py-3 tw:text-base tw:font-normal tw:text-white tw:hover:bg-[#065b35] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:disabled:cursor-not-allowed tw:disabled:opacity-60" data-portal-action disabled={pending || selection.hasConflict || serviceConflict || bookingBlocked}>{bookingBlocked ? "Reserva indisponível" : pending ? "Enviando reserva…" : !reviewing ? "Revisar reserva" : requiresPayment ? "Ir para pagamento" : "Solicitar reserva"}{!reviewing && !pending && !bookingBlocked ? <svg viewBox="0 0 24 24" className="tw:size-5 tw:shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg> : null}</button>
      {reviewing ? <button type="button" className={"tw:min-h-11 tw:cursor-pointer tw:rounded-[5px] tw:border tw:border-[#c7d8ec] tw:bg-white tw:px-3 tw:py-2 tw:text-sm tw:font-normal tw:text-[#202c3c] tw:hover:bg-[#f3f5f7] tw:dark:border-[#3b4e66] tw:dark:bg-[#101c2d] tw:dark:text-[#eff3f8]"} onClick={()=>{setReviewing(false);setCreatedGameId("");setCalendarUrl("");setMessage("");}}>Voltar à escolha</button> : <span className="tw:text-center tw:text-xs tw:text-black tw:dark:text-[#bdd9e6]">Você revisa tudo antes de confirmar.</span>}
    </section>}
    </div>
  </form><BookingReviewModal open={reviewing && mobileReview} onClose={()=>{setReviewing(false);setCreatedGameId("");setCalendarUrl("");setMessage("");}} onConfirm={()=>{if(formRef.current)submit(formRef.current);}} court={court?.name??""} date={new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"2-digit",month:"long"}).format(new Date(`${startsAt.slice(0,10)}T12:00:00`))} time={`${slot?.label??""} às ${endLabel(startsAt,durationMinutes)}`} duration={duration(durationMinutes)} client={matchSummary?.title??currentClient.name} items={[{id:courtId,name:court?`Quadra ${court.name}`:"Quadra",amount:money(courtTotalCents)},...selectedServices.map(service=>({id:service.id,name:service.name,amount:money(servicePriceCents(service.priceCents,Boolean(service.serviceHourly),durationMinutes))}))]} total={money(selectedTotalCents)} pending={pending} disabled={selection.hasConflict||serviceConflict||bookingBlocked} requiresPayment={requiresPayment} message={message}/></>;
}
