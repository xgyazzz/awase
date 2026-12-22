# ScheduleSync（仮）

**ドラッグで塗って、一番合う連続枠を一瞬で見つける個人向けWeb日程調整アプリ**

[![Deploy to GitHub Pages](https://github.com/xgyazzz/schedule-sync/actions/workflows/deploy.yml/badge.svg)](https://github.com/xgyazzz/schedule-sync/actions/workflows/deploy.yml)

🌐 **ライブデモ**: https://xgyazzz.github.io/schedule-sync/
（トップページの「3秒で試す（デモを見る）」から、ログイン不要ですぐに操作感を体験できます）

---

## 解決する課題（Why）

既存の日程調整ツール（When2meet・調整さんなど）では、次のようなちょっとしたストレスが起きがちです。

- 「結局 **2時間ぶっ通しで空いてる枠** はどこ？」を目で数えるのが大変
- 「AさんとBさんは絶対参加、Cさんは来れたら嬉しい」の **必須メンバー条件** が反映できない
- 日程が決まったあとに、LINE/Slack 用の案内文を手打ちしたり、カレンダー登録を別でやるのが面倒

**ScheduleSync** は、ログイン不要のドラッグ選択という手軽さはそのままに、日程調整の「選ぶ → 絞り込む → 確定して連絡・カレンダー登録する」までをひと続きで終わらせるツールです。

## 主な機能

- **クリック＆ドラッグで30分刻みを一括選択**（PC・スマホ両対応）
  - `○（行ける）` と `△（調整可）` を塗り分け可能
  - 同じ状態のマスからドラッグ開始すると自動で解除（消しゴム）になる直感操作
  - スマホでは「指で塗る／スクロール」をワンタップ切替でき、画面スクロールと干渉しない
- **所要時間フィルター（連続枠ハイライト）**
  - 「30分 / 1時間 / 1.5時間 / 2時間 / 3時間」を切り替えるだけで、その時間ぶん連続して集まれるおすすめ枠がヒートマップ上で自動ハイライト＆ランキング化
- **必須メンバー（★）絞り込み**
  - 参加者リストの ★ をオンにすると、その人たちが全員参加できる枠だけでリアルタイムに再集計（必須メンバーの△を許容するトグル付き）
- **ワンクリック確定 ＆ 連絡文コピー ＋ カレンダー一発登録**
  - おすすめ候補をクリックするだけで日程確定でき、LINE/Slack にそのまま貼れる案内文のコピー、Googleカレンダー登録、Apple/Outlook向け `.ics` ダウンロードが完結
- **その場で読み取れる QRコード共有**
  - 調整ページからQRコードを即座に表示し、対面でスマホからそのまま読み取って入力可能（PNG画像としての保存にも対応）
- **ハイブリッド保存（LocalStorage / Supabase）**
  - 環境変数未設定でもローカル＆デモモードですぐ動作し、Supabase の URL と Anon Key を設定するだけでオンラインURL共有・複数人集計にそのまま移行可能

## 技術スタック

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons
- **Backend (Optional / Production)**: Supabase (PostgreSQL)
- **Test**: Vitest
- **CI/CD**: GitHub Actions → GitHub Pages

## ローカルでの起動・テスト手順

```bash
npm install
npm run dev      # 開発サーバー起動
npm test         # ユニットテスト実行
npm run build    # 本番ビルド
```

## Supabase で本番オンライン共有を有効にする手順

1. [Supabase](https://supabase.com/) で無料プロジェクトを作成
2. SQL Editor に `supabase/schema.sql` の内容を貼り付けて実行
3. `.env.example` をコピーして `.env` を作成し、`VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を記入
4. GitHub Pages で公開する場合は、リポジトリの `Settings > Secrets and variables > Actions` に同じ2つのシークレットを登録してプッシュすれば反映されます
