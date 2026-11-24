import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';

const root=process.cwd(),pkg=JSON.parse(await fs.readFile('package.json','utf8'));
const output=path.join(root,'release',pkg.productName+'-'+process.platform+'-'+process.arch);
const executable=process.env.TH_PACKAGED_EXE||path.join(output,process.platform==='win32'?pkg.productName+'.exe':process.platform==='darwin'?pkg.productName+'.app/Contents/MacOS/'+pkg.productName:pkg.productName);
await fs.access(executable).catch(()=>{throw Error('Build the portable application first with npm run package. Missing: '+executable);});
const resources=path.join(path.dirname(executable),'resources');
const manifest=JSON.parse(await fs.readFile(path.join(resources,'build-manifest.json'),'utf8'));
const asarHash=createHash('sha256').update(await fs.readFile(path.join(resources,'app.asar'))).digest('hex');
if(asarHash!==manifest.appAsarSha256||manifest.version!==pkg.version||manifest.trackedChanges.length)throw Error('Package hash/version/source state is inconsistent. Commit changes and rebuild.');
const sourceChanges=execFileSync('git',['diff',manifest.sourceCommit,'HEAD','--name-only','--','src','electron','scripts','licenses','package.json','package-lock.json'],{encoding:'utf8'}).trim();
if(sourceChanges)throw Error('Application source changed since this package was built. Rebuild before verification.');
const suites=['desk-audio-desktop.test.mjs','workspace-layout-app.test.mjs','person-evidence-app.test.mjs','evidence-lifecycle-app.test.mjs','entity-images-app.test.mjs','research-workspaces-app.test.mjs','app.test.mjs','card-menu.test.mjs','foundations.test.mjs','media-regressions.test.mjs','tags-ui.test.mjs','card-tags-app.test.mjs','record-fields-app.test.mjs','connectors-app.test.mjs','connection-interaction-app.test.mjs','research-watches-app.test.mjs','audio-ui.test.mjs','people-app.test.mjs','presentation-app.test.mjs','large-board.test.mjs','demo-app.test.mjs','ranked-board-app.test.mjs','audio-regressions.test.mjs','navigation-hardening-app.test.mjs','case-desk-app.test.mjs','media-viewer-app.test.mjs','board-intake-app.test.mjs','notes-workspace-app.test.mjs','research-panels-app.test.mjs','dossier-app.test.mjs','source-library-app.test.mjs','person-statements-app.test.mjs','connection-editing-app.test.mjs','connection-workbench-app.test.mjs','board-actions-app.test.mjs','media-fit-app.test.mjs','card-appearance-app.test.mjs','title-editing-app.test.mjs','case-desk-clarity-app.test.mjs','workspace-appearance-app.test.mjs','board-reuse-app.test.mjs','gumshoe-app.test.mjs','gumshoe-jobs-app.test.mjs','gumshoe-job-trust-app.test.mjs','research-hub-app.test.mjs','research-watson-app.test.mjs','watson-source-extraction-app.test.mjs','watson-chat-history-app.test.mjs','watson-briefing-download-app.test.mjs','watson-blocked-drafts-app.test.mjs','card-attachments-app.test.mjs','watson-context-pill-app.test.mjs','watson-context-delivery-app.test.mjs','watson-background-draft-app.test.mjs'];
// Later waves add their actual suite here; absence is recorded rather than counted as passing.
const report={build:manifest,appAsarSha256:asarHash,version:pkg.version,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),executable,executableSha256:createHash('sha256').update(await fs.readFile(executable)).digest('hex'),startedAt:new Date().toISOString(),suites:[],missingSuites:[]};
await fs.mkdir('test-results',{recursive:true});
for(const suite of suites){const file=path.join(root,'tests',suite);try{await fs.access(file);}catch{report.missingSuites.push(suite);continue;}
 console.log('\nPACKAGED '+suite);const start=Date.now();const code=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[file],{cwd:root,env:{...process.env,TH_PACKAGED_EXE:executable},stdio:'inherit',windowsHide:true});let timeout=false;const timer=setTimeout(()=>{timeout=true;child.kill();},180000);child.on('error',reject);child.on('exit',code=>{clearTimeout(timer);resolve(timeout?124:code??1);});});report.suites.push({suite,exitCode:code,durationMs:Date.now()-start});
 if(code!==0){report.finishedAt=new Date().toISOString();await fs.writeFile('test-results/packaged-verification.json',JSON.stringify(report,null,2));process.exit(code);}
}
report.finishedAt=new Date().toISOString();await fs.writeFile('test-results/packaged-verification.json',JSON.stringify(report,null,2));
if(report.missingSuites.length){console.error('Packaged verification incomplete; missing suites: '+report.missingSuites.join(', '));process.exitCode=1;}else console.log('PASS all '+report.suites.length+' packaged suites for '+report.commit);
