"use client";
import { useLinkStatus } from "next/link";
export function PortalNavigationPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span role="status" className="tw:inline-flex tw:items-center"><span aria-hidden="true" className="tw:size-3 tw:rounded-full tw:border-2 tw:border-current tw:border-r-transparent tw:motion-safe:animate-spin"/><span className="tw:sr-only">Abrindo…</span></span>;
}
