# tools/logtool.py: AI conversation logs for HW4

Organizes conversation exports **that you provide** into `hw4/logs/`. It runs
locally, uses only the Python standard library, and has nothing to do with the k6
scripts.

## 1. Prepare an export

Save the conversation as a plain-text file. Each message starts with a marker at
the beginning of a line:

```
USER: first prompt (may continue on the following lines)
ASSISTANT:
the reply, copied as is, any number of lines
USER: next prompt
ASSISTANT: next reply
```

`User:`/`Human:` and `Assistant:`/`Claude:` also work. If your export uses other
markers, pass regular expressions, for example
`--user-marker '^> (.*)$' --assistant-marker '^⏺ (.*)$'` (group 1 = text on the marker line).

## 2. Check, then import

From the project root:

```
python3 tools/logtool.py import --dry-run exports/session1.txt   # report only
python3 tools/logtool.py import exports/session1.txt exports/session2.txt
```

- Files are processed in the order given (`--sort-by-mtime` orders them by
  modification time instead).
- 10 prompts per file. A new file is named `HH-MM.md` from the local time it is
  created (`HH-MM-SS.md` if that name already exists). The last file stays open and
  the next import keeps filling it.
- Existing files are only appended to. A pair that was already imported (same
  prompt and reply) is skipped, so importing the same export twice is safe.
- If a prompt has no reply, a reply has no prompt, or a message is empty, the
  problems are listed and **nothing is written**. Fix the export, or rerun with
  `--skip-malformed` to import only the good pairs. Nothing is invented.
- `hw4/logs/.import-state.json` remembers the files, the file being filled and the
  imported pairs. Commit it with the logs and do not edit it by hand.

## 3. Validate

```
python3 tools/logtool.py validate
```

For each log file it checks the name, that prompt numbers run 1, 2, 3 ... without gaps,
that every prompt has its `## Prompt N` and `### Response N` sections with a non-empty
response, and that every file except the last has exactly 10 prompts. Exit code 0 means OK.
