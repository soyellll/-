"""스토어 소개 글(5개 언어)을 한곳에 두고, 글자 수와 기기별로 맞지 않는 말을 검사한 뒤 JSON으로 저장한다.
   python3 store/listing.py <listing.json>
'@'로 시작하는 줄은 [애플, 구글]의 말이 다르다. 비어 있으면 그 스토어에서는 뺀다(안드로이드 앱에는 아직 위젯과 결제가 없다)."""
import json, sys

# 앱내 구입 '평생 이용권'(com.leylos.mynotes.lifetime)의 이름(30자)과 설명(45자). native/ios/MyNotes.storekit과 같게 둔다
ITEM = dict(ko=('평생 이용권', '제한 없이 쓰고, 캘린더와 오답노트까지. 내보낼 때 광고도 없어요.'), en=('Lifetime Access', 'No limits, no ads, plus calendar and more.'), ja=('買い切り版', '制限と広告なし。カレンダーと間違いノートも使えます。'),
            hans=('终身版', '无数量限制、无广告，并可使用日历和错题本。'), hant=('終身版', '無數量限制、無廣告，並可使用行事曆和錯題本。'))

L = {}
L['ko'] = dict(
    app='나의 노트', name='나의 노트 - 공부와 연구', subtitle='논문, 임상노트, 악보, 회의록, 실험노트',
    promo='논문을 읽고, 임상에서 배운 것을 남기고, 악보에 연습을 적고, 회의와 실험을 기록하세요. 하는 일마다 그 일에 맞는 노트가 열려요.',
    keywords='손글씨,노트필기,논문정리,참고문헌,수술기록,간호기록,메트로놈,연구노트',
    short='논문, 임상노트, 악보, 회의록, 실험노트를 한곳에서 읽고 쓰고 정리해요.',
    intro='논문, 임상노트, 악보, 회의록, 실험노트. 하는 일마다 그 일에 맞는 노트가 열려요. 읽고, 쓰고, 정리하는 일을 한 앱에서 하세요.',
    parts=[('논문', ['자료 옆 여백에 노트를 쓰고, 본문과 메모를 선으로 이어요.', '두 편을 나란히 놓고 보고, 여러 편을 표로 비교해요.', 'PubMed에서 저자와 학술지 정보를 찾아 채우고, 참고문헌으로 내보내요.', '모르는 단어를 읽으면서 모아요.']),
           ('임상노트', ['준비, 과정, 소견, 배운 점, 다음에 주의할 점을 칸마다 나눠 적어요.', '교과서나 강의 자료의 글을 붙여넣으면 과정이 단계로 나뉘어요.', '수술명이나 진단명이 같은 지난 케이스에서 배운 점을 먼저 보여 줘요.', '수술·시술, 진료, 병동, 검사, 실습처럼 종류와 과별로 모아 보고 몇 건인지 세어 봐요.', '배운 것을 남기는 개인 공부 노트예요. 환자를 알아볼 수 있는 정보는 적지 마세요.']),
           ('악보', ['악보에 쓰면서 메트로놈을 켜요.', '키와 곡의 순서를 적어 두고 연습해요.']),
           ('회의록', ['안건마다 이야기, 정한 것, 할 일을 나눠 적고 기한을 달아요.', '회의록과 업무일지에 적은 기한이 캘린더 하나에 모여요.']),
           ('실험노트', ['되풀이하는 방법은 프로토콜로 적어 두고, 실험하면서 옆에 띄워 봐요.', '실험을 시작하면 단계마다 체크하고, 시간을 재고, 시료 수에 맞춰 양을 계산해요.', '어느 버전의 프로토콜로 했는지 기록에 남아요.']),
           ('쓰기', ['@pen', '글, 체크리스트, 사진, 동영상을 함께 넣어요.', '중요한 부분만 남기고 사이를 접어서 봐요.']),
           ('이런 것도 있어요', ['기출문제를 답안지와 타이머를 띄워 놓고 풀고, 동그라미와 빗금으로 채점해요.', '틀린 문제를 두르면 오답노트에 담기고, 출처와 가려 둔 정답을 바로 볼 수 있어요.', '외울 곳에 테이프를 붙였다 떼고, 빈 쪽에 떠올려 쓴 뒤 원본과 비교해요.', '@widget']),
           ('백업과 내보내기', ['@cloud', 'PDF와 동영상까지 담은 백업 파일을 만들 수 있어요.', '현재 페이지, 전체 페이지, 정리 페이지를 골라 PDF나 JPG로 내보내요.', '한국어, 영어, 일본어, 중국어로 쓸 수 있어요. 설정에서 언어를 바꿀 수 있어요.', '@pro'])],
    pen=['Apple Pencil이나 손가락으로 쓰고, 형광펜과 올가미를 써요.', '펜이나 손가락으로 쓰고, 형광펜과 올가미를 써요.'], cloud=['앱을 나갈 때 내 iCloud에 저절로 백업하고, 새 기기에서 되살릴 수 있어요.', ''], pro=['앱 내 구입: 평생 이용권을 사면 논문 비교, 새 카테고리, 홈 화면 카테고리, 콘티, 기출 채점, 테이프 레이어를 수 제한 없이 쓰고 캘린더와 오답노트도 쓸 수 있어요. PDF로 내보낼 때 광고도 나오지 않아요.', ''], widget=['캘린더, 최근 노트, 바로 쓰기를 홈 화면 위젯으로 봐요.', ''],
    outro='PubMed 검색, 유튜브 영상 보기, 바깥 링크 열기에는 인터넷이 필요해요.', new='첫 버전이에요.')
