#!/usr/bin/env python3
"""Assemble the single-file playable build from src/ parts.

Why one file? The game has to run from file:// inside a WebView, from the
in-app preview (sandboxed iframe with no network) and from GitHub Pages.
A self-contained document is the only form that satisfies all three.
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / 'src'
OUT = ROOT / 'docs'

shell = (SRC / 'shell.html').read_text(encoding='utf-8')
css = (SRC / 'style.css').read_text(encoding='utf-8')
sprite = (SRC / 'sprite.svg').read_text(encoding='utf-8')

js_parts = ['firebase-config.js', 'data.js', 'firebase.js', 'engine.js', 'ui.js']
js = "\n\n".join((SRC / p).read_text(encoding='utf-8') for p in js_parts)

# --- sanity fixes on the markup ---
shell = shell.replace('<svg.ic></svg.ic>', '<svg class="ic" style="font-size:14px"><use href="#i-eye"/></svg>')

html = shell.replace('{{CSS}}', css).replace('{{SPRITE}}', sprite).replace('{{JS}}', js)

OUT.mkdir(exist_ok=True)
(OUT / 'index.html').write_text(html, encoding='utf-8')
(ROOT / 'build').mkdir(exist_ok=True)
(ROOT / 'build' / 'bundle.js').write_text(js, encoding='utf-8')  # for `node --check`

# quick structural checks
checks = {
    'screens': html.count('class="screen'),
    'icon refs': len(re.findall(r'#i-[a-z0-9-]+', html)),
}
used = set(re.findall(r'#i-([a-z0-9-]+)', html))
defined = set(re.findall(r'id="i-([a-z0-9-]+)"', sprite))
missing = sorted(used - defined)
unused = sorted(defined - used)
print(f"built dist/index.html  {len(html)/1024:.1f} KB  ({checks['screens']} screens)")
if missing:
    print("MISSING ICONS:", missing)
if unused:
    print("unused icons:", unused)
if '{{' in html:
    print("WARNING: unresolved template markers")
sys.exit(1 if missing or '{{' in html else 0)
