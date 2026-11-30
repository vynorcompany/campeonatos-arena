import { AgendaAvailabilityProvider, AgendaAvailabilityToggle, AgendaAvailabilityGrid } from "@/components/agenda-availability-filter";
import { getAgendaDay } from "@/lib/agenda/data";
import { parseAgendaDay } from "@/lib/backend/contracts/agenda-day";
import { OpenAgendaDateSlot } from "@/components/open-agenda-date-slot";
import { bookingPreviewName } from "@/lib/calendar/booking-preview-name";
import { AgendaFitGrid } from "@/components/agenda-fit-grid";
import { BlockedAgendaSlot } from "@/components/blocked-agenda-slot";
import { agendaSlotTimestamp } from "@/lib/calendar/agenda-slot-time";
import { AgendaLiveRefresh } from "@/components/agenda-live-refresh";
import { AgendaBulkSelection, AgendaSelectableSlot } from "@/components/agenda-bulk-selection";
import { cx } from "@/lib/ui/classes";
import { viewStyles } from "./page.utilities";
import Link from "next/link";
import type { ComponentProps, CSSProperties } from "react";
import { AgendaMonthPicker } from "@/components/agenda-month-picker";
import { AgendaSlotDialog as BaseAgendaSlotDialog } from "@/components/agenda-slot-dialog";
import { OnlineBookingSettingsDialog } from "@/components/online-booking-settings-dialog";
import { requireModuleView } from "@/lib/auth/guards";
import { arenaToday } from "@/lib/calendar/arena-wall-clock";
import { isAgendaManagedBooking } from "@/lib/calendar/agenda-managed-booking";
import { buildAgendaTimeline } from "@/lib/calendar/agenda-timeline";
import { canPerformPermission, canSendWhatsApp } from "@/lib/permissions";

export const dynamic = "force-dynamic";

type AgendaPageProps = { searchParams?: Promise<{ data?: string }> };

function parseDate(value?: string) { return value ? parseAgendaDay(value) ?? arenaToday() : arenaToday(); }
function startOfDay(value: Date) { return new Date(value.getFullYear(), value.getMonth(), value.getDate()); }
function addDays(value: Date, amount: number) { const next = new Date(value); next.setDate(next.getDate() + amount); return next; }
function dateInputValue(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`; }
function minuteLabel(value: number) { return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`; }
function bookingTypeIcon(value: string) {
  const type = value.trim().toLowerCase();
  if (type.includes("liga")) return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5.5v1.25A3.25 3.25 0 0 0 8.75 10.5M16 6h2.5v1.25a3.25 3.25 0 0 1-3.25 3.25M12 12.5V17m-3.5 3h7" /></svg>;
  if (type.includes("aula")) return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="2.5" /><path d="M6.5 20c.5-4 2.4-6 5.5-6s5 2 5.5 6M5 12l7-4 7 4" /></svg>;
  if (type.includes("super 12")) return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="2.25" /><circle cx="16" cy="8" r="2.25" /><path d="M3.75 19c.45-3.2 2-4.8 4.25-4.8S11.8 15.8 12.25 19M11.75 19c.45-3.2 2-4.8 4.25-4.8s3.8 1.6 4.25 4.8" /></svg>;
  if (type.includes("fixa")) return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4m8-4v4M7 11h10m-7 3h4" /></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4m8-4v4M7 11h10m-6 3h4m-4 3h3" /></svg>;
}

function PendingBookingStatus({ label }: { label: string }) {
  return <span className={viewStyles.agenda_pending_confirmation}><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="tw:shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{label}</span>;
}

function bookingEventCopy(title: string, bookingTypeName: string) {
  const prefix = `${bookingTypeName} · `;
  if (title.startsWith(prefix)) return { primary: title.slice(prefix.length) || bookingTypeName, secondary: bookingTypeName };
  return { primary: title, secondary: bookingTypeName };
}

