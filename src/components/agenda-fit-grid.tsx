"use client";
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";

export function AgendaFitGrid({ interval, children }: { interval: number; children: ReactNode }) {
  const [fit, setFit] = useState(true);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    const grid = root?.querySelector<HTMLElement>(".daily-court-grid-scroll");
    if (!root || !grid) return;
    const measure = () => {
      const viewport = window.visualViewport;
      const bottom = viewport ? viewport.height + viewport.offsetTop : window.innerHeight;
      const bounds = grid.getBoundingClientRect();
      // The management shell can apply density zoom; convert viewport pixels to layout pixels.
      const scale = grid.offsetWidth ? bounds.width / grid.offsetWidth : 1;
      root.style.setProperty("--agenda-available-height", `${Math.max(180, (bottom - bounds.top - 16) / scale)}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);
  const minuteHeight = Math.max(fit ? 1 : 1.2, (fit ? 24 : 32) / Math.min(interval, 30));
  return <div ref={container} data-fit={fit} style={{ "--agenda-minute-height": `${minuteHeight}px` } as CSSProperties} className="tw:grid tw:min-w-0 tw:grid-cols-[minmax(0,1fr)_auto] tw:items-start tw:gap-2 tw:[&_.daily-court-grid-scroll]:col-span-full tw:[&_.daily-court-grid-scroll]:h-[var(--agenda-available-height,calc(100dvh-260px))] tw:[&_.daily-court-grid-scroll]:min-h-0 tw:[&_.agenda-event-content]:h-full! tw:[&_.agenda-event-content]:min-h-0! tw:[&_.agenda-event-content_.agenda-slot-entry]:h-full tw:[&_.agenda-event-content_.agenda-slot-trigger]:h-full tw:[&_.agenda-slot-entry]:min-h-0 tw:[&_.agenda-slot-trigger]:min-h-0 tw:[&_.agenda-booking-event-card]:min-h-0! tw:[&_.agenda-booking-event-card]:h-full tw:[&_.agenda-booking-event-card]:py-0! tw:[&_.agenda-booking-event-card]:flex! tw:[&_.agenda-booking-event-card]:items-center tw:[&_.agenda-booking-event-card]:gap-2 tw:[&_.agenda-booking-type-icon]:hidden! tw:[&_.agenda-booking-event-card>div]:flex tw:[&_.agenda-booking-event-card>div]:min-w-0 tw:[&_.agenda-booking-event-card>div]:flex-wrap tw:[&_.agenda-booking-event-card>div]:items-center tw:[&_.agenda-booking-event-card>div]:gap-x-2 tw:[&_.agenda-booking-event-card_strong]:text-xs! tw:[&_.agenda-booking-event-card_small]:text-xs! tw:[&_.agenda-booking-event-card>div>span]:hidden! tw:[&_.agenda-payment-indicator_svg]:size-4! tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)]:grid! tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)]:grid-cols-[minmax(0,1fr)_20px] tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)]:content-center tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)]:gap-0 tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)_strong]:leading-3! tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)>div]:flex-nowrap tw:[&_.agenda-booking-event-card:has(.agenda-pending-confirmation)_strong]:truncate tw:[&_.agenda-pending-confirmation]:min-h-0! tw:[&_.agenda-pending-confirmation]:shrink-0 tw:[&_.agenda-pending-confirmation]:whitespace-nowrap tw:[&_.agenda-slot-options-trigger]:size-6! tw:[&_.agenda-blocked-slot]:h-full tw:[&_.agenda-blocked-slot]:min-h-0! tw:[&_.agenda-blocked-slot]:flex-row tw:[&_.agenda-blocked-slot]:justify-between tw:[&_.agenda-blocked-slot]:gap-1 tw:[&_.agenda-blocked-slot]:px-1 tw:[&_.agenda-blocked-slot]:py-0 tw:[&_.agenda-blocked-slot_button]:min-h-0! tw:[&_.agenda-blocked-slot_button]:py-0! tw:[&_.agenda-selectable-slot]:min-h-0! tw:[&_.agenda-selectable-slot]:h-full tw:[&_.agenda-selectable-slot]:py-0!">
    <div className="tw:col-start-2 tw:row-start-1 tw:flex tw:justify-end"><button type="button" aria-pressed={fit} onClick={() => setFit(!fit)} className="tw:cursor-pointer tw:rounded-[5px] tw:border tw:border-[var(--line)] tw:bg-[var(--panel)] tw:px-2 tw:py-1 tw:text-xs tw:text-[var(--brand-strong)] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[var(--brand)]">{fit ? "Grade encaixada" : "Grade detalhada"}</button></div>{children}
  </div>;
}
