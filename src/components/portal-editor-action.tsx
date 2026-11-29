"use client";

import { useFormStatus } from "react-dom";
import { ActionIcon, actionIconButton } from "@/components/ui/action-icon";

export function PortalEditorAction({ label, kind }: { label: string; kind: "pin" | "toggle" | "delete" }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} aria-label={label} title={label} className={`${actionIconButton} ${kind === "delete" ? "tw:text-[#b42324]!" : kind === "toggle" ? "tw:text-[#087443]!" : "tw:text-[#7650a6]!"}`}>{kind === "delete" ? <ActionIcon name="trash" /> : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="tw:size-[18px]">{kind === "pin" ? <path d="m16 3 5 5-3 1-3 5v4l-4-4-7 7m3-16 3-1 5 5-1 3-7-7Z" /> : <><path d="M12 3v9M7 5.5a9 9 0 1 0 10 0" /></>}</svg>}</button>;
}
