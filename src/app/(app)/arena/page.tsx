import { submenuTabs } from "@/components/ui/submenu-tabs";
import { operationalWorkspace as ui } from "@/components/ui/operational-workspace";
import { getArenaConfiguration } from "@/lib/arena-configuration/data";
import { cx } from "@/lib/ui/classes";
import { viewStyles } from "./page.utilities";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CourtConfigurationWorkspace } from "@/components/courts/court-configuration-workspace";
import { AgentIntegrations } from "@/components/agent-integrations";
import { ArenaProfileForm } from "@/components/forms/arena-profile-form";
import { AthletePortalSettingsForm } from "@/components/forms/athlete-portal-settings-form";
import { PortalEditorPanels } from "@/components/portal-editor-panels";
import { SectionCard } from "@/components/section-card";
import { ArenaUsersManagement } from "@/components/users/arena-users-management";
import { PermissionProfilesManagement } from "@/components/users/permission-profiles-management";
import { SafeActionForm } from "@/components/forms/safe-action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { connectArenaWhatsAppAction, refreshArenaWhatsAppQrAction, resetArenaWhatsAppSessionAction } from "@/lib/actions/agency";
import { getAccessProfiles } from "@/lib/arena-access/data";
import { requireRole, requireModuleView, requirePermission } from "@/lib/auth/guards";
import { canPerformPermission } from "@/lib/permissions";
import { WhatsAppConnectionStatusWatcher } from "@/components/whatsapp/whatsapp-connection-status-watcher";

type ArenaSection = "data" | "portal" | "courts" | "users" | "profiles" | "integrations";

type ArenaPageProps = {
  searchParams?: Promise<{ section?: string; court?: string; tab?: string; q?: string }>;
};

function resolveSection(value?: string): ArenaSection {
  return value === "portal" || value === "courts" || value === "users" || value === "profiles" || value === "integrations" ? value : "data";
}

function canManageUsers(auth: { arenaRole: string | null; systemRole: string }) {
  return auth.systemRole === "SUPER_ADMIN" || auth.systemRole === "ADMIN" || auth.arenaRole === "OWNER" || auth.arenaRole === "ADMIN";
}

