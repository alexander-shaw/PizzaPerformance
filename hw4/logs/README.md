# AI Logs — CPT_S 422 Homework 4 (k6 Performance Testing)

This folder holds the full AI conversations used to build `hw4-customer.js` and
`hw4-spike.js`. The assignment counts these logs as part of the submission
("the full conversations with every AI tool you use for this homework").

## Rules

1. **Verbatim only.** Every log contains the actual user prompts and the complete
   AI responses, including tool calls, commands, command output and test
   observations. Nothing is summarized, invented or edited after the fact.
2. **10 prompts per file.** Each completed log file contains exactly 10 actual
   user prompts, each followed by the AI's full response. After the 10th prompt,
   the next prompt starts a new file.
3. **File names.** `HH-MM.md`: the local time, in 24-hour format, when the file
   was created, for example `15-35.md`. Get it with `date +%H-%M`. If that name
   already exists, wait a minute and use the new time. Never reuse a name.
4. **Never overwrite.** Existing log files are only ever appended to, and only
   while they still have fewer than 10 prompts. Completed files are never edited.
5. **Keep everything.** Debugging, clarification, failed runs and corrections
   stay in the log. They show the step-by-step work the assignment requires.
6. **Student observations are written by the student.** The AI does not write
   observations, run results or opinions on the student's behalf. Paste k6
   output exactly as k6 printed it.
7. **ChatGPT planning conversations** go in `chatgpt/` (see below).

## Manual export procedure (Claude Code)

Automatic verbatim capture is not set up, so export by hand:

1. Every 10 prompts (and at the end of every session), export the conversation:
   - **Claude Code CLI:** run `/export` and choose to save to a file or copy to the
     clipboard.
   - **VS Code extension:** if your version has no export option, copy the
     conversation from the chat panel, and expand the collapsed tool calls and
     outputs first so they get copied too.
2. Create the file: `touch "logs/$(date +%H-%M).md"`. Check first that no file
   with that name exists (`ls logs/`).
3. Paste the 10 prompt/response pairs into the file, using the template below.
4. If a session ends partway through a block of 10, keep that file open. Append
   the next prompts to it until it holds 10, then start a new file.
5. Add a row for the file to the index at the bottom of this README.

### Template for a log file

```markdown
# AI Log HH-MM
Tool: Claude Code (model: ...)   Date: YYYY-MM-DD

## Prompt 1
<exact user prompt>

### Response 1
<complete AI response, including tool calls, commands and outputs>

... (through Prompt 10 / Response 10)
```

## ChatGPT conversations (`chatgpt/`)

These are the conversations used to prepare the development plan. Export them
from ChatGPT one of two ways:

- Open each conversation, select all of it, copy it, and paste it into
  `chatgpt/<YYYY-MM-DD>-<short-topic>.md`. You can also use the
  "Share → Copy link" text, but save the full text locally, because links can
  expire.
- Or go to Settings → Data controls → Export data, and copy the relevant
  conversations from the export's `chat.html` into Markdown files here.

ChatGPT logs keep their original content. The 10-prompts-per-file rule applies
to the Claude Code logs. If you want the ChatGPT logs to follow it as well,
split them into `HH-MM.md` files the same way.

## Index

| File | Tool | Prompts | Status | Notes |
| --- | --- | ---: | --- | --- |
| | | | | |
