#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const MODEL_ALIASES = {
  auto: "gemini-web-auto",
  "gemini-web-auto": "gemini-web-auto",
  helium: "gemini-4-helium",
  "gemini-4-helium": "gemini-4-helium",
  neon: "gemini-4-neon",
  "gemini-4-neon": "gemini-4-neon",
  carbon: "gemini-4-carbon",
  "gemini-4-carbon": "gemini-4-carbon",
};

const VALID_EFFORTS = new Set(["low", "medium", "high"]);
const VALID_SURFACES = new Set(["task", "chat", "auto"]);

function resolveModelId(raw) {
  const key = String(raw || "gemini-web-auto").trim().toLowerCase();
  return MODEL_ALIASES[key] || String(raw).trim();
}

function resolveEffort(raw) {
  if (!raw) return null;
  const key = String(raw).trim().toLowerCase();
  if (!VALID_EFFORTS.has(key)) {
    throw new Error(`Invalid --effort "${raw}". Allowed values: low, medium, high`);
  }
  return key;
}

function resolveSurface(raw) {
  if (raw === undefined || raw === null || raw === "") return "task";
  const key = String(raw).trim().toLowerCase();
  if (!VALID_SURFACES.has(key)) {
    throw new Error(`Invalid --surface "${raw}". Allowed values: task, chat, auto`);
  }
  return key;
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i++;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function safeRealpath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
}

function sha256File(p) {
  try {
    return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
  } catch {
    return "";
  }
}

function readTextSafe(p) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function probeHealth(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.ok && data?.service === "gemini-mcp-bridge" ? data : null;
  } catch {
    return null;
  }
}

async function ensureGateway(port) {
  const existing = await probeHealth(port);
  if (existing) return { health: existing, spawnedPid: null };

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.GEMINI_MCP_BRIDGE_DIR,
    path.join(os.homedir(), ".gemini", "antigravity", "scratch", "gemini-mcp-bridge"),
    path.resolve(scriptDir, "../../../../repos/gemini-mcp-bridge"),
    path.resolve(process.cwd(), "repos/gemini-mcp-bridge"),
  ].filter(Boolean);
  const bridgeDir = candidates.find((dir) => fs.existsSync(path.join(dir, "server.mjs"))) || candidates[0];
  const serverPath = path.join(bridgeDir, "server.mjs");
  if (!fs.existsSync(serverPath)) {
    throw new Error(
      `gemini-mcp-bridge server.mjs not found. Checked: ${candidates.join(", ")}. Set GEMINI_MCP_BRIDGE_DIR or run scripts/setup.sh.`
    );
  }

  const logFd = fs.openSync("/tmp/gemini_mcp_bridge.log", "a");
  const nodeArgs = typeof globalThis.WebSocket === "function" ? [serverPath] : ["--experimental-websocket", serverPath];
  const child = spawn(process.execPath, nodeArgs, {
    env: { ...process.env, NO_TUNNEL: "1" },
    detached: true,
    stdio: ["ignore", logFd, logFd],
  });
  const spawnedPid = child.pid || null;
  child.unref();
  fs.closeSync(logFd);

  for (let i = 0; i < 20; i++) {
    await sleep(500);
    const ok = await probeHealth(port);
    if (ok) return { health: ok, spawnedPid };
  }
  if (spawnedPid) {
    try { process.kill(spawnedPid, "SIGTERM"); } catch {}
  }
  throw new Error(`gemini-mcp-bridge failed to become healthy on 127.0.0.1:${port}`);
}

