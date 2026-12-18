'use strict';
let link,device;
function connectElgatoStreamDeckSocket(port,uuid,event){
 device?.close();link?.ws.close();
 const canvas=document.createElement('canvas');
 const instance=device=controller(Hub,uuid,m=>link?.send(m),v=>HubArt.paint(canvas,v).toDataURL('image/png'));
 link=Hub.socket(port,uuid,event,m=>instance.receive(m),send=>send({event:'getGlobalSettings',context:uuid}),()=>instance.close());
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
