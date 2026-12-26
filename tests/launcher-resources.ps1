# Run after building the EXE. Invoke resource setup only, never the UI or server.
$ErrorActionPreference = "Stop"
[System.Diagnostics.Process]::GetCurrentProcess().PriorityClass = "Idle"
$project = Split-Path -Parent $PSScriptRoot
$release = (Resolve-Path -LiteralPath (Join-Path $project "release")).Path
$pro = Test-Path -LiteralPath (Join-Path $project "launcher/Program.Pro.cs")
if ($pro) { $name = "DeltaMap-Pro.exe"; $marker = ".complete" }
else { $name = "DeltaMap.exe"; $marker = ".version" }
$assembly = [Reflection.Assembly]::LoadFile((Join-Path $release $name))
$version = $assembly.ManifestModule.ModuleVersionId.ToString("N")
$setup = $assembly.GetType("Program").GetMethod("EnsureRuntime", [Reflection.BindingFlags]"NonPublic,Static")
if (!$setup) { throw "Rebuild the EXE before testing." }
$folder = "test-resources-" + [guid]::NewGuid().ToString("N")
$root = (New-Item -ItemType Directory -Path (Join-Path $release $folder)).FullName
function Invoke-ResourceSetup {
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $setup.Invoke($null, [object[]]@($assembly,$root,$version))
    $timer.Stop()
    if ([IO.File]::ReadAllText((Join-Path $root $marker)) -ne $version) { throw "Missing version marker" }
    return $timer.ElapsedMilliseconds
}
function Test-MatchingAsset([string]$relative) {
    $actual = Get-FileHash -LiteralPath (Join-Path $root $relative)
    $expected = Get-FileHash -LiteralPath (Join-Path $project $relative)
    if ($actual.Hash -ne $expected.Hash) { throw "Asset mismatch $relative" }
}
try {
    $cold = Invoke-ResourceSetup
    $missing = "assets/maps/map_dc/4_7_11.jpg"
    $empty = "assets/maps/map_pc_zl/4_2_5.jpg"
    $valid = Join-Path $root "assets/maps/map_hdz/4_6_7.jpg"
    $stamp = [DateTime]::UtcNow.AddDays(-2)
    [IO.File]::SetLastWriteTimeUtc($valid,$stamp)
    $stamp = [IO.File]::GetLastWriteTimeUtc($valid)
    $mark = Join-Path $root $marker
    $marked = [IO.File]::GetLastWriteTimeUtc($mark)
    $warm = Invoke-ResourceSetup
    if ([IO.File]::GetLastWriteTimeUtc($mark) -ne $marked) { throw "Warm startup reinstalled resources" }
    Remove-Item -LiteralPath (Join-Path $root $missing)
    $repair = Invoke-ResourceSetup
    Test-MatchingAsset $missing
    [IO.File]::WriteAllText((Join-Path $root $empty),"")
    $repairEmpty = Invoke-ResourceSetup
    Test-MatchingAsset $empty
    # Nonempty, truncated files also need repair when the version marker is valid.
    $short = "assets/maps/map_jzt/4_5_7.jpg"
    $plan = "assets/interiors/pc-a-section.webp"
    $scriptFile = "assets/prep.js"
    foreach ($relative in @($short, $plan, $scriptFile)) {
        $file = Join-Path $root $relative
        $stream = [IO.File]::OpenWrite($file)
        try { $stream.SetLength($stream.Length - 1) } finally { $stream.Dispose() }
        $elapsed = Invoke-ResourceSetup
        Test-MatchingAsset $relative
        Write-Output "Restored $relative after truncation in $elapsed ms"
    }
    # Simulate a public upgrade. Keep unchanged images, replace an equal-size stale one.
    $damaged = Join-Path $root $short
    $bytes = [IO.File]::ReadAllBytes($damaged)
    $bytes[0] = $bytes[0] -bxor 1
    [IO.File]::WriteAllBytes($damaged,$bytes)
    [IO.File]::WriteAllText($mark,"old-build")
    $upgrade = Invoke-ResourceSetup
    Test-MatchingAsset $short
    Write-Output "Upgrade $upgrade ms, equal-length stale tile replaced"
    if ([IO.File]::GetLastWriteTimeUtc($valid) -ne $stamp) { throw "Rewrote a valid tile" }
    Test-MatchingAsset "assets/prep.js"
    Test-MatchingAsset "app.js"
    Write-Output "$name cold=$cold ms warm=$warm ms missing=$repair ms empty=$repairEmpty ms, valid tile unchanged"
}
finally {
    $resolved = (Resolve-Path -LiteralPath $root).Path
    if ((Split-Path -Parent $resolved) -ne $release -or (Split-Path -Leaf $resolved) -ne $folder) {
        throw "Unexpected test path"
    }
    Remove-Item -LiteralPath $resolved -Recurse -Force
}
