function element(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}

// Render only local bytes. No PDF annotations, actions, scripting or remote resources.
export async function mountSourcePreview(container,source,desktop,onExcerpt,initialPage=1,initialRange=null,signal=null){
  container.replaceChildren();let cleanup=()=>{},disposed=false;
  signal?.addEventListener('abort',()=>{disposed=true;cleanup();},{once:true});
  const heading=element('h2',source.title);container.append(heading);
  const context=element('p',source.description||'Inspect the original and preserve its source context.','muted');container.append(context);
  const body=element('div',undefined,'source-reader');container.append(body);
  const controls=element('div',undefined,'reader-actions');container.append(controls);
  const status=element('p','','muted');status.setAttribute('role','status');container.append(status);
  const button=(title,fn)=>{const b=element('button',title);b.type='button';b.onclick=()=>Promise.resolve().then(fn).catch(e=>status.textContent=e.message);controls.append(b);return b;};
  let currentPage=1,transcript='';
  const selectedText=()=>{const selection=window.getSelection();return selection&&body.contains(selection.anchorNode)&&body.contains(selection.focusNode)?selection.toString().trim():'';};
  const excerpt=()=>{const text=selectedText();if(!text){status.textContent='Select a passage in this preview first.';return;}if(text.length>20000){status.textContent='Select an excerpt under 20,000 characters.';return;}onExcerpt({text,sourceId:source.id,locator:body.querySelector('canvas')?'Page '+currentPage:'Selected passage',...(body.querySelector('canvas')?{page:currentPage}:{})});};
  try{
    if(source.kind==='image'){
      const data=await desktop.readAsset(source.id);if(disposed)return cleanup;
      const image=element('img');image.src=data;image.alt=source.title;body.append(image);
      button('Create image evidence',()=>onExcerpt({sourceId:source.id,type:'image',text:source.description||'',locator:'Full image'}));
    }else if(source.kind==='audio'){
      const data=await desktop.readAsset(source.id);if(disposed)return cleanup;
      const audio=element('audio');audio.controls=true;audio.src=data;audio.preload='metadata';body.append(audio);
      const fields=element('div',undefined,'audio-range');
      const makeTime=(name,value)=>{const label=element('label',name+' (seconds)');const input=element('input');input.type='number';input.min='0';input.step='.1';input.value=value;label.append(input);fields.append(label);return input;};
      const start=makeTime('Start',0),end=makeTime('End',10);body.append(fields);
      audio.onloadedmetadata=()=>{start.value=initialRange?.start??0;end.value=initialRange?.end??Math.min(10,audio.duration);start.max=end.max=audio.duration;};
      const range=()=>{const a=Number(start.value),b=Number(end.value);if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||!Number.isFinite(audio.duration)||b>audio.duration)throw Error('Choose a valid start and end within the recording.');return {start:a,end:b};};
      button('Start at playhead',()=>start.value=audio.currentTime.toFixed(1));
      button('End at playhead',()=>end.value=audio.currentTime.toFixed(1));
      button('Play selected range',async()=>{const r=range();audio.currentTime=r.start;await audio.play();});
      audio.ontimeupdate=()=>{if(audio.currentTime>=Number(end.value)&&!audio.paused)audio.pause();};
      button('Create audio excerpt',()=>{const r=range();onExcerpt({sourceId:source.id,type:'audio',text:source.description||'',locator:r.start.toFixed(1)+'–'+r.end.toFixed(1)+' seconds',...r});});
      const label=element('label','Transcript (optional, stays in this research session)');const text=element('textarea');text.placeholder='Paste a transcript, select a passage, then create a cited quote.';text.maxLength=500000;label.append(text);body.append(label);
      button('Create quote from transcript selection',()=>{const selected=text.value.slice(text.selectionStart,text.selectionEnd).trim();if(!selected)throw Error('Select transcript text first.');onExcerpt({sourceId:source.id,text:selected,locator:'Transcript; '+Number(start.value).toFixed(1)+' seconds'});});
      cleanup=()=>{audio.pause();audio.removeAttribute('src');audio.load();};
    }else if(source.kind==='document'&&(source.asset||source.linked)){
      const data=await desktop.readDocument(source.id);if(disposed)return cleanup;
      if(data.format==='text'){
        const text=element('pre',data.text,'document-text');body.append(text);button('Create cited excerpt from selection',excerpt);
      }else{
        status.textContent='Loading local PDF renderer…';
        const pdfjs=await import('../node_modules/pdfjs-dist/build/pdf.mjs');
        if(disposed)return cleanup;
        pdfjs.GlobalWorkerOptions.workerSrc=new URL('../node_modules/pdfjs-dist/build/pdf.worker.mjs',import.meta.url).href;
        const bytes=Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));
        const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true,useWasm:false,disableAutoFetch:true,disableStream:true,enableXfa:false,maxImageSize:4000000});
        cleanup=()=>{disposed=true;task.destroy().catch(()=>{});};
        const pdf=await task.promise;if(disposed)return cleanup;
        if(pdf.numPages>2000){await task.destroy();throw Error('PDF preview limit: 2,000 pages.');}
        const pageBar=element('div',undefined,'pdf-page-bar');const previous=element('button','← Previous page'),next=element('button','Next page →'),count=element('span');pageBar.append(previous,count,next);body.append(pageBar);
        const canvas=element('canvas');canvas.setAttribute('aria-label','PDF page preview');body.append(canvas);
        const text=element('pre','','document-text pdf-text');text.setAttribute('aria-label','Selectable PDF page text');body.append(text);
        let generation=0,renderTask;
        async function show(pageNumber){
          const token=++generation;renderTask?.cancel();currentPage=pageNumber;
          const page=await pdf.getPage(pageNumber);if(disposed||token!==generation)return;
          const base=page.getViewport({scale:1});const scale=Math.min(1.4,1100/base.width,Math.sqrt(2000000/(base.width*base.height)));const viewport=page.getViewport({scale});
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport});
          await renderTask.promise;if(disposed||token!==generation)return;
          const content=await page.getTextContent();if(token!==generation)return;
          transcript=content.items.map(item=>item.str+(item.hasEOL?'\n':' ')).join('');text.textContent=transcript;
          count.textContent='Page '+pageNumber+' of '+pdf.numPages;previous.disabled=pageNumber<=1;next.disabled=pageNumber>=pdf.numPages;status.textContent='Select text below the page to create a cited excerpt.';
        }
        previous.onclick=()=>show(Math.max(1,currentPage-1)).catch(e=>{if(e.name!=='RenderingCancelledException')status.textContent=e.message;});
        next.onclick=()=>show(Math.min(pdf.numPages,currentPage+1)).catch(e=>{if(e.name!=='RenderingCancelledException')status.textContent=e.message;});
        button('Create cited excerpt from selection',excerpt);await show(Math.max(1,Math.min(pdf.numPages,initialPage)));
      }
    }else{
      body.append(element('pre',source.description||'Reference metadata only. Import or link the original file for a full preview.','document-text'));
      button('Create cited excerpt from selection',excerpt);
    }
  }catch(e){status.textContent='Source unavailable. '+e.message;}
  return ()=>{disposed=true;cleanup();};
}
