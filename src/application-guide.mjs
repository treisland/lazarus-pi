const desktopWorkflows = [
  {
    id: 'sources', title: 'Collect sources', destination: 'Sources',
    summary: 'Keep the original material within reach as you turn it into evidence.',
    steps: [
      'Open Sources and add a saved web link or a local document, image, audio clip, or video.',
      'Use Search and Filters to narrow Sources, Assets, or Intake. Remove an active filter by clicking its chip.',
      'Use Source assessment in source details to record its type, reliability, and your reason. Set Verification separately after checking the source.',
      'Open the source preview. Turn a useful passage or media moment into cited evidence. In a person’s Details, use Statements or Sources to link material they provided.',
      'Open the evidence’s Details to follow the citation back to its source.',
      'In Research → Jobs, use Source trust rules to run against verified or rated saved case sources only. For discovery, use approved publisher domains without a saved-source verification or rating requirement.',
    ],
  },
  {
    id: 'board', title: 'Map the evidence', destination: 'Boards',
    summary: 'Lay out the people, events, and questions behind a case.',
    steps: [
      'Open Boards and choose a board. Use Add evidence to place a note, person, or event.',
      'Use Board filters to narrow the cards on that canvas. In Evidence, choose case or board scope and use the review shortcuts above the results.',
      'Use Connect to draw a relationship. Give it a label that explains the link.',
      'Use Claims or Relationships to review the supporting citations and record certainty when evidence conflicts.',
    ],
  },
  {
    id: 'notebook', title: 'Keep field notes', destination: 'Notebook',
    summary: 'Capture observations and questions while you work through the material.',
    steps: [
      'Open Notebook and start a note for observations, questions, or follow-up tasks.',
      'Press Ctrl+Shift+N in an open investigation to open Quick note or return to your draft. When you start a note with one card, evidence record, or source selected, its link appears above the editor.',
      'Use the × on a link to remove it from the note. Choose Save note to add the draft to Notebook.',
      'Search or filter the note library while the current note stays open in the editor.',
      'Keep the working note private and create an evidence excerpt for a passage you want on the board.',
      'Use Timeline to review evidence that has an event date.',
    ],
  },
  {
    id: 'watson', title: 'Review with Watson', destination: 'Watson',
    summary: 'Ask about selected evidence or preview a draft board and its proposed connections.',
    steps: [
      'Open Settings, then Watson. Save and test a model connection.',
      'Open Watson from a card or a saved source. Check the destination model and attachments before sending.',
      'Press Ctrl+Shift+W to focus Watson’s question box. Press ? while the Board canvas or a card has keyboard focus to do the same.',
      'Press Ctrl+Shift+P and choose Ask Watson about selection to add the selection to Context. Review the attachments and press Shift+Enter to send when ready.',
      'Open citations and review any proposed cards or claims before applying them.',
    ],
  },
  {
    id: 'story', title: 'Present the findings', destination: 'Story',
    summary: 'Choose which evidence the audience sees and when it appears.',
    steps: [
      'Open Story. Add a presenter step or use Save board view to capture a layout.',
      'Review included evidence and media approvals in the audience preview, then rehearse with Next cue.',
      'Present live or export the audience story. Use Backup & share for a complete research bundle with private material.',
    ],
  },
];

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function button(label, action, primary = false) {
  const control = element('button', label);
  control.type = 'button';
  control.onclick = action;
  if (primary) control.className = 'primary';
  return control;
}

function dialog(id, title) {
  const surface = element('dialog');
  surface.id = id;
  surface.className = 'application-dialog';
  const heading = element('h2', title);
  heading.id = id + '-title';
  surface.setAttribute('aria-labelledby', heading.id);
  const header = element('header');
  header.append(heading, button('Close', () => surface.close()));
  surface.append(header);
  document.body.append(surface);
  return surface;
}

function section(title, description) {
  const area = element('section');
  area.append(element('h3', title), element('p', description));
  return area;
}

function checkbox(label, onChange) {
  const field = element('label', label);
  const control = element('input');
  control.type = 'checkbox';
  control.onchange = () => onChange(control);
  field.prepend(control);
  return { field, control };
}

