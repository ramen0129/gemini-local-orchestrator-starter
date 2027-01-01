---
name: gemini-mcp-bridge
description: >-
  Orchestrates coding, auditing, and testing tasks through gemini-mcp-bridge to Gemini Web
  equipped with @Desktop Commander, passing target folder paths and a handoff document so
  Gemini edits files, runs checks, and logs its work directly back into the handoff file.
  Use when the user asks to delegate or orchestrate work via gemini-mcp-bridge /
  @gemini-mcp-bridge / Desktop Commander to save Antigravity quota.
---

# Gemini MCP Bridge（× `@Desktop Commander` 引継書駆動）

Antigravity（CLI / App / IDE）のクォータを節約するため、巨大コードをプロンプトに貼ったり Antigravity（CLI / App / IDE）側で直接コード編集や内蔵サブエージェント実行を行ったりせず、**対象フォルダ情報**と**引継書（Handoff）**を `gemini-mcp-bridge` 経由で Gemini Web へ渡し、Gemini 側の **`@Desktop Commander`** に直接ファイル読込・修正・テスト実行・引継書への作業記録追記を行わせるワークフロースキルです。

※ 製品全般のルール表記は **`Antigravity（CLI / App / IDE）`** を用い、小文字の `agy` は CLI コマンド名に言及する場合のみ使用します。

## 鉄則（Core Rules）

1. **Antigravity（CLI / App / IDE）側で直接編集・内蔵サブエージェント実作業をしない（クォータ保護）**: 要件・修正方針・制約・検証コマンドは引継書に書き、実作業（ファイル読込・コード編集・監査・レビュー・テスト）は必ず `dispatch_handoff.mjs` 経由で Gemini Web（`@Desktop Commander`）に委譲する。**Antigravity（CLI / App / IDE）内蔵のサブエージェント（`invoke_subagent` 等）に実装や監査を直接実行させてはならない**（Antigravity 本体の使用量・クォータを消費するため）。
2. **プロンプトは軽量に保つ**: ソース全文をチャットに貼り付けない。渡すのは **フォルダパス（`realpath` 物理パス＋論理パス併記）**・**引継書パス**・**参照ドキュメント名**・**一意の `Task ID`** のみ。
3. **引継書への作業ログ返却を必須化する**: Gemini には作業完了後、必ず引継書の作業記録セクションへ「実施内容・変更ファイル・コマンド実行結果・残課題・ステータス」を書き込ませ、チャット応答末尾に `[BRIDGE_DONE: <TaskID>]` を返させる。
4. **秘密情報・接続先のハードコード禁止**: `apiKey`（`gwb_...`）、メールアドレス、Tailscale URL（`*.ts.net` 等）、トークン類をスキル・引継書・プロンプト・ログへ絶対に記述・出力しない。`state.json` はスクリプトがインメモリでのみ参照する。
5. **権限確認・本番ゲートの厳守**: Gemini Web 上で `@Desktop Commander` の権限確認（「使用を許可」「今回のみ許可」「Allow once」等）が出た場合は**自動クリックでバイパスせず**停止してユーザーへ案内する。本番デプロイ（`clasp push/deploy` 等）や不可逆削除は引継書の禁止ゲートに明記する。
6. **タイムアウト・通信エラー時の独断判断禁止（必ずユーザー確認）**: `timeout_or_connection_lost` / `fetch failed` / `incomplete` が発生した際は、**絶対に勝手にタイムアウト・完了・失敗と判断してローカルで作業を引き取ったり再送信・プロセス強制終了したりしないこと**。即座に停止し、専用 Chrome（Gemini Web）画面の現在の状態（処理中／完了／エラー／権限確認待ち）をユーザーへ確認してから次の行動を決める。

## 実行ワークフロー

### Step 1: 引継書（Handoff）に委譲オーダーを用意する

[references/handoff_template.md](./references/handoff_template.md) の形式に従い、既存の `HANDOFF_NEXT_AGENT.md`（なければ新規 `BRIDGE_HANDOFF.md`）へ以下を追記する。

- 一意の **Task ID**（例：`BRIDGE-YYYYMMDD-TOPIC-DC`）
- **対象フォルダ情報**（ChromeOS Linux 等でシンボリックリンクがある場合は、物理パス `realpath` と論理パスの両方を明記）
- **参照ドキュメント・対象ファイル**
- **作業指示**（調査・修正・テスト項目）
- **禁止事項・不変条件**
- **実施作業ログ記入欄**（Gemini が `@Desktop Commander` で直接書き換えるプレースホルダー）

### Step 2: `dispatch_handoff.mjs` で Gemini (`@Desktop Commander`) へ委譲する

```bash
node ~/.gemini/config/skills/gemini-mcp-bridge/scripts/dispatch_handoff.mjs \
  --workspace "<workspaceDir>" \
  --handoff "<handoffFile>" \
  --task-id "<TaskID>" \
  --goal "<1行の作業要約>" \
  --extra-files "<参照設計書1,参照設計書2>" \
  --out "<scratchResponsePath>" \
  --surface task \
  [--fresh-tab] \
  [--response-only] \
  --model gemini-web-auto \
  [--effort low|medium|high] \
  [--timeout-ms 1800000] \
  [--keep-gateway]
```

