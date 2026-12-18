#!/usr/bin/env bash
# Optional Linux integration test. Isolated keys and client configuration, no TCP listener.
cd "$(dirname "$0")/.." || exit 1
set -eu
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
umask 077
export TEMP_LAB=$work
ssh-keygen -q -t ed25519 -N '' -f "$work/host"
ssh-keygen -q -t ed25519 -N '' -f "$work/identity"
echo "suite-lab $(cat "$work/host.pub")" > "$work/known_hosts"
cat > "$work/sshd" <<CONFIG
HostKey $work/host
PidFile $work/sshd.pid
AuthorizedKeysFile $work/identity.pub
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitRootLogin no
AllowUsers $(id -un)
DisableForwarding yes
PermitTTY no
UsePAM no
ForceCommand env HOME=$work python3 -I -
CONFIG
cat > "$work/client" <<CONFIG
Host suite-lab
  User $(id -un)
  IdentityFile $work/identity
  IdentitiesOnly yes
  HostName suite-lab
  UserKnownHostsFile $work/known_hosts
  GlobalKnownHostsFile /dev/null
  ProxyCommand /usr/sbin/sshd -i -f $work/sshd -E $work/log
CONFIG
mkdir -p "$work/.config/gensuite"
echo '{"interface":"lo","docker":false,"ups":"","mounts":["/","/example-missing"]}' > "$work/.config/gensuite/server.json"
node - <<'NODE'
const model=require('./plugins/GenServer/io.gendeck.genserver.sdPlugin/plugin/model');
const {spawn}=require('node:child_process'),assert=require('node:assert/strict');
const run=(bin,args,opts)=>spawn(bin,['-F',process.env.TEMP_LAB+'/client',...args],{...opts,stdio:['pipe','pipe','inherit']});
model.sample('suite-lab',undefined,run).then(d=>{
  assert.ok(d.cpu>=0&&d.cpu<=100&&d.ram>=0&&d.disks[0].gb>=0&&d.disks[1]===null);
  for(let i=0;i<6;i++)assert.equal(model.view(d,i).rows.length,3);
  assert.equal(d.ups,null);
  console.log('PASS OpenSSH via stdio, strict pinned key, live Linux collector, 6 views, no TCP listener');
}).catch(err=>{console.error(err);process.exitCode=1});
NODE
