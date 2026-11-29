"use client";
import { viewStyles } from "./online-booking-settings-dialog.utilities";

import Link from "next/link";
import { arenaBookingPath } from "@/lib/arena-booking-path";
import { operationalWorkspace as ui } from "@/components/ui/operational-workspace";
import { useCallback, useState } from "react";
import { SafeActionForm } from "@/components/forms/safe-action-form";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/forms/submit-button";
import { updateOnlineBookingSettingsAction } from "@/lib/actions/calendar";

type OnlineBookingSettings = {
  arenaSlug: string;
  layout: string;
  requiresConfirmation: boolean;
  showReserved: boolean;
  paymentOnlineEnabled: boolean;
  enabled: boolean;
  leadTimeMinutes: number;
  overdueBlockDays: number | null;
  whatsappMessage: string;
  whatsappConfirmationEnabled: boolean;
};

export function OnlineBookingSettingsDialog({ settings }: { settings: OnlineBookingSettings }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const publicPath = arenaBookingPath(settings.arenaSlug);
  const [blockOverdue, setBlockOverdue] = useState(settings.overdueBlockDays !== null);
  const [whatsappEnabled, setWhatsappEnabled] = useState(settings.whatsappConfirmationEnabled);

  const closeSettings = useCallback(() => setOpen(false), []);

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}${publicPath}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return <>
    <button type="button" className={viewStyles.agenda_online_settings_trigger} onClick={() => setOpen(true)} aria-label="Configurações do agendamento online" title="Configurações do agendamento online"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="tw:size-4" aria-hidden="true"><path d="m9.5 3-.6 2.2-1.4.8-2.2-.6-2.5 4.2 1.6 1.6v1.6l-1.6 1.6 2.5 4.2 2.2-.6 1.4.8.6 2.2h5l.6-2.2 1.4-.8 2.2.6 2.5-4.2-1.6-1.6v-1.6l1.6-1.6-2.5-4.2-2.2.6-1.4-.8-.6-2.2Z"/><circle cx="12" cy="12" r="3"/></svg></button>
    <Modal title="Configurações do agendamento online" open={open} onClose={closeSettings} width="tw:max-w-[600px]">
      <div className="tw:grid tw:gap-4">
        <div className={viewStyles.online_booking_link}><div><strong>Link do VX4</strong><code>{publicPath}</code></div><button type="button" className={viewStyles.button_button_small} onClick={copyLink}>{copied ? "Link copiado" : "Copiar link"}</button></div>
        <Link href="/configuracoes/checkin" className="tw:block tw:text-xs tw:font-medium tw:text-[var(--primary)]">Check-in nas quadras · Configurar e gerar QR Code</Link>
        <SafeActionForm action={updateOnlineBookingSettingsAction} className={viewStyles.online_booking_settings_form} successMessage="Configurações do agendamento online salvas.">
          <label className={ui.field}>Disposição dos horários<select name="layout" defaultValue={settings.layout}><option value="BLOCKS">Blocos</option><option value="LIST">Lista</option></select></label>
          <label className={ui.field}>Prazo mínimo para agendamento<input name="leadTimeMinutes" type="number" min="0" max="10080" step="15" defaultValue={settings.leadTimeMinutes} /><small>Em minutos antes do horário escolhido.</small></label>
          <div className={viewStyles.online_booking_settings_toggles_form_full}>
            <label className={viewStyles.control_toggle}><input name="onlineBookingEnabled" type="checkbox" defaultChecked={settings.enabled} /><span aria-hidden="true" /><em>Reserva online disponível</em></label>
            <label className={viewStyles.control_toggle}><input name="requiresConfirmation" type="checkbox" defaultChecked={settings.requiresConfirmation} /><span aria-hidden="true" /><em>Confirmação de reserva</em></label>
            <label className={viewStyles.control_toggle}><input name="showReserved" type="checkbox" defaultChecked={settings.showReserved} /><span aria-hidden="true" /><em>Mostrar horários reservados</em></label>
            <label className={viewStyles.control_toggle}><input name="paymentOnlineEnabled" type="checkbox" defaultChecked={settings.paymentOnlineEnabled} /><span aria-hidden="true" /><em>Pagamento online</em></label>
            <div className="tw:grid tw:content-start tw:gap-2"><label className={viewStyles.control_toggle}><input name="overdueBlockEnabled" type="checkbox" checked={blockOverdue} onChange={event => setBlockOverdue(event.target.checked)} /><span aria-hidden="true" /><em>Bloquear reserva de cliente inadimplente</em></label>{blockOverdue ? <label className={ui.field}>Bloquear reservas após<input name="overdueBlockDays" type="number" min="1" max="365" step="1" defaultValue={settings.overdueBlockDays ?? 7} /><small>Dias de atraso em qualquer cobrança do cliente.</small></label> : <input type="hidden" name="overdueBlockDays" value={settings.overdueBlockDays ?? 7} />}</div>
            <label className={viewStyles.control_toggle}><input name="whatsappConfirmationEnabled" type="checkbox" checked={whatsappEnabled} onChange={event => setWhatsappEnabled(event.target.checked)} /><span aria-hidden="true" /><em>Enviar confirmação pelo WhatsApp</em></label>
          </div>
          {whatsappEnabled ? <label className={viewStyles.field_form_full}>Mensagem de WhatsApp<textarea name="whatsappMessage" defaultValue={settings.whatsappMessage} placeholder="Ex.: Olá, {cliente}! Sua reserva foi recebida para {data} às {horario}." /><small>Variáveis: {"{cliente}, {data}, {horario}, {quadra}, {arena}"}.</small></label> : <input type="hidden" name="whatsappMessage" value={settings.whatsappMessage} />}
          <div className={viewStyles.online_booking_settings_footer_form_full}><SubmitButton label="Salvar configurações" pendingLabel="Salvando..." className={viewStyles.button_button_primary} /></div>
        </SafeActionForm>
      </div>
    </Modal>
  </>;
}
