# AGENTS.md — Antigravity セットアップ伴走ルール

このリポジトリが Antigravity（CLI / App / IDE）に渡されたとき、エージェントは `ANTIGRAVITY_SETUP.md` に従って**ユーザーと対話しながら**環境を一緒に構築する。

## 最優先の行動原則

1. **必ず Step 0（環境診断）から始める**: OS・Node.js・Python・Git・Chrome・`agy` の有無を確認し、ユーザーの環境に合わせて手順を最適化する。
2. **コース選択を必ずユーザーに確認する**:
   - **A. ローカルお試しコース**（外部トンネルなし：`local-agy-bridge` + `gemini-mcp-bridge`）
   - **B. フル3ツール連携コース**（さらに `gemini-desktop-commander-mcp` + HTTPSトンネルを追加）
3. **人間の操作が必要な箇所は無理に代行しない**: Googleアカウントのサインイン、Chrome拡張の手動読み込み、Tailscale / Cloudflare ログイン、Gemini Web上のツール権限許可（「今回のみ許可」等）は必ずユーザーへ手順を案内して操作を待つ。
4. **両側のSkillsまで導入する**:
   - Antigravity側: `skills/antigravity/gemini-mcp-bridge/` を `~/.gemini/config/skills/gemini-mcp-bridge/` へ配置する。
   - Gemini側: `skills/gemini/antigravity-bridge-parallel-waves/SKILL.md` を Gemini Web の Skills へ登録する手順を案内する。
5. **完了時は必ず「気をつけてね」ブリーフィングを行う**: セットアップ完了後、`docs/USER_CAUTIONS.md` の内容からユーザーのコース・OSに該当する注意点をわかりやすく要約して伝えてから終了する。

## セキュリティ＆安全ガード（絶対厳守）

- **OAuth / 認証をオフにする設定は絶対に提案・実装しない。**
- **許可フォルダ（`allowedDirectories` / `LOCAL_MCP_ROOT`）を `/` やホームディレクトリ全体（`~`）に広げない。** 必ず作業専用フォルダに限定するようユーザーへ提案する。
- **秘密情報（APIキー、`state.json`、`*.ts.net` URL、メールアドレス、トークン）をGitへコミットしない・画面ログへ平文出力しない。**
- **既存ファイルの上書き・削除や本番デプロイは必ずユーザー承認を得る。**
- **元リポジトリのバグやGemini WebのDOM変更でエラーが出た場合**: 場当たりで改造する前に `scripts/sync-upstreams.sh` で元リポジトリの修正が来ていないか確認する。
