import { requiredBackendOrigin } from "@/lib/backend/required-origin";
import "server-only";
import { calendarClockDate } from "./event-clock";
import { managementCookieHeader } from "@/lib/backend/management-context-client";
import { readBackendContract } from "@/lib/backend/http-client";
import { calendarEventsInputSchema, calendarEventsSchema } from "@/lib/backend/contracts/calendar-events";
export async function getCalendarEvents(arenaId: string, input: {
    start: string;
    end: string;
}) {
    calendarEventsInputSchema.parse(input);
    const origin = requiredBackendOrigin();
    const result = await readBackendContract(origin, `/api/management/calendar?${new URLSearchParams(input)}`, calendarEventsSchema, { cookie: await managementCookieHeader() ?? "" }, { timeoutMs: 60000 });
    return result.events.map(({ day, minute, second, millisecond, ...event }) => {
        return { ...event, date: calendarClockDate({ day, minute, second, millisecond }) };
    });
}
