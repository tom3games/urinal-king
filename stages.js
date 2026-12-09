// ステージ表（tools-gen.mjs が乱数で作り、全探索で「解ける・行き止まりが少ない」物だけ採った）
// pos は左から 0 始まり。events は game 時間順（t 秒・操作の演出中は進まない）。exit は id（NPC は 1 から順）、enter は新しい id（20〜）
// pol: polite=ほかの人から離れた空きに入る / ky=ドアに一番近い空きに入る（となりでも気にしない）。par=最短の手数（全探索）
export const STAGES = [
  {"n": 5, "need": 2, "player": 2, "npcs": [{"type": "normal", "pos": 3}], "events": []},
  {"n": 5, "need": 3, "player": 3, "npcs": [{"type": "normal", "pos": 1}, {"type": "normal", "pos": 0}], "events": []},
  {"n": 6, "need": 3, "player": 3, "npcs": [{"type": "timid", "pos": 2}, {"type": "normal", "pos": 1}], "events": []},
  {"n": 6, "need": 3, "player": 0, "npcs": [{"type": "cocky", "pos": 4}, {"type": "normal", "pos": 3}], "events": []},
  {"n": 7, "need": 4, "player": 5, "npcs": [{"type": "hot", "pos": 2}, {"type": "timid", "pos": 1}, {"type": "normal", "pos": 3}], "events": []},
  {"n": 7, "need": 4, "player": 0, "npcs": [{"type": "phone", "pos": 2}, {"type": "normal", "pos": 5}, {"type": "timid", "pos": 4}], "events": [{"t": 40, "kind": "exit", "id": 1}, {"t": 55, "kind": "enter", "id": 20, "type": "normal", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 0, "npcs": [{"type": "muscle", "pos": 7}, {"type": "cocky", "pos": 6}, {"type": "timid", "pos": 5}], "events": []},
  {"n": 8, "need": 4, "player": 1, "npcs": [{"type": "normal", "pos": 3}, {"type": "hot", "pos": 5}, {"type": "timid", "pos": 4}], "events": [{"t": 35, "kind": "exit", "id": 1}, {"t": 55, "kind": "enter", "id": 20, "type": "timid", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 6, "npcs": [{"type": "phone", "pos": 3}, {"type": "cocky", "pos": 4}, {"type": "muscle", "pos": 7}], "events": [{"t": 40, "kind": "exit", "id": 1}, {"t": 60, "kind": "enter", "id": 20, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 3, "npcs": [{"type": "muscle", "pos": 0}, {"type": "hot", "pos": 6}, {"type": "timid", "pos": 7}], "events": [{"t": 45, "kind": "exit", "id": 3}, {"t": 65, "kind": "enter", "id": 20, "type": "king", "pol": "ky"}]},
]
