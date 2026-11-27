# Adds (or removes) the "Nameplate" browser source in OBS's current scene collection.
# Run by the installer while OBS is closed. A backup of the collection is written first (<file>.nameplate-backup).
#   -Action add    : create/repoint the "Nameplate" browser source (renderer URL, 1920x1080) and put it on top of every scene
#   -Action remove : delete the browser source whose URL is -Url, and its scene items
# License: GPL-2.0-or-later
param(
  [Parameter(Mandatory = $true)][ValidateSet('add', 'remove')][string]$Action,
  [Parameter(Mandatory = $true)][string]$ConfigIni,   # OBS user.ini / global.ini (tells which scene collection is current)
  [Parameter(Mandatory = $true)][string]$Url          # file:///…/web/renderer.html
)
$ErrorActionPreference = 'Stop'

function Get-IniValue($file, $section, $key) {
  $in = $false
  foreach ($line in [IO.File]::ReadAllLines($file)) {
    $t = $line.Trim()
    if ($t -match '^\[(.+)\]$') { $in = ($Matches[1] -eq $section); continue }
    if ($in -and $t -match ('^' + [regex]::Escape($key) + '=(.*)$')) { return $Matches[1] }
  }
  return $null
}

# Which collection: [Basic] SceneCollectionFile (OBS 32 writes "Name.json", older "Name")
$name = Get-IniValue $ConfigIni 'Basic' 'SceneCollectionFile'
if (-not $name) { Write-Output 'No current scene collection in OBS settings: nothing to do.'; exit 0 }
if (-not $name.EndsWith('.json')) { $name += '.json' }
$file = Join-Path (Join-Path (Split-Path -Parent $ConfigIni) 'basic\scenes') $name
if (-not (Test-Path $file)) { Write-Output "Scene collection not found: $file"; exit 0 }

$raw = [IO.File]::ReadAllText($file)
$doc = $raw | ConvertFrom-Json
Copy-Item $file "$file.nameplate-backup" -Force

function Get-List($v) { if ($null -eq $v) { return ,@() } return ,@($v) }   # never a list holding one empty entry
$sources = Get-List $doc.sources
$scenes = @($sources | Where-Object { $_.id -eq 'scene' })
$changed = $false

if ($Action -eq 'add') {
  # 1) the browser source: reuse a browser source called "Nameplate" (or one already showing a Nameplate renderer)
  $src = $sources | Where-Object { $_.id -eq 'browser_source' -and ($_.name -eq 'Nameplate' -or ($_.settings.url -and $_.settings.url -match 'renderer\.html$')) } | Select-Object -First 1
  if ($src) {
    $src.settings | Add-Member -NotePropertyName url -NotePropertyValue $Url -Force
    $src.settings | Add-Member -NotePropertyName is_local_file -NotePropertyValue $false -Force
    $changed = $true
  } else {
    $srcName = 'Nameplate'
    if ($sources | Where-Object { $_.name -eq $srcName }) { $srcName = 'Nameplate (lower thirds)' }
    $src = [pscustomobject]@{
      prev_ver = 0; name = $srcName; uuid = [guid]::NewGuid().ToString(); id = 'browser_source'; versioned_id = 'browser_source'
      settings = [pscustomobject]@{ url = $Url; is_local_file = $false; width = 1920; height = 1080; reroute_audio = $true }
      mixers = 255; sync = 0; flags = 0; volume = 1.0; balance = 0.5; enabled = $true; muted = $false
      'push-to-mute' = $false; 'push-to-mute-delay' = 0; 'push-to-talk' = $false; 'push-to-talk-delay' = 0
      hotkeys = [pscustomobject]@{}; deinterlace_mode = 0; deinterlace_field_order = 0; monitoring_type = 0
      private_settings = [pscustomobject]@{}
    }
    $tmpl = $sources | Where-Object { $_.id -eq 'browser_source' } | Select-Object -First 1
    if ($tmpl) { $src.prev_ver = $tmpl.prev_ver }
    $doc.sources = @($sources + $src)
    $changed = $true
  }

  # 2) on top of every scene (last item = top), fitted to the canvas like OBS does for new sources
  $cw = 1920; $ch = 1080
  if ($doc.resolution) { $cw = $doc.resolution.x; $ch = $doc.resolution.y }
  foreach ($scene in $scenes) {
    $items = Get-List $scene.settings.items
    if ($items | Where-Object { $_.source_uuid -eq $src.uuid -or $_.name -eq $src.name }) { continue }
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
    $changed = $true
  }
} else {
  $mine = @($sources | Where-Object { $_.id -eq 'browser_source' -and $_.settings.url -eq $Url })
  if ($mine.Count) {
    $uuids = $mine | ForEach-Object { $_.uuid }
    $doc.sources = @($sources | Where-Object { $uuids -notcontains $_.uuid })
    foreach ($scene in $scenes) {
      $items = Get-List $scene.settings.items
      $keep = @($items | Where-Object { $uuids -notcontains $_.source_uuid })
      if ($keep.Count -ne $items.Count) { $scene.settings | Add-Member -NotePropertyName items -NotePropertyValue $keep -Force }
    }
    $changed = $true
  }
}

if ($changed) {
  $json = $doc | ConvertTo-Json -Depth 100 -Compress
  [IO.File]::WriteAllText($file, $json, (New-Object Text.UTF8Encoding $false))
  Write-Output "Updated $file"
} else {
  Remove-Item "$file.nameplate-backup" -ErrorAction SilentlyContinue
  Write-Output 'Nothing to change.'
}
