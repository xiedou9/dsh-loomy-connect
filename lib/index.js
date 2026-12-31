import Schema from "@deepseek-ai/schemastery";
import { chmod, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createProvider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { resolveImageAttachmentAccess, resolveRetryPolicy } from "@deepseek-ai/dsh-llm";
import { PiAiAdapter } from "@deepseek-ai/dsh-llm-pi-ai";
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
//#region src/leveldb.ts
/**
* Shared readers for Chromium's LevelDB-backed `localStorage`.
*
* Loomy is an Electron app, so its renderer state lives in a LevelDB log under
* `Local Storage/leveldb`. The log is append-only: a key's older values stay in
* the file behind newer ones, so callers must expect several records per key
* and pick the one they want rather than trusting the first hit.
*
* @module dsh-loomy-connect/leveldb
*/
/**
* Slice one balanced JSON object starting at `start`.
*
* Braces inside strings are skipped, and the scan stops at an unbalanced
* closing brace so a truncated tail never swallows the record after it.
*/
function readJsonObject(text, start) {
	if (text[start] !== "{") return void 0;
	let depth = 0;
	let inString = false;
	let escaped = false;
	for (let i = start; i < text.length; i += 1) {
		const char = text[i];
		if (char === void 0) break;
		if (inString) {
			if (escaped) escaped = false;
			else if (char === "\\") escaped = true;
			else if (char === "\"") inString = false;
			continue;
		}
		if (char === "\"") inString = true;
		else if (char === "{") depth += 1;
		else if (char === "}") {
			depth -= 1;
			if (depth === 0) return text.slice(start, i + 1);
			if (depth < 0) return void 0;
		}
	}
}
/** Every JSON object stored under `key`, in the order it appears in the log. */
function extractLevelDbRecords(text, key) {
	const found = [];
	let index = text.indexOf(key);
	while (index !== -1) {
		const brace = text.indexOf("{", index + key.length);
		if (brace !== -1) {
			const raw = readJsonObject(text, brace);
			if (raw !== void 0) found.push(raw);
		}
		index = text.indexOf(key, index + key.length);
	}
	return found;
}
/** The log files Chromium keeps live records in. */
function levelDbFileNames(entries) {
	return entries.filter((name) => name.endsWith(".log") || name.endsWith(".ldb"));
}
/**
* Read every log file in `dir`, oldest-first by name. `latin1` keeps every byte
* so offsets stay honest; the JSON we want is pure ASCII either way.
*/
async function readLevelDbTexts(dir) {
	const names = levelDbFileNames(await readdir(dir)).sort();
	const texts = [];
	for (const name of names) texts.push(await readFile(join(dir, name), "latin1"));
	return texts;
}
/**
* A cheap fingerprint of the directory's contents. Callers memoize on it so a
* polling reader does not re-scan a multi-megabyte log on every tick.
*/
async function fingerprintLevelDbDir(dir) {
	let fingerprint = dir;
	try {
		const info = await stat(dir);
		fingerprint = `${dir}:${info.mtimeMs}:${info.size}`;
		for (const name of levelDbFileNames(await readdir(dir))) {
			const file = await stat(join(dir, name));
			fingerprint += `|${name}:${file.mtimeMs}:${file.size}`;
		}
	} catch {}
	return fingerprint;
}
//#endregion
//#region src/points.ts
/**
* Read Loomy's own points summary straight off disk.
*
* Loomy is an Electron app whose renderer keeps the account's points summary in
* `localStorage` under the key `loomy-points-summary`, shaped
* `{ balance, dailyBalance, updatedAt, … }`. Loomy's own sidebar reads that
* cache to render 永久积分 / 每日赠送积分, so the numbers the card shows are
* the same numbers the user sees in the app.
*
* The desktop build has no HTTP endpoint for this: the model gateway at
* `loomyad.xunfei.cn` answers 404 for `/v1/credits`, and the points calls the
* renderer makes go through `window.electronAPI.points.*` IPC, which only the
* running app can serve. Reading the cache is therefore the only way to get
* these numbers from a desktop-only setup, and it is read-only.
*
* This is the fallback. When the plugin holds its own account session, the
* gateway's `/points/records` ledger answers the same two figures live — see
* {@link LoomyUpstreamClient.points} — and that reading is preferred because
* this cache is only as fresh as the last time the desktop app refreshed it.
*
* Chromium's `localStorage` lives in a LevelDB log, which is append-only: a
* key's old values stay in the file behind newer ones. We parse every candidate
* record and keep the newest by `updatedAt` rather than trusting file order.
*
* @module dsh-loomy-connect/points
*/
/** The localStorage key Loomy's renderer writes the points summary to. */
const LOOMY_POINTS_KEY = "loomy-points-summary";
/**
* Candidate locations of Loomy's Electron `Local Storage/leveldb` cache,
* most-likely platform first. Loomy is an Electron app, so its data dir
* follows the platform convention: macOS `~/Library/Application Support/loomy`,
* Windows `%APPDATA%/loomy`. Searching every candidate keeps the points card
* working on whichever of the two Loomy was installed on.
*/
function defaultLoomyLocalStorageCandidates() {
	const appData = process.env.APPDATA;
	const candidates = [join(homedir(), "Library", "Application Support", "loomy", "Local Storage", "leveldb")];
	if (appData !== void 0) candidates.push(join(appData, "loomy", "Local Storage", "leveldb"));
	return candidates;
}
/** The first existing localStorage dir, or the primary platform default when none yet. */
function defaultLoomyLocalStorageDir() {
	for (const candidate of defaultLoomyLocalStorageCandidates()) if (existsSync(candidate)) return candidate;
	return defaultLoomyLocalStorageCandidates()[0];
}
/** Parse one cached record, keeping only the fields the card renders. */
function parseLoomyPointsRecord(raw) {
	try {
		const value = JSON.parse(raw);
		if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
		const record = value;
		const permanent = Number(record.balance);
		const daily = Number(record.dailyBalance);
		if (!Number.isFinite(permanent) && !Number.isFinite(daily)) return void 0;
		const updatedAt = typeof record.updatedAt === "string" ? record.updatedAt : void 0;
		return {
			permanent: Number.isFinite(permanent) ? permanent : 0,
			daily: Number.isFinite(daily) ? daily : 0,
			...updatedAt === void 0 ? {} : { updatedAt }
		};
	} catch {
		return;
	}
}
/** Every cached summary in one LevelDB log, oldest first. */
function extractLoomyPoints(text) {
	const found = [];
	for (const raw of extractLevelDbRecords(text, LOOMY_POINTS_KEY)) {
		const parsed = parseLoomyPointsRecord(raw);
		if (parsed !== void 0) found.push(parsed);
	}
	return found;
}
/** Newest record wins; `updatedAt` decides, file order breaks ties. */
function newestLoomyPoints(records) {
	let best;
	for (const record of records) {
		if (best === void 0) {
			best = record;
			continue;
		}
		const bestTime = best.updatedAt === void 0 ? -Infinity : Date.parse(best.updatedAt);
		if ((record.updatedAt === void 0 ? -Infinity : Date.parse(record.updatedAt)) >= bestTime) best = record;
	}
	return best;
}
/**
* Memoize on the directory's mtime/size so a polling card does not re-read a
* multi-megabyte log on every tick.
*/
let cache;
/**
* Read the account's points summary from Loomy's localStorage.
*
* Returns `undefined` when Loomy has never cached a summary (or is not
* installed) so the card can degrade instead of showing a bogus zero.
*/
async function readLoomyPoints(dir) {
	const path = dir ?? process.env.LOOMY_LOCAL_STORAGE_DIR ?? defaultLoomyLocalStorageDir();
	const fingerprint = await fingerprintLevelDbDir(path);
	if (cache !== void 0 && cache.key === fingerprint) return cache.value;
	const records = [];
	try {
		for (const text of await readLevelDbTexts(path)) records.push(...extractLoomyPoints(text));
	} catch {
		cache = {
			key: fingerprint,
			value: void 0
		};
		return;
	}
	const value = newestLoomyPoints(records);
	cache = {
		key: fingerprint,
		value
	};
	return value;
}
/** Drop the memoized read; tests and the status route use this. */
function resetLoomyPointsCache() {
	cache = void 0;
}
/**
* The `localStorage` key Loomy's renderer keeps the sign-in session under.
*
* Only the Windows build relies on it: there Loomy keeps the session in the
* renderer's own storage and never writes the `auth-session.json` sidecar the
* macOS build leaves in its Electron data dir.
*/
const LOOMY_AUTH_SESSION_KEY = "loomy-auth-session";
/** Loomy's OpenCode-style config home: `~/.config` on macOS. */
function configHome() {
	return join(homedir(), ".config");
}
/**
* Candidate locations of Loomy's desktop sign-in session, most-likely platform
* first. Loomy is an Electron app, so its data dir follows the platform
* convention: macOS `~/Library/Application Support/loomy`, Windows
* `%APPDATA%/loomy`. Searching every candidate keeps the plugin working
* whichever of the two it was installed on.
*/
function defaultLoomyAuthCandidates() {
	const appData = process.env.APPDATA;
	const candidates = [join(homedir(), "Library", "Application Support", "loomy", "auth-session.json")];
	if (appData !== void 0) candidates.push(join(appData, "loomy", "auth-session.json"));
	// Windows desktop build keeps the session under C:\\Users\\Public\\Loomy\\<sha256(user)[:12]>\\userData
	// (config-path.js). Read it first-class instead of falling back to the renderer localStorage copy.
	const publicRoot = process.env.PUBLIC ?? "C:\\Users\\Public";
	const user = String(process.env.USERNAME ?? "").trim();
	if (user !== "") {
		const fingerprint = createHash("sha256").update(user, "utf8").digest("hex").slice(0, 12);
		candidates.push(join(publicRoot, "Loomy", fingerprint, "userData", "auth-session.json"));
	}
	return candidates;
}
/** The first existing auth file, or the primary platform default when none yet. */
function defaultLoomyAuthPath() {
	for (const candidate of defaultLoomyAuthCandidates()) if (existsSync(candidate)) return candidate;
	return defaultLoomyAuthCandidates()[0];
}
/**
* Candidate locations of Loomy's generated OpenCode model config, most-likely
* platform first. macOS uses `~/.config/loomy-opencode`; on Windows the same
* layout lands under `%APPDATA%/loomy-opencode`.
*/
function defaultLoomyConfigCandidates() {
	const appData = process.env.APPDATA;
	const candidates = [join(configHome(), "loomy-opencode", "opencode.json")];
	if (appData !== void 0) candidates.push(join(appData, "loomy-opencode", "opencode.json"));
	return candidates;
}
/** The first existing config file, or the primary platform default when none yet. */
function defaultLoomyConfigPath() {
	for (const candidate of defaultLoomyConfigCandidates()) if (existsSync(candidate)) return candidate;
	return defaultLoomyConfigCandidates()[0];
}
/**
* Mask an 11-digit mainland-China phone for display: `132****2249`.
*
* The macOS build stores `phone` already masked; the Windows build keeps the
* raw number there and the masked form in a separate field. Masking here —
* rather than trusting either field — keeps one full number off the card.
*/
function maskPhone(value) {
	if (value.includes("*")) return value;
	if (/^\d{11}$/.test(value)) return `${value.slice(0, 3)}****${value.slice(7)}`;
	if (value.length <= 4) return value;
	return `${value.slice(0, Math.ceil(value.length / 3))}****${value.slice(-Math.ceil(value.length / 4))}`;
}
function parseLoomyAuth(text) {
	try {
		const value = JSON.parse(text);
		if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
		const record = value;
		const session = typeof record.session === "string" ? record.session.trim() : "";
		const userId = typeof record.userid === "string" ? record.userid.trim() : "";
		if (session === "" || userId === "") return void 0;
		const string = (field) => typeof field === "string" ? field.trim() : "";
		const phone = string(record.maskedPhone) || string(record.phone);
		return {
			session,
			userId,
			...phone === "" ? {} : { maskedPhone: maskPhone(phone) }
		};
	} catch {
		return;
	}
}
/** When Loomy last signed the session in, or -Infinity when it does not say. */
function loggedInAtOf(raw) {
	try {
		const value = JSON.parse(raw);
		if (typeof value !== "object" || value === null) return -Infinity;
		const at = value.loggedInAt;
		if (typeof at !== "string") return -Infinity;
		const parsed = Date.parse(at);
		return Number.isNaN(parsed) ? -Infinity : parsed;
	} catch {
		return -Infinity;
	}
}
/**
* Every session cached in one LevelDB log, oldest first.
*
* The log is append-only, so several records can share the key; `loggedInAt`
* decides which is current rather than file order.
*/
function extractLoomyAuthSessions(text) {
	const found = [];
	for (const raw of extractLevelDbRecords(text, LOOMY_AUTH_SESSION_KEY)) {
		const credential = parseLoomyAuth(raw);
		if (credential !== void 0) found.push({
			credential,
			time: loggedInAtOf(raw)
		});
	}
	found.sort((a, b) => a.time - b.time);
	return found.map((entry) => entry.credential);
}
/** The newest session in Loomy's localStorage, or undefined when there is none. */
async function readLoomySessionFromStorage(dir) {
	const path = dir ?? process.env.LOOMY_LOCAL_STORAGE_DIR ?? defaultLoomyLocalStorageDir();
	try {
		const sessions = [];
		for (const text of await readLevelDbTexts(path)) sessions.push(...extractLoomyAuthSessions(text));
		return sessions.at(-1);
	} catch {
		return;
	}
}
async function readLoomyCredential(authFile) {
	const override = authFile ?? process.env["LOOMY_AUTH_FILE"];
	const path = override ?? defaultLoomyAuthPath();
	const text = await readFile(path, "utf8").catch(() => void 0);
	if (text !== void 0) {
		const credential = parseLoomyAuth(text);
		if (credential !== void 0) return credential;
		if (override !== void 0) throw new Error(`Loomy sign-in file is not usable: ${path}`);
	}
	const stored = await readLoomySessionFromStorage();
	if (stored !== void 0) return stored;
	throw new Error("Loomy is not signed in. Sign in through the Loomy desktop app first.");
}
//#endregion
//#region src/upstream.ts
const LOOMY_API_BASE = "https://loomyad.xunfei.cn/api/v1";
/**
* Sent as `loomy-version`. The gateway only checks that the header is
* present, but sending the real client's version keeps requests ordinary.
*/
/** Loomy 2.x build metadata (version 2.0.2 on this machine). */
const LOOMY_BUILD_CANDIDATES = [
	process.env["LOOMY_BUILD_FILE"],
	join(process.env["ProgramFiles"] ?? "C:\\Program Files", "Loomy", "resources", "loomy-build.json"),
	join(process.env["LOCALAPPDATA"] ?? "", "Programs", "Loomy", "resources", "loomy-build.json"),
	"D:\\CySpace\\Agt\\Loomy\\resources\\loomy-build.json"
].filter((value) => typeof value === "string" && value !== "");
function readLoomyInstalledVersion() {
	for (const file of LOOMY_BUILD_CANDIDATES) {
		try {
			const value = JSON.parse(readFileSync(file, "utf8"));
			if (typeof value.version === "string" && /^\d+\.\d+\.\d+/.test(value.version)) return value.version;
		} catch {}
	}
	return void 0;
}
const LOOMY_VERSION = (process.env["LOOMY_VERSION_OVERRIDE"] ?? "").trim() || readLoomyInstalledVersion() || "2.0.2";
/** Budget for read-only calls (models, points): they must never stall a UI. */
const LOOMY_READ_TIMEOUT_MS = 15e3;
function loomyTraceparent() {
	return "00-" + randomBytes(16).toString("hex") + "-" + randomBytes(8).toString("hex") + "-01";
}

// --- Loomy 桌面端 2.x 的客户端标记（X-Loomy-Client + 签名 traceparent） ---
// 来源：2.0.2 app.asar 的 createCoreFetch / createClientMark（chunk-MYPSKMC3.js）。
// 官方 marked 构建的 X-Loomy-Client 是 loomy-desktop/<版本>；未标记构建带 -unmarked 后缀。
// 带 body 的核心请求会把 traceparent 的 16 位 span 写成 8 位 nonce + 8 位签名；
// 签名由 Loomy 安装包里的 native addon 计算，必须在它自己的 Electron 运行时里调用。
let loomyClientMarked;
let loomyServerSkewMs = 0;
let loomyMarkWorker;
let loomyMarkStdout = "";
let loomyMarkSeq = 0;
let loomyMarkBrokenUntil = 0;
const loomyMarkPending = new Map();
const loomyMarkHelperPath = fileURLToPath(new URL("./loomy-mark-helper.cjs", import.meta.url));
function loomyAppExecutable() {
	const override = (process.env["LOOMY_APP_PATH"] ?? "").trim();
	if (override !== "" && existsSync(override)) return override;
	for (const file of LOOMY_BUILD_CANDIDATES) {
		const exe = join(dirname(dirname(file)), "Loomy.exe");
		if (existsSync(exe)) return exe;
	}
	return void 0;
}
function loomyClientIdentity() {
	return "loomy-desktop/" + LOOMY_VERSION + (loomyClientMarked === false ? "-unmarked" : "");
}
function loomyObserveServerDate(response) {
	try {
		const at = Date.parse(response?.headers?.get?.("date") ?? "");
		if (Number.isFinite(at)) loomyServerSkewMs = at + 500 - Date.now();
	} catch {}
}
/** First 64 KiB of the UTF-8 body, exactly the prefix official createClientMark hashes. */
function loomyBodyDigest(body) {
	let bytes;
	if (typeof body === "string") bytes = Buffer.from(body.slice(0, 65537), "utf8").subarray(0, 65536);
	else if (ArrayBuffer.isView(body)) bytes = Buffer.from(body.buffer, body.byteOffset, Math.min(body.byteLength, 65536));
	else if (body instanceof ArrayBuffer) bytes = Buffer.from(body, 0, Math.min(body.byteLength, 65536));
	else return void 0;
	return createHash("sha256").update(bytes).digest("hex").slice(0, 32);
}
function loomyMarkWorkerRejectAll(message) {
	for (const pending of loomyMarkPending.values()) pending.reject(new Error(message));
	loomyMarkPending.clear();
}
function loomyMarkWorkerStop() {
	const child = loomyMarkWorker;
	loomyMarkWorker = void 0; loomyMarkStdout = "";
	loomyMarkWorkerRejectAll("loomy mark worker stopped");
	if (child !== void 0) { try { child.kill(); } catch {} }
}
function loomyMarkWorkerEnsure() {
	if (loomyMarkWorker !== void 0) return loomyMarkWorker;
	if (Date.now() < loomyMarkBrokenUntil || !existsSync(loomyMarkHelperPath)) return void 0;
	const exe = loomyAppExecutable();
	if (exe === void 0) { loomyMarkBrokenUntil = Date.now() + 6e4; return void 0; }
	let child;
	try { child = spawn(exe, [loomyMarkHelperPath], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, stdio: ["pipe", "pipe", "pipe"], windowsHide: true }); } catch { loomyMarkBrokenUntil = Date.now() + 6e4; return void 0; }
	loomyMarkWorker = child;
	loomyMarkStdout = "";
	child.stdout?.setEncoding?.("utf8");
	child.stdout?.on?.("data", (chunk) => {
		loomyMarkStdout += chunk;
		for (;;) {
			const end = loomyMarkStdout.indexOf("\n");
			if (end < 0) break;
			const line = loomyMarkStdout.slice(0, end).trim(); loomyMarkStdout = loomyMarkStdout.slice(end + 1);
			if (line === "") continue;
			let message; try { message = JSON.parse(line); } catch { continue; }
			const pending = loomyMarkPending.get(message.id);
			if (pending === void 0) continue;
			loomyMarkPending.delete(message.id);
			if (message.ok === true) pending.resolve(message); else pending.reject(new Error(String(message.error ?? "mark-failed")));
		}
	});
	child.stdin?.on?.("error", () => {});
	child.on("error", () => { if (loomyMarkWorker === child) { loomyMarkWorker = void 0; loomyMarkWorkerRejectAll("loomy mark worker error"); loomyMarkBrokenUntil = Date.now() + 6e4; } });
	child.on("exit", () => { if (loomyMarkWorker === child) { loomyMarkWorker = void 0; loomyMarkWorkerRejectAll("loomy mark worker exited"); } });
	return child;
}
function loomyMarkRequest(message, timeoutMs = 2500) {
	const child = loomyMarkWorkerEnsure();
	if (child === void 0) return Promise.reject(new Error("loomy mark worker unavailable"));
	const id = ++loomyMarkSeq;
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => { loomyMarkPending.delete(id); reject(new Error("loomy mark timeout")); if (loomyMarkWorker === child) loomyMarkWorkerStop(); }, timeoutMs);
		timer.unref?.();
		loomyMarkPending.set(id, { resolve: (value) => { clearTimeout(timer); resolve(value); }, reject: (error) => { clearTimeout(timer); reject(error); } });
		try { child.stdin.write(JSON.stringify({ ...message, id }) + "\n"); } catch { loomyMarkPending.delete(id); clearTimeout(timer); reject(new Error("loomy mark write failed")); }
	});
}
/** Warm the helper so the first marked chat does not pay its startup cost. */
function loomyMarkWarm() { void loomyMarkWorkerEnsure(); }
/** Apply official X-Loomy-Client identity and, when the install is marked, the native trace signature. Never throws. */
async function loomyApplyClientMark(headers, { body, session }) {
	headers["X-Loomy-Client"] = loomyClientIdentity();
	const digest = loomyBodyDigest(body);
	if (digest === void 0 || typeof session !== "string" || session.trim() === "") return;
	const nonce = randomBytes(4).toString("hex");
	try {
		const result = await loomyMarkRequest({
			op: "sign", version: LOOMY_VERSION,
			minute: Math.floor((Date.now() + loomyServerSkewMs) / 6e4),
			method: "POST", path: "/api/v1/chat/completions",
			bodyDigest: digest, nonce,
			sessionHash: createHash("sha256").update(session.trim()).digest("hex")
		});
		if (result.marked === true) loomyClientMarked = true;
		else if (result.marked === false) { loomyClientMarked = false; headers["X-Loomy-Client"] = loomyClientIdentity(); return; }
		if (result.marked === true && /^[0-9a-f]{8}$/.test(String(result.sig))) {
			const traceId = /^00-([0-9a-f]{32})-/.exec(String(headers.traceparent))?.[1] ?? randomBytes(16).toString("hex");
			headers.traceparent = `00-${traceId}-${nonce}${result.sig}-01`;
		}
	} catch {}
}

