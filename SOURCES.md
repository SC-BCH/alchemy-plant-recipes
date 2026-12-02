# データと計算規則

取得日: 2026-12-02。コミュニティ抽出データのスナップショットで、ゲーム最新版の保証ではない。

- アイテム・通常加工: https://github.com/starfi5h/AlchemyFactoryCalculator/blob/develop/js/alchemy_db.js
- 錬金釜計算: https://github.com/starfi5h/AlchemyFactoryCalculator/blob/develop/js/alchemy_cauldron.js
- 公開説明: https://www.alchemy-factory-calculator.com/ja/guide
- データセット v59 / ゲーム 1.1.5024 / 元データ日付 2026.10.17
- 日本語名: 既存のゲーム抽出ファイル `equipment-asset-research-2026-10-30/extracted/localization-ja.json`。名前のキー対応のみ正規化スクリプトで補正。

`normalize.cjs` で `dist/data.js` を再生成できる。157 アイテム、通常加工252出力レシピ、錬金釜ターゲット47種類。

## 通常錬金釜

3入力すべて異なるなら値の合計×1.00、2入力同じなら×0.65、すべて同じなら×0.50。選択距離は `abs((計算値 - target) * multiplier)`。同距離ならゲームの数値IDが小さい対象を選ぶ。上流実装には計算値が厳密に556のとき `Crude Shard` を選ぶ補正がある。

## 高性能錬金釜

異なる2入力は絶対差を計算し、大きい入力の値を厳密に下回るtargetから最も近い値を選択する。大きい方の入力そのものは除外。対象がなければ最小targetを使用。同じ2入力は入力値を厳密に上回る最小targetを選択し、入力そのものは除外。上に対象がない場合は最大targetを使用。

上流の高性能実装の同距離処理はデータの挿入順を維持する。上流ガイドはゲームID順と説明しているため、検証時は差異に注意する。

液体や仮想アイテムにもcauldronCostがあるが、実際の投入候補から除外する必要がある。Gentian NectarはこのDBでは液体フラグがなく、投入可能な植物産物。

## 植物由来の範囲

`plant` は Herbs カテゴリーの非仮想9種類（栽培植物と世界樹の産物）。`derived` は、それを出発点として全入力が植物由来である通常加工の到達閉包。液体を含め29種類、液体を除くと25種類。種の栽培、苗床、錬金釜、パラドックス坩堝はこの分類の閉包から除外する。原料だけの分類であり、肥料・燃料・設備の建設素材は含めない。
