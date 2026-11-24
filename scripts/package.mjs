import {deskAudioAssets} from './desk-audio-assets.mjs';
import {recordBuild} from './build-manifest.mjs';
import fs from 'node:fs/promises';
const pkg=JSON.parse(await fs.readFile('package.json','utf8'));
import {packager} from '@electron/packager';
await deskAudioAssets('src');
const result=await packager({dir:'.',out:'release',name:pkg.productName,icon:process.platform==='win32'?'src/lazarus-pi.ico':undefined,platform:process.platform,arch:process.arch,asar:{unpack:'**/ffmpeg-static/ffmpeg.exe'},overwrite:true,prune:true,ignore:[/^\/output($|\/)/,/^\/test-results($|\/)/,/^\/tests($|\/)/,/^\/design($|\/)/,/^\/docs($|\/)/,/^\/release($|\/)/,/^\/scripts($|\/)/],executableName:pkg.productName,appVersion:pkg.version,appCopyright:pkg.productName});
for(const directory of result)await recordBuild(directory);
console.log(result.join('\n'));
