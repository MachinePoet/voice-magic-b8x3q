import os
B=os.path.dirname(os.path.abspath(__file__))
r=lambda p:open(os.path.join(B,p),encoding='utf-8').read()
head='''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Eye Magic</title>
<meta name="theme-color" content="#16171a">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" rel="stylesheet">
'''
out=head+'<style>\n'+r('base.css')+'\n'+r('style.css')+'\n</style>\n</head>\n'+r('body.html').rstrip()+'\n<script>\n'+r('js/eye.js')+'\n</script>\n</html>\n'
out=out.replace('</body>\n<script>','<script>').replace('</script>\n</html>','</script>\n</body>\n</html>')
os.makedirs(os.path.join(B,'out'),exist_ok=True)
open(os.path.join(B,'out','index.html'),'w',encoding='utf-8').write(out);print(len(out))
