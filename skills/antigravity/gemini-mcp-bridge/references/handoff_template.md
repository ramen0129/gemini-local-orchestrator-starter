# Gemini (`@Desktop Commander`) 引継書テンプレート

既存の `HANDOFF_NEXT_AGENT.md` 末尾へ追記するか、新規 `BRIDGE_HANDOFF.md` として作成してください。
（秘密情報・APIキー・メールアドレス・外部トンネルURLは絶対に書かないこと。）

```markdown
---

## Gemini (@Desktop Commander) 委譲オーダー ＆ 作業記録

- **Task ID**: `BRIDGE-YYYYMMDD-SHORT-DC`
- **状態**: `PENDING`（Gemini が完了後に `COMPLETED` または `BLOCKED` へ更新）
- **対象フォルダ（物理パス / `@Desktop Commander` 推奨）**: `<realpath の絶対パス>`
- **対象フォルダ（論理パス）**: `<論理パス>`
- **参照ドキュメント**: `<仕様書・指示書ファイル名>`
- **編集許可ファイル一覧**: `<この Task ID が書き込んでよいファイルのみ列挙（読み取り専用監査時は「なし（--response-only）」）>`
- **編集禁止ファイル一覧**: `dist/` 配下、他 Wave 担当ファイル（並列実行時は共有 `HANDOFF_NEXT_AGENT.md` も禁止し、親側で集約）

### 依頼タスク
1. `@Desktop Commander` で対象フォルダ内の参照ドキュメントおよび対象ファイルを直接読み込む。
2. （具体的な調査・修正・テスト強化項目を箇条書き）
3. 必要なビルド・テストコマンドを実行し、全項目 PASS と実測値を確認する（新規 QA ドラフト並列作成時は `node --check` までとし、結合実行は親側の直列ゲートで行う）。
4. 完了後、下の「実施作業ログ」を `@Desktop Commander` で直接書き換えて保存し（`--fresh-tab` 並列実行時は指定 `--out` 応答本文へ出力し）、チャット応答末尾に `[BRIDGE_DONE: BRIDGE-YYYYMMDD-SHORT-DC]` を出力する。

### 禁止事項・ハード不変条件
- **クォータ保護**: Antigravity（CLI / App / IDE）側で直接コード編集や内蔵サブエージェント（`invoke_subagent` 等）による実作業にフォールバックしない（必ず `dispatch_handoff.mjs` 経由で Gemini Web へ委譲する）。
- 本番デプロイ（`clasp push` / `clasp deploy` 等）・不可逆削除・未承認の原本変更を行わない。
- （プロジェクト固有の不変条件を追記）

### Gemini (@Desktop Commander) 実施作業ログ（BRIDGE-YYYYMMDD-SHORT-DC）
- **ステータス**: `PENDING`
- **実施した作業内容**: （Gemini 記入欄）
- **変更したファイル**: （Gemini 記入欄）
- **実行コマンド・実測結果**: （Gemini 記入欄）
- **残課題・リスク・次アクション所見**: （Gemini 記入欄）
```
