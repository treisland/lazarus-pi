import { sourceAssessment, sourceAssessmentTypes } from './source-assessment.mjs';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function field(label, control) {
  const wrapper = element('label');
  control.setAttribute('aria-label', label);
  wrapper.append(element('span', label), control);
  return wrapper;
}

export function renderSourceAssessment({ source, onSave }) {
  const section = element('section', '', 'source-assessment');
  section.setAttribute('aria-label', 'Source assessment');
  const heading = element('h3', 'Source assessment');
  const controls = element('div', '', 'source-assessment-controls');
  const type = element('select');
  type.name = 'source-type';
  type.append(new Option('Unassigned', ''), ...Object.entries(sourceAssessmentTypes).map(([id, label]) => new Option(label, id)));
  const rating = element('select');
  rating.name = 'reliability';
  rating.append(new Option('Unrated', ''), ...[1, 2, 3, 4, 5].map(level => new Option(level + ' / 5', level)));
  controls.append(field('Source type', type), field('Reliability', rating));
  const reason = element('textarea');
  reason.name = 'assessment-reason';
  reason.rows = 3;
  reason.maxLength = 1500;
  const hint = element('small', '1 is lowest, 5 is highest.', 'source-assessment-hint');
  const actions = element('div', '', 'source-assessment-actions');
  const save = element('button', 'Save assessment', 'primary');
  save.type = 'button';
  const status = element('p', '', 'source-assessment-status');
  status.setAttribute('role', 'status');
  actions.append(save, status);
  section.append(heading, controls, hint, field('Assessment reason', reason), actions);

  function read() {
    return { sourceType: type.value, rating: Number(rating.value) || null, reason: reason.value.trim() };
  }
  const stored = sourceAssessment(source);
  type.value = stored.sourceType || '';
  rating.value = stored.rating || '';
  reason.value = stored.reason || '';
  let baseline = JSON.stringify(read()), pending = false;
  function update() {
    save.disabled = pending || JSON.stringify(read()) === baseline;
  }
  section.addEventListener('input', update);
  section.addEventListener('change', update);
  save.onclick = async () => {
    if (save.disabled) return;
    const value = read();
    pending = true;
    status.textContent = '';
    update();
    try {
      await onSave(source.id, value);
      baseline = JSON.stringify(value);
      status.textContent = 'Assessment saved.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      pending = false;
      update();
    }
  };
  update();
  return section;
}
export function sourceAssessmentSummary(source) {
  const { sourceType, rating } = sourceAssessment(source);
  if (!sourceType && rating === null) return null;
  const summary = element('p', '', 'source-assessment-summary');
  if (sourceType) summary.append(element('span', sourceAssessmentTypes[sourceType]));
  summary.append(element('span', rating === null ? 'Unrated' : 'Reliability ' + rating + ' / 5', 'source-assessment-rating'));
  return summary;
}
