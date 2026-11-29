import assert from 'node:assert/strict';
import test from 'node:test';
import {tooltipPosition,tooltipConstraints} from '../src/components/ui/tooltip-position';

test('tooltips align to the same viewport anchor at desktop density and normal scale',()=>{
 for(const zoom of [.8,1,1.25]){
  const p=tooltipPosition({left:600,top:240,bottom:272,width:32},{width:160,height:32},{width:1366,height:768},zoom);
  assert.equal(p.left*zoom,536);assert.equal(p.top*zoom,280);
 }
});
test('tooltips flip above and clamp at both screen edges with CSS zoom',()=>{
 for(const zoom of [.8,1,1.25]){
  for(const left of [0,1360]){
   const p=tooltipPosition({left,top:730,bottom:762,width:30},{width:240,height:64},{width:1366,height:768},zoom);
   assert.ok(p.left*zoom>=8);assert.ok(p.left*zoom+240<=1358);assert.equal(p.top*zoom,658);
  }
 }
});
test('long tooltips fit narrow viewports even when the document is zoomed',()=>{
 for(const zoom of [.8,1,1.25]){
  const c=tooltipConstraints({width:220,height:180},zoom);
  assert.ok(c.maxWidth*zoom<=204);assert.ok(c.maxHeight*zoom<=164);
  const p=tooltipPosition({left:100,top:100,bottom:120,width:24},{width:500,height:400},{width:220,height:180},zoom);
  assert.ok(p.left*zoom+p.maxWidth*zoom<=212);assert.ok(p.top*zoom+p.maxHeight*zoom<=172);
 }
});
