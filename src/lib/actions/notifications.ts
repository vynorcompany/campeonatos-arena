"use server";
import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import { revalidatePath } from "next/cache";
import { remoteManagementNotificationRead } from "@/lib/backend/notifications-client";
async function execute(id?: string) {
    await remoteManagementNotificationRead(requiredBackendOrigin(), id);
    revalidatePath('/agenda');
}
export async function markArenaNotificationReadAction(notificationId: string) { return execute(notificationId); }
export async function markAllArenaNotificationsReadAction() { return execute(); }
