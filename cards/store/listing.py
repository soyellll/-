"""스토어 소개 글(5개 언어). 실행하면 글자 수를 검사하고 listing.json을 만든다: python3 store/listing.py <출력 파일>"""
import json, sys

# 이름: 이미 다른 앱이 쓰는 이름이면 애플이 거절하므로 설명을 붙여 두었다. 휴대폰 화면에 보이는 이름(app)은 짧게 둔다.
# '@위젯' 줄은 애플에만 넣는다.
L = {}
# 하나씩 파는 단어장: (상품 번호 끝, 이름, 설명). 외국어에는 그 언어 화면에 보이는 단어장만 적는다. 한국어는 상품의 기본 언어라 모두 적는다.
PACKS = {
    'ko': [('toeic', '토익 빈출 동사', '토익에 자주 나오는 동사 100장이에요.'), ('en_daily', '일상 영어', '매일 쓰는 영어 100장이에요.'),
           ('kana_kata', '일본어 가타카나', '외래어를 적는 글자 104장이에요.'), ('ja_travel', '여행 일본어', '여행에서 쓰는 일본어 100장이에요.'),
           ('ja_daily', '일상 일본어', '매일 쓰는 일본어 100장이에요.'), ('zh_travel', '여행 중국어', '여행에서 쓰는 중국어 100장이에요.'),
           ('fr_travel', '여행 프랑스어', '여행에서 쓰는 프랑스어 100장이에요.'), ('ko_travel', '여행 한국어', '한국어를 배우는 외국인용 100장이에요.'),
           ('history', '한국사 핵심 주제', '시대별 핵심 주제 121장이에요.')],
    'en': [('kana_kata', 'Japanese Katakana', '104 characters for words from abroad.'), ('ja_travel', 'Japanese for Travel', '100 cards for getting around Japan.'),
           ('ja_daily', 'Everyday Japanese', '100 cards of words you use every day.'), ('zh_travel', 'Chinese for Travel', '100 cards for getting around China.'),
           ('fr_travel', 'French for Travel', '100 cards for getting around France.'), ('ko_travel', 'Korean for Travel', '100 cards for getting around Korea.')],
    'ja': [('toeic', 'TOEIC 頻出動詞', 'TOEICによく出る動詞100枚です。'), ('en_daily', '日常の英語', '毎日使う英語100枚です。'),
           ('zh_travel', '旅行の中国語', '旅行で使う中国語100枚です。'), ('fr_travel', '旅行のフランス語', '旅行で使うフランス語100枚です。'),
           ('ko_travel', '旅行の韓国語', '旅行で使う韓国語100枚です。')],
    'hans': [('toeic', '托业高频动词', '100 张托业常见动词卡片。'), ('en_daily', '日常英语', '100 张日常英语卡片。'),
             ('kana_kata', '日语片假名', '104 张片假名卡片。'), ('ja_travel', '旅游日语', '100 张旅行常用日语卡片。'),
             ('ja_daily', '日常日语', '100 张日常日语卡片。'), ('fr_travel', '旅游法语', '100 张旅行常用法语卡片。'),
             ('ko_travel', '旅游韩语', '100 张旅行常用韩语卡片。')],
    'hant': [('toeic', '多益高頻動詞', '100 張多益常見動詞卡片。'), ('en_daily', '日常英語', '100 張日常英語卡片。'),
             ('kana_kata', '日語片假名', '104 張片假名卡片。'), ('ja_travel', '旅遊日語', '100 張旅行常用日語卡片。'),
             ('ja_daily', '日常日語', '100 張日常日語卡片。'), ('fr_travel', '旅遊法語', '100 張旅行常用法語卡片。'),
             ('ko_travel', '旅遊韓語', '100 張旅行常用韓語卡片。')],
}
L['ko'] = dict(
    app='나의 단어장', name='나의 단어장 - 단어 암기 카드', subtitle='잊을 때쯤 다시 보는 간격 반복 학습',
    promo='외운 카드는 잊을 때쯤 다시 보여 드려요. 영어, 일본어, 중국어, 프랑스어, 한국사 단어장이 들어 있고, 내 단어도 표나 AI로 한꺼번에 넣을 수 있어요.',
    keywords='플래시카드,영어단어,일본어,히라가나,간격반복,외국어공부,한국사',
    short='외운 카드는 잊을 때쯤 다시. 단어, 예문, 발음을 카드로 외우는 단어장이에요.',
    intro='단어와 뜻, 예문을 카드로 만들고 외워요. 얼마나 잘 외웠는지에 따라 카드마다 다음에 볼 날을 정해 드려요.',
    parts=[('잊을 때쯤 다시', ['답을 보고 ‘몰라요, 헷갈려요, 알아요, 쉬워요’ 가운데 하나를 고르면 다음에 볼 날이 정해져요.', '오늘 볼 카드만 모아서 볼 수 있어요.', '자꾸 잊는 카드는 ‘자주 틀림’에 따로 모여요.', '단어장을 길게 눌러 학습을 일시정지하거나 보관할 수 있어요.']),
           ('원하는 방법으로', ['뒤집기, 쓰기, 고르기, 듣기, 읽기 가운데 고르거나 자동에 맡겨요.', '용어 단어장은 핵심 낱말을 가린 빈칸 문제로도 외울 수 있어요.', '과거형이나 복수형 같은 활용형만 따로 연습할 수 있어요.', '기본 제공 단어장의 듣기 문제에는 소리를 한글로도 적어 드려요.', '일본어 단어는 히라가나로 시작하고, 외운 뒤에 한자를 보여 드려요.']),
           ('카드 한 장에 다 있어요', ['뜻, 발음, 예문, 쓰는 상황, 활용형, 함께 쓰는 말을 적을 수 있어요.', '사진과 소리 파일도 넣을 수 있어요.', '발음은 기기의 목소리로 들어요. 목소리와 속도를 고를 수 있어요.']),
           ('바로 시작해요', ['토익 빈출 동사, 여행 영어, 일상 영어, 여행 일본어, 일상 일본어, 여행 중국어, 여행 프랑스어, 한국사 핵심 주제가 들어 있어요.', '히라가나, 가타카나, 프랑스어 알파벳은 글자표를 눌러 소리를 들으며 배워요.']),
           ('내 단어를 넣어요', ['엑셀, CSV, JSON, apkg 파일을 가져오거나 표를 붙여넣어요.', '주제를 적으면 AI에게 줄 요청문을 만들어요. 쓰던 AI에 붙여넣고 받은 답을 가져오면 카드가 돼요. 앱이 AI에 직접 보내지는 않아요.']),
           ('기록을 봐요', ['이어서 외운 날, 외운 횟수, 기억률을 주, 달, 년으로 볼 수 있어요.', '하루, 한 달, 한 해 기록을 이미지로 저장할 수 있어요.', '@위젯']),
           ('내 기기에만', ['카드와 기록은 기기에 저장하고 개발자에게 보내지 않아요.', '회원 가입이 필요 없어요.', '백업 파일로 내보내고 다시 불러올 수 있어요.']),
           ('무료와 평생 이용권', ['외우기, 발음, AI 요청문, 파일 가져오기, 백업은 무료예요.', '무료로 단어장을 3개까지 만들고, 단어장마다 카드를 50장까지 넣을 수 있어요. 기본 제공 단어장은 히라가나, 프랑스어 알파벳, 여행 영어가 무료이고, 통계는 이번 주와 지난주를 보여 드려요.', '평생 이용권을 한 번 결제하면 내가 만드는 단어장과 카드의 수 제한이 없어지고, 통계를 모두 볼 수 있어요. 구독이 아니에요.', '무료로 쓰는 동안에는 일부 화면 아래에 광고가 나와요. 평생 이용권을 사면 나오지 않아요.', '나머지 기본 제공 단어장은 평생 이용권에 들어 있지 않아요. 필요한 것만 하나씩 살 수 있어요.'])],
    iap=('평생 이용권', '광고 없이, 단어장과 카드를 제한 없이 만들고 통계를 모두 봐요.'),
    widget='홈 화면 위젯으로 단어와 오늘 목표를 볼 수 있어요.',
    outro='기본 제공 단어장의 예문과 AI가 만든 내용에는 틀린 것이 있을 수 있어요. 카드에서 바로 고칠 수 있어요. 기본 제공 단어장은 시험 출제 기관이 만든 자료가 아니에요.', new='첫 버전이에요.')
