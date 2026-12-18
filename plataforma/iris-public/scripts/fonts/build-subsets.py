"""Rebuilds the small font files. Only needed after changing Chinese titles or a slogan.

  pip install fonttools brotli
  python scripts/fonts/build-subsets.py --sc NotoSerifCJK-Bold.ttc --sc-index 2 \
      --hi tiro-devanagari-hindi.woff2 --ar markazi-text-arabic.woff2

Sources: Noto Serif CJK SC (github.com/notofonts/noto-cjk) and the files in public/fonts.
"""
import argparse, re, subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[2]
i18n, out = root / "src/i18n", root / "public/fonts"
a = argparse.ArgumentParser()
a.add_argument("--math", help="latinmodern-math.otf, for the operators and roots of Ábaco")
a.add_argument("--sc", required=True); a.add_argument("--sc-index", default="0")
a.add_argument("--hi", default=str(out / "tiro-devanagari-hindi.woff2"))
a.add_argument("--ar", default=str(out / "markazi-text-arabic.woff2"))
o = a.parse_args()

slogan = lambda f: re.search(r"slogan: '([^']+)'", (i18n / f).read_text("utf8")).group(1)
zh = "\n".join(p.read_text("utf8") for p in [i18n / "zh-hans.ts", *sorted((root / "src/apps").glob("*/i18n/zh-hans.ts"))])
# Only strings set in the display face. tests/e2e checks the rendered pages against this list.
titles = "".join(re.findall(r"(?:\b\w*[tT]itle|\b\w*[hH]eading|\bslogan|\bline|\bname|\btagline|\bneed|\bexplore|\bhome|\bbrands|\bproducts|\babout|\bcontact|\bpurpose|\buses|\brelated|'pineyro-\w+'): '([^']*)'", zh))
# Ábaco also sets headings from these blocks, and dates and durations, in the display face.
calc = (root / "src/apps/abaco/i18n/zh-hans.ts").read_text("utf8")
titles += "".join(re.findall(r"(?:name|points|table|view|save|example|help|parabola|wave|pieces|breaks|growth): '[^']*'", (root / "src/apps/abaco/i18n/studio.ts").read_text("utf8")))
titles += "".join(re.findall(r"(?:nav|objects|view|example|euler|thales|pythagoras|square|kaleidoscope): '[^']*'", "".join((root / f"src/apps/abaco/i18n/{f}.ts").read_text("utf8") for f in ("studio", "geometry"))))
titles += "".join(re.findall(r"\n  ui: \{.*?\n  \}", calc, re.S) + re.findall(r"\n  category: .*", calc) + re.findall(r"(?:schedule|yearByYear): '[^']*'", calc)) + "年月日星期一二三四五六天周个小时分钟秒"
chars = "".join(sorted(set(re.findall(r"[\u2014\u2018-\u201d\u2026\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]", titles + "简体中文"))))
(Path(__file__).parent / "zh-chars.txt").write_text(chars, "utf8")

def cut(src, text, name, *extra):
    subprocess.run(["pyftsubset", src, f"--text={text}", "--flavor=woff2", "--layout-features=*", "--no-hinting", f"--output-file={out / name}", *extra], check=True)
    print(name, (out / name).stat().st_size)

cut(o.sc, chars, "iris-serif-sc.woff2", f"--font-number={o.sc_index}")
cut(o.sc, slogan("zh-hans.ts") + "这个页面不在这里", "voices-zh.woff2", f"--font-number={o.sc_index}")
cut(o.hi, slogan("hi.ts") + "यह पेज यहाँ नहीं है", "voices-hi.woff2")
cut(o.ar, slogan("ar.ts") + "هذه الصفحة ليست هنا", "voices-ar.woff2")
if o.math:
    # GUST Font License: a modified font needs its own name.
    from fontTools.ttLib import TTFont
    f = TTFont(o.math)
    for r in f["name"].names:
        if r.nameID in (1, 3, 4, 6, 16): r.string = "CalcMath" if r.nameID in (3, 6) else "Calc Math"
    top = f["CFF "].cff
    top.fontNames[0] = "CalcMath"; top.topDictIndex[0].FullName = "Calc Math"; top.topDictIndex[0].FamilyName = "Calc Math"
    renamed = Path("/tmp/calc-math.otf"); f.save(renamed)
    cut(str(renamed), "±[]∫∞′″∪∈≠↔·{}√∛()|{}∑×÷−+=≈≤≥<>,;:→!%/°", "calc-math.woff2")
