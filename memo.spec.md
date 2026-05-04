# Recipe Walk 仕様メモ（現行実装ベース）

## 0. スコープ

- 対象: `/app` 配下の Recipe Map 実装（Nuxt + Vue + Canvas）
- 目的: レシピ群を「類似度に基づく 2D マップ」として探索できること
- 本書は「実装されている仕様」の整理であり、アイデア段階の未実装要件は分離して扱う

## 1. 構造（責務分割）

1. `app/composables/recipe-map/recipes.ts`

- レシピの静的データソース

2. `app/composables/recipe-map/similarity.ts`

- 特徴量抽出（材料・手順・タグ・時間）
- レシピ間スコア算出
- 重み正規化

3. `app/composables/recipe-map/layout.ts`

- 類似度行列を距離制約へ変換
- 力学レイアウトで 2D 座標に配置
- 座標をワールド領域へ正規化

4. `app/composables/useRecipeMap.ts`

- 画面状態管理（選択・ホバー・ズーム・ドラッグ・検索・トースト）
- Canvas 描画とイベント処理

5. `app/components/RecipeMapView.vue` + `app/components/recipe-map/*.vue`

- UI パネル構成（Toolbar / Weight / Detail / MiniMap / Toast）

## 2. データモデル

- `RecipeContent`
  - `id`, `name`, `description`, `ingredients[]`, `steps[]`, `time`, `difficulty`
- `SimilarityWeights`
  - 正規化済み重み（合計 1）
- `SimilarityWeightInputs`
  - UI 入力値（0〜100）
- `RecipeSimilarity`
  - `recipeId`, `recipeName`, `score`, `breakdown`
- `PositionedRecipe`
  - `RecipeContent` + `x`, `y`, `color`, `similarities[]`
- `BackTarget`
  - 戻る先（`x`, `y`, `name`, `zoom`）

## 3. 類似度仕様

1. 材料類似度

- 表記ゆれを正規化（例: `しょうゆ` → `醤油`、`鶏もも肉` → `鶏肉`）
- トークンと文字 bi-gram を重み付きでベクトル化
- コサイン類似度を使用

2. 手順類似度

- 手順文をトークン化 + bi-gram 化
- 動作タグ（炒める/煮る/焼く など）を抽出し加点
- コサイン類似度を使用

3. タグ類似度

- 料理名/説明/材料/手順からルールベース抽出（和食・洋食・中華・汁物など）
- Jaccard 類似度を使用

4. 時間類似度

- `xx分` / `xx時間` を分に変換
- 差分に対し指数減衰 `exp(-delta/35)` を適用

5. 総合スコア

- `ingredients * w1 + steps * w2 + tags * w3 + time * w4`
- 最終値を `[0, 1]` に clamp

## 4. レイアウト仕様

- ワールド固定サイズ: `2400 x 1700`
- 初期配置: レシピ ID と名前から決定的 seed を生成し円環状に散布
- 力学シミュレーション
  - 反発力 + バネ力 + 中心引力 + 減衰
  - 類似度を目標距離へ変換（高類似ほど近距離）
- 反復後、ワールド内に再スケール・再配置
- 同入力（レシピ+重み+反復数）で決定的に同じ結果になる

## 5. 画面状態仕様

- View: `viewX`, `viewY`, `zoom`
- Recipe state: `hoveredId`, `selectedId`, `selectedRecipe`
- Search state: `searchText`
- Weight state: `weightInputs`, `normalizedWeights`, `showWeightPanel`
- Feedback state: `toastText`, `toastVisible`
- Navigation state: `backTarget`, `isBackDisabled`, `backButtonTitle`

### ズームレベル

- `overview`: `zoom < 0.94`
- `focus`: `0.94 <= zoom < 1.75`
- `recipe`: `zoom >= 1.75`

## 6. 表示・操作仕様

1. メインキャンバス

- 背景グラデーション + 補助図形 + グリッド
- レシピピン描画
- 選択時パルス
- ホバー時カード
- 類似リンク（選択時は上位5件、overview 時は各ノードの最上位リンク）

2. ミニマップ

- 全ノードの俯瞰位置と現在ビューポート矩形を表示
- クリック位置へアニメーション移動

3. 操作

- ドラッグ: パン移動
- ホイール: ポインタ中心ズーム
- クリック: 料理選択 + 詳細表示 + 該当座標へ移動
- 検索: 部分一致した最初のレシピへ移動
- 戻る: `backTarget` に保存された座標へ移動
- 重み調整: スライダー変更後に再レイアウト（軽い遅延あり）

4. 詳細パネル

- レシピ概要（時間/難易度/近い料理）
- 類似上位5件（総合% + 内訳）
- 材料一覧
- 手順一覧

## 7. 正しさ制約（実装上の不変条件）

- 全レシピはワールド領域内に存在する
- 類似度リストは自己参照を含まない
- 類似度行列は左右対称である
- 重み入力は負値を許容しない（0 未満は 0 扱い）
- 正規化重みの合計は 1（全ゼロ入力時はデフォルト重みにフォールバック）

## 8. 未実装（アイデアとの差分）

- 階層クラスタ表示（大/中/小分類）
- パンくず UI
- コンパス UI
- 戻る先の履歴スタック（現状は単一ターゲット）
- クラスタ名クリックで段階ズーム

## 9. 今回の構造修正方針

- 重みの初期値を単一ソース（`DEFAULT_SIMILARITY_WEIGHTS`）から導出する
- 重み入力型を共通化し、UI と状態管理の契約を一致させる
- 未参照コードは削除し、仕様-実装対応を単純化する
