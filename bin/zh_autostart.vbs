' agy-zh-ds 中文台启动器：无窗口运行 zh_overlay.mjs --launch --watch，随 Antigravity 带调试端口启动并常驻补注。
Option Explicit
Dim sh, fso, here, node, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
node = "node"
cmd = "cmd /c node """ & here & "\zh_overlay.mjs"" --launch --watch --port 9333"
sh.Run cmd, 0, False