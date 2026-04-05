---
name: chat-with-gemini
description: Transparent multi-turn relay mode between the user and Gemini chat. Use when the user says phrases like "使用gemini聊天", "使用 gemini chat 聊天", "chat with gemini", or asks to open a Gemini chat window and forward their later messages verbatim into Gemini. Default execution path: use the local `gemini-relayd` daemon first for low-token multi-turn relay, and use direct `gemini-skill` browser calls only as a fallback when the daemon is unavailable.
---

# Chat With Gemini

## Overview

Enter a persistent Gemini relay mode for the current conversation.

In this mode:
- Open or reuse a Gemini chat session through the local `gemini-relayd`
- Switch Gemini to the `pro` model at session start
- Forward the user's later messages **verbatim** into Gemini
- Return Gemini's reply back to the current chat as directly as possible
- Stay in this mode until the user explicitly ends it

## Preferred execution path

### Default: `gemini-relayd`

Use the local daemon first:
- Health endpoint: `http://127.0.0.1:40321/health`
- Client script: `scripts/relay_client.py`

Prefer this path because it keeps Gemini multi-turn context inside the local daemon instead of the OpenClaw conversation, which reduces OpenClaw token usage.

### Fallback: direct `gemini-skill`

If `gemini-relayd` is unavailable or broken, fall back to the existing direct browser path through `gemini-skill`.

## Workflow

### 1. Enter relay mode

Trigger this skill when the user says things like:
- `使用gemini聊天`
- `使用 gemini chat 聊天`
- `chat with gemini`
- `打开一个 gemini 聊天窗口`
- `和 gemini 多轮聊天`

When entering:
1. First tell the user Gemini chat mode is about to start
2. Tell the user the normal exit commands and force-exit commands
3. Start a **fresh** Gemini relay session
4. Switch Gemini to `pro`
5. Only after successful startup, tell the user that transparent relay mode is now active

Required user-facing behavior:
- Do **not** announce entry into transparent relay mode before Gemini is actually ready
- Normal exit phrases include:
  - `结束使用gemini聊天`
  - `结束gemini chat`
  - `退出gemini聊天`
- Force-exit phrases include:
  - `强制退出gemini聊天`
  - `立即退出gemini聊天`

### 2. While relay mode is active

For each user message after activation:
1. Check whether it is an exit command
2. If not, send the user's message to Gemini **unchanged**
3. Return Gemini's cleaned reply to the user

Relay rules:
- Preserve the user's text exactly when forwarding
- Do not prepend wrappers like `用户说：`
- Do not add your own interpretation unless the user asks
- Treat the current chat as a transparent relay window
- Remove obvious Gemini UI noise from returned text when present, especially lines like `Show thinking` and `Gemini said`

### 3. Exit relay mode

End relay mode when the user says phrases like:
- `结束使用gemini聊天`
- `结束gemini chat`
- `退出gemini聊天`
- `结束 gemini chat`
- `停止和gemini聊天`
- similar clearly terminating instructions

For force-exit, also match:
- `强制退出gemini聊天`
- `立即退出gemini聊天`

When exiting:
1. Stop the relay session
2. Confirm Gemini relay mode has ended
3. Return to normal assistant behavior

## Local client script

Use this script for daemon calls:
- `scripts/relay_client.py health`
- `scripts/relay_client.py start <sessionKey>`
- `scripts/relay_client.py send <sessionKey> <text>`
- `scripts/relay_client.py stop <sessionKey>`
- `scripts/relay_client.py reset <sessionKey>`
- `scripts/relay_client.py status [sessionKey]`

Recommended session key pattern:
- `feishu:user:<open_id>` for direct Feishu chats
- More generally: `<channel>:<chat_id>` or another stable per-conversation key

## Important constraints

- Do not claim Gemini is the user's current browser tab; it is a Gemini-managed session on this machine
- Do not expose localhost or private workspace paths as if they are user-accessible links
- Do not silently leave relay mode; only exit on a clear stop instruction or unrecoverable failure
- Keep narration minimal while relay mode is active

## Example behavior

### Entry
User: `使用gemini聊天`
Assistant: `即将进入 Gemini 聊天模式。退出方式：结束使用gemini聊天 / 结束gemini chat / 退出gemini聊天；强制退出：强制退出gemini聊天 / 立即退出gemini聊天。`
Assistant: `Gemini 聊天窗口已成功打开，并已切到 pro 模型。现在进入透明传输模式。`

### Relay turn
User: `帮我解释一下量子纠缠`
Assistant: `[Gemini 的清洗后回复内容]`

### Exit
User: `结束gemini chat`
Assistant: `已结束 Gemini 聊天模式。`