L['en'] = dict(
    app='My Words', name='My Words: Flashcards & Vocab', subtitle='Spaced repetition study cards',
    promo='Each card comes back around the time you’d forget it. Start with Korean, Japanese, Chinese, or French, or bring in your own words.',
    keywords='language,learning,memorize,korean,hangul,quiz,exam,terms,review,csv,apkg,deck,streak,learn,japanese',
    short='Flashcards that come back when you’re about to forget. Words, examples, audio.',
    intro='Turn words, meanings, and example sentences into cards. The app picks the next review day for each card based on how well you know it.',
    parts=[('Back when you need it', ['Check the answer, then choose Again, Hard, Good, or Easy to set the next review.', 'Study just the cards due today.', 'Cards you keep forgetting are collected in one place.', 'Touch and hold a deck to pause or archive it.']),
           ('Study your way', ['Flip, type, choose, listen, or read, or let Auto decide.', 'Decks of terms can hide the key words as fill-in-the-blanks.', 'Practice word forms such as past tense and plurals on their own.', 'In the included decks, listening cards also spell out the sound.', 'Japanese words start in hiragana and show kanji once you’ve learned them.']),
           ('Everything on one card', ['Add meanings, pronunciation, examples, usage, word forms, and collocations.', 'Add photos and audio files too.', 'Hear words in your device’s own voice, and pick the voice and speed.']),
           ('Ready to start', ['Learn to read: Hangul, hiragana, katakana, and the French alphabet.', 'Learn to speak: Korean, Japanese, Chinese, and French for travel, plus everyday Japanese.', 'Tap letters on the chart to hear them.']),
           ('Bring your own words', ['Import Excel, CSV, JSON, or apkg files, or paste a table.', 'Write a topic and get a prompt for your AI. Paste it there yourself, then bring the reply back to make cards. The app never contacts an AI on its own.']),
           ('See your progress', ['View streaks, review counts, and recall by week, month, or year.', 'Save your day, month, or year as an image.', '@widget']),
           ('Stays on your device', ['Cards and records are stored on your device and never sent to the developer.', 'No account needed.', 'Export a backup file and load it again any time.']),
           ('Free and Lifetime Pass', ['Studying, pronunciation, AI prompts, imports, and backups are free.', 'The free version includes the Hangul, hiragana, and French alphabet decks, up to 3 decks of your own with 50 cards each, and stats for this week and last week.', 'The Lifetime Pass is a one-time purchase, not a subscription. It gives you unlimited decks and cards of your own, and all stats.', 'The free version shows a banner ad at the bottom of some screens. The Lifetime Pass removes ads.', 'The other ready-made decks are not part of the Lifetime Pass. Buy only the ones you want, one by one.'])],
    iap=('Lifetime Pass', 'No ads, unlimited decks, and all stats.'),
    widget='See words and today’s goal in Home Screen widgets.',
    outro='Example sentences in the included decks and anything made by AI may contain mistakes. You can correct any card right away.', new='This is the first version.')
