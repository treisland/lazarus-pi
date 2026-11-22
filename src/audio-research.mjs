import {timestamp,parseTranscript,waveformPeaks,MAX_WAVEFORM_SECONDS} from './audio-model.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export async function mountAudioResearch({body,controls,status,source,desktop,onExcerpt,initialRange,signal,onCreateStatement,onAddToWatson,onUpdate=()=>{},onExtract}){
 if(signal?.aborted)return ()=>{};
 let disposed=false,context,transcriptTimer;const state=structuredClone(source.audioResearch||{markers:[]});state.markers||=[];
 const save=()=>{if(!disposed)onUpdate(structuredClone(state));};
 const button=(title,fn,parent=controls)=>{const b=el('button',title);b.type='button';b.onclick=()=>Promise.resolve().then(()=>{if(!disposed)return fn();}).catch(e=>{if(!disposed)status.textContent=e.message;});parent.append(b);return b;};
 const audio=el('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',source.title);body.append(audio);
 const canvas=el('canvas');canvas.className='audio-waveform';canvas.width=1000;canvas.height=150;canvas.setAttribute('aria-label','Decoded audio waveform. Use the seek control for keyboard access.');body.append(canvas);
 const seekLabel=el('label','Playhead');const seek=el('input');seek.type='range';seek.min=0;seek.max=1;seek.step=.1;seek.value=0;seek.dataset.audioSeek='';seekLabel.append(seek);body.append(seekLabel);seek.oninput=()=>audio.currentTime=Number(seek.value);
 const position=el('p','Loading recording…');position.className='muted';position.setAttribute('role','status');body.append(position);
 const fields=el('div');fields.className='audio-range';const makeTime=(name,value)=>{const label=el('label',name+' (seconds)'),input=el('input');input.type='number';input.min=0;input.step=.1;input.value=value;label.append(input);fields.append(label);return input;};
 const start=makeTime('Start',initialRange?.start??0),end=makeTime('End',initialRange?.end??10);body.append(fields);
 const range=()=>{const a=Number(start.value),b=Number(end.value);if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||!Number.isFinite(audio.duration)||b>audio.duration)throw Error('Choose a valid start and end within the recording.');return {start:a,end:b};};
 let playEnd=null;
 button('Start at playhead',()=>start.value=audio.currentTime.toFixed(1));button('End at playhead',()=>end.value=audio.currentTime.toFixed(1));
 button('Play selected range',async()=>{const r=range();playEnd=r.end;audio.currentTime=r.start;await audio.play();});
 button('Create audio excerpt',()=>{const r=range();onExcerpt({sourceId:source.id,type:'audio',text:source.description||'',locator:timestamp(r.start)+'–'+timestamp(r.end),...r});});
 const markers=el('section');markers.className='audio-markers';const markerTitle=el('h3','Markers');markers.append(markerTitle);const markerName=el('input');markerName.maxLength=200;markerName.placeholder='Marker label';markerName.setAttribute('aria-label','Marker label');markers.append(markerName);const markerList=el('div');markers.append(markerList);body.append(markers);
 function renderMarkers(){markerList.replaceChildren();for(const m of state.markers.toSorted((a,b)=>a.time-b.time)){const row=el('div');row.className='audio-marker';button(timestamp(m.time)+' · '+m.label,()=>{audio.currentTime=m.time;start.value=m.time.toFixed(1);playEnd=null;},row);button('Remove '+m.label,()=>{state.markers=state.markers.filter(x=>x.id!==m.id);save();renderMarkers();},row);markerList.append(row);}}
 button('Add marker at playhead',()=>{if(!Number.isFinite(audio.duration))throw Error('Wait for the recording to load.');if(state.markers.length>=1000)throw Error('Marker limit: 1,000.');const label=markerName.value.trim();if(!label)throw Error('Enter a marker label first.');state.markers.push({id:crypto.randomUUID(),time:audio.currentTime,label});markerName.value='';save();renderMarkers();},markers);renderMarkers();
 const transcriptLabel=el('label','Transcript (saved with this source; private research)'),text=el('textarea');text.dataset.audioTranscript='';text.placeholder='Paste a transcript, select a passage, then create a cited quote.';text.maxLength=500000;text.value=state.transcript?.text||'';transcriptLabel.append(text);body.append(transcriptLabel);
 const transcriptActions=el('div');transcriptActions.className='reader-actions';body.append(transcriptActions);const cueList=el('div');cueList.className='transcript-cues';body.append(cueList);
 function validCue(c){if(!Number.isFinite(audio.duration)||audio.duration<=0)throw Error('Wait for the recording metadata to load before using a transcript cue.');if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||c.end>audio.duration)throw Error('This cue exceeds the attached recording. Check the transcript/source pairing.');}
 function renderCues(){cueList.replaceChildren();for(const c of state.transcript?.cues||[]){const row=el('div');row.className='transcript-cue';button(timestamp(c.start)+'–'+timestamp(c.end),async()=>{validCue(c);start.value=c.start;end.value=c.end;audio.currentTime=c.start;playEnd=c.end;await audio.play();},row);row.append(el('p',c.text));const cite=action=>{validCue(c);return action({sourceId:source.id,text:c.text,locator:'Transcript '+timestamp(c.start)+'–'+timestamp(c.end),start:c.start,end:c.end});};button('Quote this cue',()=>cite(onExcerpt),row);if(onAddToWatson){const attach=button('Add cue to Watson context',()=>cite(onAddToWatson),row);attach.dataset.watsonAction='';}if(onCreateStatement)button('Create statement from cue',()=>cite(onCreateStatement),row);cueList.append(row);}}
 const saveText=()=>{clearTimeout(transcriptTimer);if(disposed)return false;if(text.value===(state.transcript?.text||''))return true;try{const existing=state.transcript,format=existing?.format||'text',name=existing?.name||'Transcript.txt',parsed=parseTranscript(text.value,format==='text'?'Transcript.txt':'Transcript.'+format);parsed.name=name;state.transcript=parsed;save();renderCues();status.textContent='Transcript changes saved.';return true;}catch(e){status.textContent='Transcript changes not saved: '+e.message+' The last valid transcript is retained.';return false;}};
 text.oninput=()=>{clearTimeout(transcriptTimer);transcriptTimer=setTimeout(saveText,350);};text.onblur=saveText;
 button('Import transcript (TXT / SRT / VTT)',async()=>{const imported=await desktop.importTranscript(source.id);if(!imported||disposed)return;state.transcript=parseTranscript(imported.text,imported.name);text.value=state.transcript.text;save();renderCues();status.textContent='Transcript saved with this source. Timestamp buttons play matching ranges.';},transcriptActions);
 button('Create quote from transcript selection',()=>{const selected=text.value.slice(text.selectionStart,text.selectionEnd).trim();if(!selected)throw Error('Select transcript text first.');if(selected.length>20000)throw Error('Choose an excerpt under 20,000 characters.');if(!saveText())return;const r=range();onExcerpt({sourceId:source.id,text:selected,locator:'Transcript '+timestamp(r.start)+'–'+timestamp(r.end),...r});},transcriptActions);renderCues();
 if(onExtract)button('Extract evidence with Watson',()=>{
  if(!saveText())return;
  if(!state.transcript?.text.trim())throw Error('Import or paste a transcript first.');
  onExtract({text:state.transcript.text,locator:'Saved audio transcript',private:true});
 },transcriptActions).dataset.watsonAction='';
 let peaks=null;function draw(){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#247665';if(!peaks)return;for(let i=0;i<peaks.length;i++){const h=Math.max(1,peaks[i]*130);ctx.fillRect(i*canvas.width/peaks.length,(150-h)/2,Math.max(1,canvas.width/peaks.length-1),h);}ctx.fillStyle='#b65343';ctx.fillRect(audio.currentTime/audio.duration*canvas.width,0,2,150);}
 canvas.onclick=e=>{if(!Number.isFinite(audio.duration))return;const r=canvas.getBoundingClientRect();audio.currentTime=Math.max(0,Math.min(audio.duration,(e.clientX-r.left)/r.width*audio.duration));draw();};
 audio.ontimeupdate=()=>{seek.value=audio.currentTime;position.textContent=timestamp(audio.currentTime)+' / '+timestamp(audio.duration);if(playEnd!==null&&audio.currentTime>=playEnd){audio.pause();playEnd=null;}draw();};
 const cleanup=()=>{if(disposed)return;saveText();disposed=true;clearTimeout(transcriptTimer);audio.pause();audio.removeAttribute('src');audio.load();context?.close().catch(()=>{});};signal?.addEventListener('abort',cleanup,{once:true});
 try{const data=await desktop.readAsset(source.id);if(disposed)return cleanup;if(!data)throw Error('Recording unavailable.');
 if(desktop.web){
  if(typeof AudioContext==='undefined')status.textContent='Waveform decoding is unavailable in this browser. You can download the original from Sources.';
  audio.onerror=()=>{if(!disposed)position.textContent='Playback unavailable. Download the original from Sources.';};
 }
 audio.onloadedmetadata=async()=>{if(disposed)return;start.value=initialRange?.start??0;end.value=initialRange?.end??Math.min(10,audio.duration);start.max=end.max=seek.max=audio.duration;if(initialRange?.start!==undefined)audio.currentTime=Math.max(0,Math.min(initialRange.start,audio.duration));position.textContent=timestamp(audio.currentTime)+' / '+timestamp(audio.duration);
 if(desktop.web&&typeof AudioContext==='undefined')return;
 if(!Number.isFinite(audio.duration)||audio.duration>MAX_WAVEFORM_SECONDS){status.textContent='Waveform decoding supports recordings up to ten minutes; playback and transcripts remain available.';return;}
 try{context=new AudioContext();const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));const decoded=await context.decodeAudioData(bytes.buffer);if(disposed)return;peaks=waveformPeaks(Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i)));canvas.dataset.waveformDecoded='true';canvas.dataset.waveformPeak=String(Math.max(...peaks));state.duration=decoded.duration;draw();await context.close();context=null;}catch(e){if(!disposed)status.textContent='Waveform unavailable: '+e.message;}
 };
 audio.src=data;
 }catch(e){if(!disposed)status.textContent='Source unavailable. '+e.message;}
 return cleanup;
}
