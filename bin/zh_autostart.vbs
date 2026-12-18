' agy-zh-ds launcher: run --launch --notify first, then --watch hidden (ASCII only for WSH).
Option Explicit
Dim sh, fso, here, launchCmd, watchCmd, code
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
here = fso.GetParentFolderName(WScript.ScriptFullName)
launchCmd = "cmd /c node """ & here & "\zh_overlay.mjs"" --launch --notify --port 9333"
code = sh.Run(launchCmd, 0, True)
If code = 0 Then
  watchCmd = "cmd /c node """ & here & "\zh_overlay.mjs"" --watch --port 9333"
  sh.Run watchCmd, 0, False
ElseIf code <> 1 And code <> 3 And code <> 4 Then
  MsgBox "Failed to run zh_overlay.mjs (exit code " & code & ")." & vbCrLf & "Please ensure Node.js (>= 22) is installed and in PATH.", 48, "Antigravity"
End If
