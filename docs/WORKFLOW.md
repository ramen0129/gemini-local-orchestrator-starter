# ワークフロー解説：なぜ3ツール連携＋2大ルーティーンが必要なのか

この環境は、**「Antigravity のクォータを守りながら、Gemini Web とローカルフォルダを正確に連動させる」**ための3層連携です。

## 3つのツールの役割分担

1. **`gemini-local-agy-bridge`（自作・完全ローカル）**
   - Chrome拡張 + ローカルMCPサーバー（`127.0.0.1:8765`）。
   - Gemini Web からローカル作業フォルダを確認したり、Antigravity CLI（`agy`）を非同期起動・ログ監視・ゲートウェイ再起動したりするための土台。外部公開は一切不要。
2. **`gemini-mcp-bridge`（フォーク＋独自拡張・ローカルCDP）**
   - Antigravity 側から専用 Chrome 経由で Gemini Web へ指示を投げ、完了応答を受け取る橋渡し役。
   - 独自拡張として、送信前の **Googleサインイン事前チェック**、**30分タイムアウト**、**Node.js v20 向け WebSocket 自動対応**、**独立タブ並列（`--fresh-tab`）** を備えています。
3. **`gemini-desktop-commander-mcp`（フォーク・HTTPSトンネル＋OAuth）**
   - Gemini Web の会話の中から `@Desktop Commander` としてローカルのファイル読込・編集・コマンド実行を可能にする窓口。

## 必ず守る2つの重要ルーティーン

### ルーティーン①：必ず `Task` モード（`--surface task`）で開始する
通常の `Chat` モードは短い応答向けであり、複数ファイルの読み込み・修正・テスト実行・引継書更新といった一連の工程を途中で打ち切ったり取りこぼしたりしやすくなります。
`dispatch_handoff.mjs` は既定で `--surface task` を指定し、専用Chrome上のDOMを `Task`（または `タスク`）に切り替えてから送信します。

### ルーティーン②：必ず `@Desktop Commander` を指定する
Antigravity（`agy`）はローカルフォルダを直接見られますが、通常の Gemini Web からはローカルフォルダが見えません。
`@Desktop Commander` を指定せずに投げると、Gemini は実ファイルを確認できないまま推測で回答してしまい、Antigravity との認識が大きくズレます。`@Desktop Commander` を動かすことで、**両者が同じフォルダ・同じ引継書（`HANDOFF_NEXT_AGENT.md`）を直接見ながら協働**できます。

## 推奨される運用サイクル（コールドスタート並列）

1. **設計・分割**: 親側（Gemini Web / Antigravity）で作業をファイル単位の非競合 Wave に分け、引継書へ書く。
2. **委譲**: `dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` で独立タブを起動し、`@Desktop Commander` が引継書と実コードを読んで作業・検証・ログ追記まで完了させる。
3. **統合・検証**: 全 Wave の `[BRIDGE_DONE: <TaskID>]` を確認後、親側で統合ビルドと回帰テストを直列実行する。
