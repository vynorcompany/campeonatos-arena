"use client";

import { ActionIcon, actionIconButton } from "@/components/ui/action-icon";
import { PortalEditorAction } from "@/components/portal-editor-action";
import { Modal } from "@/components/ui/modal";

import { viewStyles } from "./portal-editor-panels.utilities";

import { useCallback, useRef, useState } from "react";
import { SafeActionForm } from "@/components/forms/safe-action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import {
  createPortalAnnouncementAction,
  createPortalEventPostAction,
  deletePortalAnnouncementAction,
  deletePortalEventPostAction,
  replacePortalEventPostImageAction,
  togglePortalAnnouncementAction,
  togglePortalAnnouncementPinAction,
  togglePortalEventPostAction,
  togglePortalEventPostPinAction,
  updatePortalEventPostAction
} from "@/lib/actions/client-portal";

type Announcement = { id: string; title: string; message: string; active: boolean; pinned: boolean; linkUrl: string };
type Post = { id: string; title: string; caption: string; imageUrl: string; linkUrl: string | null; active: boolean; pinned: boolean };
const portalEventImageTypes = ["image/jpeg", "image/png", "image/webp"];

function validatePortalEventImage(formData: FormData) {
  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) return "Selecione uma imagem para o evento.";
  if (!portalEventImageTypes.includes(image.type)) return "O arquivo selecionado não é uma imagem. Envie JPG, PNG ou WebP.";
  if (image.size > 25 * 1024 * 1024) return "A imagem original deve ter no máximo 25 MB.";
  return null;
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  const closeRef = useRef(close);
  closeRef.current = close;
  const closeDialog = useCallback(() => closeRef.current(), []);
  return <Modal title={title} open onClose={closeDialog}><div className="portal-editor-dialog tw:[&_input]:rounded-[5px]! tw:[&_textarea]:rounded-[5px]! tw:[&_button]:rounded-[5px]!">{children}</div></Modal>;
}

function ImageUploadField() {
  const [fileName, setFileName] = useState("");
  return (
    <label className={viewStyles.portal_upload_field}>
      <span>Imagem do evento em destaque</span>
      <small>Tamanho ideal: 1080 × 1920 px, proporção 9:16 (vertical). A imagem é otimizada automaticamente.</small>
      <input name="image" type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")} />
      <span className={viewStyles.portal_upload_control}><strong>Selecionar imagem</strong><em>{fileName || "JPG, PNG ou WebP · até 25 MB"}</em></span>
    </label>
  );
}

