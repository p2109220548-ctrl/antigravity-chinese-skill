# 把 Antigravity 开始菜单/桌面快捷方式改为走 zh_autostart.vbs（自动带调试端口并常驻汉化）。
# 用法：powershell -File install_autostart.ps1 [-Uninstall]；原快捷方式备份为 .lnk.agybak，可一键还原。
param([switch]$Uninstall)
$vbs = Join-Path $PSScriptRoot 'zh_autostart.vbs'
$exe = "$env:LOCALAPPDATA\Programs\antigravity\Antigravity.exe"
$dirs = @("$env:APPDATA\Microsoft\Windows\Start Menu\Programs", [Environment]::GetFolderPath('Desktop'))
$sh = New-Object -ComObject WScript.Shell
foreach ($d in $dirs) {
  $lnk = Join-Path $d 'Antigravity.lnk'
  $bak = "$lnk.agybak"
  if ($Uninstall) {
    if (Test-Path $bak) { Move-Item $bak $lnk -Force; "已还原 $lnk" }
    continue
  }
  if (-not (Test-Path $lnk)) { continue }
  if (-not (Test-Path $bak)) { Copy-Item $lnk $bak }
  $s = $sh.CreateShortcut($lnk)
  $s.TargetPath = "$env:WINDIR\System32\wscript.exe"
  $s.Arguments = '"' + $vbs + '"'
  $s.WorkingDirectory = Split-Path $exe
  $s.IconLocation = "$exe,0"
  $s.WindowStyle = 7
  $s.Save()
  "已改写 $lnk"
}