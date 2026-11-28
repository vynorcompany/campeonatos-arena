"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AthletePortalPrefetch({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();
  const destinations = JSON.stringify(hrefs);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? "")) return;
    const paths: string[] = JSON.parse(destinations);
    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      if (index >= paths.length) return;
      router.prefetch(paths[index++]);
      timer = setTimeout(next, 1200);
    };
    // Let the requested screen finish before warming the two most useful destinations.
    timer = setTimeout(next, 1200);
    return () => clearTimeout(timer);
  }, [destinations, router]);
  return null;
}