export function PortalEditorPanels({ announcements, posts, panel }: { announcements: Announcement[]; posts: Post[]; panel?: "notices" | "events" }) {
  const [dialog, setDialog] = useState<"notice" | "event" | null>(null);
  const [postToEdit, setPostToEdit] = useState<Post | null>(null);
  const [postToReplace, setPostToReplace] = useState<Post | null>(null);
  return (
    <div className={`${viewStyles.portal_editor_workspace} tw:[&_button]:rounded-[5px] tw:[&_input]:rounded-[5px] tw:[&_textarea]:rounded-[5px] tw:[&_article]:py-3 tw:[&_article]:gap-3 tw:[&_h2]:text-base tw:[&_h2]:font-medium`}>
      {panel !== "events" ? <section className={viewStyles.section_card}>
        <header className={viewStyles.portal_editor_header}><div><h2>Avisos <span className="tw:ml-2 tw:text-xs tw:font-normal tw:text-[#52647a]">{announcements.length}</span></h2></div><button className={viewStyles.button_button_primary_button_small} type="button" onClick={() => setDialog("notice")}>Novo aviso</button></header>
        <div className={viewStyles.client_portal_settings_list}>
          <>{announcements.map((announcement) => <article key={announcement.id}><div><strong>{announcement.pinned ? <span className="tw:mr-2 tw:text-xs tw:text-[#1e5ea8]">Fixado ·</span> : null}{announcement.title}</strong><span className={`tw:w-fit tw:rounded-[4px] tw:px-2 tw:py-0.5 tw:text-xs ${announcement.active ? "tw:bg-[#e3f4eb] tw:text-[#08633c]!" : "tw:bg-[#fbe7e7] tw:text-[#a51d21]!"}`}>{announcement.active ? "Aviso ativo" : "Aviso desativado"}{announcement.linkUrl ? " · Link ativo" : ""}</span><span className={viewStyles.portal_editor_text}>{announcement.message}</span></div><div className={viewStyles.section_actions}><SafeActionForm action={togglePortalAnnouncementPinAction}><input type="hidden" name="announcementId" value={announcement.id} /><PortalEditorAction label={announcement.pinned ? "Desafixar aviso" : "Fixar aviso"} kind="pin" /></SafeActionForm><SafeActionForm action={togglePortalAnnouncementAction}><input type="hidden" name="announcementId" value={announcement.id} /><PortalEditorAction label={announcement.active ? "Desativar aviso" : "Ativar aviso"} kind="toggle" /></SafeActionForm><SafeActionForm action={deletePortalAnnouncementAction} successMessage="Aviso excluído." confirmKeyword="EXCLUIR" confirmPrompt={`Excluir o aviso ${announcement.title}? Digite EXCLUIR para confirmar.`}><input type="hidden" name="announcementId" value={announcement.id} /><PortalEditorAction label="Excluir aviso" kind="delete" /></SafeActionForm></div></article>)}</>
          {!announcements.length ? <p className={viewStyles.muted}>Nenhum aviso publicado.</p> : null}
        </div>
      </section> : null}
      {panel !== "notices" ? <section className={viewStyles.section_card}>
        <header className={viewStyles.portal_editor_header}><div><h2>Eventos em destaque <span className="tw:ml-2 tw:text-xs tw:font-normal tw:text-[#52647a]">{posts.length}</span></h2></div><button className={viewStyles.button_button_primary_button_small} type="button" onClick={() => setDialog("event")}>Novo evento</button></header>
        <div className={viewStyles.portal_event_post_list}>
          <>{posts.map((post) => <article key={post.id}><img src={post.imageUrl} alt={`Imagem do evento ${post.title}`} /><div><strong>{post.pinned ? <span className="tw:mr-2 tw:text-xs tw:text-[#1e5ea8]">Fixado ·</span> : null}{post.title}</strong><span className={viewStyles.portal_editor_text}>{post.caption}</span>{post.linkUrl ? <small>Link ativo</small> : null}<SafeActionForm action={togglePortalEventPostAction} successMessage="Exibição do evento atualizada."><input type="hidden" name="eventPostId" value={post.id} /><button type="submit" className={`tw:w-fit tw:cursor-pointer tw:rounded-[4px] tw:border-0 tw:px-2 tw:py-1 tw:text-xs ${post.active ? "tw:bg-[#e3f4eb] tw:text-[#08633c]" : "tw:bg-[#fbe7e7] tw:text-[#a51d21]"}`} aria-label={post.active ? "Desativar evento no portal" : "Ativar evento no portal"}>{post.active ? "Publicado" : "Desativado"}</button></SafeActionForm><div className={viewStyles.section_actions}><SafeActionForm action={togglePortalEventPostPinAction}><input type="hidden" name="eventPostId" value={post.id} /><PortalEditorAction label={post.pinned ? "Desafixar evento" : "Fixar evento"} kind="pin" /></SafeActionForm><button className={actionIconButton} type="button" aria-label="Editar evento" title="Editar evento" onClick={() => setPostToEdit(post)}><ActionIcon name="edit" /></button><button className={actionIconButton} type="button" aria-label="Trocar imagem" title="Trocar imagem" onClick={() => setPostToReplace(post)}><ActionIcon name="upload" /></button><SafeActionForm action={deletePortalEventPostAction} successMessage="Evento excluído." confirmKeyword="EXCLUIR" confirmPrompt={`Excluir o evento ${post.title}? Digite EXCLUIR para confirmar.`}><input type="hidden" name="eventPostId" value={post.id} /><PortalEditorAction label="Excluir evento" kind="delete" /></SafeActionForm></div></div></article>)}</>
          {!posts.length ? <p className={viewStyles.muted}>Nenhum evento publicado.</p> : null}
        </div>
      </section> : null}
      {dialog === "notice" ? <Dialog title="Novo aviso" close={() => setDialog(null)}><SafeActionForm action={createPortalAnnouncementAction} className={viewStyles.portal_editor_form} resetOnSuccess successMessage="Aviso publicado." onSuccess={() => setDialog(null)}><div className={viewStyles.field_form_full}><label>Título<input name="title" required /></label></div><div className={viewStyles.field}><label>Início da publicação<input name="startsAt" type="datetime-local" /></label></div><div className={viewStyles.field}><label>Fim da publicação<input name="endsAt" type="datetime-local" /></label></div><div className={viewStyles.field_form_full}><label>Link do aviso <small>Opcional. Use um endereço iniciado por https://</small><input name="linkUrl" type="url" inputMode="url" placeholder="https://exemplo.com" /></label></div><div className={viewStyles.field_form_full}><label className={viewStyles.control_toggle}><input name="pinned" type="checkbox" /><span aria-hidden="true" /><em>Fixar no topo do feed</em></label></div><div className={viewStyles.field_form_full}><label>Aviso<textarea name="message" rows={6} required placeholder="Use **texto** para negrito." /></label></div><footer className={viewStyles.portal_editor_form_footer}><SubmitButton label="Publicar aviso" pendingLabel="Publicando..." className={viewStyles.button_button_primary} /></footer></SafeActionForm></Dialog> : null}
      {dialog === "event" ? <Dialog title="Novo evento" close={() => setDialog(null)}><SafeActionForm action={createPortalEventPostAction} validate={validatePortalEventImage} className={viewStyles.portal_editor_form} resetOnSuccess successMessage="Evento publicado." onSuccess={() => setDialog(null)}><div className={viewStyles.field_form_full}><label>Título<input name="title" required /></label></div><div className={viewStyles.field_form_full}><ImageUploadField /></div><div className={viewStyles.field_form_full}><label>Link ao tocar na imagem <small>Opcional. Use um endereço iniciado por https://</small><input name="linkUrl" type="url" inputMode="url" placeholder="https://exemplo.com/evento" /></label></div><div className={viewStyles.field_form_full}><label>Legenda<textarea name="caption" rows={6} placeholder="Use **texto** para negrito." /></label></div><footer className={viewStyles.portal_editor_form_footer}><SubmitButton label="Publicar evento" pendingLabel="Publicando..." className={viewStyles.button_button_primary} /></footer></SafeActionForm></Dialog> : null}
      {postToEdit ? <Dialog title="Editar evento" close={() => setPostToEdit(null)}><SafeActionForm action={updatePortalEventPostAction} className={viewStyles.portal_editor_form} successMessage="Evento atualizado." onSuccess={() => setPostToEdit(null)}><input type="hidden" name="eventPostId" value={postToEdit.id} /><div className={viewStyles.field_form_full}><label>Título<input name="title" defaultValue={postToEdit.title} required /></label></div><div className={viewStyles.field_form_full}><label>Link ao tocar na imagem <small>Opcional. Use um endereço iniciado por https://</small><input name="linkUrl" type="url" inputMode="url" defaultValue={postToEdit.linkUrl ?? ""} placeholder="https://exemplo.com/evento" /></label></div><div className={viewStyles.field_form_full}><label>Legenda<textarea name="caption" rows={6} defaultValue={postToEdit.caption} placeholder="Use **texto** para negrito." /></label></div><footer className={viewStyles.portal_editor_form_footer}><SubmitButton label="Salvar evento" pendingLabel="Salvando..." className={viewStyles.button_button_primary} /></footer></SafeActionForm></Dialog> : null}
      {postToReplace ? <Dialog title="Trocar imagem" close={() => setPostToReplace(null)}><SafeActionForm action={replacePortalEventPostImageAction} validate={validatePortalEventImage} className={viewStyles.portal_editor_form} resetOnSuccess successMessage="Imagem atualizada." onSuccess={() => setPostToReplace(null)}><input type="hidden" name="eventPostId" value={postToReplace.id} /><div className={viewStyles.field_form_full}><p className={viewStyles.muted}>Envie novamente a imagem de “{postToReplace.title}”. Ela será convertida para WebP antes da publicação.</p><ImageUploadField /></div><footer className={viewStyles.portal_editor_form_footer}><SubmitButton label="Atualizar imagem" pendingLabel="Atualizando..." className={viewStyles.button_button_primary} /></footer></SafeActionForm></Dialog> : null}
    </div>
  );
}
