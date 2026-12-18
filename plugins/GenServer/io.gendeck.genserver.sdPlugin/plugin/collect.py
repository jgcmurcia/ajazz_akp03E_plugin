"""Read-only, one-shot Linux metrics. Standard library only, no listening socket."""
import datetime as dt
import http.client
import json
import re
import shutil
import subprocess
import time
from pathlib import Path


def optional(fn, *args):
    try:
        return fn(*args)
    except (OSError, ValueError, IndexError, KeyError, TypeError, ArithmeticError,
            subprocess.SubprocessError, http.client.HTTPException, AttributeError):
        return None


def read(name):
    return Path(name).read_text().strip()


def command(program, *args):
    binary = shutil.which(program, path='/usr/bin:/usr/sbin:/bin:/sbin:/usr/local/bin')
    if not binary:
        return None
    return subprocess.run([binary, *args], check=True, timeout=2, stdin=subprocess.DEVNULL,
                          capture_output=True, text=True).stdout.strip()


def stats():
    fields = [int(x) for x in read('/proc/stat').splitlines()[0].split()[1:9]]
    return sum(fields), fields[3] + fields[4]


def network(interface):
    result = {}
    for line in read('/proc/net/dev').splitlines()[2:]:
        device, numbers = line.split(':', 1)
        device = device.strip()
        if interface and device != interface:
            continue
        if not interface and not Path('/sys/class/net', device, 'device').exists():
            continue
        fields = numbers.split()
        result[device] = (int(fields[0]), int(fields[8]))
    return result


def ram():
    values = {row.split(':')[0]: int(row.split()[1]) for row in read('/proc/meminfo').splitlines() if row.startswith(('MemTotal:', 'MemAvailable:'))}
    return round(100 * (1 - values['MemAvailable'] / values['MemTotal']))


def temperature():
    values = []
    for chip in Path('/sys/class/hwmon').glob('hwmon*'):
        if optional(read, chip / 'name') in ('k10temp', 'zenpower', 'coretemp', 'cpu_thermal'):
            for path in chip.glob('temp*_input'):
                val = optional(lambda: int(read(path)) / 1000)
                if val and 0 < val < 150:
                    values.append(val)
    return round(max(values)) if values else None


def docker():
    text = command('docker', 'ps', '-a', '--format', '{{.State}}|{{.Status}}')
    if text is None:
        return None
    rows = text.splitlines()
    active = sum(row.startswith('running|') for row in rows)
    faults = sum('(unhealthy)' in row or row.split('|')[0] in ('restarting', 'dead') for row in rows)
    return dict(up=active, other=len(rows)-active, errors=faults)


def raid():
    dirs = list(Path('/sys/block').glob('md*/md/degraded'))
    return sum(int(read(f)) for f in dirs) if dirs else None


def volume(where):
    here = Path(where)
    if not here.is_absolute() or not here.is_mount():
        return None
    total, used, free = shutil.disk_usage(here)
    return dict(gb=round(free / 2**30, 1), pct=round(100 * free / total, 2))


def parse_smart(obj):
    states = []
    missing = 0
    if obj.get('success') is False:
        return None
    for entry in obj['data']['summary'].values():
        device = entry.get('device') or {}
        if device.get('archived') or device.get('smart_support') is False:
            continue
        stamp = (entry.get('smart') or {}).get('collector_date')
        parsed = optional(lambda: dt.datetime.fromisoformat(stamp.replace('Z', '+00:00')).timestamp())
        status = device.get('device_status')
        if not parsed or not -60 <= time.time()-parsed <= 48*3600 or type(status) is not int or status < 0:
            missing += 1
        else:
            states.append(status)
    return dict(failed=sum(x > 0 for x in states), valid=len(states), missing=missing) if states or missing else None


def smart(port):
    if type(port) is not int or not 1 <= port <= 65535:
        return None
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=2)
    try:
        connection.request('GET', '/api/summary')
        response = connection.getresponse()
        if response.status == 200:
            return parse_smart(json.loads(response.read(4*1024*1024)))
    finally:
        connection.close()


def ups(name):
    if name is None:
        name = (command('upsc', '-l', 'localhost') or '').splitlines()[0]
    if not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]{0,59}', name):
        return None
    output = command('upsc', name+'@localhost')
    if not output:
        return None
    info = dict(line.split(': ', 1) for line in output.splitlines() if ': ' in line)
    flags = info.get('ups.status', '').split()
    state = next((v for v in ['LB', 'OB', 'OFF', 'OL'] if v in flags), None)
    def percent(key):
        n = optional(float, info.get(key))
        return round(n) if n is not None and 0 <= n <= 100 else None
    result = dict(state=state, battery=percent('battery.charge'), load=percent('ups.load'))
    # Some devices report pack voltage only. It is not a state-of-charge estimate.
    voltage = optional(float, info.get('battery.voltage'))
    if result['battery'] is None and voltage is not None and 0 < voltage < 1000:
        result['voltage'] = round(voltage, 1)
    return result


def collect():
    file = Path.home()/'.config/gensuite/server.json'
    conf = json.loads(read(file)) if file.exists() else {}
    first = stats()
    rx = network(conf.get('interface'))
    start = time.monotonic()
    time.sleep(.65)
    last = stats()
    tx = network(conf.get('interface'))
    elapsed = time.monotonic() - start
    cpu = round(100*(1-(last[1]-first[1])/max(1,last[0]-first[0])))
    def rate(index):
        rates = [tx[k][index]-rx[k][index] for k in rx.keys() & tx.keys() if tx[k][index] >= rx[k][index]]
        return round(sum(rates)*8/elapsed/1e6, 2) if rates else None
    data = dict(schema=1, hours=optional(lambda: round(float(read('/proc/uptime').split()[0]) / 3600, 1)), cpu=max(0,min(100,cpu)), ram=optional(ram), temp=optional(temperature),
                disks=[optional(volume, p) for p in conf.get('mounts', ['/'])[:3]],
                raid=optional(raid), rx=rate(0), tx=rate(1),
                docker=optional(docker) if conf.get('docker', True) else None,
                ups=optional(ups, conf.get('ups')), smart=optional(smart, conf.get('scrutinyPort')))
    return data


if __name__ == '__main__':
    print(json.dumps(collect(),allow_nan=False,separators=(',',':')))
