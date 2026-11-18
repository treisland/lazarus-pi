const endpoint = 'https://www.youtube.com/oembed';
const videoId = /^[A-Za-z0-9_-]{11}$/;
const fallbackTitle = 'YouTube video';

function youtubeTitles({request=(...args)=>fetch(...args)}={}) {
 const titles=new Map(),pending=new Map(),queue=[];
 let active=0;

 async function fetchTitle(id){
  const url=new URL(endpoint);
  url.searchParams.set('url','https://www.youtube.com/watch?v='+id);
  url.searchParams.set('format','json');
  const response=await request(url,{signal:AbortSignal.timeout(4500),redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok||!response.body){await response.body?.cancel();return null;}
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let size=0,json='';
  try{
   while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>32_768){await reader.cancel();return null;}
    json+=decoder.decode(value,{stream:true});
   }
   const {title}=JSON.parse(json+decoder.decode());
   return typeof title==='string'&&title.trim()?title.trim().slice(0,200):null;
  }finally{reader.releaseLock();}
 }

 function work(){
  while(active<6&&queue.length){
   const {id,resolve}=queue.shift();active++;
   fetchTitle(id).catch(()=>null).then(title=>{
    if(title&&title!==fallbackTitle){
     titles.set(id,title);
     if(titles.size>256)titles.delete(titles.keys().next().value);
    }
    pending.delete(id);active--;resolve(title);work();
   });
  }
 }
 return id=>{
  if(typeof id!=='string'||!videoId.test(id))return Promise.resolve(null);
  if(titles.has(id))return Promise.resolve(titles.get(id));
  if(pending.has(id))return pending.get(id);
  if(pending.size>=128)return Promise.resolve(null);
  const result=new Promise(resolve=>queue.push({id,resolve}));
  pending.set(id,result);work();
  return result;
 };
}

module.exports={youtubeTitles};
