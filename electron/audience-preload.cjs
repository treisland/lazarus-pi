const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('audience',Object.freeze({
 ready:()=>ipcRenderer.send('audience:ready'),
 command:value=>{if(['next','previous','close','cutout'].includes(value))ipcRenderer.send('audience:command',value);},
 onView:fn=>ipcRenderer.on('audience:view',(_,v)=>fn(v))
}));
