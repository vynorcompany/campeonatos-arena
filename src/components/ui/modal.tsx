"use client";
import { operationalTypography } from "./operational-typography.utilities";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

let modalLocks = 0;
let previousBodyOverflow = "";

export function Modal({ title, open, onClose, children, width = "tw:max-w-[620px]", fixedSize = true, footer, heightClassName = "", tone = "default" }: { tone?: "default" | "management" | "management-strong"; footer?: ReactNode; heightClassName?: string; title: string; open: boolean; onClose: () => void; children: ReactNode; width?: string; fixedSize?: boolean }) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const panel = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  const [viewport, setViewport] = useState<{top:number;height:number} | null>(null);
  useEffect(() => {
    if (!open) return;
    const visual = window.visualViewport;
    if (!visual) return;
    const update = () => {
      const scale = (Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1) * (Number.parseFloat(getComputedStyle(document.body).zoom) || 1);
      setViewport({top:visual.offsetTop/scale,height:visual.height/scale});
    };
    update();
    visual.addEventListener("resize", update);
    visual.addEventListener("scroll", update);
    return () => { visual.removeEventListener("resize", update); visual.removeEventListener("scroll", update); };
  }, [open]);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open || !mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    if (modalLocks++ === 0) { previousBodyOverflow = document.body.style.overflow; document.body.style.overflow = "hidden"; }
    const focusable = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]') ?? []).filter(node => node.getClientRects().length);
    (panel.current?.querySelector<HTMLElement>("[data-modal-autofocus]") ?? focusable()[0] ?? panel.current)?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
      if (dialogs[dialogs.length - 1] !== panel.current) return;
      if (event.key === "Escape" && panel.current?.querySelector('[data-modal-popover-open="true"]')) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onCloseRef.current(); }
      if (event.key !== "Tab") return;
      const items = focusable(); const first = items[0]; const last = items.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !panel.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key, true);
    return () => { if (--modalLocks === 0) document.body.style.overflow = previousBodyOverflow; document.removeEventListener("keydown", key, true); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [open, mounted]);
  // A keyboard or landscape phone can leave too little room for fixed header/footer rows.
  const scrollWhole = fixedSize && viewport !== null && viewport.height < 320;
  const panelHeightClasses = scrollWhole
    ? heightClassName.split(/\s+/).filter(token => !/^tw:(?:min-|max-)?h-/.test(token)).join(" ")
    : heightClassName;
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      if (panel.current) panel.current.scrollTop = 0;
      const active = document.activeElement;
      if (active instanceof HTMLElement && panel.current?.contains(active)) {
        active.scrollIntoView({block:"nearest"});
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, scrollWhole]);
  if (!mounted || !open) return null;
  return createPortal(<div className={`${operationalTypography} tw:fixed tw:inset-0 tw:z-[1100] tw:grid tw:place-items-center tw:bg-slate-950/40 tw:[--modal-pad-top:max(12px,env(safe-area-inset-top))] tw:[--modal-pad-bottom:max(12px,env(safe-area-inset-bottom))] tw:pt-[var(--modal-pad-top)] tw:pb-[var(--modal-pad-bottom)] tw:pl-[max(12px,env(safe-area-inset-left))] tw:pr-[max(12px,env(safe-area-inset-right))]`} style={viewport ? {top:viewport.top,height:viewport.height,bottom:"auto"} : undefined} onClick={event => event.stopPropagation()} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section style={viewport ? {maxHeight:`calc(${viewport.height}px - var(--modal-pad-top) - var(--modal-pad-bottom))`} : undefined} ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={`tw:grid tw:w-full tw:min-w-0 tw:gap-4 tw:rounded-xl tw:[&_:where(input:not([type=checkbox]):not([type=radio]),select,textarea)]:rounded-[5px]! tw:border tw:border-[var(--line)] tw:bg-white tw:p-4 tw:text-[var(--ink)] tw:shadow-xl tw:max-h-[calc(100dvh_-_var(--modal-pad-top)_-_var(--modal-pad-bottom))] tw:overflow-y-auto ${width} ${fixedSize && !scrollWhole ? "tw:h-[min(600px,calc(var(--workspace-viewport-height,100dvh)_-_32px))] tw:grid-rows-[auto_minmax(0,1fr)] tw:overflow-hidden!" : ""} ${fixedSize && !scrollWhole && footer ? "tw:grid-rows-[auto_minmax(0,1fr)_auto]!" : ""} ${panelHeightClasses} ${scrollWhole ? "tw:block! tw:h-auto! tw:overflow-y-auto! tw:overscroll-contain" : ""}`}><header className={`tw:flex tw:items-center tw:justify-between tw:gap-3 tw:border-b tw:border-[var(--line)] tw:pb-3 ${tone === "management-strong" ? "tw:rounded-[5px] tw:border-[#174983] tw:bg-[#174983] tw:px-4 tw:pt-3 tw:text-white" : tone === "management" ? "tw:rounded-[5px] tw:border-[#bfd2e9] tw:bg-[#edf4fd] tw:px-3 tw:pt-3 tw:text-[#174983]" : ""}`}><h2 id={titleId} className="tw:m-0 tw:text-base tw:font-semibold">{title}</h2><button type="button" aria-label={`Fechar ${title}`} onClick={onClose} className="tw:grid tw:size-8 tw:shrink-0 tw:cursor-pointer tw:place-items-center tw:rounded-[5px] tw:border tw:border-[var(--line)] tw:bg-white tw:text-[var(--muted)] tw:hover:bg-[#1e5ea8] tw:hover:text-white"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="tw:size-4" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></header>{fixedSize ? <div className={scrollWhole ? "tw:my-4 tw:min-w-0" : "tw:min-h-0 tw:min-w-0 tw:overflow-y-auto tw:overscroll-contain"}>{children}</div> : children}{footer ? <div className="tw:min-w-0 tw:shrink-0 tw:border-t tw:border-[var(--line)] tw:pt-3">{footer}</div> : null}</section></div>, document.body);
}
