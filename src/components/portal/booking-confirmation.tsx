"use client";
import { PortalConfirmationContent, portalConfirmationAction } from "./action-confirmation";
import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";

export function BookingConfirmation({ arenaSlug, confirmed, calendarUrl }: { arenaSlug: string; confirmed: boolean; calendarUrl: string }) {
  const [open, setOpen] = useState(true);
  const title = confirmed ? "Reserva confirmada!" : "Solicitação confirmada!";
  const message = confirmed ? "Seu horário está garantido. Bom jogo!" : "Sua reserva foi enviada e aguarda a confirmação do clube.";
  const href = `/home?arena=${encodeURIComponent(arenaSlug)}&section=reservations`;
  const content = <PortalConfirmationContent message={message}><Link href={href} className={portalConfirmationAction}>Ver minhas reservas</Link>{calendarUrl ? <a href={calendarUrl} className="tw:text-sm tw:text-[#174983]">Adicionar ao calendário</a> : null}</PortalConfirmationContent>;
  return <section aria-label="Reserva enviada" className="tw:min-w-0"><h2 className="tw:text-lg tw:font-medium">{title}</h2>{!open ? content : null}<Modal title={title} open={open} onClose={() => setOpen(false)} fixedSize={false} width="tw:max-w-[400px]">{content}</Modal></section>;
}
