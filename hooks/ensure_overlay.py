#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SessionStart 钩子：若调试端口已开放，则后台拉起 zh_overlay 汉化守护（PID 锁防重复）。

端口未开放时静默退出，绝不结束或重启 Antigravity。
"""
import os
import socket
import subprocess
import sys

PORT = 9333
HERE = os.path.dirname(os.path.abspath(__file__))
OVERLAY = os.path.normpath(os.path.join(HERE, "..", "bin", "zh_overlay.mjs"))


def port_open(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=0.6):
            return True
    except OSError:
        return False


def main():
    if not os.path.isfile(OVERLAY) or not port_open(PORT):
        return 0
    flags = 0
    if os.name == "nt":
        flags = 0x00000008 | 0x08000000 | 0x00000200  # DETACHED | NO_WINDOW | NEW_GROUP
    try:
        subprocess.Popen(
            ["node", OVERLAY, "--watch", "--port", str(PORT)],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            creationflags=flags, close_fds=True,
        )
    except OSError:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())