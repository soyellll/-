#!/bin/bash
# 시뮬레이터에서 앱을 켠다. PDF를 넣고 필기한 뒤 앱을 껐다 켜서 남아 있는지, 글꼴·PDF 일꾼·PubMed·백업이 되는지 본다.
set -u
app=build/Build/Products/Debug-iphonesimulator/MyNotes.app; id=com.leylos.mynotes.test; mkdir -p shots
ls "$app" "$app/app" "$app/web" "$app/PlugIns/MyNotesWidget.appex" || exit 1
dev=$(xcrun simctl list devices available -j | python3 -c "import json,sys; print([d['udid'] for r,l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in l if d['name'].startswith('$1')][-1])")
xcrun simctl boot "$dev"; xcrun simctl bootstatus "$dev" -b >/dev/null
xcrun simctl install "$dev" "$app" || exit 1
photos() { for f in shots/*.png; do sips -Z 700 -s format jpeg -s formatOptions 45 "$f" --out "$f.jpg" >/dev/null; echo "SHOT $(basename "$f" .png) $(base64 -i "$f.jpg" | tr -d '\n')"; done; }
why() { # 실패했을 때: 화면, 앱이 살아 있는지, 꺼진 기록
  photos; echo "살아 있음: $(xcrun simctl spawn "$dev" launchctl list | grep -c $id)"; ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | head -5
  for f in $(ls -t ~/Library/Logs/DiagnosticReports/MyNotes* 2>/dev/null | head -1); do head -c 6000 "$f"; done
  xcrun simctl spawn "$dev" log show --last 5m --style compact --predicate 'process == "MyNotes" AND messageType >= 16' 2>/dev/null | tail -25 | cut -c1-300
}
run() { # 이름, 자바스크립트, 있어야 할 결과
  xcrun simctl terminate "$dev" $id 2>/dev/null
  SIMCTL_CHILD_NOTES_JS="$until $2" xcrun simctl launch --stdout="$PWD/shots/$1.txt" --stderr="$PWD/shots/$1.err" "$dev" $id -AppleLanguages "(${lang:-ko})" || exit 1
  for i in $(seq ${wait:-60}); do grep -q CHECK "shots/$1.txt" 2>/dev/null && break; sleep 1; done
  sleep 2; xcrun simctl io "$dev" screenshot "shots/$1.png" >/dev/null 2>&1
  echo "$1: $(grep CHECK "shots/$1.txt" | cut -c1-900)"
  grep CHECK "shots/$1.txt" | grep -q "$3" || { echo "::error title=$1::결과가 다름: $(cat "shots/$1.txt" "shots/$1.err" | tail -c 900 | tr '\n' ' ')"; why; exit 1; }
}
until='const until = async f => { for (let i = 0; i < 200; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error("기다리다 끝남 " + f + " " + document.body.innerText.slice(0, 200)); }; await until(() => Store.state.remote === "off");'
# 막 켠 시뮬레이터는 첫 실행이 몇 분 걸릴 때가 있다
wait=300 run 1-home 'await until(async () => (await document.fonts.load("600 16px \"Pretendard Variable\"", "가")).length); await until(() => document.querySelector("#sync").textContent === "이 기기에 저장됨"); return "home top=" + Math.round(document.body.getBoundingClientRect().top) + " sync=" + document.querySelector("#sync").textContent;' '이 기기에 저장됨'
# 7MB가 넘는 PDF로, 3MB씩 나누어 저장하는 자리까지 지난다. 파일을 고르는 창 대신 앱이 받는 자리에 바로 넣는다.
run 2-write 'const d = await PDFLib.PDFDocument.create(), g = d.addPage([400, 560]); g.drawText("Angelica gigas test page", { x: 40, y: 480 }); const pdf = new Uint8Array(await new Blob([await d.save(), "\n%" + "x".repeat(7e6) + "\n"]).arrayBuffer()); const t = new DataTransfer(); t.items.add(new File([pdf], "시험 노트.pdf", { type: "application/pdf" })); const f = document.querySelector("#file"); f.files = t.files; f.dispatchEvent(new Event("change")); await until(() => document.querySelector(".modal footer .primary")); document.querySelector(".modal footer .primary").click(); await until(() => V.pages[0] && V.pages[0].ink); V.memoAt(V.pages[0], 0, 100, { v: "아이폰 메모" }, false); const b = await Store.getPDF(V.it); __leave(); document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 1500)); return "write same=" + (b.byteLength === pdf.length && Zip.crc(new Uint8Array(b)) === Zip.crc(pdf)) + " text=" + (await V.pageText(1)).trim();' 'same=true text=Angelica gigas test page'
run 3-again 'await until(() => V.pages[0] && V.pages[0].ink && V.all("n").length); return "again " + V.all("n")[0].o.v + " / " + V.it.title;' 'again 아이폰 메모'
run 4-backup 'await until(() => V.pages[0] && V.pages[0].ink); document.querySelector("#bback").click(); await until(() => !document.querySelector("#library").hidden); Exp.backup(true); await new Promise(r => setTimeout(r, 4000)); return "backup " + document.querySelector("#toast").textContent;' 'backup'
# 나의 노트 파일: 앱이 만든 .mynotes를 파일 앱에서 누른 것처럼 열면 묻고, 지운 노트가 필기까지 돌아오는지
plutil -extract UTExportedTypeDeclarations.0.UTTypeTagSpecification.public\\.filename-extension.0 raw "$app/Info.plist" 2>/dev/null | grep -q mynotes || plutil -p "$app/Info.plist" | grep -q '"mynotes"' || { echo "::error::파일 확장자가 등록되지 않음"; exit 1; }
made=$(find "$(xcrun simctl get_app_container "$dev" $id data)" -name '*.mynotes' | head -1); [ -n "$made" ] || { echo "::error::.mynotes 파일이 없음"; why; exit 1; }; cp "$made" "$PWD/shots/b.mynotes"
run 41-gone 'await until(() => !document.querySelector("#library").hidden || V.pages[0]); if (V.it) await V.close(); for (const i of Store.live()) await Store.removeItem(i.id); await new Promise(r => setTimeout(r, 800)); return "gone " + Store.live().length + " trans=" + Trans.on();' 'gone 0 trans=false'
SIMCTL_CHILD_NOTES_URL="file://$PWD/shots/b.mynotes" run 42-open 'await until(() => document.querySelector("dialog.mini .primary")); document.querySelector("dialog.mini .primary").click(); await until(() => Store.live().length); await new Promise(r => setTimeout(r, 1500)); await App.open(Store.live()[0]); await until(() => V.pages[0] && V.pages[0].ink && V.all("n").length); return "open " + V.all("n")[0].o.v;' 'open 아이폰 메모'
# 유튜브 재생 창이 뜨고 제목과 그림을 받는지 본다(화면 사진으로 재생도 확인)
run 6-tube 'await until(() => !document.querySelector("#library").hidden || V.pages[0]); await App.open(Store.live()[0]); await until(() => V.pages[0] && V.pages[0].pics); Media.words("https://youtu.be/aqz-KE-bpKQ"); await until(() => V.all("i").some(x => x.o.k === "y" && x.o.im && x.o.v)); Media.off(); V.hidePop(); document.querySelector("button.play").click(); await new Promise(r => setTimeout(r, 6000)); return "tube " + V.all("i")[0].o.v;' 'tube '
run 5-pubmed 'let r; try { r = await PM.search("35486828"); } catch (e) { return "pubmed error " + e.message; } return "pubmed " + r[0].title + " | " + r[0].journal + " | " + r[0].year + " | " + r[0].doi;' '10.1080/19440049.2022.2069291'
# 위젯: 앱이 추린 자료가 함께 쓰는 폴더에 적히는지, 위젯에서 누른 주소로 그 자리가 열리는지, 위젯 화면이 제대로 그려지는지
run 7-widget 'await until(() => !document.querySelector("#library").hidden || V.pages[0]); Store.putItem({ id: "cm", kind: "cat", at: 1, name: "회의록", ic: "people", f: [["fl", "흐름", "meet", "meet"]], p: [], fn: {} }); const m = newItem("cm", { title: "주간 회의" }), d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }; m.op = Date.now(); m.f = { fl: "## 안건\n- [ ] 발표 자료 보내기 @" + d(0) + "\n- [ ] 시료 정리 @" + d(1) + "~" + d(3) }; Store.putItem(m); await new Promise(r => setTimeout(r, 3500)); return "widget " + await webkit.messageHandlers.note.postMessage({ op: "get", store: "items", key: m.id }).then(x => !!x);' 'widget true'
box=$(xcrun simctl get_app_container "$dev" $id groups | awk '{print $2}' | head -1); ls -l "$box/widget.json" || { echo "::error::위젯 자료가 없음"; why; exit 1; }
python3 -c "import json,sys; w=json.load(open(sys.argv[1])); assert w['lock'] is True; print('위젯 자료', len(w['due']), len(w['recent']), [m['n'] for m in w['make']]); assert len(w['due'])==2 and w['recent'] and w['make']" "$box/widget.json" || exit 1
SIMCTL_CHILD_NOTES_URL="mynotes://cal" run 8-link 'await until(() => document.querySelector("#calw")); return "link " + document.querySelector("#calw").textContent.includes("시료 정리") + " lock=" + !!document.querySelector("#calw .lockb");' 'link true lock=true'
# 평생 이용권: 사지 않은 앱에서는 한도를 넘을 때 구매 창이 뜨고, 상품을 못 받아도 앱이 멈추지 않는지
run 91-shop 'await Pro.ready; await until(() => !document.querySelector("#library").hidden || V.pages[0]); if (V.pages[0]) document.querySelector("#bback").click(); for (let i = 0; i < 5; i++) Store.putItem({ id: "ct" + i, kind: "conti", at: i + 1, t: "콘티 " + i, d: "2027-01-01", l: [] }); Conti.make([]); await new Promise(r => setTimeout(r, 2500)); const d = document.querySelector("dialog"); return "shop full=" + Pro.full() + " " + d.querySelector("h2").textContent + " " + d.querySelector("footer").textContent;' 'shop full=false 평생 이용권'
# 광고: 시험용 광고가 받아지는지, 닫으면 내보내기로 이어질 답이 오는지. 못 받아도 멈추지 않아야 한다
run 94-ad 'await Pro.ready; await until(() => !document.querySelector("#library").hidden || V.pages[0]); const l = await Promise.race([nativeNote.ad("load"), new Promise(r => setTimeout(() => r({ late: 1 }), 15000))]); let end = 0; nativeNote.ad("show").then(r => { end = r; }); await new Promise(r => setTimeout(r, 6000)); return "ad load=" + JSON.stringify(l) + " end=" + JSON.stringify(end);' 'ad load='
# iCloud 자동 백업: 시뮬레이터에는 iCloud가 없어 앱 안의 보통 폴더로 대신한다. 앱을 나가면 저절로 백업되는지, 지운 노트와 PDF가 같은 내용으로 되살아나는지
export SIMCTL_CHILD_NOTES_CLOUD=1; ask='const ask = (act, v) => nativeNote.cloud(act, v), mine = async () => { const s = await ask("state"); return !s.busy && s.list.find(x => x.own); };'
run 92-cloud "$ask"' await until(mine); await until(() => !document.querySelector("#library").hidden || V.pages[0]); const i = Store.live().find(x => x.hasPdf); i.bib = { ...i.bib, title: "백업 시험" }; Store.putItem(i); await new Promise(r => setTimeout(r, 800)); return "cloud n=" + ((await mine()).n > 0);' 'cloud n=true'
home="$(xcrun simctl get_app_container "$dev" $id data)/Library/Application Support/cloud-test/Backup"
xcrun simctl launch "$dev" com.apple.mobilesafari >/dev/null; for i in $(seq 30); do python3 - "$home" <<'P' && break; sleep 1; done
import glob, json, sys, zlib
d = glob.glob(sys.argv[1] + '/*/info.json')[0][:-9]; z = json.loads(zlib.decompress(open(d + 'notes.z', 'rb').read(), -15))
if not any('백업 시험' in v for v in z['items'].values()): sys.exit(1)
print('나갈 때 백업됨', json.load(open(d + 'info.json')), len(z['items']), len(z['ann']), len(glob.glob(d + 'files/*')))
P
[ "$i" = 30 ] && { echo "::error::앱을 나갈 때 백업되지 않음"; xcrun simctl io "$dev" screenshot shots/92-left.png; why; ls -lR "$home"; exit 1; }
run 93-restore "$ask"' await until(mine); await ask("on", { on: false }); await until(async () => !(await ask("state")).busy); const b = await mine(), i = Store.live().find(x => x.hasPdf), crc = async () => Zip.crc(new Uint8Array(await Store.getPDF(Store.items.get(i.id)))), was = await crc(), ann = (await Store.readAnn(i.id)).size; if (V.it) await V.close(); await Store.removeItem(i.id); await new Promise(r => setTimeout(r, 800)); const gone = !await Store.getPDF({ id: i.id }).catch(() => null); await Cloud.back(b); const back = await crc() === was && (await Store.readAnn(i.id)).size === ann && titleOf(Store.items.get(i.id)); await ask("drop", { id: b.id }); const left = (await ask("state")).list.length; Exp.backupDlg(() => {}, null); await new Promise(r => setTimeout(r, 1200)); const t = document.querySelector(".cloud").textContent; await ask("on", { on: true }); return "restore gone=" + gone + " ann=" + (ann > 0) + " back=" + back + " left=" + left + " " + t;' 'restore gone=true ann=true back=백업 시험 left=0 iCloud 자동 백업꺼져 있습니다'
unset SIMCTL_CHILD_NOTES_CLOUD
# 이름: 휴대폰 언어마다 홈 화면 이름과 앱 안의 제목이 같은지. 다섯 언어가 아니면 영어
name() { # 언어, 폴더, 이름
  for b in "$app" "$app/PlugIns/MyNotesWidget.appex"; do got=$(plutil -extract CFBundleDisplayName raw "$b/$2.lproj/InfoPlist.strings"); [ "$got" = "$3" ] || { echo "::error::$1 이름이 다름: $got"; exit 1; }; done
  lang="$1" run "9-name-$1" 'await until(() => !document.querySelector("#library").hidden || V.pages[0]); if (V.pages[0]) { document.querySelector("#bback").click(); await until(() => !document.querySelector("#library").hidden); } return "name " + document.querySelector("#ltitle").textContent + " " + document.title;' "name $3 $3"
}
name ko ko "나의 노트"; name en en "My Notes"; name ja ja "マイノート"; name zh-Hans zh-Hans "我的笔记"; name zh-Hant-TW zh-Hant "我的筆記"; name fr en "My Notes"
here="$(cd "$(dirname "$0")" && pwd)"; snap=shots/Snap.app; mkdir -p $snap; cp "$here"/MyNotesWidget/fonts/*.otf $snap/
printf '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.leylos.snap</string><key>CFBundleExecutable</key><string>Snap</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string><key>CFBundleShortVersionString</key><string>1</string><key>UILaunchScreen</key><dict/><key>UIAppFonts</key><array><string>Pretendard-Regular.otf</string><string>Pretendard-SemiBold.otf</string></array></dict></plist>' > $snap/Info.plist
xcrun -sdk iphonesimulator swiftc -swift-version 5 -D SNAP -parse-as-library -target "$(uname -m)-apple-ios17.5-simulator" "$here"/MyNotesWidget/*.swift "$here"/snap/Snap.swift -o $snap/Snap && codesign -s - -f $snap && xcrun simctl install "$dev" $snap || exit 1
docs="$(xcrun simctl get_app_container "$dev" com.leylos.snap data)/Documents"; mkdir -p "$docs"; cp "$box/widget.json" "$docs/"
xcrun simctl launch --stdout="$PWD/shots/snap.txt" --stderr="$PWD/shots/snap.err" "$dev" com.leylos.snap; for i in $(seq 40); do grep -q "SNAP 끝" shots/snap.txt 2>/dev/null && break; sleep 1; done; cat shots/snap.txt; grep -q "글꼴 있음" shots/snap.txt || { tail -5 shots/snap.err; exit 1; }
for f in "$docs"/*.png; do cp "$f" "shots/w-$(basename "$f")"; done; rm -rf $snap; ls shots | grep -c '^w-'
echo "::group::화면 사진(base64)"
photos
echo "::endgroup::"
