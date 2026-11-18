import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createDemo} from '../electron/sample-project.mjs';
export {createDemo,illustration,demoPDF} from '../electron/sample-project.mjs';
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){const args=process.argv.slice(2),at=args.indexOf('--output');if(at>=0&&!args[at+1])throw Error('Provide a new folder after --output.');const result=await createDemo({output:at>=0?args[at+1]:undefined,bundle:args.includes('--bundle')});console.log('Demo project: '+result.dir);if(result.bundlePath)console.log('Private research bundle: '+result.bundlePath);}
