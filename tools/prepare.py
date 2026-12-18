from pathlib import Path
import base64, hashlib, shutil
import subprocess as sp
import sys
ROOT=Path(__file__).resolve().parents[1]
def setup():
    for name in ('GenMarkets','GenServer','GenAudio','GenPC','GenMonitor','GenDock','GenHub'):
        base=ROOT/'plugins'/name
        folder=base/('io.gendeck.'+name.lower()+'.sdPlugin')
        plug=folder/'plugin'
        if name in ('GenServer','GenMarkets','GenAudio','GenPC','GenMonitor'):
            plug.mkdir(parents=True,exist_ok=True)
            shutil.copytree(ROOT/'shared/vendor',plug/'vendor',dirs_exist_ok=True)
        if name in ('GenMarkets','GenServer'):
            for file in ('runtime.js','draw.js','font.bin','font.json','DejaVu.txt','panel.js'):
                shutil.copyfile(ROOT/'shared'/file,(folder if file=='panel.js' else plug)/file)
        if name in ('GenPC','GenAudio','GenMonitor'):
            if '--native' in sys.argv:
                sp.run(['bash','engine/build.sh'],cwd=base,check=True)
            if name=='GenAudio':
                shutil.copyfile(ROOT/'shared/DejaVu.txt',plug/'DejaVu.txt')
        if name=='GenDock':
            s=(base/'assistant.html').read_text().replace('/*COMMON*/',(folder/'common.js').read_text()).replace('/*GENERATOR*/',(base/'generate.js').read_text())
            (ROOT/'helpers/GenDock.html').write_text(s)
        if name=='GenHub':
            s=(folder/'settings.html').read_text().replace('<html lang="es">','<html lang="es" data-offline>')
            allow=[]
            for file in ['hub.js','settings.js']:
                code=(folder/file).read_text()
                allow.append("'sha256-"+base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()+"'")
                s=s.replace('<script src="'+file+'"></script>','<script>'+code+'</script>')
            s=s.replace("script-src 'self'","script-src "+' '.join(allow)).replace('connect-src ws://127.0.0.1:*',"connect-src 'none'")
            (ROOT/'helpers/GenHub.html').write_text(s)
if __name__=='__main__':setup()
