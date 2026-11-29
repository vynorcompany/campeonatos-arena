"use client";
import { usePortalConfirmation } from "./action-confirmation";
import { useState } from "react";
import { ShareGameButton } from "@/components/courts/share-game-button";
import type { PortalReservation } from "@/lib/backend/contracts/portal-reservations";
export function ReservationInvite({ reservation, arenaSlug }: { reservation: PortalReservation; arenaSlug: string }) {
  const confirm = usePortalConfirmation();
  const [notice, setNotice] = useState("");
  const text = `Vamos jogar? ${reservation.courtName} · ${reservation.when}. ${reservation.title}`;
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: "Convite para jogar", text }); return; }
      await navigator.clipboard.writeText(text); if (confirm) confirm({ title: "Convite copiado!", message: "Envie para quem vai jogar com você." }); else setNotice("Convite copiado. Envie para quem vai jogar com você.");
    } catch (error) { if (!(error instanceof Error && error.name === "AbortError")) setNotice(text); }
  };
  if (reservation.canShareGame) return <ShareGameButton arenaSlug={arenaSlug} occurrenceId={reservation.id} label="Convidar para jogar"/>;
  return <div className="tw:grid tw:gap-2"><button type="button" onClick={share} className="tw:min-h-10 tw:w-fit tw:rounded-[5px] tw:border-0 tw:bg-[#174983] tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:text-white tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983]">Convidar para jogar</button>{notice ? <p role="status" className="tw:m-0 tw:text-sm">{notice}</p> : null}</div>;
}
