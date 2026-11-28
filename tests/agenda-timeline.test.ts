import assert from "node:assert/strict";
import test from "node:test";
import { buildAgendaTimeline } from "../src/lib/calendar/agenda-timeline";

for (const interval of [15, 30, 40, 45, 50, 60, 23]) test(`timeline preserves ${interval}-minute arena intervals and independent hour marks`, () => {
  const result = buildAgendaTimeline(["a", "b"], [], 655, 955, interval);
  assert.deepEqual(result.hours, [660, 720, 780, 840, 900]);
  for (const court of ["a", "b"]) {
    const entries = [...result.entries].filter(([key]) => key.startsWith(`${court}:`)).map(([,entry]) => entry);
    assert.equal(entries[0].startsAtMinute,655); assert.equal(entries.at(-1)?.endsAtMinute,955);
    assert.equal(entries.reduce((total,item)=>total+item.endsAtMinute-item.startsAtMinute,0),300);
    assert.ok(entries.slice(0,-1).every(entry=>entry.endsAtMinute-entry.startsAtMinute===interval));
  }
});
test("reservations off the configured step occupy exact minutes without duplicating free slots", () => {
 const occurrence = { id: "one", startsAtMinute: 675, endsAtMinute: 765, occurrenceCourts: [{courtId:"a"}] };
 const result = buildAgendaTimeline(["a","b"],[occurrence],660,840,40);
 const entries=[...result.entries].filter(([key])=>key.startsWith("a:")).map(([,entry])=>entry);
 assert.deepEqual(entries.map(item=>[item.startsAtMinute,item.endsAtMinute]),[[660,675],[675,765],[765,780],[780,820],[820,840]]);
 assert.equal(entries.filter(item=>item.occurrence).length,1);
 assert.equal(result.entries.get("b:700")?.endsAtMinute,740);
});
test("clips only the rendered boundaries at the visible range and keeps adjacent reservations", () => {
 const occurrences=[{id:"one",startsAtMinute:600,endsAtMinute:700,occurrenceCourts:[{courtId:"a"}]},{id:"two",startsAtMinute:700,endsAtMinute:900,occurrenceCourts:[{courtId:"a"}]}];
 const result=buildAgendaTimeline(["a"],occurrences,660,840,30);
 assert.deepEqual([...result.entries.values()].map(item=>[item.startsAtMinute,item.endsAtMinute,item.occurrence?.id]),[[660,700,"one"],[700,840,"two"]]);
 assert.equal(occurrences[0].startsAtMinute,600);
 assert.throws(()=>buildAgendaTimeline(["a"],[],660,840,0));
});

test("availability limits split a configured interval without rounding the closing time", () => {
 const result=buildAgendaTimeline(["a"],[],660,840,40,{a:[720]});
 assert.deepEqual([...result.entries.values()].map(item=>[item.startsAtMinute,item.endsAtMinute]),[[660,700],[700,720],[720,740],[740,780],[780,820],[820,840]]);
});
