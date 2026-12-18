from unittest.mock import patch
from pathlib import Path
import datetime, importlib.util
spec=importlib.util.spec_from_file_location('sensor',next(Path('plugins/GenServer').glob('io*/plugin/collect.py')))
s=importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)
stamp=datetime.datetime.now(datetime.timezone.utc).isoformat()
sample={'device':{'device_status':2},'smart':{'collector_date':stamp}}
def state(sample):
    return s.parse_smart({'data':{'summary':{'a':sample}}})
assert state(sample)['failed']==1
sample['smart']['collector_date']='2020-01-01T00:00:00Z'
assert state(sample)['missing']==1
with patch.object(s,'command',return_value='running|Up 3 days\nexited|Exited\ndead|dead\nrunning|Up (unhealthy)'):
    assert s.docker()==dict(up=2,other=2,errors=2)
with patch.object(s,'command',return_value='ups.status: OB LB\nbattery.charge: 9\nups.load: 31'):
    assert s.ups('test')==dict(state='LB',battery=9,load=31)
with patch.object(s,'command',return_value='ups.status: OL\nbattery.voltage: 25.6\nups.load: 18'):
    assert s.ups('test')==dict(state='OL',battery=None,voltage=25.6,load=18)
    assert s.ups('-x') is None
assert s.ups('!bad') is None
assert s.volume('/this-path-does-not-exist') is None
print('PASS SMART freshness, Docker statuses, UPS flags and missing mount')
