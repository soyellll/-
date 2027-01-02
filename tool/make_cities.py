"""여행 이름에 쓰는 도시표를 만든다:
  python3 tool/make_cities.py <geonamescache wheel> <ne_10m_populated_places.zip>

원본은 GeoNames(CC BY 4.0)와 Natural Earth(공개 자료, 다른 언어 이름). 한글 이름이 있는 도시만 쓰고,
없으면 아주 큰 도시만 원래 이름으로 넣는다.
결과: assets/cities.tsv (위도, 경도, 인구, 나라, 한국어, 영어, 일본어, 중국어 간체, 번체). 모르는 언어는 비워 둔다.
"""
import json, math, os, re, struct, sys, unicodedata, zipfile

from opencc import OpenCC  # pip install opencc

rows = json.load(zipfile.ZipFile(sys.argv[1]).open('geonamescache/data/cities5000.json')).values()

# 한글 이름이 여럿이거나 없는 곳. (나라, 원래 이름) → 이름
FIX = {
    ('KR', 'Seoul'): '서울', ('KR', 'Seogwipo'): '서귀포', ('KR', 'Tongyeong'): '통영', ('KR', 'Donghae City'): '동해',
    ('KR', 'Buan'): '부안', ('KR', 'Eisen'): '연천', ('KR', 'Munsan'): '파주', ('KR', 'Kimje'): '김제', ('KR', 'Muan'): '무안',
    ('KR', 'Jungpyong'): '증평', ('KR', 'Kwangyang'): '', ('KR', 'Masan'): '창원',
    ('AT', 'Vienna'): '빈', ('AU', 'Melbourne'): '멜버른', ('AU', 'Cairns'): '케언스', ('CN', 'Shanghai'): '상하이',
    ('CN', 'Beijing'): '베이징', ('CN', 'Nanjing'): '난징', ('CN', 'Hangzhou'): '항저우', ('CN', 'Guangzhou'): '광저우',
    ('CN', 'Tianjin'): '톈진', ('CN', 'Shenzhen'): '선전', ('CN', 'Dalian'): '다롄', ('CN', 'Yantai'): '옌타이',
    ('CN', 'Weihai'): '웨이하이', ('CN', 'Shenyang'): '선양', ('CN', 'Changchun'): '창춘', ('CN', 'Yanji'): '옌지',
    ('CN', 'Shaoxing'): '사오싱', ('CN', 'Lhasa'): '라싸', ('IT', 'Venice'): '베네치아', ('IT', 'Florence'): '피렌체',
    ('IT', 'Turin'): '토리노', ('JP', 'Tokyo'): '도쿄', ('KH', 'Siem Reap'): '씨엠립', ('MX', 'Cancún'): '칸쿤',
    ('MX', 'Mexico City'): '멕시코시티', ('GT', 'Guatemala City'): '과테말라시티', ('PA', 'Panama City'): '파나마시티',
    ('MY', 'Kota Kinabalu'): '코타키나발루', ('MN', 'Ulan Bator'): '울란바토르', ('RU', 'Saint Petersburg'): '상트페테르부르크',
    ('TH', 'Phuket'): '푸껫', ('TR', 'Istanbul'): '이스탄불', ('TW', 'Taipei'): '타이베이', ('US', 'Los Angeles'): '로스앤젤레스',
    ('US', 'San Diego'): '샌디에이고', ('US', 'San Francisco'): '샌프란시스코', ('US', 'San Jose'): '새너제이',
    ('US', 'Las Vegas'): '라스베이거스', ('US', 'Atlanta'): '애틀랜타', ('US', 'New York City'): '뉴욕',
    ('VN', 'Ho Chi Minh City'): '호찌민', ('VN', 'Nha Trang'): '나트랑', ('BR', 'São Paulo'): '상파울루',
    ('KW', 'Kuwait City'): '쿠웨이트시티',
}
# 인구가 적어 표에 없거나 묻히는 여행지. 세 번째 값은 끌어당기는 힘(인구 대신). 이름은 SPOT_NAMES에서 옮긴다.
SPOTS = [
    (33.2650, 131.3550, 120000, 'JP', '유후인'), (35.2324, 139.1069, 120000, 'JP', '하코네'),
    (35.3192, 139.5467, 200000, 'JP', '가마쿠라'), (43.1907, 140.9947, 200000, 'JP', '오타루'),
    (43.3420, 142.3830, 80000, 'JP', '후라노'), (43.5880, 142.4670, 80000, 'JP', '비에이'),
    (36.2550, 136.9060, 60000, 'JP', '시라카와고'), (35.4960, 138.7680, 120000, 'JP', '가와구치코'),
    (24.3400, 124.1560, 80000, 'JP', '이시가키'), (24.8050, 125.2810, 80000, 'JP', '미야코지마'),
    (11.9674, 121.9248, 80000, 'PH', '보라카이'), (9.6500, 123.8500, 120000, 'PH', '보홀'),
    (15.8801, 108.3380, 250000, 'VN', '호이안'), (10.2270, 103.9670, 150000, 'VN', '푸꾸옥'),
    (22.3364, 103.8438, 80000, 'VN', '사파'), (-8.5069, 115.2625, 400000, 'ID', '발리'),
    (-8.7230, 115.1720, 900000, 'ID', '발리'), (13.4850, 144.7800, 150000, 'GU', '괌'),
    (15.2000, 145.7500, 80000, 'MP', '사이판'), (4.1755, 73.5093, 200000, 'MV', '몰디브'),
    (46.6863, 7.8632, 80000, 'CH', '인터라켄'), (36.3932, 25.4615, 60000, 'GR', '산토리니'),
    (37.4846, 130.9057, 20000, 'KR', '울릉도'), (36.9846, 128.3655, 40000, 'KR', '단양'),
    (38.0754, 128.6190, 40000, 'KR', '양양'), (36.7456, 126.2980, 60000, 'KR', '태안'),
    (34.7270, 127.7450, 60000, 'KR', '여수'), (34.8370, 127.8920, 40000, 'KR', '남해'),
    (34.3110, 126.7550, 40000, 'KR', '완도'), (34.4870, 126.2630, 30000, 'KR', '진도'),
]

