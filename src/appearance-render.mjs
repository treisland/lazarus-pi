// No dependencies: the same allowlisted rendering is included in the offline player.
export function applyCardAppearance(node,appearance={}){
 node.dataset.statusStyle=appearance.statusStyle||'badge';
 const reviewStatus=node.querySelector('.status-chip');
 if(reviewStatus&&appearance.showStatus!==false)node.setAttribute('aria-description',reviewStatus.textContent);
 else if(reviewStatus)node.removeAttribute('aria-description');
 const fonts={interface:'"Segoe UI",system-ui,sans-serif',serif:'Georgia,serif',mono:'Consolas,monospace'};
 for(const [part,selector]of [['title',':scope > h3, :scope > h2, :scope > .board-link-heading h3'],['body',':scope > p:not(.image-permission)']])for(const element of node.querySelectorAll(selector))for(const [key,css]of [['Font','fontFamily'],['Size','fontSize'],['Weight','fontWeight'],['Italic','fontStyle'],['Align','textAlign'],['Color','color']]){const value=appearance[part+key];element.style[css]=value===undefined||value==='auto'?'':key==='Font'?fonts[value]:key==='Size'?value+'px':key==='Italic'?value?'italic':'normal':String(value);}
 const hide=(selector,hidden)=>{for(const element of node.querySelectorAll(selector)){element.hidden=hidden;element.style.display=hidden?'none':'';}};
 hide(':scope > p:not(.image-permission)',appearance.showBody===false);hide(':scope > .tag-chips',appearance.showTags===false);hide(':scope > .entity-profile',appearance.showBody===false);hide('.card-kind',appearance.showType===false);hide('.status-chip',appearance.showStatus===false);
 for(const meta of node.querySelectorAll(':scope > .card-meta')){meta.hidden=appearance.showType===false&&appearance.showStatus===false;meta.style.display=meta.hidden?'none':'';}
 for(const footer of node.querySelectorAll(':scope > footer')){footer.hidden=appearance.showCitations===false&&!footer.querySelector('.private-label');footer.style.display=footer.hidden?'none':'';for(const child of footer.children)if(!child.classList.contains('private-label')){child.hidden=appearance.showCitations===false;child.style.display=child.hidden?'none':'';}}
 for(const meta of node.querySelectorAll(':scope > [data-audience-meta]')){const type=appearance.showType===false?'':meta.dataset.type,status=appearance.showStatus===false?'':meta.dataset.status;meta.textContent=[type,status].filter(Boolean).join(' · ');meta.hidden=!meta.textContent;meta.style.display=meta.hidden?'none':'';}
 hide(':scope > [data-audience-citations]',appearance.showCitations===false);
 node.classList.toggle('hide-citation-footer',appearance.showCitations===false&&!node.querySelector('.private-label'));
}
export function connectionLabelText(c,statusFallback=false){const parts=[];if(c.showLabel!==false&&c.label?.trim())parts.push(c.label);if(c.showStatus!==false&&(c.certainty||statusFallback))parts.push(c.claimCertainty==='mixed'?'Mixed certainty':c.claimCertainty==='disputed'?'Disputed':c.certainty==='confirmed'?'Confirmed':'Unverified');return parts.join(' · ');}
export function renderConnectionLabel(host,c,x,y,{pill=true,statusFallback=false,part='center',anchor='middle'}={}){
 const content=connectionLabelText(c,statusFallback);if(!content)return;const document=host.ownerDocument,ns='http://www.w3.org/2000/svg',size=c.labelSize||12,weight=c.labelWeight||600,background=c.labelBackground||'auto',showBackground=background!=='none'&&(pill||background!=='auto');
 const text=document.createElementNS(ns,'text');text.textContent=content;text.setAttribute('x',x);text.setAttribute('y',y+size*.34);text.setAttribute('text-anchor',anchor);text.dataset.connectionLabel=part;text.setAttribute('class','connection-label');text.style.fontFamily={serif:'Georgia,serif',mono:'Consolas,monospace',interface:'"Segoe UI",system-ui,sans-serif'}[c.labelFont||'interface'];text.style.fontSize=size+'px';text.style.fontWeight=weight;text.style.fontStyle=c.labelItalic?'italic':'normal';text.style.stroke='none';text.setAttribute('fill',c.labelColor&&c.labelColor!=='auto'?c.labelColor:showBackground?'#ffffff':c.color);host.append(text);
 if(showBackground){const bounds=text.getBBox(),rect=document.createElementNS(ns,'rect');rect.setAttribute('x',bounds.x-10);rect.setAttribute('y',bounds.y-5);rect.setAttribute('width',bounds.width+20);rect.setAttribute('height',bounds.height+10);rect.setAttribute('rx',12);rect.setAttribute('fill',background==='auto'?(c.certainty==='confirmed'?'#247665':c.certainty==='unverified'||statusFallback?'#a77825':c.color):background);rect.setAttribute('class','connection-label-background');host.insertBefore(rect,text);}
 return text;
}

