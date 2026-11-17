import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const digest=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
export async function recordBuild(directory){
 const pkg=JSON.parse(await fs.readFile('package.json','utf8')),resources=path.join(directory,'resources');
 const changes=execFileSync('git',['diff','HEAD','--name-only'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
 // These directories are explicitly excluded by package.mjs and cannot change the artifact.
 const excludedChanges=changes.filter(file=>/^(docs|design|tests|test-results|release)\//.test(file));
 const manifest={version:pkg.version,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),trackedChanges:changes.filter(file=>!excludedChanges.includes(file)),excludedChanges,builtAt:new Date().toISOString(),platform:process.platform,arch:process.arch,appAsarSha256:await digest(path.join(resources,'app.asar'))};
 if(process.platform==='win32'){
  const binary=path.join(resources,'app.asar.unpacked','node_modules','ffmpeg-static','ffmpeg.exe');manifest.ffmpegSha256=await digest(binary);
  if(process.arch==='x64'){const expected=JSON.parse(await fs.readFile('licenses/ffmpeg-provenance.json','utf8'));if(manifest.ffmpegSha256!==expected.binarySHA256)throw Error('Bundled media renderer differs from the documented Windows binary.');}
 }
 await fs.cp('licenses',path.join(directory,'licenses'),{recursive:true});
 await fs.copyFile('THIRD_PARTY_NOTICES.md',path.join(directory,'THIRD_PARTY_NOTICES.md'));
 await fs.writeFile(path.join(resources,'build-manifest.json'),JSON.stringify(manifest,null,2));return manifest;
}
