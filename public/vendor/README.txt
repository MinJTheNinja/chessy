EasyMate가 쓰는 오픈 소스

Stockfish 19 (stockfish.js 19.0.2, lite single-threaded / asm)
  라이선스: GPL-3.0. 전문은 /vendor/stockfish/Copying.txt
  소스: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2 , https://github.com/official-stockfish/Stockfish
  고치지 않은 원본 파일이며, 화면과는 UCI 메시지로만 이야기한다.
chess.js 1.4.0
  라이선스: BSD-2-Clause. 전문은 /vendor/chess.js.LICENSE
three.js 0.188.0
  라이선스: MIT. 전문은 /vendor/three.LICENSE
  3D 대국실에 쓰는 부분만 esbuild로 묶었다(목록은 tools/three-entry.js). 코드는 고치지 않았다.
퍼즐
  Lichess 공개 퍼즐 데이터베이스(CC0): https://database.lichess.org
  번호가 em으로 시작하는 입문 문제는 EasyMate가 Stockfish로 만들고 검산했다.
글꼴
  Pretendard(길형진): SIL Open Font License 1.1. 전문은 /vendor/fonts/Pretendard-OFL.txt
  원본(npm pretendard 1.3.9)을 필요한 글자끼리 나누어 woff2로 바꾸고, 이름을 Easymate Text로 바꿨다.
