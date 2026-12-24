# copy the course into docs/ and stamp the file links, so a browser never mixes old and new files
import re, sys, shutil, hashlib, pathlib
src, docs = map(pathlib.Path, sys.argv[1:3]); names = [p.name for p in src.glob('*.js')] + ['app.css']
for n in names: shutil.copy(src / n, docs / n)
v = hashlib.sha256(b''.join((src / n).read_bytes() for n in sorted(names))).hexdigest()[:8]
i = docs / 'index.html'; i.write_text(re.sub(r'((?:src|href)=")([\w-]+\.(?:js|css))(?:\?v=\w+)?"', rf'\1\2?v={v}"', i.read_text())); print(v)
