import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// A small environment for child processes: only the values that they need.
const baseEnv = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR };
import { fileURLToPath } from "node:url";

import {
  DEFAULTS,
  EXIT_HELP,
  LICENSE_UNKNOWN_HELP,
  PLAN_UNCONFIRMED_HELP,
  VERIFY_EMAIL_HELP,
  commandMode,
  eventToSpeech,
  loadConfig,
  projectKey,
  resolveSettings,
  speakArgs,
  summarize,
  toSpeech,
} from "../scripts/agent-voice.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/agent-voice.mjs", import.meta.url));

test("toSpeech removes code, links, tables and paths", () => {
  const md = [
    "## Done",
    "I fixed the **login** bug in `src/auth/session.ts:42` and added a test.",
    "```ts",
    "const x = 1;",
    "```",
    "| a | b |",
    "|---|---|",
    "- See [the docs](https://docs.invalid/guide) for details",
    "Run `npm test` to check.",
  ].join("\n");
  const out = toSpeech(md);
  assert.equal(
    out,
    "Done. I fixed the login bug in session.ts and added a test. See the docs for details. Run npm test to check.",
  );
});

test("summarize keeps the first sentence for short", () => {
  const reply = "I updated the parser to accept dates. Then I ran the tests. All 42 tests pass.";
  assert.equal(summarize(reply, "short"), "I updated the parser to accept dates.");
  assert.equal(summarize(reply, "medium"), "I updated the parser to accept dates. Then I ran the tests.");
  assert.equal(summarize(reply, "long"), reply);
});

test("summarize does not split a version number", () => {
  assert.equal(summarize("Released v2.6.2 today. Next is docs.", "short"), "Released v2.6.2 today.");
});

test("summarize cuts a very long first sentence at the word limit", () => {
  const words = Array.from({ length: 60 }, (_, i) => `w${i}`).join(" ");
  const out = summarize(`${words}.`, "short");
  assert.equal(out.split(" ").length, 25);
  assert.ok(out.endsWith("."));
});

test("eventToSpeech handles each agent", () => {
  const cwd = "/home/me/projects/shop";
  assert.deepEqual(eventToSpeech("claude", "stop", { cwd, last_assistant_message: "Fixed it. More text." }), {
    kind: "done",
    text: "Fixed it.",
  });
  assert.deepEqual(eventToSpeech("claude", "notify", { cwd, notification_type: "permission_prompt" }), {
    kind: "waiting",
    text: "Claude needs your approval in shop.",
  });
  assert.equal(eventToSpeech("claude", "notify", { cwd, notification_type: "auth_success" }), null);
  assert.equal(eventToSpeech("codex", "stop", { cwd, last_assistant_message: "Tests pass." }).text, "Tests pass.");
  assert.equal(eventToSpeech("codex", "permission", { cwd }).text, "Codex needs your approval in shop.");
  assert.equal(
    eventToSpeech("cursor", "response", { workspace_roots: [cwd], text: "Refactor complete." }).text,
    "Refactor complete.",
  );
  assert.equal(eventToSpeech("gemini", "after-agent", { cwd, prompt_response: "Done." }).text, "Done.");
  assert.equal(
    eventToSpeech("gemini", "notify", { cwd, notification_type: "ToolPermission" }).text,
    "Gemini needs your approval in shop.",
  );
});

test("an empty reply still gives a short message", () => {
  assert.equal(eventToSpeech("claude", "stop", { cwd: "/x/app", last_assistant_message: "```\ncode\n```" }).text,
    "Claude completed the task in app.");
});

