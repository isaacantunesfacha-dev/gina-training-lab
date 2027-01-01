# Rebuild showcase-public/fonts/*.woff2 from fonts/*.ttf (needs: pip install fonttools brotli).
from pathlib import Path
from fontTools.subset import Options, Subsetter, load_font, save_font

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "fonts"
OUT = ROOT / "showcase-public" / "fonts"

# Latin, Portuguese accents, and the punctuation/symbols the demo UI uses.
UNICODES = (
    list(range(0x20, 0x7F))
    + [0xA0, 0xA9, 0xAA, 0xB7, 0xBA]
    + list(range(0xC0, 0x100))
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2192, 0x2261, 0x2264]
)

FONTS = ("MozillaText.ttf", "GinaPixel.ttf")


def subset(name: str) -> None:
    src = SRC / name
    dest = OUT / (src.stem + ".woff2")
    options = Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_legacy = True
    options.name_languages = ["*"]
    font = load_font(str(src), options)
    subsetter = Subsetter(options=options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    save_font(font, str(dest), options)
    print(f"{dest.relative_to(ROOT)} {dest.stat().st_size} bytes")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name in FONTS:
        subset(name)
