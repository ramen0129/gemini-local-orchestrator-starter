# 元リポジトリ（Upstream）の修正を取り込む手順

`gemini-mcp-bridge` や `gemini-desktop-commander-mcp` は、Gemini Web の画面構造（DOM）やカスタムMCP仕様の変化に合わせて元リポジトリ側で修正が入ることがあります。フォーク構成のまま運用しているため、以下の手順で安全に取り込めます。

## 1. まず更新が来ているか確認する（読み取り専用・安全）

```bash
bash scripts/sync-upstreams.sh
```

このスクリプトは `git fetch upstream` を実行して「元リポジトリ側に何コミット新しい修正があるか」を一覧表示するだけです。ローカルのコードを勝手に書き換えることはありません。

## 2. 元リポジトリの修正を取り込む

### 方法A：GitHub の画面から取り込む（一番かんたん）
1. 自分のフォーク（例：`https://github.com/ramen0129/gemini-mcp-bridge`）をブラウザで開く。
2. **`Sync fork`** → **`Update branch`** をクリックする。
3. ローカルで最新を取り込む：
   ```bash
   cd repos/gemini-mcp-bridge
   git pull origin main
   ```

### 方法B：ローカルのコマンドでマージする（競合を自分で確認したいとき）
```bash
cd repos/gemini-mcp-bridge
git fetch upstream
git merge upstream/main
```

競合（コンフリクト）が出た場合は、Antigravity に「`upstream/main` の修正を取り込みつつ、自分の拡張（サインイン事前チェックや30分タイムアウト）を壊さないようにマージして」と相談するとスムーズです。

## 3. 取り込み後の確認
1. テストを実行する（`gemini-mcp-bridge` なら `node --test test/browser-launch.test.mjs test/gemini-mcp-bridge.test.mjs`）。
2. `bash scripts/healthcheck.sh` で全体が緑であることを確認する。
