# HTML5 Canvas 테트리스

`/tetris` 폴더에 HTML5 Canvas + Vanilla JS로 구현한 테트리스 게임입니다.

## 실행 방법 (Ubuntu)

```bash
cd /workspace/Lany
python3 -m http.server 8000
```

브라우저에서 아래 주소 접속:

- http://localhost:8000/tetris/

## 기본 조작

- `←` / `→`: 좌우 이동
- `↓`: 소프트드롭
- `Space`: 하드드롭
- `Z` / `X`: 반시계 / 시계 회전
- `C`: Hold (한 턴 1회)
- `P`: 일시정지
- `R`: 재시작

## 셀프 체크

- 게임 시작 시 10x20 보드에 블록이 정상적으로 스폰되는지 확인
- `← → ↓ Space Z X` 키 입력 동작 확인
- 한 줄 이상 채웠을 때 라인 삭제, 점수/라인/레벨 증가 확인
- `C` 홀드 시 블록 보관 및 한 턴 1회 제한 확인
- 블록이 꼭대기에 닿아 스폰 불가 시 `GAME OVER` 오버레이 표시 확인
