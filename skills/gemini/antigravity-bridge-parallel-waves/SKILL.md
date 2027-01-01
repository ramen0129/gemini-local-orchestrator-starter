---
name: antigravity-bridge-parallel-waves
description: Antigravity（CLI / App / IDE）へ agy_start・local-agy-bridge・引継書で作業指示を渡すとき、および @Gemini-MCP-BRIDGE と連携してマルチWave実装・監査・回帰テスト作成を回すときに必ず発動するクォータ保護＆コールドスタート並列運用スキル。Antigravity 本体の直接実装や親チャットでの直作業を避け、必ず @Gemini-MCP-BRIDGE（dispatch_handoff.mjs --fresh-tab）でコールドスタートの独立タブを起動し、その中で @Desktop Commander が引継書・前提データから読み込んで処理する運用を徹底する。
---
# antigravity-bridge-parallel-waves

Antigravity（CLI / App / IDE）へ `agy_start` や引継書で作業指示を渡す際、Antigravity 本体のクォータ消費を防ぎつつ、**`@Gemini-MCP-BRIDGE`（`dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway`）経由でコールドスタートの Gemini Web 独立タブを起動し、その中で `@Desktop Commander` が引継書・前提データから読み込んで実作業する**ための標準ワークフロー。

※ 製品全般の表記は **`Antigravity（CLI / App / IDE）`** で統一し、小文字の `agy` は CLI コマンド名（`agy_start` 等）に言及する場合のみ使用する。

## なぜ `@Gemini-MCP-BRIDGE` のコールドスタート独立タブを通すのか（設計原則）

- **クォータ保護**: Antigravity 本体のトークン／クォータ消費を防ぐ。
- **コールドスタートによる品質担保**: 親チャットの長い会話履歴や思い込み（コンテキスト汚染）を切り離し、独立タブ（`--fresh-tab`）の中で `@Desktop Commander` が**必ず引継書・仕様書・実コードといった前提データへのアクセスからスタートする**ことで、偏りのない正確な実装・監査・テストを実現する。

## When to Use

- `local-agy-bridge` の `agy_start` で Antigravity（CLI）へ作業指示・実装・テスト・ビルドを渡す**すべての場面（必須トリガー）**
- Antigravity（CLI / App / IDE）向けの引継書 (`HANDOFF_NEXT_AGENT.md` 等) や Wave 実行計画を設計・更新するとき
- `@Gemini-MCP-BRIDGE` を使って複数 Wave・複数章データ・監査・QA スクリプト作成を実行するとき
- どの Wave を Gemini Web 独立タブ並列で回し、どの工程を直列にするか判断・設計するとき

## クォータ保護＆コールドスタート徹底ルール（最優先・`agy_start` 起動前ゲート）

1. **`agy_start` の `prompt` 冒頭に `@Gemini-MCP-BRIDGE` 委譲ルールを必ず埋め込む（直書き実装の禁止）**:
   - `agy_start` で Antigravity（CLI）へ指示を渡す際は、プロンプト冒頭に必ず以下を明記する。
     - **「【最優先ルール】実装・監査・レビュー・テスト作成などの実作業を Antigravity 本体や内蔵サブエージェント（`invoke_subagent` 等）で直接実行してはならない。必ず非競合ファイル境界に分割し、`~/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` 経由でコールドスタートの Gemini Web 独立タブを起動し、その中で `@Desktop Commander` に引継書・前提仕様ファイルから読み込んで作業させること。Antigravity 本体はファイル境界分割・並列投入・完了確認・直列ビルド/検証のみ行う。」**
2. **親チャットで安易に直作業せず、独立タブ（コールドスタート）を優先する**:
   - まとまった実装・監査・レビュー・テスト作成を親チャット側で直接引き取らず、`@Gemini-MCP-BRIDGE`（`--fresh-tab`）を起動して前提データ（引継書・仕様書）の読み込みからクリーンに開始する構成を基本とする。
3. **並列化もすべて `dispatch_handoff.mjs --fresh-tab` で行う**:
   - 複数 Wave や多視点監査を並列実行する場合は、Antigravity 内蔵サブエージェントを増殖させるのではなく、親側から `dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway`（読み取り専用監査は `--response-only` 併用）をシェル並列起動し、Gemini Web 側の独立タブ（推奨 2〜3 タブ）で処理する。
