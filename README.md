# Moolvy Code

A terminal-style desktop chat for **local LLMs**. Works with Ollama, LM Studio, llama.cpp and any OpenAI-compatible server. Electron + TypeScript + React. No cloud, no telemetry: your chats never leave your machine.

English · [Русский](README.ru.md)

![Dark theme](docs/screenshot-dark.png)

## Features

- **Local-first.** Talks only to the server you configure (default `localhost`). No accounts, no analytics.
- **Any backend.** Ollama, LM Studio, llama.cpp, vLLM, LocalAI… anything with `/v1/chat/completions`. Model list and context-window size are detected automatically.
- **Attachments.** Images (sent to vision models) and any text or code file. Attach with the paperclip, drag & drop, or paste a screenshot.
- **Real diffs.** When the model returns a new version of a file you attached (or of its own earlier code), you get an `Edited main.py +3 -4` card with a line diff. `/diff` compares two attached files, a file with the model's latest code, or the last two versions of a code block.
- **LaTeX.** `$…$`, `\(…\)`, `$$…$$` and `\[…\]`, rendered with KaTeX.
- **Code windows** with line numbers, syntax highlighting and copy.
- **Smooth streaming.** Text flows as it is generated; reasoning models show their thinking live.
- **Context meter.** Model name, context window usage, tokens used this session, tokens/s.
- **Dark (black) and light (white) themes**, flat frameless window, English and Russian UI.

![Math](docs/screenshot-math.png)


<img width="1024" height="1024" alt="icon" src="https://github.com/user-attachments/assets/2d893fe5-ff04-401a-9cf6-8976aa213346" />
