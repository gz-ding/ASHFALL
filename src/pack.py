"""把灰烬前线静态资源、代码和许可嵌入便携 HTML。"""
from pathlib import Path
import base64
import json
import re

root = Path(__file__).resolve().parent
def read(path):
    return (root / path).read_text(encoding='utf-8-sig')

def inline_js(text):
    return '<script>\n'+re.sub('</script',lambda _:r'<\/script',text,flags=re.I)+'\n</script>\n'

assets = {p.name:base64.b64encode(p.read_bytes()).decode('ascii')
          for sub in ['../assets', '../assets/props'] for p in sorted((root / sub).iterdir())
          if p.suffix in ['.hdr','.jpg','.glb']}
html=read('template.html').replace('<link rel="stylesheet" href="./style.css">','<style>'+read('style.css')+'</style>')
src=['../lib/three.min.js','kit.js','ruins.js','atmosphere.js','foliage.js','weather.js','fracture.js','field.js','rig.js','simulation.js','grade.js','base.js','game.js']
credits='\n'.join(read(f) for f in ['../lib/LICENSE','../assets/CREDITS.md','../assets/props/CREDITS.md','flora/CREDITS.md'])
body='<!--\n'+credits.replace('--','–')+'\n-->\n'+inline_js('window.files='+json.dumps(assets)+';')
body+=''.join(inline_js(read(f)) for f in src)
out=root.parent/'index.html'
out.write_text(html.replace('<!--ASSETS-->',body),encoding='utf-8',newline='\n')
print(out.name,len(assets),round(out.stat().st_size/1024/1024,1),'MiB')
