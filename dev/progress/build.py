import os
B=os.path.dirname(os.path.abspath(__file__));BR=os.path.join(B,'..','boardroom')
r=lambda p,base=B:open(os.path.join(base,p),encoding='utf-8').read()
head='<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<title>Lazarus Progress</title>\n<meta name="theme-color" content="#16171a">\n<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" rel="stylesheet">\n'
js='\n'.join(r('js/'+f,BR) for f in ['core.js','safe.js','data.js'])+'\n'+r('js/progress.js')
out=head+'<style>\n'+r('base.css')+'\n'+r('style.css')+'\n</style>\n</head>\n'+r('body.html').rstrip()+'\n<script>\n'+js+'\n</script>\n</body>\n</html>\n'
import sys
sys.path.insert(0,os.path.join(B,'..','gate'))
from stamp import stamp
out,bid=stamp(out)
os.makedirs(os.path.join(B,'out'),exist_ok=True);open(os.path.join(B,'out','index.html'),'w',encoding='utf-8').write(out);print(len(out),bid)