#### 複数タブ並列・非競合 Wave 実行ガイド（`--fresh-tab` / `--parallel` / `--response-only`）
- **`--fresh-tab`（別名 `--parallel`）**: 共有タブの直列キューを使わず、バックグラウンドの独立タブ（`Target.createTarget`）で実行し完了後に自動クローズする。同時実行数は環境変数 `GEMINI_MAX_PARALLEL_TABS`（既定 **`4`**、範囲 `1..8`）のセマフォで制御される。
- **`--response-only`**: 並列読み取り・監査ファンアウト専用。Gemini 側にファイル編集をさせず、全成果物を応答本文へ出力して `[BRIDGE_DONE: <TaskID>]` のみで完了判定する（親エージェントが全件完了後に集約保存することで同時書込み競合をゼロにする）。
- **Antigravity（CLI / App / IDE）内蔵サブエージェントは使わず、シェル並列で委譲する**: 親プロセスから `dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` をシェル並列（`&` と `wait`）で同時起動し、**Gemini Web 側の独立タブ**で並列実行する。
- **推奨並列数**: Gemini Web の同時生成制限・メモリ保護のため **2〜3タブ** を上限目安にする。

#### サーフェス切替（`Chat` / `Task`）の指定
| `--surface`（別名 `--chat-mode`） | Gemini Web 上の DOM 操作 | 主な用途 |
| :--- | :--- | :--- |
| **`task`（既定）** | `gem-segmented-button` の **`Task`**（または `タスク`）を自動選択してから送信 | `@Desktop Commander` を使う実装・監査・ビルド委譲（安定推奨） |
| `chat` | **`Chat`**（または `チャット`）を自動選択してから送信 | 通常の会話・レビュー相談 |
| `auto` | 切替ボタンを操作せず現在の選択状態を維持 | 画面の状態をそのまま使いたい時 |

#### モデル・思考レベル（Thinking Level）の指定
| `--model`（短縮名可） | Gemini Web 上の挙動 | 主な用途 |
| :--- | :--- | :--- |
| `gemini-web-auto` / `auto`（既定） | Web画面で**現在選択中のモデル・思考レベルをそのまま維持** | 普段選択中のモデルをそのまま使いたい時 |
| `gemini-4-helium` / `helium` | Fast / **4 Helium** へ切替 | 軽量実装・検証・定型修正 |
| `gemini-4-neon` / `neon` | Thinking / Pro / **4 Neon** へ切替 | 深い分析・設計監査・難バグ調査 |
| `gemini-4-carbon` / `carbon` | Ultra / **4 Carbon** へ切替 | 複雑なコード改修・大規模リファクタ |

- **`--effort <low|medium|high>`**: Gemini Web の思考レベル（低 / 中 / 高）を切り替える（`--model gemini-web-auto` 時はスキップされるため、変更時は明示モデルと併用すること）。

スクリプトが行うこと:
1. `~/.config/gemini-mcp-bridge/state.json` をインメモリ読込（キー非露出）。
2. `http://127.0.0.1:<port>/health` を確認し、未起動なら `NO_TUNNEL=1` でローカル `server.mjs` をバックグラウンド起動（Node v20では `--experimental-websocket` を自動付与）。
3. 送信前に `/v1/auth/check` で専用ChromeのGoogleサインイン状態を確認（未ログインなら `status: "auth_required"` / exit code 3 で安全停止）。
4. `--workspace` / `--handoff` の論理パスと `realpath` を解決し、実行前の引継書 SHA-256 を記録。
5. `node:http`（既定タイムアウト **30分 / 1,800,000ms**）で軽量プロンプトを送信し、応答に `TaskID` が無い stale-DOM を検知したら新ナンス付きで1回自動リトライ。
6. 権限承認待ちは `status: "approval_needed"`、通信切断・タイムアウトは `status: "timeout_or_connection_lost"` として返し、勝手な再実行やゲートウェイ強制終了を行わない。

### Step 3: 更新された引継書と応答を検証する

1. スクリプト出力 JSON の `handoffUpdated` / `bridgeDoneMarker` / `status` を確認する。
2. 引継書の作業記録セクションと `--out` の応答本文を読み、変更ファイル・テスト結果・残課題を確認する。

### Step 4: ユーザーへ報告する

- `status: "auth_required"` の場合は、専用 Chrome で Google にサインインしてから再実行してもらう。
- `status: "approval_needed"` の場合は、専用 Chrome の Gemini 画面で `@Desktop Commander` の実行を許可してもらう。
- `status: "timeout_or_connection_lost"` / `"incomplete"` の場合は、独断で引き取らず専用 Chrome の画面状態をユーザーへ確認する。

## トラブルシュート

- **パス不一致（ChromeOS Linux / DriveFS）**: スクリプトは自動で物理パスと論理パスを併記する。
- **ブリッジ未起動 / 接続エラー**: `GEMINI_MCP_BRIDGE_DIR` 環境変数配下に `server.mjs` があるか、専用 Chrome（CDP ポート既定 `29229`）で Gemini にログイン済みか確認する。
