export const libraryIcons = {
 note:'Document note memo', quote:'Quotation excerpt statement', question:'Question lead unknown',
 person:'Person witness contact', event:'Event date calendar', source:'Source document link',
 image:'Photo image picture', audio:'Audio sound microphone recording', folder:'Folder case file',
 board:'Board layout grid', notebook:'Notebook journal', clock:'Time clock', tag:'Tag label',
 relationships:'Relationship network', pin:'Pin location map', search:'Search find inspect'
};
export const validLibraryIcon = name => typeof name==='string'&&Object.hasOwn(libraryIcons,name);

export function evidenceCategories(project){return project.evidenceCategories||[];}
export function categoryFor(project,record){return evidenceCategories(project).find(category=>category.id===record.attributes?.categoryId);}
export function validateEvidenceOrganization(project){
 const categories=project.evidenceCategories||[];
 if(!Array.isArray(categories)||categories.length>100)throw Error('Invalid evidence categories.');
 const ids=new Set(),names=new Set();
 for(const category of categories){
  if(!category||typeof category.id!=='string'||!/^[\w-]{1,200}$/.test(category.id)||
     typeof category.title!=='string'||!category.title.trim()||category.title.length>80||
     ids.has(category.id)||names.has(category.title.trim().toLowerCase())||
     category.icon!==undefined&&!validLibraryIcon(category.icon))throw Error('Invalid evidence category.');
  ids.add(category.id);names.add(category.title.trim().toLowerCase());
 }
 for(const item of project.evidence){
  const {categoryId,icon}=item.attributes||{};
  if(categoryId!==undefined&&!ids.has(categoryId))throw Error('Evidence category is unavailable.');
  if(icon!==undefined&&!validLibraryIcon(icon))throw Error('Invalid evidence icon.');
 }
}
