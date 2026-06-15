[Setup]
AppName=ClinicFlow Local Server
AppVersion=1.0
DefaultDirName={autopf}\ClinicFlow Local Server
DefaultGroupName=ClinicFlow
OutputDir=.\releases
OutputBaseFilename=ClinicFlow_Local_Server_Setup
Compression=lzma
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=lowest

[Files]
Source: "local-server.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\ClinicFlow Local Server"; Filename: "{app}\local-server.exe"
Name: "{autodesktop}\ClinicFlow Local Server"; Filename: "{app}\local-server.exe"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Run]
Filename: "{app}\local-server.exe"; Description: "{cm:LaunchProgram,ClinicFlow Local Server}"; Flags: nowait postinstall skipifsilent
