# Gemini 側 Skill の登録手順

`antigravity-bridge-parallel-waves/SKILL.md` は、**Gemini Web 側**に登録しておくスキルです。
これを登録しておくと、Gemini から `agy_start` で Antigravity（CLI）へ作業を投げるときに、自動で「Antigravity 本体の直接実装を防ぎ、`dispatch_handoff.mjs --surface task --fresh-tab --keep-gateway` 経由でコールドスタート独立タブ＋`@Desktop Commander` に委譲する」ルールが適用されます。

## 登録方法（いちばん簡単な手順）

1. Gemini Web（`https://gemini.google.com`）を開く。
2. 次のプロンプトに、`antigravity-bridge-parallel-waves/SKILL.md` の中身をそのまま貼り付けて送信する：

```text
以下の内容で新しいスキル「antigravity-bridge-parallel-waves」を作成・保存してください。

（ここに skills/gemini/antigravity-bridge-parallel-waves/SKILL.md の全文を貼る）
```

3. Gemini がスキルを保存したら完了です。以降は `agy_start` や引継書による委譲を行うときに自動で発動します。