function hasApprovalPrompt(text) {
  const lower = String(text || "").toLowerCase();
  const patterns = [
    "使用を許可",
    "今回のみ許可",
    "常に許可",
    "権限の確認",
    "allow once",
    "always allow",
    "let gemini use",
    "approve tool",
    "permission required",
  ];
  return patterns.some((p) => lower.includes(p));
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasDoneMarkerLine(text, taskId) {
  const re = new RegExp(`^\\s*\\[BRIDGE_DONE:\\s*${escapeRegExp(taskId)}\\s*\\]\\s*$`, "m");
  return re.test(String(text || ""));
}

function hasCompletedInHandoff(handoffPath, taskId) {
  const txt = readTextSafe(handoffPath);
  const re = new RegExp(`実施作業ログ（${escapeRegExp(taskId)}）[\\s\\S]*?-\\s*\\*\\*ステータス\\*\\*:\\s*\`(COMPLETED|BLOCKED)\``);
  return re.test(txt);
}

function hasToolUnavailableReply(text) {
  return /Desktop Commander[\s\S]{0,60}(未提供|利用できない|アクセス手段は.*存在しない|接続不可)|ツール未提供/i.test(String(text || ""));
}

function hasBlockedReply(text) {
  return /^\s*(?:[-*]\s*)?(?:\*\*)?ステータス(?:\*\*)?\s*[：:]\s*`?BLOCKED`?/m.test(String(text || "")) || hasToolUnavailableReply(text);
}

function buildPrompt({
  workspaceReal,
  workspaceLogical,
  handoffReal,
  handoffLogical,
  handoffName,
  extraFiles,
  taskId,
  goal,
  nonce,
  responseOnly,
}) {
  if (responseOnly) {
    const lines = [
      `[Task ${taskId} | Nonce ${nonce}]`,
      `@Desktop Commander を使用して、以下のローカルフォルダ内のファイルを読み取り専用で精読し、結果をこの応答本文に直接出力してください。`,
      ``,
      `- 作業目標: ${goal}`,
      `- 対象フォルダ（物理パス優先）: ${workspaceReal}`,
      workspaceLogical !== workspaceReal ? `- 対象フォルダ（論理パス）: ${workspaceLogical}` : null,
      `- 引継書（物理パス優先）: ${handoffReal}`,
      handoffLogical !== handoffReal ? `- 引継書（論理パス）: ${handoffLogical}` : null,
      extraFiles.length ? `- 参照ドキュメント: ${extraFiles.join(", ")}` : null,
      ``,
      `## 必須手順（並列読み取り専用モード）`,
      `1. @Desktop Commander で引継書（${handoffName}）と参照ドキュメントを読み込み、Task ID \`${taskId}\` の指定アンカー・禁止事項を確認してください。`,
      `2. 指定された実コードのアンカー（ファイル・関数・行番号）を @Desktop Commander で直接精読してください。`,
      `3. **並列実行のため、リポジトリ内のファイルは一切編集・保存・削除しないでください**（親エージェントが応答を集約して書き込みます）。ビルド・テスト・\`clasp\` 実行も禁止です。`,
      `4. すべての必須項目（指定された4項目①〜④と、読んだファイル・行範囲一覧、2行要約）をこの最終応答本文へそのまま Markdown で出力し、末尾に完了マーカー \`[BRIDGE_DONE: ${taskId}]\` を出力してください。`,
      `5. 途中でツール権限の確認やアクセス拒否が起きた場合は、無理に進めず状態を報告してください。`,
    ].filter((x) => x !== null);
    return lines.join("\n");
  }
  const lines = [
    `[Task ${taskId} | Nonce ${nonce}]`,
    `@Desktop Commander を使用して、以下のローカルフォルダおよび引継書に直接アクセスし、作業を実行してください。`,
    ``,
    `- 作業目標: ${goal}`,
    `- 対象フォルダ（物理パス優先）: ${workspaceReal}`,
    workspaceLogical !== workspaceReal ? `- 対象フォルダ（論理パス）: ${workspaceLogical}` : null,
    `- 引継書（物理パス優先）: ${handoffReal}`,
    handoffLogical !== handoffReal ? `- 引継書（論理パス）: ${handoffLogical}` : null,
    extraFiles.length ? `- 参照ドキュメント: ${extraFiles.join(", ")}` : null,
    ``,
    `## 必須手順`,
    `1. まず @Desktop Commander で引継書（${handoffName}）と参照ドキュメントを読み込み、Task ID \`${taskId}\` の指示・禁止事項・ハード不変条件を確認してください。`,
    `2. 必要な調査・ファイル編集・ビルド・テストをすべて @Desktop Commander で対象フォルダ内に対して直接実行してください（本番デプロイや禁止操作は絶対に行わないこと）。`,
    `3. 作業が終わったら、必ず @Desktop Commander で引継書（${handoffName}）内の Task ID \`${taskId}\` の作業記録セクションを更新・保存してください（ステータスを \`COMPLETED\` または \`BLOCKED\` に変更し、実施内容・変更ファイル・実行コマンドと実測値・残課題を記入）。`,
    `4. すべての @Desktop Commander ツール呼び出しと引継書の保存が完了してから、最終応答に簡潔な作業要約と末尾の完了マーカー \`[BRIDGE_DONE: ${taskId}]\` を出力してください。`,
    `5. 途中でツール権限の確認やアクセス拒否が起きた場合は、無理に進めず状態を報告し、引継書にも \`BLOCKED\` 理由を記載してください。`,
  ].filter((x) => x !== null);
  return lines.join("\n");
}

function checkGatewayAuth({ port, apiKey, waitMs = 180_000, pollMs = 2000 }) {
  const payload = { waitMs, pollMs, openTab: true };
  const bodyBuf = Buffer.from(JSON.stringify(payload), "utf8");
  const reqTimeoutMs = Math.max(30_000, Number(waitMs || 0) + 30_000);

  return new Promise((resolve, reject) => {
    let settled = false;
    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/v1/auth/check",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": bodyBuf.length,
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        timeout: reqTimeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          if (settled) return;
          settled = true;
          const raw = Buffer.concat(chunks).toString("utf8");
          let data = null;
          try {
            data = JSON.parse(raw);
          } catch {}
          if (res.statusCode === 200 && data?.signedIn) {
            resolve({ ok: true, signedIn: true, waitedMs: data.waitedMs || 0, status: data.status || null });
            return;
          }
          if (res.statusCode === 401) {
            resolve({
              ok: false,
              signedIn: false,
              timedOut: Boolean(data?.timedOut),
              waitedMs: data?.waitedMs || 0,
              status: data?.status || null,
              error: data?.error?.message || raw.slice(0, 400),
            });
            return;
          }
          const err = new Error(`Auth check HTTP ${res.statusCode}: ${data?.error?.message || raw.slice(0, 400)}`);
          err.isHttpError = true;
          reject(err);
        });
        res.on("error", finishErr);
      }
    );

    req.setTimeout(reqTimeoutMs, () => {
      const err = new Error(`Auth check timed out after ${reqTimeoutMs}ms`);
      err.isConnectionOrTimeout = true;
      req.destroy(err);
    });
    req.on("error", finishErr);
    req.write(bodyBuf);
    req.end();
  });
}