L['ja'] = dict(
    app='マイ単語帳', name='マイ単語帳 - 単語カードと暗記', subtitle='忘れる頃にもう一度、間隔反復の暗記カード',
    promo='覚えたカードは、忘れる頃にもう一度出てきます。韓国語、英語、中国語、フランス語の単語帳を用意しました。自分の単語も、表やAIの答えからまとめて追加できます。',
    keywords='フラッシュカード,英単語,韓国語,ハングル,語学学習,復習管理,記憶術',
    short='覚えたカードを忘れる頃にもう一度。単語、例文、発音をカードで覚える単語帳です。',
    intro='単語と意味、例文をカードにして覚えます。どれだけ覚えたかに合わせて、カードごとに次の復習日を決めます。',
    parts=[('忘れる頃にもう一度', ['答えを見て「忘れた、あいまい、覚えた、簡単」から選ぶと、次に見る日が決まります。', '今日見るカードだけをまとめて学習できます。', 'よく忘れるカードは1か所に集まります。', '単語帳を長押しすると、一時停止やアーカイブができます。']),
           ('好きな方法で', ['めくる、書く、選ぶ、聞く、読むから選ぶか、自動に任せられます。', '用語の単語帳は、キーワードを隠した穴埋めでも覚えられます。', '過去形や複数形などの活用形だけを練習できます。', '用意された単語帳の聞く問題では、音をカタカナでも表示します。']),
           ('1枚のカードにまとめて', ['意味、発音、例文、使う場面、活用形、よく使う組み合わせを書けます。', '写真や音声ファイルも入れられます。', '発音は端末の音声で聞けます。声と速さを選べます。']),
           ('すぐに始められる', ['TOEIC頻出動詞、旅行と日常の英語、旅行の韓国語、中国語、フランス語の単語帳があります。', 'ハングルとフランス語の文字は、文字表をタップして、音を聞きながら覚えられます。']),
           ('自分の単語を追加', ['Excel、CSV、JSON、apkgファイルの読み込みや、表の貼り付けができます。', 'テーマを書くと、AIへの依頼文を作ります。いつものAIに自分で貼り付け、答えを取り込むとカードになります。アプリがAIに直接送ることはありません。']),
           ('記録を見る', ['連続日数、回数、記憶率を週、月、年で見られます。', '1日、1か月、1年の記録を画像で保存できます。', '@widget']),
           ('データは端末の中', ['カードと記録は端末に保存し、開発者に送ることはありません。', '会員登録は不要です。', 'バックアップファイルの書き出しと読み込みができます。']),
           ('無料版と無期限パス', ['学習、発音、AIへの依頼文、ファイルの読み込み、バックアップは無料です。', '無料版では、自分の単語帳を3冊まで、1冊につき50枚まで作れます。ハングル、フランス語の文字、旅行の英語の単語帳も無料で、統計は今週と先週を見られます。', '無期限パスは買い切りで、定期購読ではありません。自分で作る単語帳とカードの数の制限がなくなり、統計をすべて見られます。', '無料版では一部の画面の下に広告が表示されます。無期限パスを購入すると表示されません。', 'そのほかの用意された単語帳は無期限パスに含まれません。必要なものだけを1冊ずつ購入できます。'])],
    iap=('無期限パス', '広告なし。単語帳とカードを無制限に作れ、統計もすべて見られます。'),
    widget='ホーム画面のウィジェットで、単語と今日の目標を見られます。',
    outro='付属の単語帳の例文やAIが作った内容には、間違いが含まれることがあります。カードはいつでも直せます。', new='最初のバージョンです。')
