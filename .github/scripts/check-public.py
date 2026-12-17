"""Check PR metadata and every new commit. Use --worktree for a local preflight."""
import os
from pathlib import Path
import re
import subprocess
import sys
import unicodedata

# Escape the literal markers so the scanner can also check itself.
RULES = {
    "private path": r"\x2einternal/",
    "home path": r"\x7e/",
    "local path": r"(?<!/api)\x2fUsers/",
    "message id": r"\bm_[0-9a-f]{8}\b",
    "pane id": r"\bp[0-9]{3}\b",
    "agent name": r"b\x2daffitor-|\bcos-(board|monitor|affitor|oa|pidot|repo)\b",
    "private repository": r"\baffiliate-(?:cms|dashboard|docs-port)\b|\bAffitor/affitor(?![\w-])",
    "Vietnamese text": r"[\u0103\u0111\u01a1\u01b0\u0129\u0169\u1ea0-\u1ef9]",
}
PATTERNS = {name: re.compile(pattern, re.I) for name, pattern in RULES.items()}
PROTECTED = re.compile(r"(^|/|[-_])(pricing|payouts?|terms)([._/-]|$)", re.I)
ISSUES = []


def scan(label, text):
    text = unicodedata.normalize("NFC", text)
    for name, rule in PATTERNS.items():
        match = rule.search(text)
        if match:
            line = text.count("\n", 0, match.start()) + 1
            ISSUES.append(f"{label} line {line}: {name}")


def git(*args):
    return subprocess.check_output(["git", *args])


def check_blob(label, data):
    if b"\0" not in data:
        scan(label, data.decode("utf-8", errors="replace"))


def committed_files(base, head, maintainer):
    for sha in (base, head):
        if not re.fullmatch(r"[0-9a-f]{40}", sha):
            raise ValueError("Expected commit SHA")
    seen = set()
    for revision in git("rev-list", f"{base}..{head}").decode().splitlines():
        scan(f"Commit {revision[:8]}", git("log", "-1", "--format=%B", revision).decode(errors="replace"))
        # Inspect exact Git objects, including superseded versions. Disabling rename
        # detection checks deletions and additions against the same path policy.
        changes = git("diff-tree", "--root", "-r", "--no-commit-id", "--diff-merges=first-parent",
                      "--no-renames", "--no-abbrev", "-z", revision).split(b"\0")
        for metadata, name in zip(changes[::2], changes[1::2]):
            _, mode, _, oid, action = metadata.decode().split()
            path = os.fsdecode(name)
            label = f"{revision[:8]} {ascii(path)}"
            if not maintainer and (
                not path.startswith("content/") or PROTECTED.search(path)
                or mode not in {"100644", "000000"}
            ):
                ISSUES.append(f"{label}: community changes are limited to standard content files")
            if action == "D":
                continue
            scan(f"Path {revision[:8]}", path)
            if oid in seen or mode == "160000":
                continue
            seen.add(oid)
            check_blob(label, git("cat-file", "blob", oid))
    print(f"Checked {len(seen)} new file versions")


def preflight():
    paths = git("ls-files", "--modified", "--others", "--exclude-standard", "-z")
    staged = git("diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z")
    for name in set(paths.split(b"\0") + staged.split(b"\0")) - {b""}:
        path = Path(os.fsdecode(name))
        if path.is_symlink():
            scan("Symlink target", os.readlink(path))
        elif path.is_file():
            scan("File path", str(path))
            check_blob(ascii(str(path)), path.read_bytes())


if __name__ == "__main__":
    for field in ("PR_TITLE", "PR_BODY"):
        scan(field, os.environ.get(field, ""))
    if sys.argv[1:] == ["--worktree"]:
        preflight()
    else:
        committed_files(os.environ["PR_BASE"], os.environ["PR_HEAD"],
                        os.environ.get("PR_ASSOCIATION") in {"OWNER", "MEMBER", "COLLABORATOR"})
    for issue in ISSUES:
        print("::error::" + issue.replace("%", "%25"))
    sys.exit(1 if ISSUES else 0)
