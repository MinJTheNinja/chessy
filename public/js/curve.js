// tools/match.mjs로 1,300판쯤 두게 해 잰 값(2026-12-25). Stockfish UCI_Elo 1320, 1500, 1700을 기준점으로 두고 최대우도로 맞췄다. 오차는 대략 ±100이다.
// wild: 아무 수나 두는 비율, slip: 판을 잘못 보고 두는 비율
// STRONG은 그보다 센 상대에게 줄 UCI_Elo 설정값이다. 얕게 읽게 하므로 설정값보다 실제 세기가 낮게 나온다
export const STRONG = [{elo: 1857, uci: 2300}, {elo: 2019, uci: 2500}, {elo: 2290, uci: 2800}];
export default [{elo: 442, wild: 1, slip: 1}, {elo: 563, wild: 0, slip: 1}, {elo: 742, wild: 0, slip: .8}, {elo: 908, wild: 0, slip: .6}, {elo: 1106, wild: 0, slip: .4}, {elo: 1295, wild: 0, slip: .25}, {elo: 1598, wild: 0, slip: .12}, {elo: 1912, wild: 0, slip: 0}];
