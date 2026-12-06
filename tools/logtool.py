#!/usr/bin/env python3
"""Organize exported AI conversations into the HW4 log files (standard library only).

Commands:
  check FILE [FILE ...]    validate exports and list every incomplete entry; writes nothing
  import FILE [FILE ...]   validate, then append the prompt/reply pairs (nothing is
                           written if any export has a problem)
  validate                 check the log files that exist

Input: plain-text exports, processed in the order given on the command line.
Each message starts with a marker line; everything up to the next marker is the
message, copied as is (only blank lines at its very start and end are trimmed).
Marker formats (--format, default auto: chosen per file from the markers it contains):
  claude-code   "❯ " starts a user prompt, "⏺ " starts (part of) a reply
  chatgpt       "You said:" starts a user prompt, "ChatGPT said:" a reply
  plain         USER: / User: / Human:  and  ASSISTANT: / Assistant: / Claude:
Text may follow the marker on the same line. --user-marker / --assistant-marker
(regular expressions, optional group 1 = text on the marker line) override the format.

Output: Markdown files of 10 prompts each in the logs directory, named HH-MM-SS.md
from the local time the file is created. Existing files are only appended to,
never rewritten. State (which pairs were already imported, which file is being
filled) is kept in .import-state.json.
"""

import argparse
import hashlib
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path

PER_FILE = 10
STATE_NAME = '.import-state.json'
FORMATS = {
    'claude-code': (r'^❯ ?(.*)$', r'^⏺ ?(.*)$'),
    'chatgpt': (r'^You said:[ \t]?(.*)$', r'^ChatGPT said:[ \t]?(.*)$'),
    'plain': (r'^(?:USER|User|Human):[ \t]?(.*)$', r'^(?:ASSISTANT|Assistant|Claude):[ \t]?(.*)$'),
}
NAME_RE = re.compile(r'^\d{2}-\d{2}-\d{2}\.md$')
MARK_RE = re.compile(r'^<!-- prompt (\d+)\b.*-->$', re.M)
DEFAULT_LOGS = Path(__file__).resolve().parent.parent / 'hw4' / 'logs'


def trim_blank_lines(lines):
    while lines and not lines[0].strip():
        lines = lines[1:]
    while lines and not lines[-1].strip():
        lines = lines[:-1]
    return '\n'.join(lines)


def detect_format(path):
    """claude-code or chatgpt if the file has their user marker, otherwise plain."""
    with open(path, encoding='utf-8') as f:
        text = f.read()
    for name in ('claude-code', 'chatgpt'):
        if re.search(FORMATS[name][0], text, re.M):
            return name
    return 'plain'


def first_line(text, width=70):
    line = text.strip().splitlines()[0].strip() if text.strip() else ''
    return line if len(line) <= width else line[:width - 3] + '...'


def parse_export(path, user_re, assistant_re):
    """Return (pairs, problems, warnings). A pair is (user, reply, source_line)."""
    problems, warnings = [], []
    messages = []  # [role, first_line_no, [lines]]
    preamble = 0
    with open(path, encoding='utf-8') as f:
        for no, raw in enumerate(f, 1):
            line = raw.rstrip('\n').rstrip('\r')
            m_user = user_re.match(line)
            m_asst = None if m_user else assistant_re.match(line)
            m = m_user or m_asst
            if m:
                first = m.group(1) if m.re.groups and m.group(1) else ''
                messages.append(['user' if m_user else 'assistant', no, [first] if first else []])
            elif messages:
                messages[-1][2].append(line)
            elif line.strip():
                preamble += 1
    if preamble:
        warnings.append(f'{path}: {preamble} non-empty line(s) before the first marker are not '
                        'part of any message (export header?) and were not imported')

    pairs = []
    i = 0
    while i < len(messages):
        role, no, lines = messages[i]
        text = trim_blank_lines(lines)
        if role == 'assistant':
            problems.append(f'{path}:{no}: assistant reply with no user prompt before it')
            i += 1
            continue
        if not text:
            problems.append(f'{path}:{no}: empty user prompt')
        replies = []
        j = i + 1
        while j < len(messages) and messages[j][0] == 'assistant':
            replies.append(trim_blank_lines(messages[j][2]))
            j += 1
        reply = '\n\n'.join(r for r in replies if r)
        if not replies:
            problems.append(f'{path}:{no}: user prompt has no assistant reply: "{first_line(text)}"')
        elif not reply:
            problems.append(f'{path}:{no}: assistant reply is empty: "{first_line(text)}"')
        else:
            pairs.append((text, reply, no))
        i = j
    if not messages:
        problems.append(f'{path}: no markers found (check the export format or the marker options)')
    return pairs, problems, warnings


