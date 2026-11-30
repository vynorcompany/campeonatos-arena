import assert from "node:assert/strict";
import test from "node:test";
import {agendaVisibility} from "../src/lib/calendar/agenda-visibility";

test("showing unavailable times restores every minute and whole-hour marker",()=>{
  const result=agendaVisibility(360,600,[],false);
  assert.equal(result.visibleMinutes,240);
  assert.equal(result.tracks,"repeat(240, var(--agenda-minute-height))");
  assert.deepEqual(result.hours.map(hour=>hour.offset),[0,60,120,180]);
});

test("availability in any court keeps shared tracks and overlaps are counted only once",()=>{
  const result=agendaVisibility(360,720,[{start:420,end:540},{start:480,end:600},{start:660,end:720}],true);
  assert.equal(result.visibleMinutes,240);
  assert.equal(result.tracks,"repeat(60, 0px) repeat(180, var(--agenda-minute-height)) repeat(60, 0px) repeat(60, var(--agenda-minute-height))");
  assert.deepEqual(result.hours.map(hour=>[hour.minute,hour.offset,hour.visible]),[[360,0,false],[420,0,true],[480,60,true],[540,120,true],[600,180,false],[660,180,true]]);
});

test("irregular intervals and booked ranges retain their actual duration",()=>{
  const result=agendaVisibility(360,600,[{start:375,end:415},{start:450,end:495},{start:500,end:575}],true);
  assert.equal(result.visibleMinutes,160);
  assert.equal(result.tracks,"repeat(15, 0px) repeat(40, var(--agenda-minute-height)) repeat(35, 0px) repeat(45, var(--agenda-minute-height)) repeat(5, 0px) repeat(75, var(--agenda-minute-height)) repeat(25, 0px)");
});

test("a closed day has no visible minute or overlapping hour labels",()=>{
  const result=agendaVisibility(360,1320,[],true);
  assert.equal(result.visibleMinutes,0);
  assert.ok(result.hours.every(hour=>!hour.visible));
});

test("ranges outside opening bounds are clipped without introducing extra tracks",()=>{
  const result=agendaVisibility(420,480,[{start:0,end:450},{start:460,end:1500}],true);
  assert.equal(result.visibleMinutes,50);
  assert.equal(result.tracks,"repeat(30, var(--agenda-minute-height)) repeat(10, 0px) repeat(20, var(--agenda-minute-height))");
});