L['hans'] = dict(
    app='我的单词本', name='我的单词本 - 单词卡与间隔复习', subtitle='快忘记时再出现的记忆卡片',
    promo='背过的卡片会在快要忘记时再次出现。内置英语、日语、韩语、法语单词本，也可以用表格或 AI 的回答一次添加自己的单词。',
    keywords='背单词,记忆卡片,抽认卡,韩语字母,外语学习,间隔重复,英语单词,日语单词',
    short='背过的卡片在快忘记时再次出现。用卡片记单词、例句和发音。',
    intro='把单词、释义和例句做成卡片来背。App 会根据你的记忆程度，为每张卡片安排下一次复习的日期。',
    parts=[('快忘记时再出现', ['看完答案，选择“忘了、模糊、记得、简单”，就能确定下次复习的日期。', '可以只看今天该看的卡片。', '经常忘记的卡片会集中在一处。', '长按单词本即可暂停或归档。']),
           ('用喜欢的方式背', ['翻卡、拼写、选择、听力、读音任你选，也可以交给自动。', '术语类单词本还可以隐藏关键词，用填空来背。', '可以单独练习过去式、复数等词形变化。', '内置单词本的听力题会同时显示拼音、罗马字或音标。']),
           ('一张卡片全写下', ['可以写释义、发音、例句、使用场景、词形变化和常用搭配。', '也可以加入照片和音频文件。', '用设备自带的语音听发音，可选择语音和语速。']),
           ('马上开始', ['有托业高频动词，旅游和日常英语、日语，以及旅游韩语和法语单词本。', '假名、韩文和法语字母可以点开字表，边听边学。']),
           ('添加自己的单词', ['可以导入 Excel、CSV、JSON、apkg 文件，或粘贴表格。', '写下主题，就会生成给 AI 的提示词。自己粘贴到常用的 AI，再把回答带回来，就能做成卡片。App 不会直接向 AI 发送内容。']),
           ('查看记录', ['按周、月、年查看连续天数、背诵次数和记忆率。', '可以把一天、一个月、一年的记录存为图片。', '@widget']),
           ('只留在你的设备里', ['卡片和记录保存在设备上，不会发送给开发者。', '无需注册。', '可以导出备份文件，随时再载入。']),
           ('免费版和永久版', ['背诵、发音、AI 提示词、文件导入和备份均免费。', '免费版最多可自建 3 个单词本，每本最多 50 张卡片。平假名、韩文字母、法语字母和旅游英语单词本免费，统计可查看本周和上周。', '永久版只需付费一次，不是订阅。自建单词本和卡片数量不限，统计全部开放。', '免费版的部分页面底部会显示广告，购买永久版后不再显示。', '其他内置单词本不包含在永久版中，需要哪本就单独购买哪本。'])],
    iap=('永久版', '无广告，自建单词本和卡片数量不限，统计全部开放。'),
    widget='在主屏幕小组件上查看单词和今日目标。',
    outro='内置单词本的例句和 AI 生成的内容可能有错。可以随时在卡片中修改。', new='这是第一个版本。')