SPOT_NAMES = {
    '유후인': 'Yufuin 由布院 由布院 由布院', '하코네': 'Hakone 箱根 箱根 箱根', '가마쿠라': 'Kamakura 鎌倉 镰仓 鎌倉',
    '오타루': 'Otaru 小樽 小樽 小樽', '후라노': 'Furano 富良野 富良野 富良野', '비에이': 'Biei 美瑛 美瑛 美瑛',
    '시라카와고': 'Shirakawa-go 白川郷 白川乡 白川鄉', '가와구치코': 'Kawaguchiko 河口湖 河口湖 河口湖',
    '이시가키': 'Ishigaki 石垣 石垣 石垣', '미야코지마': 'Miyakojima 宮古島 宫古岛 宮古島',
    '보라카이': 'Boracay ボラカイ 长滩岛 長灘島', '보홀': 'Bohol ボホール 薄荷岛 薄荷島', '호이안': 'Hoi_An ホイアン 会安 會安',
    '푸꾸옥': 'Phu_Quoc フーコック 富国岛 富國島', '사파': 'Sapa サパ 沙坝 沙壩', '발리': 'Bali バリ 巴厘岛 峇里島',
    '괌': 'Guam グアム 关岛 關島', '사이판': 'Saipan サイパン 塞班 塞班', '몰디브': 'Maldives モルディブ 马尔代夫 馬爾地夫',
    '인터라켄': 'Interlaken インターラーケン 因特拉肯 因特拉肯', '산토리니': 'Santorini サントリーニ 圣托里尼 聖托里尼',
    '울릉도': 'Ulleungdo 鬱陵島 郁陵岛 鬱陵島', '단양': 'Danyang 丹陽 丹阳 丹陽', '양양': 'Yangyang 襄陽 襄阳 襄陽',
    '태안': 'Taean 泰安 泰安 泰安', '여수': 'Yeosu 麗水 丽水 麗水', '남해': 'Namhae 南海 南海 南海',
    '완도': 'Wando 莞島 莞岛 莞島', '진도': 'Jindo 珍島 珍岛 珍島',
}


def natural_earth(path):
    """(위도, 경도, 영어 이름, [영어, 일본어, 간체, 번체])"""
    data = zipfile.ZipFile(path).open('ne_10m_populated_places.dbf').read()
    n, head, size = struct.unpack('<IHH', data[4:12])
    fields, at = {}, 1
    for i in range(32, head - 1, 32):
        name = data[i:i + 11].split(b'\0')[0].decode()
        fields[name] = (at, data[i + 16])
        at += data[i + 16]
    for k in range(n):
        row = data[head + k * size:head + (k + 1) * size]
        get = lambda f: row[fields[f][0]:sum(fields[f])].decode('utf8', 'ignore').strip(' \0')
        yield (float(get('LATITUDE')), float(get('LONGITUDE')), get('NAME'),
               [get(f) for f in ('NAME_EN', 'NAME_JA', 'NAME_ZH', 'NAME_ZHT')])


