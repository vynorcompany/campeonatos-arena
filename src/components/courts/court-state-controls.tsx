"use client";

import { updateCourtStateAction } from "@/lib/actions/calendar/settings";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

function StateSwitch({ courtId, control, label, checked }: { courtId: string; control: "active" | "reservationsEnabled"; label: string; checked: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  function update() {
    const form = new FormData();
    form.set("courtId", courtId);
    form.set("control", control);
    form.set("enabled", String(!checked));
    setError("");
    start(async () => {
      try {
        const result = await updateCourtStateAction(form);
        if (result.error) setError(result.error);
        else router.refresh();
      } catch { setError("Não foi possível confirmar a alteração. Atualize a página antes de tentar novamente."); }
    });
  }
  return <div className="tw:min-w-0 tw:border-b tw:border-[var(--line)] tw:pb-2"><button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={pending} onClick={update} className="tw:flex tw:min-h-10 tw:w-full tw:cursor-pointer tw:items-center tw:justify-between tw:gap-4 tw:rounded-[5px] tw:border-0 tw:bg-transparent tw:p-1 tw:text-sm tw:text-[#172033] tw:focus-visible:outline-2 tw:focus-visible:outline-[#1e5ea8] tw:disabled:cursor-wait tw:disabled:opacity-60"><span>{pending ? "Salvando…" : label}</span><span aria-hidden="true" className={`tw:relative tw:h-5 tw:w-9 tw:shrink-0 tw:rounded-[5px] ${checked ? "tw:bg-[#087443]" : "tw:bg-[#697b8d]"}`}><span className={`tw:absolute tw:top-1 tw:size-3 tw:rounded-[2px] tw:bg-white ${checked ? "tw:right-1" : "tw:left-1"}`} /></span></button>{error ? <p role="alert" className="tw:mt-1 tw:text-xs tw:text-[#a51d21]">{error}</p> : null}</div>;
}

export function CourtStateControls({ courtId, active, reservationsEnabled }: { courtId: string; active: boolean; reservationsEnabled: boolean }) {
  return <div className="tw:grid tw:min-w-0 tw:gap-2 tw:sm:grid-cols-2"><StateSwitch courtId={courtId} control="active" label="Quadra ativa" checked={active} /><StateSwitch courtId={courtId} control="reservationsEnabled" label="Novas reservas" checked={reservationsEnabled} /></div>;
}