/**
* Loomy 2.0 sends the desktop device identity on every model call as
* X-Loomy-Device-ID. The id is written by the desktop client to
* ~/.loomy/device-id; read it on each call instead of freezing it.
*/
function loomyDeviceId() {
	const fromEnv = (process.env["LOOMY_DEVICE_ID"] ?? "").trim();
	let candidate = fromEnv;
	if (candidate === "") {
		try { candidate = readFileSync(join(homedir(), ".loomy", "device-id"), "utf8").trim(); } catch { candidate = ""; }
	}
	return /^[A-Za-z0-9][A-Za-z0-9._~-]{0,63}$/u.test(candidate) ? candidate : void 0;
}
/**
* Loomy 2.0 risk-authorized device token (browser device-evidence flow).
* Read from a local state file on every call; omitted when absent or expired
* so the gateway falls back to the plain session path.
*/
function loomyDeviceEvidence() {
	const file = (process.env["LOOMY_DEVICE_EVIDENCE_FILE"] ?? "").trim() || join(homedir(), ".dsh", "loomy-device-evidence.json");
	let record;
	try { record = JSON.parse(readFileSync(file, "utf8")); } catch { return void 0; }
	const token = typeof record?.deviceToken === "string" ? record.deviceToken : "";
	const expiresAt = Number(record?.expiresAt);
	if (!/^[\x21-\x7E]{1,16384}$/u.test(token) || !Number.isFinite(expiresAt) || Date.now() >= expiresAt - 1e4) return void 0;
	return { "X-Loomy-Device-Token": token, "X-Loomy-Risk-Authorized": "true" };
}
/**
* The header set Loomy's own client sends on every gateway call
* (electron/utils/request-headers.js + app-version.js, read off 0.9.39).
*
* `traceparent` is not decoration: the client source records that
* chat/completions hangs until timeout without it. ChatId/MsgId are what the
* ledger groups a request by, so this traffic looks like the app's own.
*/
function loomyHeaders(session, options = {}) {
	const headers = {
		Accept: options.stream === true ? "text/event-stream" : "application/json",
		Authorization: "Bearer " + session,
		token: session,
		traceparent: loomyTraceparent(),
		"loomy-version": LOOMY_VERSION,
		"X-Loomy-Client": loomyClientIdentity()
	};
	const deviceId = loomyDeviceId();
	if (deviceId !== void 0) headers["X-Loomy-Device-ID"] = deviceId;
	if (options.evidence === true) {
		const evidence = loomyDeviceEvidence();
		if (evidence !== void 0) Object.assign(headers, evidence);
	}
	if (options.turnId !== void 0) headers.TurnId = options.turnId;
	if (options.purpose !== void 0) headers["X-Loomy-Request-Purpose"] = options.purpose;
	if (options.invokeOrigin !== null) headers.InvokeOrigin = options.invokeOrigin ?? "user";
	if (options.chatId !== void 0) headers.ChatId = options.chatId;
	if (options.msgId !== void 0) headers.MsgId = options.msgId;
	if (options.contentType !== void 0) headers["Content-Type"] = options.contentType;
	return headers;
}
/** A `chat-<uuid>` conversation id, the shape the desktop client sends. */
function loomyChatId() {
	return "chat-" + randomUUID();
}
/** Stable per DSH session: the official 2.0 client uses one ChatId for a whole conversation. */
function loomyChatIdFromSession(sessionId) {
	const h = createHash("sha256").update(String(sessionId)).digest("hex");
	return "chat-" + h.slice(0,8) + "-" + h.slice(8,12) + "-" + h.slice(12,16) + "-" + h.slice(16,20) + "-" + h.slice(20,32);
}
/**
 * Busy/rate-limit cooldown is per account AND per model. A 429 on account A /
 * model X must not block account B or another model the user deliberately
 * picks. The streak resets only after a genuine SSE stream is established; an
 * HTTP 200 error envelope is still a failure.
 */
let loomyCooldownState = /* @__PURE__ */ new Map();
function loomyBodyModel(body) {
	try { const value = typeof body === "string" ? JSON.parse(body) : body; return typeof value?.model === "string" ? value.model.trim() : ""; } catch { return ""; }
}
function loomyCooldownKey(credential, model) {
	const account = String(credential?.userId || credential?.maskedPhone || credential?.source || "default");
	return account + "\u0000" + (typeof model === "string" && model.trim() !== "" ? model.trim() : "*");
}
function loomyCooldownRemainingMs(credential, model, now = Date.now()) {
	const entry = loomyCooldownState.get(loomyCooldownKey(credential, model));
	return entry === void 0 ? 0 : Math.max(0, entry.until - now);
}
function loomyRetryAfterMs(response, streak = 0) {
	const raw = response?.headers?.get?.("retry-after");
	if (raw !== null && raw !== void 0) {
		const seconds = Number(raw);
		if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 3e5);
		const at = Date.parse(raw);
		if (Number.isFinite(at) && at > Date.now()) return Math.min(at - Date.now(), 3e5);
	}
	return Math.min(15e3 * Math.pow(2, Math.min(streak, 4)), 3e5);
}
function loomyNoteBusy(credential, model, response) {
	const key = loomyCooldownKey(credential, model);
	const previous = loomyCooldownState.get(key);
	const streak = previous?.streak ?? 0;
	const delayMs = loomyRetryAfterMs(response, streak);
	const until = Math.max(previous?.until ?? 0, Date.now() + delayMs);
	loomyCooldownState.set(key, { until, streak: streak + 1, at: Date.now(), retryAfterMs: delayMs });
	return delayMs;
}
function loomyNoteChatSuccess(credential, model) {
	const key = loomyCooldownKey(credential, model);
	const entry = loomyCooldownState.get(key);
	// A concurrent, pre-cooldown request may still succeed. Do not let its late
	// success clear a newer cooldown; a success after expiry clears the streak.
	if (entry !== void 0 && entry.until <= Date.now()) loomyCooldownState.delete(key);
}
function loomyBusyError(remainingMs, detail) {
	const seconds = Math.max(1, Math.ceil(remainingMs / 1000));
	const error = new Error(`Loomy 上游繁忙（HTTP 429），已暂停该账号＋模型的自动重试。约 ${seconds} 秒后可手动再试，或手动切换账号/模型；冷却期间不会再向上游发请求。`);
	error.loomyBusy = true;
	error.retryAfterMs = remainingMs;
	if (detail !== void 0) error.loomyDetail = detail;
	return error;
}
function loomyCreditError(detail) {
	const error = new Error("Loomy 账号积分不足（HTTP 402），已自动停用：约 30 分钟后自动复核，充值或每日积分到账并刷新状态后立即解除。");
	error.loomyCreditExhausted = true;
	if (detail !== void 0) error.loomyDetail = detail;
	return error;
}
/** Closed heuristic: only explicit model/capability wording (or transient 503) may fail over, never arbitrary 4xx. */
function loomyLooksLikeModelUnavailable(status, text) {
	const n = Number(status);
	if (n === 503) return true;
	if (![400, 403, 404, 409, 410, 422, 451].includes(n)) return false;
	return /模型|model|能力|capabilit|不支持|unsupported|not supported|已下线|暂不可用|停用|unavailable|not available|not found|不存在|无权使用|未开通/i.test(String(text ?? ""));
}
/**
 * DSH's pi-ai layer turns an HTTP response into a failure code. A stall/429
 * failure would otherwise be retried by DSH and by dsh-harden's immediate
 * "fallback" retries. Drive those two known Loomy local notices as
 * non-retryable UNKNOWN, keeping their readable text and dropping the nested
 * upstream status so neither retry layer matches by code or HTTP status.
 */