L['en'] = dict(
    app='My Notes', name='My Notes - Study & Research', subtitle='Papers, clinical, labs & music',
    promo='Read papers, keep what you learn in clinic, mark up your scores, and record meetings and experiments. Each one opens in a note made for it.',
    keywords='handwriting,notebook,annotate,highlighter,medical,surgery,nursing,citation,minutes,metronome',
    short='Papers, clinical notes, scores, meeting minutes and lab notes in one place.',
    intro='Papers, clinical notes, sheet music, meeting minutes and lab notes. Each one opens in a note made for it, so you can read, write and organize in one app.',
    parts=[('Papers', ['Take notes in the margin and draw a line from the text to your memo.', 'Read two papers side by side, and compare several in a table.', 'Fill in author and journal details from PubMed, and export your references.', 'Collect unfamiliar words as you read.']),
           ('Clinical notes', ['Separate fields for preparation, steps, findings, what you learned and what to watch for next time.', 'Paste text from a book or lecture and it is split into numbered steps.', 'See what you learned from past cases with the same procedure or diagnosis.', 'Browse and count your notes by type and specialty, such as procedures, ward, tests or rotations.', 'Made for your own learning. Please don’t enter information that could identify a patient.']),
           ('Sheet music', ['Mark up your score with the metronome running.', 'Note the key and the order of the song as you practice.']),
           ('Meeting minutes', ['For each agenda item, write the discussion, decisions and tasks, and add due dates.', 'Due dates from your minutes and work logs come together in one calendar.']),
           ('Lab notes', ['Save methods you repeat as protocols and keep them open beside your experiment.', 'Run a protocol step by step with checkmarks, timers and amounts scaled to your samples.', 'Your record shows which version of the protocol you used.']),
           ('Writing', ['@pen', 'Add text, checklists, photos and videos.', 'Fold away the parts you don’t need and keep what matters in view.']),
           ('Also included', ['Solve past exams with an answer sheet and timer on screen, then grade with circles and slashes.', 'Circle a wrong question to add it to your mistakes notebook, with its source and a hidden answer.', 'Cover what you want to memorize with tape, or write from memory on a blank page and compare.', '@widget']),
           ('Backup and export', ['@cloud', 'Save a backup file that includes your PDFs and videos.', 'Export the current page, all pages or the summary page as PDF or JPG.', 'Available in English, Korean, Japanese and Chinese. Change the language in Settings.', '@pro'])],
    pen=['Write with Apple Pencil or your finger, with a highlighter and lasso.', 'Write with a stylus or your finger, with a highlighter and lasso.'], cloud=['Backs up to your own iCloud when you leave the app, so you can restore on a new device.', ''], pro=['In-app purchase: lifetime access removes the limits on compared papers, new categories, categories on Home, setlists, graded exams and tape layers, adds the calendar and the mistakes notebook, and removes the ad shown when exporting to PDF.', ''], widget=['Add widgets for your calendar, recent notes and quick start.', ''],
    outro='Searching PubMed, watching YouTube videos and opening links need an internet connection.', new='This is the first version.')