def flat(name):
    return re.sub('[^a-z]', '', unicodedata.normalize('NFKD', name).lower())


NE = {}
for ne in natural_earth(sys.argv[2]):
    NE.setdefault(int(ne[0] // 1), []).append(ne)


def tidy(name, lang):
    """'名古屋市', '京都市 (日本)' → '名古屋', '京都'"""
    name = re.sub(r' ?[(（].*$', '', name).strip()
    if lang == 'en':
        return re.sub(r' (City|Municipality|Prefecture)$', '', name) if name not in KEEP_CITY else name
    return re.sub(r'(?<=..)([特広广廣直][別别域轄辖](自治)?市?|市社|[市郡])$', '', name)


KEEP_CITY = {'Mexico City', 'Kuwait City', 'Panama City', 'Guatemala City', 'Ho Chi Minh City', 'Salt Lake City',
             'Kansas City', 'Oklahoma City', 'Quezon City', 'Atlantic City', 'Jersey City', 'Benin City', 'Quebec City'}
# 자료에 틀리게 적혔거나 관용 표기와 다른 이름.
OTHER = {
    ('KR', 'Seoul'): ('Seoul', 'ソウル', '首尔', '首爾'),
    ('JP', 'Tokyo'): ('Tokyo', '東京', '东京', '東京'),
    ('JP', 'Saitama'): ('Saitama', 'さいたま', '埼玉', '埼玉'),
    ('JP', 'Honchō'): ('Funabashi', '船橋', '船桥', '船橋'),
    ('US', 'Brooklyn'): ('Brooklyn', 'ブルックリン', '布鲁克林', '布魯克林'),
    ('US', 'Manhattan'): ('Manhattan', 'マンハッタン', '曼哈顿', '曼哈頓'),
    ('US', 'Queens'): ('Queens', 'クイーンズ', '皇后区', '皇后區'),
    ('US', 'The Bronx'): ('The Bronx', 'ブロンクス', '布朗克斯', '布朗克斯'),
    ('US', 'New York City'): ('New York', 'ニューヨーク', '纽约', '紐約'),
}


# 자료에 한자 이름이 없는 한국 도시. 한글 이름 → 번체(일본·중국 글자는 여기서 바꿔 만든다)
KOREAN = dict(w.split(':') for w in '''
천안:天安 화성:華城 안양:安養 의정부:議政府 구미:龜尾 세종:世宗 평택:平澤 양산:梁山 광명:光明 진주:晉州 순천:順天 경산:慶山
하남:河南 오산:烏山 거제:巨濟 충주:忠州 김포:金浦 속초:束草 통영:統營 안동:安東 서귀포:西歸浦 파주:坡州 동해:東海 삼척:三陟
부여:扶餘 보령:保寧 남원:南原 공주:公州 논산:論山 영주:榮州 태백:太白 평창:平昌 홍천:洪川 가평:加平 양평:楊平 이천:利川
여주:驪州 용인:龍仁 남양주:南楊州 제천:堤川 문경:聞慶 밀양:密陽 사천:泗川 구리:九里 시흥:始興 서산:瑞山 당진:唐津
아산:牙山 정읍:井邑 김제:金堤 나주:羅州 광양:光陽 영월:寧越 정선:旌善 담양:潭陽 보성:寶城 해남:海南 강진:康津 구례:求禮
하동:河東 거창:居昌 합천:陜川 함양:咸陽 군포:軍浦 창원:昌原 김해:金海 포천:抱川 양주:楊州 과천:果川 의왕:義王 횡성:橫城
영천:永川 상주:尙州 김천:金泉 부안:扶安 고창:高敞 무주:茂朱 영암:靈巖 화순:和順 장흥:長興 고흥:高興 계룡:鷄龍 연천:漣川
'''.split())
to_simple, to_japan, from_japan = OpenCC('t2s'), OpenCC('t2jp'), OpenCC('jp2t')
to_traditional = OpenCC('s2t')


def others(c):
    en, ja, zh, zht = known(c)
    if c['countrycode'] == 'KR' and (t := KOREAN.get(name_of(c))):
        ja, zh, zht = ja or to_japan.convert(t), zh or t, zht or t
        if name_of(c) in ('진주', '김해', '창원'):
            en = {'진주': 'Jinju', '김해': 'Gimhae', '창원': 'Changwon'}[name_of(c)]
    if c['countrycode'] == 'JP':
        en = re.sub('[ōū]', lambda m: {'ō': 'o', 'ū': 'u'}[m[0]], en).replace('Ō', 'O')
        if re.fullmatch('[\u4e00-\u9fff]+', ja):
            zht = zht or from_japan.convert(ja)
    return en, ja, to_simple.convert(zh or zht), zht or zh


def known(c):
    """영어, 일본어, 간체, 번체 이름. 영어 말고는 모르면 비운다."""
    if (c['countrycode'], c['name']) in OTHER:
        return OTHER[c['countrycode'], c['name']]
    lat, lng = c['latitude'], c['longitude']
    names = {flat(n) for n in [c['name'], *c['alternatenames']]} - {''}
    best = None
    for k in (int(lat // 1) - 1, int(lat // 1), int(lat // 1) + 1):
        for a, b, name, langs in NE.get(k, []):
            d = math.hypot(a - lat, (b - lng) * math.cos(math.radians(lat)))
            if d < 0.35 and (flat(name) in names or flat(langs[0]) in names) and (best is None or d < best[0]):
                best = (d, langs)
    # GeoNames의 한자 이름은 어느 나라 표기인지 적혀 있지 않아, 한 가지뿐이거나 그 나라 글자일 때만 쓴다.
    han = [a for a in c['alternatenames'] if re.fullmatch('[\u4e00-\u9fff]{2,}', a)]
    kana = [a for a in c['alternatenames'] if re.fullmatch('[\u30a0-\u30ff・]{2,}', a)]
    en, ja, zh, zht = best[1] if best else ('', '', '', '')
    en = tidy(en, 'en') or re.sub('-(si|shi|gun|eup)$', '', c['name'])
    if c['countrycode'] == 'JP':
        ja = ja or next((a for a in han if a.endswith('市')), '') or (han[0] if han else '')
    elif c['countrycode'] in ('CN', 'TW', 'HK', 'MO') and han:
        one = next((a for a in han if a.endswith('市')), han[0])
        zh, zht = zh or one, zht or one
        ja = ja or one
    elif not ja and kana:
        ja = kana[0]
    return en, tidy(ja, 'ja'), tidy(zh, 'zh') or tidy(zht, 'zh'), traditional(tidy(zht, 'zh') or tidy(zh, 'zh'))


def plain(name):
    """'나고야 시', '부산광역시' → '나고야', '부산'"""
    return re.sub(r'(?<=..)( ?(특별자치시|특별시|광역시|직할시)| 시|시|군|읍| 주)$', '', name).strip()


def name_of(c):
    key = (c['countrycode'], c['name'])
    if key in FIX:
        return FIX[key]
    found = [a for a in c['alternatenames'] if re.fullmatch('[가-힣 ]+', a)]
    if not found:
        return c['name'] if c['population'] >= 300000 and c['countrycode'] != 'KR' else ''
    # 한국 밖의 '…시'는 '시티', '타이시'처럼 이름의 일부일 수 있어 띄어 쓴 '시'만 뗀다.
    strip = plain if c['countrycode'] == 'KR' else lambda n: re.sub(r' (시|주)$', '', n)
    names = [strip(a) for a in found]
    best = max(names, key=lambda n: (names.count(n), -len(n)))
    if c['countrycode'] == 'KR' and re.search('[동리]$', best) and best not in ('안동', '영동', '하동'):
        return ''
    return best


# 번체에서도 쓰는 글자라 그대로 둔다(德里, 岩, 皇后 등).
SHARED = set('里托台干咸岩采占斗夸筑于后峰群栖余岳厘涌准范杰碱游')


def traditional(name):
    """번체 이름 자리에 간체가 섞여 들어오면 그 글자만 번체로 바꾼다."""
    return ''.join(c if c in SHARED else to_traditional.convert(c) for c in name)


out = [(c['latitude'], c['longitude'], max(c['population'], 5000), c['countrycode'], n, *others(c))
       for c in rows if (n := name_of(c))]
out += [(*spot, *(w.replace('_', ' ') for w in SPOT_NAMES[spot[4]].split(' '))) for spot in SPOTS]
path = os.path.join(os.path.dirname(__file__), '../assets/cities.tsv')
with open(path, 'w') as f:
    f.write('\n'.join(f'{a:.3f}\t{b:.3f}\t{p}\t' + '\t'.join(names)
                      for a, b, p, *names in sorted(out, key=lambda r: -r[2])) + '\n')
print(len(out), '곳', os.path.getsize(path) // 1024, 'KB,', '일본어·간체·번체 이름이 있는 곳',
      [sum(bool(r[k]) for r in out) for k in (6, 7, 8)])
