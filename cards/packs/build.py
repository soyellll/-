"""packs/*.txt 를 ../packs.js 로 묶는다. 필요한 것: pip install cmudict pypinyin jieba fugashi unidic-lite
영어 발음은 CMU 발음 사전, 중국어 병음은 pypinyin 에서 가져오고, 품사에 따라 달라지는 것은 아래에 직접 적는다."""
import json, os, re, sys, cmudict, fugashi, jieba
from pypinyin import pinyin, lazy_pinyin, Style
VERSION = 3   # 내용을 고치면 올린다. 이미 추가한 단어장에 '새 내용 받기'가 나온다 (app.js 의 PACKV 와 같게)
os.chdir(os.path.dirname(os.path.abspath(__file__)))
POS = {'명': '명사', '동': '동사', '형': '형용사', '부': '부사', '표현': '표현'}
D = cmudict.dict()
V = dict(AA='ɑ', AE='æ', AH='ʌ', AO='ɔ', AW='aʊ', AY='aɪ', EH='e', ER='ɜr', EY='eɪ', IH='ɪ', IY='i', OW='oʊ', OY='ɔɪ', UH='ʊ', UW='u')
K = dict(B='b', CH='tʃ', D='d', DH='ð', F='f', G='ɡ', HH='h', JH='dʒ', K='k', L='l', M='m', N='n', NG='ŋ', P='p', R='r', S='s', SH='ʃ', T='t', TH='θ', V='v', W='w', Y='j', Z='z', ZH='ʒ')
ON = {'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'ɡl', 'ɡr', 'fl', 'fr', 'θr', 'ʃr', 'sp', 'st', 'sk', 'sl', 'sm', 'sn', 'sw', 'tw', 'kw', 'spr', 'str', 'skr', 'spl', 'skw', 'kj', 'mj', 'pj', 'bj', 'fj', 'hj', 'vj'}
# 품사나 뜻에 따라 소리가 달라지거나 사전의 첫 발음이 흔하지 않은 것: CMU 사전에서 고를 번호나 발음
PICK = json.load(open('sounds.json'))
def ipa(word):
    if word in PICK and isinstance(PICK[word], str): return PICK[word]
    ph = D[word][PICK.get(word, 0)]
    out, last = [], -1                      # [소리, 강세]
    for x in ph:
        if x[-1].isdigit():
            b, s = x[:-1], x[-1]; v = V[b]
            if b == 'AH' and s == '0': v = 'ə'
            if b == 'ER' and s == '0': v = 'ər'
            out.append([v, s, 1])
        else: out.append([K[x], '', 0])
    if sum(x[2] for x in out) == 1: return ''.join(x[0] for x in out)
    res = [x[0] for x in out]
    for i, x in enumerate(out):
        if x[2] and x[1] in '12':
            j = i
            while j > 0 and not out[j - 1][2] and (j == i or ''.join(o[0] for o in out[j - 1:i]) in ON) and out[j - 1][0] != 'ŋ': j -= 1
            res[j] = ('ˈ' if x[1] == '1' else 'ˌ') + res[j]
    out = ''.join(res)
    return out.replace('ˌ', '') if len([x for x in ph if x[-1].isdigit()]) == 2 else out
def say(f): return '/' + ' '.join(ipa(w) for w in re.findall(r"[a-z']+", f.lower())) + '/'
IRR = {'withdraw': ('withdrew', 'withdrawn')}
DOUBLE = {'prefer', 'submit', 'ship', 'transfer', 'permit'}
# 불규칙한 말: 과거형, 과거분사
IRREG = {l.split()[0]: l.split()[1:] for l in open('irregular.txt').read().splitlines()}
def verb(w):
    head, _, tail = w.partition(' '); t = ' ' + tail if tail else ''
    w = head
    s = 'does' if w == 'do' else w + 'es' if re.search('(s|sh|ch|x|z)$', w) else w[:-1] + 'ies' if re.search('[^aeiou]y$', w) else w + 's'
    st = w + w[-1] if w in DOUBLE or re.fullmatch('[^aeiou]*[aeiou][bdgmnpt]', w) else w
    if w == 'mean': st = w
    ed = w + 'd' if w.endswith('e') else w[:-1] + 'ied' if re.search('[^aeiou]y$', w) else st + 'ed'
    ing = w[:-1] + 'ing' if re.search('[^eio]e$', w) else st + 'ing'
    past, pp = IRREG.get(w, (ed, ed))
    return f'3인칭 단수: {s}{t} | 과거형: {past}{t} | 과거분사: {pp}{t} | 진행형: {ing}{t} | 미래형: will {w}{t}'
# 셀 수 없거나 늘 복수로 쓰는 말
MASS = set('immigration luggage cash customs change laundry luggage_storage traffic sightseeing admission insurance medicine cold weather trash groceries leftovers dishes customs currency police_station'.split()) - {'currency', 'police_station'}
def noun(w):
    if w.replace(' ', '_') in MASS: return ''
    p = w[:-1] + 'ies' if re.search('[^aeiou]y$', w) else w + 'es' if re.search('(s|sh|ch|x|z)$', w) else w + 's'
    return f'복수형: {p}'
# 형용사: 비교급, 최상급. 여기 없는 것은 more, most 를 쓰거나 비교하지 않는 말
ER = {'spicy': 'spicier spiciest', 'busy': 'busier busiest', 'late': 'later latest', 'chilly': 'chillier chilliest', 'hungry': 'hungrier hungriest', 'full': 'fuller fullest'}
MORE = set('tired upset nervous bored surprised disappointed proud jealous annoying embarrassed comfortable excited humid'.split())
def adj(w):
    if w in ER: a, z = ER[w].split(); return f'비교급: {a} | 최상급: {z}'
    return f'비교급: more {w} | 최상급: most {w}' if w in MORE else ''
FAM = {l.split('|')[0]: l.split('|')[1] for l in open('family.txt', encoding='utf-8').read().splitlines()}
NOUN = {l.split(' ')[0]: l.split(' ', 2)[1:] for l in open('nouns.txt').read().splitlines()}
# 일본어 동사: 1단, 불규칙. 나머지는 5단
ICHI = set('遅れる 降りる 預ける 起きる 寝る 食べる 見る 借りる 忘れる 覚える 始める 開ける 閉める 疲れる'.split())
def ja(f, r, pos):
    if pos == '형' and f.endswith('い') and f not in ('嫌い',):
        return f'부정형: {f[:-1]}くない | 과거형: {f[:-1]}かった | 부사형: {f[:-1]}く'
    if pos != '동': return ''
    s, e = f[:-1], f[-1]
    if f == '来る': return 'ます형: 来ます | て형: 来て | ない형: 来ない | 과거형: 来た'
    if f in ICHI: m, t, n, p = s + 'ます', s + 'て', s + 'ない', s + 'た'
    else:
        i = 'うくぐすつぬぶむる'.index(e); t0 = ['って', 'いて', 'いで', 'して', 'って', 'んで', 'んで', 'んで', 'って'][i]
        if f == '行く': t0 = 'って'
        m, t, n, p = s + 'いきぎしちにびみり'[i] + 'ます', s + t0, s + 'わかがさたなばまら'[i] + 'ない', s + t0[:-1] + {'て': 'た', 'で': 'だ'}[t0[-1]]
    return f'ます형: {m} | て형: {t} | ない형: {n} | 과거형: {p}'
def rows(file, n):
    out = [l.split('|') for l in open(file + '.txt', encoding='utf-8').read().splitlines()]
    assert all(len(r) == n for r in out), [r for r in out if len(r) != n]
    return out
def more(file):
    """more/*.txt: 단어|예문2|뜻|예문3|뜻|쓰는 상황|비슷한 말(영어) 또는 함께 쓰는 말|도움말|그림문자"""
    return {r[0]: r[1:] for r in rows('more/' + file, 9)}
def three(e, x, m, read=None):
    es, xs = [e, m[0], m[2]], [x, m[1], m[3]]
    return dict(e='\n'.join(es), x='\n'.join(xs), **({'r': '\n'.join(map(read, es))} if read else {}))
def opposite(h):
    """'반대 …' 만 적은 도움말은 비슷한 말·반대말 칸으로 보낸다"""
    return dict(y=h) if re.match('반대[^,.]*$', h) and not h.endswith('다') else dict(h=h)
def en(file):
    M = more(file)
    for f, o, b, e, x, k, t in rows(file, 7):
        m = M[f]; v = verb(f) if o == '동' else noun(f) if o == '명' else adj(f) if o == '형' else ''
        v = ' | '.join(z for z in (v, '명사: {}({})'.format(*NOUN[f]) if file == 'toeic' and f in NOUN else '', FAM.get(f, '')) if z)
        yield dict(f=f, b=b, o=POS[o], p=say(f), **three(e, x, m), k=k, v=v, w=m[4], y=m[5], h=m[6], i=m[7], t=t.replace(' ', ''))
TAG = fugashi.Tagger()
KATA = str.maketrans({chr(c): chr(c - 96) for c in range(0x30a1, 0x30f7)})
FIX = json.load(open('readings.json', encoding='utf-8'))   # 사전이 잘못 읽은 예문
# 사전이 고른 읽기를 회화에서 쓰는 읽기로 고치고, 떨어진 말마디를 붙인다. [예문에 있는 말, 사전 읽기, 바른 읽기]
JA_FIX = [l.split('|') for l in open('ja-fix.txt', encoding='utf-8').read().splitlines()]
def ja_read(s):
    """일본어 문장을 가나로. 말마디마다 띄운다."""
    if s in FIX: return FIX[s]
    out = last = ''
    for w in TAG(s):
        t = w.surface; k = getattr(w.feature, 'kana', None) or t
        k = t if re.fullmatch('[ぁ-んァ-ヶー]+', t) else k.translate(KATA) if k and k != '*' else t
        new = w.feature.pos1 not in ('助詞', '助動詞', '接尾辞', '補助記号') and not (w.feature.pos2 == '非自立可能' and w.feature.pos1 == '動詞' and last == '接続助詞' and t[0] not in '行来') and out and not re.search('[「（]$', out) and not getattr(ja_read, 'pre', False)
        ja_read.pre = w.feature.pos1 == '接頭辞'; last = w.feature.pos2
        out += (' ' if new else '') + k
    ja_read.pre = False
    out = re.sub(r'(?<!\S)(いち|に|さん|よ|ろく|しち|なな|はち|きゅう|じゅう|さんじゅう|なん) (じ|ばん|まい|ふん|かい|えん)(?!つ)', r'\1\2', out)
    for src, x, y in JA_FIX:
        if src in s: out = re.sub(x, y, out)
    return out
def jp(file):
    M = more(file)
    for f, r, o, b, e, x, t in rows(file, 7):
        m = M[f]; yield dict(f=f, b=b, o=POS[o], p=r, **three(e, x, m, ja_read), v=ja(f, r, o), w=m[4], k=m[5], **opposite(m[6]), i=m[7], t=t.replace(' ', ''))
jieba.setLogLevel(60)
ZH_FIX = [l.split('|') for l in open('zh-fix.txt', encoding='utf-8').read().splitlines()]
def zh_read(s):
    """중국어 문장을 병음으로. 낱말마다 띄우고 첫 글자를 크게 쓴다."""
    if s in FIX: return FIX[s]
    out = ''
    for w in jieba.cut(s):
        if not re.search('[\u4e00-\u9fff]', w): out += (' ' if re.match('\\w', w) and out else '') + w; continue
        one = PICK.get(w) or ''.join(("'" if n and re.match('[aeoāáǎàēéěèōóǒò]', y) else '') + y for n, y in enumerate(lazy_pinyin(w, style=Style.TONE)))
        out += (' ' if out and not out.endswith(('“', ' ')) else '') + one
    out = re.sub(' ?([，。？！；：、])', lambda m: {'，': ', ', '。': '.', '？': '?', '！': '!', '；': '; ', '：': ': ', '、': ', '}[m[1]], out)
    out = re.sub(' +', ' ', out).strip()
    out = re.sub('(^|[.!?] )(\\w)', lambda m: m[1] + m[2].upper(), out)
    for x, y in ZH_FIX: out = out.replace(x, y)
    # 一: 4성 앞에서는 yí, 나머지 앞에서는 yì. 세는 말과 함께 쓴 것만 고친다
    out = re.sub(r'\b([Yy])ī ?(liàng|jiàn)\b', r'\1í \2', out); out = re.sub(r'\b([Yy])ī ?(wǎn|tiáo|pán|bēi|jīn|píng|jiā|zhāng|zhǒng)\b', r'\1ì \2', out)
    return out
def zh(file):
    M = more(file)
    for f, o, b, e, x, t in rows(file, 6):
        m = M[f]; yield dict(f=f, b=b, o=POS[o], p=PICK.get(f) or ''.join(s[0] for s in pinyin(f, style=Style.TONE)), **three(e, x, m, zh_read), w=m[4], k=m[5], **opposite(m[6]), i=m[7], t=t.replace(' ', ''))
PICS = json.load(open('pics.json', encoding='utf-8')) if os.path.exists('pics.json') else {}
def ko(file):
    """이름|때|시대|핵심 (줄마다 / 로 나누고 외울 말은 **)|헷갈리는 점|더 알아 둘 것"""
    for l in open(file + '.txt', encoding='utf-8').read().splitlines():
        f, j, t, b, h, k = (l.split('|') + [''])[:6]
        yield dict(f=f, j=j, b=b.replace(' / ', '\n'), h=h, k=k, t=t.replace(' ', ''), **({'img': 'p:' + PICS[f]['file'] + '|' + PICS[f]['credit']} if f in PICS else {}))
def kana(kata):
    """히라가나|가타카나|소리|로마자|낱말|뜻|낱말|뜻|도움말|도움말"""
    for i, l in enumerate(open('kana.txt', encoding='utf-8').read().splitlines()):
        r = l.split('|'); f, other, (e, x), h = r[kata], r[1 - kata], r[6:8] if kata else r[4:6], r[9 if kata else 8]
        yield dict(f=f, b=r[2], e=e, x=x, r=e, h=f"로마자 {r[3]}. {'히라가나' if kata else '가타카나'}로는 {other}." + (' ' + h if h else ''), t='기본글자' if i < 46 else '탁음' if i < 71 else '요음')
# ---------- 프랑스어 ----------
def frabc():
    """글자|소리|분류|낱말|낱말 읽기|뜻|도움말"""
    for f, b, t, e, r, x, h in rows('fr-abc', 7): yield dict(f=f, b=b, e=e, r=r, x=x, h=h, t=t.replace(' ', ''))
FRV = {'parler': 'parle parlez', 'comprendre': 'comprends comprenez', 'aller': 'vais allez va', 'réserver': 'réserve réservez', 'manger': 'mange mangez', 'boire': 'bois buvez', 'commander': 'commande commandez', 'acheter': 'achète achetez', 'payer': 'paie payez paye', 'essayer': 'essaie essayez'}
FRF = {'délicieux': 'délicieuse', 'cher': 'chère', 'petit': 'petite', 'grand': 'grande', 'ouvert': 'ouverte', 'fermé': 'fermée', 'perdu': 'perdue'}
def fr():
    """단어|한글 발음|발음 기호|품사(남·여는 명사의 성)|뜻|분류|그림문자|예문|읽기|뜻|예문|읽기|뜻|도움말"""
    for f, s, p, o, b, t, i, e1, r1, x1, e2, r2, x2, h in rows('fr-travel', 14):
        v = ''
        if f in FRV: a = FRV[f].split(); v = f'나 (je): {a[0]} | 당신 (vous): {a[1]}' + (f' | 우리 (on): {a[2]}' if len(a) > 2 and f == 'aller' else f' | 다른 꼴: {a[2]}' if len(a) > 2 else '')
        elif f in FRF: v = f'여성형: {FRF[f]}'
        elif f == 'petit-déjeuner': v = '복수형: petits-déjeuners'
        elif o in '남여' and f != 'argent' and not f.endswith(('s', 'x', 'eau')) and ' ' not in f: v = f'복수형: {f}s' if f != 'hôpital' else '복수형: hôpitaux'
        elif f == 'cadeau': v = '복수형: cadeaux'
        yield dict(f=f, b=b, o={'남': '남성 명사', '여': '여성 명사'}.get(o) or POS[o], p=f'{s} /{p}/', e=e1 + '\n' + e2, x=x1 + '\n' + x2, r=r1 + '\n' + r2, v=v, h=h, i=i, t=t.replace(' ', ''))
# ---------- 한국어 (외국인용). 뜻은 화면 언어에 맞춰 L 에서 꺼낸다 ----------
CHO, JUNG, JONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'
RC = dict(zip(CHO, 'g kk n d tt r m b pp s ss  j jj ch k t p h'.split(' ')))
RV = dict(zip(JUNG, 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' ')))
SPLIT = {'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ', 'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ'}
STOP = {**dict.fromkeys('ㄱㅋㄲㄳㄺ', 'ㄱ'), **dict.fromkeys('ㄷㅌㅅㅆㅈㅊㅎ', 'ㄷ'), **dict.fromkeys('ㅂㅍㅄㄿ', 'ㅂ'), **dict.fromkeys('ㄹㄼㄽㄾㅀ', 'ㄹ'), **dict.fromkeys('ㅁㄻ', 'ㅁ'), **dict.fromkeys('ㄴㄵㄶ', 'ㄴ'), 'ㅇ': 'ㅇ', ' ': ' '}
def rr(text):
    """소리 나는 대로 적는 로마자 표기(국립국어원 로마자 표기법)"""
    text = text.replace('서울역', '서울력').replace('못 먹', '몬 먹').replace('2호선', '이호선')
    out = ''
    for w in re.split('([가-힣]+)', text):
        if not re.match('[가-힣]', w): out += w; continue
        L = [[CHO[(ord(c) - 0xac00) // 588], JUNG[(ord(c) - 0xac00) % 588 // 28], JONG[(ord(c) - 0xac00) % 28]] for c in w]
        for a, b in zip(L, L[1:]):
            f, n = a[2], b[0]
            if f == ' ': continue
            if n == 'ㅇ' and f != 'ㅇ':
                keep, move = (SPLIT[f][0], SPLIT[f][1]) if f in SPLIT else (' ', f)
                if move == 'ㅎ': move = keep if keep != ' ' else 'ㅇ'; keep = ' '
                elif move in 'ㄷㅌ' and b[1] == 'ㅣ': move = {'ㄷ': 'ㅈ', 'ㅌ': 'ㅊ'}[move]
                a[2], b[0] = keep, move; continue
            if f in 'ㅎㄶㅀ':
                a[2] = {'ㅎ': ' ', 'ㄶ': 'ㄴ', 'ㅀ': 'ㄹ'}[f]
                if n in 'ㄱㄷㅈ': b[0] = {'ㄱ': 'ㅋ', 'ㄷ': 'ㅌ', 'ㅈ': 'ㅊ'}[n]
                elif n == 'ㅅ': pass
                elif f == 'ㅎ': a[2] = 'ㄴ' if n == 'ㄴ' else 'ㄷ'
                continue
            s = STOP[f]
            if n == 'ㅎ' and s in 'ㄱㄷㅂ': a[2] = ' '; b[0] = 'ㅊ' if f == 'ㅈ' else {'ㄱ': 'ㅋ', 'ㄷ': 'ㅌ', 'ㅂ': 'ㅍ'}[s]; continue
            if n == 'ㄹ' and s in 'ㄱㄷㅂㅁㅇ': n = b[0] = 'ㄴ'
            if n in 'ㄴㅁ' and s in 'ㄱㄷㅂ': s = {'ㄱ': 'ㅇ', 'ㄷ': 'ㄴ', 'ㅂ': 'ㅁ'}[s]
            if s + n in ('ㄴㄹ', 'ㄹㄴ', 'ㄹㄹ'): s, b[0] = 'ㄹ', 'l'
            a[2] = s
        for c, v, f in L: out += ('l' if c == 'l' else RC[c]) + RV[v] + {'ㄱ': 'k', 'ㄷ': 't', 'ㅂ': 'p', 'ㄹ': 'l', 'ㅁ': 'm', 'ㄴ': 'n', 'ㅇ': 'ng', ' ': ''}[STOP[f]]
    return out
for a, b in {'감사합니다': 'gamsahamnida', '안녕하세요': 'annyeonghaseyo', '괜찮아요': 'gwaenchanayo', '없어요': 'eopseoyo', '몇 층이에요?': 'myeot cheungieyo?', '왼쪽 문이 열립니다': 'oenjjok muni yeollimnida', '한국어': 'hangugeo', '박물관': 'bangmulgwan', '입장료': 'ipjangnyo', '맛있어요': 'masisseoyo', '같이': 'gachi', '신라': 'silla', '좋고': 'joko', '잃어버렸어요': 'ireobeoryeosseoyo', '읽어요': 'ilgeoyo', '편의점': 'pyeonuijeom'}.items(): assert rr(a) == b, (a, rr(a), b)
LG = ('en', 'zh', 'ja')
KPOS = {'n': ('noun', '名词', '名詞'), 'v': ('verb', '动词', '動詞'), 'j': ('adjective', '形容词', '形容詞'), 'a': ('adverb', '副词', '副詞'), 'p': ('phrase', '常用语', '表現')}
KTAG = dict(greet=('Greetings', '问候', 'あいさつ'), move=('Transport', '交通', '交通'), way=('Directions', '问路', '道案内'), stay=('Hotel', '住宿', '宿泊'), food=('Food', '餐厅', '食事'), shop=('Shopping', '购物', '買い物'), see=('Sightseeing', '观光', '観光'), help=('Emergency', '紧急情况', '緊急'))
# 존댓말, 과거, 이름씨 앞
KV = {l[0]: l[1:] for l in (x.split() for x in '''갈아타다 갈아타요 갈아탔어요 갈아타는/내리다 내려요 내렸어요 내리는/타다 타요 탔어요 타는/가깝다 가까워요 가까웠어요 가까운/멀다 멀어요 멀었어요 먼/맛있다 맛있어요 맛있었어요 맛있는/맵다 매워요 매웠어요 매운/먹다 먹어요 먹었어요 먹는/마시다 마셔요 마셨어요 마시는/배고프다 배고파요 배고팠어요 배고픈/비싸다 비싸요 비쌌어요 비싼/싸다 싸요 쌌어요 싼/깎다 깎아요 깎았어요 깎는/크다 커요 컸어요 큰/작다 작아요 작았어요 작은/아프다 아파요 아팠어요 아픈/잃어버리다 잃어버려요 잃어버렸어요 잃어버린'''.split('/'))}
KV['입어 보다'] = ['입어 봐요', '입어 봤어요', '입어 본']
KFORM = (('Polite', 'Past', 'Before a noun'), ('敬语', '过去时', '名词前'), ('丁寧形', '過去形', '連体形'))
def kotravel():
    """단어|영어|중국어|일본어|품사|분류|그림문자|예문|영어|중국어|일본어|예문|영어|중국어|일본어"""
    for r in rows('ko-travel', 15):
        f, v = r[0], KV.get(r[0]); L = {}
        for n, l in enumerate(LG): L[l] = dict(b=r[1 + n], x=r[8 + n] + '\n' + r[12 + n], o=KPOS[r[4]][n], t=KTAG[r[5]][n], **({'v': ' | '.join(f'{a}: {b}' for a, b in zip(KFORM[n], v))} if v else {}))
        yield dict(f=f, p=rr(f), e=r[7] + '\n' + r[11], r=rr(r[7]) + '\n' + rr(r[11]), i=r[6], L=L)
HT = dict(c=('Basic consonants', '基本辅音', '基本子音'), a=('Strong consonants', '送气音', '激音'), t=('Tense consonants', '紧音', '濃音'), v=('Basic vowels', '基本元音', '基本母音'), w=('Combined vowels', '复合元音', '合成母音'))
HH = dict(a=('Say it with a clear puff of air. Hold your hand in front of your mouth to feel it.', '发音时要送气，把手放在嘴前能感觉到气流。', '息を強く出して発音します。口の前に手を当てると息を感じます。'),
          t=('Tighten your throat and let out no air.', '喉咙收紧，不送气。', 'のどを詰めて、息を出さずに発音します。'))
def hangul():
    """글자|소리|일본어로 적은 소리|낱말|영어|중국어|일본어|갈래"""
    for f, b, j, e, *x, g in rows('hangul', 8):
        yield dict(f=f, e=e, r=rr(e), L={l: dict(b=b if l == 'en' else f'{b}（{j}）' if l == 'ja' else re.sub(', (as|like|sounds like) .*', '', b).replace('silent, -ng at the end', '不发音，收音为 -ng').replace(' with a puff of air', '（送气）').replace(' (tense)', '（紧音）').replace(', with round lips', '（圆唇）').replace(', lips spread', '（展唇）'), x=x[n], t=HT[g][n], **({'h': HH[g][n]} if g in HH else {})) for n, l in enumerate(LG)})
# ---------- 외국어 화면. 자기 나라 말을 뺀 단어장의 뜻과 예문 번역은 tr/ 에 있다 ----------
# tr/단어장.언어.txt: 단어|뜻|예문 뜻 1|2|3,  tr/fr-travel.txt: 단어|(뜻|예문 뜻|예문 뜻) 영·중·일
# tr/kana.txt: 히라가나|영어 낱말|영어 낱말(가타카나)|중국어|중국어,  tr/fr-abc.txt: 글자|소리(영)|발음 기호|뜻(영)|뜻(중)|소리(일)|뜻(일)
TAGS = {k: v.split('/') for k, v in (x.split('=') for x in """예약=Reservations/预订/予約;문서=Documents/文件/書類;회의=Meetings/会议/会議;서비스=Service/服务/サービス;채용=Hiring/招聘/採用;주문=Orders/订购/注文;경영=Management/经营/経営;시설=Facilities/设施/施設
공항=Airport/机场/空港;돈=Money/钱/お金;숙소=Hotel/住宿/宿泊;식당=Food/餐厅/食事;교통=Transport/交通/交通;길=Directions/问路/道案内;길찾기=Directions/问路/道案内;관광=Sightseeing/观光/観光;쇼핑=Shopping/购物/買い物;긴급=Emergency/紧急情况/緊急;바로쓰는말=Useful phrases/常用句/すぐ使える表現;인사=Greetings/问候/あいさつ
자주쓰는말=Common words/常用词/よく使う言葉;생각=Thinking/想法/考え;기분=Feelings/心情/気持ち;하루=Daily routine/日常/一日;집=Home/家/家;행동=Actions/动作/行動;약속=Plans/约会/約束;날씨·몸=Weather and body/天气和身体/天気と体;시간=Time/时间/時間;사람=People/人/人;일과약속=Work and plans/工作和约会/仕事と約束;몸과날씨=Body and weather/身体和天气/体と天気
기본글자=Basic characters/基本字/基本の文字;탁음=Voiced sounds/浊音/濁音;요음=Combined sounds/拗音/拗音;알파벳=Alphabet/字母/アルファベット;부호=Accent marks/符号/記号;모음묶음=Vowel groups/元音组合/母音の組み合わせ;콧소리=Nasal sounds/鼻音/鼻に抜ける音;자음묶음=Consonant groups/辅音组合/子音の組み合わせ""".replace('\n', ';').split(';'))}
TAGS.update({'모음 묶음': TAGS['모음묶음'], '자음 묶음': TAGS['자음묶음']})
WORD = {k: v.split('/') for k, v in (x.split('=') for x in """동사=verb/动词/動詞;명사=noun/名词/名詞;형용사=adjective/形容词/形容詞;부사=adverb/副词/副詞;표현=phrase/常用语/表現;남성 명사=masculine noun/阳性名词/男性名詞;여성 명사=feminine noun/阴性名词/女性名詞;접속사=conjunction/连词/接続詞
3인칭 단수=He, she, it/第三人称单数/三人称単数;과거형=Past/过去式/過去形;과거분사=Past participle/过去分词/過去分詞;진행형=-ing/进行式/進行形;미래형=Future/将来时/未来形;복수형=Plural/复数/複数形;비교급=Comparative/比较级/比較級;최상급=Superlative/最高级/最上級;부정형=Negative/否定形/否定形;부사형=Adverb form/副词形/副詞形;여성형=Feminine/阴性/女性形;다른 꼴=Other form/其他形式/ほかの形
나 (je)=I (je)/我（je）/私 (je);당신 (vous)=You (vous)/您（vous）/あなた (vous);우리 (on)=We (on)/我们（on）/私たち (on);ます형=ます form/ます形/ます形;て형=て form/て形/て形;ない형=ない form/ない形/ない形;비슷=Similar/近义/類義;반대=Opposite/反义/反対""".replace('\n', ';').split(';'))}
HAN = re.compile('[가-힣]')
def abroad(id, cards):
    """카드마다 L[언어]를 붙인다. 한국어로 적은 쓰는 상황과 도움말은 넣지 않고, 함께 쓰는 말은 한국어 풀이를 뺀다."""
    cards = list(cards); T = {}
    if id in ('kana-hira', 'kana-kata'):
        k = id == 'kana-kata'; src = open('kana.txt', encoding='utf-8').read().splitlines(); own = rows('tr/kana', 5); assert [l.split('|')[0] for l in src] == [l[0] for l in own]
        for c, l, m in zip(cards, src, own):
            r = l.split('|')
            for n, g in enumerate(('en', 'zh')): T[c['f'], g] = dict(b=r[3], x=m[1 + 2 * n + k], h=(('Hiragana: ', '平假名：')[n] if k else ('Katakana: ', '片假名：')[n]) + r[1 - k])
            assert all(bool(m[1 + 2 * n + k]) == bool(c['e']) for n in (0, 1)), l
    elif id == 'fr-abc':
        for f, e, ipa, xe, xz, j, xj in rows('tr/fr-abc', 7): T[f, 'en'], T[f, 'zh'], T[f, 'ja'] = dict(b=e, x=xe), dict(b=f'/{ipa}/', x=xz), dict(b=j, x=xj)
    elif id == 'fr-travel':
        for r in rows('tr/fr-travel', 10):
            for n, g in enumerate(LG): T[r[0], g] = dict(b=r[1 + 3 * n], x='\n'.join(r[2 + 3 * n:4 + 3 * n]))
    else:
        for g in LG:
            if os.path.exists(f'tr/{id}.{g}.txt'):
                for r in rows(f'tr/{id}.{g}', 5): T[r[0], g] = dict(b=r[1], x='\n'.join(r[2:]))
    langs = {g for _, g in T}; assert len(T) == len(cards) * len(langs), (id, len(T))
    for c in cards:
        L = {}
        for n, g in enumerate(LG):
            if g not in langs: continue
            o = T[c['f'], g]; assert o['b'] and (o['x'].count('\n') == c['e'].count('\n')), (id, c['f'], g)
            if c.get('o'): o['o'] = WORD[c['o']][n]
            if c.get('t'): o['t'] = TAGS[c['t']][n]
            if c.get('v'): o['v'] = ' | '.join(f"{WORD[a][n]}: {re.sub(' ?[(][^)]*[가-힣][^)]*[)]', '', b)}" for a, b in (z.split(': ', 1) for z in c['v'].split(' | ')))
            if c.get('y'): o['y'] = ' / '.join(z for z in (re.sub('^(비슷|반대) ', lambda m: WORD[m[1]][n] + ' ', z) for z in c['y'].split(' / ')) if not HAN.search(z))
            if id == 'fr-travel': o['p'] = '/' + c['p'].split(' /')[1]
            elif c.get('p'): o['p'] = c['p']
            if c.get('k'): o['k'] = re.sub(r' ?\S*[가-힣].*', '', c['k']); assert o['k'], c['k']
            if c.get('r') and not HAN.search(c['r']): o['r'] = c['r']
            assert not HAN.search(json.dumps(o, ensure_ascii=False)), (id, c['f'], g, o)
            L[g] = {k: v for k, v in o.items() if v}
        c['L'] = L
    return cards
# ---------- 일본어 한자: 훈음과 한자마다 나눈 읽는 법. texts.js의 KANJI, YOMI 줄과 설정에서 보는 라이선스(LICENSES) 줄을 바꾼다 ----------
def kanji(out):
    K = dict(l.rstrip('\n').split(' ', 1) for l in open('kanji.txt', encoding='utf-8')); Y = {}
    for l in open('yomi.txt', encoding='utf-8'):
        if l[0] != '#': Y.update(x.split('=') for x in l.split())
    han = re.compile('[㐀-鿿々]'); used = ''
    for p in out:
        if p['lang'] != 'ja-JP' or p['id'].startswith('kana'): continue
        for c in p['cards']:
            used += c['f'] + c['e']
            if han.search(c['f']): Y.setdefault(c['f'], c['p'])
    assert not set(han.findall(used)) - set(K), set(han.findall(used)) - set(K)
    for a, b in Y.items(): assert '|' not in b or len(b.split('|')) == len(a), a
    s = open('../texts.js', encoding='utf-8').read(); s = re.sub(r'\nwindow\.(KANJI|YOMI|LICENSES) = .*', '', s); at = s.index('\nwindow.SHAPES')
    out = ''.join(f'\nwindow.{n} = {json.dumps(v, ensure_ascii=False, separators=(",", ":"))};' for n, v in (('KANJI', {k: v.split('|') for k, v in K.items()}), ('YOMI', Y), ('LICENSES', '\n\n'.join(re.sub(r'(?<=\S) ?\n(?=[a-z])', ' ', open(f, encoding='utf-8').read().strip().replace('.=====', '.\n\n=====')) for f in ('../vendor/LICENSES.txt', '../ios/offline/LICENSES.txt')))))
    open('../texts.js', 'w', encoding='utf-8').write(s[:at] + out + s[at:])
# ---------- 처음 안내와 글자표 ----------
INTRO = json.load(open('intro.json', encoding='utf-8'))
say4 = lambda ko, en, zh, ja='': dict(ko=ko, en=en, zh=zh, **({'ja': ja} if ja else {}))
def kchart(k):
    R = [l.split('|') for l in open('kana.txt', encoding='utf-8').read().splitlines()]; c = [[r[k], say4(r[2].split(' ')[0], r[3], r[3])] for r in R]
    a = c[:35] + [c[35], 0, c[36], 0, c[37]] + c[38:43] + [c[43], 0, 0, 0, c[44], c[45]]
    return [dict(t=say4('기본 글자', 'Basic characters', '基本字'), n=5, s=say4('맨 왼쪽 줄을 위에서 아래로 ‘아카사타나 하마야라와’로 외우면, 나머지는 옆으로 ‘아이우에오’만 붙이면 됩니다.', 'Learn the first column from top to bottom, then read across: a, i, u, e, o.', '先从上到下记住最左边一列，再横着读 a、i、u、e、o。'), c=a), dict(t=say4('탁음', 'Voiced sounds', '浊音'), n=5, s=say4('점 두 개(゛)나 동그라미(゜)를 붙이면 소리가 바뀝니다.', 'Two dots (゛) or a small circle (゜) change the sound.', '加上两点（゛）或圆圈（゜），读音就会改变。'), c=c[46:71]), dict(t=say4('요음', 'Combined sounds', '拗音'), n=3, s=say4('い단 글자 뒤에 작은 ゃ, ゅ, ょ를 붙여 한 소리로 읽습니다.', 'A small ゃ, ゅ or ょ after a character from the i column makes one sound.', '在い段字后面加上小写的 ゃ、ゅ、ょ，合读成一个音。'), c=c[71:])]
def frchart():
    R = rows('fr-abc', 7); X = {l[0]: l for l in rows('tr/fr-abc', 7)}; cut = lambda a: re.split('[ （]', a)[0]
    return [dict(t=say4(t, *TAGS[t]), n=n, c=[[r[0], say4(r[1] if t == '부호' else r[1].split(' (')[0], cut(X[r[0]][1]), '/' + X[r[0]][2] + '/', cut(X[r[0]][5]))] for r in R if r[2] == t]) for t, n in (('알파벳', 5), ('부호', 4), ('모음 묶음', 3), ('콧소리', 3), ('자음 묶음', 3))]
def hchart():
    R = rows('hangul', 8); tr = lambda a: dict(zip(('en', 'zh', 'ja'), a)); C5 = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'; V6 = 'ㅏㅓㅗㅜㅡㅣ'
    out = [dict(t=tr(HT[g]), n=5, c=[[r[0], re.split('[, ]', r[1])[0].replace('silent', '-')] for r in R if r[7] == g]) for g in 'vcatw']
    return out + [dict(t=dict(en='Consonant + vowel', zh='辅音 + 元音', ja='子音 + 母音'), n=6, c=[[x, rr(x)] for a in C5 for b in V6 for x in [chr(0xac00 + CHO.index(a) * 588 + JUNG.index(b) * 28)]])]
CHART = {'kana-hira': kchart(0), 'kana-kata': kchart(1), 'fr-abc': frchart(), 'hangul': hchart()}
NAMES = {'toeic': dict(zh=('托业高频动词', '题目中常见的动词及其变化形式'), ja=('TOEIC 頻出動詞', '問題によく出る動詞と活用形')),
         'en-travel': dict(zh=('旅游英语', '机场、住宿、餐厅、问路、紧急情况'), ja=('旅行の英語', '空港、宿泊、食事、道案内、緊急')),
         'en-daily': dict(zh=('日常英语', '每天的事、心情和聊天常用词'), ja=('日常の英語', '毎日のこと、気持ち、会話でよく使う言葉')),
         'kana-hira': dict(en=('Japanese Hiragana', 'The basic script. Start here'), zh=('日语平假名', '最先要学的文字')),
         'kana-kata': dict(en=('Japanese Katakana', 'For words from other languages. After hiragana'), zh=('日语片假名', '用来写外来语，学完平假名再学')),
         'ja-travel': dict(en=('Japanese for Travel', 'Airport, transport, food, shopping, emergencies'), zh=('旅游日语', '机场、交通、餐厅、购物、紧急情况')),
         'ja-daily': dict(en=('Everyday Japanese', 'Basic verbs, adjectives, and common words'), zh=('日常日语', '基础动词、形容词和常用词')),
         'zh-travel': dict(en=('Chinese for Travel', 'Airport, transport, food, shopping, emergencies'), ja=('旅行の中国語', '空港、交通、食事、買い物、緊急')),
         'fr-abc': dict(en=('French Alphabet', 'How to read letters, accents, and letter groups'), zh=('法语字母', '字母、符号和字母组合的读法'), ja=('フランス語の文字', 'アルファベット、記号、文字の組み合わせの読み方')),
         'fr-travel': dict(en=('French for Travel', 'Greetings, transport, hotel, food, shopping, emergencies'), zh=('旅游法语', '问候、交通、住宿、餐厅、购物、紧急情况'), ja=('旅行のフランス語', 'あいさつ、交通、宿泊、食事、買い物、緊急')),
         'hangul': dict(en=('Korean Hangul', 'The 40 letters of the Korean alphabet. Start here'), zh=('韩语字母', '40 个韩文字母，初学者从这里开始'), ja=('韓国語の文字', '文字は40個。初めての方はここから')),
         'ko-travel': dict(en=('Korean for Travel', 'Transport, directions, food, shopping, emergencies'), zh=('旅游韩语', '交通、问路、餐厅、购物、紧急情况'), ja=('旅行の韓国語', '交通、道案内、食事、買い物、緊急'))}
PACKS = [
    ('toeic', '토익 빈출 동사', 'en-US', 'exam', '지문과 문제에 자주 나오는 동사와 활용형', en('toeic')),
    ('en-travel', '여행 영어', 'en-US', 'travel', '공항, 숙소, 식당, 길 찾기, 긴급 상황', en('en-travel')),
    ('en-daily', '일상 영어', 'en-US', 'talk', '매일 하는 일과 기분, 대화에 자주 나오는 말', en('en-daily')),
    ('kana-hira', '일본어 히라가나', 'ja-JP', '', '가장 먼저 배우는 글자', kana(0)),
    ('kana-kata', '일본어 가타카나', 'ja-JP', '', '외래어를 적는 글자. 히라가나 다음에', kana(1)),
    ('ja-travel', '여행 일본어', 'ja-JP', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', jp('ja-travel')),
    ('ja-daily', '일상 일본어', 'ja-JP', 'talk', '기초 동사와 형용사, 자주 쓰는 말', jp('ja-daily')),
    ('zh-travel', '여행 중국어', 'zh-CN', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', zh('zh-travel')),
    ('fr-abc', '프랑스어 알파벳', 'fr-FR', '', '알파벳, 부호, 글자 묶음을 읽는 법', frabc()),
    ('fr-travel', '여행 프랑스어', 'fr-FR', 'travel', '인사, 교통, 숙소, 식당, 쇼핑, 긴급 상황', fr()),
    ('hangul', '한국어 한글', 'ko-KR', '', '한국어를 배우는 외국인용. 자음과 모음', hangul()),
    ('ko-travel', '여행 한국어', 'ko-KR', 'travel', '한국어를 배우는 외국인용. 뜻은 영어·중국어·일본어', kotravel()),
    ('history', '한국사 핵심 주제', 'ko-KR', 'exam', '한국사능력검정시험에 되풀이해 나오는 주제, 시대순', ko('history')),
]
# 앞 판에서 틀렸던 내용 {단어장: {단어: {칸: 옛 내용}}}. 사용자가 고치지 않은 칸만 '새 내용 받기'로 바뀐다
WAS = json.load(open('was.json', encoding='utf-8'))
out = [dict(id=i, name=n, lang=l, use=u, note=m, cards=[{k: v for k, v in c.items() if v} for c in (abroad(i, cs) if i in NAMES and l != 'ko-KR' else cs)], **({'names': NAMES[i]} if i in NAMES else {}), **({'was': WAS[i]} if i in WAS else {}), **({'intro': INTRO[i], 'chart': CHART[i]} if i in INTRO else {})) for i, n, l, u, m, cs in PACKS]
with open('../packs.js', 'w', encoding='utf-8') as w:
    w.write('/* packs/build.py 가 만든 파일. 고치려면 packs/*.txt 를 고치고 다시 만든다. */\nwindow.PACKV = ' + str(VERSION) + ';\nwindow.PACKS = [\n' + ',\n'.join('{' + ', '.join(f'"{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in p.items() if k != 'cards') + ', "cards": [\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in p['cards']) + ']}' for p in out) + '];\n')
print([(p['name'], len(p['cards'])) for p in out])
kanji(out)
