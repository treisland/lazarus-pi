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
   Number.isFinite(layer.crop) && layer.crop >= 1 && layer.crop <= 2) &&
  typeof value.preview === 'string' && value.preview.length <= 300000 &&
  /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.preview);
}