function loomyLocalFailure(failure) {
	const text = typeof failure?.message === "string" ? failure.message : "";
	if (!text.includes("Loomy")) return failure;
	if (text.includes("积分不足")) return { message: "Loomy 账号积分不足，已自动停用。充值或每日积分到账并刷新余额后立即恢复。", code: "UNKNOWN" };
	if (text.includes("上游繁忙") || text.includes("账号冷却中") || failure?.code === "RATE_LIMIT") {
		// Carry the approximate cooldown from the shim's readable notice through
		// pi-ai's JSON wrapper, instead of dropping it when rewriting the failure.
		const seconds = /约\s*(\d+)\s*秒/.exec(text)?.[1];
		const when = seconds === void 0 ? "请稍后" : `约 ${seconds} 秒后可`;
		const both = text.includes("已自动尝试另一个");
		return { message: `Loomy 上游繁忙（HTTP 429），已进入冷却：不会自动重试，${when}手动重试，或手动切换账号/模型。${both ? "已自动尝试池内另一个账号，它也同样繁忙。" : ""}冷却期间不会再向上游发请求。`, code: "UNKNOWN" };
	}
	return failure;
}
/** Pick one other usable pooled account for a one-shot 429 failover (deterministic pool order). */
function loomyAlternateAccount(pool, failedCredential, model, now = Date.now()) {
	const sameAccount = (item) => item.id === failedCredential?.accountId || (failedCredential?.userId && String(item.userId ?? "") === String(failedCredential.userId)) || (failedCredential?.maskedPhone && item.maskedPhone === failedCredential.maskedPhone);
	for (const item of Array.isArray(pool?.accounts) ? pool.accounts : []) {
		if (typeof item?.session !== "string" || item.session === "" || sameAccount(item)) continue;
		if (typeof item.creditBlockedUntil === "number" && item.creditBlockedUntil > now) continue;
		const credential = { session: item.session, userId: item.userId ?? "", ...item.maskedPhone === void 0 ? {} : { maskedPhone: item.maskedPhone }, source: "account", accountId: item.id };
		if (loomyCooldownRemainingMs(credential, model, now) > 0) continue;
		return credential;
	}
	return void 0;
}
var LoomyUpstreamClient = class {
	/**
	* The account's model list, carrying Loomy's own rate labels.
	*
	* Preferred over Loomy's generated OpenCode config: it is the same list the
	* app renders, it exists on every platform, and it is the only source that
	* says what each model costs.
	*/
	async models(credential, signal) {
		// Official 2.0 uses /desktop/models: same list plus display_multiplier, tags and token_pricing.
		// Fall back to the older /models path for servers that do not expose it.
		let lastError;
		for (const endpoint of ["/desktop/models", "/models"]) {
			let response;
			try { response = await fetch(`${LOOMY_API_BASE}${endpoint}`, {
				headers: loomyHeaders(credential.session, { invokeOrigin: null }),
				signal: signal ?? AbortSignal.timeout(LOOMY_READ_TIMEOUT_MS)
			}); } catch (error) { lastError = error; continue; }
			loomyObserveServerDate(response);
			if (response.ok) return response.text();
			lastError = new Error(`Loomy model list failed (HTTP ${response.status})`);
		}
		throw lastError ?? new Error("Loomy model list failed");
	}
	async chatStream(credential, body, signal, chatIdOverride) {
		// Never sleep in a retry. A request during this account+model cooldown is
		// rejected locally before any upstream call; another account/model is free.
		const cooldownModel = loomyBodyModel(body);
		const cooling = loomyCooldownRemainingMs(credential, cooldownModel);
		if (cooling > 0) throw loomyBusyError(cooling);
		const headers = loomyHeaders(credential.session, {
			stream: true,
			purpose: "chat.message",
			contentType: "application/json",
			chatId: chatIdOverride ?? loomyChatId(),
			msgId: "msg-" + randomUUID(),
			turnId: "turn-" + randomUUID(),
			evidence: true
		});
		await loomyApplyClientMark(headers, { body, session: credential.session });
		const response = await fetch(`${LOOMY_API_BASE}/chat/completions`, {
			method: "POST",
			headers,
			body,
			...signal === void 0 ? {} : { signal }
		});
		loomyObserveServerDate(response);
		if (response.status === 429) {
			const raw = (await response.text()).slice(0, 300);
			const delay = loomyNoteBusy(credential, cooldownModel, response);
			throw loomyBusyError(delay, raw);
		}
		if (response.status === 402) {
			const raw = (await response.text()).slice(0, 300);
			throw loomyCreditError(raw);
		}
		// Do NOT reset the streak here. An HTTP 200 JSON envelope (below) is a
		// failed call too; only a returned SSE stream counts as success.
		if (!response.ok) {
			const raw = (await response.text()).slice(0, 400);
			const error = new Error(`Loomy 请求失败（HTTP ${response.status}）：${raw}`);
			error.loomyUpstreamStatus = response.status;
			if (loomyLooksLikeModelUnavailable(response.status, raw)) {
				error.loomyUnavailable = true;
				error.message = `Loomy 模型或能力暂不可用（HTTP ${response.status}）：${raw}`;
			}
			throw error;
		}
		// The gateway reports business failures with HTTP 200 and a JSON envelope:
		// `{"code":"100002","desc":"登录已失效，请重新登录"}`. Piping that to DSH as if
		// it were SSE leaves the caller waiting on a stream that never starts.
		const contentType = String(response.headers.get("content-type") ?? "").toLowerCase();
		if (!contentType.includes("text/event-stream")) {
			const text = await response.text();
			let code = "";
			let desc = "";
			try {
				const envelope = JSON.parse(text);
				code = typeof envelope?.code === "string" ? envelope.code : "";
				desc = typeof envelope?.desc === "string" ? envelope.desc : "";
			} catch {}
			if (code === "100005" || /rate[_ -]?limit|限流|请求频繁|过于频繁|服务(?:当前)?繁忙|当前繁忙|请稍候/i.test(desc)) {
				const delay = loomyNoteBusy(credential, cooldownModel, response);
				throw loomyBusyError(delay, (desc || text.slice(0, 300)));
			}
			const rejected = new Error(`Loomy request rejected (${code || response.status}): ${desc || text.slice(0, 300)}`);
			rejected.loomyUpstreamStatus = response.status;
			if (loomyLooksLikeModelUnavailable(response.status, desc || text)) { rejected.loomyUnavailable = true; rejected.message = `Loomy 模型或能力暂不可用（${code || response.status}）：${desc || text.slice(0, 300)}`; }
			throw rejected;
		}
		loomyNoteChatSuccess(credential, cooldownModel);
		return response;
	}
	/**
	* The account's live points ledger.
	*
	* This is the documented endpoint behind Loomy's own points display, and it
	* is the only *live* figure available: the desktop app's local cache can be
	* days old. `availableBalance` is what a request may actually spend —
	* permanent balance plus the daily grant — while the card shows the two
	* parts separately.
	*/
	async points(credential, signal) {
		const response = await fetch(`${LOOMY_API_BASE}/points/records?pageNo=1&pageSize=1&recordType=all`, {
			headers: { token: credential.session, "X-Loomy-Client": loomyClientIdentity() },
			signal: signal ?? AbortSignal.timeout(LOOMY_READ_TIMEOUT_MS)
		});
		loomyObserveServerDate(response);
		if (!response.ok) throw new Error(`Loomy points failed (HTTP ${response.status})`);
		const text = await response.text();
		let parsed;
		try {
			parsed = JSON.parse(text);
		} catch {
			throw new Error("Loomy points returned a non-JSON body");
		}
		if (typeof parsed !== "object" || parsed === null) throw new Error("Loomy points returned an unexpected body");
		const body = parsed;
		const code = typeof body.code === "string" ? body.code : "";
		if (code !== "" && code !== "000000") {
			const desc = typeof body.desc === "string" && body.desc !== "" ? body.desc : code;
			throw new Error(`Loomy points: ${desc} (${code})`);
		}
		const data = body.data;
		if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("Loomy points carried no data");
		const record = data;
		const number = (value) => {
			const parsed = Number(value);
			return Number.isFinite(parsed) ? parsed : void 0;
		};
		const permanent = number(record.balance);
		const daily = number(record.dailyBalance);
		if (permanent === void 0 && daily === void 0) throw new Error("Loomy points carried no figures");
		return {
			permanent: permanent ?? 0,
			daily: daily ?? 0,
			...number(record.availableBalance) === void 0 ? {} : { available: number(record.availableBalance) }
		};
	}
};
/** Preserve tool calls; add the options Loomy sends for agent conversations. */
function prepareLoomyBody(source) {
	try {
		const value = JSON.parse(source);
		if (typeof value !== "object" || value === null || Array.isArray(value)) return source;
		const body = value;
		body.stream = true;
		// Official desktop shape: OpenAI's max_completion_tokens/store/stream_options are not sent by Loomy. Normalize before the shim forwards the body.
		if (body.max_completion_tokens !== void 0) {
			if (body.max_tokens === void 0 || body.max_tokens === null) body.max_tokens = body.max_completion_tokens;
			delete body.max_completion_tokens;
		}
		delete body.store;
		delete body.stream_options;
		delete body.reasoningEffort;
		// Loomy sends `reasoning_effort` only: the desktop client passes reasoningEffort
		// as an AI-SDK provider option, which the SDK serializes as the snake_case
		// field. A duplicate camelCase key is a field the real client never sends.
		if (Array.isArray(body.messages)) {
			// Buddy2api 2026-11-12: standalone thinking-only assistant messages
			// (content empty, tool_calls none, reasoning_content present) make the
			// DashScope/Qwen upstream disconnect or 400 -- especially after history
			// trimming. Drop only those; keep reasoning on real answers/tool calls.
			body.messages = body.messages.filter((item) => !(item !== null && typeof item === "object" && item.role === "assistant" && item.reasoning_content && !item.content && !item.tool_calls && !item.function_call && !item.refusal));
			for (const item of body.messages) if (typeof item === "object" && item !== null && item.role === "developer") item.role = "system";
		}
		return JSON.stringify(body);
	} catch {
		return source;
	}
}
//#endregion
//#region src/catalog.ts
/** Discover the models Loomy currently offers, with the rates it bills them at. */
/**
* Last resort when neither the API nor Loomy's own config can be read.
*
* A snapshot of Loomy's text models, so an offline start still yields a usable
* provider instead of an empty one.
*/
const FALLBACK = [
	{
		id: "deepseek-v4-flash-0731",
		name: "DeepSeek V4 Flash 0731",
		contextWindow: 1048576,
		maxTokens: 384e3,
		supportsImages: false,
		reasoning: true
	},
	{
		id: "mimo-v2.5",
		name: "MiMo V2.5",
		contextWindow: 1048576,
		maxTokens: 131072,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "MiniMax-M3",
		name: "MiniMax M3",
		contextWindow: 1048576,
		maxTokens: 512e3,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "Kimi-k2.6",
		name: "Kimi k2.6",
		contextWindow: 262144,
		maxTokens: 65536,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "qwen-3.8-max",
		name: "Qwen 3.8 Max",
		contextWindow: 1e6,
		maxTokens: 65536,
		supportsImages: false,
		reasoning: true
	},
	{
		id: "GLM-5.3-Flash",
		name: "GLM 5.3 Flash",
		contextWindow: 1048576,
		maxTokens: 131072,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "qwen3.8-flash",
		name: "Qwen 3.8 Flash",
		contextWindow: 1e6,
		maxTokens: 131072,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "DeepSeek-V4-Pro-0813",
		name: "DeepSeek V4 Pro 0813",
		contextWindow: 1e6,
		maxTokens: 393216,
		supportsImages: false,
		reasoning: true
	},
	{
		id: "spark-x",
		name: "Spark X2.5",
		contextWindow: 1048576,
		maxTokens: 65536,
		supportsImages: false,
		reasoning: true
	},
	{
		id: "doubao-seed-2.0-mini",
		name: "Doubao Seed 2.0 mini",
		contextWindow: 262144,
		maxTokens: 131072,
		supportsImages: true,
		reasoning: true
	},
	{
		id: "qwen3.5-flash",
		name: "Qwen3.5 Flash",
		contextWindow: 1e6,
		maxTokens: 65536,
		supportsImages: true,
		reasoning: true
	}
];
/** A positive number, or `undefined` when the source does not carry one. */
function positiveOrUndefined(value) {
	return typeof value === "number" && value > 0 ? value : void 0;
}
/**
* Loomy prints the billing rate inside the model name — `…（x3.0）`,
* `…(x12.0)` — and flags giveaways there too, as `…（限时免费）`.
*/
const RATE_TAG = /[（(]\s*x\s*([0-9]+(?:\.[0-9]+)?)\s*[）)]/iu;
const PROMO_TAG = /[（(]([^（）()]*免费[^（）()]*)[）)]/u;
function rateOf(name) {
	const match = RATE_TAG.exec(name);
	if (match?.[1] === void 0) return void 0;
	const value = Number(match[1]);
	return Number.isFinite(value) ? value : void 0;
}
function promoOf(name) {
	return PROMO_TAG.exec(name)?.[1]?.trim();
}
/** Read a model entry out of Loomy's `/v1/models` list. */
function fromApiEntry(entry) {
	const id = typeof entry.id === "string" ? entry.id.trim() : "";
	if (id === "") return void 0;
	const name = typeof entry.name === "string" && entry.name.trim() !== "" ? entry.name.trim() : id;
	const capabilities = typeof entry.capabilities === "object" && entry.capabilities !== null && !Array.isArray(entry.capabilities) ? entry.capabilities : {};
	const arrayOf = (value) => Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
	const input = arrayOf(capabilities.input_modalities);
	const output = arrayOf(capabilities.output_modalities);
	const image = entry.type === "image" || output.length > 0 && !output.includes("text");
	return {
		id,
		name,
		contextWindow: positiveOrUndefined(entry.context_length),
		maxTokens: positiveOrUndefined(entry.max_output_tokens),
		supportsImages: input.includes("image"),
		reasoning: capabilities.reasoning === true,
		...arrayOf(entry.reasoning_efforts).length === 0 ? {} : { reasoningEfforts: arrayOf(entry.reasoning_efforts) },
		...typeof entry.default_reasoning_effort === "string" && entry.default_reasoning_effort !== "" ? { defaultReasoningEffort: entry.default_reasoning_effort } : {},
		...image ? { image: true } : {},
		...(() => {
			const officialRate = typeof entry.display_multiplier === "number" && Number.isFinite(entry.display_multiplier) && entry.display_multiplier >= 0 ? entry.display_multiplier : void 0;
			const rate = officialRate === void 0 ? rateOf(name) : officialRate;
			return rate === void 0 ? {} : { rate };
		})(),
		...Array.isArray(entry.tags) ? {
			tags: entry.tags.filter((tag) => tag !== null && typeof tag === "object" && typeof tag.label === "string" && tag.label.trim() !== "").slice(0, 8).map((tag) => ({ label: tag.label.trim().slice(0, 80), ...typeof tag.color === "string" && tag.color !== "" ? { color: tag.color.slice(0, 24) } : {} }))
		} : {},
		...typeof entry.is_free === "boolean" ? { isFree: entry.is_free } : {},
		...entry.token_pricing !== null && typeof entry.token_pricing === "object" ? { tokenPricing: { ...typeof entry.token_pricing.input_points_per_million_tokens === "number" ? { input: entry.token_pricing.input_points_per_million_tokens } : {}, ...typeof entry.token_pricing.output_points_per_million_tokens === "number" ? { output: entry.token_pricing.output_points_per_million_tokens } : {}, ...typeof entry.token_pricing.cached_input_points_per_million_tokens === "number" ? { cachedInput: entry.token_pricing.cached_input_points_per_million_tokens } : {}, ...typeof entry.token_pricing.rounding === "string" ? { rounding: entry.token_pricing.rounding } : {} } } : {},
		...promoOf(name) === void 0 ? {} : { promo: promoOf(name) }
	};
}
/** Parse Loomy's `/v1/models` response; every entry that has an id survives. */
function parseLoomyApiModels(text) {
	try {
		const document = JSON.parse(text);
		if (typeof document !== "object" || document === null) return [];
		const data = document.data;
		if (!Array.isArray(data)) return [];
		const models = [];
		for (const entry of data) {
			if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
			const model = fromApiEntry(entry);
			if (model !== void 0) models.push(model);
		}
		return models;
	} catch {
		return [];
	}
}
/** Parse Loomy's generated OpenCode config, the source the macOS build writes. */
function parseLoomyModels(text) {
	try {
		const document = JSON.parse(text);
		if (typeof document !== "object" || document === null || Array.isArray(document)) return [];
		const provider = document.provider;
		if (typeof provider !== "object" || provider === null || Array.isArray(provider)) return [];
		const imodel = provider.imodel;
		if (typeof imodel !== "object" || imodel === null || Array.isArray(imodel)) return [];
		const models = imodel.models;
		if (typeof models !== "object" || models === null || Array.isArray(models)) return [];
		const result = [];
		for (const [id, value] of Object.entries(models)) {
			if (typeof value !== "object" || value === null || Array.isArray(value)) continue;
			const model = value;
			const modalities = model.modalities;
			const input = Array.isArray(modalities?.input) ? modalities.input : [];
			const output = Array.isArray(modalities?.output) ? modalities.output : ["text"];
			const name = typeof model.name === "string" && model.name.trim() !== "" ? model.name : id;
			const limit = model.limit;
			result.push({
				id,
				name,
				contextWindow: positiveOrUndefined(limit?.context),
				maxTokens: positiveOrUndefined(limit?.output),
				supportsImages: input.includes("image"),
				reasoning: model.reasoning === true || typeof model.variants === "object",
				...!output.includes("text") ? { image: true } : {},
				...rateOf(name) === void 0 ? {} : { rate: rateOf(name) },
				...promoOf(name) === void 0 ? {} : { promo: promoOf(name) }
			});
		}
		return result;
	} catch {
		return [];
	}
}
/**
* The account's model list.
*
* Loomy's `/v1/models` is authoritative and carries the rates, so it is the
* preferred source; the generated OpenCode config is the fallback for builds
* or sessions where the API cannot be reached.
*/
var LoomyCatalog = class {
	served = FALLBACK;
	discovered = FALLBACK;
	blocked = [];
	/** Models DSH can actually call: text models the user has not disabled. */
	current() {
		return this.served;
	}
	/** Everything Loomy lists, image generators included, for the card to show. */
	all() {
		return this.discovered;
	}
	/** The ids the user switched off, as the profile stored them. */
	blockedIds() {
		return this.blocked;
	}
	/** Whether the user switched this model off in the plugin's own settings. */
	isBlocked(id) {
		return this.blocked.includes(id);
	}
	/**
	* Apply the user's disabled-model list.
	*
	* The filter runs over whatever the catalog holds, so it survives a refresh:
	* `accept()` recomputes the served list from the same set. Disabling every
	* model legitimately leaves nothing served — the provider then offers no
	* models, which is what the switch means.
	*/
	setBlocked(ids) {
		this.blocked = [...ids];
		this.recompute();
	}
	recompute() {
		this.served = this.discovered.filter((model) => model.image !== true && model.id !== "auto" && model.contextWindow !== void 0 && model.maxTokens !== void 0 && !this.blocked.includes(model.id));
	}
	accept(models) {
		if (models.length === 0) return;
		this.discovered = models;
		this.recompute();
	}
	async refreshFromApi(credential, signal) {
		this.accept(parseLoomyApiModels(await new LoomyUpstreamClient().models(credential, signal)));
	}
	async refreshFromFile(configFile) {
		const path = configFile ?? process.env["LOOMY_CONFIG_FILE"] ?? defaultLoomyConfigPath();
		this.accept(parseLoomyModels(await readFile(path, "utf8")));
	}
};
//#endregion
//#region src/entry-id.ts
/**
* Identity shared by the host and browser halves.
*
* `LOOMY_ENTRY_ID` is the cordis patch entry id in `cordis.patch.yml`, which
* also becomes the settings namespace in DSH 0.2.1. The browser half keys the
* provider card and the row configuration page by it, so changing the patch id
* without changing this constant silently unhooks both.
*/
/** Package name, used as the bundle key on the Plugins page. */
const LOOMY_PACKAGE = "dsh-loomy-connect";
/** Profile entry id declared by `cordis.patch.yml`. */
const LOOMY_ENTRY_ID = "llm-loomy";
/** LLM provider route registered with `ctx.llm`. */
const LOOMY_PROVIDER = "loomy";
//#endregion
//#region src/adapter.ts
const inertAuth = {
	credentials: {
		async read() {},
		async list() {
			return [];
		},
		async modify() {
			throw new Error("Loomy credentials are managed by the Loomy desktop app");
		},
		async delete() {}
	},
	authContext: {
		async env() {},
		async fileExists() {
			return false;
		}
	}
};
const noCost = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0
};
/**
* Translate the gateway's `reasoning_efforts` into pi-ai's thinking-level map.
*
* The gateway advertises `none|low|medium|high|xhigh`; the shipped plugin
* pinned everything above `high` to null, hiding the top tier DSH can send.
* Levels the gateway does not list stay null so the picker never offers one
* the upstream would reject.
*/
function loomyThinkingLevels(model) {
	const offered = Array.isArray(model.reasoningEfforts) && model.reasoningEfforts.length > 0 ? model.reasoningEfforts : ["low", "medium", "high"];
	const has = (level) => offered.includes(level);
	const map = {
		off: offered.includes("none") ? "none" : null,
		minimal: has("minimal") ? "minimal" : null,
		low: has("low") ? "low" : null,
		medium: has("medium") ? "medium" : null,
		high: has("high") ? "high" : null,
		xhigh: has("xhigh") ? "xhigh" : null,
		max: has("max") ? "max" : null
	};
	if (!offered.some((level) => level !== "none" && typeof map[level] === "string")) return {
		off: null,
		low: "low",
		medium: "medium",
		high: "high",
		xhigh: null,
		max: null
	};
	return map;
}
function loomyDisplayName(model) {
	const base = String(model.name).replace(/\s*[（(]\s*[x×]\s*\d+(?:\.\d+)?\s*[）)]\s*$/u, "").trim() || model.id;
	return typeof model.rate === "number" ? `${base} · x${model.rate.toFixed(2)}` : base;
}
function loomyTagBadge(model) {
	const tag = Array.isArray(model.tags) ? model.tags.find((item) => typeof item.label === "string" && item.label !== "") : void 0;
	if (tag === void 0) {
		if (typeof model.promo === "string" && model.promo !== "") return { text: model.promo, tone: "success" };
		return void 0;
	}
	const color = String(tag.color ?? "").toLowerCase();
	const tone = /green|success|teal/.test(color) ? "success" : /orange|yellow|red|amber/.test(color) ? "warning" : /blue|info|cyan|purple|violet/.test(color) ? "info" : "neutral";
	return { text: tag.label, tone };
}
function modelFields(model, baseUrl) {
	return {
		id: model.id,
		name: loomyDisplayName(model),
		provider: LOOMY_PROVIDER,
		api: "openai-completions",
		baseUrl,
		input: model.supportsImages ? ["text", "image"] : ["text"],
		reasoning: model.reasoning,
		...model.reasoning ? { thinkingLevelMap: loomyThinkingLevels(model) } : {},
		contextWindow: model.contextWindow ?? 128e3,
		maxTokens: model.maxTokens ?? 16384,
		cost: noCost
	};
}
function createLoomyAdapter(catalog, shim, services) {
	const models = () => catalog.current().map((model) => modelFields(model, `${shim.baseUrl()}/v1`));
	const provider = {
		...createProvider({
			id: LOOMY_PROVIDER,
			name: "Loomy",
			models: models(),
			api: openAICompletionsApi(),
			auth: { apiKey: {
				name: "Loomy desktop session (loopback gateway)",
				/**
				* pi-ai hands the request-level override the adapter supplies through
				* `resolveApiKey` back here as `credential.key`, and treats an
				* `undefined` return as "this provider is not configured" — the stream
				* then ends in a PI_AI_ERROR without ever reaching the gateway.
				*
				* The value consumed here is the gateway's per-process secret, never
				* the Loomy session token: the gateway resolves that from disk itself,
				* once per request.
				*/
				resolve({ credential }) {
					const apiKey = credential?.key ?? shim.token();
					return Promise.resolve({
						auth: { apiKey },
						source: "Loomy desktop session"
					});
				}
			} }
		}),
		getModels: models
	};
	const profile = {
		provider: LOOMY_PROVIDER,
		displayName: "Loomy",
		streamIdleTimeoutMs: 12e5,
		retryPolicy: resolveRetryPolicy({
			mode: "normal",
			maxRetries: 2,
			retryableCodes: ["EMPTY_RESPONSE", "SERVER", "TIMEOUT", "TRANSPORT"],
			backoff: { initialDelayMs: 3e3, maxDelayMs: 3e4, jitterRatio: 0.3 }
		}, "dsh-loomy-connect retryPolicy"),
		configuredMaxTokens: /* @__PURE__ */ new Map(),
		modelErrors: /* @__PURE__ */ new Map(),
		maxRequestImageBytes: 20971520,
		requestImageBudgetCount: 20,
		maxRequestImages: 50,
		imageOffloadCountQuantum: 10,
		requestImagePixelBudget: 4194304,
		maxImageBytes: 1048576,
		piProvider: provider
	};
	let profiles = /* @__PURE__ */ new Map([[LOOMY_PROVIDER, profile]]);
	return {
		adapter: (() => {
			const adapter = new PiAiAdapter({
				profiles: () => profiles,
				auth: inertAuth,
				resolveApiKey: async () => shim.token(),
				prepareHeaders: (request, headers) => {
					if (typeof request?.sessionId === "string" && request.sessionId !== "") headers.set("ChatId", loomyChatIdFromSession(request.sessionId));
					return headers;
				},
				resolveAttachments: () => services.attachments(),
				resolveImageAccess: (attachments, ref) => resolveImageAttachmentAccess(attachments, (hostPath) => services.processPathFromHostPath?.(hostPath), ref)
			});
			// DSH only keeps `badge` from listModels(); resolveModel() drops it. Attach the
			// official tag as a selector chip there (same seam WorkBuddy uses).
			// DSH's pi-ai layer already turned the loopback error response into a
			// finish failure. For Loomy's local busy/credit notices, emit a clean
			// non-retryable UNKNOWN failure (no nested status) so neither DSH's
			// RATE_LIMIT retries nor dsh-harden's 502/SERVER fallback retries fire.
			const originalStreamWithSnapshot = adapter.streamWithSnapshot.bind(adapter);
			adapter.streamWithSnapshot = async function* (options, snapshot) {
				for await (const chunk of originalStreamWithSnapshot(options, snapshot)) {
					if (chunk?.type === "finish" && chunk.reason?.kind === "error") {
						const mapped = loomyLocalFailure(chunk.reason.failure);
						if (mapped !== chunk.reason.failure) {
							yield { ...chunk, reason: { ...chunk.reason, failure: mapped } };
							continue;
						}
					}
					yield chunk;
				}
			};
			const listModels = adapter.listModels.bind(adapter);
			adapter.listModels = async (provider) => {
				const models = await listModels(provider);
				if (provider !== LOOMY_PROVIDER) return models;
				const byId = new Map(catalog.all().map((item) => [item.id, item]));
				return models.map((item) => {
					const info = byId.get(item.id);
					const badge = info === void 0 ? void 0 : loomyTagBadge(info);
					return badge === void 0 ? item : { ...item, badge };
				});
			};
			return adapter;
		})(),
		invalidate() {
			profiles = /* @__PURE__ */ new Map([[LOOMY_PROVIDER, profile]]);
		}
	};
}
//#endregion
//#region src/loopback.ts
/**
* Shared loopback gates for the plugin's local HTTP surfaces: the credential
* shim and the same-origin web-status route. Both are only ever meant to be
* addressed through the machine's loopback interface.
*
* @module dsh-loomy-connect/loopback
*/
/**
* A `Host` header value names loopback. A DNS-rebinding page (an attacker
* domain re-resolved to 127.0.0.1) still sends its own domain in `Host`, so
* this check drops those before any routing happens.
*/
function loopbackHost(value) {
	if (value === void 0) return false;
	const bare = value.trim().toLowerCase().replace(/^\[|\]$/gu, "").replace(/:\d+$/u, "");
	return bare === "127.0.0.1" || bare === "localhost" || bare === "::1";
}
/**
* A browser-sent `Origin` must be loopback. Non-browser clients (the OpenAI
* client pi-ai drives) send no `Origin` at all and pass.
*/
function loopbackOrigin(value) {
	if (value === void 0 || value.trim() === "") return true;
	try {
		const url = new URL(value);
		return loopbackHost(url.host) && (url.protocol === "http:" || url.protocol === "https:");
	} catch {
		return false;
	}
}
//#endregion
//#region src/shim.ts
/** A credential-protected loopback gateway; DSH never receives Loomy's session token. */
/** Resolve a possibly-dynamic auth-file location at call time. */
function resolveAuthFile(value) {
	return typeof value === "function" ? value() : value;
}
const REQUEST_BODY_LIMIT = 64 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 1200 * 1e3;
function json$2(res, status, value) {
	const body = JSON.stringify(value);
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Content-Length": Buffer.byteLength(body)
	});
	res.end(body);
}
function authorized(req, secret) {
	const bearer = /^Bearer\s+(.+)$/iu.exec(req.headers.authorization ?? "")?.[1];
	if (bearer === void 0) return false;
	const a = Buffer.from(bearer);
	const b = Buffer.from(secret);
	return a.length === b.length && timingSafeEqual(a, b);
}
function isJson(req) {
	const type = req.headers["content-type"];
	return typeof type === "string" && type.trim().toLowerCase().startsWith("application/json");
}
async function readBody$1(req) {
	const chunks = [];
	let length = 0;
	for await (const chunk of req) {
		const buffer = Buffer.from(chunk);
		length += buffer.length;
		if (length > REQUEST_BODY_LIMIT) throw new Error("request body too large");
		chunks.push(buffer);
	}
	return Buffer.concat(chunks).toString("utf8");
}
/**
* The gateway caps concurrent inference slots and answers 429 past the cap.
* Loomy's own client guards this itself: `electron/lib/global-stream-limiter.js`
* keeps one shared counter with `maxConcurrent = 5`, queues FIFO instead of
* rejecting, and makes `release` idempotent. This mirrors that contract.
*/
/**
* The gateway caps concurrent inference slots and answers 429 past the cap.
*
* 0.9.39's client had a shared limiter with maxConcurrent = 5 (this plugin
* mirrored it). 2.0.2's app.asar no longer contains that limiter; the only
* related default left is the generic model-proxy `maxConcurrent = 2`.
* Five equal to the hard ceiling is not a target: after the 1017-model
* rate-limit report we run the gate at 2 by default and allow an override.
*/
const LOOMY_MAX_CONCURRENT_STREAMS = (() => {
	const raw = Number(process.env["LOOMY_MAX_CONCURRENT_STREAMS"] ?? "");
	return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 2;
})();
var LoomyStreamLimiter = class {
	constructor(maxConcurrent = LOOMY_MAX_CONCURRENT_STREAMS) {
		this.maxConcurrent = Math.max(1, Number(maxConcurrent) || 1);
		this.active = 0;
		this.waiters = [];
	}
	async acquire() {
		if (this.active < this.maxConcurrent) {
			this.active += 1;
			return this.releaser();
		}
		await new Promise((resolve) => {
			this.waiters.push(resolve);
		});
		this.active += 1;
		return this.releaser();
	}
	releaser() {
		let released = false;
		return () => {
			if (released) return;
			released = true;
			this.active = Math.max(0, this.active - 1);
			const next = this.waiters.shift();
			if (next) next();
		};
	}
};
function createLoomyShim(options) {
	const secret = randomBytes(32).toString("base64url");
	const client = new LoomyUpstreamClient();
	const limiters = /* @__PURE__ */ new Map();
	const limiterFor = (credential) => {
		const key = String(credential?.userId || credential?.maskedPhone || credential?.source || "default");
		let bucket = limiters.get(key);
		if (bucket === void 0) { bucket = new LoomyStreamLimiter(LOOMY_MAX_CONCURRENT_STREAMS); limiters.set(key, bucket); }
		return bucket;
	};
	const server = createServer((req, res) => {
		handle(req, res);
	});
	const ready = new Promise((resolve, reject) => {
		server.once("listening", resolve);
		server.once("error", reject);
	});
	server.listen(0, "127.0.0.1");
	const baseUrl = () => {
		const address = server.address();
		if (address === null || typeof address === "string") throw new Error("Loomy gateway is not listening");
		return `http://127.0.0.1:${address.port}`;
	};
	async function handle(req, res) {
		if (!loopbackHost(req.headers.host)) return json$2(res, 403, { error: { message: "loopback host required" } });
		if (!loopbackOrigin(req.headers.origin)) return json$2(res, 403, { error: { message: "loopback origin required" } });
		if (!authorized(req, secret)) return json$2(res, 401, { error: { message: "invalid gateway credential" } });
		const url = req.url ?? "/";
		if (req.method === "GET" && url.startsWith("/healthz")) return json$2(res, 200, { ok: true });
		if (req.method === "GET" && url.startsWith("/v1/models")) return json$2(res, 200, {
			object: "list",
			data: options.catalog.current().map((model) => ({
				id: model.id,
				object: "model",
				created: 0,
				owned_by: "loomy"
			}))
		});
		if (req.method !== "POST" || !url.startsWith("/v1/chat/completions")) return json$2(res, 404, { error: { message: "not found" } });
		if (!isJson(req)) return json$2(res, 415, { error: { message: "Content-Type must be application/json" } });
		const controller = new AbortController();
		res.on("close", () => {
			if (!res.writableEnded) controller.abort();
		});
		const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
		let releaseSlot;
		let lastAttemptedCredential;
		let creditNotifiedCredential;
		const releaseCurrent = () => { if (releaseSlot !== void 0) { const release = releaseSlot; releaseSlot = void 0; release(); } };
		res.on("close", releaseCurrent);
		try {
			const body = prepareLoomyBody(await readBody$1(req));
			const chatIdHeader = typeof req.headers["chatid"] === "string" ? req.headers["chatid"] : "";
			const chatIdOverride = /^chat-[0-9a-f-]{36}$/i.test(chatIdHeader) ? chatIdHeader : void 0;
			let credential = options.credential === void 0 ? await readLoomyCredential(resolveAuthFile(options.authFile)) : await options.credential();
			const cooldownModel = loomyBodyModel(body);
			const primaryCredential = credential;
			let usedAutoFallback = false;
			// One-shot user-authorized failover after a classified failure on this
			// account (or while its account+model is cooling), never random rotation.
			const tryAlternate = async (from, reason) => {
				if (usedAutoFallback || options.autoFailover === false || typeof options.alternateCredential !== "function") return void 0;
				let alternative;
				try { alternative = await options.alternateCredential(from, cooldownModel); } catch (error) { options.logger?.warn("dsh-loomy-connect: failed to inspect pooled accounts for failover", error); return void 0; }
				if (alternative === void 0 || alternative === null) return void 0;
				usedAutoFallback = true;
				options.logger?.warn("dsh-loomy-connect: " + reason + "; trying pooled account " + (alternative.maskedPhone ?? alternative.accountId ?? "backup") + " once");
				return alternative;
			};
			// Account A and its fallback B have separate FIFO buckets. Only one slot
			// is held at a time; a primary 429 releases A's slot before B is queued.
			for (let round = 0; round < 3; round++) {
				const coolingBeforeSlot = loomyCooldownRemainingMs(credential, cooldownModel);
				if (coolingBeforeSlot > 0) {
					const alternative = await tryAlternate(credential, "primary account is cooling for this model");
					if (alternative === void 0) {
						json$2(res, 400, { error: { code: "loomy_cooldown", message: loomyBusyError(coolingBeforeSlot).message } });
						return;
					}
					credential = alternative;
					continue;
				}
				releaseSlot = await limiterFor(credential).acquire();
				// Another in-flight request may have hit 429 while this one queued.
				const coolingAfterSlot = loomyCooldownRemainingMs(credential, cooldownModel);
				if (coolingAfterSlot > 0) {
					releaseCurrent();
					const alternative = await tryAlternate(credential, "account started cooling while queued");
					if (alternative === void 0) {
						json$2(res, 400, { error: { code: "loomy_cooldown", message: loomyBusyError(coolingAfterSlot).message } });
						return;
					}
					credential = alternative;
					continue;
				}
				break;
			}
			let response;
			let lastError;
			// Within one account, an auth-shaped failure first tries the remaining
			// credential sources (workspace → stored account → desktop). Once those
			// are exhausted, any classified failure below may use ONE other pooled
			// account. The backup gets one attempt and is never retried or rotated.
			for (let attempt = 0; attempt < 3; attempt++) {
				lastAttemptedCredential = credential;
				try {
					response = await client.chatStream(credential, body, signal, chatIdOverride);
					lastError = void 0;
					break;
				} catch (error) {
					lastError = error;
					const raw = String(error?.message ?? error);
					const kind = error?.loomyBusy === true ? "busy" : error?.loomyCreditExhausted === true ? "credit" : error?.loomyUnavailable === true ? "model-unavailable" : /HTTP 401|HTTP 403|100002/u.test(raw) ? "auth" : "";
					if (kind === "") break;
					if (kind === "auth" && !usedAutoFallback) {
						if (credential.source === "workspace") {
							loomyModelSessionMarkRejected(credential.session);
							options.logger?.warn("dsh-loomy-connect: workspace model-session rejected, trying the next credential");
							const next = await options.credential?.();
							if (next !== void 0 && next.session !== credential.session) {
								credential = next;
								lastAttemptedCredential = credential;
								continue;
							}
						} else if (credential.source === "account") {
							const desktop = await readLoomyCredential(resolveAuthFile(options.authFile));
							options.logger?.warn("dsh-loomy-connect: account session rejected, falling back to the Loomy desktop session");
							if (desktop.session !== credential.session) {
								credential = { session: desktop.session, userId: desktop.userId, source: "desktop" };
								lastAttemptedCredential = credential;
								continue;
							}
						}
					}
					if (usedAutoFallback) break;
					// A credit failure is real for this pooled account even if the next
					// account succeeds. Record it before switching so it stays blocked.
					if (kind === "credit" && creditNotifiedCredential !== credential) {
						creditNotifiedCredential = credential;
						if (typeof options.onCreditExhausted === "function") {
							try { await options.onCreditExhausted(credential); } catch {}
						}
					}
					releaseCurrent();
					const label = kind === "busy" ? "upstream is busy (HTTP 429)" : kind === "credit" ? "account has insufficient credits (HTTP 402)" : kind === "auth" ? "authentication failed on this account" : "model or capability is unavailable on this account";
					const alternative = await tryAlternate(credential, label);
					if (alternative === void 0) break;
					credential = alternative;
					lastAttemptedCredential = credential;
					let remaining = loomyCooldownRemainingMs(credential, cooldownModel);
					if (remaining > 0) { lastError = loomyBusyError(remaining); break; }
					releaseSlot = await limiterFor(credential).acquire();
					remaining = loomyCooldownRemainingMs(credential, cooldownModel);
					if (remaining > 0) { releaseCurrent(); lastError = loomyBusyError(remaining); break; }
					try {
						response = await client.chatStream(credential, body, signal, chatIdOverride);
						lastError = void 0;
					} catch (fallbackError) {
						lastError = fallbackError;
						fallbackError.message += fallbackError?.loomyBusy === true ? " 已自动尝试另一个账号池账号，它也暂时繁忙。" : fallbackError?.loomyCreditExhausted === true ? " 已自动尝试另一个账号池账号，它也积分不足。" : fallbackError?.loomyUnavailable === true ? " 已自动尝试另一个账号池账号，它也无法使用该模型。" : " 已自动尝试另一个账号池账号，仍未成功。";
					}
					break;
				}
			}
			if (lastError !== void 0) throw lastError;
			// The alternate stream is established: make it the active account so the
			// next turn does not start on the still-cooling primary. best-effort.
			if (usedAutoFallback && credential !== primaryCredential && typeof options.onFailover === "function") {
				try { await options.onFailover(credential, primaryCredential); } catch (error) { options.logger?.warn("dsh-loomy-connect: fallback stream works but persisting the active account failed", error); }
			}
			res.writeHead(200, {
				"Content-Type": "text/event-stream",
				"Cache-Control": "no-cache",
				Connection: "keep-alive",
				"X-Accel-Buffering": "no"
			});
			if (response.body === null) {
				res.end("data: [DONE]\n\n");
				return;
			}
			const stream = Readable.fromWeb(response.body);
			stream.on("error", (error) => {
				options.logger?.warn("dsh-loomy-connect: upstream stream failed mid-flight", error);
				// Never synthesize [DONE] for a broken upstream stream: that turns a
				// truncated response into a clean completion. Abort this response so
				// the SSE consumer sees a transport failure and can decide whether retry is safe.
				if (!res.destroyed && !res.writableEnded) res.destroy();
			});
			stream.pipe(res);
		} catch (error) {
			releaseCurrent();
			if (error?.loomyCreditExhausted === true && creditNotifiedCredential !== lastAttemptedCredential && typeof options.onCreditExhausted === "function") {
				try { await options.onCreditExhausted(lastAttemptedCredential); } catch {}
			}
			const localNotice = error?.loomyBusy === true || error?.loomyCreditExhausted === true;
			if (!res.headersSent) json$2(res, localNotice ? 400 : 502, { error: { ...localNotice && error?.loomyBusy === true ? { code: "loomy_cooldown" } : {}, message: String(error?.message ?? error) } });
			else res.end();
		}
	}
	return {
		ready,
		baseUrl,
		token: () => secret,
		close: () => new Promise((resolve, reject) => {
			server.close((error) => error === void 0 ? resolve() : reject(error));
			server.closeAllConnections();
		})
	};
}
//#endregion
//#region src/status-paths.ts
/** Node-free constants and types shared by the Host and browser halves. */
/** Plugin-owned status endpoint consumed by its browser half. */
const LOOMY_STATUS_PATH = "/plugins/dsh-loomy-connect/status";
/** Web sign-in: request a code, submit it, or drop the session. */
const LOOMY_LOGIN_PATH = "/plugins/dsh-loomy-connect/login";
		/** device-evidence status / interactive authorization. */
		const LOOMY_DEVICE_EVIDENCE_PATH = "/plugins/dsh-loomy-connect/device-evidence";
