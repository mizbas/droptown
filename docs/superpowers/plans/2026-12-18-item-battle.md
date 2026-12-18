# アイテムバトル Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 対戦（バトル・ネット）で？ボックスからアイテムを取り、左下ボタンで使って相手を邪魔できるようにし、「自分の街」を外す。

**Architecture:** 抽選と狙う相手の選び方は three.js を使わない `items.js` に置いて node でテストする。game.js は穴ごとの持ち物 `h.hold`、フタ `h.lid`、バリア `h.bar` を持ち、ホストが判定してネットの状況送信にのせる。見た目と操作は Playwright で確かめる。

**Tech Stack:** three.js r170、ES modules（ビルドなし）、PeerJS、node:test、Playwright

**Spec:** docs/superpowers/specs/2026-12-18-item-battle-design.md

## Global Constraints
- 対象はバトル（CPU）とネット対戦。ステージは今のまま（拾った瞬間に効く）
- 持てるのは1つ。持っている間のボックスは何もくれずに消える
- アイテム：lid（フタ岩）3秒・ゆすると早く取れる／skulls（ドクロまき）3つ、本人は2秒踏まない／shield（バリア）8秒・1回はじく／dash・magnet・big は今の効果
- 使うボタンは左下 `#itm`、指が触れた瞬間に反応（`onPress`）。PC はスペースキー
- 下の順位ほど lid と big が出やすく、1位は shield と skulls が出やすい
- 設定のアイテム オン／オフ（gMagnet, gDash, gBig, gSkull）はボックスから出るものを決める。lid と shield は常に出る。全部オフでもボックスは出る（lid と shield）
- 画面の言葉は日本語。バージョン表示は v1.10.0
- テスト：`node --test tests/*.test.mjs`、`node tests/e2e-*.mjs`（`python3 -m http.server 8765 --bind 127.0.0.1` で配信）、ネット通しは scratchpad の net.js

## Review Focus
- 死んでいる・一時停止中・カウントダウン中に使う → 何も起きず、持ち物も減らない
- フタ岩が飛んでいる間に狙った穴がやられた → 岩は消え、だれにもフタはつかない
- 参加側が「使う」を連打・遅延して2回届く → 1回しか使われない（ホストは持ち物がなければ無視）
- ネット参加側の画面：自分の持ち物アイコン・フタ・バリアがホストの判定どおりに出る
- ステージモードでは？ボックスもボタンも出ない

---

### Task 1: 抽選と狙う相手（items.js）

**Files:**
- Create: `items.js`
- Test: `tests/items.test.mjs`

**Interfaces:**
- Produces:
  - `ITEMS = ['lid','skulls','shield','dash','magnet','big']`
  - `ICON_OF = {lid:'🪨',skulls:'💀',shield:'🛡️',dash:'⚡',magnet:'🧲',big:'⬆️'}`、`NAME_OF`（日本語名：フタ岩・ドクロまき・バリア・ダッシュ・磁石・ビッグ）
  - `itemPool(rules) -> string[]`：lid, shield と、rules.skull/dash/magnet/big が true のもの
  - `rollItem(place:number, count:number, pool:string[], r:()=>number) -> string`：place は 1=1位。順位で重みを変える
  - `lidTarget(holes:{i,r,alive}[], self:{i,r}) -> number|-1`：自分より r が大きい生きた穴で最大のもの。いなければ自分以外で最大。だれもいなければ -1

- [ ] **Step 1: テストを書く**
  - `itemPool({})` は `['lid','shield']`、`itemPool({skull:1,dash:1,magnet:1,big:1})` は6つ全部
  - 1位（place 1 / count 4）で 2000 回引くと shield+skulls が lid+big より多い。最下位（place 4 / count 4）ではその逆。`r` は固定シードの簡単な乱数
  - pool に無いものは出ない（`rollItem(4,4,['shield'],r)` は必ず shield）
  - `lidTarget`：r=[3,5,4] で自分が i=0 → 1、自分が i=1（最大）→ 2、ほかが全部死んでいる → -1
- [ ] **Step 2: `node --test tests/*.test.mjs` で失敗を確かめる**（Expected: items.js が無いので FAIL）
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 通るのを確かめる**
- [ ] **Step 5: コミット**

### Task 2: ？ボックスと持ち物と左下ボタン（ダッシュ・磁石・ビッグ・バリア）

**Files:**
- Modify: `game.js`（TYPES に `box`、spawnItem・itemFx、`useItem(h)`、`pressItem()`、HUD、キー、`__game`）
- Modify: `index.html`（`#itm` ボタンと CSS。左下、78px の丸、中にアイコン）
- Test: `tests/e2e-items.mjs`（新規）

**Interfaces:**
- Consumes: `itemPool`, `rollItem`, `ICON_OF`, `NAME_OF`（Task 1）
- Produces: 穴の `h.hold:string|null`、`h.bar:number`（残り秒）、`useItem(h)`（シム側、持ち物を消費して効果）、`pressItem()`（自分用。参加側は `{t:'use'}` を送る）、`__game.hold`（自分の持ち物）、`__game.giveItem(t)`（テスト用、自分に持たせる）、`__game.boxes()`（生きているボックスの数）

