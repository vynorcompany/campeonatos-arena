"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AthletePortalPrefetch({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();
  const destinations = JSON.stringify(hrefs);
  useEffect(() => {
    const paths = [...new Set<string>(JSON.parse(destinations))];
    const allowed = new Set(paths.map(path => new URL(path, window.location.origin).href));
    const warmed = new Set<string>();
    const warm = (path: string) => {
      const url = new URL(path, window.location.origin);
      if (!allowed.has(url.href) || url.origin !== window.location.origin || warmed.has(url.href) || url.href === window.location.href) return;
      warmed.add(url.href);
      // App Router's explicit prefetch loads the complete dynamic route, unlike Link's automatic shell prefetch.
      router.prefetch(url.pathname + url.search);
    };
    const intent = (event: Event) => {
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (anchor) warm(anchor.href);
    };
    document.addEventListener("pointerover", intent, { passive: true });
    document.addEventListener("focusin", intent);
    document.addEventListener("touchstart", intent, { passive: true });
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    let index = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      if (index >= paths.length) return;
      if (document.visibilityState === "visible") warm(paths[index++]);
      timer = setTimeout(next, 1200);
    };
    // Stagger authorized destinations without competing with the initial screen or ignoring data-saving settings.
    if (!connection?.saveData && !/(^|-)2g$/.test(connection?.effectiveType ?? "")) timer = setTimeout(next, 1200);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", intent);
      document.removeEventListener("focusin", intent);
      document.removeEventListener("touchstart", intent);
    };
  }, [destinations, router]);
  return null;
}
