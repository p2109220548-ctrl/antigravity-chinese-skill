' agy-zh-ds launcher: run zh_overlay.mjs --launch --watch hidden (ASCII only for WSH).
Option Explicit
Dim sh, fso, here, cmd
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
cmd = "cmd /c node """ & here & "\zh_overlay.mjs"" --launch --watch --port 9333"
sh.Run cmd, 0, False