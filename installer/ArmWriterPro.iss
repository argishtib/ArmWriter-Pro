; Windows installer for ArmWriter Pro, made with Inno Setup 6.
;   npm run build
;   npm run downloads
;   ISCC /DAppVersion=2.0.0 installer\ArmWriterPro.iss
;
; It installs for the current user only, so it needs no administrator rights. The add-in itself is
; a web page: this puts its manifest on the computer and tells Word where the manifest is.

#ifndef AppVersion
  #error Give the version, for example: ISCC /DAppVersion=2.0.0 installer\ArmWriterPro.iss
#endif
#define Site "https://argishtib.github.io/Armenian-Orthography-MS-Word-Add-On/"
#define AddInId "479e0870-c04f-4784-9d66-4c7580ade72c"

[Setup]
AppId={{8C2F6D5B-3B0E-4E0B-9C1D-6A1B7E5F2A90}
AppName=ArmWriter Pro
AppVersion={#AppVersion}
AppVerName=ArmWriter Pro {#AppVersion}
AppPublisher=ArmWriter Pro
AppPublisherURL={#Site}
AppSupportURL={#Site}
VersionInfoVersion={#AppVersion}
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\ArmWriter Pro
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableWelcomePage=no
WizardStyle=modern
SetupIconFile=output\ArmWriterPro.ico
UninstallDisplayIcon={app}\ArmWriterPro.ico
OutputDir=output
OutputBaseFilename=ArmWriterPro-Setup
Compression=lzma2
SolidCompression=yes

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "hy"; MessagesFile: "compiler:Languages\Armenian.isl"

[Messages]
en.WelcomeLabel2=This adds ArmWriter Pro to Microsoft Word on this computer, for your Windows account.%n%nIt works in Word 2016 and later, and needs an internet connection.%n%nPlease save your documents and close Word before you continue.
en.FinishedLabel=ArmWriter Pro is installed.%n%nStart it with the ArmWriter Pro shortcut. It opens a short start page in Word, and the ArmWriter Pro buttons appear on the Home tab of all your documents until you close Word.

[CustomMessages]
en.DesktopShortcut=Create a shortcut on the desktop
hy.DesktopShortcut=Ստեղծել դյուրանցում աշխատասեղանին
en.OpenNow=Open ArmWriter Pro in Word now
hy.OpenNow=Բացել ArmWriter Pro-ն Word-ում
en.Guide=ArmWriter Pro guide
hy.Guide=ArmWriter Pro ուղեցույց
en.NoWord=Setup did not find Word 2016 or later on this computer. ArmWriter Pro does not work in Word 2013 or earlier.%n%nInstall it anyway?
hy.NoWord=Այս համակարգչում Word 2016 կամ ավելի նոր տարբերակ չի գտնվել։ ArmWriter Pro-ն չի աշխատում Word 2013-ում և ավելի հին տարբերակներում։%n%nՏեղադրե՞լ, այնուամենայնիվ։
en.WordOpen=Word is open. Save your documents and close Word, then choose Retry.
hy.WordOpen=Word-ը բաց է։ Պահպանեք փաստաթղթերը, փակեք Word-ը և կրկնեք։

[Tasks]
Name: "desktop"; Description: "{cm:DesktopShortcut}"

[Files]
Source: "output\manifest.xml"; DestDir: "{app}"; Flags: ignoreversion
Source: "output\ArmWriterPro.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "output\ArmWriter Pro.docx"; DestDir: "{app}"; Attribs: readonly; Flags: ignoreversion overwritereadonly uninsremovereadonly

[Icons]
Name: "{userprograms}\ArmWriter Pro"; Filename: "{app}\ArmWriter Pro.docx"; IconFilename: "{app}\ArmWriterPro.ico"
Name: "{userdesktop}\ArmWriter Pro"; Filename: "{app}\ArmWriter Pro.docx"; IconFilename: "{app}\ArmWriterPro.ico"; Tasks: desktop

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\WEF\Developer"; ValueType: string; ValueName: "{#AddInId}"; ValueData: "{app}\manifest.xml"; Flags: uninsdeletevalue

[Run]
Filename: "{app}\ArmWriter Pro.docx"; Description: "{cm:OpenNow}"; Flags: postinstall shellexec nowait skipifsilent
Filename: "{#Site}"; Description: "{cm:Guide}"; Flags: postinstall shellexec nowait skipifsilent unchecked

[Code]
const
  WordKey = 'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Winword.exe';

{ Word 2016, 2019, 2021, 2024 and Microsoft 365 are all version 16. }
function IsWordSupported(): Boolean;
var
  Path: String;
  Version: Int64;
  Major, Minor, Revision, Build: Word;
begin
  Result := False;
  if not RegQueryStringValue(HKLM64, WordKey, '', Path) then
    if not RegQueryStringValue(HKLM32, WordKey, '', Path) then
      if not RegQueryStringValue(HKCU, WordKey, '', Path) then
        Exit;
  if GetPackedVersion(RemoveQuotes(Path), Version) then
  begin
    UnpackVersionComponents(Version, Major, Minor, Revision, Build);
    Result := Major >= 16;
  end;
end;

function InitializeSetup(): Boolean;
begin
  Result := IsWordSupported() or
    (SuppressibleMsgBox(CustomMessage('NoWord'), mbConfirmation, MB_YESNO, IDYES) = IDYES);
end;

{ Word reads the list of add-ins when it starts. }
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  while FindWindowByClassName('OpusApp') <> 0 do
    if SuppressibleMsgBox(CustomMessage('WordOpen'), mbError, MB_RETRYCANCEL, IDCANCEL) = IDCANCEL then
    begin
      Result := CustomMessage('WordOpen');
      Exit;
    end;
end;