- [ ] **Step 1: テストを書く**（`startSolo('battle')` 後カウントダウンを待つ）
  - バトルではボックスが出る（`__game.boxes()>0`）、ステージでは 0 で `#itm` は hidden
  - `giveItem('dash')` → `#itm` が見えてアイコンが出る → 2本指の要領で `#itm` に touchStart → 自分がダッシュ状態になり `hold===null`
  - 持っているときにボックスを飲んでも hold は変わらない（`giveItem('shield')` のあと、自分の目の前にボックスを置いて飲ませる。`__game.placeBox()` をテスト用に足してよい）
  - スペースキーでも使える
  - 一時停止中に押しても `hold` は残る
- [ ] **Step 2: 失敗を確かめる**
- [ ] **Step 3: 実装する** — ボックスは TYPES の `box`（item:1、黄色い箱に「？」）。バトル・ネットでは spawnItem が box だけを出す。飲んだら `hold` が空なら `rollItem(順位, 生きている数, itemPool(rules), Math.random)`。shield は `h.bar=8`、dash/magnet/big は今の itemFx を呼ぶ。バリア中は穴のふちを水色にする
- [ ] **Step 4: 通るのを確かめる。e2e-vac / e2e-touch も通る**
- [ ] **Step 5: コミット**

### Task 3: フタ岩とドクロまき

**Files:**
- Modify: `game.js`
- Test: `tests/e2e-items.mjs` に追記

**Interfaces:**
- Consumes: `lidTarget`（Task 1）、`useItem`、`h.bar`（Task 2）
- Produces: `h.lid:number`（残り秒）、飛んでいる岩の一覧、`__game.lids`（穴ごとの lid 秒）、`__game.skullsOf()`（落とした本人つきのドクロ数）

- [ ] **Step 1: テストを書く**
  - CPU 2 体のバトルで、自分を一番小さくして `giveItem('lid')` → 使う → 1.5 秒以内に一番大きい CPU の `lid>0`。フタの間、その穴は何も飲み込まない（数が増えない）
  - その CPU に `bar` があると、岩ははじかれて `lid===0`、`bar===0`
  - 岩が飛んでいる間に狙った穴が死んだら、だれにもフタはつかない
  - フタの穴をゆすると早く取れる：同じ 3 秒でも、ゆすった穴は 2 秒以内に `lid===0`
  - `giveItem('skulls')` → 使う → 自分の後ろにドクロが 3 つ増え、自分はその場に 1.5 秒いても縮まない
- [ ] **Step 2: 失敗を確かめる**
- [ ] **Step 3: 実装する** — 岩は 0.8 秒の放物線で飛ぶ。着地で狙いの穴がまだ生きていれば、bar があれば bar=0、なければ lid=3。lid 中は tipUpdate がその穴を対象にしない。ゆすり：移動向きの変化量（角度）を毎フレーム足し、合計に応じて lid を余分に減らす。フタの岩は穴の大きさに合わせた灰色の岩。ドクロは spawnItem と同じ作り方で穴の後ろ（移動の反対向き）に並べ、`own`（落とした穴）と `ownT`（clock+2）を持たせ、その間は本人の穴の対象にしない
- [ ] **Step 4: 通るのを確かめる**
- [ ] **Step 5: コミット**

### Task 4: CPU とネット対戦

**Files:**
- Modify: `game.js`（think、netFlush、applySnap、host のメッセージ処理）
- Test: `tests/e2e-items.mjs` に追記、scratchpad の net.js を通す

**Interfaces:**
- Consumes: `useItem`, `h.hold`, `h.lid`, `h.bar`（Task 2・3）
- Produces: 状況送信のフラグ `32:bar, 64:lid`、`hd:` 穴ごとの持ち物（`ITEMS` の番号+1、空は 0）、イベント `['lr',from,to]`（岩が飛んだ見た目用）、参加側からの `{t:'use'}`

- [ ] **Step 1: テストを書く**
  - CPU に持たせると（`__game.giveCpu(i,t)` テスト用）5 秒以内に使う（hold が空になる）
  - ネット：ホストと参加側の 2 ページ。参加側の自分に持たせて（ホスト側で `giveItem` 相当を参加側の穴に）参加側でボタンを押す → ホストでその穴の効果が出て、参加側の `#itm` が消える。連続 2 回押しても 1 回だけ効く
  - 参加側の画面でも、フタの付いた穴に岩が見える
- [ ] **Step 2: 失敗を確かめる**
- [ ] **Step 3: 実装する** — CPU：hold があれば think のたびに判断。lid は狙いがいればすぐ、skulls は近くに自分より大きい穴がいるとき、ほかはすぐ。ボックスは今のアイテムと同じく好んで取る
- [ ] **Step 4: 通るのを確かめる。net.js も exit 0**
- [ ] **Step 5: コミット**

### Task 5: 「自分の街」を外して仕上げ

**Files:**
- Modify: `game.js`（genHome・walkHome・dropHome・deliver・renderHome・home.js の import・THEMES.home・LIGHTS.cave を外す。toTitle と起動時は v1.8 のとおり genCity）
- Modify: `index.html`（`#bHome`・`#homeV`・`#rHome` を外す。v1.10.0）
- Delete: `home.js`, `tests/home.test.mjs`, `tests/e2e-home.mjs`
- Modify: `README.md`（地下の街の項目を外し、アイテムバトルの項目を足す）
- Test: `tests/e2e-items.mjs` に追記

- [ ] **Step 1: テストを書く** — タイトルに `#bHome` が無い、`__game.map` が home ではない、`localStorage` の `droptown-home` は残ったまま
- [ ] **Step 2: 失敗を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 全部のテスト（unit、e2e-items、e2e-vac、e2e-touch、net.js）を通す**
- [ ] **Step 5: コミットしてブランチをプッシュ**
