# CONTENT.md — データの形式・書き方・デモの足し方

解説・用語集・クイズのデータを作る人（作成・検査のエージェントを含む）のための決まりです。型の定義は `js/types.js`、検査は `tools/validate-core.js` にあります。

## 1. ファイル

| ファイル | 中身 |
|---|---|
| `data/meta.json` | `dataVersion`、`schemaVersion`、`parts[]`、`textFiles[]`、`quizFiles[]`、`glossaryFile`、`counts`（`dictFiles`・`tryFile` は使っていない） |
| `data/text/<章id>-<名前>.json` | 章ごとの解説（例：`k02-token.json`） |
| `data/quiz/<章id>-<名前>.json` | 確認クイズ（解説と同じファイル名） |
| `data/glossary.json` | 用語集 |

- 章 id の接頭辞：`k`＝第1部 しくみの基本、`u`＝第2部 使うときのしくみ、`s`＝第3部 広がりと社会。番号は部をまたいだ通し番号（`k01`〜`k06`、`u07`〜`u11`、`s12`〜`s14`）
- 部を足すとき：`meta.json` の `parts[]` に1行足し、章ファイルを置いて `textFiles[]`・`quizFiles[]` に足す。コードの変更は要らない
- `dataVersion` は `sw.js` の `VERSION` と同じ値にする（`YYYY.MM.DD-n`）。`counts` は実数と合わせる（合わないと validate がエラーにする）

## 2. 解説（`data/text/<章id>-<名前>.json`）

```
{ "schemaVersion": 1, "id": "k02", "part": "k", "order": 2,
  "title": "第2章 トークンと次の言葉の予測", "summary": "この章で学ぶこと（2〜3文）", "minutes": 6,
  "sections": [
    { "id": "k02-01", "title": "2.1 文章をトークンに分ける",
      "points": ["要点1", "要点2"],
      "digest": { "text": "まとめ（3〜5文）", "keys": ["覚える項目"] },
      "blocks": [ { "type": "p", "text": "本文" } ],
      "surfaces": [], "status": "ga",
      "sources": [ { "title": "資料の名前", "url": "https://…" } ],
      "checkedAt": "2026-11-15",
      "verification": { "status": "doc-verified", "note": "" },
      "tryIds": [], "dictIds": [] }
  ] }
```

- 節の `id` は `<章id>-<2桁連番>`、`title` は「N.M ○○」
- `minutes`：本文（図を除く）を 1分あたり 500 字として切り上げる
- `surfaces` は空配列、`status` は `ga`、`tryIds`・`dictIds` は空配列のままにする（Claudeまなび帳から引き継いだ項目で、このアプリでは使っていない）
- `sources`：節の主な内容が実際に載っているページを、1件以上。`https` のみ
- `verification.status`：`unverified`（下書き。節に「下書き（未検査）」と表示）／`doc-verified`（別のエージェントが参考資料と照合し、指摘を反映済み）

### ブロック（`blocks[].type`）

| type | 項目 | 用途 |
|---|---|---|
| `h` | `text` | 小見出し |
| `p` | `text` | 段落 |
| `list` | `items[]` | 箇条書き |
| `steps` | `items[]`、`title?` | 番号付きの手順 |
| `figure` | `figure` | 図（3節） |
| `table` | `table: {header[], rows[][]}`、`title?` | 表。`header` に空文字は使えない |
| `note` | `kind`（`tip`／`pitfall`／`caution`）、`text`、`title?` | コツ／つまずきやすい点／注意 |
| `example` | `text`、`answer?`、`title?` | 例。`answer` は折りたたみで表示 |
| `code` | `code`、`lang?`、`caption?` | プロンプトの文例など。コピーボタンが付く。`lang`：`prompt`／`text`／`json` など |
| `demo` | `demo` | さわってみよう（4節）。`demo` はデモの id |

### 文章の記法

- `` `コード` `` はインラインのコード（中は用語リンクしない）
- `[[用語]]` は用語集へのリンク。`[[表示する文字|用語id]]` も使える。用語集に無い語を入れると validate がエラーにする
- `[[ ]]` を付けなくても、用語集の見出し語・別名に一致する語は、その節で最初の1か所が自動でリンクされる
- `[[ ]]` を使えない欄：節の題名・`points`、クイズの問題文・選択肢、用語集の定義、図の中
- HTML は使わない

