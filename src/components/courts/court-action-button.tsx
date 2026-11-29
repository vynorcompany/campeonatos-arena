"use client";

import { useFormStatus } from "react-dom";
import { ActionIcon } from "@/components/ui/action-icon";

export function CourtActionButton({ action }: { action: "up" | "down" | "remove" }) {
  const { pending } = useFormStatus();
  const remove = action === "remove";
  const label = remove ? "Remover faixa" : action === "up" ? "Mover quadra para cima" : "Mover quadra para baixo";
  return <button type="submit" aria-label={label} title={label} disabled={pending} className={`tw:inline-flex tw:min-h-8 tw:cursor-pointer tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-[5px] tw:border-0 tw:px-2.5 tw:py-1 tw:text-xs tw:font-normal tw:text-white tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:disabled:cursor-wait tw:disabled:opacity-60 ${remove ? "tw:bg-[#b42324] tw:hover:bg-[#901c1d] tw:focus-visible:outline-[#b42324]" : "tw:bg-[#215da5] tw:hover:bg-[#174983] tw:focus-visible:outline-[#215da5]"}`}>{remove ? <ActionIcon name="trash" /> : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="tw:size-4"><path d={action === "up" ? "m6 12 6-6 6 6M12 6v14" : "m6 12 6 6 6-6M12 4v14"} strokeLinecap="round" strokeLinejoin="round" /></svg>}{pending ? "Aguarde…" : remove ? "Remover" : action === "up" ? "Subir" : "Descer"}</button>;
}
