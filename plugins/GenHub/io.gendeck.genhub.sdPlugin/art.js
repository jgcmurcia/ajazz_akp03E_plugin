'use strict';
const HubArt=(()=>{
 // Trazos propios para los nombres habituales de una instalación doméstica.
 const icons=[
 [/heimdall|homepage|dashboard|genhub/,'#60e3cb','M7 7H26V26H7ZM38 7H57V26H38ZM7 38H26V57H7ZM38 38H57V57H38Z'],
 [/homeassistant|domotica|^casa$/,'#6ccaff','M5 30L32 6L59 30M12 25V55H52V25M32 54V35M23 27L32 35L41 27M20 24a3 3 0 1 0 6 0a3 3 0 1 0-6 0M38 24a3 3 0 1 0 6 0a3 3 0 1 0-6 0'],
 [/portainer|docker|contenedores/,'#62dffa','M6 17L32 5L58 17L32 30ZM6 17V46L32 59L58 46V17M32 30V59M19 11L45 24V36'],
 [/jellyfin|plex|emby|cine|peliculas/,'#c6a0ff','M26 9Q32 0 38 9L58 47Q62 55 53 55H11Q2 55 6 47ZM28 27L41 36L28 44Z'],
 [/immich|photo|fotos/,'#ff9b8e','M31 6A26 26 0 1 1 30 6ZM23 19H54M39 19L55 44M47 32L32 58M39 45H10M24 45L9 20M16 32L31 6'],
 [/n8n|automatiza/,'#ff859a','M17 32H27L35 16H45M27 32L35 48H45M5 32a6 6 0 1 0 12 0a6 6 0 1 0-12 0M45 16a6 6 0 1 0 12 0a6 6 0 1 0-12 0M45 48a6 6 0 1 0 12 0a6 6 0 1 0-12 0'],
 [/navidrome|music|spotify/,'#79e5b3','M22 48V14L51 7V42M22 25L51 18M6 49a8 7 0 1 0 16 0a8 7 0 1 0-16 0M35 43a8 7 0 1 0 16 0a8 7 0 1 0-16 0'],
 [/tv|video|multimedia/,'#b3ed79','M6 10H58V47H6ZM23 56H41M27 21L39 29L27 37Z'],
 [/vaultwarden|bitwarden|authentik|password|claves/,'#8baeff','M32 5L55 13V29Q55 48 32 59Q9 48 9 29V13ZM32 35V41M26 28a6 6 0 1 0 12 0a6 6 0 1 0-12 0'],
 [/romm|retro|juegos|gaming/,'#f9b979','M23 16H41Q51 16 54 28L59 46Q59 57 49 52L41 43H23L15 52Q5 57 5 46L10 28Q13 16 23 16ZM16 30H28M22 24V36M40 33h.8M46 27h.8'],
 [/freshrss|noticias|^rss/,'#ffba67','M10 10Q54 10 54 54M10 27Q37 27 37 54M10 49a5 5 0 1 0 10 0a5 5 0 1 0-10 0'],
 [/nextcloud|nube|backup/,'#86cdff','M18 50H48C63 50 64 28 49 26C46 6 17 5 15 27C1 30 2 50 18 50ZM23 32L32 23L41 32M32 24V41'],
 [/pulse|uptime|netdata|monitor|glances|estado/,'#79e5b3','M4 35H16L25 13L36 51L44 25L49 35H60'],
 [/speed|librespeed|velocidad/,'#79d9ff','M9 49A27 27 0 1 1 55 49M32 38L46 21M28 40a4 4 0 1 0 8 0a4 4 0 1 0-8 0M20 50H44'],
 [/pihole|dns|nginx|proxy|redlocal|watchyourlan|router|npm/,'#acdc87','M24 5H40V20H24ZM5 43H21V58H5ZM43 43H59V58H43ZM32 20V32M13 43V32H51V43'],
 [/scrutiny|discos|storage|smart|raid/,'#ffbd73','M6 38L14 10H50L58 38V54H6ZM6 36H58M15 45H17M26 45H28'],
 [/torrent|transmission|descarga|jackett/,'#ffab80','M32 6V40M17 26L32 41L47 26M8 41V55H56V41'],
 [/matrix|element|gotify|chat|telegram/,'#6ddfc2','M8 10H56V45H29L15 56V45H8ZM20 25H44M20 34H33'],
 [/linkwarden|marcadores|links/,'#bea6ff','M15 7H49V57L32 44L15 57Z'],
 [/filebrowser|archivos|carpeta/,'#ffd77c','M5 53V12H25L32 20H59V53ZM5 28H59'],
 [/herramientas|ittools|omnitools/,'#91ceff','M55 25A16 16 0 0 1 35 32L15 54Q7 60 5 49L26 27A16 16 0 0 1 45 7L34 18L45 29L56 18Z'],
 [/./,'#9cc8ff','M32 5A27 27 0 1 1 31.9 5ZM5 32H59M32 5C15 16 15 48 32 59C49 48 49 16 32 5Z']
 ];
 const aliases={homeassistant:'HA',nginxproxymanager:'NPM',speedtesttracker:'Speedtest'};
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
 function paint(c,view){
   const {row,second,position=1,total=1,armed=false,direct=false,missing=false}=view;
   c.width=c.height=144;
   const g=c.getContext('2d'),full=missing?'Ajustar':row.name,id=norm(full);
   const [,base,shape]=icons.find(([re])=>re.test(id||'x'));
   const hue=missing?'#ffad78':base;
   const bg=g.createLinearGradient(0,0,144,144);bg.addColorStop(0,'#1a2636');bg.addColorStop(1,'#0b111e');
   g.fillStyle=bg;g.fillRect(0,0,144,144);
   const halo=g.createRadialGradient(72,49,1,72,49,86);halo.addColorStop(0,hue+'21');halo.addColorStop(1,hue+'00');
   g.fillStyle=halo;g.fillRect(0,0,144,144);
   function label(value,x,y,w,font,col,align='center'){
     g.font='bold '+font+'px "Segoe UI","DejaVu Sans",Arial,sans-serif';g.textAlign=align;g.fillStyle=col;
     g.fillText(value,x,y,w);
   }
   function stroke(d,x,y,scale,weight,color){
     g.save();g.translate(x,y);g.scale(scale,scale);
     g.lineWidth=weight;g.lineJoin=g.lineCap='round';g.strokeStyle=color;g.stroke(new Path2D(d));g.restore();
   }
   const name=aliases[id]||full;
   const text=name.length>17?name.slice(0,16)+'…':name;
   if(!direct&&!armed){
     const n=String(position).padStart(2,'0')+' / '+String(total).padStart(2,'0');
     label(n,134,19,66,15,'#c7d7e9','right');
     if(row.fav||row.panel)label(row.panel?'⌂':'★',10,20,20,19,hue,'left');
     else stroke('M2 5H14M2 10H14M2 15H14',10,3,1,2.4,hue);
   }
   const large=direct&&!second&&!armed;
   const size=large?1.18:(direct||armed)?1.04:.99;
   stroke(shape,72-32*size,large?15:(direct||armed)?9:26,size,4.7,hue);
   label(text,72,large?123:(direct||armed)?102:118,132,text.length>8?22:25,'#f7faff');
   if(armed||second){
     g.fillStyle=hue;g.fillRect(0,armed?116:111,144,33);
     if(armed)label('ABRIR',72,137,123,17,'#081522');
     else{
       stroke('M2 2V11H14M10 6L15 11L10 16',10,118,1,2.6,'#081522');
       label(aliases[norm(second.name)]||second.name,82,134,102,18,'#081522');
     }
   }else if(!direct){
     const count=Math.min(total,12),width=124/count,active=Math.floor((position-1)*count/total);
     for(let i=0;i<count;i++){g.fillStyle=i===active?hue:'#435369';g.fillRect(10+i*width,130,width-2,5)}
   }
   return c;
 }
 return {paint};
})();
if(typeof module!=='undefined')module.exports=HubArt;
