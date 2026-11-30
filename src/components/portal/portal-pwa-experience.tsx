"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { usePortalPwa } from "./portal-pwa-provider";

export function PortalPwaExperience({ showInstallControl, compact = false }: { showInstallControl: boolean; compact?: boolean }) {
  const pwa = usePortalPwa();
  const [helpOpen, setHelpOpen] = useState(false);
  if (!pwa) return null;
  if (!showInstallControl) {
    return !pwa.online ? <div role="status" aria-atomic="true" className="tw:flex tw:items-start tw:gap-2 tw:rounded-[5px] tw:border tw:border-[#c69b35] tw:bg-[#fff8e7] tw:px-3 tw:py-2.5 tw:text-sm tw:text-[#654500] tw:dark:border-[#8f773f] tw:dark:bg-[#332b17] tw:dark:text-[#ffe2a1]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="tw:mt-0.5 tw:size-5 tw:shrink-0" aria-hidden="true"><path d="m3 3 18 18M2 8a16 16 0 0 1 3-2m4-1a16 16 0 0 1 13 3M5 12a11 11 0 0 1 4-2m5 0a11 11 0 0 1 5 2M8 16a6 6 0 0 1 8 0"/><circle cx="12" cy="20" r=".7"/></svg><span>Sem conexão. Conecte-se à internet para consultar e atualizar seus dados.</span></div> : null;
  }
  if (pwa.installed) return null;
  const controlClass = compact
    ? "tw:flex tw:min-h-11 tw:w-fit tw:cursor-pointer tw:items-center tw:rounded-[5px] tw:border-0 tw:bg-transparent tw:p-0 tw:text-white tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:dark:focus-visible:outline-[#a5caff] tw:disabled:cursor-not-allowed tw:disabled:opacity-60 tw:[&:hover>span]:bg-[#065b35]"
    : "tw:inline-flex tw:min-h-11 tw:cursor-pointer tw:items-center tw:gap-2 tw:rounded-[5px] tw:border-0 tw:bg-[#174983] tw:px-4 tw:py-2 tw:text-sm tw:font-normal tw:text-white tw:hover:bg-[#103c70] tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-[#174983] tw:dark:focus-visible:outline-[#a5caff] tw:disabled:cursor-not-allowed tw:disabled:opacity-60";
  const faceClass = compact
    ? "tw:inline-flex tw:min-h-8 tw:items-center tw:gap-[7px] tw:rounded-[5px] tw:bg-[#087443] tw:px-[11px] tw:py-1 tw:text-xs tw:font-normal tw:text-white"
    : "tw:inline-flex tw:items-center tw:gap-2";
  const label = compact ? "Instalar VX4" : "Instalar aplicativo";
  return <section aria-label="Instalar VX4" className={`${compact ? "tw:grid tw:justify-items-end " : ""}tw:min-[1100px]:hidden tw:[@media(display-mode:standalone)]:hidden tw:min-w-0 tw:text-[#202c3c] tw:dark:text-[#e9edf3]`}>
    <button type="button" onClick={() => { if (pwa.canInstall && pwa.platform !== "ios") void pwa.install(); else setHelpOpen(true); }} disabled={pwa.installing || !pwa.online} className={controlClass}><span className={faceClass}><InstallIcon compact={compact}/>{pwa.installing ? "Abrindo instalação…" : label}</span></button>
    <Modal title={pwa.platform === "ios" ? "Instalar VX4 no iPhone" : "Instalar VX4"} open={helpOpen} onClose={() => setHelpOpen(false)} fixedSize={false} width="tw:max-w-[420px]" footer={<button type="button" onClick={() => setHelpOpen(false)} className="tw:ml-auto tw:flex tw:min-h-11 tw:items-center tw:justify-center tw:rounded-[5px] tw:border-0 tw:bg-[#087443] tw:px-5 tw:text-sm tw:font-normal tw:text-white tw:hover:bg-[#065b35]">Entendi</button>}>
      <ol className="tw:m-0 tw:grid tw:list-decimal tw:gap-4 tw:pl-5 tw:text-sm tw:leading-relaxed tw:text-[#202c3c]">{pwa.platform === "ios" ? <><li>Abra este portal no <strong>Safari</strong>.</li><li>Toque em <strong>Compartilhar</strong> <svg aria-label="Ícone Compartilhar" role="img" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="tw:inline-block tw:size-5 tw:align-middle tw:text-[#174983]"><path d="M12 16V3m-4 4 4-4 4 4M7 11H4v10h16V11h-3"/></svg>. Dependendo da versão, essa opção fica no menu do navegador.</li><li>Escolha <strong>Adicionar à Tela de Início</strong> e confirme em <strong>Adicionar</strong>. Se aparecer, mantenha <strong>Abrir como App da Web</strong> ativado.</li></> : <><li>Abra o menu do navegador.</li><li>Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</li><li>Confirme a instalação do VX4.</li></>}</ol>
    </Modal>
    {pwa.error ? <p role="status" className="tw:mt-2 tw:mb-0 tw:text-sm tw:text-[#a23223] tw:dark:text-[#ffb9ab]">{pwa.error}</p> : null}
  </section>;
}
function InstallIcon({ compact = false }: { compact?: boolean }) {
  return <svg className={`${compact ? "tw:size-4" : "tw:size-5"} tw:shrink-0`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5"/></svg>;
}
