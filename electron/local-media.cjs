const fs=require('node:fs'),fsp=require('node:fs/promises'),{Readable}=require('node:stream');
const VIDEO_LIMIT=2*1024*1024*1024;
async function mediaResponse(request,file,type){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
 const stat=await fsp.stat(file),size=stat.size;if(!stat.isFile()||size>VIDEO_LIMIT)return new Response(null,{status:413});
 let start=0,end=size-1,status=200;const range=request.headers.get('range');
 if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));end=match[1]&&match[2]?Math.min(Number(match[2]),size-1):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});status=206;}
 const headers={'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':String(Math.max(0,end-start+1)),'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'};if(status===206)headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
 if(request.method==='HEAD'||!size)return new Response(null,{status,headers});
 const stream=fs.createReadStream(file,{start,end});const cancel=()=>stream.destroy();request.signal.addEventListener('abort',cancel,{once:true});stream.once('close',()=>request.signal.removeEventListener('abort',cancel));if(request.signal.aborted)cancel();return new Response(Readable.toWeb(stream),{status,headers});
}
module.exports={VIDEO_LIMIT,mediaResponse};
