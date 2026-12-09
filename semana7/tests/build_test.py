"""Build regression: zero warnings, unchanged budgets, lazy PDF, no unused converters.

Run from any directory: python3 semana7/tests/build_test.py
Requires installed frontend dependencies. Does not install packages or change source.
"""
import json
from pathlib import Path
import re
import subprocess
import sys

FRONTEND = Path(__file__).resolve().parents[1] / 'frontend'


def main():
    result = subprocess.run(
        ['pnpm', 'build', '--stats-json'], cwd=FRONTEND,
        capture_output=True, text=True, check=False,
    )
    print(result.stdout, end='')
    print(result.stderr, end='', file=sys.stderr)
    if result.returncode:
        return result.returncode
    output = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', result.stdout + result.stderr)
    assert not re.search(r'\bWARNING\b', output, re.IGNORECASE), 'Build emitted warnings'

    options = json.loads((FRONTEND / 'angular.json').read_text())['projects']['factura']['architect']['build']
    initial = next(b for b in options['configurations']['production']['budgets'] if b['type'] == 'initial')
    assert initial == {'type': 'initial', 'maximumWarning': '600kB', 'maximumError': '1MB'}
    assert not options['options'].get('allowedCommonJsDependencies'), 'Do not suppress CommonJS warnings'

    stats = json.loads((FRONTEND / 'dist/factura/stats.json').read_text())
    converters = ('canvg', 'html2canvas', 'dompurify', 'core-js')
    bundled = [name for name in stats['inputs'] if any(
        f'/node_modules/{package}/' in '/' + name for package in converters
    )]
    assert not bundled, f'Unused HTML/SVG converters were bundled: {bundled}'
    entries = [(name, info) for name, info in stats['outputs'].items() if info.get('entryPoint')]
    main_entries = [info for _, info in entries if info['entryPoint'].endswith('src/main.ts')]
    pdf_entries = [name for name, info in entries if info['entryPoint'].endswith('src/app/pdf.service.ts')]
    assert len(main_entries) == 1 and len(pdf_entries) == 1, 'Expected separate application/PDF entries'
    assert not any('jspdf' in name or name.endswith('/pdf.service.ts')
                   for name in main_entries[0]['inputs']), 'PDF dependencies reached initial main'
    print(json.dumps({'warnings': 0, 'budgetsUnchanged': True,
                      'unusedConvertersBundled': bundled, 'lazyPdfEntry': pdf_entries[0]}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
