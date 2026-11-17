import {anchor,connectionPath} from './core.mjs';
const ns='http://www.w3.org/2000/svg';
export function buildStage(container,d,step=5000){
 container.replaceChildren();if(!d?.cards?.length){const n=document.createElement('div');n.className='stage-empty';n.textContent='No audience-visible evidence in this view.';container.append(n);return;}
 const minX=Math.min(...d.cards.map(c=>c.x))-30,minY=Math.min(...d.cards.map(c=>c.y))-30;
 const maxX=Math.max(...d.cards.map(c=>c.x+c.width))+30,maxY=Math.max(...d.cards.map(c=>c.y+c.height))+30;
 const bounds={width:maxX-minX,height:maxY-minY};
 const scene=document.createElement('div');scene.className='stage-scene';scene.style.width=bounds.width+'px';scene.style.height=bounds.height+'px';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('width',bounds.width);svg.setAttribute('height',bounds.height);scene.append(svg);
 const shown=d.reveal?d.cards.slice(0,step):d.cards;const ids=new Set(shown.map(c=>c.id));
 for(const c of d.connections.filter(c=>ids.has(c.from)&&ids.has(c.to))){
 const from=d.cards.find(x=>x.id===c.from),to=d.cards.find(x=>x.id===c.to),a=anchor(from,c.fromAnchor),b=anchor(to,c.toAnchor);a.x-=minX;a.y-=minY;b.x-=minX;b.y-=minY;
 const path=document.createElementNS(ns,'path');path.setAttribute('d',connectionPath(a,b,c.style));path.setAttribute('stroke',c.color);path.setAttribute('stroke-width',c.width);path.setAttribute('fill','none');if(c.style==='dashed')path.setAttribute('stroke-dasharray','8 6');svg.append(path);
 const text=document.createElementNS(ns,'text');text.setAttribute('x',(a.x+b.x)/2);text.setAttribute('y',(a.y+b.y)/2-10);text.setAttribute('text-anchor','middle');text.setAttribute('fill',c.color);text.textContent=(c.arrow?'→ ':'')+c.label;svg.append(text);
 }
 for(const c of shown){const el=document.createElement('article');el.className='stage-card '+c.type;el.style.cssText='left:'+(c.x-minX)+'px;top:'+(c.y-minY)+'px;width:'+c.width+'px;min-height:'+c.height+'px;background:'+c.color;
 const kind=document.createElement('div');kind.className='eyebrow';kind.textContent=c.type+' · '+c.status;
 const title=document.createElement('h3');title.textContent=c.title;const body=document.createElement('p');body.textContent=c.text;
 const cites=document.createElement('small');cites.textContent=c.citations.map(ci=>ci.title+' · '+ci.locator).join(' | ');
 el.append(kind,title,body,cites);scene.append(el);}
 container.append(scene);
 const size=()=>{const scale=Math.min((container.clientWidth-32)/bounds.width,(container.clientHeight-24)/bounds.height,1.4);scene.style.transform='translate(-50%,-50%) scale('+Math.max(.05,scale)+')';};
 size();return size;
}