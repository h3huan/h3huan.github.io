"""Rebuild the site's dot-matrix WOFF2 text fonts (Node 22.6+, fonttools[woff]).

Run python scripts/build-unit-lcd-text.py. To use previously downloaded .hex.gz
files, pass their directory with --source-dir. This is a maintainer tool only.
"""

import argparse
import gzip
import hashlib
import json
import subprocess
from pathlib import Path
from urllib.request import urlopen

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "src/assets/fonts"
LICENSE = ROOT / "public/licenses/unit-lcd-text.txt"
VERSION = "17.0.05"
SOURCE = f"https://unifoundry.com/pub/unifont/unifont-{VERSION}/font-builds/"
CHECKSUMS = {
    "unifont": "2ae5311c8e123e9e85f5331cd012aa99757071df23243f1487fdbf8f3acd86be",
    "unifont_jp": "ecf9455c8a44b09e3f645e6b1bab4ac22a57399bf19b1f8e950e11af9523df8c",
}
CELL = 64


def text_inventory():
    # Read unit data through its public API so changes to labels, symbols and
    # category structure are picked up along with the translation catalogs.
    js = """
        import { unitCategories, unitLabel } from './src/utils/unitConversions.ts';
        const languages = process.argv.slice(1);
        const units = unitCategories.flatMap(category => category.units);
        console.log(JSON.stringify(Object.fromEntries(languages.map(lang =>
          [lang, units.map(unit => unit.symbol + unitLabel(unit, lang)).join('')]))));
    """
    catalogs = sorted((ROOT / "src/i18n/messages").glob("*.json"))
    unit_text = json.loads(subprocess.check_output(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", js,
         *(path.stem for path in catalogs)], cwd=ROOT
    ))
    common = set("⇅⇄↔±−×÷…℃℉㎏")
    for first, last in [(0x20, 0x7E), (0xA0, 0xFF), (0x410, 0x44F)]:
        common.update(chr(code) for code in range(first, last + 1))
    common.update("ЁёŒœŸ")
    texts = {}
    for path in catalogs:
        catalog = json.loads(path.read_text(encoding="utf8"))
        messages = "".join(text for key, text in catalog.items() if key.startswith(("units.", "snake.")))
        texts[path.stem] = common.union(messages, unit_text[path.stem])
    return texts


def read_bitmaps(name, characters, source_dir):
    file_name = f"{name}-{VERSION}.hex.gz"
    if source_dir:
        data = (source_dir / file_name).read_bytes()
    else:
        with urlopen(SOURCE + file_name, timeout=45) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != CHECKSUMS[name]:
        raise ValueError(f"Unexpected SHA-256 for {file_name}")
    rows = {}
    for line in gzip.decompress(data).splitlines():
        code, bitmap = line.split(b":")
        char = chr(int(code, 16))
        if char in characters:
            rows[char] = bytes.fromhex(bitmap.decode("ascii"))
    missing = characters.difference(rows)
    if missing:
        raise ValueError(f"Missing from {file_name}: {sorted(map(ord, missing))}")
    return rows


def square_glyph(bitmap):
    width = len(bitmap) // 2  # 16 rows, one bit per cell.
    stride = width // 8
    pen = TTGlyphPen(None)
    for row in range(16):
        bits = int.from_bytes(bitmap[row * stride:(row + 1) * stride], "big")
        for col in range(width):
            if bits & (1 << (width - col - 1)):
                left = col * CELL + 2
                top = (14 - row) * CELL - 2
                # Each 59/64 square leaves five design units between neighbors.
                pen.moveTo((left, top))
                pen.lineTo((left + 59, top))
                pen.lineTo((left + 59, top - 59))
                pen.lineTo((left, top - 59))
                pen.closePath()
    outline = pen.glyph()
    bearing = min((x for x, _ in outline.coordinates), default=0) if outline.numberOfContours else 0
    return outline, (width * CELL, bearing)


def write_font(bitmaps, family, file_name):
    cmap = {ord(char): f"uni{ord(char):04X}" for char in sorted(bitmaps)}
    missing = bytes.fromhex("007E42424242424242424242427E0000")
    glyphs = {".notdef": square_glyph(missing)}
    for code, name in cmap.items():
        glyphs[name] = square_glyph(bitmaps[chr(code)])
    font = FontBuilder(16 * CELL, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap(cmap)
    font.setupGlyf({key: value[0] for key, value in glyphs.items()})
    font.setupHorizontalMetrics({key: value[1] for key, value in glyphs.items()})
    font.setupHorizontalHeader(ascent=14 * CELL, descent=-2 * CELL)
    notice = LICENSE.read_text(encoding="utf8")
    copyright = next(line for line in notice.splitlines() if line.startswith("Copyright "))
    ps_name = family.replace(" ", "") + "-Regular"
    font.setupNameTable({
        "familyName": family, "styleName": "Regular", "fullName": family,
        "psName": ps_name, "version": "Version 1.000",
        "uniqueFontIdentifier": f"{ps_name};1.000;GNU-Unifont-{VERSION}",
        "copyright": copyright, "description": f"Dot-matrix subset of GNU Unifont {VERSION}.",
        "licenseDescription": notice, "licenseInfoURL": "https://openfontlicense.org/open-font-license-official-text/",
    })
    font.setupOS2(version=4, fsType=0, fsSelection=0xC0, sTypoAscender=14 * CELL,
                  sTypoDescender=-2 * CELL, usWinAscent=14 * CELL, usWinDescent=2 * CELL)
    font.setupPost()
    font.font["head"].created = font.font["head"].modified = 3865449600  # Stable OpenType timestamp.
    font.font.recalcTimestamp = False
    font.font.flavor = "woff2"
    font.save(FONTS / file_name)
    print(f"{file_name}: {len(cmap)} characters, {(FONTS / file_name).stat().st_size} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path)
    args = parser.parse_args()
    inventory = text_inventory()
    standard = read_bitmaps("unifont", set.union(*inventory.values()), args.source_dir)
    japanese = read_bitmaps("unifont_jp", inventory["ja"], args.source_dir)
    variants = {char: data for char, data in japanese.items() if standard[char] != data}
    write_font(standard, "Petitool LCD Text", "unit-lcd-text.woff2")
    write_font(variants, "Petitool LCD Text JP", "unit-lcd-text-ja.woff2")
