"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Modal } from "./modal";
import { operationalWorkspace as ui } from "./operational-workspace";

export function SettingsDialogButton({ label, title = label, children, secondary = false, fixedSize = true }: { label: string; title?: string; children: ReactNode; secondary?: boolean; fixedSize?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return <><button type="button" className={`${secondary ? ui.secondary : ui.primary} tw:w-fit tw:max-w-full tw:justify-self-start`} onClick={() => setOpen(true)}>{label}</button><Modal fixedSize={fixedSize} title={title} open={open} onClose={close}>{children}</Modal></>;
}