test("project settings apply to subfolders and override the default", () => {
  const config = {
    default: { voice: "sonic_ember" },
    projects: { "/work/a": { voice: "sonic_sage" }, "/work/a/b": { length: "long" } },
  };
  assert.equal(projectKey(config, "/work/a/b/c"), "/work/a/b");
  assert.equal(projectKey(config, "/work/ab"), null);
  assert.equal(resolveSettings(config, "/work/a/x").voice, "sonic_sage");
  assert.equal(resolveSettings(config, "/work/a/b").length, "long");
  assert.equal(resolveSettings(config, "/other").voice, "sonic_ember");
  assert.equal(resolveSettings({ default: {}, projects: {} }, "/").voice, DEFAULTS.voice);
});

test("speakArgs uses play-only speech and adds only changed values", () => {
  assert.deepEqual(speakArgs({ ...DEFAULTS }), ["speak", "--follow", "--play", "--voice", "sonic_cedar", "--language", "English", "--format", "json"]);
  assert.deepEqual(speakArgs({ ...DEFAULTS, speed: 1.2, language: "auto" }), [
    "speak", "--follow", "--play", "--voice", "sonic_cedar", "--speed", "1.2", "--format", "json",
  ]);
});

test("commands change the settings of a folder or of all folders", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-voice-"));
  const lines = [];
  const log = (l) => lines.push(l);
  assert.equal(await commandMode(["voice", "sonic_coral"], { cwd: "/w/p", dir, log }), 0);
  assert.equal(await commandMode(["length", "medium", "--global"], { cwd: "/w/p", dir, log }), 0);
  assert.equal(await commandMode(["off"], { cwd: "/w/q", dir, log }), 0);
  assert.equal(await commandMode(["voice", "nobody"], { cwd: "/w/p", dir, log }), 2);
  assert.equal(await commandMode(["speed", "9"], { cwd: "/w/p", dir, log }), 2);
  const config = loadConfig(dir);
  assert.equal(resolveSettings(config, "/w/p").voice, "sonic_coral");
  assert.equal(resolveSettings(config, "/w/p").length, "medium");
  assert.equal(resolveSettings(config, "/w/q").enabled, false);
  assert.equal(resolveSettings(config, "/w/p").enabled, true);
});

test("hook mode speaks through vois-cli in the background", { skip: process.platform === "win32" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-voice-hook-"));
  const capture = join(dir, "capture.json");
  const fake = join(dir, "fake-vois-cli");
  writeFileSync(
    fake,
    `#!/usr/bin/env node
let d = "";
process.stdin.on("data", (c) => (d += c));
process.stdin.on("end", () => {
  require("fs").writeFileSync(${JSON.stringify(capture)}, JSON.stringify({ args: process.argv.slice(2), stdin: d }));
});
`,
  );
  chmodSync(fake, 0o755);
  const env = { ...baseEnv, VOIS_CLI: fake, AGENT_VOICE_HOME: dir };
  const input = JSON.stringify({
    hook_event_name: "Stop",
    cwd: "/tmp/demo",
    last_assistant_message: "I added the **export** button. It works.",
  });
  const started = Date.now();
  const res = spawnSync(process.execPath, [SCRIPT, "hook", "claude", "stop"], { input, env, encoding: "utf8" });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, "");
  assert.ok(Date.now() - started < 3000, "the hook must return at once");
  for (let i = 0; i < 50 && !existsSync(capture); i++) await new Promise((r) => setTimeout(r, 100));
  const got = JSON.parse(readFileSync(capture, "utf8"));
  assert.deepEqual(got.args, ["speak", "--follow", "--play", "--voice", "sonic_cedar", "--language", "English", "--format", "json"]);
  assert.equal(got.stdin, "I added the export button.\n");
  for (let i = 0; i < 50 && !existsSync(join(dir, "last.json")); i++) await new Promise((r) => setTimeout(r, 100));
  const last = JSON.parse(readFileSync(join(dir, "last.json"), "utf8"));
  assert.equal(last.code, 0);
  assert.equal(last.agent, "claude");
});

