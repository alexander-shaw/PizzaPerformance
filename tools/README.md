# tools/logtool.py: AI conversation logs for HW4

Turns conversation exports **that you provide** into the Markdown log files in
`hw4/logs/`. It runs locally, uses only the Python standard library, and has
nothing to do with the k6 scripts. It never invents or rewrites a message: if an
export is incomplete, it says where and writes nothing.

The log files, the raw exports and `.import-state.json` stay on your machine.
`.gitignore` keeps everything in `hw4/logs/` except its README out of the public
repository. Submit the generated `.md` files directly.

## 1. Export formats

Each message starts with a marker at the beginning of a line; everything up to the
next marker belongs to that message. `--format auto` (the default) picks the format
for each file from the markers it contains:

| `--format`    | User prompt starts with | Reply starts with         |
| ------------- | ----------------------- | ------------------------- |
| `claude-code` | `❯ `                    | `⏺ ` (each part of a reply) |
| `chatgpt`     | `You said:`             | `ChatGPT said:`           |
| `plain`       | `USER:` `User:` `Human:` | `ASSISTANT:` `Assistant:` `Claude:` |

Consecutive reply markers belong to one reply: a Claude Code reply with several
`⏺` parts (text, tool calls) is kept as one response, with its tool output lines.
For another format, pass regular expressions (group 1 = text on the marker line), for
example `--user-marker '^> (.*)$' --assistant-marker '^● (.*)$'`.

Lines before the first marker (an export header, for example) are not part of any
message. They are reported as a warning, not imported.

## 2. Check, then import

From the project root (raw exports can sit in `hw4/logs/exports/`, also ignored):

```
python3 tools/logtool.py check hw4/logs/exports/session-1.txt     # writes nothing
python3 tools/logtool.py import hw4/logs/exports/session-1.txt hw4/logs/exports/chatgpt.txt
```

- `check` lists every incomplete entry, with the export line where it starts and the
  first line of its prompt: a prompt with no reply, an empty reply, or a reply with no
  prompt. Exit code 0 means ready to import.
- `import` runs the same check first. **If any export has a problem, nothing is
  written**, so a prompt is never dropped from the log. Supply a corrected export,
  then import again. `import --dry-run` reports without writing.
- Files are processed in the order given (`--sort-by-mtime` orders them by
  modification time instead).
- 10 prompts per file. A new file is named `HH-MM-SS.md` from the local time it is
  created. The last file stays open, and the next import keeps filling it.
- Existing files are only appended to. A pair that was already imported (same
  prompt and reply) is skipped, so importing an export twice is safe.
- `hw4/logs/.import-state.json` remembers the files, the file being filled and the
  imported pairs. Do not edit it by hand.

## 3. Validate

```
python3 tools/logtool.py validate
```

For each log file it checks:
- the name is `HH-MM-SS.md`;
- the prompt numbers run 1, 2, 3 ... without gaps;
- every prompt has its `## Prompt N` and `### Response N` sections, and the response is not empty;
- every file except the last has exactly 10 prompts.

Exit code 0 means OK.
