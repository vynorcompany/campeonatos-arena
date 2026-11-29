
import { viewStyles } from "./arena-users-management.utilities";
import { SettingsDialogButton } from "@/components/ui/settings-dialog-button";
import { operationalWorkspace as ui } from "@/components/ui/operational-workspace";
import { ArenaUserForm } from "@/components/forms/arena-user-form";
import { SectionCard } from "@/components/section-card";
import { UserActionsCell } from "@/components/users/user-actions-cell";
import { SafeActionForm } from "@/components/forms/safe-action-form";
import { revokeArenaInviteAction } from "@/lib/actions/account-access";
import { getAccessUsers } from "@/lib/arena-access/data";
import { isMigratedPermissionProfile, permissionProfileLabel, permissionProfileOptionLabel } from "@/lib/permission-profile-label";
import type { ArenaRole } from "@/types/auth";

type ArenaUsersManagementProps = {
  arenaId: string;
  currentUserId: string;
  query?: string;
  baseHref?: "/usuarios" | "/arena?section=users";
};

export async function ArenaUsersManagement({ arenaId, currentUserId, query = "", baseHref = "/usuarios" }: ArenaUsersManagementProps) {
  const {members,profiles,invites} = await getAccessUsers(arenaId,query);
  const assignableProfiles = profiles
    .filter((profile) => !isMigratedPermissionProfile(profile.name))
    .map((profile) => ({ id: profile.id, name: profile.name }));

  return (
    <div className={viewStyles.stack_md}>
      <section className={ui.page} aria-label="Usuários da arena">
        <div className={ui.toolbar}><h2 className="tw:m-0 tw:text-base tw:font-medium">Usuários</h2><SettingsDialogButton fixedSize={false} label="Convidar usuário"><ArenaUserForm profiles={assignableProfiles} /></SettingsDialogButton></div>
        <form method="GET" action={baseHref.split("?")[0]} className={viewStyles.user_search_form} role="search">{baseHref.includes("section=users") ? <input type="hidden" name="section" value="users" /> : null}<label htmlFor="user-search">Buscar por nome ou e-mail</label><div><input id="user-search" name="q" type="search" defaultValue={query} placeholder="Nome ou e-mail" /><button className={viewStyles.button_button_small} type="submit">Buscar</button>{query ? <a className={viewStyles.button_button_small} href={baseHref}>Limpar</a> : null}</div></form>
        <p className={viewStyles.muted}>{members.length} {members.length === 1 ? "usuário encontrado" : "usuários encontrados"}</p>
        <div className={viewStyles.user_table_scroll}><table className={viewStyles.data_table}>
          <thead>
            <tr>
              <th>Usuário</th>
              <th>Perfil</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            <>{members.map((member) => (
              <tr key={member.id}>
                <td>
                  <strong>{member.user.name}</strong>
                  <span className={viewStyles.table_subtext}>{member.user.email}</span>
                </td>
                <td><span className={viewStyles.user_mobile_label}>Perfil</span>{member.permissionProfile ? permissionProfileLabel(member.permissionProfile.name) : "Acesso legado"}</td>
                <td><span className={viewStyles.user_mobile_label}>Ações</span>
                  <UserActionsCell
                    userId={member.userId}
                    name={member.user.name}
                    email={member.user.email}
                    role={member.role as ArenaRole}
                    viewPermissions={member.viewPermissions}
                    editPermissions={member.editPermissions}
                    profileId={member.permissionProfileId}
                    profiles={member.permissionProfile && isMigratedPermissionProfile(member.permissionProfile.name)
                      ? [{ id: member.permissionProfile.id, name: permissionProfileLabel(member.permissionProfile.name), optionLabel: permissionProfileOptionLabel(member.permissionProfile.name) }, ...assignableProfiles]
                      : assignableProfiles}
                    isCurrentUser={member.userId === currentUserId}
                  />
                </td>
              </tr>
            ))}</>
          </tbody>
        </table></div>
        {!members.length ? <p className={viewStyles.muted}>Nenhum usuário corresponde à busca nesta arena.</p> : null}
      </section>
      {invites.length ? <SectionCard title="Convites pendentes" ><div className={viewStyles.user_invites_list}><>{invites.map((invite) => <article key={invite.id} className={viewStyles.user_invite_row}><div><strong>{invite.name}</strong><span>{invite.email}</span></div><span>Válido até {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(invite.expiresAt)}</span><SafeActionForm action={revokeArenaInviteAction} successMessage="Convite revogado."><input type="hidden" name="inviteId" value={invite.id} /><button type="submit" className={viewStyles.button_button_small}>Revogar</button></SafeActionForm></article>)}</></div></SectionCard> : null}
    </div>
  );
}