### 要約（`digest`）

要約表示では、`digest` と、本文のうち小見出し・注意書き・図・表・コード・デモだけを表示する。`digest` は本文にない事実を足さない。

## 3. 図データ

手描きの SVG は使わない。`figure` に書いたデータから `js/render/figure.js` が SVG を作る。色は CSS 変数で、ライト／ダークに追従する。ラベルは短く（全角10字程度まで）。`caption`（任意）は図の下の説明。全部の図は `tools/figures.html` で確認できる（下の記述例も表示される）。

- `layers`（階層図）：`levels[]` は上から順に `{label, note?, hl?}`。`arrow: ["上の意味", "下の意味"]` で左に縦矢印
- `flow`（流れ図）：`steps[]` は `{id, label, kind?, col?, next?}`。`kind`：`process`（既定）／`decision`（ひし形）／`terminal`（角丸）。`next: [{to, label?}]` を省略すると次の要素へつなぐ。分岐は `col` を -1・1 にずらす
- `seq`（並びの図）：`rows[]` は `{title?, cells:[{text, kind?, note?}]}`。`kind`：`hl`／`dim`／`empty`
- `bar`（棒グラフ）：`bars[]` `{label, value, kind?}`
- `chat`（チャット画面の簡略図）：`items[]` は `{role, text, hl?}`。`role`：`user`（右）／`claude`（左。AI の応答）／`tool`（破線の小箱）／`note`（中央の注記）。`title` は上部のバー、`input` は下部の入力欄
- そのほか `tree`・`venn`・`state`・`network`・`terminal`・`dir` も使える（書き方は `js/render/figure.js` と `tools/validate-core.js`）

```json
{ "type": "layers", "arrow": ["広い", "狭い"], "levels": [ { "label": "AI（人工知能）", "note": "総称" }, { "label": "機械学習" }, { "label": "ディープラーニング", "hl": true } ] }
```

```json
{ "type": "flow", "steps": [ { "id": "a", "label": "入力", "kind": "terminal" }, { "id": "b", "label": "次の確率を出す" }, { "id": "c", "label": "終わり？", "kind": "decision", "next": [ { "to": "d", "label": "はい" }, { "to": "b", "label": "いいえ" } ] }, { "id": "d", "label": "完成", "kind": "terminal" } ] }
```

```json
{ "type": "seq", "rows": [ { "title": "窓の中", "cells": [ { "text": "指示" }, { "text": "会話" }, { "text": "質問", "kind": "hl" }, { "text": "空き", "kind": "empty" } ] } ] }
```

```json
{ "type": "bar", "bars": [ { "label": "晴れ", "value": 49, "kind": "hl" }, { "label": "曇り", "value": 22 }, { "label": "雨", "value": 16 } ] }
```

```json
{ "type": "chat", "title": "ツール呼び出しの例", "items": [ { "role": "user", "text": "1234×5678 はいくつ？" }, { "role": "tool", "text": "電卓：1234×5678 → 7006652" }, { "role": "claude", "text": "7,006,652 です。", "hl": true } ], "input": "" }
```

## 4. さわってみよう（デモ）

解説のブロック `{ "type": "demo", "demo": "<id>" }` で、`js/render/demo.js` のデモを表示する。

| id | 中身 | 使っている節 |
|---|---|---|
| `tokenizer` | 文章をトークンに分けて番号を付ける | k02-01 |
| `sampling` | 温度を変えて、次のトークンの確率と選ばれ方を見る | k02-04 |
| `generate` | 1トークンずつ足して文章を作る | k02-05 |
| `embedding` | 言葉の地図で、近い言葉を探す | k03-02 |
| `descent` | 学習率を変えて、坂を下る | k04-03 |
| `attention` | どの言葉に注目しているか | k05-02 |
| `context` | 会話が窓を埋めていく | u07-02 |
| `retrieval` | 質問に近い資料を選んで渡す | u10-02 |
| `diffusion` | ノイズから少しずつ絵にする | s12-02 |

デモを足すとき：

1. `js/render/demo.js` に、要素の配列を返す関数を書き、`DEMOS` に `{ title, render }` を足す
2. `tools/validate-core.js` の `DEMO_IDS` に id を足す
3. 見た目は `css/views.css` の「さわってみよう」の節に足す。色は CSS 変数だけを使う