L['hant'] = dict(
    app='我的單字本', name='我的單字本 - 單字卡與間隔複習', subtitle='快忘記時再出現的記憶卡片',
    promo='背過的卡片會在快要忘記時再次出現。內建英語、日語、韓語、法語單字本，也可以用表格或 AI 的回答一次新增自己的單字。',
    keywords='背單字,記憶卡片,抽認卡,韓語字母,外語學習,間隔重複,英文單字,日文單字',
    short='背過的卡片在快忘記時再次出現。用卡片記單字、例句和發音。',
    intro='把單字、釋義和例句做成卡片來背。App 會依你的記憶程度，為每張卡片安排下一次複習的日期。',
    parts=[('快忘記時再出現', ['看完答案，選擇「忘了、模糊、記得、簡單」，就能確定下次複習的日期。', '可以只看今天該看的卡片。', '經常忘記的卡片會集中在一處。', '長按單字本即可暫停或歸檔。']),
           ('用喜歡的方式背', ['翻卡、拼寫、選擇、聽力、讀音任你選，也可以交給自動。', '術語類單字本還可以隱藏關鍵詞，用填空來背。', '可以單獨練習過去式、複數等詞形變化。', '內建單字本的聽力題會同時顯示拼音、羅馬字或音標。']),
           ('一張卡片全寫下', ['可以寫釋義、發音、例句、使用場景、詞形變化和常用搭配。', '也可以加入照片和音訊檔案。', '用裝置內建的語音聽發音，可選擇語音和語速。']),
           ('馬上開始', ['有多益高頻動詞，旅遊和日常英語、日語，以及旅遊韓語和法語單字本。', '假名、韓文和法語字母可以點開字表，邊聽邊學。']),
           ('新增自己的單字', ['可以匯入 Excel、CSV、JSON、apkg 檔案，或貼上表格。', '寫下主題，就會產生給 AI 的提示詞。自己貼到常用的 AI，再把回答帶回來，就能做成卡片。App 不會直接向 AI 傳送內容。']),
           ('查看記錄', ['依週、月、年查看連續天數、背誦次數和記憶率。', '可以把一天、一個月、一年的記錄存為圖片。', '@widget']),
           ('只留在你的裝置裡', ['卡片和記錄儲存在裝置上，不會傳送給開發者。', '無需註冊。', '可以匯出備份檔案，隨時再載入。']),
           ('免費版和永久版', ['背誦、發音、AI 提示詞、檔案匯入和備份均免費。', '免費版最多可自建 3 個單字本，每本最多 50 張卡片。平假名、韓文字母、法語字母和旅遊英語單字本免費，統計可查看本週和上週。', '永久版只需付費一次，不是訂閱。自建單字本和卡片數量不限，統計全部開放。', '免費版的部分頁面底部會顯示廣告，購買永久版後不再顯示。', '其他內建單字本不包含在永久版中，需要哪本就單獨購買哪本。'])],
    iap=('永久版', '無廣告，自建單字本和卡片數量不限，統計全部開放。'),
    widget='在主畫面小工具上查看單字和今日目標。',
    outro='內建單字本的例句和 AI 產生的內容可能有錯。可以隨時在卡片中修改。', new='這是第一個版本。')


