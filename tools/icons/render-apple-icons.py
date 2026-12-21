#!/usr/bin/env python3
"""Render the real Liquid Glass renditions of the app icon with Apple's ictool.

Needs a Mac with Xcode 26 (Icon Composer's ictool). It cannot run on Linux; there,
`npm run icons:previews` writes approximations with the same filenames.
Reads apps/apple/Resources/AppIcon.icon, writes apps/mocks/public/icons/app-icon-<look>-<px>.png.
Usage: python3 tools/icons/render-apple-icons.py
"""
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
ICON = ROOT / 'apps/apple/Resources/AppIcon.icon'
OUT = ROOT / 'apps/mocks/public/icons'
DEVELOPER = pathlib.Path(subprocess.check_output(['xcode-select', '-p'], text=True).strip())
ICTOOL = DEVELOPER.parent / 'Applications/Icon Composer.app/Contents/Executables/ictool'
# ictool rendition name -> file name used by the mocks.
LOOKS = {
    'Default': 'default',
    'Dark': 'dark',
    'ClearLight': 'clear-light',
    'ClearDark': 'clear-dark',
    'TintedLight': 'tinted-light',
    'TintedDark': 'tinted-dark',
}
SIZES = [1024, 180]


def main():
    if not ICTOOL.exists():
        raise SystemExit(f'ictool not found at {ICTOOL}. Install Xcode 26 (Icon Composer ships with it).')
    OUT.mkdir(parents=True, exist_ok=True)
    for rendition, name in LOOKS.items():
        for size in SIZES:
            target = OUT / f'app-icon-{name}-{size}.png'
            subprocess.run([ICTOOL, ICON, '--export-image', '--output-file', target, '--platform', 'iOS',
                            '--rendition', rendition, '--width', str(size), '--height', str(size), '--scale', '1'],
                           check=True, capture_output=True)
            print('wrote', target.relative_to(ROOT))


if __name__ == '__main__':
    main()