test("hook mode stays silent when agent-voice is off", { skip: process.platform === "win32" }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-voice-off-"));
  writeFileSync(join(dir, "config.json"), JSON.stringify({ default: { enabled: false }, projects: {} }));
  const env = { ...baseEnv, VOIS_CLI: "/nonexistent/vois-cli", AGENT_VOICE_HOME: dir };
  const input = JSON.stringify({ cwd: "/tmp/demo", last_assistant_message: "Hello." });
  const res = spawnSync(process.execPath, [SCRIPT, "hook", "claude", "stop"], { input, env, encoding: "utf8" });
  assert.equal(res.status, 0);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(existsSync(join(dir, "last.json")), false);
});

test("a hook with bad input exits 0 and prints nothing", () => {
  const res = spawnSync(process.execPath, [SCRIPT, "hook", "claude", "stop"], { input: "not json", env: baseEnv, encoding: "utf8" });
  assert.equal(res.status, 0);
  assert.equal(res.stdout, "");
});

// A fake vois-cli. "speak" stops with exit 7 and the JSON error of Vois Studio on stderr. "status" gives
// FAKE_STATUS (FAKE_STATUS_EXIT sets its exit code), and "license status" gives FAKE_LICENSE.
// FAKE_SPEAK_EXIT, FAKE_SPEAK_ERROR and FAKE_SPEAK_REASON replace the exit code, the message and
// data.reason of "speak".
function licenseRefusedCli(dir) {
  const fake = join(dir, "fake-vois-cli");
  writeFileSync(
    fake,
    `#!/usr/bin/env node
if (process.argv[2] === "status") {
  process.stdout.write(process.env.FAKE_STATUS || "{}");
  process.exit(Number(process.env.FAKE_STATUS_EXIT || 0));
}
if (process.argv[2] === "license" && process.argv[3] === "status") {
  process.stdout.write(process.env.FAKE_LICENSE || '{"access":"unregistered","message":null}');
  process.exit(0);
}
process.stdin.resume();
process.stdin.on("end", () => {
  const message = process.env.FAKE_SPEAK_ERROR || "Agent speech needs a valid Vois Studio license. Register in Vois Studio or run 'vois-cli license activate'.";
  const data = { feature: "agent_speech" };
  if (process.env.FAKE_SPEAK_REASON) data.reason = process.env.FAKE_SPEAK_REASON;
  if (process.argv.includes("json") && !process.env.FAKE_SPEAK_PLAIN) process.stderr.write(JSON.stringify({ error: { code: -32005, message, data } }, null, 2) + "\\n");
  else process.stderr.write("Error: " + message + "\\n");
  process.exit(Number(process.env.FAKE_SPEAK_EXIT || 7));
});
`,
  );
  chmodSync(fake, 0o755);
  return fake;
}

function testWithStatus(status, vars = {}) {
  const dir = mkdtempSync(join(tmpdir(), "agent-voice-license-"));
  const env = { ...baseEnv, VOIS_CLI: licenseRefusedCli(dir), AGENT_VOICE_HOME: dir, FAKE_STATUS: JSON.stringify(status), ...vars };
  const res = spawnSync(process.execPath, [SCRIPT, "test", "Hello."], { env, encoding: "utf8" });
  const last = JSON.parse(readFileSync(join(dir, "last.json"), "utf8"));
  return { res, last };
}