def body(t, apple):
    rows = lambda r: [t['widget'] if s[0] == '@' else s for s in r if apple or s[0] != '@']
    return '\n\n'.join([t['intro'], *(f'[{h}]\n' + '\n'.join('• ' + s for s in rows(r)) for h, r in t['parts']), t['outro']])


out, bad = {}, 0
for lang, t in L.items():
    apple = dict(name=t['name'], subtitle=t['subtitle'], promo=t['promo'], keywords=t['keywords'], description=body(t, 1), new=t['new'], iap='\n\n'.join('\n'.join(x) for x in [('com.leylos.mywords.full', *t['iap'])] + [('com.leylos.mywords.pack.' + a, n, d) for a, n, d in PACKS[lang]]))
    google = dict(name=t['name'], short=t['short'], description=body(t, 0), new=t['new'])
    out[lang] = dict(app=t['app'], apple=apple, google=google)
    checks = [('애플 이름', len(t['name']), 30), ('부제', len(t['subtitle']), 30), ('홍보 문구', len(t['promo']), 170), ('검색어(바이트)', len(t['keywords'].encode()), 100),
              ('애플 설명', len(apple['description']), 4000), ('구글 이름', len(t['name']), 30), ('짧은 설명', len(t['short']), 80), ('구글 설명', len(google['description']), 4000), ('새 기능', len(t['new']), 500), ('상품 이름', max(len(x[0]) for x in [t['iap'], *[y[1:] for y in PACKS[lang]]]), 30), ('상품 설명', max(len(x[1]) for x in [t['iap'], *[y[1:] for y in PACKS[lang]]]), 45)]
    words = t['keywords'].split(',')
    wrong = [w for w in words if len(w) < 3 or w.lower() in t['name'].lower()] + [w for w in ('Android', 'Google') if w in str(apple)] + [w for w in ('iPhone', 'iPad', 'iCloud', t['widget'], '@') if w in str(google)]
    bad += sum(n > m for _, n, m in checks) + len(wrong) + (not t['name'].startswith(t['app']))
    print(lang, *(f'{a} {n}/{m}{"  넘침!" if n > m else ""}' for a, n, m in checks), wrong or '', sep=' | ')
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
sys.exit(bad > 0)
