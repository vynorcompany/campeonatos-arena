"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { remoteClientRegistrationDefault } from "@/lib/backend/lookup-client";
export async function clientComandaPermissionDefaultAction() { const origin = requiredBackendOrigin(); return remoteClientRegistrationDefault(origin); }
