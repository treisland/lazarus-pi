const http=require('node:http'),https=require('node:https'),dns=require('node:dns').promises,net=require('node:net'),crypto=require('node:crypto');
const {setTimeout:delay}=require('node:timers/promises');
function createOriginThrottle(limit = 2048, clock = () => performance.now()) {
 const requests = new Map();
 return (origin, allowRepeat = false) => {
  const now = clock();
  for (const [key, at] of requests) {
   if (now - at < 1000) break;
   requests.delete(key);
  }
  if (requests.has(origin)) {
   if (!allowRepeat) throw Error('Source throttled; wait a moment and retry.');
   requests.delete(origin);
  } else if (requests.size >= limit) {
   throw Error('Public source service is busy; wait a moment and retry.');
  }
  requests.set(origin, now);
 };
}
const trackOrigin = createOriginThrottle();
function publicAddress(ip){if(net.isIPv4(ip)){const a=ip.split('.').map(Number);return !(a[0]===0||a[0]===10||a[0]===127||a[0]>=224||a[0]===169&&a[1]===254||a[0]===172&&a[1]>=16&&a[1]<=31||a[0]===192&&[0,168].includes(a[1])||a[0]===198&&a[1]===51&&a[2]===100||a[0]===203&&a[1]===0&&a[2]===113||a[0]===100&&a[1]>=64&&a[1]<=127||a[0]===198&&[18,19].includes(a[1]));}if(net.isIPv6(ip)){const v=ip.toLowerCase();return /^[23]/.test(v)&&!v.startsWith('2002:')&&!v.startsWith('2001:0:')&&!v.startsWith('::')&&!v.startsWith('fc')&&!v.startsWith('fd')&&!v.startsWith('fe')&&!v.startsWith('ff')&&!v.startsWith('2001:db8:');}return false;}
function timeLeft(budget){const remaining=budget.deadline-Date.now();if(remaining<=0)throw Error('Run time budget reached; remaining URLs will be checked next run.');return remaining;}
function within(promise,ms,message){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),Math.max(1,ms));timer.unref?.();})]).finally(()=>clearTimeout(timer));}
async function resolvePublic(value,{budget={deadline:Date.now()+12000}}={}){
 timeLeft(budget);const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||[...u.searchParams.keys()].some(k=>/^(api[_-]?key|access[_-]?token|auth|authorization|password|secret|token)$/i.test(k))||value.length>4000||u.port&&!['80','443'].includes(u.port))throw Error('Use a public HTTP(S) URL on a standard port without credentials.');
 const host=u.hostname.replace(/^\[|\]$/g,'');const addresses=net.isIP(host)?[{address:host,family:net.isIP(host)}]:await within(dns.lookup(host,{all:true}),Math.min(12000,timeLeft(budget)),'DNS lookup exceeded the remaining run time budget.');timeLeft(budget);
 if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw Error('Local, private and reserved network sources are blocked.');return {u,address:addresses[0]};
}
async function fetchPublic(url,{redirects=0,budget={deadline:Date.now()+30000,limit:4,requests:0},image=false,signal,allowedHost,allowedOrigin}={}){
 signal?.throwIfAborted();
 if(allowedOrigin&&new URL(url).origin!==allowedOrigin)throw Error('Page redirected outside the starting site.');
 if(allowedHost){const host=new URL(url).hostname;if(host!==allowedHost&&!host.endsWith('.'+allowedHost))throw Error('Page is outside the approved search domain.');}
 timeLeft(budget);if(redirects>3)throw Error('Too many redirects.');if(budget.requests>=budget.limit)throw Error('Request budget reached (redirects count as requests); remaining URLs will be checked next run.');budget.requests++;
 const {u,address}=await resolvePublic(url,{budget});signal?.throwIfAborted();
 trackOrigin(u.origin, redirects > 0 || image && budget.pageOrigin === u.origin);
 return new Promise((resolve,reject)=>{let timer;const req=(u.protocol==='https:'?https:http).get(u,{signal,headers:{'User-Agent':'TrueHolmes/1.0 research-watch (+local desktop; public sources only)','Accept':image?'image/png, image/jpeg, image/webp, image/gif':'text/html, application/rss+xml, application/atom+xml, application/xml, text/xml, text/plain','Accept-Encoding':'identity'},family:address.family,autoSelectFamily:false,lookup:(_host,options,cb)=>options.all?cb(null,[address]):cb(null,address.address,address.family)},res=>{
 if([301,302,303,307,308].includes(res.statusCode)){res.destroy();if(!res.headers.location)return reject(Error('Redirect has no destination.'));let next;try{next=new URL(res.headers.location,u).href;}catch(error){return reject(error);}fetchPublic(next,{redirects:redirects+1,budget,image,signal,allowedHost,allowedOrigin}).then(resolve,reject);return;}
 if(res.statusCode!==200){res.destroy();reject(Error(res.statusCode===429?'Rate limited by source; next check uses backoff.':res.statusCode===401?'Source requires credentials; public adapters cannot access it.':res.statusCode===403?'Source blocked access; choose another public source.':'Source returned HTTP '+res.statusCode));return;}
 const type=String(res.headers['content-type']||'');if(!(image?/^image\/(?:jpeg|png|webp|gif)(?:\s*;|$)/i.test(type):/text\/|xml|json/i.test(type))){res.destroy();return reject(Error(image?'Source is not a supported raster image.':'Source is not a supported text/feed page.'));}
 let bytes=0,parts=[];res.on('data',chunk=>{bytes+=chunk.length;if(bytes>2*1024*1024){req.destroy(Error('Source exceeds the 2 MB response limit.'));return;}parts.push(chunk);});res.on('end',()=>{try{timeLeft(budget);const buffer=Buffer.concat(parts);resolve({url:u.href,body:image?buffer:buffer.toString('utf8'),type});}catch(e){reject(e);}});res.on('error',reject);
 });req.setTimeout(Math.min(12000,timeLeft(budget)),()=>req.destroy(Error('Source timed out within the run time budget.')));timer=setTimeout(()=>req.destroy(Error('Run time budget reached; request cancelled.')),timeLeft(budget));timer.unref?.();req.on('close',()=>clearTimeout(timer));req.on('error',e=>{clearTimeout(timer);reject(Error(['ENOTFOUND','ENETUNREACH','ECONNREFUSED'].includes(e.code)?'Source unavailable or offline.':e.message));});
 });
}
function unwrapCDATA(s){let out='',at=0;for(;;){const start=s.indexOf('<![CDATA[',at);if(start<0)return out+s.slice(at);out+=s.slice(at,start);const end=s.indexOf(']]>',start+9);if(end<0)return out+s.slice(start+9);out+=s.slice(start+9,end);at=end+3;}}
function decode(s){return String(s).replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const v=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return v>0&&v<=0x10ffff?String.fromCodePoint(v):'';}).replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k]);}
function* tags(s){let cursor=0;for(;;){const start=s.indexOf('<',cursor);if(start<0)return;if(s.startsWith('<!--',start)){const close=s.indexOf('-->',start+4);if(close<0)return;cursor=close+3;yield {start,end:cursor,name:'!comment',closing:false,raw:''};continue;}const end=s.indexOf('>',start+1);if(end<0)return;const raw=s.slice(start+1,end),match=raw.match(/^\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:_-]*)/);cursor=end+1;yield {start,end:cursor,name:match?match[2].toLowerCase():'',closing:!!match?.[1],raw};}}
function plain(value,limit=20000){const s=unwrapCDATA(String(value));let at=0,out=[],blocked=null,depth=0;const hidden=new Set(['script','style','nav','footer','header','noscript','svg','template','textarea']);for(const token of tags(s)){if(!blocked)out.push(s.slice(at,token.start));if(blocked){if(token.name===blocked){if(token.closing){if(--depth===0)blocked=null;}else if(!token.raw.endsWith('/'))depth++;}}else if(hidden.has(token.name)&&!token.closing&&!token.raw.endsWith('/')){blocked=token.name;depth=1;}if(!blocked)out.push(' ');at=token.end;}if(!blocked)out.push(s.slice(at));return decode(out.join('')).replace(/\s+/g,' ').trim().slice(0,limit);}
function field(s,name){name=name.toLowerCase();let start=null;for(const t of tags(s)){if(t.name!==name)continue;if(!t.closing&&start===null)start=t.end;else if(t.closing&&start!==null)return s.slice(start,t.start);}return '';}
function hash(s){return crypto.createHash('sha256').update(s).digest('hex');}
function item(url,title,text,publishedAt='',publisher=''){const normalized=plain(text,100001);if(normalized.length>100000)throw Error('Source text exceeds the 100,000-character comparison limit. Choose a more focused page or feed.');return {url,title:plain(title).slice(0,500)||new URL(url).hostname,text:normalized,publishedAt:plain(publishedAt).slice(0,200),publisher:plain(publisher).slice(0,500),hash:hash(normalized)};}
function parseFeed(body,base){if(/<!DOCTYPE|<!ENTITY/i.test(body))throw Error('Feeds with document/entity declarations are not supported.');const chunks=[];let start=null,kind=null,feed=false;for(const t of tags(body)){if(['rss','feed','rdf:rdf'].includes(t.name))feed=true;if(!['item','entry'].includes(t.name))continue;if(!t.closing&&start===null){start=t.start;kind=t.name;}else if(t.closing&&start!==null&&t.name===kind){chunks.push(body.slice(start,t.end));start=null;kind=null;if(chunks.length>=100)break;}}if(!feed&&!chunks.length)throw Error('This URL did not return an RSS or Atom feed.');return chunks.flatMap(s=>{let href='';for(const t of tags(s))if(t.name==='link'&&!t.closing){const attr=t.raw.match(/\bhref\s*=\s*["']([^"']+)["']/i);if(attr){href=attr[1];break;}}href=href||plain(field(s,'link'));let url;try{if(!href)return [];url=new URL(decode(href),base);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return [];}catch{return [];}return [item(url.href,field(s,'title'),field(s,'content:encoded')||field(s,'content')||field(s,'description')||field(s,'summary'),field(s,'pubDate')||field(s,'published')||field(s,'updated'),field(s,'author')||field(s,'dc:creator'))];});}
async function runWatch(w,fetcher=fetchPublic,signal,{maxReplyItemBytes}={}){if(!w||!['rss','page'].includes(w.kind)||!Array.isArray(w.urls)||!w.urls.length||w.urls.length>20||w.urls.some(u=>{try{const v=new URL(u);return typeof u!=='string'||u.length>4000||!['http:','https:'].includes(v.protocol)||!!v.username||!!v.password;}catch{return true;}})||w.runBudgetSeconds!==undefined&&(!Number.isInteger(w.runBudgetSeconds)||w.runBudgetSeconds<15||w.runBudgetSeconds>120)||!Number.isInteger(w.requestBudget)||w.requestBudget<1||w.requestBudget>20)throw Error('Invalid watch request.');const items=[],errors=[];let attempted=0,itemBytes=0;
 const budget={deadline:Date.now()+Math.max(15,Math.min(120,Number(w.runBudgetSeconds)||45))*1000,limit:w.requestBudget,requests:0};
 const offset=Number.isInteger(w.cursor)?w.cursor%w.urls.length:0;const urls=[...w.urls.slice(offset),...w.urls.slice(0,offset)];
 for(const url of urls){signal?.throwIfAborted();try{timeLeft(budget);if(budget.requests>=budget.limit){errors.push('Request budget reached (redirects count as requests); remaining URLs will be checked next run.');break;}if(attempted)await within(delay(1100,undefined,{signal}),timeLeft(budget),'Run time budget reached before the next source.');timeLeft(budget);}catch(e){signal?.throwIfAborted();errors.push(e.message);break;}
 attempted++;
 const before=budget.requests;
 try {
  const r=await within(Promise.resolve().then(()=>fetcher(url,{budget,signal})),timeLeft(budget),'Run time budget reached; remaining URLs will be checked next run.');
  timeLeft(budget);
  const found=w.kind==='rss'?parseFeed(r.body,r.url):[item(r.url,field(r.body,'title'),r.body)];
  if (maxReplyItemBytes !== undefined) {
   const batchBytes=found.reduce((size,value)=>size+Buffer.byteLength(JSON.stringify(value))+1,0);
   if (batchBytes > maxReplyItemBytes) {
    errors.push('One source exceeds the browser result budget. Choose a smaller page or feed.');
    continue;
   }
   if (itemBytes+batchBytes > maxReplyItemBytes || items.length+found.length > 500) {
    attempted--;
    errors.unshift('Browser result budget reached; remaining URLs will be checked next run.');
    break;
   }
   itemBytes+=batchBytes;
  }
  items.push(...found);
 } catch(e) {
  signal?.throwIfAborted();
  errors.push(e.message);
 } finally {
  if(budget.requests===before)budget.requests++;
 }
 }

 // Preserve successful findings even if another source fails; show the partial error separately.
 return {requests:budget.requests,cursor:(offset+attempted)%w.urls.length,items:items.slice(0,500),error:items.length?null:errors.join('; ').slice(0,1000)||null,warning:errors.join('; ').slice(0,1000)};}
module.exports={fetchPublic,publicAddress,resolvePublic,plain,tags,parseFeed,runWatch,createOriginThrottle};
