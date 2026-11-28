import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { refreshCalendarRoutes } from "@/lib/calendar/revalidation";
import { refreshFinanceRoutes } from "@/lib/finance/revalidation";
import { courtBookingFormFields, remoteCourtBookingMutation } from "@/lib/backend/court-booking-client";
import type { CourtBookingOutcome, CourtBookingOperation } from "@/lib/backend/contracts/court-booking";
export async function runCourtBookingMutation(operation: CourtBookingOperation, form: FormData): Promise<CourtBookingOutcome> {
    let result;
    try {
        const origin = requiredBackendOrigin();
        result = await remoteCourtBookingMutation(origin, operation, form);
    }
    catch {
        return { error: "Não foi possível confirmar a alteração. Confira a grade antes de tentar novamente." };
    }
    if (!result.error) {
        refreshCalendarRoutes();
        if (operation === "service-add" || operation === "service-remove" || operation === "save" || operation === "cancel" && form.get("cancelOpenCharges") === "yes")
            refreshFinanceRoutes();
    }
    return result;
}
