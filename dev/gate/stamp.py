"""The build stamp: every app's page says which build it is, so "is he running the new one?" has an answer.
window.__LVM_BUILD holds it, and the Lazarus menu shows it. Change anything in a page and its stamp changes."""
import hashlib
SHOW = """<script>for(const e of document.querySelectorAll('.lz-lab'))e.insertAdjacentHTML('beforeend','<span style="text-transform:none;letter-spacing:0;font-weight:500"> · build '+window.__LVM_BUILD+'</span>')</script>
"""
def stamp(out, extra=''):
    b = hashlib.sha1((out + extra).encode('utf-8')).hexdigest()[:12]
    assert out.count('</body>') == 1 and '<script>' in out
    return out.replace('<script>', "<script>window.__LVM_BUILD='" + b + "';", 1).replace('</body>', SHOW + '</body>', 1), b
