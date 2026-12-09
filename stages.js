// ステージ表（tools-gen.mjs が乱数で作り、全探索で「解ける・行き止まりが少ない」物だけ採った）
// pos は左から 0 始まり。events は game 時間順（t 秒・操作の演出中は進まない）。exit は id（NPC は 1 から順）、enter は新しい id（20〜）
// pol: polite=ほかの人から離れた空きに入る / ky=ドアに一番近い空きに入る（となりでも気にしない）。par=最短の手数（全探索）
export const STAGES = [
  {"n": 5, "need": 2, "player": 2, "npcs": [{"type": "normal", "pos": 3}], "events": []},
  {"n": 5, "need": 3, "player": 3, "npcs": [{"type": "normal", "pos": 1}, {"type": "normal", "pos": 0}], "events": []},
  {"n": 6, "need": 3, "player": 3, "npcs": [{"type": "timid", "pos": 2}, {"type": "normal", "pos": 1}], "events": []},
  {"n": 6, "need": 3, "player": 0, "npcs": [{"type": "cocky", "pos": 4}, {"type": "normal", "pos": 3}], "events": []},
  {"n": 7, "need": 4, "player": 5, "npcs": [{"type": "hot", "pos": 2}, {"type": "timid", "pos": 1}, {"type": "normal", "pos": 3}], "events": []},
  {"n": 7, "need": 4, "player": 0, "npcs": [{"type": "phone", "pos": 2}, {"type": "normal", "pos": 5}, {"type": "timid", "pos": 4}], "events": [{"t": 13, "kind": "exit", "id": 1}, {"t": 17, "kind": "enter", "id": 20, "type": "normal", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 0, "npcs": [{"type": "muscle", "pos": 7}, {"type": "cocky", "pos": 6}, {"type": "timid", "pos": 5}], "events": []},
  {"n": 8, "need": 4, "player": 1, "npcs": [{"type": "normal", "pos": 3}, {"type": "hot", "pos": 5}, {"type": "timid", "pos": 4}], "events": [{"t": 8, "kind": "exit", "id": 1}, {"t": 12, "kind": "enter", "id": 20, "type": "timid", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 6, "npcs": [{"type": "phone", "pos": 3}, {"type": "cocky", "pos": 4}, {"type": "muscle", "pos": 7}], "events": [{"t": 11, "kind": "exit", "id": 1}, {"t": 15, "kind": "enter", "id": 20, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 3, "npcs": [{"type": "muscle", "pos": 0}, {"type": "hot", "pos": 6}, {"type": "timid", "pos": 7}], "events": [{"t": 9, "kind": "exit", "id": 3}, {"t": 13, "kind": "enter", "id": 20, "type": "king", "pol": "ky"}]},
  {"n": 7, "need": 4, "player": 0, "npcs": [{"type": "rage", "pos": 5}, {"type": "normal", "pos": 4}, {"type": "timid", "pos": 2}], "events": []},
  {"n": 8, "need": 4, "player": 3, "npcs": [{"type": "rage", "pos": 5}, {"type": "cocky", "pos": 4}, {"type": "timid", "pos": 7}], "events": [{"t": 17, "kind": "exit", "id": 3}, {"t": 21, "kind": "enter", "id": 20, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 7, "npcs": [{"type": "king", "pos": 3}, {"type": "rage", "pos": 4}, {"type": "timid", "pos": 0}], "events": []},
  {"n": 8, "need": 4, "player": 1, "npcs": [{"type": "phone", "pos": 6}, {"type": "rage", "pos": 2}, {"type": "cocky", "pos": 3}], "events": [{"t": 17, "kind": "exit", "id": 1}, {"t": 21, "kind": "enter", "id": 21, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 7, "npcs": [{"type": "muscle", "pos": 3}, {"type": "rage", "pos": 2}, {"type": "hot", "pos": 1}], "events": [{"t": 22, "kind": "exit", "id": 3}, {"t": 26, "kind": "enter", "id": 23, "type": "timid", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 0, "npcs": [{"type": "muscle", "pos": 6}, {"type": "cocky", "pos": 4}, {"type": "phone", "pos": 3}], "events": [{"t": 22, "kind": "exit", "id": 1}, {"t": 26, "kind": "enter", "id": 21, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 6, "npcs": [{"type": "timid", "pos": 1}, {"type": "cocky", "pos": 5}, {"type": "muscle", "pos": 2}, {"type": "normal", "pos": 4}], "events": [{"t": 11, "kind": "exit", "id": 1}, {"t": 15, "kind": "enter", "id": 21, "type": "normal", "pol": "polite"}, {"t": 24, "kind": "exit", "id": 3}, {"t": 28, "kind": "enter", "id": 23, "type": "timid", "pol": "polite"}]},
  {"n": 8, "need": 4, "player": 0, "npcs": [{"type": "hot", "pos": 6}, {"type": "muscle", "pos": 3}, {"type": "cocky", "pos": 4}], "events": [{"t": 22, "kind": "exit", "id": 1}, {"t": 26, "kind": "enter", "id": 21, "type": "normal", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 7, "npcs": [{"type": "rage", "pos": 6}, {"type": "phone", "pos": 2}, {"type": "king", "pos": 1}], "events": [{"t": 24, "kind": "exit", "id": 1}, {"t": 28, "kind": "enter", "id": 21, "type": "timid", "pol": "ky"}]},
  {"n": 8, "need": 4, "player": 7, "npcs": [{"type": "king", "pos": 3}, {"type": "rage", "pos": 1}, {"type": "muscle", "pos": 4}], "events": [{"t": 24, "kind": "exit", "id": 2}, {"t": 28, "kind": "enter", "id": 22, "type": "cocky", "pol": "ky"}]},
]

