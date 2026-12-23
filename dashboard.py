#!/usr/bin/env python3
r"""一键生成并打开知识看板。

自动识别布局：
  <root>/知识库/知识点 + <root>/tools/knowledge.py
  <root>/knowledge-base/用户库/知识点 + <root>/knowledge-base/模板库/知识系统/knowledge.py
  <root>/数据/knowledge-base/...（工作区）

用法：
  python dashboard.py           # 生成并打开
  python dashboard.py --no-open # 只生成
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORKSPACE = ROOT / "数据" if (ROOT / "数据").is_dir() else ROOT


def find_knowledge_py() -> Path | None:
    candidates = [
        ROOT / "tools" / "knowledge.py",
        ROOT / "knowledge-base" / "模板库" / "知识系统" / "knowledge.py",
        ROOT / "数据" / "knowledge-base" / "模板库" / "知识系统" / "knowledge.py",
        ROOT / "模板库" / "知识系统" / "knowledge.py",
    ]
    for path in candidates:
        if path.exists():
            return path
    for path in ROOT.rglob("knowledge.py"):
        if ".git" not in path.parts:
            return path
    return None


def find_knowledge_dir() -> Path | None:
    candidates = [
        ROOT / "知识库" / "知识点",
        ROOT / "knowledge-base" / "用户库" / "知识点",
        ROOT / "数据" / "knowledge-base" / "用户库" / "知识点",
        ROOT / "用户库" / "知识点",
    ]
    for path in candidates:
        if path.is_dir():
            return path
    for path in ROOT.rglob("知识点"):
        if path.is_dir() and ".git" not in path.parts:
            return path
    return None


def open_file(path: Path) -> None:
    if sys.platform.startswith("win"):
        os.startfile(path)  # type: ignore[attr-defined]
    elif sys.platform == "darwin":
        subprocess.run(["open", str(path)], check=False)
    else:
        subprocess.run(["xdg-open", str(path)], check=False)


def main() -> int:
    kpy = find_knowledge_py()
    kdir = find_knowledge_dir()
    if not kpy:
        print("缺 knowledge.py：tools/ 或 knowledge-base/模板库/知识系统/")
        return 1
    if not kdir:
        print("缺知识点目录：知识库/知识点 或 knowledge-base/用户库/知识点")
        return 1

    cmd = [sys.executable, str(kpy), "web", "--workspace", str(WORKSPACE), "--knowledge", str(kdir)]
    print("RUN", " ".join(cmd))
    result = subprocess.run(cmd)
    if result.returncode != 0:
        return result.returncode

    target = kdir / "看板.html"
    if not target.exists():
        print(f"未生成：{target}")
        return 1
    print(f"OK {target}")
    if "--no-open" not in sys.argv:
        open_file(target)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
