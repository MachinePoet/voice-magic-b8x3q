#!/usr/bin/env python3
"""Nothing of the author's goes public.

Looks at every file git would publish from this repository (tracked, or new and not ignored) and blocks on:
  1. his words, from the private fixtures (scripts, sessions, boards), in any text file: any 4-word line, any 5 words in a row of a longer one,
     or a whole 2- or 3-word line standing on its own (after a speaker's name, in quotes, or alone on a line);
  2. a picture, sound or video that isn't on the list of made-up media (dev/gate/public-media.txt, by fingerprint).
The private fixtures are the list of what to look for, so this can't run without them, and it never prints his words.
"""
import glob, hashlib, json, os, re, subprocess, sys
ROOT = subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], text=True, cwd=os.path.dirname(os.path.abspath(__file__))).strip()
os.chdir(ROOT)
MEDIA = ('.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.wav', '.mp3', '.flac', '.ogg', '.m4a', '.mp4', '.webm', '.mov', '.zip', '.pdf', '.psd')
norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', re.sub(r"['’‘]", '', s.lower()))).strip()

def his_lines():
    out, titles = {}, set()   # a title on its own isn't a leak: the apps name his titles
    titles.update(norm(t) for t in re.findall(r'"title": "([^"]+)"', open('dev/booth/src/index.html', encoding='utf-8').read()))
    def add(text, src):
        for line in str(text).replace('\\n', '\n').split('\n'):
            line = line.strip()
            if not line or line.startswith('#'): continue
            m = re.match(r"^[A-Z][A-Z0-9 '’&.\-]{0,40}:\s*(.+)$", line)
            if m: line = m.group(1)
            w = norm(line).split()
            if 2 <= len(w) <= 4: out.setdefault(' '.join(w), src)
            for i in range(len(w) - 4): out.setdefault(' '.join(w[i:i + 5]), src)
    def walk(o, src):
        if isinstance(o, dict):
            for k, v in o.items():
                if k == 'blank': continue   # the app's own empty session
                if isinstance(v, str):
                    if k == 'title': titles.add(norm(v))
                    if k in ('text', 'lineText', 'lineEndText', 'script', 'why', 'title_text'): add(v, src)
                else: walk(v, src)
        elif isinstance(o, list):
            for v in o: walk(v, src)
    files = [f for d in glob.glob('dev/*/private') for f in glob.glob(d + '/**/*', recursive=True) if os.path.isfile(f)]
    for f in files:
        if f.endswith('.md') and os.path.basename(f) != 'README.md':
            t = open(f, encoding='utf-8').read(); titles.update(norm(x) for x in re.findall(r'^title:(.*)$', t, re.M)); add(re.sub(r'^---\n.*?\n---\n', '', t, flags=re.S), f)
        elif f.endswith('.json'):
            try: walk(json.load(open(f, encoding='utf-8')), f)
            except Exception: pass
    return {k: v for k, v in out.items() if not any(k in t for t in titles)}

def main():
    # --as new=old: judge a fresh build in place of the published file it will replace
    swap = dict(reversed(a.split('=')) for a in sys.argv[2:]) if sys.argv[1:2] == ['--as'] else {}
    lines = his_lines()
    if len(lines) < 50:
        print('BLOCKED: the private fixtures are missing, so there is no way to check that none of his lines are in the public files.'); return 2
    files = [f for f in subprocess.check_output(['git', 'ls-files', '-co', '--exclude-standard', '-z'], text=True).split('\0') if f and os.path.isfile(f)]
    allowed = {l.split()[0] for l in open('dev/gate/public-media.txt') if l.strip() and not l.startswith('#')}
    bad = []
    for f in files:
        if '/private/' in f: bad.append((f, 'a private fixture')); continue
        if f.lower().endswith(MEDIA):
            if hashlib.sha1(open(f, 'rb').read()).hexdigest() not in allowed: bad.append((f, 'a picture, sound or video not on the made-up list'))
            continue
        raw = open(swap.get(f, f), encoding='utf-8', errors='ignore').read()
        w = norm(re.sub(r'\\n', '\n', raw.replace("\\'", "'"))).split()
        for seg in re.split(r'''["`\n]|\\n|(?<!\w)'|'(?!\w)|[A-Z][A-Z0-9 ]+:\s|//|\|''', raw.replace("\\'", "\u2019")):   # a short line on its own
            k = norm(seg)
            if 2 <= len(k.split()) <= 3 and k in lines: bad.append((f, 'a short line of his, from ' + os.path.basename(lines[k])))
            if 2 <= len(k.split()) <= 3 and k in lines and '-v' in sys.argv: print('   ', f, '|', k)
        for n in (4, 5):
            for i in range(len(w) - n + 1):
                k = ' '.join(w[i:i + n])
                if k in lines:
                    bad.append((f, 'his words, from ' + os.path.basename(lines[k])))
                    if '-v' in sys.argv: print('   ', f, '|', k)   # for a private terminal only
    # a file that isn't changing is public already: say so, but only something new blocks
    old = lambda f: f not in swap and subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', f]).returncode == 0 and subprocess.run(['git', 'cat-file', '-e', 'HEAD:' + f], stderr=subprocess.DEVNULL).returncode == 0
    for f, why in sorted({x for x in bad if old(x[0])}): print('ALREADY PUBLIC', f, '-', why)
    bad = [x for x in bad if not old(x[0])]
    for f, why in sorted(set(bad)): print('LEAK', f, '-', why)
    print(('BLOCKED: %d of his things would go public.' % len(set(bad))) if bad else 'ok   nothing of his in the %d files that would go public (%d stretches of his writing checked)' % (len(files), len(lines)))
    return 1 if bad else 0

sys.exit(main())
