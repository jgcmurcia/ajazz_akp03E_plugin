'use strict';
const fields = [
  ['speaker','Reproductor para el modo descanso','media_player',''],
  ['robot','Robot aspirador','vacuum',''],
  ['plug','Enchufe o interruptor','switch',''],
  ['media','Reproductor multimedia','media_player',''],
  ['light','Luz o grupo de luces','light',''],
  ['notice','Acción de aviso al móvil','notify',''],
  ['ups','Estado del SAI','sensor',''],
  ['load','Carga del SAI','sensor',''],
  ['battery','Tensión de la batería','sensor','']
];
function generate(site,secret,f) {
  const base=localBase(site);
  if (!base) throw Error('Revisa la dirección local de Home Assistant. Usa solo http(s)://IP:puerto o un nombre .local, sin rutas.');
  if (!/^gendock_[a-f0-9]{48}$/.test(secret)) throw Error('El identificador debe ser el del configurador. Si reutilizas uno, copia solo lo que sigue a /api/webhook/.');
  for (const [id,label,domain] of fields) {
    if (f[id] && (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(f[id]) || !f[id].startsWith(domain+'.') || f[id]===domain+'.all'))
      throw Error(`${label} debe empezar por ${domain}. y contener un solo identificador válido.`);
  }
  const options=[];
  const branch=(cmd,body,cond='')=>options.push(`      - conditions: "{{ orden == '${cmd}'${cond} }}"
        sequence:
${body}`);
  const target=(action,id)=>`          - action: ${action}
            target:
              entity_id: ${id}`;
  branch('prueba',`          - action: persistent_notification.create
            data:
              title: GenDock
              message: "La orden de prueba del AJAZZ ha llegado a Home Assistant."
              notification_id: gendock_prueba`);
  const quiet=[];
  if (f.speaker) quiet.push(`          - if:
              - condition: template
                value_template: "{{ states('${f.speaker}') not in ['unknown','unavailable','off'] and (state_attr('${f.speaker}', 'volume_level') | float(0)) > 0.05 }}"
            then:
              - action: media_player.volume_set
                continue_on_error: true
                target:
                  entity_id: ${f.speaker}
                data:
                  volume_level: 0.05`);
  if (f.robot) quiet.push(`          - if:
              - condition: state
                entity_id: ${f.robot}
                state: cleaning
            then:
              - action: vacuum.pause
                target:
                  entity_id: ${f.robot}`);
  if (quiet.length) branch('descanso',quiet.join('\n'));
  if (f.plug) branch('enchufe',target('switch.toggle',f.plug));
  if (f.robot) branch('base',target('vacuum.return_to_base',f.robot),` and states('${f.robot}') not in ['docked','returning','unknown','unavailable']`);
  if (f.media) branch('media',target('media_player.media_play_pause',f.media));
  const report=[];
  for (const [id,caption] of [['ups','Estado'],['load','Carga'],['battery','Batería']]) {
    const sensor=f[id];
    if(sensor) report.push(`${caption}: {{ (states('${sensor}') ~ ' ' ~ (state_attr('${sensor}', 'unit_of_measurement') or '')) | trim if has_value('${sensor}') else 'sin datos' }}`);
  }
  if (f.notice && report.length) branch('sai',`          - action: ${f.notice}
            data:
              title: "GenDock · SAI"
              message: >-
                ${report.join(' · ')}`);
  if (f.light) {
    branch('luces',target('light.toggle',f.light));
    options.push(`      - conditions: "{{ orden in ['subir1','subir2','subir3','subir4','bajar1','bajar2','bajar3','bajar4'] }}"
        sequence:
${target('light.turn_on',f.light)}
            data:
              brightness_step_pct: "{{ (orden[-1] | int(0)) * (5 if orden[:5] == 'subir' else -5) }}"`);
  }
  const yaml=`alias: "GenDock · Mandos del AJAZZ"
description: "Órdenes locales de las teclas y el regulador de luz."
triggers:
  - trigger: webhook
    webhook_id: ${secret}
    allowed_methods:
      - POST
    local_only: true
conditions: []
actions:
  - variables:
      orden: "{{ trigger.data.get('cmd', '') if trigger.data is defined and trigger.data else '' }}"
  - choose:
${options.join('\n')}
mode: queued
max: 8
`;
  return {url:base+'/api/webhook/'+secret, yaml, enabled:options.filter(x=>x.includes("orden ==")).map(x=>x.split("'")[1])};
}
