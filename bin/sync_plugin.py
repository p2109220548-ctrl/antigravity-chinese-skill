#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""将 antigravity-chinese-skill 安装或同步到本机 Antigravity 全局插件目录并校验 SHA-256。

源目录只读复制，安装目录只接受本脚本写入。复制后逐文件比对 SHA-256，缺文件
或哈希不符即失败。``--dry-run`` 只打印计划，``--verify-only`` 只做比对。
仓库专用目录（``.github``、``tests``、``dist``）与文档目录不会写入安装目录。
"""

import argparse
import hashlib
import shutil
import sys
from pathlib import Path

SOURCE_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_TARGET = Path.home() / ".gemini" / "config" / "plugins" / "antigravity-chinese-skill"

SKIP_DIRS = {
    "__pycache__",
    ".git",
    ".github",
    ".idea",
    ".vscode",
    "docs",
    "tests",
    "dist",
}
SKIP_SUFFIXES = {".pyc", ".pyo", ".log"}
SKIP_NAMES = {".DS_Store", "Thumbs.db"}
CHUNK = 1 << 16


def configure_stdout():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(CHUNK), b""):
            digest.update(chunk)
    return digest.hexdigest()


def collect(root: Path):
    items = []
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if path.suffix.lower() in SKIP_SUFFIXES or path.name in SKIP_NAMES:
            continue
        items.append(rel)
    return items


def verify(source: Path, target: Path, files):
    problems = []
    for rel in files:
        s, d = source / rel, target / rel
        if not d.is_file():
            problems.append(("缺失", rel, "", ""))
            continue
        sh, dh = sha256_of(s), sha256_of(d)
        if sh != dh:
            problems.append(("不一致", rel, sh[:12], dh[:12]))
    expected = set(files)
    if target.is_dir():
        for path in sorted(target.rglob("*")):
            if not path.is_file():
                continue
            rel = path.relative_to(target)
            if any(part in SKIP_DIRS for part in rel.parts) or path.suffix.lower() in SKIP_SUFFIXES:
                continue
            if path.name in SKIP_NAMES:
                continue
            if rel not in expected:
                problems.append(("多余", rel, "", ""))
    return problems


def main(argv=None):
    configure_stdout()
    parser = argparse.ArgumentParser(description="安装并校验 antigravity-chinese-skill 插件。")
    parser.add_argument("--target", default=str(DEFAULT_TARGET), help="目标插件目录，默认 ~/.gemini/config/plugins/antigravity-chinese-skill")
    parser.add_argument("--source", default=str(SOURCE_ROOT), help="源目录，默认取脚本上一级")
    parser.add_argument("--dry-run", action="store_true", help="只预览文件清单，不写入")
    parser.add_argument("--verify-only", action="store_true", help="只校验哈希，不复制")
    args = parser.parse_args(argv)

    source = Path(args.source).resolve()
    target = Path(args.target).resolve()
    if source == target or source in target.parents:
        print("[错误] 目标目录不能与源目录相同或位于其内部。")
        return 2

    files = collect(source)
    print(f"源目录：{source}")
    print(f"目标目录：{target}")
    print(f"文件数：{len(files)}")

    if args.verify_only:
        if not target.is_dir():
            print("[失败] 目标目录不存在。")
            return 1
        problems = verify(source, target, files)
        if problems:
            print(f"[失败] 发现 {len(problems)} 项差异。")
            for row in problems:
                print(" ", row)
            return 1
        print(f"[通过] {len(files)} 个文件哈希一致。")
        return 0

    if args.dry_run:
        for rel in files:
            print(f"  {rel.as_posix()}")
        return 0

    target.mkdir(parents=True, exist_ok=True)
    for rel in files:
        dst_file = target / rel
        dst_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source / rel, dst_file)

    problems = verify(source, target, files)
    if problems:
        print(f"[失败] 同步后发现 {len(problems)} 项差异。")
        return 1
    print(f"[通过] 已同步 {len(files)} 个文件，哈希全部一致。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
