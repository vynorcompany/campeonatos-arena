"use client";
import { operationalWorkspace as ui } from "@/components/ui/operational-workspace";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { agentScopes } from "@/lib/agents/scopes";
import { createAgentApiKeyAction } from "@/lib/actions/agent-api-keys";
export function AgentApiKeyForm() {
  const [pending, start] = useTransition(); const [secret, setSecret] = useState(""); const [error, setError] = useState(""); const [copied, setCopied] = useState(false); const router = useRouter();
  return <div className="tw:grid tw:gap-4">
    {secret ? <div role="status" className="tw:grid tw:min-w-0 tw:gap-3 tw:rounded-[5px] tw:border tw:border-emerald-200 tw:bg-emerald-50 tw:p-4"><strong>Chave criada</strong><p className="tw:m-0 tw:text-sm">Copie agora e guarde na configuração do agente. Ela não será exibida novamente.</p><textarea aria-label="Chave API gerada" readOnly value={secret} className="tw:min-h-20 tw:w-full tw:resize-y tw:break-all tw:rounded-[5px] tw:border tw:bg-white tw:p-3 tw:font-mono tw:text-xs" /><button type="button" className="tw:justify-self-start tw:rounded-[5px] tw:border tw:bg-white tw:px-4 tw:py-2 tw:text-sm" onClick={async () => { try { await navigator.clipboard.writeText(secret); setCopied(true); } catch { setError("Selecione e copie a chave manualmente."); } }}>{copied ? "Copiada" : "Copiar chave"}</button><button type="button" onClick={() => setSecret("")} className="tw:justify-self-start tw:rounded-[5px] tw:border tw:bg-white tw:px-4 tw:py-2 tw:text-sm">Já guardei a chave</button></div> : <form className="tw:grid tw:min-w-0 tw:gap-4" onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); setError(""); start(async () => { try { const result = await createAgentApiKeyAction(data); if (result.error) setError(result.error); else if (result.secret) { setSecret(result.secret); setCopied(false); form.reset(); router.refresh(); } } catch { setError("Não foi possível criar a chave agora. Tente novamente."); } }); }}>
      <div className="tw:grid tw:gap-4 tw:sm:grid-cols-[minmax(0,1fr)_180px]"><label className={ui.field}>Nome do agente<input name="name" required maxLength={80} placeholder="Ex.: Assistente da recepção" className="tw:min-w-0" /></label><label className={ui.field}>Validade<select name="days" defaultValue="90" className="tw:min-w-0"><option value="30">30 dias</option><option value="90">90 dias</option><option value="365">365 dias</option></select></label></div>
      <fieldset className="tw:m-0 tw:grid tw:gap-2 tw:rounded-[5px] tw:border tw:border-[#dce7f2] tw:p-4 tw:sm:grid-cols-2"><legend className="tw:px-2 tw:text-sm tw:font-semibold">Permissões da chave</legend>{Object.entries(agentScopes).map(([scope, label]) => <label key={scope} className="tw:flex tw:items-start tw:gap-2 tw:text-sm"><input type="checkbox" name="scopes" value={scope} className="tw:mt-0.5 tw:shrink-0" /><span>{label}</span></label>)}</fieldset>
      <button disabled={pending} className={`${ui.primary} tw:justify-self-end`}>{pending ? "Gerando..." : "Gerar chave API"}</button>
    </form>}
    {error ? <p role="alert" className="tw:text-sm tw:text-red-700">{error}</p> : null}
  </div>;
}