//#endregion
//#region src/web-status.ts
function json$1(res, status, body) {
	const payload = JSON.stringify(body);
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Content-Length": Buffer.byteLength(payload)
	});
	res.end(payload);
}
/** Strip anything session-shaped before a message crosses to the browser. */
function safeMessage$1(error) {
	return (error instanceof Error ? error.message : String(error)).replace(/[A-Za-z0-9_-]{24,}/gu, "[redacted]").slice(0, 500);
}
/**
* The request must be addressed to the loopback interface, and a
* browser-attached Origin must be loopback too. The Host check drops
* DNS-rebinding pages (their Host is the attacker's domain, not loopback);
* the card's same-origin fetches carry no Origin and pass on Host alone.
*/
function loopbackRequest$1(req) {
	return loopbackHost(req.headers.host) && loopbackOrigin(req.headers.origin);
}
/**
* Assemble the card's status document.
*
* `force` re-reads everything before answering: the model list is re-pulled and
* the memoized points read is dropped. Without it the answer is assembled from
* whatever the host already holds, which is what the card's polling wants.
*
* Points come from Loomy's own cache, so a missing or unreadable cache
* degrades to `pointsError` rather than failing the whole document.
*/
async function loomyWebStatus(deps, force = false) {
	if (force) await deps.refresh?.();
	let credential;
	try {
		credential = await deps.credential();
	} catch {
		return { status: "signed-out" };
	}
	if (credential === void 0) return { status: "signed-out" };
	const blocked = deps.blockedModels?.() ?? [];
	const models = deps.models?.();
	const source = deps.source?.();
	let accounts;
	try { accounts = await deps.accounts?.(force); } catch {}
	const status = {
		status: "signed-in",
		...accounts === void 0 ? {} : { accounts },
		modelCount: deps.modelCount(),
		...models === void 0 || models.length === 0 ? {} : { models: models.map((model) => model.image === true ? model : {
			...model,
			disabled: blocked.includes(model.id)
		}) },
		...blocked.length === 0 ? {} : { blockedModels: [...blocked] },
		...credential.maskedPhone === void 0 ? {} : { account: credential.maskedPhone },
		...source === void 0 ? {} : { source }
	};
	try {
		const points = await deps.points(force);
		if (points === void 0) return status;
		const figures = {
			permanent: points.permanent,
			daily: points.daily,
			...typeof points.available === "number" ? { available: points.available } : {}
		};
		// Every accounts[] row now has the same shape. The active account uses
		// this fresh main reading, never a leftover non-active cache entry.
		return {
			...status,
			...accounts === void 0 ? {} : { accounts: accounts.map((item) => item.active === true ? { ...item, points: figures } : item) },
			points: {
				...figures,
				...points.updatedAt === void 0 ? {} : { updatedAt: points.updatedAt }
			},
			...deps.pointsLive?.() === true ? { pointsLive: true } : {}
		};
	} catch (error) {
		return {
			...status,
			pointsError: safeMessage$1(error)
		};
	}
}
/** The status route's request handler, extracted so tests can mount it on a bare server. */
function loomyStatusHandler(deps) {
	return async (req, res) => {
		if (req.method !== "GET") {
			json$1(res, 405, { error: "method not allowed" });
			return;
		}
		if (!loopbackRequest$1(req)) {
			json$1(res, 403, { error: "request-not-trusted" });
			return;
		}
		const url = new URL(req.url ?? "/", "http://localhost");
		try {
			json$1(res, 200, await loomyWebStatus(deps, url.searchParams.get("refresh") === "1"));
		} catch (error) {
			json$1(res, 500, { error: safeMessage$1(error) });
		}
	};
}
/** Mount the GET status route on an optional webServer context. */
function registerLoomyStatusRoute(ctx, deps) {
	ctx.effect(() => {
		const dispose = ctx.webServer.register({
			kind: "exact",
			auth: "required",
			path: LOOMY_STATUS_PATH,
			handler: loomyStatusHandler(deps)
		});
		return () => {
			dispose();
		};
	}, "dsh-loomy-connect: Web status route");
}
//#endregion
//#region src/account-auth.ts
/**
* iFlytek account service: sign the plugin in with an SMS code and get the
* session that Loomy's model gateway already accepts.
*
* This is the one credential source that covers every surface at once. The
* desktop app keeps its session in local storage, the web build hands out a
* `loomy_web_session` cookie for `loomy.xunfei.cn` only — but the account
* service's session is what the model gateway at `loomyad.xunfei.cn` actually
* authenticates against, which is where chat and points both live.
*
* Two login paths exist upstream:
*   - SMS: `/login/phone/sendMsgCode` → `/login/phone/checkCode`
*   - password: `/login/account/getPuKey` → `/login/account/byPwd`
*
* Only SMS is used here. The password path needs RSA/PKCS#1 v1.5 encryption of
* the password, and the account has to have a password set in the iFlytek
* account centre first — an extra setup step this plugin cannot walk a user
* through from a settings card.
*
* Every request to the account service is HMAC-SHA1 signed. The key pair below
* ships inside every Loomy client; the doc comment says as much, and the
* protocol reference confirms it is a client constant, not a secret.
*
* @module dsh-loomy-connect/account-auth
*/
/** Where the account service lives. */
const LOOMY_ACCOUNT_BASE = "https://account.xfinfr.com";
/** App id Loomy's clients send in every account-service envelope. */
const LOOMY_ACCOUNT_APPID = "GM3LOOMY";
/**
* The client-shipped signing pair.
*
* Present in every Loomy installation and used only to talk to the account
* service — the model gateway never sees it. Overridable through the
* environment for a build that ships different values.
*/
const LOOMY_ACCOUNT_ACCESS_KEY_ID = process.env.LOOMY_AK_ID ?? "2thryby66wxi53sk";
const LOOMY_ACCOUNT_ACCESS_KEY_SECRET = process.env.LOOMY_AK_SECRET ?? "zsak6eadrbawz683wf5r3m2snrwj868r";
/** How long a session is requested for: 14 days, the service's maximum. */
const LOOMY_SESSION_EXPIRE_SECONDS = 336 * 3600;
/** Raised for a business-level account-service failure. */
var LoomyAccountError = class extends Error {
	/** iFlytek's own code, e.g. `000000` on success. */
	code;
	/** HTTP status, or 0 for a transport failure. */
	status;
	constructor(message, code, status) {
		super(message);
		this.name = "LoomyAccountError";
		this.code = code;
		this.status = status;
	}
};
/** RFC 3986 escaping, including the sub-delims `encodeURIComponent` keeps. */
function escapeSegment(value) {
	return encodeURIComponent(value).replace(/[!'()*]/gu, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
}
/** The envelope every account-service call carries. */
function envelope() {
	return {
		appid: LOOMY_ACCOUNT_APPID,
		modelid: "Web",
		version: "1.0.0",
		devid: "web",
		ua: "Loomy|Desktop|Electron|macOS",
		traceid: randomBytes(16).toString("hex")
	};
}
/**
* Sign one account-service request.
*
* The signed string is nine lines — method, escaped path, escaped query,
* content MD5, content type, date, nonce, signed-header names, and the
* canonicalised `x-*` headers. The last two are empty when no custom headers
* are sent, but they must still be present: the server counts lines.
*/
function accountRequestHeaders(path, body, options = {}) {
	const accessKeyId = options.accessKeyId ?? LOOMY_ACCOUNT_ACCESS_KEY_ID;
	const accessKeySecret = options.accessKeySecret ?? LOOMY_ACCOUNT_ACCESS_KEY_SECRET;
	const date = new Date(options.now ?? Date.now()).toUTCString();
	const nonce = randomUUID();
	const md5 = body === "" ? "" : createHash("md5").update(body, "utf8").digest("base64");
	const stringToSign = [
		"POST",
		`/${path.replace(/^\/+/u, "").split("/").map(escapeSegment).join("/")}`,
		"",
		md5,
		"application/json",
		date,
		nonce,
		"",
		""
	].join("\n");
	const headers = {
		Authorization: `account ${accessKeyId}:${createHmac("sha1", accessKeySecret).update(stringToSign, "utf8").digest("base64")}`,
		Date: date,
		Nonce: nonce,
		"Content-Type": "application/json"
	};
	if (md5 !== "") headers["Content-MD5"] = md5;
	return headers;
}
const defaultFetch = async (url, init) => fetch(url, init);
/** Mask an 11-digit mainland-China phone for display: `176****7973`. */
function maskPhoneNumber(value) {
	if (value.includes("*")) return value;
	if (/^\d{11}$/u.test(value)) return `${value.slice(0, 3)}****${value.slice(7)}`;
	if (value.length <= 4) return value;
	return `${value.slice(0, Math.ceil(value.length / 3))}****${value.slice(-Math.ceil(value.length / 4))}`;
}
/**
* The iFlytek account client: SMS sign-in and the session that comes with it.
*
* Stateless — the caller supplies the session — so the settings card and a
* background refresh can share one instance.
*/
var LoomyAccountClient = class {
	base;
	doFetch;
	constructor(options = {}) {
		this.base = (options.base ?? "https://account.xfinfr.com").replace(/\/+$/u, "");
		this.doFetch = options.fetch ?? defaultFetch;
	}
	/** One signed call, unwrapping iFlytek's `{ code, desc, data }` envelope. */
	async call(path, param, what = "The account service") {
		const body = JSON.stringify(param === void 0 ? { base: envelope() } : {
			base: envelope(),
			param
		});
		let response;
		try {
			response = await this.doFetch(`${this.base}${path}`, {
				method: "POST",
				headers: accountRequestHeaders(path, body),
				body
			});
		} catch (error) {
			throw new LoomyAccountError(`${what} is unreachable: ${error instanceof Error ? error.message : String(error)}`, "NETWORK", 0);
		}
		const text = await response.text();
		let parsed;
		try {
			parsed = JSON.parse(text);
		} catch {
			throw new LoomyAccountError(`${what} returned HTTP ${response.status}`, `HTTP_${response.status}`, response.status);
		}
		if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new LoomyAccountError(`${what} returned an unexpected body`, "INVALID_RESPONSE", response.status);
		const payload = parsed;
		const code = typeof payload.code === "string" ? payload.code : "";
		if (code !== "" && code !== "000000") throw new LoomyAccountError(typeof payload.desc === "string" && payload.desc !== "" ? payload.desc : code, code, response.status);
		if (!response.ok && code === "") throw new LoomyAccountError(`${what} returned HTTP ${response.status}`, `HTTP_${response.status}`, response.status);
		const data = payload.data;
		return typeof data === "object" && data !== null && !Array.isArray(data) ? data : {};
	}
	/** Ask iFlytek to text a sign-in code to `phone`. */
	async sendSmsCode(phone) {
		const data = await this.call("/login/phone/sendMsgCode", {
			ccode: "86",
			phone,
			expire: 300
		}, "Sending the sign-in code");
		const messageId = typeof data.msgid === "string" ? data.msgid : "";
		if (messageId === "") throw new LoomyAccountError("The account service returned no message id", "NO_MESSAGE_ID", 200);
		return {
			messageId,
			expiresIn: 300
		};
	}
	/**
	* Exchange a texted code for a session.
	*
	* `expire` asks the service to keep the session for two weeks; that is also
	* the maximum, and there is no refresh token — an expired session means
	* signing in again.
	*/
	async loginWithSmsCode(phone, code, messageId) {
		const data = await this.call("/login/phone/checkCode", {
			ccode: "86",
			phone,
			mcode: code,
			msgid: messageId,
			expire: LOOMY_SESSION_EXPIRE_SECONDS
		}, "Signing in");
		const session = typeof data.session === "string" ? data.session.trim() : "";
		if (session === "") throw new LoomyAccountError("Sign-in succeeded but returned no session", "NO_SESSION", 200);
		const userId = typeof data.userid === "string" ? data.userid.trim() : "";
		const phoneMasked = typeof data.phone === "string" && data.phone !== "" ? data.phone : maskPhoneNumber(typeof data.cellphone === "string" ? data.cellphone : "");
		return {
			session,
			userId,
			...phoneMasked === "" ? {} : { maskedPhone: maskPhoneNumber(phoneMasked) }
		};
	}
	/**
	* Confirm a session is still live, and read the identity behind it.
	*
	* Used right after sign-in to reject a session the service will not honour,
	* and on startup to decide whether a stored session is still usable.
	*/
	async me(session) {
		const data = await this.call("/userinfo/query/baseInfo", { session }, "Reading the account");
		const userId = typeof data.userid === "string" ? data.userid.trim() : "";
		const raw = typeof data.phone === "string" && data.phone !== "" ? data.phone : typeof data.cellphone === "string" ? data.cellphone : "";
		return {
			session,
			userId,
			...raw === "" ? {} : { maskedPhone: maskPhoneNumber(raw) }
		};
	}
	/** Sign the session out upstream. */
	async logout(session) {
		await this.call("/login/account/logout", { session }, "Signing out");
	}
};
//#endregion
//#region src/login-route.ts
/** Longest body this route accepts; the payloads are a few dozen bytes. */
const MAX_BODY_BYTES = 4096;
function json(res, status, body) {
	const payload = JSON.stringify(body);
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Content-Length": Buffer.byteLength(payload)
	});
	res.end(payload);
}
/** A browser-supplied message must not echo token material back. */
function safeMessage(error) {
	return (error instanceof Error ? error.message : String(error)).replace(/[A-Za-z0-9_-]{24,}/gu, "[redacted]").slice(0, 300);
}
/**
* iFlytek's own error code when there is one, so the card can tell a wrong
* code apart from a wrong phone number without reading Chinese prose.
*/
function errorCodeOf(error) {
	return error instanceof LoomyAccountError ? error.code : void 0;
}
function loopbackRequest(req) {
	return loopbackHost(req.headers.host) && loopbackOrigin(req.headers.origin);
}
/**
* A browser fetch with a JSON body is not a cross-site simple request, so it
* must be declared as JSON here too. That keeps a form post from another page
* out even before the Origin check.
*/
function jsonContentType(req) {
	const value = req.headers["content-type"];
	return typeof value === "string" && value.toLowerCase().startsWith("application/json");
}
/** Read the request body, refusing anything oversized. */
async function readBody(req) {
	const chunks = [];
	let size = 0;
	for await (const chunk of req) {
		const buffer = chunk;
		size += buffer.length;
		if (size > MAX_BODY_BYTES) throw new Error("request body too large");
		chunks.push(buffer);
	}
	return Buffer.concat(chunks).toString("utf8");
}
/** A trimmed string field, or `''`. */
function field(body, name) {
	const value = body[name];
	return typeof value === "string" ? value.trim() : "";
}
/** The sign-in route's request handler, extracted so tests can mount it bare. */
function loomyLoginHandler(deps) {
	return async (req, res) => {
		if (req.method !== "POST") {
			json(res, 405, { error: "method not allowed" });
			return;
		}
		if (!loopbackRequest(req)) {
			json(res, 403, { error: "request-not-trusted" });
			return;
		}
		if (!jsonContentType(req)) {
			json(res, 415, { error: "json-body-required" });
			return;
		}
		let body;
		try {
			const parsed = JSON.parse(await readBody(req));
			if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not an object");
			body = parsed;
		} catch (error) {
			json(res, 400, { error: safeMessage(error) });
			return;
		}
		const action = field(body, "action");
		try {
			if (action === "code") {
				const phone = field(body, "phone");
				if (phone === "") {
					json(res, 400, { error: "phone required" });
					return;
				}
				json(res, 200, {
					ok: true,
					...await deps.requestCode(phone)
				});
				return;
			}
			if (action === "verify") {
				const phone = field(body, "phone");
				const code = field(body, "code");
				const messageId = field(body, "messageId");
				if (phone === "" || code === "" || messageId === "") {
					json(res, 400, { error: "phone, code and messageId are required" });
					return;
				}
				json(res, 200, {
					ok: true,
					...await deps.verifyCode(phone, code, messageId)
				});
				return;
			}
			if (action === "logout") {
				await deps.logout();
				json(res, 200, { ok: true });
				return;
			}
			if (action === "switch") {
				if (typeof deps.switchAccount !== "function") { json(res, 400, { error: "unknown action" }); return; }
				const accountId = field(body, "accountId");
				if (accountId === "") { json(res, 400, { error: "accountId required" }); return; }
				json(res, 200, { ok: true, ...await deps.switchAccount(accountId) });
				return;
			}
			if (action === "remove") {
				if (typeof deps.removeAccount !== "function") { json(res, 400, { error: "unknown action" }); return; }
				const accountId = field(body, "accountId");
				if (accountId === "") { json(res, 400, { error: "accountId required" }); return; }
				json(res, 200, { ok: true, ...await deps.removeAccount(accountId) });
				return;
			}
			json(res, 400, { error: "unknown action" });
		} catch (error) {
			const code = errorCodeOf(error);
			json(res, code === "INVALID_CODE" || code === "CODE_EXPIRED" || code === "PHONE_INVALID" ? 400 : 502, {
				error: safeMessage(error),
				...code === void 0 ? {} : { code }
			});
		}
	};
}
/** Mount the POST sign-in route on an optional webServer context. */
function registerLoomyLoginRoute(ctx, deps) {
	ctx.effect(() => {
		const dispose = ctx.webServer.register({
			kind: "exact",
			auth: "required",
			path: LOOMY_LOGIN_PATH,
			handler: loomyLoginHandler(deps)
		});
		return () => {
			dispose();
		};
	}, "dsh-loomy-connect: Sign-in route");
}
/** 设备凭据（device-evidence）状态 / 交互式授权入口；由插件详情页的按钮调用。 */
function loomyDeviceEvidenceHandler(deps) {
	return async (req, res) => {
		if (!loopbackRequest(req)) { json(res, 403, { error: "request-not-trusted" }); return; }
		if (req.method === "GET") { json(res, 200, loomyDeviceEvidenceInfo()); return; }
		if (req.method !== "POST") { json(res, 405, { error: "method not allowed" }); return; }
		if (!jsonContentType(req)) { json(res, 415, { error: "json-body-required" }); return; }
		let body;
		try {
			const parsed = JSON.parse(await readBody(req));
			if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("not an object");
			body = parsed;
		} catch (error) { json(res, 400, { error: safeMessage(error) }); return; }
		if (field(body, "action") !== "start") { json(res, 400, { error: "unknown action" }); return; }
		try {
			json(res, 200, { ok: true, ...await deps.start() });
		} catch (error) {
			json(res, 502, { error: safeMessage(error) });
		}
	};
}
/** 挂载 device-evidence 状态 / 授权路由。 */
function registerLoomyDeviceEvidenceRoute(ctx, deps) {
	ctx.effect(() => {
		const dispose = ctx.webServer.register({
			kind: "exact",
			auth: "required",
			path: LOOMY_DEVICE_EVIDENCE_PATH,
			handler: loomyDeviceEvidenceHandler(deps)
		});
		return () => { dispose(); };
	}, "dsh-loomy-connect: device-evidence route");
}
//#endregion
//#region src/account-session.ts
/**
* Persist the account session next to the user's other DSH state.
*
* Why a file and not the `credentials` service: that seam is the official home
* for a plugin-held secret, but it only exists in DSH builds that mount
* `@deepseek-ai/dsh-credentials`, and this plugin supports older ones. A file
* keeps the plugin loadable everywhere it claims to run, with no new
* dependency.
*
* The file lives under `$DSH_HOME` (default `~/.dsh`), the directory DSH keeps
* its own profiles in, holds nothing but the session and the account id, and
* is written owner-only where the platform honours a mode.
*
* @module dsh-loomy-connect/account-session
*/
/** Overrides the state directory; a test and a non-standard install use it. */
const LOOMY_STATE_DIR_ENV = "LOOMY_STATE_DIR";
/** DSH's own home, where profiles and sessions already live. */
function dshHome() {
	const configured = process.env.DSH_HOME;
	if (configured !== void 0 && configured.trim() !== "") return configured.trim();
	return join(homedir(), ".dsh");
}
/** Absolute path of the session file. */
function accountSessionPath() {
	const override = process.env[LOOMY_STATE_DIR_ENV];
	if (override !== void 0 && override.trim() !== "") return join(override.trim(), "loomy-account.json");
	return join(dshHome(), "loomy-account.json");
}
/**
* Read the stored session, or `undefined` when none was ever saved.
*
* A corrupt or unreadable file reads as "not signed in" rather than throwing:
* losing the session must degrade to the desktop fallback, never break startup.
*/
async function readAccountSession(path = accountSessionPath()) {
	try {
		const text = await readFile(path, "utf8");
		const value = JSON.parse(text);
		if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
		const record = value;
		const session = typeof record.session === "string" ? record.session.trim() : "";
		if (session === "") return void 0;
		const string = (field) => typeof field === "string" && field.trim() !== "" ? field.trim() : void 0;
		const userId = string(record.userId);
		const maskedPhone = string(record.maskedPhone);
		const savedAt = string(record.savedAt);
		return {
			session,
			...userId === void 0 ? {} : { userId },
			...maskedPhone === void 0 ? {} : { maskedPhone },
			...savedAt === void 0 ? {} : { savedAt }
		};
	} catch {
		return;
	}
}
/**
* Store the session, or delete the file when `session.session` is empty.
*
* Returns `false` when the write failed — a read-only home, a sandbox denial —
* so the caller can tell the user the sign-in lasts only this process instead
* of silently forgetting it on the next restart.
*/
async function writeAccountSession(session, path = accountSessionPath()) {
	try {
		if (session === void 0 || session.session === "") {
			await rm(path, { force: true });
			return true;
		}
		await mkdir(dirname(path), { recursive: true });
		const payload = {
			...session,
			savedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, {
			encoding: "utf8",
			mode: 384
		});
		await chmod(path, 384).catch(() => void 0);
		return true;
	} catch {
		return false;
	}
}
//#region src/account-pool.ts (local multi-account store)
/** Where the multi-account pool lives. Sibling of the legacy single-account file. */
function accountPoolPath(path = accountSessionPath()) {
	return join(dirname(path), "loomy-accounts.json");
}
function accountRecordId(record) {
	const userId = typeof record?.userId === "string" ? record.userId.trim() : "";
	if (userId !== "") return "u:" + userId;
	const masked = typeof record?.maskedPhone === "string" ? record.maskedPhone.trim() : "";
	if (masked !== "") return "p:" + masked;
	return "s:" + createHash("sha256").update(String(record?.session ?? "")).digest("hex").slice(0, 16);
}
/** Clean one pool entry; drops malformed records and keeps a stable id. */
function normalizeAccountRecord(value, fallbackId) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
	const session = typeof value.session === "string" ? value.session.trim() : "";
	if (session === "") return void 0;
	const str = (field) => typeof field === "string" && field.trim() !== "" ? field.trim() : void 0;
	const id = typeof value.id === "string" && value.id !== "" ? value.id : (fallbackId ?? accountRecordId(value));
	return { id, session, ...value.userId !== void 0 && str(value.userId) !== void 0 ? { userId: str(value.userId) } : {}, ...value.maskedPhone !== void 0 && str(value.maskedPhone) !== void 0 ? { maskedPhone: str(value.maskedPhone) } : {}, ...value.savedAt !== void 0 && str(value.savedAt) !== void 0 ? { savedAt: str(value.savedAt) } : {}, ...typeof value.creditBlockedUntil === "number" && Number.isFinite(value.creditBlockedUntil) && value.creditBlockedUntil > 0 ? { creditBlockedUntil: value.creditBlockedUntil } : {} };
}
/** Read the pool, migrating the legacy single-account file on first use. */
async function readAccountPool(path = accountPoolPath()) {
	try {
		const raw = JSON.parse(await readFile(path, "utf8"));
		if (raw !== null && typeof raw === "object" && Array.isArray(raw.accounts)) {
			const seen = new Set();
			const accounts = [];
			for (const value of raw.accounts) { const item = normalizeAccountRecord(value); if (item !== void 0 && !seen.has(item.id)) { seen.add(item.id); accounts.push(item); } }
			let activeId = typeof raw.activeId === "string" ? raw.activeId : "";
			if (accounts.length > 0 && !accounts.some((item) => item.id === activeId)) activeId = accounts[0].id;
			return { version: 1, activeId, accounts };
		}
	} catch {}
	const legacy = await readAccountSession(join(dirname(path), "loomy-account.json"));
	if (legacy !== void 0) {
		const account = normalizeAccountRecord(legacy);
		if (account !== void 0) return { version: 1, activeId: account.id, accounts: [account] };
	}
	return { version: 1, activeId: "", accounts: [] };
}
async function writeAccountPool(pool, path = accountPoolPath()) {
	try {
		await mkdir(dirname(path), { recursive: true });
		const accounts = [];
		for (const value of pool.accounts ?? []) { const item = normalizeAccountRecord(value); if (item !== void 0) accounts.push(item); }
		const payload = { version: 1, activeId: typeof pool.activeId === "string" ? pool.activeId : "", accounts };
		await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, { encoding: "utf8", mode: 384 });
		await chmod(path, 384).catch(() => void 0);
		return true;
	} catch { return false; }
}
//#endregion
//#region src/index.ts
const name = "llm-loomy";
const inject = ["llm"];
/**
* Runtime config schema. cordis resolves a loader entry's config through this
* schema before calling `apply`.
*
* DSH 0.2.x only exposes fields marked `.volatile()` to the settings forms,
* and commits a live edit into the running config reference instead of
* remounting the plugin. The two paths are therefore read through
* {@link readField} on every request rather than copied into a closure.
*/
const Config = Schema.object({
	authFile: Schema.string().description("Loomy desktop auth file (defaults to the app's own location)").volatile(),
	configFile: Schema.string().description("Loomy model configuration file (defaults to the app's own location)").volatile(),
	disabledModels: Schema.array(Schema.string()).description("Model ids to hide from DSH; toggled on the plugin page").default([]).volatile()
});
/**
* Read a config field whether the loader handed us the plain value or the
* volatile reference DSH 0.2.x commits edits into.
*/
function readField(value) {
	if (value === void 0) return void 0;
	return typeof value.get === "function" ? value.get() : value;
}
/** Minimum gap between two forced refreshes; each one costs an upstream call. */
const REFRESH_THROTTLE_MS = 5e3;
/**
* Whether every edited path belongs to the disabled-model switch.
*
* Such an edit changes only which of the already-discovered models the provider
* exposes, so it applies without re-reading Loomy. An empty path list is not
* considered here — the caller filters that out first.
*/
function touchesOnlyDisabled(paths) {
	return paths.every((path) => path[0] === "disabledModels");
}
//#region src/device-evidence-renew.ts
let loomyDeviceEvidenceNextTry = 0;
function loomyDeviceEvidencePath() {
	return (process.env["LOOMY_DEVICE_EVIDENCE_FILE"] ?? "").trim() || join(homedir(), ".dsh", "loomy-device-evidence.json");
}
function readLoomyDeviceEvidenceRecord() {
	try { return JSON.parse(readFileSync(loomyDeviceEvidencePath(), "utf8")); } catch { return void 0; }
}
function writeLoomyDeviceEvidenceRecord(record) {
	writeFileSyncSync(loomyDeviceEvidencePath(), JSON.stringify(record), "utf8");
}
import { writeFileSync as writeFileSyncSync } from "node:fs";
async function decryptLoomyWebSession() {
	const { DatabaseSync } = await import("node:sqlite");
	const { createDecipheriv, createHash: sha } = await import("node:crypto");
	const localState = join(homedir(), ".loomy", "Local State");
	const ls = JSON.parse(readFileSync(localState, "utf8"));
	const wrapped = Buffer.from(ls?.os_crypt?.encrypted_key ?? "", "base64");
	if (wrapped.length < 6) return "";
	const blob64 = wrapped.subarray(5).toString("base64");
	const ps = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String('" + blob64 + "'); $o=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Convert]::ToBase64String($o)";
	const { execFile } = await import("node:child_process");
	const key64 = await new Promise((resolve, reject) => execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(ps, "utf16le").toString("base64")], { windowsHide: true }, (error, stdout) => error ? reject(error) : resolve(String(stdout).trim())));
	const key = Buffer.from(key64, "base64");
	const dbPath = join(homedir(), ".loomy", "Partitions", "loomy-auth", "Network", "Cookies");
	const db = new DatabaseSync(dbPath, { readOnly: true });
	try {
		const row = db.prepare("SELECT encrypted_value FROM cookies WHERE host_key = ? AND name = ?").get("loomy.xunfei.cn", "loomy_web_session");
		if (row === void 0) return "";
		const ev = Buffer.from(row.encrypted_value);
		if (ev.subarray(0, 3).toString() !== "v10") return "";
		const d = createDecipheriv("aes-256-gcm", key, ev.subarray(3, 15));
		d.setAuthTag(ev.subarray(ev.length - 16));
		let out = Buffer.concat([d.update(ev.subarray(15, ev.length - 16)), d.final()]);
		const hostHash = sha("sha256").update("loomy.xunfei.cn").digest();
		if (out.length > 32 && out.subarray(0, 32).equals(hostHash)) out = out.subarray(32);
		return out.toString("utf8");
	} finally { db.close(); }
}
async function runLoomyEdgeHeadless(url) {
	const { spawn } = await import("node:child_process");
	const edge = process.env["LOOMY_EDGE_PATH"] || "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
	const profile = join(homedir(), ".dsh", "loomy-device-evidence-edge");
	return await new Promise((resolve) => {
		let settled = false;
		const finish = (ok) => { if (!settled) { settled = true; clearTimeout(timeout); resolve(ok); } };
		const child = spawn(edge, ["--headless=new", "--disable-gpu", "--no-sandbox", "--user-data-dir=" + profile, "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--virtual-time-budget=20000", "--dump-dom", url], { windowsHide: true, stdio: "ignore" });
		const timeout = setTimeout(() => { try { child.kill(); } catch {} finish(false); }, 50000);
		child.on("error", () => finish(false));
		child.on("exit", (code) => finish(code === 0));
	});
}
async function loomyDeviceEvidencePost(action, body, cookie) {
	const res = await fetch("https://loomy.xunfei.cn/api/workspace/device-evidence/" + action, { method: "POST", headers: { accept: "application/json", "content-type": "application/json", Origin: "https://loomy.xunfei.cn", Cookie: "loomy_web_session=" + cookie }, body: JSON.stringify(body) });
	let json; try { json = await res.json(); } catch { json = void 0; }
	return { status: res.status, json };
}
async function loomyDeviceEvidenceRenew(logger) {
	if (Date.now() < loomyDeviceEvidenceNextTry) return;
	const rec = readLoomyDeviceEvidenceRecord();
	if (rec === void 0 || rec === null || typeof rec !== "object") return;
	const expiresAt = Number(rec.expiresAt);
	if (Number.isFinite(expiresAt) && expiresAt - Date.now() > 36e4) return;
	try {
		const cookie = await loomyWorkspaceCookie();
		if (cookie === "") { loomyDeviceEvidenceNextTry = Date.now() + 30e4; return; }
		const verifier = randomBytes(32).toString("base64url");
		const challenge = createHash("sha256").update(verifier).digest("base64url");
		const started = await loomyDeviceEvidencePost("requests", { clientId: "loomy-desktop", version: 1, codeChallengeMethod: "S256", codeChallenge: challenge, silent: true }, cookie);
		const data = started.json?.data;
		if (!started.json?.success || typeof data?.requestId !== "string" || typeof data?.openUrl !== "string") throw new Error("device-evidence requests failed: HTTP " + started.status);
		const ok = await runLoomyEdgeHeadless(data.openUrl);
		let delivered = void 0;
		for (let i = 0; i < 25; i++) {
			await new Promise((r) => setTimeout(r, 2000));
			const res = await loomyDeviceEvidencePost("result", { requestId: data.requestId, codeVerifier: verifier }, cookie);
			if (res.json?.data?.state === "delivered") { delivered = res.json.data; break; }
			if (["failed", "cancelled", "expired", "skipped"].includes(res.json?.data?.state)) break;
		}
		if (delivered === void 0) throw new Error("device-evidence not delivered (headless=" + String(ok) + ")");
		await loomyDeviceEvidencePost("complete", { requestId: data.requestId, codeVerifier: verifier, completionToken: delivered.completionToken }, cookie);
		const now = Date.now();
		const next = { version: 1, deviceToken: delivered.deviceToken, expiresAt: now + delivered.remainingMs - 3000, storedAt: new Date(now).toISOString(), sdkVersion: delivered.sdkVersion, consentVersion: delivered.consentVersion, webSession: cookie };
		writeLoomyDeviceEvidenceRecord(next);
		loomyDeviceEvidenceNextTry = 0;
		logger?.info?.("dsh-loomy-connect: device-evidence token renewed, expires " + next.storedAt);
	} catch (error) {
		loomyDeviceEvidenceNextTry = Date.now() + 30e4;
		logger?.warn?.("dsh-loomy-connect: device-evidence renewal failed: " + String(error?.message ?? error).slice(0, 200));
	}
}

