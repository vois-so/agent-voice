# Changelog

## 0.1.3 (2026-12-05)

- Agrees with Vois Studio 2.6.5. See the [Vois Studio changelog](https://vois.so/changelog?utm_source=github&utm_medium=agent-voice&utm_campaign=oss). The flags of `vois-cli speak`, the Sonic voices and the paths of vois-cli did not change.
- When `vois-cli speak` stops with exit code 7, agent-voice reads `vois-cli status`. The `next_action` value `connect_and_retry` tells that Vois Studio cannot examine the paid plan online, for example after a long time offline. Then agent-voice shows the message of Vois Studio, or "Vois Studio could not confirm your plan. Connect to the internet, then open Vois Studio." Before, it told this user to get a Free license. With no license, the Free license help does not change.
- When `vois-cli speak` stops with exit code 7 and `vois-cli status` gives `register`, agent-voice reads `vois-cli license status`. If `access` is `validation_unavailable` or `verification_required`, agent-voice shows the `message` of Vois Studio, for example for a deactivation that is not complete. It does not tell this user to get a Free license.
- The README has steps for a removed license after a subscription stops, for a deactivation that is not complete, and for "phrase(s) failed" (exit code 5).

## 0.1.2

- Agrees with Vois Studio 2.6.4. `vois-cli speak`, the Sonic voices, the paths of vois-cli and the exit codes that agent-voice uses did not change.
- On Windows, vois-cli 2.6.4 starts on a computer that does not have the Microsoft Visual C++ runtime.

## 0.1.1

- The live tests with Vois Studio 2.6.3 pass. `vois-cli speak`, the Sonic voices and the exit codes that agent-voice uses did not change.

## 0.1.0

- Claude Code plugin: audio at the end of a task (Stop hook) and when Claude waits for you (Notification hook).
- Settings for each folder: voice, length, speed, language, on and off.
- Settings for the hooks of Codex, Cursor and Gemini CLI.
- The `status` and `test` commands tell you why you hear no audio.
