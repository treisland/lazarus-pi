import {youtubeId} from './media-viewer.mjs';

export const youtubeFallbackTitle='YouTube video';

export function linkSourceTitle(url){
 return youtubeId(url)?youtubeFallbackTitle:url.slice(0,200);
}

export function isYouTubePlaceholder(source,title=source?.title){
 const id=youtubeId(source?.url);
 return !!id&&(title===youtubeFallbackTitle||youtubeId(title)===id);
}