// --- 交互式 device-evidence 授权（插件详情页按钮） ---
let loomyDeviceEvidenceFlow;
function loomyDeviceEvidenceInfo() {
	const rec = readLoomyDeviceEvidenceRecord();
	const now = Date.now();
	const expiresAt = Number(rec?.expiresAt);
	const flow = loomyDeviceEvidenceFlow;
	return {
		authorized: Number.isFinite(expiresAt) && expiresAt > now + 1e4,
		...(Number.isFinite(expiresAt) ? { expiresAt: new Date(expiresAt).toISOString(), remainingMs: Math.max(0, expiresAt - now) } : {}),
		...(flow === void 0 ? {} : { flow: { state: flow.state, ...(flow.error === void 0 ? {} : { error: flow.error }) } })
	};
}
async function loomyDeviceEvidenceStart(logger) {
	const current = loomyDeviceEvidenceFlow;
	if (current !== void 0 && current.state === "waiting") return { openUrl: current.openUrl, state: "waiting" };
	const cookie = await loomyWorkspaceCookie();
	if (cookie === "") throw new Error("Loomy 网站会话 Cookie 未找到：请先在 Loomy 桌面端登录");
	const verifier = randomBytes(32).toString("base64url");
	const codeChallenge = createHash("sha256").update(verifier).digest("base64url");
	const started = await loomyDeviceEvidencePost("requests", {
		clientId: "loomy-desktop",
		version: 1,
		codeChallengeMethod: "S256",
		codeChallenge
	}, cookie);
	const data = started.json?.data;
	if (!started.json?.success || typeof data?.requestId !== "string" || typeof data?.openUrl !== "string") {
		throw new Error("device-evidence requests failed: HTTP " + started.status);
	}
	const flow = { requestId: data.requestId, verifier, cookie, openUrl: data.openUrl, state: "waiting", startedAt: Date.now() };
	loomyDeviceEvidenceFlow = flow;
	void loomyDeviceEvidenceAwait(flow, logger);
	return { openUrl: data.openUrl, state: "waiting", ...(typeof data.expiresIn === "number" ? { expiresIn: data.expiresIn } : {}) };
}
async function loomyDeviceEvidenceAwait(flow, logger) {
	const deadline = Date.now() + 300e3;
	try {
		while (loomyDeviceEvidenceFlow === flow && Date.now() < deadline) {
			await new Promise((resolve) => { const timer = setTimeout(resolve, 2000); timer.unref?.(); });
			if (loomyDeviceEvidenceFlow !== flow) return;
			const res = await loomyDeviceEvidencePost("result", { requestId: flow.requestId, codeVerifier: flow.verifier }, flow.cookie);
			const data = res.json?.data;
			if (data?.state === "delivered") {
				await loomyDeviceEvidenceStore(flow, data, logger);
				flow.state = "authorized";
				return;
			}
			if (["failed", "cancelled", "expired", "skipped"].includes(data?.state)) {
				flow.state = data.state === "failed" ? "failed" : data.state === "skipped" ? "skipped" : "expired";
				flow.error = typeof data?.message === "string" ? data.message : "device-evidence " + data.state;
				return;
			}
		}
		if (loomyDeviceEvidenceFlow === flow) { flow.state = "expired"; flow.error = "device-evidence authorization timed out"; }
	} catch (error) {
		flow.state = "failed";
		flow.error = String(error?.message ?? error).slice(0, 200);
	}
}
async function loomyDeviceEvidenceStore(flow, data, logger) {
	await loomyDeviceEvidencePost("complete", { requestId: flow.requestId, codeVerifier: flow.verifier, completionToken: data.completionToken }, flow.cookie);
	const now = Date.now();
	const next = {
		version: 1,
		deviceToken: data.deviceToken,
		expiresAt: now + data.remainingMs - 3000,
		storedAt: new Date(now).toISOString(),
		sdkVersion: data.sdkVersion,
		consentVersion: data.consentVersion,
		webSession: flow.cookie
	};
	writeLoomyDeviceEvidenceRecord(next);
	loomyDeviceEvidenceNextTry = 0;
	logger?.info?.("dsh-loomy-connect: device-evidence token updated, expires " + next.storedAt);
	return next;
}

