import sys,os
B=os.path.dirname(os.path.abspath(__file__))
BR=os.path.join(B,'..','boardroom')
r=lambda p,base=B:open(os.path.join(base,p),encoding='utf-8').read()
head='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Slice Magic</title>
<meta name="theme-color" content="#16171a">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Bangers&family=Caveat:wght@500;700&family=Patrick+Hand&family=Permanent+Marker&family=Special+Elite&display=swap" rel="stylesheet">
'''
# the shared engine comes from Board Room Magic: the same timing, the same camera, the same depth
shared='\n'.join(r('js/'+f,BR) for f in ['core.js','data.js','board.js','layers.js'])
shared+='\nfunction frameAt(x,t){const s=x.s;if(!s.start||!s.end)return null;const k=x.len>0?clamp((t-x.at)/x.len,0,1):0;return lerpFrame(s.start,s.end,(EASE[s.ease||\'smooth\']||EASE.smooth)(k))}\n'
own='\n'.join(r('js/'+f) for f in ['model.js','engine.js','sound.js','check.js','render.js','propose.js','ui.js','app.js'])
out=head+'<style>\n'+r('base.css')+'\n'+r('style.css')+'\n</style>\n</head>\n'+r('body.html').rstrip()+'\n<script>\n'+shared+'\n'+own+'\n</script>\n</body>\n</html>\n'
os.makedirs(os.path.join(B,'out'),exist_ok=True)
open(os.path.join(B,'out','index.html'),'w',encoding='utf-8').write(out)
print(len(out))
