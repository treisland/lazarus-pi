export const RECORD_FIELD_SCOPES = {
 person:'Person', organization:'Organization', location:'Location', source:'Source', 'source-card':'Source card',
 event:'Event', quote:'Quote', statement:'Statement', note:'Note', question:'Question', image:'Image', audio:'Audio',
};

const reviewStates = new Set(['unreviewed', 'reviewed']);
const key = value => value.normalize('NFKC').trim().toLocaleLowerCase('en-US');
const idFormat = /^[A-Za-z0-9_-]{1,200}$/;
const own = (object, property) => Object.hasOwn(object, property);
const fieldIdentity = value => typeof value === 'string' && idFormat.test(value) && !own(Object.prototype,value);
const records = project => [...project.evidence, ...project.sources];
const nameIsValid = value => typeof value === 'string' && value.length <= 100 && Boolean(key(value)) && value.trim() === value;

const starterFields = [
 ['Investigation role', 'person', 'multiple', ['Witness','Informant','Subject of investigation']],
 ['Provenance', 'source', 'single', ['Firsthand','Secondhand','Unknown']],
 ['Verification', 'source', 'single', ['Verified','Disputed','Unverified']],
 ['Verification', 'event', 'single', ['Confirmed','Disputed','Unverified']],
];

export function initializeRecordFields(project) {
 project.recordFields ??= starterFields.map(([name, scope, mode, options]) => ({
  id:crypto.randomUUID(), name, scope, mode,
  options: options.map(label => ({id:crypto.randomUUID(),name:label,retired:false})),
 }));
 const verification=project.recordFields.find(field=>field.semantic==='source-verification')
  ||project.recordFields.find(field=>field.scope==='source'&&field.mode==='single'&&key(field.name)==='verification');
 if(verification&&!verification.semantic){
  verification.semantic='source-verification';
  const verified=verification.options.find(option=>key(option.name)==='verified');
  if(verified)verified.semantic='verified';
 }
 return project;
}

export function recordFieldScope(record, kind) {
 if (kind === 'source') return 'source';
 if (record.type === 'person') return ['location','organization'].includes(record.attributes?.entityKind) ? record.attributes.entityKind : 'person';
 return record.type === 'source' ? 'source-card' : record.type;
}

export function fieldsForRecord(project,record,kind) {
 return (project.recordFields || []).filter(field => field.scope === recordFieldScope(record,kind));
}

function fieldOf(project,id) {
 const field = project.recordFields?.find(item => item.id === id);
 if (!field) throw Error('Classification field not found.');
 return field;
}

function optionOf(field,id) {
 const option = field.options.find(item => item.id === id);
 if (!option) throw Error('Classification option not found.');
 return option;
}

function recordOf(project,kind,id) {
 const record = (kind === 'source' ? project.sources : project.evidence).find(item => item.id === id);
 if (!record || !['source','evidence'].includes(kind)) throw Error('Record not found.');
 return record;
}

function uniqueName(name,items) {
 const cleaned = String(name ?? '').trim();
 if (!nameIsValid(cleaned) || items.some(item => key(item.name) === key(cleaned))) {
  throw Error('Choose a unique name with 1–100 characters.');
 }
 return cleaned;
}

export function createRecordField(project,{name,scope,mode}) {
 initializeRecordFields(project);
 if (!own(RECORD_FIELD_SCOPES,scope) || !['single','multiple'].includes(mode) || project.recordFields.length >= 100) {
  throw Error('Choose a valid field type and scope. A case can have up to 100 fields.');
 }
 const field = {id:crypto.randomUUID(),name:uniqueName(name,project.recordFields.filter(item => item.scope===scope)),scope,mode,options:[]};
 project.recordFields.push(field);
 return field;
}

export function renameRecordField(project,id,name) {
 const field=fieldOf(project,id);
 field.name=uniqueName(name,project.recordFields.filter(other=>other.id!==id&&other.scope===field.scope));
}

export function createFieldOption(project,fieldId,name) {
 const field=fieldOf(project,fieldId);
 if (field.options.length>=100) throw Error('A field can have up to 100 options.');
 const option={id:crypto.randomUUID(),name:uniqueName(name,field.options),retired:false};
 field.options.push(option);
 return option;
}

export function renameFieldOption(project,fieldId,optionId,name) {
 const field=fieldOf(project,fieldId);
 optionOf(field,optionId).name=uniqueName(name,field.options.filter(option=>option.id!==optionId));
}

export function retireFieldOption(project,fieldId,optionId,retired=true) {
 optionOf(fieldOf(project,fieldId),optionId).retired=Boolean(retired);
}

