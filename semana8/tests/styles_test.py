"""Comprueba el CSS servido sin modificarlo."""
import argparse
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--compiler', required=True, type=Path, help='CLI standalone de Tailwind CSS 4.3.5')
compiler = parser.parse_args().compiler.resolve(strict=True)
css = (ROOT / 'public/assets/estilos.css').read_bytes()
html = (ROOT / 'public/index.html').read_text()
assert css.startswith(b'/*! tailwindcss v4.3.5'), 'Falta la cabecera de Tailwind CSS 4.3.5'
source = (ROOT / 'styles/tailwind.css').read_text()
assert re.findall(r'@import ([^;]+);', source) == [
    '"tailwindcss/theme.css" layer(theme) prefix(tw)',
    '"tailwindcss/utilities.css" layer(utilities) prefix(tw) source(none)',
]
assert re.findall(r'@source ([^;]+);', source) == ['"../public/index.html"', '"../public/assets/app.js"']
assert 'assets/estilos.css' in html and not re.search(r'(?:href|src)=["\'](?:https?:)?//', html)
for utility in ['grid', 'gap-6', 'font-semibold']:
    assert f'tw:{utility}' in html and f'.tw\\:{utility}'.encode() in css, utility
with tempfile.TemporaryDirectory() as directory:
    output = Path(directory) / 'estilos.css'
    subprocess.run([compiler, '-i', 'styles/tailwind.css', '-o', output, '--minify'], cwd=ROOT, check=True)
    assert output.read_bytes() == css, 'El CSS servido no coincide con la compilación local'
print('CSS local verificado: compilación idéntica byte a byte.')