L['ja'] = dict(
    app='マイノート', name='マイノート - 勉強と研究', subtitle='論文、臨床ノート、楽譜、議事録、実験ノート',
    promo='論文を読み、臨床で学んだことを残し、楽譜に練習を書き込み、会議と実験を記録。やることごとに、ぴったりのノートが開きます。',
    keywords='手書き,文献管理,メトロノーム,看護実習,解答用紙,参考文献,メモ帳',
    short='論文、臨床ノート、楽譜、議事録、実験ノートを、1か所で読んで書いて整理できます。',
    intro='論文、臨床ノート、楽譜、議事録、実験ノート。やることごとに、ぴったりのノートが開きます。読む、書く、整理するを1つのアプリで。',
    parts=[('論文', ['資料の横の余白にノートを書き、本文とメモを線でつなげます。', '2本を並べて読み、複数の論文を表で比べられます。', 'PubMedから著者や雑誌の情報を取り込み、参考文献として書き出せます。', '読みながら、知らない単語を集められます。']),
           ('臨床ノート', ['準備、手順、所見、学んだこと、次に注意することを項目ごとに書けます。', '教科書や講義資料の文を貼り付けると、手順ごとに分かれます。', '手術名や診断名が同じ過去の症例で学んだことを先に見られます。', '手術・処置、診療、病棟、検査、実習などの種類や診療科ごとに見て、件数も数えられます。', '学んだことを残す個人の学習用ノートです。患者さんを特定できる情報は書かないでください。']),
           ('楽譜', ['楽譜に書き込みながらメトロノームを使えます。', 'キーと曲の構成を書いておけます。']),
           ('議事録', ['議題ごとに、話した内容、決まったこと、やることを分けて書き、期限を付けられます。', '議事録と業務日誌の期限が1つのカレンダーに集まります。']),
           ('実験ノート', ['繰り返す方法はプロトコルとして保存し、実験中に横に開いておけます。', '実験を始めると、手順ごとにチェックし、時間を計り、試料数に合わせて量を計算します。', 'どの版のプロトコルを使ったかが記録に残ります。']),
           ('書く', ['@pen', 'テキスト、チェックリスト、写真、動画も入れられます。', '大事な部分だけを残して、間を折りたためます。']),
           ('こんな機能も', ['過去問を、解答用紙とタイマーを開いたまま解いて、丸と斜線で採点できます。', '間違えた問題を囲むと間違いノートに入り、出典と隠した正答をすぐに見られます。', '覚えたい所をテープで隠したり、白紙に思い出して書いて原本と比べたりできます。', '@widget']),
           ('バックアップと書き出し', ['@cloud', 'PDFや動画も含めたバックアップファイルを作れます。', '今のページ、すべてのページ、整理ページを選んで、PDFかJPGで書き出せます。', '日本語、英語、韓国語、中国語に対応。言語は設定で変えられます。', '@pro'])],
    pen=['Apple Pencilや指で書き、蛍光ペンと投げなわも使えます。', 'ペンや指で書き、蛍光ペンと投げなわも使えます。'], cloud=['アプリを離れるとご自身のiCloudに自動でバックアップし、新しい端末で復元できます。', ''], pro=['App内課金：買い切り版を購入すると、論文の比較、新しいカテゴリ、ホームのカテゴリ、セットリスト、過去問の採点、テープのレイヤーの数の制限がなくなり、カレンダーと間違いノートも使えます。PDFに書き出すときの広告も表示されません。', ''], widget=['カレンダー、最近のノート、すぐに書くをホーム画面のウィジェットに置けます。', ''],
    outro='PubMedの検索、YouTube動画の再生、外部リンクを開くにはインターネット接続が必要です。', new='最初のバージョンです。')
