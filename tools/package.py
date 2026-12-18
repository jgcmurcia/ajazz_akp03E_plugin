"""Build installable archives only from the public source tree."""
from pathlib import Path
import hashlib,io,json,os,re,zipfile
from PIL import Image
from lxml import html
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
out=Path('dist')
out.mkdir(exist_ok=True)
def write(z,name,data):
    zi=zipfile.ZipInfo(name,(2026,1,1,0,0,0))
    zi.external_attr=0o100644<<16
    z.writestr(zi,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
def hashfile(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()+'  '+path.name+'\n'
def verify(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert not z.testzip()
        for name in z.namelist():
            assert not name.startswith('/') and '..' not in name.split('/')
            if name.endswith('.sdPlugin'):verify(z.read(name))
            if name.endswith('.png'):Image.open(io.BytesIO(z.read(name))).verify()
            if name.endswith('.json'):json.loads(z.read(name))
def permitted(rel, name):
    """Do not sweep local JSON, credentials, profiles or extra executables into a build."""
    if rel in {'manifest.json','es.json','en.json','index.html','settings.html',
               'settings.js','panel.js','common.js','main.js','art.js','hub.js','engine.js'}:
        return True
    if re.fullmatch(r'icons/[A-Za-z0-9_-]+[.]png', rel):
        return True
    if rel.startswith('plugin/vendor/'):
        source = Path('shared')/rel[len('plugin/'):]
        return source.is_file() and source.name in {'LICENSE','package.json','index.js',
            'buffer-util.js','constants.js','event-target.js','extension.js','limiter.js',
            'permessage-deflate.js','receiver.js','sender.js','stream.js','subprotocol.js',
            'validation.js','websocket-server.js','websocket.js'}
    return rel in {'plugin/'+name+'Core.exe','plugin/DejaVu.txt','plugin/font.bin',
        'plugin/font.json','plugin/tiles.bin','plugin/tiles.json','plugin/actions.json',
        'plugin/bridge.js','plugin/calendar.js','plugin/collect.py','plugin/display.js',
        'plugin/draw.js','plugin/index.js','plugin/logic.js','plugin/model.js',
        'plugin/runtime.js','plugin/sampler.js'}

packages=[]
ids=set()
for folder in sorted(Path('plugins').glob('*/io*.sdPlugin')):
    m=json.loads((folder/'manifest.json').read_text())
    assert m['Version']=='0.2.1' and (folder/m.get('CodePathWin',m.get('CodePath'))).exists()
    for a in m['Actions']:
        assert a['UUID'].startswith(folder.stem+'.') and a['UUID'] not in ids
        ids.add(a['UUID'])
        for src in [m['Icon'],m['CategoryIcon'],a['Icon']]+[s['Image'] for s in a['States']]:
            assert Image.open(folder/src).size==(144,144)
        if 'PropertyInspectorPath' in a:assert (folder/a['PropertyInspectorPath']).is_file()
    if 'Nodejs' in m:
        assert (folder/'plugin/vendor/ws/LICENSE').is_file()
    if m['Name'] in ['GenAudio','GenPC','GenMonitor']:
        assert (folder/'plugin'/(m['Name']+'Core.exe')).read_bytes().startswith(b'MZ')
    if m['Name'] in ['GenServer','GenMarkets']:
        for file in ['runtime.js','draw.js','font.bin','font.json','panel.js']:
            assert ((folder if file=='panel.js' else folder/'plugin')/file).read_bytes()==(Path('shared')/file).read_bytes()
    for page in folder.glob('*.html'):
        for script in html.fromstring(page.read_text()).xpath('//script/@src'):assert (folder/script).is_file()
    path=out/folder.name
    with zipfile.ZipFile(path,'w') as z:
        for f in sorted(folder.rglob('*')):
            if f.is_symlink():
                raise ValueError(f'Unexpected symlink: {f}')
            if not f.is_file():continue
            rel=f.relative_to(folder).as_posix()
            if not permitted(rel,m['Name']):
                raise ValueError(f'Unexpected file in plugin: {f}')
            if rel.startswith('plugin/vendor/') and f.read_bytes()!=(Path('shared')/rel[7:]).read_bytes():
                raise ValueError(f'Vendor mismatch: {f}')
            write(z,str(f.relative_to(folder.parent)),f.read_bytes())
    verify(path.read_bytes());packages.append(path)
    print(m['Name'],len(m['Actions']),path.stat().st_size)
assert len(packages)==7 and len(ids)==34
combined=out/'GenSuite_AJAZZ_0.2.1.zip'
with zipfile.ZipFile(combined,'w') as z:
    for p in packages:write(z,'plugins/'+p.name,p.read_bytes())
    write(z,'plugins/SHA256SUMS.txt',''.join(map(hashfile,packages)).encode())
    write(z,'INICIO.html',Path('helpers/INICIO.html').read_bytes())
    for p in [Path('SECURITY.md'),Path('NOTICE.md'),Path('helpers/GenHub.html'),Path('helpers/GenDock.html'),*[Path('assets')/n for n in ('cover.png','keys.png','telemetry.png')],*[Path('docs')/n for n in ('Controles.md','Desarrollo.md','GenMarkets.md','GenServer.md')]]:
        data=p.read_bytes()
        if p.suffix=='.md':
            data=data.replace(('../dist/'+combined.name+'?raw=true').encode(), b'../INICIO.html')
            data=re.sub(rb'\.\./dist/([^?)]+)\?raw=true',rb'../plugins/\1',data)
            data=data.replace(b'../README.md',b'../INICIO.html')
            data=re.sub(rb'\[([^\]]+)\]\(\.\./plugins/[^)]+\.(py|js)\)',rb'\1',data)
            data=data.replace(b'[shared/vendor/ws/LICENSE](shared/vendor/ws/LICENSE)',b'plugin/vendor/ws/LICENSE')
            data=data.replace(b'[Aviso de Bitstream Vera y DejaVu](shared/DejaVu.txt)',b'Aviso de Bitstream Vera y DejaVu incluido en plugin/DejaVu.txt')
        write(z,p.as_posix(),data)
verify(combined.read_bytes())
(out/'SHA256SUMS.txt').write_text(''.join(map(hashfile,packages+[combined])))
for doc in [Path('README.md'),Path('SECURITY.md'),Path('NOTICE.md'),*Path('docs').glob('*.md')]:
    for href in re.findall(r'\]\(([^)]+)\)',doc.read_text()):
        if href.startswith(('http','#')):continue
        rel=href.split('?')[0].split('#')[0]
        assert (doc.parent/rel).exists(),(doc,rel)
print('Verified',len(ids),'actions, 7 packages, guide links and combined ZIP')
