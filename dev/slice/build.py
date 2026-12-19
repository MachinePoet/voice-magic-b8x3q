import sys,os
B=os.path.dirname(os.path.abspath(__file__))
BR=os.path.join(B,'..','boardroom')
r=lambda p,base=B:open(os.path.join(base,p),encoding='utf-8').read()
head='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Eye Magic</title>
<meta name="theme-color" content="#16171a">
<script>if(/[?&]embed=1/.test(location.search)&&window.parent!==window)document.documentElement.classList.add('embed')</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Bangers&family=Caveat:wght@500;700&family=Patrick+Hand&family=Permanent+Marker&family=Special+Elite&display=swap" rel="stylesheet">
'''
# the shared engine comes from Eye Magic: the same timing, the same camera, the same depth
shared='\n'.join(r('js/'+f,BR) for f in ['core.js','safe.js','words.js','data.js','board.js','layers.js'])
shared+='\nfunction frameAt(x,t){return keyedFrame(x,t)}\n'
own='\n'.join(r('js/'+f) for f in ['model.js','life.js','engine.js','sound.js','check.js','render.js','handoff.js','propose.js','ui.js','app.js'])+"\nconst EMBED_APP='slice';\n"+r('js/embed.js',BR)
out=head+'<style>\n'+r('base.css')+'\n'+r('safe.css',BR)+'\n'+r('style.css')+'\n</style>\n</head>\n'+r('body.html').rstrip()+'\n<script>\n'+shared+'\n'+own+'\n</script>\n</body>\n</html>\n'
os.makedirs(os.path.join(B,'out'),exist_ok=True)
import sys
sys.path.insert(0,os.path.join(B,'..','gate'))
from stamp import stamp
out,bid=stamp(out)
open(os.path.join(B,'out','index.html'),'w',encoding='utf-8').write(out)
print(len(out),bid)
