# gemini-local-orchestrator-starter

Gemini Web と Antigravity（CLI / App / IDE）をローカルフォルダ経由で連携させるための、**AI伴走セットアップ対応スターターキット**です。

既存の2つのOSSフォーク（`gemini-mcp-bridge` / `gemini-desktop-commander-mcp`）と自作ローカルブリッジ（`gemini-local-agy-bridge`）、さらに **Antigravity側・Gemini側それぞれのSkills** を1か所から導入・保守できるように整理しています。

## 一番かんたんな始め方（AntigravityにURLを渡すだけ）

このリポジトリのURLを **Antigravity** に貼り付けて、次の1文をそのまま送ってください。Antigravityが `AGENTS.md` と `ANTIGRAVITY_SETUP.md` を読み込み、あなたのOS確認から設定・テスト・運用上の注意点まで一緒に伴走してくれます。

```text
https://github.com/ramen0129/gemini-local-orchestrator-starter を読み込んで、AGENTS.md と ANTIGRAVITY_SETUP.md に従って私のPC環境に合わせて一緒にセットアップしてください。
```

## このキットで何ができるのか（3ツール＋両側Skillsの全体像）

```text
[Gemini Web（司令塔・設計・実装・監査）]
   │  ▲
   │  │ ① 普段のローカル操作・agy起動・ログ監視（完全ローカル / 外部公開なし）
   │  └──── gemini-local-agy-bridge（Chrome拡張 + 127.0.0.1:8765）
   │
   ▼  ② Antigravity → 専用ChromeのGemini Webへ「Taskモード」で自動投入
[Antigravity (CLI / App / IDE)] ──▶ gemini-mcp-bridge（--surface task --fresh-tab）
                                          │
                                          ▼ ③ 専用タブ内のGeminiがローカルフォルダを直接操作
                                     gemini-desktop-commander-mcp（@Desktop Commander）
```

### なぜこの組み合わせが重要なのか（2つの必須ルーティーン）

1. **`Task` モード（`--surface task`）で開始する**: 通常の `Chat` モードでは複数ファイルにまたがる長い指示や検証を完走しきれません。専用ブラウザから必ず `Task` に切り替えて投入します。
2. **`@Desktop Commander` を明示する**: `agy` はローカルフォルダを直接見られますが、通常のGemini Webは見えません。`@Desktop Commander` を動かすことで、両者が**同じローカルフォルダ・同じ引継書**を見ながらズレなく協働できます。

詳しくは [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) を参照してください。

## なぜ「コピー統合」ではなく「フォーク連携」なのか？

`gemini-mcp-bridge` は Gemini Web の画面構造（DOM）を操作し、`gemini-desktop-commander-mcp` は MCP / OAuth 仕様に依存します。Google側の仕様変更でエラーが出たとき、**元リポジトリ（upstream）の修正をすぐ取り込める**ように、2つのフォークは独立させたまま `scripts/setup.sh` で束ねる構成を採用しています。

- 元リポジトリの更新確認: `bash scripts/sync-upstreams.sh`
- 詳しい取り込み手順: [`docs/UPSTREAM_SYNC.md`](./docs/UPSTREAM_SYNC.md)

## セキュリティは大丈夫？（初心者向けまとめ）

- **完全ローカルお試しコース**: `gemini-local-agy-bridge` と `gemini-mcp-bridge` だけなら外部公開ゼロ（`127.0.0.1` のみ）で動きます。
- **フル連携コース（`@Desktop Commander`）**: Googleクラウドから接続される構造上、Tailscale Funnel や Cloudflare Tunnel といった HTTPS の玄関口が必要ですが、**ルーターのポート開放は不要**で、通信は暗号化され、OAuth 2.0 の鍵がかかっています。

初心者向けのわかりやすい仕組み解説と「安全に使う3つの約束」は [`docs/SECURITY.md`](./docs/SECURITY.md) をご覧ください。

## 同梱されている Skills

| 側 | パス | 役割 |
| :--- | :--- | :--- |
| **Antigravity (`agy`) 側** | [`skills/antigravity/gemini-mcp-bridge/`](./skills/antigravity/gemini-mcp-bridge/) | クォータを節約しつつ `dispatch_handoff.mjs` で `Task` モード＋`@Desktop Commander` へ引継書駆動で委譲するスキル |
| **Gemini Web 側** | [`skills/gemini/antigravity-bridge-parallel-waves/`](./skills/gemini/antigravity-bridge-parallel-waves/) | `agy_start` 投入時に Antigravity 本体の直書きを防ぎ、コールドスタート独立タブ並列で回すスキル（登録手順は [`skills/gemini/README.md`](./skills/gemini/README.md)） |

## 手動でセットアップする場合

```bash
git clone https://github.com/ramen0129/gemini-local-orchestrator-starter.git
cd gemini-local-orchestrator-starter
bash scripts/setup.sh
bash scripts/healthcheck.sh
```

セットアップ後に気をつけるポイントは [`docs/USER_CAUTIONS.md`](./docs/USER_CAUTIONS.md) にまとめています。

## ライセンスとクレジット

本スターターキット本体は MIT License です（[`LICENSE`](./LICENSE)）。
連携する3つのリポジトリおよび基盤OSSの著作権表記・MITライセンス情報は [`THIRD_PARTY_LICENSES.md`](./THIRD_PARTY_LICENSES.md) に記載しています。
