# Installs, upgrades and removes the PlateRelay daemon on Windows. No administrator rights are needed.
#
#   & ([scriptblock]::Create((irm <source>/v@VERSION@/install.ps1))) -Panel URL -Name NAME -Token TOKEN
#   platerelay upgrade --version X
#   platerelay uninstall [--purge]
#
# This script installs the release it was published with: the version and the checksum are part of it.
# It has to work in Windows PowerShell 5.1, and it is plain ASCII because that version misreads anything else.

param(
    [Parameter(Position = 0)][string]$Command = 'install',
    [string]$Panel = '',
    [string]$Token = '',
    [string]$Name = '',
    [string]$Dir = '',
    [string]$Source = '',
    [string]$Version = '',
    [string]$Sha256 = '',
    [switch]$Purge,
    [switch]$AutoStart,
    [switch]$NoColor,
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest = @()
)

# The platerelay command takes the same options on every system: --version X, --purge
for ($i = 0; $i -lt $Rest.Count; $i++) {
    switch ($Rest[$i]) {
        '--version' { $Version = $Rest[++$i] }
        '--sha256' { $Sha256 = $Rest[++$i] }
        '--source' { $Source = $Rest[++$i] }
        '--dir' { $Dir = $Rest[++$i] }
        '--purge' { $Purge = $true }
        '--no-color' { $NoColor = $true }
        default { $Command = "$Command $($Rest[$i])" }
    }
}
$Self = $MyInvocation.MyCommand.ScriptBlock.ToString()

& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'

    $ThisVersion = '@VERSION@'
    $DefaultSource = '@SOURCE@'
    $PackageSha256 = '@SHA256_windows-x86_64@'

    # Output

    $Terminal = -not [Console]::IsOutputRedirected
    # Windows Terminal draws every character; the old console window lacks the check marks and dots
    $Unicode = $Terminal -and [bool]$env:WT_SESSION
    $Color = $Terminal -and -not $NoColor -and $null -eq $env:NO_COLOR
    if ($Unicode) { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false }
    $DoneMark = if ($Unicode) { [string][char]0x2714 } else { 'OK' }
    $FailMark = if ($Unicode) { [string][char]0x2718 } else { 'FAIL' }
    $Frames = if ($Unicode) { 0x280B, 0x2819, 0x2839, 0x2838, 0x283C, 0x2834, 0x2826, 0x2827, 0x2807, 0x280F | ForEach-Object { [string][char]$_ } } else { '-', '\', '|', '/' }
    $List = @{ Action = ''; Total = 0; Finished = 0; Rows = 0; Label = ''; Clock = $null; Tick = 0 }

    function Write-Part([string]$Text, [string]$Tint = '') {
        if ($Tint -and $Color) { Write-Host $Text -NoNewline -ForegroundColor $Tint } else { Write-Host $Text -NoNewline }
    }

    # Rows are redrawn in place by moving the cursor, which every Windows console supports
    function Set-Row([int]$Up) {
        [Console]::SetCursorPosition(0, [Math]::Max(0, [Console]::CursorTop - $Up))
        $width = [Math]::Max(1, [Console]::BufferWidth - 1)
        Write-Host ("`r" + (' ' * $width) + "`r") -NoNewline
    }

    function Start-List([string]$Action, [int]$Total) {
        $List.Action = $Action; $List.Total = $Total; $List.Finished = 0; $List.Rows = 0
        Write-Host ''
        if ($Terminal) { Write-Host "[+] $Action 0/$Total" } else { Write-Host $Action }
    }

    function Start-Step([string]$Label) {
        $List.Label = $Label; $List.Rows++; $List.Tick = 0
        $List.Clock = [Diagnostics.Stopwatch]::StartNew()
        if ($Terminal) { Write-Host '' }
    }

    function Write-Row([string]$Mark, [string]$Tint, [string]$Detail) {
        $spent = $List.Clock.Elapsed.TotalSeconds.ToString('0.0', [Globalization.CultureInfo]::InvariantCulture)
        Write-Part ' '
        Write-Part $Mark $Tint
        Write-Part (' {0,-10} {1,-59} ' -f $List.Label, $Detail)
        Write-Part ('{0,5}s' -f $spent) 'DarkGray'
        Write-Host ''
    }

    function Show-Running([string]$Detail) {
        if (-not $Terminal) { return }
        Set-Row 1
        Write-Row $Frames[$List.Tick % $Frames.Count] 'Yellow' $Detail
        $List.Tick++
    }

    function Complete-Step([string]$Detail) {
        $List.Finished++
        if ($Terminal) {
            Set-Row ($List.Rows + 1)
            Write-Host "[+] $($List.Action) $($List.Finished)/$($List.Total)" -NoNewline
            [Console]::SetCursorPosition(0, [Console]::CursorTop + $List.Rows)
            Set-Row 0
        }
        Write-Row $DoneMark 'Green' $Detail
    }

    # Ends the script. Errors that a person should read are thrown as a table; anything else is a bug and shown as it is.
    function Stop-Script([string]$Message, [string[]]$Hints = @(), [int]$Code = 2) {
        Write-Part 'error:' 'Red'
        Write-Host " $Message"
        $Hints | ForEach-Object { Write-Host $_ }
        throw @{ ExitCode = $Code }
    }

    function Stop-Step([string]$Message, [string[]]$Hints = @(), [string[]]$Advice = @()) {
        if ($Terminal) { Set-Row 1 }
        Write-Part ' '
        Write-Part $FailMark 'Red'
        Write-Part (' {0,-10} ' -f $List.Label)
        Write-Part 'failed' 'Red'
        Write-Host ": $Message"
        $Hints | ForEach-Object { Write-Host ((' ' * 14) + $_) }
        if ($Advice) { Write-Host ''; $Advice | ForEach-Object { Write-Host $_ } }
        throw @{ ExitCode = 1 }
    }

    # Runs a program with the spinner in front and returns its exit code and output
    function Invoke-Program([string]$File, [string[]]$Arguments, [string]$Detail = '') {
        $start = New-Object Diagnostics.ProcessStartInfo $File
        $start.Arguments = ($Arguments | ForEach-Object { ConvertTo-Argument $_ }) -join ' '
        $start.UseShellExecute = $false
        $start.CreateNoWindow = $true
        $start.RedirectStandardOutput = $true
        $start.RedirectStandardError = $true
        $start.StandardOutputEncoding = $start.StandardErrorEncoding = New-Object System.Text.UTF8Encoding $false
        $start.EnvironmentVariables['PLATERELAY_HOME'] = $DaemonHome
        $process = [Diagnostics.Process]::Start($start)
        $out = $process.StandardOutput.ReadToEndAsync()
        $err = $process.StandardError.ReadToEndAsync()
        while (-not $process.WaitForExit(100)) { if ($Detail) { Show-Running $Detail } }
        $process.WaitForExit()
        return @{ Code = $process.ExitCode; Out = $out.Result.Trim(); Err = $err.Result.Trim() }
    }

    # Windows passes one string to a program, which splits it again: quotes and the backslashes before them need escaping
    function ConvertTo-Argument([string]$Text) {
        if ($Text -and $Text -notmatch '[\s"]') { return $Text }
        return '"' + (($Text -replace '(\\*)"', '$1$1\"') -replace '(\\+)$', '$1$1') + '"'
    }

    function Invoke-Daemon([string]$App, [string[]]$Arguments, [string]$Detail = '') {
        return Invoke-Program (Join-Path $DaemonHome "$App/$PythonExe") (@('-I', '-m', 'platerelay_daemon') + $Arguments) $Detail
    }

    function Get-LastLine([string]$Text) { return ($Text -split "`r?`n" | Select-Object -Last 1) }

    function Format-Size([long]$Bytes) {
        return ([Math]::Floor($Bytes / 100000) / 10).ToString('0.0', [Globalization.CultureInfo]::InvariantCulture) + 'MB'
    }

    # Download

    # Not Get-FileHash: Windows PowerShell does not find it when it was started from PowerShell 7
    function Get-Sha256([string]$Path) {
        $sha256 = [Security.Cryptography.SHA256]::Create()
        $file = [IO.File]::OpenRead($Path)
        try { return [BitConverter]::ToString($sha256.ComputeHash($file)).Replace('-', '').ToLowerInvariant() }
        finally { $file.Dispose(); $sha256.Dispose() }
    }

    function Test-File([string]$Path, [string]$Expected) {
        return (Test-Path -LiteralPath $Path) -and (Get-Sha256 $Path) -eq $Expected
    }

    function Assert-Address([string]$Url) {
        if ($Url -notmatch '^https://' -and $env:PLATERELAY_DEV_INSECURE -ne '1') { Stop-Script "$Url does not start with https://" }
    }

    # Continues a partial file if the server supports it
    function Save-Package([string]$Url, [string]$Partial) {
        $have = if (Test-Path -LiteralPath $Partial) { (Get-Item -LiteralPath $Partial).Length } else { 0 }
        $request = [Net.HttpWebRequest]::Create($Url)
        $request.Timeout = 10000
        $request.ReadWriteTimeout = 60000
        $request.UserAgent = 'platerelay-install'
        if ($have -gt 0) { $request.AddRange([long]$have) }
        $response = $request.GetResponse()
        try {
            $resumed = [int]$response.StatusCode -eq 206
            if (-not $resumed) { $have = 0 }
            $total = $have + $response.ContentLength
            $mode = if ($resumed) { [IO.FileMode]::Append } else { [IO.FileMode]::Create }
            $file = New-Object IO.FileStream $Partial, $mode
            try {
                $stream = $response.GetResponseStream()
                $buffer = New-Object byte[] 131072
                $shown = [Diagnostics.Stopwatch]::StartNew()
                while (($count = $stream.Read($buffer, 0, $buffer.Length)) -gt 0) {
                    $file.Write($buffer, 0, $count)
                    $have += $count
                    if ($shown.ElapsedMilliseconds -ge 100) {
                        $shown.Restart()
                        $bar = ('=' * [Math]::Floor($have * 29 / [Math]::Max($have, $total))) + '>'
                        Show-Running ('[{0,-30}] {1}/{2}' -f $bar, (Format-Size $have), (Format-Size $total))
                    }
                }
            } finally { $file.Dispose() }
            if ($response.ContentLength -ge 0 -and $have -lt $total) { throw (New-Object IO.IOException 'connection lost') }
        } finally { $response.Dispose() }
    }

    function Get-Failure([Exception]$Failure) {
        while ($Failure.InnerException -and $Failure -isnot [Net.WebException]) { $Failure = $Failure.InnerException }
        if ($Failure -isnot [Net.WebException]) { return $Failure.Message }
        if ($Failure.Response) { return "HTTP $([int]$Failure.Response.StatusCode)" }
        switch ([string]$Failure.Status) {
            'Timeout' { return 'connection timed out after 10s' }
            'NameResolutionFailure' { return 'DNS lookup failed' }
            'TrustFailure' { return 'the certificate of the server is not trusted' }
        }
        return $Failure.Message
    }

    function Get-Package {
        $folder = Join-Path $DaemonHome 'downloads'
        $package = Join-Path $folder "platerelay-daemon-$ThisVersion-windows-x86_64.tar.gz"
        $partial = "$package.part"
        New-Item -ItemType Directory -Force $folder | Out-Null
        Start-Step 'Download'
        if (Test-File $package $PackageSha256) {
            Complete-Step 'already downloaded'
        } else {
            if (Test-Path -LiteralPath $package) { Remove-Item -LiteralPath $package }
            if (-not (Test-File $partial $PackageSha256)) {
                try {
                    Save-Package "$Base/$(Split-Path $package -Leaf)" $partial
                } catch {
                    $reason = Get-Failure $_.Exception
                    # The partial file is as long as the whole one but wrong: start over next time
                    if ($reason -eq 'HTTP 416') { Remove-Item -LiteralPath $partial }
                    Stop-Step $reason @() @('Check the network, then run the command again to resume the download.')
                }
            }
            Complete-Step (Format-Size (Get-Item -LiteralPath $partial).Length)
        }
        Start-Step 'Verify'
        if (Test-Path -LiteralPath $partial) {
            if (-not (Test-File $partial $PackageSha256)) {
                Remove-Item -LiteralPath $partial
                Stop-Step 'the file is not the published one, it was deleted' @('Run the command again to download it anew.')
            }
            Move-Item -LiteralPath $partial $package
        }
        Complete-Step 'sha256'
        # Packages of other versions are not needed any more
        Get-ChildItem -LiteralPath $folder | Where-Object { $_.FullName -ne $package } | Remove-Item -Recurse -Force
        return $package
    }

    # Into app.new, so a failure leaves the installed program as it is
    function Expand-Package([string]$Package) {
        $target = Join-Path $DaemonHome 'app.new'
        Remove-Folder $target
        New-Item -ItemType Directory -Force $target | Out-Null
        $listed = (Invoke-Program $Tar @('-tzf', $Package, 'app/ffmpeg')).Code -eq 0
        if ($listed) { $List.Total++ }
        Expand-Part $Package 'Python' @('app/python')
        $python = Invoke-Program (Join-Path $target $PythonExe) @('-I', '-c', 'import platform; print(platform.python_version())')
        if ($python.Code -ne 0) { Stop-Step 'Python does not run on this computer' @((Get-LastLine $python.Err)) }
        Complete-Step $python.Out
        Expand-Part $Package 'Packages' @('app/packages', 'app/VERSION', 'app/start.bat')
        Complete-Step 'installed'
        if ($listed) { Expand-Part $Package 'ffmpeg' @('app/ffmpeg'); Complete-Step 'installed' }
    }

    function Expand-Part([string]$Package, [string]$Label, [string[]]$Paths) {
        Start-Step $Label
        $result = Invoke-Program $Tar (@('-xzf', $Package, '-C', (Join-Path $DaemonHome 'app.new'), '--strip-components=1') + $Paths) 'extracting'
        if ($result.Code -ne 0) { Stop-Step (Get-LastLine $result.Err) @('Check the free disk space, then run the command again.') }
    }

    # The daemon

    function Get-Facts {
        $facts = @{ running = '0'; name = ''; printers = '0'; transfers = '0' }
        if (Test-Path -LiteralPath (Join-Path $DaemonHome "app/$PythonExe")) {
            $result = Invoke-Daemon 'app' @('facts')
            if ($result.Code -eq 0) {
                $result.Out -split "`r?`n" | ForEach-Object { $key, $value = $_ -split '=', 2; $facts[$key] = $value }
            }
        }
        return $facts
    }

    # Windows does not let go of program files while the daemon runs
    function Assert-Stopped([string]$What) {
        $facts = Get-Facts
        if ($facts.running -eq '1') {
            Stop-Script "the daemon is running, not $What" @('Close its window, then run the command again.')
        }
        return $facts
    }

    function Remove-Folder([string]$Path) {
        if (Test-Path -LiteralPath $Path) { Remove-Item -LiteralPath $Path -Recurse -Force }
    }

    function Switch-Program {
        $app = Join-Path $DaemonHome 'app'
        Remove-Folder "$app.prev"
        if (Test-Path -LiteralPath $app) { Rename-Item -LiteralPath $app 'app.prev' }
        Rename-Item -LiteralPath "$app.new" 'app'
    }

    function Restore-Program {
        $app = Join-Path $DaemonHome 'app'
        if (-not (Test-Path -LiteralPath "$app.prev")) { return }
        Remove-Folder $app
        Rename-Item -LiteralPath "$app.prev" 'app'
    }

    function Write-Ascii([string]$Path, [string]$Text) {
        [IO.File]::WriteAllText($Path, ($Text -replace "`r?`n", "`r`n"), [Text.Encoding]::ASCII)
    }

    function Install-Command {
        $bin = Join-Path $DaemonHome 'bin'
        New-Item -ItemType Directory -Force $bin | Out-Null
        Write-Ascii (Join-Path $bin 'install.ps1') $Self
        Write-Ascii (Join-Path $bin 'source') $Source
        # "(goto)" ends the batch file and still runs the rest of its line. Uninstall deletes the file,
        # and cmd would complain when it looks for the next line.
        Write-Ascii (Join-Path $bin 'platerelay.cmd') @'
@echo off
setlocal
if /i "%~1"=="upgrade" goto script
if /i "%~1"=="uninstall" goto script
if not defined PLATERELAY_HOME for %%I in ("%~dp0..") do set "PLATERELAY_HOME=%%~fI"
"%~dp0..\app\python\python.exe" -I -m platerelay_daemon %*
exit /b %ERRORLEVEL%
:script
(goto) 2>nul & powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
'@
        $start = Join-Path $DaemonHome 'start.bat'
        if (-not (Test-Path -LiteralPath $start)) { Copy-Item -LiteralPath (Join-Path $DaemonHome 'app/start.bat') $start }
        Set-UserPath { param($entries) @($entries | Where-Object { $_ -ne $bin }) + $bin }
        if (($env:Path -split ';') -notcontains $bin) { $env:Path = "$env:Path;$bin" }
    }

    # Read and written without expanding: entries such as %USERPROFILE%\bin must stay as they are
    function Set-UserPath([scriptblock]$Change) {
        if (-not $Windows) { return }
        $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
        try {
            $before = [string]$key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
            $after = (& $Change @($before -split ';' | Where-Object { $_ })) -join ';'
            if ($after -eq $before) { return }
            $key.SetValue('Path', $after, [Microsoft.Win32.RegistryValueKind]::ExpandString)
        } finally { $key.Dispose() }
        # Setting any variable this way tells running programs, so new terminals see the new PATH
        [Environment]::SetEnvironmentVariable('PLATERELAY_INSTALL_REFRESH', $null, 'User')
    }

    function Get-Shortcut { return Join-Path ([Environment]::GetFolderPath('Startup')) 'PlateRelay Daemon.lnk' }

    function Enable-AutoStart {
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut((Get-Shortcut))
        $shortcut.TargetPath = Join-Path $DaemonHome 'start.bat'
        $shortcut.WorkingDirectory = $DaemonHome
        $shortcut.Save()
    }

    function Read-Answer([string]$Question) {
        Write-Host "$Question [y/N] " -NoNewline
        return [Console]::In.ReadLine() -match '^\s*y(es)?\s*$'
    }

    function Test-CanAsk { return [Environment]::UserInteractive -and -not [Console]::IsInputRedirected }

    # The three commands

    function Install-Daemon {
        if (-not $Panel) { Stop-Script '-Panel is missing' @('Copy the whole install command from the panel.') }
        $secret = if ($Token) { $Token } else { $env:PLATERELAY_ENROLL_TOKEN }
        if (-not $secret) { Stop-Script '-Token is missing' @('Copy the whole install command from the panel.') }
        $known = (Assert-Stopped 'installed').name
        Write-Host ''
        Write-Part "$(if ($known) { 'Reinstalling' } else { 'Installing' }) PlateRelay Daemon $ThisVersion" 'White'
        Write-Host ''
        Write-Part $Base 'DarkGray'
        Write-Host ''
        Start-List 'Installing' 5
        Expand-Package (Get-Package)

        Start-Step $(if ($known) { 'New key' } else { 'Enroll' })
        Switch-Program
        $arguments = @('enroll', '--panel', $Panel)
        if ($Name) { $arguments += @('--name', $Name) }
        $before = $env:PLATERELAY_ENROLL_TOKEN
        try {
            $env:PLATERELAY_ENROLL_TOKEN = $secret  # not an argument: those are visible to other programs
            $result = Invoke-Daemon 'app' $arguments $Panel
        } finally { $env:PLATERELAY_ENROLL_TOKEN = $before }
        if ($result.Code -ne 0) {
            Restore-Program  # nothing changes for a daemon that worked before
            $lines = @($result.Err -split "`r?`n")
            Stop-Step ($lines[0] -replace '^error: ', '') @($lines | Select-Object -Skip 1)
        }
        Complete-Step $Panel
        Install-Command
        Remove-Folder (Join-Path $DaemonHome 'app.prev')

        Write-Host ''
        if (-not $Windows -or (Test-Path -LiteralPath (Get-Shortcut))) {
            # Chosen earlier; deleting the shortcut turns it off
        } elseif ($AutoStart -or ((Test-CanAsk) -and (Read-Answer 'Auto-start the daemon when you sign in to Windows?'))) {
            Enable-AutoStart
        }
        Write-Host ''
        if ($Windows) { Start-Process -FilePath (Join-Path $DaemonHome 'start.bat') -WorkingDirectory $DaemonHome }
        Write-Part 'Installed.' 'Green'
        Write-Host ' The daemon is running in a new window.'
        if ($known) { Write-Host 'Config and printer access codes were kept.' }
        Write-Host ''
        Write-Host $result.Out
        Write-Host ''
        Write-Host "Check that the panel shows the same fingerprint$(if (-not $known) { ' before adding printers' })."
    }

    # The installed script only fetches the script of the new version, which knows how to install itself
    function Start-Upgrade {
        if (-not $Version) { Stop-Script '--version is missing' @('Copy the whole upgrade command from the panel.') }
        if ($Version -notmatch '^[0-9A-Za-z.-]+$') { Stop-Script "$Version is not a version" }
        if (-not (Test-Path -LiteralPath (Join-Path $DaemonHome 'app'))) { Stop-Script "no daemon is installed in $DaemonHome" }
        Assert-Stopped 'upgraded' | Out-Null
        $url = "$Source/v$Version/install.ps1"
        Assert-Address $url
        $script = Join-Path ([IO.Path]::GetTempPath()) "platerelay-$([Guid]::NewGuid()).ps1"
        try {
            try { Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $script -TimeoutSec 60 }
            catch { Stop-Script "cannot download version ${Version}: $(Get-Failure $_.Exception)" @('Check the version and the network, then run it again.') }
            if ($Sha256 -and (Get-Sha256 $script) -ne $Sha256) {
                Stop-Script "the install script of version $Version is not the published one, not upgraded"
            }
            $next = [scriptblock]::Create([IO.File]::ReadAllText($script))
            $global:LASTEXITCODE = 0
            & $next 'upgrade-here' -Dir $Directory -Source $Source -NoColor:$NoColor
            if ($global:LASTEXITCODE) { throw @{ ExitCode = $global:LASTEXITCODE } }
        } finally { if (Test-Path -LiteralPath $script) { Remove-Item -LiteralPath $script } }
    }

    function Update-Daemon {
        Assert-Stopped 'upgraded' | Out-Null
        $current = ([IO.File]::ReadAllText((Join-Path $DaemonHome 'app/VERSION'))).Trim()
        Write-Host ''
        Write-Part "Upgrading PlateRelay Daemon $current to $ThisVersion" 'White'
        Write-Host ''
        Write-Part $Base 'DarkGray'
        Write-Host ''
        Start-List 'Upgrading' 6
        Expand-Package (Get-Package)
        Start-Step 'Self-check'
        foreach ($check in '--version', 'facts') {
            $result = Invoke-Daemon 'app.new' @($check) 'checking'
            if ($result.Code -ne 0) {
                Remove-Folder (Join-Path $DaemonHome 'app.new')
                Stop-Step 'the new version does not run on this computer' @((Get-LastLine $result.Err), 'Nothing was changed.')
            }
        }
        Complete-Step 'passed'
        Start-Step 'Restart'
        # The daemon may have been started during the download
        if ((Get-Facts).running -eq '1') { Stop-Step 'the daemon is running' @('Nothing was changed. Close its window, then run the command again.') }
        Switch-Program
        Install-Command
        if ($Windows) {
            Start-Process -FilePath (Join-Path $DaemonHome 'start.bat') -WorkingDirectory $DaemonHome
            $up = $false
            for ($i = 0; $i -lt 100 -and -not $up; $i++) {
                Show-Running 'starting'
                Start-Sleep -Milliseconds 100
                if ($i % 10 -eq 9) { $up = (Get-Facts).running -eq '1' }
            }
            if (-not $up) {
                Stop-Step 'the daemon did not start' @('Its window shows the reason. To return to the old version, close that window,', "delete $DaemonHome\app and rename app.prev to app.")
            }
        }
        Complete-Step 'done'
        Write-Host ''
        Write-Part 'Upgraded.' 'Green'
        Write-Host ''
    }

    function Uninstall-Daemon {
        if (-not (Test-Path -LiteralPath $DaemonHome)) { Stop-Script "no daemon is installed in $DaemonHome" }
        $facts = Assert-Stopped 'uninstalled'
        Write-Host ''
        if ($Purge) {
            Write-Host "Remove  program files, config, key, access codes of $($facts.printers) printer$(if ($facts.printers -ne '1') { 's' })"
            Write-Part '        This cannot be undone.' 'Yellow'
            Write-Host "`n"
            $question = 'Uninstall and delete local data?'
        } else {
            Write-Host "Remove  program files`nKeep    config, key, printer access codes`n"
            $question = 'Uninstall?'
        }
        if (-not (Test-CanAsk)) { Stop-Script 'cannot ask for confirmation without a terminal' @('Run the command in a terminal.') }
        if (-not (Read-Answer $question)) { Write-Host 'Nothing was changed.'; return }
        Start-List 'Uninstalling' $(if ($Purge) { 3 } else { 2 })
        Start-Step 'Program'
        foreach ($folder in 'app', 'app.new', 'app.prev', 'downloads') { Remove-Folder (Join-Path $DaemonHome $folder) }
        $start = Join-Path $DaemonHome 'start.bat'
        if (Test-Path -LiteralPath $start) { Remove-Item -LiteralPath $start }
        Complete-Step 'removed'
        Start-Step 'Command'
        $bin = Join-Path $DaemonHome 'bin'
        Set-UserPath { param($entries) @($entries | Where-Object { $_ -ne $bin }) }
        if ($Windows -and (Test-Path -LiteralPath (Get-Shortcut))) { Remove-Item -LiteralPath (Get-Shortcut) }
        Remove-Folder $bin
        Complete-Step 'removed'
        if ($Purge) {
            Start-Step 'Local data'
            foreach ($folder in 'data', 'config', 'logs') { Remove-Folder (Join-Path $DaemonHome $folder) }
            foreach ($folder in $DaemonHome, $Directory) {
                if ((Test-Path -LiteralPath $folder) -and -not (Get-ChildItem -LiteralPath $folder -Force)) { Remove-Item -LiteralPath $folder }
            }
            Complete-Step 'removed'
        }
        Write-Host ''
        Write-Part 'Uninstalled.' 'Green'
        if ($Purge) {
            Write-Host ' Local data deleted.'
            if ($facts.name) { Write-Host "Delete `"$($facts.name)`" in the panel as well." }
        } else {
            Write-Host "`nData kept in $DaemonHome"
        }
    }

    try {
        # Only the tests run this on another system; they then skip what exists on Windows alone
        $Windows = $env:OS -eq 'Windows_NT'
        if (-not $Windows -and $env:PLATERELAY_TEST_ANY_SYSTEM -ne '1') { Stop-Script 'this script is for Windows' }
        if ($Windows -and -not [Environment]::Is64BitOperatingSystem) { Stop-Script 'a 64-bit Windows is needed' }
        $PythonExe = if ($Windows) { 'python\python.exe' } else { 'python/bin/python3' }
        # The one that comes with Windows: a tar from Git or MSYS reads "C:\" as the name of another computer
        $Tar = if ($Windows) { Join-Path $env:SystemRoot 'System32\tar.exe' } else { '/bin/tar' }
        if (-not (Test-Path -LiteralPath $Tar)) { Stop-Script 'Windows 10 version 1803 or later is needed' }
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $Directory = if ($Dir) { $Dir } else { Join-Path $env:LOCALAPPDATA 'PlateRelay' }
        $DaemonHome = Join-Path $Directory 'daemon'
        $sourceFile = Join-Path $DaemonHome 'bin/source'
        if (-not $Source) { $Source = if ($Command -eq 'upgrade' -and (Test-Path -LiteralPath $sourceFile)) { ([IO.File]::ReadAllText($sourceFile)).Trim() } else { $DefaultSource } }
        $Source = $Source.TrimEnd('/')
        $Base = "$Source/v$ThisVersion"
        Assert-Address $Base
        switch ($Command) {
            'install' { Install-Daemon }
            'upgrade' { Start-Upgrade }
            'upgrade-here' { Update-Daemon }
            'uninstall' { Uninstall-Daemon }
            default { Stop-Script "unknown command $Command" }
        }
        $global:LASTEXITCODE = 0
    } catch {
        # Known failures were already explained; everything else is shown as PowerShell reports it
        $global:LASTEXITCODE = 1
        if ($_.TargetObject -is [hashtable] -and $_.TargetObject.ContainsKey('ExitCode')) { $global:LASTEXITCODE = $_.TargetObject.ExitCode } else { Write-Host ($_ | Out-String) }
    }
}

# As a file, the exit code goes to whoever started it. Pasted into a terminal, "exit" would close that terminal.
if ($PSCommandPath) { exit $global:LASTEXITCODE }
