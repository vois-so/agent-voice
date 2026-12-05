# Privacy

agent-voice operates only on your computer. It does not send data to a server.

## What agent-voice reads

- The last reply of your agent, when the agent stops.
- The type of notification, when the agent waits for you.
- Its settings file.
- The result of `vois-cli status`, only when Vois Studio refuses to speak because of the license (exit code 7). If `next_action` in this result is `register`, agent-voice also reads the result of `vois-cli license status`. It uses these results to show the cause. agent-voice keeps only the text that it shows in `last.json`, with the time and the exit code. For an email check, this text is "Vois Studio must check your email address. Open Vois Studio to continue." It does not keep your email address.

## What agent-voice does with the reply

agent-voice keeps the first sentences of the reply. It gives these sentences to vois-cli on your computer, and Vois Studio speaks them. Vois Studio does not save the audio.

## What agent-voice writes

- `config.json`: your settings.
- `last.json`: the result of the last audio. This file has the time, the agent, the hook name, the result code and a short error message. It does not have the text of the reply.

The two files are in `~/.config/agent-voice/`. On Windows, they are in `%APPDATA%\agent-voice\`. To remove all data of agent-voice, delete this folder.

## Vois Studio

Vois Studio has its own [privacy policy](https://vois.so/legal/privacy?utm_source=github&utm_medium=agent-voice&utm_campaign=oss).
