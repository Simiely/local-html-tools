#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""唯一构建脚本：只做内联拼装，不做任何文本替换式补丁。
   输入 src/shell.html + src/app.js → 输出单文件 HTML（file:// 双击即用）。"""
import pathlib, hashlib, sys
ROOT = pathlib.Path(__file__).resolve().parent
shell = (ROOT/'src/shell.html').read_text(encoding='utf-8')
app   = (ROOT/'src/app.js').read_text(encoding='utf-8')
assert shell.count('/*__APP_JS__*/') == 1, '占位符必须唯一'
out = shell.replace('/*__APP_JS__*/', app)
dst = ROOT/'本地预览器.html'
dst.write_text(out, encoding='utf-8')
h = hashlib.sha256(dst.read_bytes()).hexdigest()
print(f'构建 {dst.name} {dst.stat().st_size} B sha256 {h[:16]}')
print('替换式补丁语句数: 0（仅 1 处占位符内联）')
