"""Rebuild the embedded Chinese lettering from a local Noto Serif SC TTF."""
import argparse
from pathlib import Path
import re

from fontTools import subset
from fontTools.ttLib import TTFont


root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("font", type=Path)
args = parser.parse_args()
source = "".join(
    path.read_text(encoding="utf-8")
    for path in (root / "src").rglob("*")
    if path.suffix in {".ts", ".css", ".html"}
)
characters = set(re.findall(r"[\u3000-\u303f\u3400-\u9fff\uff01-\uffef]", source))
characters.update("“”‘’…")
for name, glyphs in [("canyon", characters), ("label", set("简体中文"))]:
    font = TTFont(args.font)
    missing = glyphs - {chr(number) for number in font.getBestCmap()}
    if missing:
        parser.error("Font is missing " + "".join(sorted(missing)))
    options = subset.Options()
    options.hinting = False
    options.layout_features = []
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(text="".join(sorted(glyphs)))
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(root / "assets" / f"{name}-sc.woff2")
    print(f"{name} includes {len(glyphs)} characters.")