export function mergeFieldOptions(project,fieldId,from,to) {
 const field=fieldOf(project,fieldId);
 optionOf(field,from);
 if (from===to||optionOf(field,to).retired) throw Error('Choose a different active option.');
 for (const record of records(project)) {
  const values=record.fieldValues?.[fieldId];
  if (values?.includes(from)) record.fieldValues[fieldId]=[...new Set(values.map(id=>id===from?to:id))];
 }
 field.options=field.options.filter(option=>option.id!==from);
}

export function setRecordField(project,kind,recordId,fieldId,optionIds) {
 const field=fieldOf(project,fieldId);
 const record=recordOf(project,kind,recordId);
 if (field.scope!==recordFieldScope(record,kind)) throw Error('This field belongs to a different record type.');
 if (!Array.isArray(optionIds)||optionIds.length>100) throw Error('Choose valid field options.');
 const ids=[...new Set(optionIds)];
 if (field.mode==='single'&&ids.length>1) throw Error('Choose one option.');
 const previous=record.fieldValues?.[fieldId]||[];
 if (ids.some(id=>optionOf(field,id).retired&&!previous.includes(id))) throw Error('Retired options cannot be added.');
 if (ids.length) (record.fieldValues??={})[fieldId]=ids;
 else if (record.fieldValues) delete record.fieldValues[fieldId];
}

export function setRecordReviewStatus(project,kind,id,status) {
 if (!reviewStates.has(status)) throw Error('Choose a valid review status.');
 recordOf(project,kind,id).reviewStatus=status;
}

export function matchesRecordFields(project,record,kind,filter = {}) {
 if (filter.reviewStatus&&(record.reviewStatus||'unreviewed')!==filter.reviewStatus) return false;
 if (!filter.fieldId || !filter.optionId) return true;
 return fieldsForRecord(project,record,kind).some(field=>field.id===filter.fieldId&&field.options.some(option=>option.id===filter.optionId))
  && Boolean(record.fieldValues?.[filter.fieldId]?.includes(filter.optionId));
}

export function validateRecordFields(project,identities = new Set()) {
 const fields=project.recordFields||[];
 if ((project.recordFields!==undefined&&!Array.isArray(project.recordFields))||fields.length>100) throw Error('Invalid classification fields.');
 const ids=new Set(identities), names=new Set(), definitions=new Map();
 let sourceVerification=false;
 for (const field of fields) {
  const unique=field && nameIsValid(field.name) ? field.scope+'|'+key(field.name) : '';
  if (!unique||!fieldIdentity(field.id)||ids.has(field.id)||names.has(unique)||
   !own(RECORD_FIELD_SCOPES,field.scope)||!['single','multiple'].includes(field.mode)||!Array.isArray(field.options)||field.options.length>100) {
   throw Error('Invalid classification field.');
  }
  ids.add(field.id);names.add(unique);
  if(field.semantic!==undefined){
   if(field.semantic!=='source-verification'||field.scope!=='source'||field.mode!=='single'||sourceVerification)throw Error('Invalid source verification field.');
   sourceVerification=true;
  }
  const options=new Map(), optionNames=new Set();
  let verifiedOption=false;
  for (const option of field.options) {
   if (!option||typeof option.id!=='string'||!idFormat.test(option.id)||ids.has(option.id)||!nameIsValid(option.name)||
    optionNames.has(key(option.name))||typeof option.retired!=='boolean') throw Error('Invalid classification option.');
   if(option.semantic!==undefined){
    if(option.semantic!=='verified'||field.semantic!=='source-verification'||verifiedOption)throw Error('Invalid verified option.');
    verifiedOption=true;
   }
   ids.add(option.id);optionNames.add(key(option.name));options.set(option.id,option);
  }
  definitions.set(field.id,{ field,options });
 }
 for (const record of records(project)) {
  if (record.reviewStatus!==undefined&&!reviewStates.has(record.reviewStatus)) throw Error('Invalid record review status.');
  if (record.fieldValues===undefined) continue;
  if (!record.fieldValues||typeof record.fieldValues!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(record.fieldValues))) {
   throw Error('Invalid classification assignment.');
  }
  for (const [id,selected] of Object.entries(record.fieldValues)) {
   const definition=definitions.get(id);
   // Keep prior assignments dormant if a user changes the record type, so changing it back restores them.
   if (!definition||!Array.isArray(selected)||!selected.length||selected.length>100||new Set(selected).size!==selected.length||
    (definition.field.mode==='single'&&selected.length>1)||selected.some(option=>!definition.options.has(option))) throw Error('Invalid classification assignment.');
  }
 }
}
