#!/bin/bash
# 나의 단어장을 받아(다시 실행하면 최신 버전으로 바꿔) Xcode로 연다. 전에 고른 서명 팀과 앱 번호는 그대로 쓴다.
# 앱 번호를 바꾸려면 뒤에 적는다:  bash open.sh com.leylos.mywords.test  (.test로 끝나면 시험용이라 이용권 없이 모두 열린다)
set -euo pipefail
main() {
  local dir="${CARDS_DIR:-$HOME/MyCards}" from="${CARDS_FROM:-https://github.com/leyloslog/myseries.git}" branch=claude/confident-hypatia-b4n3rt
  local ios="$dir/cards/ios" team="" id="${1:-}"
  local project="$ios/MyCards.xcodeproj/project.pbxproj" mine="$ios/Local.xcconfig"
  if [ -d "$dir/.git" ]; then
    # Xcode에서 고른 값은 프로젝트 파일에 적힌다. 새로 받을 때 부딪치지 않게 따로 옮겨 둔다.
    team=$(sed -n 's/.*DEVELOPMENT_TEAM = "\{0,1\}\([A-Z0-9]\{10\}\)"\{0,1\};.*/\1/p' "$project" | head -1)
    [ -n "$id" ] || id=$(grep -o 'PRODUCT_BUNDLE_IDENTIFIER = [A-Za-z0-9.-]*;' "$project" | sed 's/.* = //; s/;//; s/\.widget$//' | head -1 || true)
    if [ -f "$mine" ]; then
      [ -n "$team" ] || team=$(sed -n 's/^DEVELOPMENT_TEAM = //p' "$mine")
      [ -n "$id" ] || id=$(sed -n 's/^APP_ID = //p' "$mine")
    fi
    if ! git -C "$dir" diff --quiet -- cards/ios/MyCards.xcodeproj; then
      cp "$project" "$dir.project-backup"
      git -C "$dir" checkout --quiet -- cards/ios/MyCards.xcodeproj
    fi
    git -C "$dir" remote set-url origin "$from"
    git -C "$dir" pull --quiet --autostash --ff-only
  else
    git clone --quiet --depth 1 --branch "$branch" "$from" "$dir"
  fi
  { [ -z "$id" ] || echo "APP_ID = $id"; [ -z "$team" ] || echo "DEVELOPMENT_TEAM = $team"; } > "$mine"
  if [ -n "$team" ]; then
    echo "받았습니다. 서명 팀은 전에 고른 것($team)을 그대로 씁니다. 아이폰을 고르고 ▶를 누르세요."
  else
    echo "받았습니다. Signing & Capabilities에서 MyCards와 MyCardsWidget 둘 다 Team을 고른 뒤 ▶를 누르세요."
  fi
  [ -n "${CARDS_DIR:-}" ] || open "$ios/MyCards.xcodeproj"
}
main "$@"
