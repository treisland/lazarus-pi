export function mountInvestigationStarter({anchor, context, addCard, importFile, connect, addContext, addNextStep}) {
 const guide = document.createElement('section');
 guide.className = 'investigation-starter';
 guide.setAttribute('aria-label', 'Investigation starter');
 anchor.before(guide);
 const toggle = document.createElement('button');
 toggle.type = 'button';
 toggle.textContent = 'Investigation starter';
 anchor.parentElement.querySelector('.board-heading').append(toggle);
 let projectId, busy = false;
 const pref = 'th-show-investigation-starter';
 const visibility = id => 'th-investigation-starter-' + id;
 const progress = id => visibility(id) + '-step';
 const headings = ['What are you trying to find out?', 'What do you have to go on?', 'How does it relate to your question?'];
 const actions = [
  [['Add a question', () => addCard('question')]],
  [['Import a file', importFile], ['Paste a link', () => addCard('source')], ['Write a note', () => addCard('note')], ['Who, when, and where?', addContext]],
  [['Connect evidence', connect]]
 ];
 function render() {
  const {id, available, empty, automatic, question, evidence, connected} = context();
  projectId = id;
  const step = Number(localStorage.getItem(progress(id))) || 0;
  const preference = localStorage.getItem(visibility(id));
  const current = Math.max(step, connected ? 3 : question && evidence ? 2 : question ? 1 : 0);
  toggle.hidden = !available;
  guide.hidden = !available || preference === 'hide' || (preference !== 'show' && (preference !== 'auto' || !automatic || current === 3 || localStorage.getItem(pref) === 'off' || !empty && current === 0 && !evidence));
  toggle.setAttribute('aria-expanded', String(!guide.hidden));
  if(guide.hidden) return;
  guide.replaceChildren();
  const progressLabel=document.createElement('p');
  progressLabel.className='investigation-starter-progress';
  progressLabel.textContent=current<3?'Step '+(current+1)+' of 3 · Investigation starter':'Investigation starter complete';
  guide.append(progressLabel);
  const heading = document.createElement('h2');
  heading.textContent = headings[current] || 'What would help you answer your question?';
  guide.append(heading);
  function button(label, action) {
   const control = document.createElement('button');
   control.type = 'button';
   control.textContent = label;
   control.disabled = busy;
   control.onclick = async () => {
    if(busy) return;
    busy = true;
    control.disabled = true;
    try { await action(); } finally { busy = false; render(); }
   };
   guide.append(control);
  }
  for(const [label, action] of actions[current] || [['Add a next step to Notebook', addNextStep]]) button(label, action);
  if(current < 3) button('Skip this prompt', () => {localStorage.setItem(progress(id), String(current + 1));});
  button('Hide guide', () => localStorage.setItem(visibility(id), 'hide'));
  const setting = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = localStorage.getItem(pref) !== 'off';
  checkbox.onchange = () => {
   localStorage.setItem(visibility(id), 'show');
   localStorage.setItem(pref, checkbox.checked ? 'on' : 'off');
  };
  setting.append(checkbox, ' Show on new investigations');
  guide.append(setting);
 }
 toggle.onclick = () => {
  localStorage.setItem(visibility(projectId), guide.hidden ? 'show' : 'hide');
  render();
  if(!guide.hidden) guide.querySelector('button')?.focus();
 };
 return {render, enableFor(id){localStorage.setItem(visibility(id), 'auto');}};
}
