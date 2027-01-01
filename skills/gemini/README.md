# Gemini 側 Skill の登録手順

`antigravity-bridge-parallel-waves/SKILL.md` は、**Gemini Web 側**に登録しておくスキルです。
これを登録しておくと、Gemini から `agy_start` で Antigravity（CLI）へ作業を投げるときに、自動で「Antigravity 本体の直接実装を防ぎ、`dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` 経由でコールドスタート独立タブ＋`@Desktop Commander` に委譲する」ルールが適用されます。

## 方法1：公式UIからアップロードする（いちばん確実・おすすめ）

1. Gemini Web（`https://gemini.google.com`）を開く。
2. サイドバーから **`Customize`（カスタマイズ） › `Skills` › `Create` › `Upload`** を開く。
3. このリポジトリ内の `skills/gemini/antigravity-bridge-parallel-waves/SKILL.md` を選択してアップロードする。

> **注意**: `skills/antigravity/gemini-mcp-bridge/` 側は Antigravity（ローカルPC）専用です。ローカル通信スクリプトを含むため Gemini Web にはアップロードしないでください。

## 方法2：チャットから作成する（手軽な代替）

UIアップロードが見当たらない場合は、Gemini Web のチャットで `SKILL.md` の全文を貼り、「この内容を変更せずそのまま新しいスキル `antigravity-bridge-parallel-waves` として保存してください」と依頼します（保存後、ルールが要約・省略されていないか一度確認してください）。

## Skills 機能が使えないアカウントの場合

個人向け Google アカウントの Gems は2026年12月に終了し Skills へ移行されています。アカウント設定などで Skills が表示されない場合は、**`Settings` › `Personal Intelligence` › `Instructions for Gemini`**（旧 Saved Info）に要点を登録してください（Workspace 未移行アカウントのみ移行完了まで Gems でも代替可能です）。