// --- Loomy 2.0 官方 workspace model-session（取代 0.9.x auth-session 的模型凭证） ---
function loomyModelSessionPath() {
	return (process.env["LOOMY_MODEL_SESSION_FILE"] ?? "").trim() || join(homedir(), ".dsh", "loomy-model-session.json");
}
function readLoomyModelSessionRecord() {
	try { return JSON.parse(readFileSync(loomyModelSessionPath(), "utf8")); } catch { return void 0; }
}
function writeLoomyModelSessionRecord(record) {
	writeFileSyncSync(loomyModelSessionPath(), JSON.stringify(record), "utf8");
}
/** Prefer the browser cookie currently on disk; the saved copy is only a fallback. */
async function loomyWorkspaceCookie() {
	try { const fresh = await decryptLoomyWebSession(); if (typeof fresh === "string" && fresh !== "") return fresh; } catch {}
	const rec = readLoomyDeviceEvidenceRecord();
	return typeof rec?.webSession === "string" ? rec.webSession : "";
}
async function loomyModelSessionRefresh(logger) {
	const cookie = await loomyWorkspaceCookie();
	if (cookie === "") throw new Error("Loomy 网站会话 Cookie 未找到：请先在 Loomy 桌面端登录");
	const response = await fetch("https://loomy.xunfei.cn/api/workspace/auth/model-session", {
		method: "POST",
		headers: {
			accept: "application/json",
			"content-type": "application/json",
			Origin: "https://loomy.xunfei.cn",
			Cookie: "loomy_web_session=" + cookie,
			"X-Loomy-Client": loomyClientIdentity()
		},
		body: "{}",
		signal: AbortSignal.timeout(2e4)
	});
	const json = await response.json().catch(() => void 0);
	const data = json?.data;
	const session = typeof data?.session === "string" ? data.session : "";
	if (json?.success !== true || session === "" || /[\r\n\0]/.test(session) || session.length > 4096) throw new Error("workspace auth/model-session failed: HTTP " + response.status);
	const expiresAt = Number(data.expiresAt);
	const record = { version: 1, session, userId: typeof data.userId === "string" ? data.userId : "", expiresAt: Number.isFinite(expiresAt) ? expiresAt : 0, baseUrl: typeof data.baseUrl === "string" ? data.baseUrl : "", storedAt: new Date().toISOString() };
	writeLoomyModelSessionRecord(record);
	logger?.info?.("dsh-loomy-connect: workspace model-session refreshed, expires " + (record.expiresAt > 0 ? new Date(record.expiresAt).toISOString() : "unknown"));
	return record;
}
let loomyModelSessionNextTry = 0;
let loomyModelSessionInflight;
let loomyModelSessionRejectedSession = "";
let loomyModelSessionRejectedUntil = 0;
function loomyModelSessionIsRejected(session) {
	return typeof session === "string" && session !== "" && session === loomyModelSessionRejectedSession && Date.now() < loomyModelSessionRejectedUntil;
}
/** Called by the shim after an upstream 401/403/100002 on a workspace-model-session credential. */
function loomyModelSessionMarkRejected(session) {
	loomyModelSessionRejectedSession = typeof session === "string" ? session : "";
	loomyModelSessionRejectedUntil = Date.now() + 6e4;
	loomyModelSessionNextTry = Date.now() + 6e4;
}
async function loomyModelSession(logger) {
	const record = readLoomyModelSessionRecord();
	// A session the gateway rejected stays unusable for a minute even though its
	// stored expiresAt is still in the future: otherwise every request retries it first.
	const valid = record !== void 0 && typeof record.session === "string" && record.session !== "" && Number(record.expiresAt) > Date.now() && !loomyModelSessionIsRejected(record.session);
	if (valid && Number(record.expiresAt) > Date.now() + 6e5) return record;
	if (Date.now() < loomyModelSessionNextTry) return valid ? record : void 0;
	if (loomyModelSessionInflight === void 0) loomyModelSessionInflight = loomyModelSessionRefresh(logger).finally(() => { loomyModelSessionInflight = void 0; });
	try {
		const fresh = await loomyModelSessionInflight;
		if (loomyModelSessionIsRejected(fresh.session)) { loomyModelSessionNextTry = Date.now() + 6e4; return void 0; }
		loomyModelSessionNextTry = 0;
		return fresh;
	}
	catch (error) {
		loomyModelSessionNextTry = Date.now() + 6e4;
		logger?.warn?.("dsh-loomy-connect: workspace model-session unavailable: " + String(error?.message ?? error).slice(0, 200));
		return valid ? record : void 0;
	}
}
//#endregion