test("exit 7 for a paid plan that Vois Studio cannot confirm tells the user to connect", { skip: process.platform === "win32" }, () => {
  const message = "Vois Studio couldn't confirm your paid plan. Connect to the internet and retry.";
  const { res, last } = testWithStatus({ next_action: "connect_and_retry", purchase_url: null, message });
  assert.equal(res.status, 1);
  assert.equal(last.code, 7);
  assert.equal(last.message, message);
  assert.match(res.stdout, /test failed \(7\)\. Vois Studio couldn't confirm your paid plan/);
  assert.doesNotMatch(res.stdout, /Free license/);
});

test("exit 7 with connect_and_retry and no status message uses the agent-voice text", { skip: process.platform === "win32" }, () => {
  const { last } = testWithStatus({ next_action: "connect_and_retry", purchase_url: null });
  assert.equal(last.message, PLAN_UNCONFIRMED_HELP);
});

test("exit 7 with no license keeps the Free license help", { skip: process.platform === "win32" }, () => {
  const { last } = testWithStatus({ next_action: "register", license_valid: false });
  assert.equal(last.message, EXIT_HELP[7]);
});

test("exit 7 for a deactivation that is not complete shows the license status message", { skip: process.platform === "win32" }, () => {
  const message = "The license server did not complete the deactivation of this device. Try again.";
  const license = { access: "validation_unavailable", message };
  const { last } = testWithStatus({ next_action: "register", license_valid: false }, { FAKE_LICENSE: JSON.stringify(license) });
  assert.equal(last.code, 7);
  assert.equal(last.message, message);
});

test("exit 5 shows the text of vois-cli, not the license help", { skip: process.platform === "win32" }, () => {
  const error = "1 phrase(s) failed: Vois Studio couldn't confirm your paid plan. Connect to the internet and retry.";
  const { last } = testWithStatus({ next_action: "ready" }, { FAKE_SPEAK_EXIT: "5", FAKE_SPEAK_ERROR: error });
  assert.equal(last.code, 5);
  assert.equal(last.message, error);
});

test("exit 11 gives the memory help for the message of Vois Studio 2.7.0 and of earlier versions", { skip: process.platform === "win32" }, () => {
  for (const error of [
    "There is not sufficient free memory to load the Sonic engine. The engine must have approximately 2 GiB of free memory, but only 1 GiB is available. Close other apps or use the Fast engine.",
    "Not enough free memory to load the Sonic engine. It needs about 2 GB free; 1 GB is available. Close other apps or use the Fast engine.",
  ]) {
    const { last } = testWithStatus({ next_action: "ready" }, { FAKE_SPEAK_EXIT: "11", FAKE_SPEAK_ERROR: error });
    assert.equal(last.code, 11);
    assert.equal(last.message, EXIT_HELP[11]);
  }
});

test("exit 7 with plan_unconfirmed keeps the refusal of speak, also when a new status check confirms the plan", { skip: process.platform === "win32" }, () => {
  const message = "Vois Studio couldn't confirm your paid plan. Connect to the internet and retry.";
  const { last } = testWithStatus({ next_action: "ready" }, { FAKE_SPEAK_REASON: "plan_unconfirmed", FAKE_SPEAK_ERROR: message });
  assert.equal(last.code, 7);
  assert.equal(last.message, message);
});

test("exit 7 keeps the refusal of speak when the status check fails", { skip: process.platform === "win32" }, () => {
  const { last } = testWithStatus({}, { FAKE_STATUS_EXIT: "2" });
  assert.equal(last.code, 7);
  assert.match(last.message, /^Agent speech needs a valid Vois Studio license/);
  assert.notEqual(last.message, EXIT_HELP[7]);
});

test("exit 7 with no refusal text and a failed status check does not give the Free license help", { skip: process.platform === "win32" }, () => {
  const { last } = testWithStatus({}, { FAKE_STATUS_EXIT: "2", FAKE_SPEAK_PLAIN: "1" });
  assert.equal(last.code, 7);
  assert.equal(last.message, LICENSE_UNKNOWN_HELP);
  assert.doesNotMatch(last.message, /Free license/);
});

test("exit 7 for an email check keeps the email address out of last.json", { skip: process.platform === "win32" }, () => {
  const license = { access: "verification_required", message: "Verify someone@example.com in Vois Studio to continue." };
  const { last } = testWithStatus({ next_action: "register", license_valid: false }, { FAKE_LICENSE: JSON.stringify(license) });
  assert.equal(last.code, 7);
  assert.equal(last.message, VERIFY_EMAIL_HELP);
  assert.doesNotMatch(JSON.stringify(last), /@/);
});