function callGateway({ port, apiKey, model, effort, surface, freshTab, prompt, timeoutMs }) {
  const t0 = Date.now();
  const payload = {
    model,
    stream: false,
    messages: [{ role: "user", content: prompt }],
    ...(effort ? { reasoning_effort: effort } : {}),
    ...(surface && surface !== "auto" ? { gemini_surface: surface } : {}),
    ...(freshTab ? { gemini_fresh_tab: true } : {}),
  };
  const bodyBuf = Buffer.from(JSON.stringify(payload), "utf8");

  return new Promise((resolve, reject) => {
    let settled = false;
    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/v1/chat/completions",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": bodyBuf.length,
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          if (settled) return;
          settled = true;
          const raw = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const err = new Error(`Gateway HTTP ${res.statusCode}: ${raw.slice(0, 400)}`);
            err.isHttpError = true;
            reject(err);
            return;
          }
          try {
            const data = JSON.parse(raw);
            resolve({
              model: data?.model || model,
              elapsedMs: Date.now() - t0,
              text: String(data?.choices?.[0]?.message?.content ?? ""),
            });
          } catch (e) {
            e.isConnectionOrTimeout = true;
            reject(e);
          }
        });
        res.on("error", (e) => {
          e.isConnectionOrTimeout = true;
          finishErr(e);
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      const err = new Error(`Gateway request timed out after ${timeoutMs}ms`);
      err.isConnectionOrTimeout = true;
      req.destroy(err);
    });
    req.on("error", (e) => {
      e.isConnectionOrTimeout = true;
      finishErr(e);
    });

    req.write(bodyBuf);
    req.end();
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const workspaceArg = args.workspace;
  const handoffArg = args.handoff;
  const taskId = args["task-id"];
  const goal = args.goal || "Execute the task documented in the handoff file.";
  const model = resolveModelId(args.model || "gemini-web-auto");
  const effort = resolveEffort(args.effort || null);
  const surface = resolveSurface(args.surface ?? args["chat-mode"] ?? "task");
  const freshTab = Boolean(args["fresh-tab"] || args.parallel);
  const responseOnly = Boolean(args["response-only"]);
  const checkAuthOnly = Boolean(args["check-auth"] || args["check-auth-only"]);
  const skipAuthCheck = Boolean(args["skip-auth-check"]);
  const authWaitMs = args["auth-wait-ms"] !== undefined ? Math.max(0, Number(args["auth-wait-ms"])) : 180_000;
  const timeoutMs = Number(args["timeout-ms"] || 1_800_000);
  const extraFiles = args["extra-files"]
    ? String(args["extra-files"]).split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  if (!checkAuthOnly && (!workspaceArg || !handoffArg || !taskId)) {
    console.error(
      "Usage: node dispatch_handoff.mjs --workspace <dir> --handoff <file> --task-id <id> [--goal <text>] [--extra-files <a,b>] [--out <file>] [--surface <task|chat|auto>] [--fresh-tab] [--response-only] [--model <auto|helium|neon|carbon>] [--effort <low|medium|high>] [--timeout-ms <ms>] [--auth-wait-ms <ms>] [--skip-auth-check] [--check-auth] [--keep-gateway]"
    );
    process.exit(1);
  }

  const warnings = [];
  if (effort && model === "gemini-web-auto") {
    warnings.push(
      "gemini-web-auto skips the Gemini Web mode/thinking-level picker, so --effort will not be applied. Pass --model helium|neon|carbon to switch thinking level."
    );
  }

  const statePath = path.join(os.homedir(), ".config", "gemini-mcp-bridge", "state.json");
  const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const port = Number(state.port || 14328);
  const apiKey = state.apiKey;

  const keepGateway = Boolean(args["keep-gateway"]);
  const { spawnedPid } = await ensureGateway(port);
  let preserveGatewayOnUncertainState = false;

  try {
    if (!skipAuthCheck || checkAuthOnly) {
      const authRes = await checkGatewayAuth({ port, apiKey, waitMs: authWaitMs });
      if (!authRes.signedIn) {
        preserveGatewayOnUncertainState = true;
        console.log(
          JSON.stringify({
            ok: false,
            status: "auth_required",
            actionRequired: "SIGN_IN_IN_DEDICATED_CHROME",
            taskId: taskId || null,
            waitedMs: authRes.waitedMs,
            timedOut: authRes.timedOut,
            tabUrl: authRes.status?.tabUrl || "",
            gatewayKeptAlive: Boolean(spawnedPid),
            error: authRes.error || "Gemini Web is not signed in.",
            message:
              "専用ブラウザで Google アカウントにサインインしてから再実行してください（プロンプトは送信していません）。",
          })
        );
        process.exitCode = 3;
        return;
      }
      if (checkAuthOnly) {
        console.log(
          JSON.stringify({
            ok: true,
            status: "signed_in",
            signedIn: true,
            waitedMs: authRes.waitedMs,
            tabUrl: authRes.status?.tabUrl || "",
            gatewayKeptAlive: Boolean(spawnedPid && keepGateway),
          })
        );
        return;
      }
    }

    const workspaceLogical = path.resolve(workspaceArg);
    const workspaceReal = safeRealpath(workspaceLogical);
    const handoffLogical = path.isAbsolute(handoffArg)
      ? handoffArg
      : path.resolve(workspaceLogical, handoffArg);
    const handoffReal = safeRealpath(handoffLogical);
    const handoffName = path.basename(handoffReal);

    if (!fs.existsSync(handoffReal)) {
      throw new Error(`Handoff file not found: ${handoffReal}`);
    }

    const outFile = args.out
      ? path.resolve(args.out)
      : path.join(os.tmpdir(), `gemini_bridge_${taskId.replace(/[^a-zA-Z0-9_-]/g, "_")}.md`);

    const beforeHash = sha256File(handoffReal);
    let attempts = 0;
    let result = null;
    let afterHash = beforeHash;

    while (attempts < 2) {
      attempts += 1;
      const nonce = crypto.randomBytes(4).toString("hex");
      const prompt = buildPrompt({
        workspaceReal,
        workspaceLogical,
        handoffReal,
        handoffLogical,
        handoffName,
        extraFiles,
        taskId,
        goal,
        nonce,
        responseOnly,
      });

      try {
        result = await callGateway({ port, apiKey, model, effort, surface, freshTab, prompt, timeoutMs });
      } catch (err) {
        if (err && err.isConnectionOrTimeout) {
          preserveGatewayOnUncertainState = true;
          console.log(
            JSON.stringify({
              ok: false,
              status: "timeout_or_connection_lost",
              actionRequired: "ASK_USER_BEFORE_PROCEEDING",
              taskId,
              attempts,
              model,
              effort,
              timeoutMs,
              gatewayKeptAlive: Boolean(spawnedPid),
              warnings,
              error: String(err?.message || err),
              message:
                "Do NOT assume Gemini finished or failed. Stop immediately and ask the user to check the Gemini Web window before taking any action.",
            })
          );
          process.exitCode = 2;
          return;
        }
        throw err;
      }
      afterHash = sha256File(handoffReal);

      const mentionsTask = result.text.includes(taskId);
      const updated = afterHash !== beforeHash;
      if (mentionsTask || updated || hasApprovalPrompt(result.text)) {
        break;
      }
      // Likely stale DOM from a prior chat; save attempt 1 for diagnostics and retry once with a fresh nonce.
      if (attempts === 1) {
        try {
          fs.mkdirSync(path.dirname(outFile), { recursive: true });
          fs.writeFileSync(`${outFile}.attempt1`, result.text, "utf8");
        } catch {}
      }
    }

    let status = "ok";
    if (hasApprovalPrompt(result.text)) {
      status = "approval_needed";
      preserveGatewayOnUncertainState = true;
    } else if (hasBlockedReply(result.text)) {
      status = "blocked";
    } else if (!responseOnly && !hasDoneMarkerLine(result.text, taskId) && afterHash === beforeHash) {
      // Wait up to 60s in case Desktop Commander writes finish slightly after streaming settles.
      for (let i = 0; i < 20; i++) {
        await sleep(3000);
        afterHash = sha256File(handoffReal);
        if (afterHash !== beforeHash || hasCompletedInHandoff(handoffReal, taskId)) break;
      }
    }

    const handoffUpdated = afterHash !== beforeHash;
    const bridgeDoneMarker = hasDoneMarkerLine(result.text, taskId);
    if (status === "ok" && (responseOnly ? !bridgeDoneMarker : (!handoffUpdated && !bridgeDoneMarker))) {
      status = "incomplete";
      preserveGatewayOnUncertainState = true;
    }

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, result.text, "utf8");

    console.log(
      JSON.stringify({
        ok: status === "ok",
        status,
        actionRequired: status === "ok" ? null : "ASK_USER_BEFORE_PROCEEDING",
        taskId,
        attempts,
        surface,
        freshTab,
        responseOnly,
        model: result.model,
        effort,
        elapsedMs: result.elapsedMs,
        outputChars: result.text.length,
        handoffUpdated,
        handoffCompletedMarked: hasCompletedInHandoff(handoffReal, taskId),
        bridgeDoneMarker,
        gatewayAutoStopped: Boolean(spawnedPid && !keepGateway && !preserveGatewayOnUncertainState),
        warnings,
        outFile,
      })
    );
  } finally {
    if (spawnedPid && !keepGateway && !preserveGatewayOnUncertainState) {
      try { process.kill(spawnedPid, "SIGTERM"); } catch {}
    }
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, status: "error", error: String(err?.message || err) }));
  process.exit(1);
});
