"use client";
import { submenuTabs } from "@/components/ui/submenu-tabs";
import { NotificationTime } from "@/components/notifications/notification-time";

import { RequestCreditRescheduleButton } from "@/components/teachers/request-credit-reschedule-button";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { markAllPublicPlayerNotificationsReadAction, markPublicPlayerNotificationReadAction } from "@/lib/actions/public-player-notifications";
import type { AthletePortalNotification } from "@/lib/services/public-player-notifications";
import { cx } from "@/lib/ui/classes";

const iconBySource = { PLAYER: "✦", ARENA: "▣", FINANCE: "R$" };
type Position = { left: number; top: number; width: number; maxHeight: number };

export function AthletePortalNotifications({ arenaSlug, notifications }: { arenaSlug: string; notifications: AthletePortalNotification[] }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const [items, setItems] = useState(notifications);
  const [tab, setTab] = useState<"new" | "read">("new");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => setItems(notifications), [notifications]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(370, window.innerWidth - 24);
      const spaceBelow = window.innerHeight - rect.bottom - 20;
      setPosition({
        left: Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)),
        top: spaceBelow < 200 ? 12 : rect.bottom + 8,
        width,
        maxHeight: spaceBelow < 200 ? Math.max(80, window.innerHeight - 24) : spaceBelow,
      });
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
    };
    place();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const acknowledge = (item: AthletePortalNotification) => {
    setError("");
    startTransition(async () => {
      try {
        const result = await markPublicPlayerNotificationReadAction(arenaSlug, item.id, item.source);
        if (result?.error) { setError(result.error); return; }
        setItems(current => current.map(entry => entry.id === item.id ? { ...entry, isRead: true } : entry));
        router.refresh();
      } catch { setError("Não foi possível salvar a leitura. Tente novamente."); }
    });
  };
  const unread = items.filter(item => !item.isRead);
  const visible = items.filter(item => tab === "new" ? !item.isRead || openedIds.includes(item.id) : item.isRead);
  const persistent = unread.some(item => item.persistent);
  const markAllRead = (seenOnOpen = false) => {
    if (!unread.length || pending) return;
    setError(""); setNotice("");
    const ids = new Set(unread.map(item => item.id));
    setItems(current => current.map(item => ids.has(item.id) ? { ...item, isRead: true } : item));
    startTransition(async () => {
      try {
        const result = await markAllPublicPlayerNotificationsReadAction(arenaSlug, unread.map(({ id, source }) => ({ id, source })));
        if (result?.error) { setItems(current => current.map(item => ids.has(item.id) ? { ...item, isRead: false } : item)); setError(result.error); return; }
        if (!seenOnOpen) setTab("read");
        if (!seenOnOpen) setNotice("Notificações marcadas como lidas. Pendências financeiras continuam disponíveis em Finanças.");
        if (!seenOnOpen) router.refresh();
      } catch { setItems(current => current.map(item => ids.has(item.id) ? { ...item, isRead: false } : item)); setError("Não foi possível salvar a leitura. Tente novamente."); }
    });
  };

  return <>
    <button ref={triggerRef} type="button" className="tw:relative tw:grid tw:size-10 tw:shrink-0 tw:place-items-center tw:rounded-md tw:border-0 tw:bg-transparent tw:text-[#7041a6] tw:hover:text-[#542a83] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:dark:focus-visible:outline-[#a5caff] tw:dark:text-[#c7a8f2] tw:dark:hover:text-[#e2ceff]" aria-label="Notificações" title="Notificações" aria-expanded={open} aria-haspopup="dialog" onClick={() => { if (!open) { setOpenedIds(unread.map(item => item.id)); setTab(unread.length ? "new" : "read"); markAllRead(true); } setOpen(current => !current); }}>
      <svg className="tw:size-5 tw:fill-none tw:stroke-current tw:stroke-[1.7]" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {unread.length ? <b className={cx("tw:absolute tw:-top-1 tw:-right-1 tw:grid tw:min-w-4 tw:place-items-center tw:rounded-full tw:bg-[#b42318] tw:px-1 tw:text-[.6rem] tw:leading-4 tw:text-white", persistent ? "tw:animate-pulse" : "")}>{persistent ? "!" : unread.length > 9 ? "9+" : unread.length}</b> : null}
    </button>
    {open && position ? createPortal(<section ref={panelRef} role="dialog" aria-label="Notificações" className="tw:fixed tw:z-[9999] tw:flex tw:flex-col tw:overflow-hidden tw:rounded-2xl tw:border tw:border-[#d8e5e9] tw:bg-white tw:text-[#133047] tw:shadow-[0_18px_48px_rgba(0,22,38,.24)] tw:dark:border-[#2a4161] tw:dark:bg-[#0b1a30] tw:dark:text-[#eaf3ff]" style={position}>
      <header className="tw:flex tw:items-start tw:justify-between tw:gap-3 tw:border-b tw:border-[#d8e5e9] tw:p-4 tw:dark:border-[#2a4161]"><div><strong className="tw:block tw:text-sm">Notificações</strong><span className="tw:mt-1 tw:block tw:text-xs tw:text-[#606874] tw:dark:text-[#a4b3c8]">{pending ? "Atualizando..." : persistent ? "Há uma pendência para regularizar" : unread.length ? "Tudo que precisa da sua atenção" : "Nenhuma notificação nova"}</span></div><button type="button" className="tw:grid tw:size-7 tw:shrink-0 tw:place-items-center tw:rounded-lg tw:border-0! tw:bg-white! tw:text-lg tw:text-[#133047]! tw:dark:bg-[#2a4161]! tw:dark:text-[#eaf3ff]!" aria-label="Fechar notificações" onClick={() => setOpen(false)}>×</button></header>
      <nav className={submenuTabs.bar + " tw:px-3 tw:[--portal-ink:#354f70] tw:[--portal-accent:#1e5ea8] tw:dark:[--portal-ink:#eaf3ff] tw:dark:[--portal-accent:#a5bcdc]"} aria-label="Filtro de notificações"><button type="button" className={submenuTabs.item + " tw:text-xs"} aria-pressed={tab === "new"} onClick={() => setTab("new")}>Novas {unread.length ? `(${unread.length})` : ""}</button><button type="button" className={submenuTabs.item + " tw:text-xs"} aria-pressed={tab === "read"} onClick={() => setTab("read")}>Lidas</button>{unread.length ? <button type="button" className="tw:ml-auto tw:border-0! tw:bg-transparent! tw:text-xs tw:font-medium tw:text-[#08387b]! tw:dark:text-[#5b92de]!" onClick={() => markAllRead()} disabled={pending}>Ler tudo</button> : null}</nav>
      {error ? <p role="alert" className="tw:m-0 tw:bg-red-50 tw:p-3 tw:text-xs tw:text-red-800 tw:dark:bg-red-950 tw:dark:text-red-200">{error}</p> : null}
      {notice ? <p role="status" className="tw:m-0 tw:bg-emerald-50 tw:p-3 tw:text-xs tw:text-emerald-900 tw:dark:bg-emerald-950 tw:dark:text-emerald-100">{notice}</p> : null}
      <div className="tw:min-h-0 tw:overflow-y-auto">{visible.length ? visible.map((item) => <div key={item.id} className="tw:border-b tw:border-[#e5edef] tw:last:border-0"><Link href={item.href} className="tw:flex tw:items-start tw:gap-3 tw:p-3 tw:text-[#133047] tw:no-underline tw:last:border-0 tw:hover:bg-[#174983] tw:hover:text-white tw:focus-visible:bg-[#174983] tw:focus-visible:text-white tw:[&:hover_small]:text-white tw:[&:hover_em]:text-white tw:[&:focus-visible_small]:text-white tw:[&:focus-visible_em]:text-white tw:dark:border-[#2a4161] tw:dark:text-[#eaf3ff] tw:dark:hover:bg-[#174983] tw:dark:hover:text-white tw:dark:focus-visible:bg-[#174983] tw:dark:focus-visible:text-white" onClick={() => { if (!item.isRead) acknowledge(item); setOpen(false); }}><i className={cx("tw:grid tw:size-8 tw:shrink-0 tw:place-items-center tw:rounded-full tw:text-xs tw:font-semibold tw:not-italic", item.persistent ? "tw:bg-[#fff0ed] tw:text-[#b42318] tw:dark:bg-[#4a2927] tw:dark:text-[#ff9e8f]" : "tw:bg-[#174983] tw:text-white tw:dark:bg-[#174983] tw:dark:text-white")} aria-hidden="true">{iconBySource[item.source]}</i><span className="tw:min-w-0 tw:flex-1"><strong className="tw:block tw:text-xs">{item.title}</strong><small className="tw:mt-1 tw:block tw:text-xs tw:leading-snug tw:text-[#606874] tw:dark:text-[#a4b3c8]">{item.message}</small><NotificationTime value={item.createdAt}/></span><em className="tw:shrink-0 tw:text-[.65rem] tw:font-semibold tw:not-italic tw:text-[#08387b] tw:dark:text-[#5b92de]">{item.persistent ? "Quitar" : "Ver"}</em></Link>{item.creditBatchId?<div className="tw:px-3 tw:pb-3"><RequestCreditRescheduleButton arenaSlug={arenaSlug} batchId={item.creditBatchId}/></div>:null}</div>) : <p className="tw:p-5 tw:text-center tw:text-xs tw:text-[#606874] tw:dark:text-[#a4b3c8]">{tab === "new" ? "Nenhuma novidade por enquanto." : "Ainda não há notificações lidas."}</p>}</div>
    </section>, document.body) : null}
  </>;
}