デモの決まり：

- 説明用の模型であること、本物とどこが違うかを、デモの末尾に必ず書く
- 通信しない。外部のライブラリを使わない。`innerHTML` を使わない（`h()` と、SVG 用の `svg()` で作る）
- 数値を手で決めたものは、そう書く。本文の図や説明の数値と食い違わせない
- ボタンは 44px 以上の高さ。状態の変化は `aria-live` で伝える

## 5. 用語集（`data/glossary.json`）

```
{ "schemaVersion": 1, "terms": [
  { "id": "g-token", "term": "トークン", "reading": "とーくん", "aliases": ["token"],
    "definition": "モデルが文章を扱うときの単位。…", "related": ["g-tokenizer"] }
] }
```

- `id`：`g-` ＋英小文字・数字・ハイフン。一意・不変
- `reading`：ひらがな（英字の略語は読み方をひらがなで。例：RAG→らぐ）。五十音順の並べ替えに使う
- `aliases`：本文で使う別の表記。ほかの用語と重ならないこと
- `definition`：1〜3文。`[[ ]]` は使わず、`related` でつなぐ
- `noAutoLink: true`：一般的な語と同じ表記の用語（「学習」「推論」「パッチ」）は自動リンクせず、本文で `[[学習]]` と書いたときだけリンクする
- 同じ言葉が別の意味でも使われるときは、別名にしない（例：「重み」は、パラメータの意味でも、注意の度合いの意味でも使うので、どの用語の別名にもしていない）

## 6. クイズ（`data/quiz/<章id>-<名前>.json`）

```
{ "schemaVersion": 1, "chapterId": "k02", "questions": [
  { "id": "k02-01-q1", "sectionId": "k02-01",
    "question": "…はどれか。",
    "choices": ["…", "…", "…", "…"], "answer": 3,
    "explanation": "正解の理由と、誤りの選択肢がなぜ違うか（2〜3文）",
    "sources": [ { "title": "…", "url": "https://…" } ] }
] }
```

- 1節あたり2問が目安。`id` は `<節id>-q<連番>`。`answer` は 0〜3。正解の位置は章の中でばらつかせる（全体で偏ると validate が警告する）
- 選択肢は表示のたびに並べ替える（`fixedOrder: true` で固定）
- 仕組み・理由・使い分けを問う。製品ごとに違うことや、すぐ変わることは問わない
- 選択肢の長さをそろえ、正解だけが長くならないようにする。「すべて正しい」などは使わない

## 7. 書き方

- 文体は「です・ます」調。1文は短く。専門用語は初出で説明する
- 数式は使わない。「点数を確率に直す」のように、言葉と図とデモで説明する
- 1章は4〜6分（2,000〜2,500字）、4〜5節。1節は 400〜700字
- 各節の構成の目安：何の話か（`p`）→ 図やデモ → しくみの説明 → つまずきやすい点・注意（`note`）
- 簡略化はしてよいが、言い切りすぎない。「必ず」「すべて」「できない」は、例外が無いときだけ使う。方式がいくつもあるときは「〜の方式では」と限定する
- 製品ごとに違うこと（上限、料金、設定）は「製品によって違う」と書き、数値を書かない
- 健康・お金・法律・権利に関わることは、「国や場面によって違う」「公的な案内や専門家に確かめる」と書く
- 参考資料の文章や図を写さない

## 8. 作成と照合の手順

1. 作成：この文書に従って、章の解説・クイズ・用語を書く。`verification.status` は `unverified` にする
2. `node tools/validate.mjs` を通す
3. 照合：作成者とは別のエージェントが、`tools/QA_BRIEF.md` に従って `work/<章id>-qa.json` を書く（データは書き換えない）
4. 反映：`node tools/qa.mjs` で一覧を見て、`node tools/qa.mjs apply 番号…` で反映する。**`fix` が「〜を出典に加えてください」のような依頼の文になっている指摘は、機械的に反映しない**（本文に依頼の文が入ってしまう）。出典の追加や問題の移動は、手で行う
5. blocker・major をすべて解消した節を `doc-verified` にし、`checkedAt` を更新する
6. `dataVersion` と `sw.js` の `VERSION` を上げ、`node tools/validate.mjs` を通す

一時ファイルは `work/`（git に含めない）に置く。
