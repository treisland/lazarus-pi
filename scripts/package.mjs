import {packager} from '@electron/packager';
const result=await packager({dir:'.',out:'release',name:'True Holmes',platform:process.platform,arch:process.arch,asar:{unpack:'**/ffmpeg-static/ffmpeg.exe'},overwrite:true,prune:true,ignore:[/^\/test-results($|\/)/,/^\/tests($|\/)/,/^\/design($|\/)/,/^\/docs($|\/)/,/^\/release($|\/)/,/^\/scripts($|\/)/],executableName:'True Holmes',appVersion:'1.0.0-alpha.1',appCopyright:'True Holmes'});
console.log(result.join('\n'));
