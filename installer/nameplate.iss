; Nameplate - Lower Thirds for OBS — Windows installer (Inno Setup 6)
; Installs the native OBS plugin (dock, OBS hotkeys, Nameplate source, Save window) into
; %ProgramData%\obs-studio\plugins\obs-nameplate (no admin needed), plus the guide and samples per user.
; Upgrading from the web build (1.2.x, same AppId): removes its Custom Browser Dock and turns its browser
; sources into the plugin's Nameplate source in every scene collection.
; Build: installer\build.ps1 (needs the built plugin in release\plugin\obs-nameplate; see .github/workflows/release.yml)
; License: GPL-2.0-or-later
;
; Test switch: /OBSCONFIG="C:\path\to\user.ini" edits that file instead of the real OBS settings.

#ifndef AppVersion
  #define AppVersion "1.4.2"
#endif
#ifndef PluginDir
  #define PluginDir "..\release\plugin\obs-nameplate"
#endif
#define AppName "Nameplate - Lower Thirds for OBS"
#define DockTitle "Nameplate"

[Setup]
AppId={{6B0E9B7C-2F3D-4B1E-9C55-4E6A7D1F2A10}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Nicko (NiPaKi IT Solutions)
AppPublisherURL=https://github.com/nipaki-itsolutions/obs-nameplate
DefaultDirName={userpf}\Nameplate
DefaultGroupName=Nameplate
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\release
OutputBaseFilename=Nameplate-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
LicenseFile=..\LICENSE
UninstallDisplayName={#AppName}
VersionInfoVersion={#AppVersion}
; same product name and version as the plugin DLL (code signing: metadata must match on every signed file)
VersionInfoProductName={#AppName}
VersionInfoProductVersion={#AppVersion}
VersionInfoDescription={#AppName} Setup
VersionInfoCompany=Nicko

[Files]
; the plugin (OBS 30+ loads plugins from here; ProgramData is writable without admin)
Source: "{#PluginDir}\*"; DestDir: "{commonappdata}\obs-studio\plugins\obs-nameplate"; Flags: ignoreversion recursesubdirs
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\samples\*"; DestDir: "{app}\samples"; Flags: ignoreversion
Source: "obs-source.ps1"; DestDir: "{app}\tools"; Flags: ignoreversion

[InstallDelete]
; 1.3.x put the DLL in bin\64bit, which OBS 33+ flags as "Legacy" (OBS 34 may stop loading it): remove it
Type: filesandordirs; Name: "{commonappdata}\obs-studio\plugins\obs-nameplate\bin"
; the web build's copy (1.2.x): the plugin carries its own web files now
Type: filesandordirs; Name: "{app}\web"
Type: files; Name: "{app}\Browser source URL.txt"

[Tasks]
Name: "addsource"; Description: "Add the Nameplate source on top of every scene in my current OBS scene collection (if it has none)"

[Icons]
Name: "{group}\Nameplate guide (README)"; Filename: "{app}\README.md"
Name: "{group}\Uninstall Nameplate"; Filename: "{uninstallexe}"

[Code]
const
  DockMarker = '"title": "{#DockTitle}"';

{ ---------- small helpers ---------- }
function CmdParam(Name: String): String;
var I: Integer; P: String;
begin
  Result := '';
  for I := 1 to ParamCount do begin
    P := ParamStr(I);
    if CompareText(Copy(P, 1, Length(Name) + 2), '/' + Name + '=') = 0 then
      Result := Copy(P, Length(Name) + 3, MaxInt);
  end;
end;

{ OBS 30+ keeps docks in user.ini; older versions in global.ini. }
function ObsConfigFile(): String;
var Dir: String;
begin
  Result := CmdParam('OBSCONFIG');
  if Result <> '' then Exit;
  Dir := ExpandConstant('{userappdata}\obs-studio');
  if FileExists(Dir + '\user.ini') then Result := Dir + '\user.ini'
  else if FileExists(Dir + '\global.ini') then Result := Dir + '\global.ini'
  else Result := '';
end;

function ObsRunning(): Boolean;
var Code: Integer;
begin
  Result := Exec(ExpandConstant('{cmd}'), '/C tasklist /FI "IMAGENAME eq obs64.exe" /NH | find /I "obs64.exe" >nul',
    '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0);
end;

{ Finds the dock object whose title is exactly "Nameplate" (OBS writes "title": "x"; also accept "title":"x"). }
function FindDock(Json: String; var ObjStart, ObjEnd: Integer): Boolean;
var P, I: Integer;
begin
  Result := False;
  P := Pos(DockMarker, Json);
  if P = 0 then P := Pos('"title":"{#DockTitle}"', Json);
  if P = 0 then Exit;
  I := P; while (I > 1) and (Copy(Json, I, 1) <> '{') do I := I - 1;
  ObjStart := I;
  I := P; while (I <= Length(Json)) and (Copy(Json, I, 1) <> '}') do I := I + 1;
  ObjEnd := I;
  Result := True;
end;

procedure RemoveDock();
var Ini, Json: String; S, E: Integer;
begin
  Ini := ObsConfigFile();
  if Ini = '' then Exit;
  Json := Trim(GetIniString('BasicWindow', 'ExtraBrowserDocks', '', Ini));
  if not FindDock(Json, S, E) then Exit;
  { remove the object and one neighbouring comma }
  if Copy(Json, E + 1, 2) = ', ' then E := E + 2
  else if Copy(Json, E + 1, 1) = ',' then E := E + 1
  else if (S > 2) and (Copy(Json, S - 2, 2) = ', ') then S := S - 2
  else if (S > 1) and (Copy(Json, S - 1, 1) = ',') then S := S - 1;
  Json := Copy(Json, 1, S - 1) + Copy(Json, E + 1, MaxInt);
  SetIniString('BasicWindow', 'ExtraBrowserDocks', Json, Ini);
end;

{ Nameplate sources in OBS's scene collections (tools\obs-source.ps1, backs up first): install = convert the web
  build's browser sources and optionally add one; remove = delete the plugin's sources. }
procedure RunSourceTool(Action, Extra: String);
var Ini: String; Code: Integer;
begin
  Ini := ObsConfigFile();
  if Ini = '' then Exit;
  if Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\tools\obs-source.ps1') +
          '" -Action ' + Action + ' -ConfigIni "' + Ini + '"' + Extra, '', SW_HIDE, ewWaitUntilTerminated, Code) then
    Log('obs-source.ps1 ' + Action + ' exit ' + IntToStr(Code))
  else Log('obs-source.ps1 could not run');
end;

{ ---------- wizard ---------- }
function InitializeSetup(): Boolean;
begin
  Result := True;
  if CmdParam('OBSCONFIG') <> '' then Exit;      { test run: no need to close OBS }
  while ObsRunning() do begin
    if WizardSilent() then begin Log('OBS is running: silent install stopped'); Result := False; Exit; end;
    if MsgBox('Please close OBS Studio first, so Nameplate can be installed into it.' + #13#10#13#10 +
              'Close OBS, then click OK.  (Cancel stops the installation.)', mbInformation, MB_OKCANCEL) = IDCANCEL then begin
      Result := False; Exit;
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
    RemoveDock();                                   { the web build's Custom Browser Dock; the plugin brings its own }
    if WizardIsTaskSelected('addsource') then RunSourceTool('install', ' -AddSource')
    else RunSourceTool('install', '');
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpFinished then
    WizardForm.FinishedLabel.Caption :=
      'Nameplate is installed.' + #13#10#13#10 +
      '1. Start OBS. The Nameplate dock opens on the right (Docks menu > Nameplate if you closed it).' + #13#10#13#10 +
      '2. The Nameplate source is on top of your scenes (if you kept that option ticked). To add it elsewhere: Sources > + > Nameplate.' + #13#10#13#10 +
      '3. Global hotkeys: OBS > Settings > Hotkeys > "Nameplate: Show slot with hotkey 1-9" and "Nameplate: Hide".';
end;

function InitializeUninstall(): Boolean;
begin
  Result := True;
  if CmdParam('OBSCONFIG') <> '' then Exit;
  while ObsRunning() do begin
    if UninstallSilent() then begin Result := False; Exit; end;
    if MsgBox('Please close OBS Studio first, so Nameplate can be removed from it.' + #13#10#13#10 +
              'Close OBS, then click OK.', mbInformation, MB_OKCANCEL) = IDCANCEL then begin
      Result := False; Exit;
    end;
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then begin
    RemoveDock();                 { a leftover web-build dock, if any }
    RunSourceTool('remove', '');  { the plugin's Nameplate sources; the plugin files go with the uninstaller }
  end;
end;
