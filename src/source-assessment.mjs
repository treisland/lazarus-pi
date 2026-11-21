export const sourceAssessmentTypes = Object.freeze({
  'official-record': 'Official record', interview: 'Interview', statement: 'Statement',
  news: 'News report', academic: 'Academic source', reference: 'Reference', other: 'Other',
});

export function sourceAssessment(source) {
  return source.assessment ?? { sourceType: '', rating: null, reason: '' };
}

function validAssessment(value) {
  return value && !Array.isArray(value) && Object.keys(value).length === 3
    && typeof value.sourceType === 'string' && (value.sourceType === '' || Object.hasOwn(sourceAssessmentTypes, value.sourceType))
    && (value.rating === null || (Number.isInteger(value.rating) && value.rating >= 1 && value.rating <= 5))
    && typeof value.reason === 'string' && value.reason.length <= 1500;
}

export function setSourceAssessment(project, kind, id, assessment) {
  if (kind !== 'source' && kind !== 'statement') throw Error('Choose a source or statement.');
  const record = (kind === 'source' ? project.sources : project.evidence).find(item => item.id === id);
  if (!record || (kind !== 'source' && !['statement', 'quote'].includes(record.type))) throw Error('This source or statement is no longer available.');
  if (!validAssessment(assessment)) throw Error('Choose a source type, a rating from 1 to 5 or Unrated, and a reason up to 1,500 characters.');
  if (!assessment.sourceType && assessment.rating === null && !assessment.reason.trim()) delete record.assessment;
  else record.assessment = { ...assessment, reason: assessment.reason.trim() };
}

export function isVerifiedSource(project, source) {
  const fields = (project.recordFields || []).filter(field => field.scope === 'source');
  const field = fields.find(field => field.semantic === 'source-verification')
    || fields.find(field => field.name.toLowerCase() === 'verification' && field.mode === 'single');
  const option = field?.options.find(option => field.semantic
    ? option.semantic === 'verified' : option.name.toLowerCase() === 'verified');
  return Boolean(option && !option.retired && source.fieldValues?.[field.id]?.includes(option.id));
}

function validPerson(record) {
  return record?.type === 'person' && (!record.attributes?.entityKind || record.attributes.entityKind === 'person');
}

function material(project, kind, id) {
  if (kind === 'source') return project.sources.find(item => item.id === id && !item.privateNoteId);
  if (kind === 'statement') return project.evidence.find(item => item.id === id && ['statement', 'quote'].includes(item.type));
}

export function setMaterialProvider(project, personId, kind, materialId, linked = true) {
  if (!validPerson(project.evidence.find(item => item.id === personId)) || !material(project, kind, materialId)) {
    throw Error('The person or material is no longer available.');
  }
  const links = project.materialProviders ??= [];
  const index = links.findIndex(link => link.personId === personId && link.kind === kind && link.materialId === materialId);
  if (linked && index === -1) {
    if (links.length >= 10000) throw Error('This case has reached its source and statement link limit.');
    links.push({ personId, kind, materialId });
  } else if (!linked && index >= 0) links.splice(index, 1);
}

export function personProvidedMaterial(project, personId) {
  const statements = new Map();
  const sources = new Map();
  for (const link of project.materialProviders || []) {
    if (link.personId !== personId) continue;
    const record = material(project, link.kind, link.materialId);
    if (record) (link.kind === 'source' ? sources : statements).set(record.id, { ...record, linked: true });
  }
  for (const record of project.evidence) {
    if (record.type === 'statement' && record.attributes?.statement?.personId === personId && !statements.has(record.id)) {
      statements.set(record.id, { ...record, linked: false });
    }
  }
  return { sources: [...sources.values()], statements: [...statements.values()] };
}

export function validateSourceAssessments(project) {
  for (const source of project.sources) if (source.assessment !== undefined && !validAssessment(source.assessment)) throw Error('Invalid source assessment.');
  for (const record of project.evidence) if (record.assessment !== undefined &&
    (!['statement', 'quote'].includes(record.type) || !validAssessment(record.assessment))) throw Error('Invalid statement assessment.');
  const links = project.materialProviders;
  if (links === undefined) return;
  if (!Array.isArray(links) || links.length > 10000) throw Error('Invalid material provider links.');
  const people = new Set(project.evidence.filter(validPerson).map(item => item.id));
  const sources = new Set(project.sources.filter(item => !item.privateNoteId).map(item => item.id));
  const statements = new Set(project.evidence.filter(item => ['statement', 'quote'].includes(item.type)).map(item => item.id));
  const seen = new Set();
  for (const link of links) {
    if (!link || Object.keys(link).length !== 3 || !people.has(link.personId) ||
      !(link.kind === 'source' ? sources : link.kind === 'statement' ? statements : new Set()).has(link.materialId)) throw Error('Invalid material provider link.');
    const key = JSON.stringify([link.personId, link.kind, link.materialId]);
    if (seen.has(key)) throw Error('Duplicate material provider link.');
    seen.add(key);
  }
}
