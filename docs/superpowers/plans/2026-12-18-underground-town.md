# 地下の街 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 飲み込んだ物が地下の「自分の街」に届き、3×3 の区画がレシピどおりにそろうと完成していく仕組みを足す。

**Architecture:** 保存と割り当ての純粋なロジックを新しい `home.js`（three.js に依存しない ES モジュール）に分け、node の組み込みテストで確かめる。`game.js` は試合中に自分が飲み込んだ種類を数え、試合の終わりに `home.js` へ渡し、タイトル画面で地下の街を描く。

**Tech Stack:** three.js r170（vendor 済み）、素の ES モジュール、`node --test`、Playwright（環境にあるもの）。

**Spec:** `docs/superpowers/specs/2026-12-18-underground-town-design.md`

## Global Constraints

- 既存の localStorage キー（`droptown-stars` `droptown-rules` `droptown-name` `droptown-best` `droptown-bestrank` `droptown-cutbest`）には触らない。新しいキーは `droptown-home` だけ
- ステージ・CPUバトル・ネット対戦の遊び方と速さを変えない
- 物を自分で並べ替える機能、区画完成後の動き（回る観覧車など）、街の共有は作らない
- 画面の文言は日本語、ひらがな多めの今のトーンに合わせる
- 試作のカットモードはタイトルから外す（コードは残してよい）

## Review Focus

- `droptown-home` が壊れた JSON・古い形・負の数 → 空の街として読み込み、落ちない（Task 1 のテスト）
- 何万個も貯めた状態 → 区画に置く数はレシピの上限まで、残りは倉庫の数だけ増える。描く物の数が増え続けない（Task 1・3）
- レシピにない種類（街灯・コーンなど）→ 倉庫に入るだけで、街の表示に影響しない（Task 1）
- 試合の途中でやめた（一時停止→やめる、部屋を出る）→ そこまでに飲み込んだ分も届く。二重に届かない（Task 2）
- ネット対戦の参加側 → 自分の穴が飲み込んだ分だけが届く（Task 2）

---

### Task 1: 地下の街のロジック（home.js）

**Files:**
- Create: `home.js`
- Test: `tests/home.test.mjs`

**Interfaces:**
- Produces:
  - `export const PLOTS: {id:string,name:string,need:{[type:string]:number}}[]`。9区画、配列の順が 3×3 の並び（左上→右下、真ん中が index 4 の `symbol`）
    - `houses` 住宅街 `{house:4,person:20,tree:6}`、`park` 公園 `{tree:8,bush:8,bench:3}`、`shops` 商店街 `{shop:3,person:15,car:6}`、`farm` 畑 `{crop:30,hay:4,tractor:1}`、`symbol` シンボル `{landmark:1}`、`ranch` 牧場 `{cow:5,sheep:5,fence:10}`、`port` 港 `{boat:2,container:6,crate:10}`、`fun` 遊園地 `{carousel:1,cup:5,balloon:15}`、`city` ビル街 `{building:3,taxi:5}`
  - `export const LANDMARKS = ['tower','windmill','ship','wheel']`（どれも `landmark` として数える）
  - `export function emptyHome(): {v:1, stock:{[type]:number}, seen:{[type]:number}}`
  - `export function loadHome(raw: string|null): Home` 壊れていたら `emptyHome()`
  - `export function addStock(home: Home, counts:{[type]:number}): Home`（新しいオブジェクトを返す。0 以下・数でない値は無視）
  - `export function allocate(home: Home): {id, name, need, have:{[type]:number}, done:boolean}[]` 在庫を区画の順に、各区画の必要数まで割り当てる（`landmark` は LANDMARKS の合計から最初の1つ）
  - `export function residents(home: Home): number` = 在庫の人数（person）
  - `export function pending(home: Home): {[type]:number}` = `stock` と `seen` の差（まだ降らせていない分）
  - `export function markSeen(home: Home): Home` = `seen` を `stock` に合わせる

- [ ] **Step 1: 失敗するテストを書く** — `tests/home.test.mjs`（`node:test` と `node:assert/strict`）
  - `loadHome('{broken')` と `loadHome(null)` と `loadHome('{"stock":{"cow":-3}}')` が、`allocate` で全区画 `done:false`・`have` が全部 0
  - `addStock(emptyHome(),{cow:5,sheep:5,fence:10})` の `allocate` で `ranch` が `done:true`、ほかは false
  - `addStock(emptyHome(),{person:30})` で `houses.have.person===20`、`shops.have.person===10`
  - `addStock(emptyHome(),{lamp:50})` で全区画の `have` が 0、`home.stock.lamp===50`
  - `addStock(emptyHome(),{ship:1})` で `symbol` が done
  - `addStock(emptyHome(),{person:99999})` でも `houses.have.person===20`
  - `pending` が `addStock` 後に増え、`markSeen` 後に `{}` になる
- [ ] **Step 2: 実行して失敗を確かめる** — `node --test tests/` → `Cannot find module '../home.js'`
- [ ] **Step 3: `home.js` を実装する**
- [ ] **Step 4: 実行して通る** — `node --test tests/` → 全部 pass
- [ ] **Step 5: コミット** — `git add home.js tests/home.test.mjs && git commit -m "地下の街のロジック"`

### Task 2: 飲み込んだ物を数えて届ける（game.js）

**Files:**
- Modify: `game.js`（`startFall` で自分の穴の分を数える、`setupMatch` で数をリセット、`endMatch`/`showFinal` と途中でやめる経路で届ける、結果画面に1行）
- Modify: `index.html`（結果カードに `<p class="sub" id="rHome" hidden></p>`）
- Test: `tests/e2e-home.mjs`（Playwright。`http://127.0.0.1:8765/` を開く前提、ポートは引数で変更可）

