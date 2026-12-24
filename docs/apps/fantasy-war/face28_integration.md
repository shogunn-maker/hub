# m-face28 第1便 統合の提案(2026-12-21 設計書了承後)

持ち主のファイル(ground.js・town_view.js・part_kinds.js・parts_bench.html)は書き換えていない。
統合はまず liaison.md の依頼として出し、持ち分の了承後に下の口で入れる。

## 作った物
- `face28_river.js`: 既存 River/riverLines の断面の見え方。新しい川クラスは作らない。
  堤防・後背の低地・段丘・寄洲/攻撃斜面の高さは長期の流量・川幅・曲がりだけで決める。
  気候の水面は水の帯だけ(鍵=世界のマス行・列、値が無ければ ground.js 代役)。
  平均補正(meanCorrection)でマスの平均の高さを崩さない。保存済み区画は版
  (RIVER_APPEARANCE_VERSION)を持ち、勝手に作り直さない。
- `tree_class.js`: 木クラス第1段。松・杉・広葉樹・柳、樹齢4段、季節、LOD3段、種で個体差。
  台座の四角は無い。保存は要求だけ。registerTreeKind() でコンテナへ登録できる形。
- `verify_face28_batch1.mjs`: 自己検査(全部合格)。絵: face28_batch1_overview/levee/flood.png。

## 統合の依頼(持ち分へ)
1. 地面(ground.js): rawG の谷の足し算に riverSectionDelta を入れる口。足し算は
   揺らぎの中に入れ、gOff と同じ平均補正で平均0にする。riverAt が距離と幅だけでなく
   流量・曲率・側(内/外)を出せる形が要る(曲率は線から見え方側でも計算できる)。
2. 気候(m-climsim): 水面高さを世界のマス(行・列)を鍵に {level,version} で出す窓口。
   それまでは ground.js の水面が代役(代役である明記を残す)。
3. 交通網: 28.6kmの中の道の線はまだ無い。town_plan.js の道が代役のまま。
   置き場所は決めない。湿り・田はデータにしない(決定済み)。
4. 作業台(parts_bench.html): 新しい確認ページは作らず、タブを1つ足す提案。
   タブの中身=川断面の規模・曲率の切り替え、木の樹種・樹齢・季節・LODの切り替え、
   水位を変えても地形が変わらないことの表示。タブ追加は作業台の持ち分への依頼。
5. 部品登録: 木を kind:'tree' として part_kinds.js に足すのはコンテナ持ち分への依頼。

## 公開前の検査
- parts_check K1〜K9: 部品として登録した後に作業台タブで正式に回す(第1便は
  placements 形式のため、自己検査 verify_face28_batch1.mjs で代替し、正式検査は未実施と明記)。
- K8 実物照合: 下の記録。実物写真と並べた照合は作業台タブで部品化した後に行う。

## K8 実物照合の記録(2026-12-21)
- 川: 自然堤防は河道沿いの細長い高まりで、背後の後背湿地へ数m下る
  (Pánuco川の写真記録: 堤防から後背湿地へ約5m下る。畑は堤防の上だけ)。
  本実装は天端>氾濫原>後背の低地の順序と、規模で決まる高まり(中河川0.5〜1.5m)で一致。
  寄洲は曲がり内側の白い砂州、攻撃斜面は外側の急岸(USGS写真記録)と、内側緩・外側急で一致。
  段丘は旧氾濫原が一段高く残る形(USGS 1907年写真記録)と段差で一致。
  出典: https://muse.jhu.edu/article/215265 、
  https://geo.libretexts.org/Courses/Kansas_State_University/Physical_Geography%3A_our_Beautiful_World/14%3A_Fluvial_Systems/14.05%3A_Landforms_of_Alluvial_Rivers
- 木: 松は段状の平たい葉の層と曲がった幹、柳は水際で枝が滝のように垂れる
  (1908年日本の川辺写真記録)。本実装の canopy_layer / droop と一致。
  出典: https://3rd-party.jp/en/photos/loc-agc-7a04653/
- 限界: 写真と並べた寸法照合ではなく、特徴の照合。描画は斜投影の模式図で、
  作業台・iPhone未確認。木の葉は塊の配置で、実物の枝分かれの細部は無い。
