# Sets up the "Nameplate" source (native plugin, kind nameplate_source) in OBS's scene collections.
# Run by the installer while OBS is closed. Every file it changes is backed up first (<file>.nameplate-backup).
#   -Action install : 1) in EVERY scene collection, turn old Nameplate browser sources (web build: .../web/renderer.html)
#                        into the plugin source — same name, same place in every scene, filters and volume kept;
#                     2) with -AddSource: if the current collection still has no Nameplate source, add one on top of every scene.
#   -Action remove  : delete the plugin's Nameplate sources (and their scene items) from every scene collection.
# Old "Show to Preview" sources (renderer.html?output=preview, retired in 1.2) are left alone: they show nothing.
# License: GPL-2.0-or-later
param(
  [Parameter(Mandatory = $true)][ValidateSet('install', 'remove')][string]$Action,
  [Parameter(Mandatory = $true)][string]$ConfigIni,   # OBS user.ini / global.ini (tells which scene collection is current)
  [switch]$AddSource
)
$ErrorActionPreference = 'Stop'
$KIND = 'nameplate_source'
$OLD_URL = '/web/renderer\.html(\?(?!.*output=preview).*)?$'

function Get-IniValue($file, $section, $key) {
  $in = $false
  foreach ($line in [IO.File]::ReadAllLines($file)) {
    $t = $line.Trim()
    if ($t -match '^\[(.+)\]$') { $in = ($Matches[1] -eq $section); continue }
    if ($in -and $t -match ('^' + [regex]::Escape($key) + '=(.*)$')) { return $Matches[1] }
  }
  return $null
}
function Get-List($v) { if ($null -eq $v) { return ,@() } return ,@($v) }   # never a list holding one empty entry
function Save-Doc($file, $doc) {
  Copy-Item $file "$file.nameplate-backup" -Force
  $json = $doc | ConvertTo-Json -Depth 100 -Compress
  [IO.File]::WriteAllText($file, $json, (New-Object Text.UTF8Encoding $false))
  Write-Output "Updated $file"
}

$scenesDir = Join-Path (Split-Path -Parent $ConfigIni) 'basic\scenes'
if (-not (Test-Path $scenesDir)) { Write-Output "No scene collections yet ($scenesDir): nothing to do."; exit 0 }
$current = Get-IniValue $ConfigIni 'Basic' 'SceneCollectionFile'
if ($current -and -not $current.EndsWith('.json')) { $current += '.json' }

foreach ($f in Get-ChildItem $scenesDir -Filter '*.json' -File) {
  $doc = [IO.File]::ReadAllText($f.FullName) | ConvertFrom-Json
  $sources = Get-List $doc.sources
  $scenes = @($sources | Where-Object { $_.id -eq 'scene' })
  $changed = $false

  if ($Action -eq 'install') {
    # 1) old browser sources of the web build → plugin source (scene items point at the source by uuid/name, so they stay)
    foreach ($s in $sources) {
      if ($s.id -eq 'browser_source' -and $s.settings -and $s.settings.url -and $s.settings.url -match $OLD_URL) {
        $s.id = $KIND
        if ($s.PSObject.Properties['versioned_id']) { $s.versioned_id = $KIND }
        $s.settings = [pscustomobject]@{}
        $changed = $true
        Write-Output "  converted '$($s.name)' in $($f.Name)"
      }
    }
    # 2) a new source on top of every scene of the current collection, if it has none
    if ($AddSource -and $f.Name -eq $current -and -not ($sources | Where-Object { $_.id -eq $KIND })) {
      $name = 'Nameplate'
      if ($sources | Where-Object { $_.name -eq $name }) { $name = 'Nameplate (lower thirds)' }
      $src = [pscustomobject]@{
        prev_ver = 0; name = $name; uuid = [guid]::NewGuid().ToString(); id = $KIND; versioned_id = $KIND
        settings = [pscustomobject]@{}
        mixers = 255; sync = 0; flags = 0; volume = 1.0; balance = 0.5; enabled = $true; muted = $false
        'push-to-mute' = $false; 'push-to-mute-delay' = 0; 'push-to-talk' = $false; 'push-to-talk-delay' = 0
        hotkeys = [pscustomobject]@{}; deinterlace_mode = 0; deinterlace_field_order = 0; monitoring_type = 0
        private_settings = [pscustomobject]@{}
      }
      $tmpl = $sources | Where-Object { $_.id -ne 'scene' } | Select-Object -First 1
      if ($tmpl) { $src.prev_ver = $tmpl.prev_ver }
      $doc.sources = @($sources + $src)
      # on top of every scene (last item = top), fitted to the canvas like OBS does for new sources
      $cw = 1920; $ch = 1080
      if ($doc.resolution) { $cw = $doc.resolution.x; $ch = $doc.resolution.y }
      foreach ($scene in $scenes) {
        $items = Get-List $scene.settings.items
        $maxId = 0; foreach ($it in $items) { if ([int]$it.id -gt $maxId) { $maxId = [int]$it.id } }
        $item = [pscustomobject]@{
          name = $src.name; source_uuid = $src.uuid; visible = $true; locked = $false; rot = 0.0
          pos = [pscustomobject]@{ x = 0.0; y = 0.0 }; scale = [pscustomobject]@{ x = 1.0; y = 1.0 }; align = 5
          bounds_type = 2; bounds_align = 0; bounds_crop = $false; bounds = [pscustomobject]@{ x = [double]$cw; y = [double]$ch }
          crop_left = 0; crop_top = 0; crop_right = 0; crop_bottom = 0; id = $maxId + 1; group_item_backup = $false
          scale_filter = 'disable'; blend_method = 'default'; blend_type = 'normal'
          show_transition = [pscustomobject]@{ duration = 0 }; hide_transition = [pscustomobject]@{ duration = 0 }
          private_settings = [pscustomobject]@{}
        }
        $scene.settings | Add-Member -NotePropertyName items -NotePropertyValue @($items + $item) -Force
        if ($scene.settings.PSObject.Properties['id_counter'] -and [int]$scene.settings.id_counter -le $maxId + 1) { $scene.settings.id_counter = $maxId + 1 }
      }
      $changed = $true
      Write-Output "  added '$name' to every scene in $($f.Name)"
    }
  } else {
    $mine = @($sources | Where-Object { $_.id -eq $KIND })
    if ($mine.Count) {
      $uuids = $mine | ForEach-Object { $_.uuid }
      $names = $mine | ForEach-Object { $_.name }
      $doc.sources = @($sources | Where-Object { $uuids -notcontains $_.uuid })
      foreach ($scene in $scenes) {
        $items = Get-List $scene.settings.items
        $keep = @($items | Where-Object { $uuids -notcontains $_.source_uuid -and -not (-not $_.source_uuid -and $names -contains $_.name) })
        if ($keep.Count -ne $items.Count) { $scene.settings | Add-Member -NotePropertyName items -NotePropertyValue $keep -Force }
      }
      $changed = $true
    }
  }
  if ($changed) { Save-Doc $f.FullName $doc }
}