export default async function ArenaPage(props: ArenaPageProps) {
  const searchParams = await props.searchParams;
  const auth = await requireModuleView("arena");
  const activeSection = resolveSection(searchParams?.section);
  const portalTab = searchParams?.tab === "notices" || searchParams?.tab === "events" ? searchParams.tab : "settings";
  const integrationTab = searchParams?.tab === "whatsapp" ? "whatsapp" : "agents";
  const userManagementAllowed = canManageUsers(auth);
  const canViewSettings = canPerformPermission("arena:settings", auth.arenaRole, auth.systemRole, auth.viewPermissions);
  const canViewPortal = canPerformPermission("arena:portal", auth.arenaRole, auth.systemRole, auth.viewPermissions);

  if (activeSection === "data" && !canViewSettings && canViewPortal) redirect("/arena?section=portal");
  if (activeSection === "portal") await requirePermission("arena:portal", "view");
  if (activeSection === "data" || activeSection === "courts") await requirePermission("arena:settings", "view");

  if ((activeSection === "users" || activeSection === "profiles" || activeSection === "integrations") && !userManagementAllowed) {
    await requireRole("ADMIN");
  }

  const {profile,portal,connection,announcements,posts} = await getArenaConfiguration(auth.arenaId,activeSection);

  return (
    <div className={viewStyles.stack_md}><Link href="/configuracoes" className="tw:w-fit tw:text-sm tw:text-[#1e5ea8] tw:no-underline tw:hover:underline">← Voltar às configurações</Link>
      {activeSection !== "courts" ? <h1 className="tw:sr-only">Configurações da arena</h1> : null}
      <div className={viewStyles.arena_settings_layout}>
        <aside className={viewStyles.arena_settings_nav} aria-label="Seções de Dados da Arena">
          {canViewSettings ? <Link href="/arena" aria-current={activeSection === "data" ? "page" : undefined} className={cx(activeSection === "data" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>
            Dados da Arena
          </Link> : null}
          {canViewPortal ? <Link href="/arena?section=portal" aria-current={activeSection === "portal" ? "page" : undefined} className={cx(activeSection === "portal" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>
            VX4
          </Link> : null}
          {canViewSettings ? <Link href="/arena?section=courts" aria-current={activeSection === "courts" ? "page" : undefined} className={cx(activeSection === "courts" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>
            Quadras
          </Link> : null}
          {userManagementAllowed ? <Link href="/arena?section=integrations" aria-current={activeSection === "integrations" ? "page" : undefined} className={cx(activeSection === "integrations" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>Integrações</Link> : null}
          {userManagementAllowed ? (
            <>
              <Link href="/arena?section=users" aria-current={activeSection === "users" ? "page" : undefined} className={cx(activeSection === "users" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>Usuários</Link>
              <Link href="/arena?section=profiles" aria-current={activeSection === "profiles" ? "page" : undefined} className={cx(activeSection === "profiles" ? viewStyles.arena_settings_nav_link : viewStyles.arena_settings_nav_link_2)}>Perfis de usuário</Link>
            </>
          ) : null}
        </aside>

        <section className={viewStyles.arena_settings_content}>
          {activeSection === "integrations" && userManagementAllowed ? <div className="tw:grid tw:gap-4"><nav className={submenuTabs.bar} aria-label="Setores de integrações">{[["agents", "Agentes"], ["whatsapp", "WhatsApp"]].map(([tab, label]) => <Link key={tab} href={`/arena?section=integrations&tab=${tab}`} className={submenuTabs.item} aria-current={integrationTab === tab ? "page" : undefined}>{label}</Link>)}</nav>{integrationTab === "agents" ? <AgentIntegrations arenaId={auth.arenaId} /> : <WhatsAppConnectionSection arena={{ id: auth.arenaId, name: auth.arenaName ?? "Arena", connection }} />}</div> : null}
          {activeSection === "data" && profile ? (
            <section className={ui.panel} aria-label="Dados da arena">
              <div className={viewStyles.arena_profile_layout}>
                <div className={viewStyles.arena_logo_preview}>
                  <Image src={profile.logoUrl || "/arena-profile.jpg"} alt={`Logo de ${profile.name}`} width={160} height={160} />
                  <strong>{profile.name}</strong>
                </div>
                <ArenaProfileForm
                  arena={{
                    name: profile.name,
                    legalName: profile.legalName,
                    cnpj: profile.cnpj,
                    phone: profile.phone,
                    email: profile.email,
                    address: profile.address,
                    city: profile.city,
                    state: profile.state,
                    zipCode: profile.zipCode
                  }}
                />
              </div>
            </section>
          ) : null}

          {activeSection === "portal" && portal ? (
            <div className={viewStyles.stack_md}>
              <nav className={submenuTabs.bar} aria-label="Configurações do VX4">{[["settings", "Configurações"], ["notices", "Avisos"], ["events", "Eventos em destaque"]].map(([tab, label]) => <Link key={tab} href={`/arena?section=portal&tab=${tab}`} className={submenuTabs.item} aria-current={portalTab === tab ? "page" : undefined}>{label}</Link>)}</nav>
              {portalTab === "settings" ? <section className={ui.panel} aria-label="Configurações do VX4">
                <AthletePortalSettingsForm settings={portal} />
              </section> : <PortalEditorPanels announcements={announcements} posts={posts} panel={portalTab} />}
            </div>
          ) : null}

          {activeSection === "courts" ? <CourtConfigurationWorkspace courtId={searchParams?.court} /> : null}



          {activeSection === "users" && userManagementAllowed ? (
            <ArenaUsersManagement arenaId={auth.arenaId} currentUserId={auth.userId} baseHref="/arena?section=users" query={searchParams?.q?.trim().slice(0, 100) ?? ""} />
          ) : null}

          {activeSection === "profiles" && userManagementAllowed ? (
            <PermissionProfilesSection arenaId={auth.arenaId} />
          ) : null}
        </section>
      </div>
    </div>
  );
}

function WhatsAppConnectionSection({ arena }: { arena: { id: string; name: string; connection: { status: string; qrCodeDataUrl: string; connectedPhone: string; lastError: string } | null } }) {
  const connected = arena.connection?.status === "CONNECTED";
  return <SectionCard title="WhatsApp Business" hideHeading>{arena.connection && !connected ? <WhatsAppConnectionStatusWatcher arenaId={arena.id} /> : null}<div className={viewStyles.arena_whatsapp_panel}><div className={viewStyles.arena_whatsapp_panel_header}><div><span className={cx(`${viewStyles.agency_connection_status} ${connected ? "is-connected" : ""}`)}><i />{connected ? "Conectado" : arena.connection ? "Aguardando conexão" : "Não configurado"}</span><strong>{connected ? arena.connection?.connectedPhone || "WhatsApp conectado" : "Conecte o número da arena"}</strong></div></div>{connected ? <p className="form-message form-message-success">WhatsApp conectado com sucesso. As novas conversas serão exibidas no menu WhatsApp.</p> : null}{arena.connection?.qrCodeDataUrl && !connected ? <div className={viewStyles.agency_whatsapp_qr}><img src={arena.connection.qrCodeDataUrl} alt={`QR Code para conectar o WhatsApp da ${arena.name}`} /><div><strong>Escaneie o QR Code no WhatsApp Business</strong><p>Abra Dispositivos conectados e escolha Conectar dispositivo.</p><SafeActionForm action={refreshArenaWhatsAppQrAction} successMessage="QR Code atualizado."><input type="hidden" name="arenaId" value={arena.id} /><SubmitButton label="Gerar novo QR Code" pendingLabel="Gerando..." className={viewStyles.button_button_small} /></SafeActionForm></div></div> : <SafeActionForm action={connectArenaWhatsAppAction} successMessage={connected ? "Conexão verificada." : "Instância preparada. Escaneie o QR Code para concluir."}><input type="hidden" name="arenaId" value={arena.id} /><SubmitButton label={connected ? "Verificar conexão" : "Conectar WhatsApp"} pendingLabel="Preparando conexão..." className={viewStyles.button_button_primary_button_small} /></SafeActionForm>}{arena.connection ? <div className={viewStyles.arena_whatsapp_reset}><p>Troque a sessão somente ao mudar o aparelho conectado.</p><SafeActionForm action={resetArenaWhatsAppSessionAction} confirmKeyword="RESETAR" confirmPrompt="Redefinir a conexão do WhatsApp? Será necessário escanear um novo QR Code." successMessage="Sessão resetada. Escaneie o novo QR Code."><input type="hidden" name="arenaId" value={arena.id} /><SubmitButton label="Resetar sessão" pendingLabel="Resetando..." className={viewStyles.button_button_danger_button_small} /></SafeActionForm></div> : null}{arena.connection?.lastError ? <p className={viewStyles.form_error}>{arena.connection.lastError}</p> : null}</div></SectionCard>;
}

async function PermissionProfilesSection({ arenaId }: { arenaId: string }) {
  const {profiles} = await getAccessProfiles(arenaId);
  return <PermissionProfilesManagement profiles={profiles} />;
}
