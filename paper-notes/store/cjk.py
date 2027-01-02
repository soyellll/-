"""중국어 화면과 설명에 쓰는 글자만 담은 글꼴을 만든다. pip install fonttools
   python3 store/cjk.py <간체 글꼴 폴더> <번체 글꼴 폴더> <결과 폴더>
글꼴은 npm의 @expo-google-fonts/noto-sans-sc, noto-sans-tc (SIL OFL)."""
import json, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

here = os.path.dirname(os.path.abspath(__file__))
caps, page = json.load(open(here + '/captions.json')), ''.join(open(here + f).read() for f in ('/listing.py', '/demo.json', '/../app/js/say.js', '/../app/js/util.js', '/demo.js'))
os.makedirs(sys.argv[3], exist_ok=True)
for i, (lang, part) in enumerate([('hans', 'SC'), ('hant', 'TC')]):
    text = ''.join(set(json.dumps(caps[lang], ensure_ascii=False) + page)) + ''.join(map(chr, range(32, 127)))
    for w, n in [('Bold', '700Bold'), ('Regular', '400Regular')]:
        font = TTFont(f'{sys.argv[i + 1]}/{n}/NotoSans{part}_{n}.ttf')
        cmap, need = font.getBestCmap(), {c for t in caps[lang].values() for c in ''.join(t) if c != '\n'}
        missing = [c for c in need if ord(c) not in cmap]
        assert not missing, (lang, w, missing)
        s = subset.Subsetter()
        s.populate(text=text)
        s.subset(font)
        font.save(f'{sys.argv[3]}/{lang}-{w}.otf')
