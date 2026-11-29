"use client";
import Link from "next/link";
import { PortalNavigationPending } from "./portal-navigation-pending";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePortalConfirmation } from "./action-confirmation";
import { ReservationInvite } from "./reservation-invite";
import { Modal } from "@/components/ui/modal";
import { cancelPortalReservationAction } from "@/lib/actions/calendar/publicBookings";
import type { PortalReservation } from "@/lib/backend/contracts/portal-reservations";

const action = "tw:inline-flex tw:min-h-10 tw:items-center tw:justify-center tw:gap-2 tw:rounded-[5px] tw:border-0 tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:no-underline tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983]";
export function PortalReservations({ reservations, arenaSlug, bookingHref, bookingAvailable = true }: { reservations: PortalReservation[]; arenaSlug: string; bookingHref: string; bookingAvailable?: boolean }) {
  const confirm = usePortalConfirmation();
  const [selected, setSelected] = useState<PortalReservation | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const close = () => { if (!pending) { setSelected(null); setConfirmCancel(false); setError(""); } };
  const cancel = () => {
    if (!selected || pending) return;
    setError("");
    startTransition(async () => {
      try {
        const form = new FormData(); form.set("arenaSlug", arenaSlug); form.set("occurrenceId", selected.id);
        const result = await cancelPortalReservationAction(form);
        if (result.error) { setError(result.error); return; }
        setSelected(null); setConfirmCancel(false); confirm?.({ title: "Reserva cancelada!", message: "O horário foi liberado. Valores existentes permanecem para acerto com o clube." }); router.refresh();
      } catch { setError("Não foi possível cancelar. Confira suas reservas e tente novamente."); }
    });
  };
  return <section aria-label="Reservas do atleta" className="tw:grid tw:min-w-0 tw:gap-4 tw:text-[var(--portal-ink)]">
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3"><p className="tw:m-0 tw:text-sm">{reservations.length ? `${reservations.length} ${reservations.length === 1 ? "reserva futura" : "reservas futuras"}` : "Seus próximos jogos"}</p>{bookingAvailable ? <Link href={bookingHref} className={`${action} tw:bg-[#087443] tw:text-white tw:hover:bg-[#065b35]`}>Nova reserva<PortalNavigationPending/></Link> : null}</div>
    {reservations.length ? <div className="tw:grid tw:min-w-0 tw:gap-2">{reservations.map(reservation => <button type="button" key={reservation.id} onClick={() => { setSelected(reservation); setConfirmCancel(false); setError(""); }} className="tw:grid tw:w-full tw:min-w-0 tw:grid-cols-[minmax(0,1fr)_auto] tw:items-center tw:gap-3 tw:rounded-[5px] tw:border tw:border-[var(--portal-line)] tw:bg-[var(--portal-surface)] tw:p-4 tw:text-left tw:text-inherit tw:hover:border-[#174983] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983]">
      <span className="tw:grid tw:min-w-0 tw:gap-1"><span data-reservation-court className="tw:break-words tw:text-base tw:font-medium">{reservation.courtName}</span><span data-reservation-time className="tw:text-sm tw:tabular-nums">{reservation.when}</span><span className="tw:flex tw:flex-wrap tw:gap-x-2 tw:text-xs tw:text-[var(--portal-muted)]"><span>{reservation.title}</span><span data-reservation-status>{reservation.status}</span></span></span><svg className="tw:size-5 tw:text-[#1e5ea8] tw:dark:text-[#a5caff]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
    </button>)}</div> : <p className="tw:my-6 tw:text-sm tw:text-[var(--portal-muted)]">Nenhuma reserva futura. Escolha um horário para seu próximo jogo.</p>}
    <Modal open={Boolean(selected)} onClose={close} title={confirmCancel ? "Cancelar reserva?" : "Sua reserva"} fixedSize={false} width="tw:max-w-[480px]">
      {selected ? <div className="tw:grid tw:gap-4 tw:text-[#202c3c]">
        <div className="tw:grid tw:gap-1"><strong className="tw:text-base tw:font-medium">{selected.courtName}</strong><span className="tw:text-sm tw:tabular-nums">{selected.when}</span><span className="tw:text-xs">{selected.status}</span></div>
        {confirmCancel ? <><p className="tw:m-0 tw:text-sm tw:leading-relaxed">Este horário será liberado. Valores pagos ou cobranças existentes serão mantidos para acerto com o clube.</p><div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-2"><button type="button" disabled={pending} className={`${action} tw:bg-white tw:text-[#174983]`} onClick={() => setConfirmCancel(false)}>Manter reserva</button><button type="button" disabled={pending} className={`${action} tw:bg-[#b42318] tw:text-white tw:disabled:opacity-60`} onClick={cancel}>{pending ? "Cancelando…" : "Confirmar cancelamento"}</button></div></> : <><p className="tw:m-0 tw:break-words tw:text-sm">{selected.title}</p>{selected.status === "Confirmada" ? <ReservationInvite arenaSlug={arenaSlug} reservation={selected}/> : null}{selected.status === "Aguardando pagamento" ? <Link className={`${action} tw:bg-[#087443] tw:text-white`} href={`/reservar/${encodeURIComponent(arenaSlug)}/pagamento/${encodeURIComponent(selected.id)}`}>Concluir pagamento</Link> : null}{selected.canCancel ? <button type="button" className={`${action} tw:w-fit tw:bg-transparent tw:px-0 tw:text-[#b42318]`} onClick={() => setConfirmCancel(true)}>Cancelar reserva</button> : null}</>}
        {error ? <p role="alert" className="tw:m-0 tw:text-sm tw:text-[#b42318]">{error}</p> : null}
      </div> : null}
    </Modal>
  </section>;
}