L['hans'] = dict(
    app='我的笔记', name='我的笔记 - 学习与研究', subtitle='论文、临床笔记、乐谱、会议记录、实验笔记',
    promo='读论文，记下临床所学，在乐谱上标注练习，记录会议和实验。每件事都会打开适合它的笔记。',
    keywords='手写笔记,参考文献,节拍器,答题卡,护理记录,科研笔记,会议纪要',
    short='论文、临床笔记、乐谱、会议记录和实验笔记，在一处阅读、书写和整理。',
    intro='论文、临床笔记、乐谱、会议记录、实验笔记。每件事都会打开适合它的笔记，阅读、书写和整理都在一个 App 里完成。',
    parts=[('论文', ['在资料旁的页边写笔记，用线把正文和批注连起来。', '两篇并排阅读，多篇用表格对比。', '从 PubMed 查找作者和期刊信息，并导出参考文献。', '边读边收集生词。']),
           ('临床笔记', ['准备、过程、所见、心得和下次注意事项，分栏填写。', '粘贴教科书或讲义的文字，过程会自动拆分为步骤。', '先看到手术名或诊断相同的以往病例中学到的内容。', '按手术与操作、门诊、病房、检查、实习等类型和科室查看，并统计数量。', '这是记录所学的个人学习笔记。请勿填写可以识别患者身份的信息。']),
           ('乐谱', ['一边在乐谱上标注，一边打开节拍器。', '记下调号和段落顺序，方便练习。']),
           ('会议记录', ['每个议题下分别记录讨论、决定和待办，并加上期限。', '会议记录和工作日志里的期限会汇总到同一个日历。']),
           ('实验笔记', ['把重复使用的方法存成实验方案，实验时放在旁边对照。', '开始实验后，可逐步勾选、计时，并按样品数计算用量。', '记录中会保留所用实验方案的版本。']),
           ('书写', ['@pen', '还可以加入文字、清单、照片和视频。', '只留下重要部分，把中间折叠起来。']),
           ('还有这些', ['做真题时把答题卡和计时器放在屏幕上，用圆圈和斜线批改。', '圈出错题即可加入错题本，随时查看出处和隐藏的答案。', '用胶带遮住要背的地方，或在白纸上默写后与原页对照。', '@widget']),
           ('备份和导出', ['@cloud', '可以生成包含 PDF 和视频的备份文件。', '选择当前页面、全部页面或整理页，导出为 PDF 或 JPG。', '支持中文、英语、日语和韩语，可在设置中更改语言。', '@pro'])],
    pen=['用 Apple Pencil 或手指书写，还有荧光笔和套索。', '用手写笔或手指书写，还有荧光笔和套索。'], cloud=['离开 App 时自动备份到你自己的 iCloud，可以在新设备上恢复。', ''], pro=['App 内购买：购买终身版后，论文比较、新建类别、主页类别、曲目单、真题批改和胶带图层不再限制数量，并可使用日历和错题本，导出 PDF 时也不再显示广告。', ''], widget=['可以在主屏幕添加日历、最近笔记和快速书写小组件。', ''],
    outro='搜索 PubMed、观看 YouTube 视频和打开外部链接需要联网。', new='这是第一个版本。')
