'use strict';
// Generate the public icons and action metadata from the same catalog as the live keys.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createCanvas, Path2D} = require('@napi-rs/canvas');
const dir = path.join(__dirname, 'io.gendeck.gendock.sdPlugin');
const catalog = vm.runInNewContext(fs.readFileSync(path.join(dir, 'common.js'), 'utf8') +
  '\n;({keys, picture})', {Path2D, document:{createElement:()=>createCanvas(144,144)}});
const save = (file, data) => fs.writeFileSync(path.join(dir, file), JSON.stringify(data, null, 2)+'\n');
const Name = 'GenDock', Description = 'Home Assistant y n8n mediante webhooks locales';
const labels = {Name, Category:Name, Description};
const icon = 'icons/luces.png';
const Actions = Object.entries(catalog.keys).map(([id,[,title,,tooltip]]) => {
  const Icon = 'icons/'+id+'.png', UUID = 'io.gendeck.gendock.'+id;
  fs.writeFileSync(path.join(dir, Icon), Buffer.from(catalog.picture(id).split(',')[1], 'base64'));
  labels[UUID] = {Name:title, Tooltip:tooltip};
  return {Icon, ...labels[UUID], UUID, States:[{Image:Icon,TitleAlignment:'bottom',FontSize:'10'}],
    Controllers:id==='luces'?['Keypad','Knob']:['Keypad'],UserTitleEnabled:false,
    SupportedInMultiActions:false, PropertyInspectorPath:'settings.html'};
});
save('manifest.json', {Actions, SDKVersion:3, Author:'Gen Suite', Name, Icon:icon, CodePath:'index.html',
  Description, Category:Name, CategoryIcon:icon, Version:'0.2.1',
  OS:[{Platform:'windows', MinimumVersion:'10'}], Software:{MinimumVersion:'2.9'}});
for (const locale of ['es','en']) save(locale+'.json', labels);
