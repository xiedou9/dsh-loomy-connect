#!/usr/bin/env node
// Read-only diagnostics for DSH Loomy Connect. Never prints tokens, cookies, userId values or message bodies.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(await fs.readFile(path.join(here, '..', 'package.json'), 'utf8'));
function findHostDir() {
  const candidates = [];
  if (process.env.DSH_INSTALL_DIR) candidates.push(process.env.DSH_INSTALL_DIR);
  candidates.push(path.join(path.dirname(process.execPath), 'node_modules', '@deepseek-ai', 'dsh'));
  candidates.push(path.join(os.homedir(), '.dsh', 'profiles', process.env.DSH_PROFILE || 'web', 'node_modules', '@deepseek-ai', 'dsh'));
  return candidates.find((p) => { try { return fsSync.existsSync(path.join(p, 'node_modules', '@earendil-works', 'pi-ai', 'package.json')); } catch { return false; } });
}
import fsSync from 'node:fs';
const hostDir = findHostDir();
async function loadHostModule() {
  if (!hostDir) throw new Error('DSH installation not found; set DSH_INSTALL_DIR to your @deepseek-ai/dsh package directory.');
  const root = path.join(hostDir, 'node_modules') + path.sep;
  const map = { '@deepseek-ai/schemastery': root + '@deepseek-ai/schemastery/lib/index.mjs', '@earendil-works/pi-ai': root + '@earendil-works/pi-ai/dist/index.js', '@earendil-works/pi-ai/api/openai-completions.lazy': root + '@earendil-works/pi-ai/dist/api/openai-completions.lazy.js', '@deepseek-ai/dsh-llm': root + '@deepseek-ai/dsh-llm/lib/index.js', '@deepseek-ai/dsh-llm-pi-ai': root + '@deepseek-ai/dsh-llm-pi-ai/lib/index.js' };
  const urls = {}; for (const [k, v] of Object.entries(map)) urls[k] = pathToFileURL(v).href;
  registerHooks({ resolve(specifier, context, nextResolve) { if (urls[specifier]) return { url: urls[specifier], shortCircuit: true }; return nextResolve(specifier, context); } });
  return import(pathToFileURL(path.join(here, 'index.js')).href);
}
function safeError(error) { return String(error?.message ?? error).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]').slice(0, 260); }
async function readJson(file) { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return undefined; } }
async function credentialInfo() {
  const dshDir = path.join(os.homedir(), '.dsh');
  const pool = await readJson(path.join(dshDir, 'loomy-accounts.json'));
  const accounts = Array.isArray(pool?.accounts) ? pool.accounts.filter((a) => typeof a?.session === 'string' && a.session.length > 0) : [];
  const stored = accounts.find((a) => a.id === pool?.activeId) ?? accounts[0];
  const ws = await readJson(path.join(dshDir, 'loomy-model-session.json'));
  const expiry = Number(ws?.expiresAt); const ms = Number.isFinite(expiry) && expiry > 0 ? (expiry < 1e12 ? expiry * 1000 : expiry) : 0;
  const workspaceOk = typeof ws?.session === 'string' && ws.session.length > 0 && (!ms || ms > Date.now());
  let credential; let source = 'none';
  if (workspaceOk && (stored === undefined || !stored.userId || String(ws.userId ?? '') === String(stored.userId))) { credential = { session: ws.session, userId: ws.userId ?? '', source: 'workspace' }; source = 'workspace model-session'; }
  else if (stored !== undefined) { credential = { session: stored.session, userId: stored.userId ?? '', source: 'account' }; source = 'stored account pool'; }
  const files = {}; for (const name of ['loomy-model-session.json', 'loomy-account.json', 'loomy-accounts.json']) files[name] = fsSync.existsSync(path.join(dshDir, name));
  return { credential, source, accounts: accounts.length, activeIdPresent: Boolean(pool?.activeId), workspaceOk, workspaceExpiry: ms ? new Date(ms).toISOString() : null, files };
}
async function doctor(args, mod) {
  const offline = args.includes('--offline'); const info = await credentialInfo(); if (!info.credential) { try { const d = await mod.readLoomyCredential(); if (d?.session) { info.credential = d; info.source = 'Loomy desktop auth'; } } catch {} }
  const report = { tool: 'loomy-doctor', version: pkg.version, node: process.version, platform: process.platform, hostFound: Boolean(hostDir), engines: pkg.engines, credential: { present: Boolean(info.credential), source: info.source, workspaceOk: info.workspaceOk, workspaceExpiry: info.workspaceExpiry, poolAccounts: info.accounts, files: info.files }, online: !offline, models: null, points: null, ok: true };
  if (!info.credential) { report.ok = false; report.error = 'No usable stored credential. Sign in through DSH or the Loomy desktop app first.'; return report; }
  if (!offline) { const client = new mod.LoomyUpstreamClient(); try { const rawModels = await client.models(info.credential); const arr = typeof rawModels === 'string' ? mod.parseLoomyApiModels(rawModels) : Array.isArray(rawModels) ? rawModels : []; report.models = { ok: true, count: arr.length, freeCount: arr.filter((x) => Number(x?.rate ?? x?.displayMultiplier ?? x?.display_multiplier) === 0).length }; } catch (error) { report.ok = false; report.models = { ok: false, error: safeError(error) }; } try { const reading = await client.points({ session: info.credential.session, userId: info.credential.userId ?? '' }); report.points = { ok: true, available: reading?.available ?? null, permanent: reading?.permanent ?? null, daily: reading?.daily ?? null }; } catch (error) { report.points = { ok: false, error: safeError(error) }; } }
  return report;
}
async function probe(args, mod) {
  const json = args.includes('--json'); const yes = args.includes('--yes'); let modelArg; for (let i = 0; i < args.length; i++) if (args[i] === '--model') modelArg = args[i + 1];
  const info = await credentialInfo(); if (!info.credential) throw new Error('No usable stored credential.'); const client = new mod.LoomyUpstreamClient(); const rawModels = await client.models(info.credential); const arr = typeof rawModels === 'string' ? mod.parseLoomyApiModels(rawModels) : Array.isArray(rawModels) ? rawModels : [];
  let target = modelArg ? arr.find((x) => x?.id === modelArg) : arr.find((x) => Number(x?.rate ?? x?.displayMultiplier ?? x?.display_multiplier) === 0);
  if (!target && !modelArg) throw new Error('No model with zero multiplier is in the live catalog; probe will not spend credits unless you explicitly pass --model <id> --yes.');
  if (modelArg && !target) throw new Error('Requested model is not in the live catalog.');
  const model = String(target?.id ?? target?.model ?? modelArg); const nominalRate = target?.rate ?? target?.displayMultiplier ?? target?.display_multiplier ?? null; const plan = { tool: 'loomy-probe', version: pkg.version, model, nominalRate, willSend: yes, credentialSource: info.source, maxOutputTokens: 1 };
  if (!yes) return { ...plan, sent: false, note: 'Dry-run only. Re-run with --yes to send one tiny streaming request to this free model.' };
  const body = JSON.stringify({ model, messages: [{ role: 'user', content: 'Reply with OK.' }], stream: true, max_tokens: 1 }); const response = await client.chatStream(info.credential, body, AbortSignal.timeout(30000)); if (!response.body) return { ...plan, sent: true, ok: false, error: 'empty stream' }; const reader = response.body.getReader(); let bytes = 0; let ended = false; for (let i = 0; i < 8; i++) { const part = await reader.read(); if (part.done) { ended = true; break; } bytes += part.value?.byteLength ?? 0; } await reader.cancel().catch(() => {}); return { ...plan, sent: true, ok: true, bytesRead: bytes, ended };
}
function render(report) { if (report.tool === 'loomy-doctor') { console.log('DSH Loomy Connect doctor ' + report.version + ' (redacted, read-only)'); console.log('node ' + report.node + ' / ' + report.platform + ' / host found: ' + report.hostFound); console.log('engines.dsh ' + report.engines?.dsh + '; node ' + report.engines?.node); console.log('credential: ' + (report.credential.present ? 'present via ' + report.credential.source : 'missing') + '; pool accounts ' + report.credential.poolAccounts + '; workspace model-session usable ' + report.credential.workspaceOk); if (report.models) console.log('read-only model catalog: ' + (report.models.ok ? report.models.count + ' models' : 'FAILED ' + report.models.error)); if (report.points) console.log('read-only points: ' + (report.points.ok ? 'available ' + report.points.available : 'FAILED ' + report.points.error)); if (report.error) console.log('error: ' + report.error); } else { console.log(JSON.stringify(report, null, 2)); } }
const args = process.argv.slice(2); const command = args[0] || 'doctor';
try { if (command === '--help' || command === '-h') { console.log('Usage: node lib/cli.js doctor [--offline] [--json] | probe [--model <id>] [--yes] [--json]'); process.exit(0); } if (command !== 'doctor' && command !== 'probe') throw new Error('Unknown command. Use doctor or probe.'); const mod = await loadHostModule(); const report = command === 'doctor' ? await doctor(args, mod) : await probe(args, mod); if (args.includes('--json')) console.log(JSON.stringify(report, null, 2)); else render(report); process.exit(report.ok === false || report.sent === false && command === 'probe' && args.includes('--yes') ? 1 : 0); } catch (error) { console.error('loomy-cli: ' + safeError(error)); process.exit(1); }
