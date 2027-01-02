"""중국어 번체 화면 글(hant.js)과 아이폰 파일의 번체를 간체에서 만든다. 대만에서 쓰는 말로 바꾼다.
   pip install opencc-python-reimplemented 뒤에: python3 hant.py   (lang.js, texts.js, packs.js의 중국어를 고치면 다시 돌린다)"""
import json, re, subprocess
from pathlib import Path
import opencc

here, cc = Path(__file__).parent, opencc.OpenCC('s2twp')
# 변환기가 바꾸지 못하는 대만식 표현
FIX = [('單詞', '單字'), ('賬號', '帳號'), ('賬戶', '帳戶'), ('賬', '帳'), ('導入', '匯入'), ('導出', '匯出'), ('登錄', '登入'), ('音頻', '音訊'), ('託業', '多益'), ('漢語', '中文'),
       ('四級、初級', '多益、初級'), ('四級', '多益'), ('點按', '點一下'), ('應用', ' App '), ('粘貼', '貼上'), ('覆習', '複習'), ('字母后', '字母後'), ('空格里', '空格裡'),
       ('印度尼西亞', '印尼'), ('水平', '程度'), ('按語言', '依語言'), ('按目的', '依用途'), ('按分類', '依分類'), ('按名稱', '依名稱'), ('按新增', '依新增'), ('按記憶', '依記憶'), ('按掌握', '依掌握'), ('按時代', '依時代'), ('按檔案', '依檔案'), ('按卡片', '依卡片'), ('按作答', '依作答'), ('按上面', '依上面'), ('不按日程', '不照日程'),
       ('點選', '點一下'), ('圖片型別', '圖片類型'), ('撤銷', '復原'), ('示例', '範例'), ('併傳送', '並送出'), ('傳送', '送出'), ('查詢', '尋找'), ('分組檢視', '分組顯示'), ('獲取', '取得'),
       ('第 {0} 列', '第 {0} 欄'), ('{0} 列寫', '{0} 欄寫'), ('列名', '欄名'), ('列對應', '欄位對應'), ('對應各列', '對應各欄'), ('（3 周', '（3 週'), ('（超過 3 周', '（超過 3 週'), ('15 周', '15 週'),
       ('公交車', '公車'), ('公交', '公車'), ('格里', '格裡'), ('單元格', '儲存格'), ('郵箱', '信箱'), ('迪拜', '杜拜'), ('列數', '欄數'), ('”列', '”欄'), ('各列', '各欄'), ('變化列', '變化欄'), ('確定的列', '確定的欄'), ('換乘', '轉乘'), ('充值', '加值'), ('無線網', 'Wi-Fi'), ('便利店', '便利商店'), ('酒店', '飯店'), ('服務員', '服務生'), ('晚點了', '誤點了'), ('想象', '想像'), ('左拐', '左轉'),
       ('顯範例句', '顯示例句'), ('”欄表', '”列表'), ('連線寫', '連接寫'), ('程式碼塊', '程式碼區塊'), ('貼上到', '貼到'), ('（可選）', '（選填）'), ('合同', '合約'), ('招聘', '招募'), ('值機', '報到'), ('靠過道', '靠走道'), ('介詞', '介系詞'), ('藥店', '藥局'), ('取錢', '領錢'), ('過去時', '過去式'), ('用郵件送出', '用電子郵件寄出'), ('報銷', '報帳'),
       ('“', '「'), ('”', '」'), ('‘', '『'), ('’', '』')]
HAND = {'我的单词本': '我的單字本', '周': '週'}


def tw(s, quote=True):
    if s in HAND: return HAND[s]
    out = cc.convert(s)
    for a, b in FIX:
        if quote or a not in '“”‘’': out = out.replace(a, b)
    return re.sub(r'(^| ) App ?(?=[，。])', ' App', out).strip() if ' App ' in out else out


def menu(s): return tw(s).replace('選單', '菜單')  # 식당의 차림표


def js(code): return json.loads(subprocess.run(['node', '-e', code], cwd=here, capture_output=True, text=True, check=True).stdout)


words = js("const vm=require('vm'),fs=require('fs');const c={};vm.createContext(c);vm.runInContext(fs.readFileSync('lang.js','utf8')+';this.W=WORDS',c);console.log(JSON.stringify(c.W))")
packs = js("const vm=require('vm'),fs=require('fs');const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync('packs.js','utf8'),c);const out=new Set,add=x=>typeof x==='string'?/[\\u3400-\\u9fff]/.test(x)&&out.add(x):x&&Object.values(x).forEach(add);const walk=(x,k)=>{if(!x||typeof x!=='object')return;for(const [n,v] of Object.entries(x))n==='zh'?add(v):walk(v)};walk(c.window.PACKS);console.log(JSON.stringify([...out]))")
texts = (here / 'texts.js').read_text('utf-8')
a, b = texts.index('TEXTS.zh = {'), texts.index('TEXTS.ja = {')
block = tw(texts[a:b], False).replace('“', '「').replace('”', '」').replace('簡體中文', '繁體中文（台灣用語）').replace('TEXTS.zh', 'TEXTS.hant').replace('zh-CN', 'zh-TW')
line = lambda d: json.dumps(d, ensure_ascii=False, separators=(',', ':'))
(here / 'hant.js').write_text(
    '/* hant.py가 만든 파일. 직접 고치지 않는다. 중국어 번체의 화면 글(words), 기본 제공 단어장의 글(packs), AI 요청문(TEXTS.hant) */\n'
    'const HANT = {\nwords: ' + line({k: tw(v[1]) for k, v in words.items()}) + ',\npacks: ' + line({s: menu(s) for s in packs if menu(s) != s}) + '};\n' + block.rstrip() + '\n', 'utf-8')

for f in ['ios/MyCards/InfoPlist.xcstrings', 'ios/Widget/Localizable.xcstrings']:
    d = json.loads((here / f).read_text('utf-8'))
    for k, row in d['strings'].items():
        loc = row.get('localizations', {})
        if 'zh-Hans' not in loc: continue
        loc['zh-Hant'] = json.loads(line(loc['zh-Hans'])); loc['zh-Hant']['stringUnit']['value'] = tw(loc['zh-Hans']['stringUnit']['value'])
        print(k, '→', loc['zh-Hant']['stringUnit']['value'])
    (here / f).write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n', 'utf-8')
