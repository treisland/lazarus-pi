// A deliberately small Markdown dialect: source text remains portable and private.
// Rendering uses text nodes, never HTML from the notebook or linked evidence.
export function noteLines(text){
 let offset=0;return text.split('\n').map(line=>{const start=offset;offset+=line.length+1;const task=/^\s*- \[([ xX])\] (.*)$/.exec(line),heading=/^(#{1,3}) (.*)$/.exec(line);return task?{kind:'task',text:task[2],checked:task[1]!==' ',offset:start+line.indexOf('[')+1}:heading?{kind:'heading',level:heading[1].length,text:heading[2]}:{kind:'paragraph',text:line};});
}
export function inlineParts(text){
 const pattern=/\[\[([a-zA-Z0-9_-]+)(?:\|([^\]\n]*))?\]\]|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g,result=[];let last=0;
 for(const m of text.matchAll(pattern)){if(m.index>last)result.push({kind:'text',text:text.slice(last,m.index)});result.push(m[1]?{kind:'link',id:m[1],text:m[2]||''}:m[3]?{kind:'strong',text:m[3]}:m[4]?{kind:'em',text:m[4]}:{kind:'code',text:m[5]});last=m.index+m[0].length;}
 if(last<text.length)result.push({kind:'text',text:text.slice(last)});return result;
}
export function toggleTask(text,offset,checked){if(![' ','x','X'].includes(text[offset])||text[offset-1]!=='['||text[offset+1]!==']')throw Error('Checklist changed. Refresh before editing.');return text.slice(0,offset)+(checked?'x':' ')+text.slice(offset+1);}
export function mountNotebook({textarea,getProject,onChange,onNavigate,onLink}){
 const toolbar=document.createElement('div');toolbar.className='notebook-toolbar';toolbar.setAttribute('role','toolbar');toolbar.setAttribute('aria-label','Notebook formatting');
 const preview=document.createElement('div');preview.className='notebook-preview';preview.setAttribute('aria-label','Formatted private notebook');
 let visible=false;
 const replace=(prefix,suffix='',fallback='text')=>{const a=textarea.selectionStart,b=textarea.selectionEnd,selected=textarea.value.slice(a,b)||fallback;const next=textarea.value.slice(0,a)+prefix+selected+suffix+textarea.value.slice(b);if(onChange(next)===false)return;textarea.value=next;textarea.focus();textarea.setSelectionRange(a+prefix.length,a+prefix.length+selected.length);render();};
 const actions=[['Heading',()=>replace('\n## ','','Heading')],['Bold',()=>replace('**','**')],['Italic',()=>replace('*','*')],['Checklist',()=>replace('\n- [ ] ','','Next step')]];
 for(const [title,fn]of actions){const b=document.createElement('button');b.type='button';b.textContent=title;b.addEventListener('click',fn);toolbar.append(b);}
 const linkButton=document.createElement('button');
 linkButton.type='button';
 linkButton.textContent='Link evidence';
 linkButton.onclick=()=>onLink(link=>{
  const {selectionStart:start,selectionEnd:end,value}=textarea;
  const label=value.slice(start,end).replace(/[\[\]|\n]/g,' ').trim();
  const markup='[['+link+(label?'|'+label:'')+']]';
  const next=value.slice(0,start)+markup+value.slice(end);
  if(onChange(next)===false)return;
  textarea.value=next;
  visible=false;
  render();
  textarea.focus({preventScroll:true});
  const cursor=start+markup.length;
  textarea.setSelectionRange(cursor,cursor);
 });
 toolbar.append(linkButton);
 const modes=document.createElement('div');
 modes.className='notebook-modes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Note view');
 const buttons=['Write','Preview'].map((label,index)=>{
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.onclick=()=>{visible=!!index;render();};
  modes.append(button);return button;
 });
 textarea.before(modes,toolbar);textarea.after(preview);
 function appendInline(node,text){for(const part of inlineParts(text)){if(part.kind==='text'){node.append(document.createTextNode(part.text));continue;}const target=part.kind==='link'?getProject().evidence.find(e=>e.id===part.id):null;const el=document.createElement(part.kind==='link'?'button':part.kind);if(part.kind==='link'){el.type='button';el.className='notebook-evidence-link';el.textContent=part.text||target?.title||'Missing evidence';el.disabled=!target;el.addEventListener('click',()=>onNavigate(part.id));}else if(part.kind==='code')el.textContent=part.text;else appendInline(el,part.text);node.append(el);}}
 function render(){preview.hidden=!visible;textarea.hidden=visible;toolbar.hidden=visible||textarea.readOnly;buttons[0].textContent=textarea.readOnly?'Text':'Write';buttons[0].setAttribute('aria-pressed',String(!visible));buttons[1].setAttribute('aria-pressed',String(visible));if(!visible)return;preview.replaceChildren();const source=getProject().notebook;for(const line of noteLines(source)){const el=document.createElement(line.kind==='heading'?'h'+line.level:line.kind==='task'?'label':'p');if(line.kind==='task'){const check=document.createElement('input');check.type='checkbox';check.checked=line.checked;check.disabled=textarea.readOnly;check.addEventListener('change',()=>{const next=toggleTask(textarea.value,line.offset,check.checked);if(onChange(next)===false)return;textarea.value=next;});el.className='notebook-task';el.append(check);}appendInline(el,line.text);if(!line.text)el.append(document.createElement('br'));preview.append(el);}}
 return {render,linkButton,writeMode(){visible=false;render();}};
}
