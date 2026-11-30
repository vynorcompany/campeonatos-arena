export type AgendaVisibleRange = { start: number; end: number };

/** Shared minute tracks keep courts aligned, even when their intervals differ. */
export function agendaVisibility(start: number, end: number, ranges: AgendaVisibleRange[], hide: boolean) {
  const minutes = Array.from({ length: Math.max(0, end-start) }, (_, index) => !hide || ranges.some(range => range.start <= start+index && range.end > start+index));
  const offsets = [0];
  for (const visible of minutes) offsets.push(offsets.at(-1)! + Number(visible));
  const runs: {visible:boolean;length:number}[] = [];
  for (const visible of minutes) {
    const last = runs.at(-1);
    if (last?.visible === visible) last.length++;
    else runs.push({visible,length:1});
  }
  const hours = [];
  for (let minute=Math.ceil(start/60)*60; minute<end; minute+=60) hours.push({minute,offset:offsets[minute-start],visible:minutes[minute-start]});
  return { tracks: runs.map(run=>`repeat(${run.length}, ${run.visible ? "var(--agenda-minute-height)" : "0px"})`).join(" "), visibleMinutes:offsets.at(-1)!, hours };
}