function apply(ctx, config = {}) {
	const authFile = () => readField(config.authFile);
	const configFile = () => readField(config.configFile);
	const disabledModels = () => {
		const value = readField(config.disabledModels);
		if (!Array.isArray(value)) return [];
		return value.filter((id) => typeof id === "string" && id !== "");
	};
	const accountClient = new LoomyAccountClient();
	const upstream = new LoomyUpstreamClient();
	let accountSession;
	let accountSessionLoaded = false;
	let accountPool;
	let accountPoolLoaded = false;
	let accountPointsCache = /* @__PURE__ */ new Map();
	/** Which credential the last currentCredential() call actually returned; the status card reads it. */
	let credentialSource = "desktop";
	/** Set once the upstream rejects the stored account session; see currentPoints. */
	let accountRejected = false;
	/** The live points reading, kept so the status document can flag it as live. */
	let livePoints = false;
	const LOOMY_CREDIT_BLOCK_MS = 18e5;
	const loomyCreditFloor = (() => { const raw = Number(process.env["LOOMY_CREDIT_FLOOR"] ?? ""); return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 1e7) : 0; })();
	/** Fixed 30-minute stand-down after a known zero balance; a positive reading clears it immediately. */
	const noteCreditReading = async (account, reading) => {
		if (account === void 0) return;
		const total = typeof reading.available === "number" ? reading.available : (Number(reading.permanent) || 0) + (Number(reading.daily) || 0);
		if (!Number.isFinite(total)) return;
		if (total <= loomyCreditFloor) {
			if (!(account.creditBlockedUntil > Date.now())) {
				account.creditBlockedUntil = Date.now() + LOOMY_CREDIT_BLOCK_MS;
				await writeAccountPool(await ensureAccountPool());
			}
		} else if (account.creditBlockedUntil !== void 0) {
			delete account.creditBlockedUntil;
			await writeAccountPool(await ensureAccountPool());
		}
	};
	const ensureAccountPool = async () => {
		if (!accountPoolLoaded) {
			accountPoolLoaded = true;
			accountPool = await readAccountPool();
			if (accountPool.accounts.length > 0 && !accountPool.accounts.some((item) => item.id === accountPool.activeId)) accountPool.activeId = accountPool.accounts[0].id;
		}
		return accountPool;
	};
	/** The active account session, loading the pool from disk on first use. */
	const session = async () => {
		if (accountRejected) return void 0;
		if (!accountSessionLoaded) {
			accountSessionLoaded = true;
			const pool = await ensureAccountPool();
			accountSession = pool.accounts.find((item) => item.id === pool.activeId);
		}
		return accountSession;
	};
	/**
	* The credential the provider should use, account session first.
	*
	* A stored session is never trusted blindly: if the upstream rejects it, the
	* desktop app's sign-in takes over instead of every request failing. The
	* session is re-read from the same variable the sign-in route writes, so
	* signing in or out takes effect on the very next request.
	*
	* Throws when neither source has a usable session — the chat path turns that
	* into a 502, and the status route catches it to report "signed out".
	*/
	const currentCredential = async () => {
		// Load the stored account first: the status card reads `source()` after this
		// call, and an early workspace return used to leave accountSession undefined
		// (source "desktop") so the UI showed the SMS sign-in panel after every restart.
		const stored = await session();
		const workspace = await loomyModelSession(ctx.logger).catch(() => void 0);
		// The workspace model-session belongs to the Loomy website account (userId in its record).
		// Only use it when that is the active pool account; another pooled account has its own session.
		const workspaceIsActive = workspace !== void 0 && (stored === void 0 || (typeof stored.userId === "string" && stored.userId !== "" && String(workspace.userId ?? "") === stored.userId));
		if (workspaceIsActive) {
			credentialSource = "workspace";
			return {
				session: workspace.session,
				userId: workspace.userId ?? "",
				...stored?.maskedPhone === void 0 ? {} : { maskedPhone: stored.maskedPhone },
				...stored?.id === void 0 ? {} : { accountId: stored.id },
				source: "workspace"
			};
		}
		if (stored !== void 0) {
			credentialSource = "account";
			return {
				session: stored.session,
				userId: stored.userId ?? "",
				...stored.maskedPhone === void 0 ? {} : { maskedPhone: stored.maskedPhone },
				accountId: stored.id,
				source: "account"
			};
		}
		credentialSource = "desktop";
		return desktopCredential();
	};
	const desktopCredential = async () => {
		const desktop = await readLoomyCredential(authFile());
		return {
			session: desktop.session,
			userId: desktop.userId,
			...desktop.maskedPhone === void 0 ? {} : { maskedPhone: desktop.maskedPhone },
			source: "desktop"
		};
	};
	/**
	* Points, live from the upstream ledger whenever the account session is in
	* play.
	*
	* The ledger is the only live figure: the desktop app's local cache is a
	* snapshot of whenever it last refreshed. `force` skips the memoized read
	* for an explicit button press.
	*/
	const currentPoints = async (force) => {
		const stored = await session();
		if (stored === void 0) {
			livePoints = false;
			return readLoomyPoints();
		}
		if (force) resetLoomyPointsCache();
		let reading;
		let creditReadingFromStored = false;
		try {
			reading = await upstream.points({
				session: stored.session,
				userId: stored.userId ?? ""
			});
			creditReadingFromStored = true;
		} catch (error) {
			if (!/HTTP 401|HTTP 403|100002|100003|020002|缺少 token/u.test(String(error))) throw error;
			// Same envelope the desktop client self-heals on: stop trusting the stored
			// account session for this process and read the desktop app's instead.
			accountRejected = true;
			ctx.logger.warn("dsh-loomy-connect: account session rejected, reading the Loomy desktop session instead");
			const desktop = await desktopCredential();
			reading = await upstream.points({
				session: desktop.session,
				userId: desktop.userId
			});
		}
		if (creditReadingFromStored) await noteCreditReading(stored, reading);
		livePoints = true;
		return {
			permanent: reading.permanent,
			daily: reading.daily,
			...reading.available === void 0 ? {} : { available: reading.available },
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
	};
	/** Persist (or clear) the legacy active-account file; `false` means this process only. */
	const persistSession = (value) => writeAccountSession(value);
	/** Write the pool and the legacy active-account snapshot together, then sync in-memory state. */
	const persistActive = async () => {
		const pool = await ensureAccountPool();
		const active = pool.accounts.find((item) => item.id === pool.activeId);
		accountSession = active;
		accountSessionLoaded = true;
		const poolStored = await writeAccountPool(pool);
		const singleStored = await persistSession(active === void 0 ? void 0 : { session: active.session, ...active.userId === void 0 ? {} : { userId: active.userId }, ...active.maskedPhone === void 0 ? {} : { maskedPhone: active.maskedPhone } });
		return poolStored && singleStored;
	};
	/** Per-account points for the account list. Non-active accounts use a 60s cache; active points come from the main status read. */
	const accountsInfo = async (force = false) => {
		const pool = await ensureAccountPool();
		const now = Date.now();
		const result = [];
		for (const item of pool.accounts) {
			const active = item.id === pool.activeId;
			const view = { id: item.id, ...item.maskedPhone === void 0 ? {} : { maskedPhone: item.maskedPhone }, active, ...item.creditBlockedUntil > Date.now() ? { creditBlocked: true } : {} };
			if (!active) {
				let cached = accountPointsCache.get(item.id);
				if (force || cached === void 0 || now - cached.at > 6e4) {
					try { cached = { at: now, reading: await upstream.points({ session: item.session, userId: item.userId ?? "" }) }; }
					catch (error) { cached = { at: now, error: safeMessage$1(error) }; }
					accountPointsCache.set(item.id, cached);
				}
				if (cached.reading !== void 0) {
					await noteCreditReading(item, cached.reading);
					view.points = { permanent: cached.reading.permanent, daily: cached.reading.daily, ...typeof cached.reading.available === "number" ? { available: cached.reading.available } : {} };
					if (item.creditBlockedUntil > Date.now()) view.creditBlocked = true;
				}
				else if (cached.error !== void 0) view.pointsError = cached.error;
			}
			result.push(view);
		}
		return result;
	};
	const settingsNs = ctx.fiber?.entry?.options?.id ?? "llm-loomy";
	const catalog = new LoomyCatalog();
	catalog.setBlocked(disabledModels());
	const storedAccountForCredential = (pool, credential) => pool.accounts.find((item) => item.id === credential?.accountId || credential?.userId && String(item.userId ?? "") === String(credential.userId) || credential?.maskedPhone && item.maskedPhone === credential.maskedPhone);
	/** A successful backup becomes the active pool account, persisted just like a manual switch. */
	const activatePoolAccount = async (credential) => {
		const pool = await ensureAccountPool();
		const target = storedAccountForCredential(pool, credential);
		if (target === void 0) return false;
		if (pool.activeId === target.id && !accountRejected) return true;
		pool.activeId = target.id;
		accountRejected = false;
		resetLoomyPointsCache();
		const stored = await persistActive();
		try { reapply?.(); } catch {}
		return stored;
	};
	const autoFailover = process.env["LOOMY_AUTO_FAILOVER"] !== "0";
	const shim = createLoomyShim({
		catalog,
		authFile,
		credential: currentCredential,
		logger: ctx.logger,
		autoFailover,
		// Only after currentCredential already put this account+model in 429 cooldown.
		alternateCredential: async (failedCredential, model) => loomyAlternateAccount(await ensureAccountPool(), failedCredential, model),
		onFailover: async (credential) => { await activatePoolAccount(credential); },
		// HTTP 402 from chat: persist the same credit stand-down for the account that failed.
		onCreditExhausted: async (credential) => {
			try { const pool = await ensureAccountPool(); const stored = credential === void 0 ? await session() : storedAccountForCredential(pool, credential) ?? await session(); if (stored !== void 0) await noteCreditReading(stored, { available: 0 }); } catch {}
		}
	});
	ctx.inject(["webServer"], (webCtx) => registerLoomyStatusRoute(webCtx, {
		credential: async () => {
			try {
				return await currentCredential();
			} catch {
				return;
			}
		},
		source: () => credentialSource,
		accounts: (force) => accountsInfo(force),
		points: (force) => currentPoints(force),
		pointsLive: () => livePoints,
		modelCount: () => catalog.current().length,
		blockedModels: () => [...disabledModels()],
		models: () => catalog.all().map((model) => ({
			id: model.id,
			name: model.name,
			...model.rate === void 0 ? {} : { rate: model.rate },
			...model.promo === void 0 ? {} : { promo: model.promo },
			...model.image === true ? { image: true } : {},
			...model.contextWindow === void 0 ? {} : { contextWindow: model.contextWindow }
		})),
		refresh: async () => {
			const now = Date.now();
			if (now - lastRefresh < REFRESH_THROTTLE_MS) return;
			lastRefresh = now;
			resetLoomyPointsCache();
			await reapply?.();
		}
	}));
	ctx.inject(["webServer"], (webCtx) => registerLoomyLoginRoute(webCtx, {
		requestCode: (phone) => accountClient.sendSmsCode(phone),
		verifyCode: async (phone, code, messageId) => {
			const credential = await accountClient.loginWithSmsCode(phone, code, messageId);
			const verified = await accountClient.me(credential.session);
			const account = normalizeAccountRecord({ ...credential, ...verified, savedAt: (/* @__PURE__ */ new Date()).toISOString() });
			if (account === void 0) throw new Error("sign-in returned no usable account record");
			const pool = await ensureAccountPool();
			const index = pool.accounts.findIndex((item) => item.id === account.id);
			if (index >= 0) pool.accounts[index] = account; else pool.accounts.push(account);
			pool.activeId = account.id;
			accountRejected = false;
			accountPointsCache.clear();
			resetLoomyPointsCache();
			const stored = await persistActive();
			reapply?.();
			return {
				...account.maskedPhone === void 0 ? {} : { account: account.maskedPhone },
				persistent: stored
			};
		},
		logout: async () => {
			const pool = await ensureAccountPool();
			const active = pool.accounts.find((item) => item.id === pool.activeId);
			if (active !== void 0) {
				pool.accounts = pool.accounts.filter((item) => item.id !== active.id);
				pool.activeId = pool.accounts[0]?.id ?? "";
				accountRejected = false;
				accountPointsCache.delete(active.id);
				await accountClient.logout(active.session).catch(() => void 0);
				const stored = await persistActive();
				if (!stored) ctx.logger.warn("dsh-loomy-connect: could not persist account removal");
			} else {
				accountSession = void 0; accountSessionLoaded = true; accountRejected = false;
				await persistSession(void 0);
			}
			resetLoomyPointsCache();
			reapply?.();
		},
		switchAccount: async (accountId) => {
			const pool = await ensureAccountPool();
			const target = pool.accounts.find((item) => item.id === accountId);
			if (target === void 0) throw new Error("account not found");
			pool.activeId = target.id;
			accountRejected = false;
			resetLoomyPointsCache();
			const stored = await persistActive();
			reapply?.();
			return { ...target.maskedPhone === void 0 ? {} : { account: target.maskedPhone }, persistent: stored };
		},
		removeAccount: async (accountId) => {
			const pool = await ensureAccountPool();
			const target = pool.accounts.find((item) => item.id === accountId);
			if (target === void 0) throw new Error("account not found");
			pool.accounts = pool.accounts.filter((item) => item.id !== accountId);
			if (pool.activeId === accountId) pool.activeId = pool.accounts[0]?.id ?? "";
			accountRejected = false;
			accountPointsCache.delete(accountId);
			await accountClient.logout(target.session).catch(() => void 0);
			resetLoomyPointsCache();
			const stored = await persistActive();
			reapply?.();
			return { ...target.maskedPhone === void 0 ? {} : { account: target.maskedPhone }, persistent: stored, activeId: pool.activeId };
		}
	}));
	ctx.inject(["webServer"], (webCtx) => registerLoomyDeviceEvidenceRoute(webCtx, {
		start: () => loomyDeviceEvidenceStart(ctx.logger)
	}));
	let reapply;
	let lastRefresh = 0;
	let closed = false;
	if (process.env["LOOMY_CLIENT_MARK"] !== "0") loomyMarkWarm();
	const ownerFiber = ctx.fiber;
	ctx.inject(["settings"], (settingsCtx) => {
		settingsCtx.effect(() => settingsCtx.settings.configure({ auto: false }, ownerFiber));
	});
	ctx.effect(() => ctx.on("loader/volatile-update", ((paths) => {
		if (paths.length === 0) return;
		catalog.setBlocked(disabledModels());
		reapply?.(!touchesOnlyDisabled(paths));
	})));
	ctx.effect(() => () => {
		closed = true;
		shim.close();
		loomyMarkWorkerStop();
	});
	ctx.effect(() => {
		const timer = setInterval(() => { void loomyDeviceEvidenceRenew(ctx.logger); }, 60e3);
		timer.unref?.();
		void loomyDeviceEvidenceRenew(ctx.logger);
		return () => clearInterval(timer);
	});
	shim.ready.then(async () => {
		if (closed) return;
		const loomy = createLoomyAdapter(catalog, shim, {
			attachments: () => ctx.get("attachments"),
			processPathFromHostPath: (hostPath) => ctx.get("fs")?.processPathFromHostPath(hostPath)
		});
		const releaseAdapter = ctx.llm.registerAdapter([LOOMY_PROVIDER], loomy.adapter);
		const releaseDirectory = ctx.llm.registerConfigurableProviders([{
			provider: LOOMY_PROVIDER,
			displayName: "Loomy",
			settingsNs,
			settingsPath: [],
			declared: false
		}]);
		ctx.effect(() => () => {
			releaseAdapter();
			releaseDirectory();
		});
		reapply = async (refreshCatalog = true) => {
			if (closed) return;
			if (!refreshCatalog) {
				loomy.invalidate();
				return;
			}
			try {
				await catalog.refreshFromApi(await currentCredential());
				loomy.invalidate();
			} catch {
				try {
					await catalog.refreshFromFile(configFile());
					loomy.invalidate();
				} catch (error) {
					ctx.logger.warn("dsh-loomy-connect: using fallback catalog; unable to read Loomy model configuration", error);
				}
			}
		};
		await reapply();
	}).catch((error) => ctx.logger.error("dsh-loomy-connect: failed to start loopback gateway", error));
}
//#endregion
export { accountPoolPath, accountRecordId, normalizeAccountRecord, readAccountPool, writeAccountPool, loomyDeviceEvidenceRenew, loomyDeviceEvidenceInfo, loomyDeviceEvidenceStart, loomyModelSession, loomyModelSessionMarkRejected, loomyWorkspaceCookie, loomyApplyClientMark, loomyMarkWarm, loomyMarkWorkerStop, loomyAppExecutable, loomyBodyDigest, loomyChatIdFromSession, Config, LOOMY_ACCOUNT_ACCESS_KEY_ID, LOOMY_ACCOUNT_ACCESS_KEY_SECRET, LOOMY_ACCOUNT_APPID, LOOMY_ACCOUNT_BASE, LOOMY_API_BASE, LOOMY_AUTH_SESSION_KEY, LOOMY_ENTRY_ID, LOOMY_LOGIN_PATH, LOOMY_PACKAGE, LOOMY_POINTS_KEY, LOOMY_PROVIDER, LOOMY_SESSION_EXPIRE_SECONDS, LOOMY_STATE_DIR_ENV, LOOMY_STATUS_PATH, LoomyAccountClient, LoomyAccountError, LoomyCatalog, LoomyUpstreamClient, accountRequestHeaders, accountSessionPath, apply, createLoomyAdapter, createLoomyShim, defaultLoomyAuthPath, defaultLoomyConfigPath, defaultLoomyLocalStorageDir, extractLoomyAuthSessions, extractLoomyPoints, inject, loomyLoginHandler, loomyStatusHandler, loomyWebStatus, loopbackHost, loopbackOrigin, maskPhoneNumber, name, newestLoomyPoints, parseLoomyApiModels, parseLoomyAuth, parseLoomyModels, parseLoomyPointsRecord, prepareLoomyBody, readAccountSession, readLoomyCredential, readLoomyPoints, readLoomySessionFromStorage, registerLoomyLoginRoute, registerLoomyStatusRoute, resetLoomyPointsCache, resolveAuthFile, writeAccountSession };