L['hant'] = dict(
    app='我的筆記', name='我的筆記 - 學習與研究', subtitle='論文、臨床筆記、樂譜、會議紀錄、實驗筆記',
    promo='讀論文，記下臨床所學，在樂譜上標註練習，記錄會議和實驗。每件事都會打開適合它的筆記。',
    keywords='手寫筆記,參考文獻,節拍器,答案卡,護理紀錄,研究筆記,考古題',
    short='論文、臨床筆記、樂譜、會議紀錄和實驗筆記，在一處閱讀、書寫和整理。',
    intro='論文、臨床筆記、樂譜、會議紀錄、實驗筆記。每件事都會打開適合它的筆記，閱讀、書寫和整理都在一個 App 裡完成。',
    parts=[('論文', ['在資料旁的頁邊寫筆記，用線把內文和註記連起來。', '兩篇並排閱讀，多篇用表格比較。', '從 PubMed 查找作者和期刊資訊，並匯出參考文獻。', '邊讀邊收集生字。']),
           ('臨床筆記', ['準備、過程、所見、心得和下次注意事項，分欄填寫。', '貼上教科書或講義的文字，過程會自動拆分為步驟。', '先看到手術名或診斷相同的以往病例中學到的內容。', '依手術與處置、門診、病房、檢查、實習等類型和科別檢視，並統計數量。', '這是記錄所學的個人學習筆記。請勿填寫可以識別病患身分的資訊。']),
           ('樂譜', ['一邊在樂譜上標註，一邊打開節拍器。', '記下調號和段落順序，方便練習。']),
           ('會議紀錄', ['每個議題下分別記錄討論、決定和待辦，並加上期限。', '會議紀錄和工作日誌裡的期限會彙整到同一個行事曆。']),
           ('實驗筆記', ['把重複使用的方法存成實驗步驟，實驗時放在旁邊對照。', '開始實驗後，可逐步勾選、計時，並依樣品數計算用量。', '紀錄中會保留所用實驗步驟的版本。']),
           ('書寫', ['@pen', '還可以加入文字、清單、照片和影片。', '只留下重要部分，把中間摺疊起來。']),
           ('還有這些', ['寫考古題時把答案卡和計時器放在螢幕上，用圓圈和斜線批改。', '圈出錯題即可加入錯題本，隨時查看出處和隱藏的答案。', '用膠帶遮住要背的地方，或在白紙上默寫後與原頁對照。', '@widget']),
           ('備份和輸出', ['@cloud', '可以產生包含 PDF 和影片的備份檔案。', '選擇目前頁面、全部頁面或整理頁，輸出為 PDF 或 JPG。', '支援中文、英文、日文和韓文，可在設定中變更語言。', '@pro'])],
    pen=['用 Apple Pencil 或手指書寫，還有螢光筆和套索。', '用手寫筆或手指書寫，還有螢光筆和套索。'], cloud=['離開 App 時自動備份到你自己的 iCloud，可以在新裝置上恢復。', ''], pro=['App 內購買：購買終身版後，論文比較、新增類別、首頁類別、曲目單、考古題批改和膠帶圖層不再限制數量，並可使用行事曆和錯題本，匯出 PDF 時也不再顯示廣告。', ''], widget=['可以在主畫面加入行事曆、最近筆記和快速書寫小工具。', ''],
    outro='搜尋 PubMed、觀看 YouTube 影片和開啟外部連結需要網路連線。', new='這是第一個版本。')


def body(t, k):
    """k: 0 = 애플, 1 = 구글"""
    line = lambda s: t[s[1:]][k] if s[0] == '@' else s
    return '\n\n'.join([t['intro'], *(f'[{h}]\n' + '\n'.join('• ' + x for x in map(line, rows) if x) for h, rows in t['parts']), t['outro']])


def main():
    out, bad = {}, 0
    for lang, t in L.items():
        apple = dict(name=t['name'], subtitle=t['subtitle'], promo=t['promo'], keywords=t['keywords'], description=body(t, 0), new=t['new'], item=ITEM[lang][0], itemtext=ITEM[lang][1])
        google = dict(name=t['name'], short=t['short'], description=body(t, 1), new=t['new'])
        out[lang] = dict(app=t['app'], apple=apple, google=google)
        checks = [('애플 이름', len(t['name']), 30), ('부제', len(t['subtitle']), 30), ('홍보 문구', len(t['promo']), 170), ('검색어(바이트)', len(t['keywords'].encode()), 100),
                  ('애플 설명', len(apple['description']), 4000), ('구입 이름', len(ITEM[lang][0]), 30), ('구입 설명', len(ITEM[lang][1]), 45), ('구글 이름', len(t['name']), 30), ('짧은 설명', len(t['short']), 80), ('구글 설명', len(google['description']), 4000), ('새 기능', len(t['new']), 500)]
        words = t['keywords'].split(',')
        wrong = [w for w in words if len(w) < 3 or w.lower() in (t['name'] + t['subtitle']).lower()] + (['검색어가 겹침'] if len(set(words)) != len(words) else [])
        wrong += [w for w in ['Android', '안드로이드', 'Google Play'] if w in str(apple)] + [w for w in ['iPhone', 'iPad', 'iCloud', 'Apple', '위젯', 'widget', 'ウィジェット', '小组件', '小工具'] if w in str(google)]
        wrong += [k for k in t if isinstance(t[k], str) and not t[k].strip()]
        bad += sum(n > m for _, n, m in checks) + len(wrong)
        print(lang, *(f'{a} {n}/{m}{"  넘침!" if n > m else ""}' for a, n, m in checks), wrong or '', sep=' | ')
    json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
    sys.exit(bad > 0)


if __name__ == '__main__':
    main()
