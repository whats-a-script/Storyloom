; Makes the Windows installer with Inno Setup. Run installer/windows/build.sh, which fills in the folders.
#ifndef Version
  #error Run installer/windows/build.sh
#endif
[Setup]
AppId={{6B0B5B0E-7B0C-4E0D-9A55-51C0A1D9F3E2}
AppName=Storyloom
AppVersion={#Version}
AppVerName=Storyloom {#Version}
AppPublisher=whats-a-script
AppPublisherURL=https://github.com/whats-a-script/Storyloom
VersionInfoVersion={#Version}
; For this person only, so it needs no administrator password, and Update Storyloom can write here.
PrivilegesRequired=lowest
DefaultDirName={%USERPROFILE}\Storyloom
DirExistsWarning=no
DisableDirPage=no
DisableProgramGroupPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ChangesEnvironment=yes
CloseApplications=yes
RestartApplications=no
OutputDir={#Out}
OutputBaseFilename=Storyloom-{#Version}-Windows
#ifdef Icon
SetupIconFile={#Icon}
UninstallDisplayIcon={app}\runtime\storyloom.ico
#endif

[Messages]
WelcomeLabel2=This installs [name/ver] for you, with everything it needs to run except the storyteller itself.%n%nWhen it finishes, a window opens and helps you add the storyteller: Ollama, a free app, and a model that fits your PC (2 to 5 GB for most PCs).%n%nIf you already have Storyloom, choose its folder on the next page to update it. Your settings, worlds and saves stay as they are.

[Files]
Source: "{#Program}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Runtime}\*"; DestDir: "{app}\runtime"; Flags: ignoreversion recursesubdirs
Source: "Storyloom.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "open-browser.ps1"; DestDir: "{app}\runtime"; Flags: ignoreversion

[Icons]
#ifdef Icon
Name: "{userdesktop}\Storyloom"; Filename: "{app}\Storyloom.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\runtime\storyloom.ico"
Name: "{userprograms}\Storyloom"; Filename: "{app}\Storyloom.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\runtime\storyloom.ico"
#else
Name: "{userdesktop}\Storyloom"; Filename: "{app}\Storyloom.cmd"; WorkingDir: "{app}"
Name: "{userprograms}\Storyloom"; Filename: "{app}\Storyloom.cmd"; WorkingDir: "{app}"
#endif

[Registry]
; So setup.bat, start.bat and update.bat find the installed Node.js when they're opened directly.
Root: HKCU; Subkey: "Environment"; ValueType: expandsz; ValueName: "Path"; ValueData: "{olddata};{app}\runtime"; Check: NeedsPath

[InstallDelete]
; The list from an earlier Update Storyloom describes the old files.
Type: files; Name: "{app}\.storyloom-files.json"

[Run]
Filename: "{app}\Storyloom.cmd"; WorkingDir: "{app}"; Description: "Start Storyloom"; Flags: postinstall nowait skipifsilent shellexec

[Code]
function InstalledVersion(Dir: String): String;
var
  Lines: TArrayOfString; I, P: Integer; S: String;
begin
  Result := '';
  if not LoadStringsFromFile(Dir + '\package.json', Lines) then Exit;
  for I := 0 to GetArrayLength(Lines) - 1 do begin
    P := Pos('"version":', Lines[I]);
    if P > 0 then begin
      S := Copy(Lines[I], P + 10, 40);
      StringChangeEx(S, '"', '', True); StringChangeEx(S, ',', '', True);
      Result := Trim(S);
      Exit;
    end;
  end;
end;

function IsEmpty(Dir: String): Boolean;
var
  F: TFindRec;
begin
  Result := True;
  if FindFirst(Dir + '\*', F) then
  try
    repeat
      if (F.Name <> '.') and (F.Name <> '..') then Result := False;
    until not FindNext(F);
  finally
    FindClose(F);
  end;
end;

{ Someone who picks a folder with other things in it, such as Documents, gets a Storyloom folder inside. }
function NextButtonClick(Page: Integer): Boolean;
var
  Dir: String;
begin
  Result := True;
  if Page <> wpSelectDir then Exit;
  Dir := RemoveBackslashUnlessRoot(WizardDirValue);
  if DirExists(Dir) and not IsEmpty(Dir) and not FileExists(Dir + '\server.js') then
    WizardForm.DirEdit.Text := AddBackslash(Dir) + 'Storyloom';
end;

function CopyFolder(Src, Dst: String): Boolean;
var
  F: TFindRec;
begin
  Result := ForceDirectories(Dst);
  if Result and FindFirst(Src + '\*', F) then
  try
    repeat
      if (F.Name <> '.') and (F.Name <> '..') then begin
        if F.Attributes and FILE_ATTRIBUTE_DIRECTORY <> 0 then
          Result := Result and CopyFolder(Src + '\' + F.Name, Dst + '\' + F.Name)
        else
          Result := Result and CopyFile(Src + '\' + F.Name, Dst + '\' + F.Name, False);
      end;
    until not FindNext(F);
  finally
    FindClose(F);
  end;
end;

{ Before anything changes: stop if this folder has a newer version, and keep a copy of the program files. }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Dir, Old, Backup: String; Files: TArrayOfString; I: Integer; OldV, NewV: Int64;
begin
  Result := '';
  Dir := ExpandConstant('{app}');
  if not FileExists(Dir + '\server.js') then Exit;
  Old := InstalledVersion(Dir);
  if StrToVersion(Old, OldV) and StrToVersion('{#Version}', NewV) and (ComparePackedVersion(OldV, NewV) > 0) then begin
    Result := 'You already have a newer Storyloom (' + Old + ') in this folder. Nothing was changed.';
    Exit;
  end;
  Backup := Dir + '\.storyloom-update-backup\installer-' + GetDateTimeString('yyyy-mm-dd"T"hh-nn-ss', '-', '-');
  if not (CopyFolder(Dir + '\lib', Backup + '\lib') and CopyFolder(Dir + '\public', Backup + '\public')) then begin
    Result := 'The installer couldn''t back up your current Storyloom, so nothing was changed.';
    Exit;
  end;
  Files := StringSplit('package.json server.js update.js README.md CHANGELOG.md config.example.json setup.bat setup.ps1 start.bat update.bat', [' '], stExcludeEmpty);
  for I := 0 to GetArrayLength(Files) - 1 do
    if FileExists(Dir + '\' + Files[I]) and not CopyFile(Dir + '\' + Files[I], Backup + '\' + Files[I], False) then
      Result := 'The installer couldn''t back up ' + Files[I] + ', so nothing was changed.';
end;

function NeedsPath: Boolean;
var
  Path: String;
begin
  if not RegQueryStringValue(HKCU, 'Environment', 'Path', Path) then Path := '';
  Result := Pos(';' + Lowercase(ExpandConstant('{app}\runtime')) + ';', ';' + Lowercase(Path) + ';') = 0;
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  Path, Mine: String;
begin
  if Step <> usPostUninstall then Exit;
  if not RegQueryStringValue(HKCU, 'Environment', 'Path', Path) then Exit;
  Mine := ';' + ExpandConstant('{app}\runtime');
  if StringChangeEx(Path, Mine, '', True) > 0 then RegWriteExpandStringValue(HKCU, 'Environment', 'Path', Path);
end;