def pair_hash(user, reply):
    return hashlib.sha256((user + '\0' + reply).encode('utf-8')).hexdigest()


def load_state(logs):
    path = logs / STATE_NAME
    if not path.exists():
        return {'files': [], 'current': None, 'count': 0, 'hashes': []}
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save_state(logs, state):
    tmp = logs / (STATE_NAME + '.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(state, f, indent=2)
    os.replace(tmp, logs / STATE_NAME)


def count_prompts(path):
    return len(MARK_RE.findall(path.read_text(encoding='utf-8')))


def create_log_file(logs):
    """Create a new log file named HH-MM-SS.md without overwriting anything."""
    while True:
        now = datetime.now()
        path = logs / now.strftime('%H-%M-%S.md')
        try:
            with open(path, 'x', encoding='utf-8') as f:
                f.write(f'# AI Conversation Log — {path.stem}\n\nDate: {now:%Y-%m-%d}\n\n')
            return path
        except FileExistsError:
            time.sleep(1)  # name taken this second: try the next one


def read_exports(args):
    """Parse every export. Return (pairs, problems, warnings)."""
    all_pairs, problems, warnings = [], [], []
    files = list(args.files)
    if args.sort_by_mtime:
        files.sort(key=lambda p: os.path.getmtime(p))
    for path in files:
        fmt = args.format if args.format != 'auto' else detect_format(path)
        user_pat, asst_pat = FORMATS[fmt]
        user_re = re.compile(args.user_marker or user_pat)
        assistant_re = re.compile(args.assistant_marker or asst_pat)
        pairs, probs, warns = parse_export(path, user_re, assistant_re)
        custom = ' (custom markers)' if args.user_marker or args.assistant_marker else ''
        print(f'{path}: format {fmt}{custom}, {len(pairs)} complete pair(s), {len(probs)} problem(s)')
        all_pairs += [(u, r, f'{path}:{no}') for u, r, no in pairs]
        problems += probs
        warnings += warns
    for w in warnings:
        print('warning: ' + w)
    if problems:
        print(f'{len(problems)} problem(s), listed with the export line where the entry starts:')
        for p in problems:
            print('  ' + p)
    return all_pairs, problems, warnings


def cmd_check(args):
    _, problems, _ = read_exports(args)
    if problems:
        print('Not ready to import: supply corrected exports for the entries above. Nothing was written.')
        return 1
    print('OK: every entry has a prompt and a reply. Nothing was written.')
    return 0


def cmd_import(args):
    logs = Path(args.logs_dir)
    logs.mkdir(parents=True, exist_ok=True)

    state = load_state(logs)
    if state['current']:
        current = logs / state['current']
        if not current.exists():
            sys.exit(f'error: current log {current} is missing; not guessing. Fix or remove {STATE_NAME}.')
        found = count_prompts(current)
        if found != state['count']:
            sys.exit(f'error: {current} has {found} prompts but the state says {state["count"]}; not guessing.')

    all_pairs, problems, _ = read_exports(args)
    if problems:
        # Importing only the complete pairs would drop prompts from the log, so refuse.
        sys.exit('Nothing was written. Supply corrected exports for the entries above, then import again.')

    known = set(state['hashes'])
    new_pairs, dupes = [], 0
    for user, reply, src in all_pairs:
        h = pair_hash(user, reply)
        if h in known:
            dupes += 1
            print(f'skip duplicate: {src}')
            continue
        known.add(h)
        new_pairs.append((user, reply, src, h))

    if args.dry_run:
        print(f'dry run: {len(new_pairs)} new pair(s), {dupes} duplicate(s); nothing written')
        return

    written = []
    for user, reply, src, h in new_pairs:
        if not state['current'] or state['count'] >= PER_FILE:
            path = create_log_file(logs)
            state['files'].append(path.name)
            state['current'], state['count'] = path.name, 0
            save_state(logs, state)
        n = state['count'] + 1
        entry = (f'<!-- prompt {n} | source: {os.path.basename(src)} -->\n'
                 f'## Prompt {n}\n\n{user}\n\n### Response {n}\n\n{reply}\n\n')
        with open(logs / state['current'], 'a', encoding='utf-8') as f:
            f.write(entry)
        state['count'] = n
        state['hashes'].append(h)
        save_state(logs, state)
        written.append(f'{state["current"]} prompt {n}')

    print(f'imported {len(written)} pair(s), skipped {dupes} duplicate(s)')
    for w in written:
        print('  ' + w)
    if state['current']:
        print(f'current log: {state["current"]} ({state["count"]}/{PER_FILE})')


def cmd_validate(args):
    logs = Path(args.logs_dir)
    state = load_state(logs)
    ordered = state['files']
    on_disk = sorted(p.name for p in logs.glob('*.md') if p.name != 'README.md')
    ok = True

    for name in on_disk:
        if name not in ordered:
            print(f'{name}: not created by the importer (not in {STATE_NAME})')
            ok = False
    for name in ordered:
        if name not in on_disk:
            print(f'{name}: listed in {STATE_NAME} but missing')
            ok = False

    for i, name in enumerate(n for n in ordered if n in on_disk):
        path = logs / name
        text = path.read_text(encoding='utf-8')
        numbers = [int(n) for n in MARK_RE.findall(text)]
        last = name == ordered[-1]
        issues = []
        if not NAME_RE.match(name):
            issues.append('name is not HH-MM-SS.md')
        if numbers != list(range(1, len(numbers) + 1)):
            issues.append(f'prompt numbers not continuous: {numbers}')
        if len(numbers) > PER_FILE:
            issues.append(f'{len(numbers)} prompts (more than {PER_FILE})')
        if not last and len(numbers) != PER_FILE:
            issues.append(f'{len(numbers)} prompts; a completed file needs {PER_FILE}')
        chunks = MARK_RE.split(text)[1:]  # number, body, number, body, ...
        for n, body in zip(chunks[0::2], chunks[1::2]):
            if f'## Prompt {n}\n' not in body:
                issues.append(f'prompt {n}: missing "## Prompt {n}" heading')
            if f'### Response {n}\n' not in body:
                issues.append(f'prompt {n}: missing "### Response {n}" heading')
            elif not body.split(f'### Response {n}\n', 1)[1].strip():
                issues.append(f'prompt {n}: empty response')
        status = 'current (may be incomplete)' if last else 'complete'
        print(f'{name}: {len(numbers)} prompt(s), {status}')
        for issue in issues:
            print('  - ' + issue)
            ok = False

    if not ordered and not on_disk:
        print('no log files yet')
    print('OK' if ok else 'problems found')
    return 0 if ok else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--logs-dir', default=str(DEFAULT_LOGS), help=f'default: {DEFAULT_LOGS}')
    sub = parser.add_subparsers(dest='command', required=True)

    chk = sub.add_parser('check', help='validate exports and list incomplete entries; writes nothing')
    imp = sub.add_parser('import', help='validate, then append prompt/reply pairs from exported text files')
    for p in (chk, imp):
        p.add_argument('files', nargs='+')
        p.add_argument('--format', choices=['auto'] + list(FORMATS), default='auto',
                       help='marker format (default: auto, chosen per file)')
        p.add_argument('--user-marker', help='regular expression; overrides the format')
        p.add_argument('--assistant-marker', help='regular expression; overrides the format')
        p.add_argument('--sort-by-mtime', action='store_true', help='order files by modification time')
    imp.add_argument('--dry-run', action='store_true', help='parse and report only')

    sub.add_parser('validate', help='check the existing log files')

    args = parser.parse_args()
    if args.command == 'import':
        cmd_import(args)
    elif args.command == 'check':
        sys.exit(cmd_check(args))
    else:
        sys.exit(cmd_validate(args))


if __name__ == '__main__':
    main()
