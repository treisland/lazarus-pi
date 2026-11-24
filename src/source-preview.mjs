import {playDeskEvent} from './desk-audio.mjs';
import {mountAudioResearch} from './audio-research.mjs';
import {savedJobCaptureText} from './research-capture-text.mjs';
const noteContexts=new WeakMap();
export const sourcePreviewNoteContext=container=>noteContexts.get(container)?.();
function element(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function showPassage(node, text, quote) {
  const start = quote ? text.indexOf(quote) : -1;
  if (start < 0) { node.textContent = text; return; }
  const highlight = element('mark', quote);
  node.replaceChildren(text.slice(0, start), highlight, text.slice(start + quote.length));
  highlight.scrollIntoView({block: 'nearest'});
}

// Render only local bytes. No PDF annotations, actions, scripting or remote resources.
export async function mountSourcePreview(container,source,desktop,onExcerpt,initialPage=1,initialRange=null,signal=null,options={}){
  if(signal?.aborted)return ()=>{};
  container.replaceChildren();let cleanup=()=>{},disposed=false;
  signal?.addEventListener('abort',()=>{disposed=true;cleanup();},{once:true});
  const heading=element('h2',source.title);container.append(heading);
  const context=element('p',source.description||'Inspect the original and preserve its source context.','muted');container.append(context);
  const body=element('div',undefined,'source-reader');container.append(body);
  const controls=element('div',undefined,'reader-actions');container.append(controls);
  const status=element('p','','muted');status.setAttribute('role','status');container.append(status);
  const button=(title,fn)=>{const b=element('button',title);b.type='button';b.onclick=()=>Promise.resolve().then(()=>{if(!disposed)return fn();}).catch(e=>{if(!disposed)status.textContent=e.message;});controls.append(b);return b;};
  if(options.onMarkEvidence)button('Mark as evidence…',options.onMarkEvidence).setAttribute('aria-keyshortcuts','M');
  if(options.onAsk)button('Ask Watson',options.onAsk).dataset.watsonAction='';
  let extractionSnapshot;
  const extract=options.onExtract&&source.kind!=='audio' ? button('Extract evidence with Watson',()=>options.onExtract(extractionSnapshot)) : null;
  if(extract){extract.disabled=true;extract.dataset.watsonAction='';extract.title='Open readable text to extract evidence';}
  const setExtraction=(text,details={})=>{
    extractionSnapshot=text?.trim()?{text,...details}:null;
    if(extract)extract.disabled=!extractionSnapshot;
  };
  if(options.onMediaViewer)button('Open media viewer',options.onMediaViewer);
  let currentPage=1,transcript='';
  if(options.onCreateEvent)button('Create event from citation',()=>{const player=body.querySelector('audio,video'),start=player&&Number.isFinite(player.currentTime)?player.currentTime:initialRange?.start;return options.onCreateEvent({sourceId:source.id,locator:options.citationLocator&&(!body.querySelector('canvas')||currentPage===initialPage)?options.citationLocator:source.kind==='document'&&body.querySelector('canvas')?'Page '+currentPage:start!==undefined?'Time '+start.toFixed(2)+' seconds':selectedText()?'Selected passage':'Original source',...(source.kind==='document'?{page:currentPage}:{}),...(start!==undefined?{start,end:Math.max(start,initialRange?.end||start)}:{})});});
  const noteContext=()=>{
    if(disposed)return null;
    const player=body.querySelector('audio,video');
    return {sourceId:source.id,...(source.kind==='document'?{page:currentPage}:{}),
      ...(player&&Number.isFinite(player.currentTime)?{start:player.currentTime}:initialRange?{start:initialRange.start,end:initialRange.end}:{})};
  };
  noteContexts.set(container,noteContext);
  if(options.onTakeNote)button('Take note',()=>options.onTakeNote(noteContext()));
  const selectedText=()=>{const selection=window.getSelection();return selection&&body.contains(selection.anchorNode)&&body.contains(selection.focusNode)?selection.toString().trim():'';};
  const excerpt=(action=onExcerpt)=>{if(disposed)return;const text=selectedText();if(!text){status.textContent='Select a passage in this preview first.';return;}if(text.length>20000){status.textContent='Select an excerpt under 20,000 characters.';return;}return action({text,sourceId:source.id,locator:body.querySelector('canvas')?'Page '+currentPage:'Selected passage',...(body.querySelector('canvas')?{page:currentPage}:{})});};
  if(options.onAddToWatson){
    const attach=button('Add to Watson context',()=>{
      if(!selectedText())return options.onAddToWatson();
      return excerpt(passage=>options.onAddToWatson({...extractionSnapshot,...passage,
        locator:passage.page?passage.locator:extractionSnapshot?.locator||passage.locator}));
    });
    attach.dataset.watsonAction='';
    attach.onmousedown=event=>{if(selectedText())event.preventDefault();};
  }
  if(options.onCreateStatement&&['document','reference','url'].includes(source.kind)){
    const capture=button('Create statement from selection',()=>excerpt(options.onCreateStatement));
    capture.onmousedown=event=>{if(selectedText())event.preventDefault();};
  }
  try{
    if(source.gumshoeJobKey&&source.gumshoeVersion){
      const savedText=savedJobCaptureText(source);
      const text=element('pre','','document-text');
      body.append(text);
      showPassage(text,savedText,options.highlightQuote);
      setExtraction(savedText,{locator:source.youtubeTranscript?'Saved transcript':'Saved research capture',captureVersion:source.gumshoeVersion,transcript:Boolean(source.youtubeTranscript),
        captureKind:source.gumshoeCaptureKind,capturedAt:source.gumshoeCaptureAt});
      const provenance={excerpt:'Search excerpt',headline:'Headline only'}[source.gumshoeCaptureKind];
      context.textContent=[source.gumshoeCaptureAt ? 'Captured '+new Date(source.gumshoeCaptureAt).toLocaleString() : 'Saved research capture',provenance].filter(Boolean).join(' · ');
      if(options.onShowInSources)button('Show in Sources',options.onShowInSources);
      const create=button('Create cited evidence on current board',()=>excerpt(selection=>onExcerpt({
        ...selection,locator:selection.text.slice(0,600),
        ...(/^[a-f0-9]{64}$/.test(source.gumshoeVersion)?{captureVersion:source.gumshoeVersion}:{})
      })));
      create.disabled=!savedText;
      if(!savedText)status.textContent='The saved capture text is unavailable.';
      create.onmousedown=event=>{if(selectedText())event.preventDefault();};
    }else if(source.webCaptures?.length){
      const captures = source.webCaptures;
      const text = element('p');
      const info = element('p', '', 'muted');
      const picker = element('select');
      picker.setAttribute('aria-label', 'Captured version');
      for (const capture of [...captures].reverse()) picker.add(new Option(new Date(capture.capturedAt).toLocaleString(), capture.version));
      const initial = captures.find(item=>item.version===options.captureVersion || item.capturedAt===options.capturedAt)
        || (options.highlightQuote && [...captures].reverse().find(item=>item.text.includes(options.highlightQuote))) || captures.at(-1);
      picker.value = initial.version;
      const show = () => {
        const capture = captures.find(item=>item.version===picker.value);
        info.textContent = 'Captured from ' + capture.url;
        showPassage(text, capture.text, options.highlightQuote);
        setExtraction(capture.text,{locator:'Saved web capture',captureVersion:capture.version,capturedAt:capture.capturedAt});
      };
      picker.onchange = show;
      body.append(picker, info, text);
      if (options.highlightQuote && !captures.some(capture=>capture.text.includes(options.highlightQuote))) {
        body.prepend(element('p', 'Cited excerpt from an earlier capture'), element('blockquote', options.highlightQuote));
      }
      show();
      button('Create evidence from selection',()=>excerpt());
    }else if(source.kind==='video'){const data=await desktop.readAsset(source.id);if(disposed)return cleanup;const video=element('video');video.dataset.noirMedia='';video.controls=true;video.src=data;video.preload='metadata';if(initialRange?.start!==undefined)video.addEventListener('loadedmetadata',()=>video.currentTime=Math.min(initialRange.start,video.duration||initialRange.start),{once:true});body.append(video);button('Create video evidence',()=>onExcerpt({sourceId:source.id,type:'source',mediaKind:'video',text:source.description||'',locator:'Full video'}));cleanup=()=>{video.pause();video.removeAttribute('src');video.load();};}
    else if(source.kind==='image'){
      const data=await desktop.readAsset(source.id);if(disposed)return cleanup;
      const image=element('img');image.dataset.noirMedia='';image.src=data;image.alt=source.title;body.append(image);
      button('Create image evidence',()=>onExcerpt({sourceId:source.id,type:'image',text:source.description||'',locator:'Full image'}));
    }else if(source.kind==='audio'){
      cleanup=await mountAudioResearch({body,controls,status,source,desktop,onExcerpt,initialRange,signal,onCreateStatement:options.onCreateStatement,onAddToWatson:options.onAddToWatson,onUpdate:options.onAudioUpdate,onExtract:options.onExtract});
    }else if(source.kind==='document'&&(source.asset||source.linked)){
      const data=await desktop.readDocument(source.id);if(disposed)return cleanup;
      if(data.format==='text'){
        const text=element('pre','','document-text');body.append(text);showPassage(text,data.text,options.highlightQuote);setExtraction(data.text,{locator:'Text document'});button('Create cited excerpt from selection',excerpt);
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
        async function show(pageNumber,{interactive=false}={}){
          if(disposed||(interactive&&pageNumber===currentPage))return;
          setExtraction(null);
          const token=++generation;renderTask?.cancel();currentPage=pageNumber;
          const page=await pdf.getPage(pageNumber);if(disposed||token!==generation)return;
          const base=page.getViewport({scale:1});const scale=Math.min(1.4,1100/base.width,Math.sqrt(2000000/(base.width*base.height)));const viewport=page.getViewport({scale});
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport});
          await renderTask.promise;if(disposed||token!==generation)return;
          const content=await page.getTextContent();if(disposed||token!==generation)return;
          transcript=content.items.map(item=>item.str+(item.hasEOL?'\n':' ')).join('');showPassage(text,transcript,pageNumber===initialPage?options.highlightQuote:'');
          setExtraction(transcript,{locator:'PDF page '+pageNumber,page:pageNumber});
          count.textContent='Page '+pageNumber+' of '+pdf.numPages;previous.disabled=pageNumber<=1;next.disabled=pageNumber>=pdf.numPages;status.textContent='Select text below the page to create a cited excerpt.';
          if(interactive)playDeskEvent('viewer.page.changed');
        }
        previous.onclick=()=>show(Math.max(1,currentPage-1),{interactive:true}).catch(e=>{if(!disposed&&e.name!=='RenderingCancelledException')status.textContent=e.message;});
        next.onclick=()=>show(Math.min(pdf.numPages,currentPage+1),{interactive:true}).catch(e=>{if(!disposed&&e.name!=='RenderingCancelledException')status.textContent=e.message;});
        button('Create cited excerpt from selection',excerpt);await show(Math.max(1,Math.min(pdf.numPages,initialPage)));
      }
    }else{
      body.append(element('pre',source.description||'Reference metadata only. Import or link the original file for a full preview.','document-text'));
      button('Create cited excerpt from selection',excerpt);
    }
  }catch(e){if(!disposed)status.textContent='Source unavailable. '+e.message;}
  return ()=>{disposed=true;cleanup();};
}
