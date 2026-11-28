"use client";
import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";

export function BookingConfirmation({ arenaSlug, confirmed, calendarUrl }: { arenaSlug: string; confirmed: boolean; calendarUrl: string }) {
  const [open, setOpen] = useState(true);
  const title = confirmed ? "Reserva confirmada!" : "Solicitação confirmada!";
  const message = confirmed ? "Seu horário está garantido. Bom jogo!" : "Sua reserva foi enviada e aguarda a confirmação do clube.";
  const href = `/home?arena=${encodeURIComponent(arenaSlug)}&section=reservations`;
  const content = <div className="tw:grid tw:justify-items-center tw:gap-4 tw:py-2 tw:text-center tw:text-[#202c3c]">
    <svg viewBox="0 0 64 64" className="tw:size-16 tw:overflow-visible tw:text-[#087443] tw:motion-safe:animate-[booking-confirm_450ms_cubic-bezier(.16,1,.3,1)_both]" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="27" stroke="currentColor" strokeWidth="2"/><path d="m20 32 8 8 17-18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="tw:[stroke-dasharray:40] tw:motion-safe:animate-[booking-check_550ms_ease-out_both]"/></svg>
    <p role="status" className="tw:m-0 tw:max-w-xs tw:text-sm tw:leading-relaxed">{message}</p><Link href={href} className="tw:inline-flex tw:min-h-10 tw:items-center tw:justify-center tw:rounded-[5px] tw:bg-[#087443] tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:text-white tw:no-underline tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983]">Ver minhas reservas</Link>{calendarUrl ? <a href={calendarUrl} className="tw:text-sm tw:text-[#174983]">Adicionar ao calendário</a> : null}
  </div>;
  return <section aria-label="Reserva enviada" className="tw:min-w-0"><h2 className="tw:text-lg tw:font-medium">{title}</h2>{!open ? content : null}<Modal title={title} open={open} onClose={() => setOpen(false)} fixedSize={false} width="tw:max-w-[400px]">{content}</Modal></section>;
}
