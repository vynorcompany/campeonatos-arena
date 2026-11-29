export function AgendaReservationActionIcon({kind}:{kind:"checkin"|"comanda"|"comandas"}) {
 return <svg aria-hidden="true" className="tw:size-5 tw:shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{kind==="checkin"?<><path d="M9 11l3 3 7-7"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></>:<>{kind==="comandas"?<path d="M3 16V3h12"/>:null}<path d="M7 5h13v16l-3-2-3 2-3-2-4 2V5Z"/><path d="M10 9h7m-7 4h4"/>{kind==="comanda"?<path d="M16 14v4m-2-2h4"/>:null}</>}</svg>;
}
