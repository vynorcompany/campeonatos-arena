type Bounds = { left:number; top:number; bottom:number; width:number };

/** DOM rectangles use viewport pixels; fixed offsets inside CSS zoom use layout pixels. */
export function tooltipConstraints(viewport:{width:number;height:number},zoom:number) {
 const scale=Number.isFinite(zoom)&&zoom>0?zoom:1;
 return {scale,maxWidth:Math.max(1,Math.min(320,(viewport.width-16)/scale)),maxHeight:Math.max(1,(viewport.height-16)/scale)};
}
export function tooltipPosition(anchor:Bounds,tip:{width:number;height:number},viewport:{width:number;height:number},zoom:number) {
 const {scale,maxWidth,maxHeight}=tooltipConstraints(viewport,zoom);
 const width=Math.min(tip.width,maxWidth*scale),height=Math.min(tip.height,maxHeight*scale);
 const below=anchor.bottom+8;
 const top=below+height<=viewport.height-8?below:Math.max(8,anchor.top-height-8);
 const left=Math.max(8,Math.min(anchor.left+(anchor.width-width)/2,viewport.width-width-8));
 return {left:left/scale,top:top/scale,maxWidth,maxHeight};
}