**Interfaces:**
- Consumes: `loadHome`, `addStock`（Task 1）
- Produces: `let gotT={}`（今の試合で自分が飲み込んだ種類→数）、`function deliver(): number`（`gotT` を `droptown-home` に足して保存し、届けた個数を返す。呼んだら `gotT={}`。2回目は 0）。デバッグ用 `__game.home`（読み込んだ Home を返す getter）

- [ ] **Step 1: 失敗するテストを書く** — `tests/e2e-home.mjs`：ステージ1を始め、`__game.move` で 4 秒動かし、`__game.cnt>0` を確かめてから `__game.skip(200)`。結果画面の `#rHome` に「地下の街に」と数が出ること、`JSON.parse(localStorage['droptown-home']).stock` の合計が `cnt` と等しいこと。もう一度ステージを始めて一時停止→「ステージ選択へ」でやめても、合計がその分増えること
- [ ] **Step 2: 実行して失敗を確かめる** — `node tests/e2e-home.mjs` → `#rHome` が見つからない
- [ ] **Step 3: 実装する** — 数えるのは `startFall` の `h===me&&!o.item` の分岐（参加側でも 'f' イベントでここを通る）。届けるのは `showFinal` の先頭と `toTitle` の先頭（`matchOn` か `st==='play'` のとき）。カットモードでは数えない
- [ ] **Step 4: 実行して通る** — `node tests/e2e-home.mjs` → `ok`
- [ ] **Step 5: 既存の確認を流す** — ネット対戦の通しテスト（host/client が同じ結果を見る・ロビーへ戻る）を流して通る
- [ ] **Step 6: コミット**

### Task 3: タイトル画面に地下の街を描く

**Files:**
- Modify: `game.js`（`THEMES` に `home`（`light:'cave'`）、`LIGHTS` に `cave`、`genHome(home)` を追加。`toTitle` と起動時は `genCity` のかわりに `genHome`。住人が歩く処理）
- Test: `tests/e2e-home.mjs` に追記

**Interfaces:**
- Consumes: `allocate`, `residents`（Task 1）、既存の `addSpec`, `drawGround`, `applyTheme`, `TYPES`
- Produces: `function genHome(home: Home): void`、`const PLOT_SLOTS: {[plotId]:{[type]:[x,z,ry][]}}`（区画中心からの相対位置。各種類の必要数ぶんの場所）、デバッグ用 `__game.homeInfo` = `{placed:number, done:string[]}`

- 区画の中心は既存の `blockX(i)+BS/2`（i=0..4 のうち 1,2,3 を使い 3×3）。外側の 16 区画は空き地（洞窟の床の色）
- `cave` の光：空 `0x2a1f3d`、半球光は暖色、太陽は弱め。外側の床は暗い土色
- 置く数は `allocate` の `have` だけ。完成した区画は地面の色を明るくし、看板（完成）を出す
- 住人は `min(60, residents(home))` 人。道を往復するだけでよい
- [ ] **Step 1: 失敗するテストを書く** — 事前に `droptown-home` を `{"v":1,"stock":{"cow":5,"sheep":5,"fence":10,"house":2},"seen":{...同じ}}` にしてタイトルを開くと、`__game.homeInfo.done` が `['ranch']`、`placed===22`。空のときは `placed===0`
- [ ] **Step 2: 実行して失敗を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 実行して通る＋スクリーンショットを目で確かめる**（空の街／牧場だけ完成の街）
- [ ] **Step 5: コミット**

### Task 4: 届いた物が降ってくる演出

**Files:**
- Modify: `game.js`（`genHome` で `pending` の分を空中から落として着地させる。着地音、区画が今回完成したら「○○ 完成！」のトーストと音。最後に `markSeen` して保存）
- Test: `tests/e2e-home.mjs` に追記

**Interfaces:**
- Consumes: `pending`, `markSeen`, `allocate`（Task 1）、`genHome`（Task 3）
- Produces: `__game.homeInfo` に `falling:number` を足す
- [ ] **Step 1: 失敗するテストを書く** — `seen` が空で `stock` に牛5・羊5・柵10 があるとき、タイトル直後は `falling>0`、3 秒後に `falling===0`、`droptown-home` の `seen` が `stock` と同じ、画面に「牧場 完成！」が出た
- [ ] **Step 2: 実行して失敗を確かめる**
- [ ] **Step 3: 実装する** — 落とすのは区画に置かれる物だけ（倉庫行きは落とさない）。1 回の演出で落とすのは最大 80 個、残りは最初から置いた状態
- [ ] **Step 4: 実行して通る**
- [ ] **Step 5: コミット**

### Task 5: 「自分の街」画面と仕上げ

**Files:**
- Modify: `index.html`（タイトルの「カット（試作）」ボタンを外し、「自分の街」ボタンを追加。`#homeV` オーバーレイ：区画ごとに名前・進み具合（例「牛 3/5」）・完成マーク、住人の数、倉庫の合計、もどる）
- Modify: `game.js`（`show()` に `homeV` を追加、一覧を描く `renderHome()`）
- Modify: `README.md`（地下の街の説明を1項目）、`index.html` のバージョン表示を `v1.9.0`
- Test: `tests/e2e-home.mjs` に追記
- [ ] **Step 1: 失敗するテストを書く** — 牧場だけ完成の状態で「自分の街」を押すと、9 区画が並び、牧場に完成マーク、住宅街に「家 0/4」。`#bCut` が無い
- [ ] **Step 2: 実行して失敗を確かめる**
- [ ] **Step 3: 実装する**
- [ ] **Step 4: 実行して通る。全テスト（`node --test tests/`、`node tests/e2e-home.mjs`、ネット対戦の通しテスト）を流す**
- [ ] **Step 5: コミットしてプッシュ、アーティファクトを更新**
