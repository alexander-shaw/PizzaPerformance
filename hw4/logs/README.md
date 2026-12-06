# AI Logs: CPT_S 422 Homework 4 (k6 Performance Testing)

The assignment asks for "the full conversations with every AI tool you use for this
homework" as PDF, Word or Markdown. This folder is where those Markdown logs are
built, **on your machine only**: the repository is public, so `.gitignore` keeps
everything here except this README out of Git. Submit the generated `.md` files
directly to Canvas.

## Rules

1. **Verbatim only.** The logs hold the actual prompts and the complete AI replies,
   including tool calls, commands and output, exactly as exported. Nothing is
   summarized, reconstructed or invented.
2. **10 prompts per file.** Every completed log file holds exactly 10 user prompts,
   each followed by its reply. The last file may hold fewer.
3. **File names:** `HH-MM-SS.md`, the local time the file was created
   (for example `15-35-07.md`).
4. **Never overwrite.** Files are only appended to, and only while they hold fewer
   than 10 prompts.
5. **Nothing is dropped.** If an export is missing a reply (or has an empty one), the
   import stops and lists the entry. Fix the export; do not import around it.
6. **Student observations are the student's.** The AI does not write observations,
   results or opinions for you. k6 output stays exactly as k6 printed it.

`tools/logtool.py` applies rules 2 to 5; see `tools/README.md` for its details.

## Procedure

1. **Export the conversation** at the end of each session (and before a long one is
   compacted):
   - Claude Code CLI: `/export`, then save to a file. In the VS Code extension, resume
     the session in a terminal with `claude --resume` and export there.
   - ChatGPT: open the conversation, select all, copy, and paste into a text file.
     Each message must start with `You said:` or `ChatGPT said:` (ChatGPT's own
     labels when copied).
2. **Save the raw export** under `hw4/logs/exports/` (ignored by Git), for example
   `exports/claude-2026-12-05.txt` or `exports/chatgpt-plan.txt`.
3. **Check it** (writes nothing):

   ```
   python3 tools/logtool.py check hw4/logs/exports/claude-2026-12-05.txt
   ```

   Every incomplete entry is listed with its line in the export and the first line of
   its prompt. Re-export or correct the export until `check` reports OK.
4. **Import** the exports in conversation order (Claude Code and ChatGPT alike):

   ```
   python3 tools/logtool.py import hw4/logs/exports/chatgpt-plan.txt hw4/logs/exports/claude-2026-12-05.txt
   ```

5. **Validate** the log files:

   ```
   python3 tools/logtool.py validate
   ```

6. **Submit** every `hw4/logs/HH-MM-SS.md` file, in name order (or convert them to one PDF).

## Status

- **No log files have been generated yet.**
- The first Claude Code export, `hw4/logs/session-1`, had 99 prompts, but 37 of them
  had no reply in the export. It is no longer in this folder and was never imported,
  so a complete re-export is still needed.
- No ChatGPT exports have been supplied yet.
