"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";

/** A brief brand introduction on a fresh installed-app launch, never on route changes. */
export function PortalLaunchAnimation({ active }: { active: boolean }) {
  const started = useRef(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) { setVisible(false); return; }
    if (started.current) return;
    started.current = true;
    const installed = window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (!installed || !window.matchMedia("(max-width: 760px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 1200);
    return () => window.clearTimeout(timer);
  }, [active]);
  return visible ? createPortal(<div data-portal-launch="true" aria-hidden="true" className="tw:pointer-events-none tw:fixed tw:inset-0 tw:z-[2000] tw:grid tw:place-items-center tw:bg-[#102d51] tw:animate-[vx4-launch-screen_1.15s_ease-out_both] tw:motion-reduce:hidden"><Image src="/brand/vx4-logo.svg" alt="" width={900} height={400} unoptimized className="tw:h-auto tw:w-[min(55vw,230px)] tw:animate-[vx4-launch-mark_1s_cubic-bezier(0.16,1,0.3,1)_both]" /></div>, document.body) : null;
}