export function mountApplicationGuide({ needsSample, visit, openAppearance, openWatsonSettings, openResearchSettings, browserProviderSettings, openBrowserServiceSettings, getWatsonEnabled, setWatsonEnabled, getPreferences, setReopenLast, setHideCovers, setAutoLinkPreviews, setReduced, resetLayout, hasWorkspace, web = false }) {
  const workflows = web ? desktopWorkflows.filter(workflow => workflow.id !== 'watson' || browserProviderSettings).map(workflow => {
    if (workflow.id === 'watson') return {...workflow, steps: workflow.steps.map(step => step.replace('Press Ctrl+Shift+W to focus Watson’s question box. Press ? while the Board canvas or a card has keyboard focus to do the same.', 'Press ? while the Board canvas or a card has keyboard focus to open Watson.').replace('Press Ctrl+Shift+P and choose', 'Open the command palette and choose'))};
    if (workflow.id === 'notebook') return {...workflow, steps: workflow.steps.map(step => step.replace('Press Ctrl+Shift+N in an open investigation', 'Press N from the focused board or choose Edit → Take note'))};
    if (workflow.id === 'story') return {...workflow, steps: [
      workflow.steps[0], 'Review the evidence that appears in the audience preview, then rehearse with Next cue.',
      'Choose an available presentation action for your browser. Use Backup & share for a complete research bundle with private material.',
    ]};
    return workflow;
  }) : desktopWorkflows;
  const tour = dialog('application-tour', 'Lazarus PI feature tour');
  const steps = element('nav');
  steps.setAttribute('aria-label', 'Tour steps');
  const page = element('section');
  const stepTitle = element('h3');
  stepTitle.tabIndex = -1;
  const summary = element('p');
  const instructions = element('ol');
  page.append(stepTitle, summary, instructions);
  const footer = element('footer');
  const status = element('p');
  status.setAttribute('role', 'status');
  let index = 0;
  let visiting = false;
  const stepButtons = workflows.map(({ title }, i) => button(title, () => showStep(i, true)));
  const back = button('Back', () => showStep(index - 1, true));
  const next = button('Next', () => {
    if (index === workflows.length - 1) tour.close();
    else showStep(index + 1, true);
  }, true);
  const jump = button('Open workspace', async () => {
    const destination = workflows[index].id;
    visiting = true;
    tour.close();
    try {
      if (!await visit(destination)) showTour();
    } catch (error) {
      showTour();
      status.textContent = error.message;
    } finally {
      visiting = false;
    }
  });
  steps.append(...stepButtons);
  footer.append(back, next, jump);
  tour.append(steps, page, status, footer);

  function showStep(position, focus = false) {
    index = position;
    const workflow = workflows[index];
    for (const [i, control] of stepButtons.entries()) {
      if (i === index) control.setAttribute('aria-current', 'step');
      else control.removeAttribute('aria-current');
    }
    stepTitle.textContent = `${index + 1} of ${workflows.length} · ${workflow.title}`;
    summary.textContent = workflow.summary;
    instructions.replaceChildren(...workflow.steps.map(step => element('li', step)));
    back.disabled = index === 0;
    next.textContent = index === workflows.length - 1 ? 'Finish tour' : 'Next';
    jump.textContent = needsSample() ? 'Open sample and visit ' + workflow.destination : 'Open ' + workflow.destination;
    status.textContent = '';
    if (focus) stepTitle.focus();
  }

  function showTour() {
    showStep(index);
    if (!tour.open) tour.showModal();
    stepTitle.focus();
  }

  const watsonGuide = dialog('watson-guide', 'Getting started with Watson');
  const setup = section('Connect a model', 'Watson works with the case material you choose. Start with local Ollama or a cloud connection to OpenAI or Anthropic.');
  setup.append(element('p', 'In Watson settings, choose a provider and model. For Ollama, start the local server and select Refresh installed models to discover available models. For a cloud provider, enter your API key. Select Save connection, then Test connection.'));
  setup.append(button('Open Watson settings…', openWatsonSettings, true));

  const firstQuestion = section('Ask your first question', 'Open the fictional Harbor Archive sample from Case Desk for a case you can practice on.');
  const recipe = element('ol');
  recipe.append(
    element('li', 'On the Harbor investigation board, click “A reported open gate,” then Shift-click “The register says 9:32.” Open Details and choose Ask Watson about 2 cards.'),
    element('li', 'Open the Context pill beside the question box to check the attachments and scope. Check the selected model before sending.'),
    element('li', 'Ask “Where do these accounts disagree about the east gate, and what would help resolve the discrepancy?” Open the cited passages and check the answer against the cards.'),
  );
  firstQuestion.append(recipe);

  const context = section('Add and review context', 'Use Add to Watson context from the board, Sources, Evidence, or Notebook. In Chat, use Add to find items in the current case.');
  context.append(
    element('p', 'Open the Context pill to remove attachments, check which links will fetch, and choose a scope. Attached only uses the items you add. A wider scope can include other case records while keeping your attachments.'),
    element('p', 'Wider scopes exclude private material by default. Review any private material you deliberately include, along with the included and omitted counts, before sending.'),
  );

  const shortcuts = section('Keep writing while Watson answers', web
    ? 'Choose Watson from the Research menu, or press ? while the board canvas or a card has keyboard focus. Press N from the focused board or choose Edit → Take note for Quick note.'
    : 'Press Ctrl+Shift+N for Quick note and Ctrl+Shift+W for Watson. Each shortcut returns you to its editor and keeps both drafts in the current investigation.');
  shortcuts.append(
    element('p', 'In a compact window, use the Quick note and Watson buttons to switch between open panels. Press Escape to dismiss a popover first. With both panels open, Escape from an editor returns keyboard focus to the workspace.'),
    element('p', 'In Quick note, choose Add note to Watson context for the whole note, or highlight a passage and choose Add selection to Watson context. Review what you added in the Context pill.'),
  );

  const conversations = section('Revisit a chat', 'Open the Chat History tab to search the current case’s active or archived chats. Hover over an icon or focus it with the keyboard to see its label. Choose New chat in Chat or History to start a separate conversation.');
  conversations.append(
    element('p', 'Open a saved chat to read its earlier answers and citations. Check the current context before sending your next question.'),
    element('p', 'Use the chat’s menu to rename it, archive it, or delete it. You can restore an archived chat. Deleting a chat leaves any sources, notes, and evidence you saved to the case.'),
  );

  const nextSteps = section('Choose a workflow', 'For a question about specific evidence, use Chat. When you want to make changes to the case, choose a workflow below.');
  const paths = element('ul');
  paths.append(
    element('li', 'In a source preview, Extract evidence with Watson finds quotes, people, locations, and events for you to review before adding cited evidence.'),
    element('li', 'Investigation previews evidence cards, timeline changes, or a new board.'),
    element('li', 'Connections proposes or reviews links between selected cards.'),
    element('li', 'Claims drafts evidence-backed claims or open hypotheses.'),
  );
  nextSteps.append(paths,
    element('p', 'You can keep working in the case while Watson drafts. When the draft is ready, Review results opens Watson Drafts from any board in the case. Review the details and supporting sources before applying. Watson flags items affected by a changed source. Click the title of an applied question to open that exact record in Evidence.'),
    element('p', 'For a Needs review draft, choose an exact source passage and Mark ready to add. For an unresolved lead, choose Stage as open question, or use Dismiss draft. Research → Review holds captures and proposals from research jobs.'),
  );
  const briefings = section('Create a briefing', 'Choose Play briefing for a quick walkthrough of an answer. Choose Generate briefing to have the selected model draft slides and separate narration from the question, answer, and cited excerpts.');
  briefings.append(
    element('p', 'Review the draft and its citations. The opening cover shows the title and optional subtitle. Use Full screen to present it and CC to control captions during narration. Save briefing stores it in the case’s Briefings tab.'),
    element('p', 'In Watson settings, open Soundtrack for the built-in track, a local MP3 up to 25 MB, or silence. Master, Narration, and Music volume apply on this device. Use Music in a briefing to turn the track on.'),
    element('p', 'Use Download to save a separate HTML file. Play the whole briefing with the same voice to enable narration MP3 and WebVTT captions. To include an imported MP3 in the HTML, select Include global soundtrack in HTML and confirm.'),
  );
  watsonGuide.append(setup, firstQuestion, context, shortcuts, conversations, briefings, nextSteps);
  const showWatsonGuide = () => { if (!watsonGuide.open) watsonGuide.showModal(); };

  const useCases = dialog('application-use-cases', 'Use cases');
  for (const workflow of workflows) {
    const area = section(workflow.title, workflow.summary);
    const list = element('ol');
    list.append(...workflow.steps.map(step => element('li', step)));
    area.append(list);
    if (workflow.id === 'watson') area.append(button('Watson guide', showWatsonGuide));
    useCases.append(area);
  }

  const settings = dialog('application-settings', 'Settings');
  const startup = section('Startup and Case Desk', 'Choose what opens on launch and what appears on the desk.');
  const feedback = element('p');
  feedback.setAttribute('role', 'status');
  const reopen = checkbox('Reopen last investigation on launch', async control => {
    control.disabled = true;
    feedback.textContent = '';
    try {
      await setReopenLast(control.checked);
    } catch (error) {
      control.checked = getPreferences().reopenLast;
      feedback.textContent = error.message;
    } finally {
      control.disabled = false;
    }
  });
  const covers = checkbox('Hide Case Desk cover images', control => setHideCovers(control.checked));
  startup.append(reopen.field, covers.field, feedback);

  const display = section('Display and motion', 'Adjust the editor and Case Desk interface.');
  const motion = checkbox('Reduce motion', control => setReduced(control.checked));
  const layoutStatus = element('p');
  layoutStatus.setAttribute('role', 'status');
  const layout = button('Reset workspace layout', () => {
    resetLayout();
    layoutStatus.textContent = 'Workspace layout reset.';
  });
  display.append(motion.field, button('Appearance and interface zoom…', openAppearance), layout, layoutStatus);
  const research = section('Research', 'Manage link previews, search, and capture. You can use research providers with Watson turned off.');
  const linkPreviews = checkbox('Automatic link previews', control => setAutoLinkPreviews(control.checked));
  research.append(linkPreviews.field, button('Research provider settings…', openResearchSettings));
  const assistant = section('Watson', 'Manage model connections, personality, voice, and response color.');
  const watsonEnabled = checkbox('Enable Watson AI', control => setWatsonEnabled(control.checked));
  assistant.append(watsonEnabled.field, button('Watson configuration…', openWatsonSettings));
  const audio = section('Audio', 'Set background music, office ambience, and sound effects.');
  audio.append(button('Audio settings…', () => document.dispatchEvent(new Event('open-desk-audio'))));
  settings.append(startup, display, audio);
  if (!web || browserProviderSettings) settings.append(research, assistant);
  if (web && browserProviderSettings) {
    const browser = section('Browser services', 'Provider keys and settings are saved in this browser profile. Other people using this profile can use those connections. Provider keys are sent to this site’s service for authorized requests.');
    if (openBrowserServiceSettings) browser.append(button('Browser service access…', openBrowserServiceSettings));
    settings.append(browser);
    const connections = document.querySelector('[data-gumshoe-settings] [data-setting-section="connections"]');
    connections?.prepend(element('p', 'Model settings and API keys are saved in this browser profile. Ollama connections use the site operator’s configured service.'));
  }

  return {
    showTour: () => { if (!visiting) showTour(); },
    showUseCases: () => { if (!useCases.open) useCases.showModal(); },
    showWatsonGuide,
    showSettings() {
      if (settings.open) return;
      const prefs = getPreferences();
      reopen.control.checked = prefs.reopenLast;
      covers.control.checked = prefs.hideCovers;
      motion.control.checked = prefs.reduced;
      linkPreviews.control.checked = prefs.autoLinkPreviews;
      watsonEnabled.control.checked = getWatsonEnabled();
      layout.hidden = !hasWorkspace();
      feedback.textContent = '';
      layoutStatus.textContent = '';
      settings.showModal();
    },
  };
}
