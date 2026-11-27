; Nameplate - Lower Thirds for OBS — Windows installer (Inno Setup 6)
; Installs the web build per user (no admin) and adds the "Nameplate" Custom Browser Dock to OBS.
; Build: installer\build.ps1   (or: ISCC.exe /DAppVersion=1.2.0 installer\nameplate.iss)
; License: GPL-2.0-or-later
;
; Test switch: /OBSCONFIG="C:\path\to\user.ini" edits that file instead of the real OBS settings.

#ifndef AppVersion
  #define AppVersion "1.2.0"
#endif
#define AppName "Nameplate - Lower Thirds for OBS"
#define DockTitle "Nameplate"

[Setup]
AppId={{6B0E9B7C-2F3D-4B1E-9C55-4E6A7D1F2A10}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Nicko (NiPaKi IT Solutions)
AppPublisherURL=https://github.com/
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

[Files]
Source: "..\web\*"; DestDir: "{app}\web"; Flags: ignoreversion recursesubdirs
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\samples\*"; DestDir: "{app}\samples"; Flags: ignoreversion
Source: "obs-source.ps1"; DestDir: "{app}\tools"; Flags: ignoreversion

[Tasks]
Name: "addsource"; Description: "Add the Nameplate graphic (browser source) on top of every scene in my current OBS scene collection"

[Icons]
Name: "{group}\Nameplate guide (README)"; Filename: "{app}\README.md"
Name: "{group}\Uninstall Nameplate"; Filename: "{uninstallexe}"

[Code]
const
  DockMarker = '"title": "{#DockTitle}"';

{ ---------- small helpers ---------- }
function FileUrl(Path: String): String;
var S: String;
begin
  S := Path;
  StringChangeEx(S, '\', '/', True);
  StringChangeEx(S, '%', '%25', True);
  StringChangeEx(S, ' ', '%20', True);
  StringChangeEx(S, '#', '%23', True);
  Result := 'file:///' + S;
end;

function NewUuid(): String;
var I: Integer;
begin
  Result := '';
  for I := 1 to 32 do Result := Result + Copy('0123456789abcdef', Random(16) + 1, 1);
end;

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

function DockEntry(Url, Uuid: String): String;
begin
  Result := '{"title": "{#DockTitle}", "url": "' + Url + '", "uuid": "' + Uuid + '"}';
end;

{ Add the Nameplate dock, or point an existing one at the installed copy. }
procedure AddDock(Url: String);
var Ini, Json, Obj, Uuid, T: String; S, E, P, Q: Integer;
begin
  Ini := ObsConfigFile();
  if Ini = '' then begin
    Log('OBS settings not found; dock not added (OBS not run yet?)');
    Exit;
  end;
  if not FileCopy(Ini, Ini + '.nameplate-backup', False) then Log('Could not back up ' + Ini);
  Json := Trim(GetIniString('BasicWindow', 'ExtraBrowserDocks', '', Ini));
  if FindDock(Json, S, E) then begin
    Obj := Copy(Json, S, E - S + 1);
    Uuid := NewUuid();                       { keep the existing dock's uuid so OBS keeps its position }
    P := Pos('"uuid"', Obj);
    if P > 0 then begin
      T := Copy(Obj, P + 6, MaxInt);         // rest after "uuid": the value in quotes
      Q := Pos('"', T);
      T := Copy(T, Q + 1, MaxInt);
      if Pos('"', T) > 1 then Uuid := Copy(T, 1, Pos('"', T) - 1);
    end;
    Json := Copy(Json, 1, S - 1) + DockEntry(Url, Uuid) + Copy(Json, E + 1, MaxInt);
  end else if (Json = '') or (Json = '[]') then
    Json := '[' + DockEntry(Url, NewUuid()) + ']'
  else
    Json := Copy(Json, 1, Length(Json) - 1) + ', ' + DockEntry(Url, NewUuid()) + ']';
  SetIniString('BasicWindow', 'ExtraBrowserDocks', Json, Ini);
  Log('Nameplate dock set in ' + Ini);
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

{ Add / remove the "Nameplate" browser source in OBS's current scene collection (tools\obs-source.ps1, backs up first). }
procedure RunSourceTool(Action: String);
var Ini, Url: String; Code: Integer;
begin
  Ini := ObsConfigFile();
  if Ini = '' then Exit;
  Url := FileUrl(ExpandConstant('{app}\web\renderer.html'));
  if Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\tools\obs-source.ps1') +
          '" -Action ' + Action + ' -ConfigIni "' + Ini + '" -Url "' + Url + '"', '', SW_HIDE, ewWaitUntilTerminated, Code) then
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
    if MsgBox('Please close OBS Studio first, so Nameplate can add its dock.' + #13#10#13#10 +
              'Close OBS, then click OK.  (Cancel stops the installation.)', mbInformation, MB_OKCANCEL) = IDCANCEL then begin
      Result := False; Exit;
    end;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then begin
    AddDock(FileUrl(ExpandConstant('{app}\web\dock.html')));
    if WizardIsTaskSelected('addsource') then RunSourceTool('add');
    SaveStringToFile(ExpandConstant('{app}\Browser source URL.txt'),
      'Nameplate browser source (OBS: + > Browser, untick "Local file", size 1920 x 1080):' + #13#10 +
      FileUrl(ExpandConstant('{app}\web\renderer.html')) + #13#10, False);
  end;
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpFinished then
    WizardForm.FinishedLabel.Caption :=
      'Nameplate is installed.' + #13#10#13#10 +
      '1. Start OBS. The Nameplate dock is added (Docks menu > Nameplate if you don''t see it).' + #13#10#13#10 +
      '2. The Nameplate graphic was added on top of your scenes (if you kept that option ticked). To add it elsewhere: + > Browser, leave "Local file" unticked, size 1920 x 1080, URL:' + #13#10 +
      FileUrl(ExpandConstant('{app}\web\renderer.html')) + #13#10#13#10 +
      'This URL is also saved in "Browser source URL.txt" in the install folder.';
end;

function InitializeUninstall(): Boolean;
begin
  Result := True;
  if CmdParam('OBSCONFIG') <> '' then Exit;
  while ObsRunning() do begin
    if UninstallSilent() then begin Result := False; Exit; end;
    if MsgBox('Please close OBS Studio first, so the Nameplate dock can be removed.' + #13#10#13#10 +
              'Close OBS, then click OK.', mbInformation, MB_OKCANCEL) = IDCANCEL then begin
      Result := False; Exit;
    end;
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then begin
    RemoveDock();
    RunSourceTool('remove');   { only the source that points to this installation }
  end;
end;
