import {validLibraryIcon} from './evidence-organization.mjs';
export const coverColors = ['#dac395', '#507b76', '#687f9c', '#9e6c69', '#797d52'];
export const coverLayouts = ['Photo stack', 'Clippings', 'Single image'];
export const defaultCover = () => ({color:coverColors[0], layout:coverLayouts[0], note:'', layers:[]});
export const coverImage = value => typeof value === 'string' && value.length <= 130000 &&
 /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
export function validCover(value) {
 return !!value && coverColors.includes(value.color) && coverLayouts.includes(value.layout) &&
  (value.icon===undefined||validLibraryIcon(value.icon)) &&
  typeof value.note === 'string' && value.note.length <= 100 &&
  Array.isArray(value.layers) && value.layers.length <= 3 &&
  value.layers.every(layer => layer && coverImage(layer.image) &&
   typeof layer.title === 'string' && layer.title.length <= 200 &&
   Number.isFinite(layer.crop) && layer.crop >= 1 && layer.crop <= 2 &&
   (layer.fit===undefined||['fit','fill'].includes(layer.fit)) &&
   ['panX','panY'].every(key=>layer[key]===undefined||
    Number.isFinite(layer[key])&&layer[key]>=0&&layer[key]<=1)) &&
  typeof value.preview === 'string' && value.preview.length <= 300000 &&
  /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.preview);
}

export function coverFrames(layout,count){
 if(count===1||layout==='Single image')return [[240,137,372,194,0]];
 return layout==='Clippings'?
  [[145,122,222,155,-.04],[340,121,200,147,.05],[250,182,205,120,-.03]]:
  [[146,126,224,155,-.09],[312,116,210,148,.10],[326,178,192,120,-.04]];
}

export function coverImageRect(layer,imageWidth,imageHeight,width,height){
 const scale=Math[layer.fit==='fit'?'min':'max'](width/imageWidth,height/imageHeight)*layer.crop;
 const w=imageWidth*scale,h=imageHeight*scale;
 return {
  x:(width-w)*(w>width?(layer.panX??.5):.5),
  y:(height-h)*(h>height?(layer.panY??.5):.5),
  width:w,height:h
 };
}
