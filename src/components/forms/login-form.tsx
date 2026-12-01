"use client";
import { viewStyles } from "./login-form.utilities";

import { useActionState, useState } from "react";
import { loginAction, type LoginState } from "@/lib/auth/actions";
import { BotTrap } from "@/components/forms/bot-trap";
import { SubmitButton } from "@/components/forms/submit-button";
import Link from "next/link";

const initialState: LoginState = {
  error: null
};

export function LoginForm() {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className={viewStyles.stack_md_login_form}><BotTrap/>
      <div className={viewStyles.field}>
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" placeholder="voce@suaarena.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </div>

      <div className={viewStyles.field}>
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Digite sua senha" required />
        <Link className={viewStyles.login_forgot_link} href="/recuperar-senha">Recuperar senha</Link>
      </div>

      {state?.error ? <p className={viewStyles.form_error}>{state.error}</p> : null}

      <SubmitButton label="Entrar" pendingLabel="Validando..." className={viewStyles.button_button_primary_button_block} />
    </form>
  );
}