4. **万一直書き実装させてしまったら即停止し、Bridge 経由へ戻す**:
   - 進捗ログで Antigravity 本体が直接 `edit_file` 等を行っていることに気づいた場合は、即座に `agy_cancel` で停止し、正規の `@Gemini-MCP-BRIDGE`（`dispatch_handoff.mjs --fresh-tab`）経由の委譲へ切り替える。

## Steps

1. **Wave の依存関係と編集ファイル境界を棚卸しする**
   - 各 Wave が読み取る前提ファイル（引継書・仕様書）と書き込むファイルを一覧化し、ファイル重複の有無を確認する。
   - 書き込み対象が完全に分離しているタスク同士、または読み取り専用タスクを並列候補としてグループ化する。

2. **並列実行ルールを適用する (非競合タスクは Gemini Web 独立タブで積極並列)**
   - 読み取り専用の多視点監査・調査・独立クロスレビューは `--surface task --fresh-tab --response-only --keep-gateway` で並列起動する（推奨上限 2〜3 タブ、5名レビューなら 3＋2 バッチ）。
   - 編集対象ファイルが重ならない実装同士は、`dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` で別々のコールドスタート独立タブへ並列委譲する。
   - 各委譲オーダー（引継書・`agy_start` プロンプト）には必ず以下を含める。
     - 一意のブリッジID (`--task-id`、例: `BRIDGE-YYYYMMDD-V150-W1A`)
     - 最初に読み込むべき引継書・前提仕様ファイル (`--handoff` / `--extra-files`)
     - 編集許可ファイル一覧と編集禁止ファイル一覧 (`dist/` や共有 `HANDOFF_NEXT_AGENT.md` など)
     - ワーカー固有の出力先 (`--out`)、完了時に返す検証実測値、および完了マーカー (`[BRIDGE_DONE: <ID>]`)
     - **禁止明記**: 「Antigravity（CLI / App / IDE）内蔵サブエージェントやローカル直接編集で代替せず、必ず `@Gemini-MCP-BRIDGE`（`dispatch_handoff.mjs --fresh-tab`）経由でコールドスタートの独立タブへ委譲すること」

3. **直列ゲートで統合・ビルド・検証を行う**
   - 同一ファイル (特に共有UIファイル、CSS、共有 `HANDOFF_NEXT_AGENT.md`) を複数並列ワーカーに同時編集させない。
   - 全並列タブの `[BRIDGE_DONE: <ID>]` 完了を確認してから、親側で共有 `HANDOFF_NEXT_AGENT.md` へのログ集約、統合ビルド、全ゲート回帰テストを直列実行する。
   - 本番デプロイ (`clasp push` / `clasp deploy` 等) やファイル削除は、必ずユーザーの明示承認を得てから直列で実行する。

## Gotchas

- **タイムアウト・権限確認時の独断引き取り禁止**: `dispatch_handoff.mjs` が `approval_needed` や `timeout_or_connection_lost` を返した場合、Antigravity（CLI / App / IDE）側で勝手に作業を引き取ってローカル編集・内蔵サブエージェント実行に切り替えてはならない。必ず専用 Chrome（Gemini Web）画面の状態をユーザーに確認する。
- **共有引継書の競合回避**: 共有 `HANDOFF_NEXT_AGENT.md` に並列ワーカーが同時書き込みすると差分衝突や上書き消失が起きやすい。並列タスクは担当ファイルまたは `--out` レポートのみを書き、引継書ログは親側でまとめて反映する。
- **QA ドラフトの結合タイミング**: 並列で新規 QA テストドラフトを作成した場合、実装 Wave の完了前に実行すると未実装エラーで落ちるため、ドラフト作成と構文チェック (`node --check`) までを並列側で行い、結合実行は親側の最終ゲートで行う。
- **同一ファイルへの編集**: 1つの Wave 内で複数箇所を修正する場合も、同一ファイルへの並列編集呼び出しを避けて順次適用する。
