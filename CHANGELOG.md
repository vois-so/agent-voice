# Changelog

## 0.1.4 (2026-12-13)

- Agrees with Vois Studio 2.7.0. See the [Vois Studio changelog](https://vois.so/changelog?utm_source=github&utm_medium=agent-voice&utm_campaign=oss). The flags of `vois-cli speak`, the Sonic voices, the paths of vois-cli and the exit codes that agent-voice uses did not change.
- Vois Studio 2.7.0 changes the message for exit code 11 (not sufficient free memory). agent-voice uses the exit code, not the message. A new test makes sure that the two messages give the same help.

## 0.1.3 (2026-12-05)

- Agrees with Vois Studio 2.6.5. See the [Vois Studio changelog](https://vois.so/changelog?utm_source=github&utm_medium=agent-voice&utm_campaign=oss). The flags of `vois-cli speak`, the Sonic voices and the paths of vois-cli did not change.
- `vois-cli speak` runs with `--format json`. On exit code 7, agent-voice reads the JSON error first. For `data.reason: "plan_unconfirmed"`, it shows that message, also if a new status check gives a different result.
- Then agent-voice reads `vois-cli status`. For `next_action: "connect_and_retry"`, it shows the message of Vois Studio, or "Vois Studio could not confirm your plan. Connect to the internet. Then open Vois Studio." Before, it told this user to get a Free license.
- For `register`, agent-voice reads `vois-cli license status`. For `validation_unavailable`, it shows the `message` of Vois Studio, for example for a deactivation that is not complete. For `verification_required`, it shows a message with no email address. It gives the Free license help only for `unregistered`. If the checks do not find the cause, it shows the refusal of `vois-cli speak`. If there is no refusal text, it tells the user to examine the license in Settings > License.
- The README has steps for a deactivation that is not complete and for a license file that Vois Studio cannot read. It also has steps for an email check and for "phrase(s) failed" (exit code 5).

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
