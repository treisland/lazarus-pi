const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto');
function folderName(value){if(typeof value!=='string')throw Error('Enter an investigation folder name.');const name=value.trim();if(!name||name.length>120||/[<>:"/\\|?*\x00-\x1f]/.test(name)||/[. ]$/.test(name)||['.','..'].includes(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('Choose a valid folder name without slashes or reserved characters.');return name;}
function suggestedName(value){const name=String(value||'Investigation').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/g,'').slice(0,110);try{return folderName(name);}catch{return 'Investigation';}}
class ProjectLocations{
 constructor(){this.grants=new Map();}
 grant(parent){if(!path.isAbsolute(parent))throw Error('Choose a folder.');const token=crypto.randomUUID();if(this.grants.size>=30)this.grants.delete(this.grants.keys().next().value);this.grants.set(token,path.resolve(parent));return {token,parent:path.resolve(parent)};}
 target(token,name){const parent=this.grants.get(token);if(!parent)throw Error('Choose the save location again.');return path.join(parent,folderName(name));}
 async create(token,name){const target=this.target(token,name),parent=path.dirname(target);if(!(await fs.stat(parent)).isDirectory())throw Error('The save location is unavailable.');try{await fs.mkdir(target);}catch(e){if(e.code==='EEXIST')throw Error('That folder already exists. Choose another name or open the existing investigation.');throw e;}return target;}
}
module.exports={ProjectLocations,folderName,suggestedName};