function bookingTypeClass(bookingTypeName: string) {
  const type = bookingTypeName.trim().toLowerCase();
  if (type === "aula fixa") return viewStyles.agenda_event_type_fixed_lesson;
  if (type === "aula") return viewStyles.agenda_event_type_lesson;
  if (type === "plano") return viewStyles.agenda_event_type_plan;
  if (type === "super 12") return viewStyles.agenda_event_type_super12;
  if (type === "liga") return viewStyles.agenda_event_type_league;
  return viewStyles.agenda_event_type_booking;
}

export default async function AgendaPage(props: AgendaPageProps) {
  const searchParams = await props.searchParams;
  const auth = await requireModuleView("calendar");
  const canReceivePayments = canPerformPermission("finance:receivable:settle", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const selectedDate = startOfDay(parseDate(searchParams?.data));
  const {arena,courts,scheduleOccurrences,players,teachers,bookingTypes,servicePriceValues,bankAccounts,availableServices,onlineSettings,version} = await getAgendaDay(auth,dateInputValue(selectedDate));
  const courtOptions = courts.map((court) => ({ id: court.id, name: court.name }));
  const timeline = buildAgendaTimeline(courts.map(court => court.id), scheduleOccurrences, arena.scheduleStartMinute, arena.scheduleEndMinute, arena.scheduleSlotMinutes, Object.fromEntries(courts.map(court => [court.id, court.weeklyRules.filter(rule => rule.weekday === selectedDate.getDay()).flatMap(rule => [rule.startsAtMinute, rule.endsAtMinute])])));
  const visibleRanges = courts.flatMap(court => [...timeline.entries].flatMap(([key, entry]) => {
    if (!key.startsWith(`${court.id}:`)) return [];
    const rule = court.weeklyRules.find(rule => rule.weekday === selectedDate.getDay() && rule.startsAtMinute <= entry.startsAtMinute && rule.endsAtMinute > entry.startsAtMinute);
    return entry.occurrence || rule?.available ? [{ start: entry.startsAtMinute, end: entry.endsAtMinute }] : [];
  }));
  const timelineMinutes = arena.scheduleEndMinute - arena.scheduleStartMinute;
  const days = Array.from({ length: 7 }, (_, index) => addDays(selectedDate, index - 3));
  const weekday = selectedDate.getDay();
  const dayHref = (date: Date) => `/agenda?data=${dateInputValue(date)}`;
  const selectedDateLabel = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "short" }).format(selectedDate);
  const gridMinWidth = 52 + courts.length * 320;
  const canCreateBooking = canPerformPermission("calendar:booking:create", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canEditBooking = canPerformPermission("calendar:booking:edit", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canCancelBooking = canPerformPermission("calendar:booking:cancel", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canReleaseBooking = canPerformPermission("calendar:recurrence:release", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canOpenComandas = canPerformPermission("pos:command:create", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canCreatePlayer = canPerformPermission("players:create", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const canManageSchedule = canPerformPermission("calendar:settings:manage", auth.arenaRole, auth.systemRole, auth.editPermissions);
  const AgendaSlotDialog = (dialogProps: Omit<ComponentProps<typeof BaseAgendaSlotDialog>, "canCreateBooking" | "canEditBooking" | "canCancelBooking" | "canReleaseBooking" | "canOpenComandas" | "canCreatePlayer" | "bankAccounts" | "canReceivePayments">) => {
    const managed = !dialogProps.slot.occurrenceId || isAgendaManagedBooking(dialogProps.slot.sourceType ?? "");
    return <BaseAgendaSlotDialog {...dialogProps} availableServices={availableServices} canCreateBooking={canCreateBooking} canEditBooking={managed && canEditBooking} canCancelBooking={managed && canCancelBooking} canReleaseBooking={managed && canReleaseBooking} canOpenComandas={canOpenComandas} canCreatePlayer={canCreatePlayer} bankAccounts={bankAccounts} canReceivePayments={canReceivePayments} canOpenWhatsApp={canSendWhatsApp(auth.arenaRole,auth.systemRole,auth.editPermissions)} />;
  };

  return <AgendaAvailabilityProvider arenaId={auth.arenaId}><div className={viewStyles.agenda_page} aria-label="Agenda de quadras">
    <AgendaLiveRefresh date={dateInputValue(selectedDate)} version={version} />
    <div className={viewStyles.agenda_date_strip}>
      <Link href={dayHref(addDays(selectedDate, -1))} className={viewStyles.agenda_date_arrow} aria-label="Dia anterior">‹</Link>
      <div className={viewStyles.agenda_date_list}>{days.map((date) => { const selected = date.getTime() === selectedDate.getTime(); return <Link key={dateInputValue(date)} href={dayHref(date)} className={cx(selected ? viewStyles.agenda_date_item_agenda_date_item_active_agenda_date_item_centered : viewStyles.agenda_date_item)}><span>{new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(date).replace(".", "")}</span><strong>{date.getDate()}</strong></Link>; })}</div>
      <Link href={dayHref(addDays(selectedDate, 1))} className={viewStyles.agenda_date_arrow} aria-label="Próximo dia">›</Link>
      <Link href={dayHref(arenaToday())} className={viewStyles.agenda_today_link}>Hoje</Link>
      <div className={viewStyles.agenda_calendar_controls}><AgendaMonthPicker selectedDate={dateInputValue(selectedDate)} />{canManageSchedule && onlineSettings ? <OnlineBookingSettingsDialog settings={onlineSettings} /> : null}<AgendaAvailabilityToggle /></div>
    </div>
    <div className={viewStyles.agenda_grid_caption}><strong>{selectedDateLabel}</strong><span>Preço e disponibilidade por quadra</span></div>
    {courts.length > 1 ? <p className="tw:hidden tw:viewport-700:block tw:m-0 tw:text-xs tw:text-[#617991]">Deslize a grade para ver as outras quadras.</p> : null}
    <AgendaFitGrid interval={arena.scheduleSlotMinutes}>
    <AgendaBulkSelection allowed={canCreateBooking}>
    <AgendaAvailabilityGrid start={arena.scheduleStartMinute} end={arena.scheduleEndMinute} ranges={visibleRanges} hasCourts={courts.length>0}>
    {courts.length ? <div className={viewStyles.daily_court_grid_scroll} role="region" aria-label="Grade de horários por quadra" tabIndex={0}><table className={viewStyles.daily_court_grid} style={{ minWidth: gridMinWidth, gridTemplateColumns: `52px repeat(${courts.length}, minmax(0, 1fr))`, gridTemplateRows: "36px var(--agenda-time-rows)" }}><thead><tr><th scope="col" className="tw:left-0 tw:z-30! tw:row-start-1 tw:col-start-1"><span className="tw:sr-only">Horário</span></th>{courts.map((court, index) => <th scope="col" className="daily-court-heading" style={{ "--court-color": court.color, gridColumn: index + 2, gridRow: 1 } as CSSProperties} key={court.id}>{court.name}</th>)}</tr></thead><tbody><tr><th scope="row" className="agenda-time-ruler tw:sticky tw:left-0 tw:z-10 tw:p-0! tw:bg-[var(--panel)] tw:font-normal" style={{ gridColumn: 1, gridRow: `2 / span ${timelineMinutes}` }}><span className="tw:sr-only">Horas</span>{timeline.hours.map(minute => <time key={minute} data-hour-minute={minute} className="tw:absolute tw:left-0 tw:right-0 tw:border-t tw:border-[var(--line)] tw:pt-0.5 tw:text-center tw:text-[11px] tw:tabular-nums tw:text-[var(--ink)]" style={{ top: `var(--agenda-hour-${minute}-top)`, display: `var(--agenda-hour-${minute}-display)` }}>{minuteLabel(minute)}</time>)}</th></tr>{timeline.starts.map((slot) => <tr key={slot} data-slot-minute={slot}>{courts.map((court, courtIndex) => {
      const entry = timeline.entries.get(`${court.id}:${slot}`);
      if (!entry) return null;
      const occurrence = entry.occurrence;
      const slotEnd = entry.endsAtMinute;
      const cellStyle = { gridColumn: courtIndex + 2, gridRow: `${entry.startsAtMinute - arena.scheduleStartMinute + 2} / span ${slotEnd-entry.startsAtMinute}` };
      if (occurrence) { if (occurrence.bookingTypeName === "Bloqueio") return <td key={court.id} style={cellStyle} className="tw:border tw:border-red-200 tw:!bg-red-100 tw:p-0 tw:!text-red-900"><div className="agenda-blocked-cell"><BlockedAgendaSlot occurrenceId={occurrence.id} canRelease={canReleaseBooking} courtName={court.name} startsAt={minuteLabel(occurrence.startsAtMinute)} /></div></td>; const onlineBooking = occurrence.sourceType === "ONLINE_BOOKING"; const pendingOnlineConfirmation = onlineBooking && occurrence.status === "PENDING_CONFIRMATION"; const pendingOnlinePayment = onlineBooking && occurrence.status === "PENDING_PAYMENT"; const eventCopy = bookingEventCopy(occurrence.title, occurrence.bookingTypeName); const responsibleName = players.find(player => player.id === occurrence.responsiblePlayerId)?.name; return <td id={`reserva-${occurrence.id}`} data-notification-item={occurrence.id} className={cx(onlineBooking ? viewStyles.daily_court_event_daily_court_event_online : `${viewStyles.daily_court_event} ${bookingTypeClass(occurrence.bookingTypeName)}`)} key={court.id} style={cellStyle}><div className={viewStyles.agenda_event_content}><AgendaSlotDialog key={occurrence.id} players={players} courts={courtOptions} teachers={teachers} bookingTypes={bookingTypes} servicePrices={servicePriceValues} slot={{ occurrenceId: occurrence.id, updatedAt: occurrence.updatedAt, sourceType: occurrence.sourceType, createdAt: occurrence.createdAt, createdBy: occurrence.createdBy, courtId: court.id, courtIds: occurrence.occurrenceCourts.map((entry) => entry.courtId), courtName: court.name, dateLabel: selectedDateLabel, dateValue: dateInputValue(selectedDate), startsAt: minuteLabel(occurrence.startsAtMinute), endsAt: minuteLabel(occurrence.endsAtMinute), state: "OCCUPIED", pendingConfirmation: pendingOnlineConfirmation, priceCents: occurrence.courtPriceCents == null ? undefined : occurrence.courtPriceCents + occurrence.serviceReservations.reduce((sum, service) => sum + service.priceCents, 0), pricingIntervalMinutes: arena.scheduleSlotMinutes, pricingRules: court.weeklyRules, bookingTypeName: occurrence.bookingTypeName, notes: occurrence.notes, teacherId: occurrence.teacherId ?? undefined, responsiblePlayerId: occurrence.responsiblePlayerId ?? undefined, services: occurrence.serviceReservations.map(service => ({ id: service.id, name: service.serviceName, priceCents: service.priceCents })), participants: occurrence.participants.map((participant) => ({ playerId: participant.playerId, paid: participant.paid, bankAccountId: participant.bankAccountId ?? undefined, checkedInAt: participant.checkedInAt, amountCents: participant.amountCents, paymentMethod: participant.paymentMethod })) }}><div className={viewStyles.agenda_booking_event_card}><span className={viewStyles.agenda_booking_type_icon} title={occurrence.bookingTypeName}>{bookingTypeIcon(occurrence.bookingTypeName)}</span><div><small className="agenda-slot-time tw:inline-flex tw:shrink-0 tw:items-center tw:rounded-[3px] tw:bg-black/10 tw:px-1 tw:py-0.5 tw:tabular-nums tw:whitespace-nowrap tw:text-[11px] tw:font-normal">{minuteLabel(occurrence.startsAtMinute)}</small><strong title={responsibleName || eventCopy.primary}>{bookingPreviewName(responsibleName || eventCopy.primary)}</strong><span className={viewStyles.agenda_booking_type_label}>{eventCopy.secondary}</span>{occurrence.serviceReservations.length ? <span className="tw:block tw:text-[10px] tw:text-[var(--muted)]" title="Serviços incluídos">＋ {occurrence.serviceReservations.map(service => service.serviceName).join(" · ")} · {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(occurrence.participants.reduce((total, participant) => total + participant.amountCents, 0) / 100)}</span> : null}{occurrence.participants.some(participant => participant.checkedInAt) ? <span className="tw:block tw:text-xs tw:font-semibold tw:text-[#087443]">✓ {occurrence.participants.filter(participant => participant.checkedInAt).length} check-in(s)</span> : null}{!occurrence.responsiblePlayerId && !occurrence.teacherId ? <span className="tw:block tw:text-xs tw:text-amber-700">Sem responsável</span> : null}</div>{occurrence.participants.some((participant) => participant.paid) ? <span className={viewStyles.agenda_payment_indicator} title="Pagamento confirmado"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg></span> : null}{pendingOnlineConfirmation ? <PendingBookingStatus label="Aguardando confirmação" /> : null}{pendingOnlinePayment ? <PendingBookingStatus label="Aguardando pagamento" /> : null}</div></AgendaSlotDialog></div></td>; }
      const rule = court.weeklyRules.find((item) => item.weekday === weekday && item.startsAtMinute <= slot && item.endsAtMinute > slot);
      if (!rule || !rule.available) return <td data-agenda-unavailable style={cellStyle} className={viewStyles.daily_court_unavailable} key={court.id}><OpenAgendaDateSlot courtId={court.id} courtName={court.name} date={dateInputValue(selectedDate)} startsAtMinute={slot} endsAtMinute={slotEnd} allowed={canReleaseBooking} priceCents={rule?.priceCents ?? court.weeklyRules.find(row=>row.available)?.priceCents ?? 0}/></td>;
      return <td style={cellStyle} className={viewStyles.daily_court_available} key={court.id}><AgendaSelectableSlot selectable={slotEnd-slot === arena.scheduleSlotMinutes && (slot-arena.scheduleStartMinute)%arena.scheduleSlotMinutes === 0} slot={{ courtId: court.id, courtName: court.name, startsAt: agendaSlotTimestamp(dateInputValue(selectedDate), slot), endsAt: agendaSlotTimestamp(dateInputValue(selectedDate), slotEnd) }}><AgendaSlotDialog players={players} courts={courtOptions} teachers={teachers} bookingTypes={bookingTypes} servicePrices={servicePriceValues} slot={{ courtId: court.id, courtName: court.name, dateLabel: selectedDateLabel, dateValue: dateInputValue(selectedDate), startsAt: minuteLabel(slot), endsAt: minuteLabel(slotEnd), state: "AVAILABLE", priceCents: rule.priceCents, pricingIntervalMinutes: arena.scheduleSlotMinutes, pricingRules: court.weeklyRules }}><div className="tw:flex tw:h-full tw:items-center tw:gap-2"><time className="agenda-slot-time tw:inline-flex tw:h-full tw:shrink-0 tw:items-center tw:bg-[#e5edf5] tw:px-1 tw:text-[11px] tw:tabular-nums tw:font-normal tw:text-[var(--ink)]">{minuteLabel(slot)}</time><span>Disponível</span></div></AgendaSlotDialog></AgendaSelectableSlot></td>;
    })}</tr>)}</tbody></table></div> : <div className={viewStyles.agenda_empty}><h2>Nenhuma quadra configurada</h2><p>Cadastre e programe as quadras pelo menu Configurações.</p></div>}
    </AgendaAvailabilityGrid>
    </AgendaBulkSelection>
    </AgendaFitGrid>
  </div></AgendaAvailabilityProvider>;
}
