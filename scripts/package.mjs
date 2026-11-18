import {recordBuild} from './build-manifest.mjs';
import fs from 'node:fs/promises';
const pkg=JSON.parse(await fs.readFile('package.json','utf8'));
import {packager} from '@electron/packager';
const result=await packager({dir:'.',out:'release',name:'True Holmes',platform:process.platform,arch:process.arch,asar:{unpack:'**/ffmpeg-static/ffmpeg.exe'},overwrite:true,prune:true,ignore:[/^\/output($|\/)/,/^\/test-results($|\/)/,/^\/tests($|\/)/,/^\/design($|\/)/,/^\/docs($|\/)/,/^\/release($|\/)/,/^\/scripts($|\/)/],executableName:'True Holmes',appVersion:pkg.version,appCopyright:'True Holmes'});
for(const directory of result)await recordBuild(directory);
console.log(result.join('\n'));
