#!/usr/bin/env python3
"""Publish the site's CSS and JavaScript under names that change with their contents.

Edit the files in _src/, then run this from anywhere:

    python3 _tools/assets.py            write assets/<name>.<hash>.<ext> and point every page at them
    python3 _tools/assets.py --check    change nothing; fail if a page or a file is out of date

Why: the host caches pages, styles and scripts separately (10 minutes on GitHub Pages), so a returning visitor
could get a new page with old styles, or the reverse. A name that changes with the contents makes every page load
exactly the files it was written for.

Old files stay, because a page cached just before a release still asks for them. This script never deletes: it lists
the files no page uses, which are safe to remove from the release after the one that stopped using them.
Folders that start with an underscore are not published by GitHub Pages.
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ["site.css", "menu.js", "motion.js", "hero-demo.js"]
SKIP = {"_src", "_tools", "_concepts", "assets", ".git", ".claude"}


def pages():
    for page in sorted(ROOT.rglob("*.html")):
        if not SKIP & set(page.relative_to(ROOT).parts):
            yield page


def main():
    check = "--check" in sys.argv[1:]
    problems, current = [], {}
    for name in SOURCES:
        data = (ROOT / "_src" / name).read_bytes()
        stem, ext = name.rsplit(".", 1)
        target = ROOT / "assets" / f"{stem}.{hashlib.sha256(data).hexdigest()[:10]}.{ext}"
        current[name] = target
        if target.exists() and target.read_bytes() == data:
            continue
        if check:
            problems.append(f"{target.relative_to(ROOT)} is missing or differs from _src/{name}")
        else:
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(data)
            print(f"wrote {target.relative_to(ROOT)}")

    # href="/site.css", href="/assets/site.0123456789.css" and the same for scripts
    ref = re.compile(r'((?:href|src)=")/(?:assets/)?(site|menu|motion|hero-demo)(?:\.[0-9a-f]{10})?\.(css|js)(")')
    for page in pages():
        text = page.read_text(encoding="utf-8")
        new = ref.sub(lambda m: f"{m[1]}/{current[f'{m[2]}.{m[3]}'].relative_to(ROOT).as_posix()}{m[4]}", text)
        if new == text:
            continue
        if check:
            problems.append(f"{page.relative_to(ROOT)} points at old files")
        else:
            page.write_text(new, encoding="utf-8")
            print(f"updated {page.relative_to(ROOT)}")

    in_use = set(current.values())
    for old in sorted((ROOT / "assets").glob("*.*")):
        if old not in in_use and re.search(r"\.[0-9a-f]{10}\.(css|js)$", old.name):
            print(f"not used by any page: {old.relative_to(ROOT)}")
    for problem in problems:
        print(f"OUT OF DATE: {problem}")
    if check and not problems:
        print("Every page uses the current files.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
