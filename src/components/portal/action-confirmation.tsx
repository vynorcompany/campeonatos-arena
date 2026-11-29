"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";

export const portalConfirmationAction = "tw:inline-flex tw:min-h-10 tw:items-center tw:justify-center tw:rounded-[5px] tw:border-0 tw:bg-[#087443] tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:text-white tw:no-underline tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983]";
export function PortalConfirmationContent({ message, children }: { message: string; children: ReactNode }) {
  return <div className="tw:grid tw:justify-items-center tw:gap-4 tw:py-2 tw:text-center tw:text-[#202c3c]">
    <svg viewBox="0 0 64 64" className="tw:size-16 tw:overflow-visible tw:text-[#087443] tw:motion-safe:animate-[booking-confirm_450ms_cubic-bezier(.16,1,.3,1)_both]" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="27" stroke="currentColor" strokeWidth="2"/><path d="m20 32 8 8 17-18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="tw:[stroke-dasharray:40] tw:motion-safe:animate-[booking-check_550ms_ease-out_both]"/></svg>
    <p role="status" className="tw:m-0 tw:max-w-xs tw:break-words tw:text-sm tw:leading-relaxed">{message}</p>{children}
  </div>;
}
type Confirmation = { message: string; title?: string };
const PortalConfirmationContext = createContext<((confirmation: Confirmation) => void) | null>(null);
/** Default feedback for successful portal mutations. Errors stay in the originating form. */
export function usePortalConfirmation() { return useContext(PortalConfirmationContext); }
export function PortalConfirmationProvider({ children }: { children: ReactNode }) {
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const confirm = useCallback((value: Confirmation) => setConfirmation(value), []);
  const close = () => setConfirmation(null);
  return <PortalConfirmationContext.Provider value={confirm}>{children}<Modal title={confirmation?.title ?? "Ação confirmada!"} open={Boolean(confirmation)} onClose={close} fixedSize={false} width="tw:max-w-[400px]">{confirmation ? <PortalConfirmationContent message={confirmation.message}><button type="button" className={portalConfirmationAction} onClick={close}>Entendi</button></PortalConfirmationContent> : null}</Modal></PortalConfirmationContext.Provider>;
}
