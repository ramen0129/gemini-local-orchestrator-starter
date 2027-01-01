# ANTIGRAVITY_SETUP.md — 対話型セットアップ手順書（AIエージェント伴走用）

Antigravity はこの手順書に従い、**1ステップずつユーザーへ確認しながら** 3ツール連携環境を構築してください。専門用語はかみ砕いて説明し、つまずきやすい箇所は先回りして案内します。

## Step 0: 環境診断（自動チェック）

まず以下を確認して、ユーザーに結果をわかりやすく報告してください。

- OS 判定（Chromebook Linux / macOS / Windows WSL / Linux）
- `git --version`
- `node -v`（v20系の場合は `--experimental-websocket` が自動で付与されるため問題ない旨を案内、v22以上ならそのまま動作）
- `python3 --version`
- `agy --version`（Antigravity CLI）
- Google Chrome / Chromium の有無

不足しているツールがある場合は、ユーザーのOSに合わせたインストール方法を案内してから次へ進みます。

## Step 1: 導入コースと作業フォルダのヒアリング

ユーザーに次の2点を確認してください。

1. **導入コースの選択**
   - **A. 完全ローカルお試しコース**（外部トンネルなし・セキュリティの心理的ハードルが最も低い）
     - `gemini-local-agy-bridge` + `gemini-mcp-bridge` + 両側Skills
   - **B. フル3ツール連携コース**（おすすめ：`Task` モード＋`@Desktop Commander` でGeminiとAntigravityが同じローカルフォルダを共有）
     - コースA ＋ `gemini-desktop-commander-mcp`（Tailscale Funnel または Cloudflare Tunnel + OAuth認証）
2. **AIに作業を許可する専用フォルダのパス**
   - 例: `~/work` や `~/projects` など
   - ※ 安全のため、ホームディレクトリ全体（`~`）や重要書類・パスワードの入ったフォルダは指定しないよう案内してください。

## Step 2: 3リポジトリの一括取得 ＆ Antigravity側Skillの配置

`scripts/setup.sh` を実行します（コースAの場合は `--local-only` オプションも可）。

```bash
bash scripts/setup.sh
```

このスクリプトが自動で行うこと：
1. `repos/` 配下に3つのリポジトリを `git clone`
   - `repos/gemini-local-agy-bridge`（自作オリジナル）
   - `repos/gemini-mcp-bridge`（フォーク＋独自拡張）
   - `repos/gemini-desktop-commander-mcp`（フォーク）
2. 2つのフォークに元リポジトリ（`upstream`）を自動登録（将来の不具合修正を取り込みやすくするため）
3. `skills/antigravity/gemini-mcp-bridge/` を `~/.gemini/config/skills/gemini-mcp-bridge/` へコピー配置（稼働中の `agy` CLI セッションでは `/skills reload` で即時反映）
4. `~/.gemini/antigravity/scratch/gemini-mcp-bridge` が未作成なら `repos/gemini-mcp-bridge` へのシンボリックリンクを自動作成

## Step 3: コンポーネントごとの安全セットアップ（対話進行）

### 3-1. `gemini-local-agy-bridge`（ローカルMCP + Chrome拡張）
1. `repos/gemini-local-agy-bridge` の手順に従い、作業フォルダ（Step 1で確認したパス）を `LOCAL_MCP_ROOT` に設定。
2. ローカルサーバー（`127.0.0.1:8765`）を起動（Linux/Chromebookなら `systemd --user` 登録を案内）。
3. **【人間へバトンタッチ】** Chrome で `chrome://extensions` を開き、「デベロッパーモード」ON → 「パッケージ化されていない拡張機能を読み込む」で Chrome 拡張フォルダを読み込んでもらう。

### 3-2. `gemini-mcp-bridge`（Antigravity → Gemini Web 専用ブラウザ連携）
1. `repos/gemini-mcp-bridge` の依存関係をインストールし、初期設定（`state.json` 生成）を実施。
2. 環境変数 `GEMINI_MCP_BRIDGE_DIR` に `repos/gemini-mcp-bridge` の絶対パスを設定（または既定パスへシンボリックリンク）。
3. **【人間へバトンタッチ】** サインイン事前チェックを実行し、専用Chromeウィンドウで Google アカウントへログインしてもらう：
   ```bash
   node ~/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs --check-auth --keep-gateway
   ```
   `{"ok":true,"status":"signed_in"}` が返ればOK。

### 3-3. `gemini-desktop-commander-mcp`（コースBのみ）
1. まず `docs/SECURITY.md` の内容をもとに、**Tailscale Funnel / Cloudflare Tunnel が「PC全体公開ではなく、電子ロック付きの専用ポスト1口だけをつなぐ仕組み」であること**を初心者向けに説明する。
2. `repos/gemini-desktop-commander-mcp` の手順に従い、許可フォルダを Step 1 の作業フォルダに限定したうえで OAuth プロキシとトンネルを構築。
3. **【人間へバトンタッチ】** Tailscale / Cloudflare のログインと、Gemini Web のカスタムMCP登録（OAuth認証）を案内する。
4. 完了後、**「使わないときはトンネルを止める」** 運用コマンドも伝える。

### 3-4. Gemini側 Skill の登録案内
- `skills/gemini/README.md` と `skills/gemini/antigravity-bridge-parallel-waves/SKILL.md` を案内し、Gemini Web の Skills に登録してもらう。

## Step 4: 一括ヘルスチェック ＆ 初回テスト

1. `bash scripts/healthcheck.sh` を実行し、全コンポーネントの状態を確認する。
2. `templates/dispatch-task.sh` を使って、`--surface task`（Taskモード）での初回疎通テストを実施し、完了を確認する。

## Step 5: 【必須】セットアップ完了後の「気をつけてね」ブリーフィング

セットアップが完了したら、**必ず `docs/USER_CAUTIONS.md` を参照し、ユーザーが選んだコースとOSに該当する注意点をわかりやすく要約して伝えてから終了してください。**

最低限、以下の4点は必ず自分の言葉で丁寧に伝えること：
1. **使い方の2大ルール**: 必ず `Task` モード（`--surface task`）＋ `@Desktop Commander` 指定で投げること（コースB）
2. **セキュリティの3つの約束**: URLや認証キーを絶対にスクショ・GitHubに出さない／使わないときはトンネルを止める／作業フォルダ以外に重要書類を置かない
3. **日常のつまずき対策**: PC再起動後は `healthcheck.sh` で確認／専用ブラウザのログイン切れは再ログインで復帰
4. **エラー時の初動**: Geminiの画面変更で止まったら、まず `bash scripts/sync-upstreams.sh` で元リポジトリに修正が来ていないか確認する
