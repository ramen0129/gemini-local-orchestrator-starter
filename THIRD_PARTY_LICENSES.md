# Third-Party Licenses & Credits

このスターターキットは、以下のオープンソースソフトウェア（いずれも **MIT License**）を組み合わせて連携させるための統合セットアップ・ドキュメント集です。各リポジトリのソースコードは本リポジトリにコピーせず、`scripts/setup.sh` によってそれぞれのGitリポジトリから取得します。

## 1. 連携対象リポジトリ（3コンポーネント）

### gemini-mcp-bridge（フォーク・独自拡張版）
- **Fork**: https://github.com/ramen0129/gemini-mcp-bridge
- **Upstream**: https://github.com/DaBinBinah/gemini-mcp-bridge
- **License**: MIT License
- **Copyright**: `Copyright (c) 2026 DaBinBinah`
- **主な独自拡張**: 専用ブラウザのサインイン事前チェック（`/v1/auth/check`, `/v1/auth/status`）、既定タイムアウト30分延長、Node.js v20 向け WebSocket 自動対応、一時切断リトライ耐性

### gemini-desktop-commander-mcp（フォーク版）
- **Fork**: https://github.com/ramen0129/gemini-desktop-commander-mcp
- **Upstream**: https://github.com/kuraneko1/gemini-desktop-commander-mcp
- **License**: MIT License
- **Copyright**: `Copyright (c) 2026 kuraneko1`

### gemini-local-agy-bridge（自作オリジナル）
- **Repository**: https://github.com/ramen0129/gemini-local-agy-bridge
- **License**: MIT License
- **Copyright**: `Copyright (c) 2026 ramen0129`

## 2. 主な基盤OSS（間接依存）

### DesktopCommanderMCP
- **Repository**: https://github.com/wonderwhy-er/DesktopCommanderMCP
- **License**: MIT License
- **Copyright**: `Copyright (c) 2024-2025 Eduard Ruzga and Desktop Commander Contributors`

### supergateway
- **Repository**: https://github.com/supercorp-ai/supergateway
- **License**: MIT License
- **Author**: Supercorp (`supercorp-ai`)

## MIT License 原文

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