// Opaque head, separate transparent interaction target; shared with audience export.
export function connectionPinRadius(c){return (c.pinStyle==='dot'?4:7)*({small:.75,medium:1,large:1.4}[c.pinSize]||1);}
export function renderConnectionPin(host,c,point,{scale=1,className='connection-pin',offline=false}={}){
 const doc=host.ownerDocument,ns='http://www.w3.org/2000/svg',make=(tag,attrs)=>{const n=doc.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;},r=connectionPinRadius(c)*scale,style=c.pinStyle||'dot',fill=c.pinColor==='follow'?c.color:/^#[0-9a-f]{6}$/i.test(c.pinColor||'')?c.pinColor:style==='dot'?c.color:'#b6bcb5',g=make('g',{class:className+' '+style,transform:'translate('+point.x+' '+point.y+')',style:'pointer-events:none'});
 if(style==='pushpin')g.append(make('path',{d:'M 0 0 L '+r*.6+' '+r*1.5,stroke:'#737a76','stroke-width':2*scale}));
 g.append(make('circle',{cx:scale,cy:2*scale,r:r+.5*scale,fill:'#00000055'}));
 const head=make('circle',{cx:0,cy:0,r,fill,stroke:style==='dot'?'#fff':'#4e5751','stroke-width':1.2*scale});head.classList.add('pin-head');if(offline)head.setAttribute('data-offline-pin',style);g.append(head);
 if(style!=='dot'){g.append(make('path',{d:'M '+(-r*.75)+' '+(-r*.15)+' Q '+(-r*.45)+' '+(-r*1.1)+' '+(r*.55)+' '+(-r*.45),fill:'none',stroke:'#ffffffdd','stroke-width':2*scale,'stroke-linecap':'round'}));g.append(make('path',{d:'M '+(-r*.4)+' '+(r*.65)+' Q '+(r*.6)+' '+(r*.8)+' '+(r*.75)+' 0',fill:'none',stroke:'#4e575177','stroke-width':1.5*scale}));}
 host.append(g);return g;
}

export function renderConnectionLabels(host, c, center, path, branch, options = {}) {
 const mode=c.labelMode||'center';
 if (mode==='center') {
   renderConnectionLabel(host,c,center.x,center.y,options);
   return;
 }
 const placed=[], size=c.labelSize||12;
 for (const end of ['from','to']) {
   const label=c[end+'Label'];
   if (!label?.trim()||c.showLabel===false) continue;
   const length=branch?0:path.getTotalLength();
   const point=branch?.splits[end]||path.getPointAtLength(length*(end==='from'?.18:.82));
   const tree=branch&&c.branchLayout==='tree';
   place({...c,label,showStatus:false},tree?point.x+18:point.x,
     tree?point.y:point.y-Math.max(22,size+8),{...options,part:end,anchor:tree?'start':'middle'});
 }
 place(mode==='ends'?{...c,showLabel:false}:c,center.x,center.y,options);

 function place(connection,x,y,settings) {
   const group=host.ownerDocument.createElementNS(host.namespaceURI,'g');
   host.append(group);
   if(!renderConnectionLabel(group,connection,x,y,settings)){group.remove();return;}
   const box=group.getBBox();
   let top=box.y;
   // Give the end labels first choice of space, then move any overlapping label up.
   for(const prior of [...placed].sort((a,b)=>b.y-a.y)){
     if(box.x<prior.x+prior.width+4&&box.x+box.width+4>prior.x&&
        top<prior.y+prior.height+4&&top+box.height+4>prior.y)top=prior.y-box.height-4;
   }
   if(top!==box.y)group.setAttribute('transform','translate(0 '+(top-box.y)+')');
   placed.push({x:box.x,y:top,width:box.width,height:box.height});
 }
}
