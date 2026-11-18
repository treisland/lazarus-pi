import {test} from 'node:test';
import assert from 'node:assert/strict';
import {youtubeId,viewerKind} from '../src/media-viewer.mjs';
test('YouTube URLs are parsed without trusting arbitrary hosts or embed parameters',()=>{
 for(const url of ['https://youtu.be/abcdefghijk?t=5','https://www.youtube.com/watch?v=abcdefghijk','https://m.youtube.com/shorts/abcdefghijk','https://youtube.com/live/abcdefghijk','https://www.youtube-nocookie.com/embed/abcdefghijk'])assert.equal(youtubeId(url),'abcdefghijk');
 for(const url of ['javascript:alert(1)','https://youtube.com.evil.test/watch?v=abcdefghijk','https://youtube.com@evil.test/watch?v=abcdefghijk','https://youtube.com/watch?v=bad','file:///abcdefghijk','https://youtu.be/a%22b'])assert.equal(youtubeId(url),null);
});
test('Only available local media and supported YouTube references enter the viewer',()=>{
 assert.equal(viewerKind({kind:'image',asset:'assets/image.png'}),'image');assert.equal(viewerKind({kind:'video',linked:true}),'video');assert.equal(viewerKind({kind:'reference',url:'https://youtu.be/abcdefghijk'}),'youtube');assert.equal(viewerKind({kind:'image'}),null);assert.equal(viewerKind({kind:'audio',asset:'assets/a.wav'}),null);
});
