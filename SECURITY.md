# Security

## Reporting a vulnerability

Please use GitHub's **private vulnerability reporting** (Security → Report a vulnerability) instead of a public issue. We aim to respond within a few days.

## How the app is hardened

Model output and attached files are untrusted input. Moolvy Code is designed so that a malicious reply can't reach your system:

- **Sandboxed renderer.** `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`. The UI has no access to Node.js or the file system.
- **Tiny, validated IPC surface.** The preload exposes a handful of functions. The main process only accepts calls from our own page, and validates every argument (URL scheme, message shape, image data URLs, limits).
- **Strict Content-Security-Policy** in production: `default-src 'none'`, scripts only from the app itself, `connect-src 'none'`, no frames, no objects, no forms.
- **All network access lives in the main process.** The renderer can't make requests, so injected content can't exfiltrate data.
- **No HTML from the model.** Replies are rendered as React text; LaTeX goes through KaTeX with `trust: false` and size/expansion limits.
- **Navigation locked.** The window can't navigate away from the app; `window.open` and links only open `http(s)`/`mailto` in the system browser; `<webview>` is disabled.
- **Permissions denied** (camera, microphone, geolocation, notifications…), except sanitized clipboard writes for the copy button.
- **Attachments stay local.** Files are read in the UI, binary files are rejected, size is limited, images are downscaled. Nothing is uploaded anywhere except to the model server you configured.
- **Single instance** and DevTools disabled in packaged builds.
- **Supply chain:** CI runs `npm audit` and builds on every push; Dependabot keeps Electron and dependencies current. Keep Electron updated, it is the most important protection.

## Your responsibilities

- The base URL decides where your chats go. Point it only at servers you trust. For a remote server use `https`.
- Local servers (Ollama, LM Studio, llama.cpp) listen on `localhost` by default. Don't expose them to the internet without authentication.