; Windows installer for ArmWriter Pro, made with Inno Setup 6.
;   npm run build
;   npm run downloads
;   npm run fonts
;   npm run voice
;   ISCC /DAppVersion=2.1.1 installer\ArmWriterPro.iss
;
; It installs for the current user only, so it needs no administrator rights. The add-in itself is
; a web page: this puts its manifest on the computer and tells Word where the manifest is.
; Optional Armenian fonts are downloaded from the website during setup, and the optional speech
; recognition model for dictation from its own release on GitHub.

#ifndef AppVersion
  #error Give the version, for example: ISCC /DAppVersion=2.1.1 installer\ArmWriterPro.iss
#endif
#define Site "https://argishtib.github.io/ArmWriter-Pro/"
#define AddInId "479e0870-c04f-4784-9d66-4c7580ade72c"
#define FontUrl Site + "fonts/"
#define VoiceUrl Site + "voice/"
#ifndef DictationUrl
  #define DictationUrl "https://github.com/argishtib/ArmWriter-Pro/releases/download/dictation-model-1/"
#endif

#include "output\fonts.generated.iss"
#ifndef FontHashesReady
  #error Run npm run fonts before compiling the installer.
#endif
#include "output\voice.generated.iss"
#ifndef VoiceHashesReady
  #error Run npm run voice before compiling the installer.
#endif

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
en.WelcomeLabel2=This adds ArmWriter Pro to Microsoft Word on this computer, for your Windows account.%n%nIt works in Word 2016 and later, and needs an internet connection.%n%nSetup also downloads the Armenian voice for Read Aloud. The text stays on this computer.%n%nPlease save your documents and close Word before you continue.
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
en.FontsTitle=Armenian fonts
hy.FontsTitle=Հայերեն տառատեսակներ
en.FontsDesc=You can also install Armenian fonts for Word.
hy.FontsDesc=Կարող եք նաև տեղադրել հայերեն տառատեսակներ Word-ի համար։
en.FontsCheck=Install Armenian fonts for Word
hy.FontsCheck=Տեղադրել հայերեն տառատեսակներ Word-ի համար
en.FontsHint=These fonts appear in Word after you start Word again. Setup downloads only the families you choose.
hy.FontsHint=Այս տառատեսակները Word-ում կերևան Word-ը նորից բացելուց հետո։ Տեղադրումը ներբեռնում է միայն ձեր ընտրած ընտանիքները։
en.FontNotoSans=Noto Sans Armenian — text
hy.FontNotoSans=Noto Sans Armenian — տեքստ
en.FontNotoSerif=Noto Serif Armenian — reading and print
hy.FontNotoSerif=Noto Serif Armenian — ընթերցում և տպագրություն
en.FontHandjet=Handjet — headings
hy.FontHandjet=Handjet — վերնագրեր
en.VoiceDownload=Downloading the Armenian voice
hy.VoiceDownload=Ներբեռնվում է հայերեն ձայնը
en.VoiceDownloadDesc=Setup is downloading the voice used by Read Aloud.
hy.VoiceDownloadDesc=Տեղադրումը ներբեռնում է բարձրաձայն կարդալու ձայնը։
en.VoiceFailed=The Armenian voice could not be downloaded. ArmWriter Pro will still be installed, but Read Aloud will not work until you run Setup again.
hy.VoiceFailed=Հայերեն ձայնը չհաջողվեց ներբեռնել։ ArmWriter Pro-ն, այնուամենայնիվ, կտեղադրվի, բայց բարձրաձայն կարդալը չի աշխատի, մինչև նորից չգործարկեք տեղադրումը։
en.DictationTask=Armenian dictation: speak, and the text appears in Word (downloads 130 MB)
hy.DictationTask=Հայերեն թելադրություն. խոսեք, և տեքստը կհայտնվի Word-ում (ներբեռնում է 130 ՄԲ)
en.DictationDownload=Downloading Armenian dictation
hy.DictationDownload=Ներբեռնվում է հայերեն թելադրությունը
en.DictationDownloadDesc=Setup is downloading the speech recognition model. Your speech will stay on this computer.
hy.DictationDownloadDesc=Տեղադրումը ներբեռնում է խոսքի ճանաչման մոդելը։ Ձեր խոսքը կմնա այս համակարգչում։
en.DictationFailed=Armenian dictation could not be downloaded. ArmWriter Pro will still be installed. To add dictation later, run Setup again.
hy.DictationFailed=Հայերեն թելադրությունը չհաջողվեց ներբեռնել։ ArmWriter Pro-ն, այնուամենայնիվ, կտեղադրվի։ Թելադրությունն ավելացնելու համար ավելի ուշ նորից գործարկեք տեղադրումը։
en.FontsNeedChoice=Choose at least one font family, or clear Install Armenian fonts for Word.
hy.FontsNeedChoice=Ընտրեք առնվազն մեկ տառատեսակ, կամ հանեք «Տեղադրել հայերեն տառատեսակներ Word-ի համար» նշումը։
en.FontsOldWindows=This version of Windows cannot install fonts for one user. ArmWriter Pro will still be installed.
hy.FontsOldWindows=Windows-ի այս տարբերակը չի կարող տառատեսակներ տեղադրել մեկ օգտվողի համար։ ArmWriter Pro-ն, այնուամենայնիվ, կտեղադրվի։
en.FontsReady=Armenian fonts:
hy.FontsReady=Հայերեն տառատեսակներ.
en.FontsNone=Armenian fonts:%n    None
hy.FontsNone=Հայերեն տառատեսակներ.%n    Ոչ մեկը
en.FontsDownload=Downloading Armenian fonts
hy.FontsDownload=Ներբեռնվում են հայերեն տառատեսակները
en.FontsDownloadDesc=Setup is downloading the fonts you chose.
hy.FontsDownloadDesc=Տեղադրումը ներբեռնում է ձեր ընտրած տառատեսակները։
en.FontsFailed=These fonts could not be downloaded: %1.%n%nArmWriter Pro will still be installed.
hy.FontsFailed=Այս տառատեսակները չհաջողվեց ներբեռնել՝ %1։%n%nArmWriter Pro-ն, այնուամենայնիվ, կտեղադրվի։
en.FinishedFonts=ArmWriter Pro is installed.%n%nStart Word again to see the Armenian fonts in the font list. Then start ArmWriter Pro with its shortcut.
hy.FinishedFonts=ArmWriter Pro-ն տեղադրված է։%n%nԿրկին բացեք Word-ը, որպեսզի հայերեն տառատեսակները երևան ցանկում։ Այնուհետև գործարկեք ArmWriter Pro-ն իր դյուրանցումով։

[Tasks]
Name: "desktop"; Description: "{cm:DesktopShortcut}"
Name: "dictation"; Description: "{cm:DictationTask}"; Flags: unchecked

[Files]
Source: "output\manifest.xml"; DestDir: "{app}"; Flags: ignoreversion
Source: "output\ArmWriterPro.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "output\voice\ArmWriterVoice.exe"; DestDir: "{app}\voice"; Flags: ignoreversion
Source: "output\voice\Piper-LICENSE.md"; DestDir: "{app}\voice\licenses"; Flags: ignoreversion
Source: "output\voice\espeak-ng-COPYING"; DestDir: "{app}\voice\licenses"; Flags: ignoreversion
Source: "output\voice\GPL-2.0.txt"; DestDir: "{app}\voice\licenses"; Flags: ignoreversion
Source: "output\voice\onnxruntime-LICENSE.txt"; DestDir: "{app}\voice\licenses"; Flags: ignoreversion
Source: "{tmp}\hy_AM-gor-medium.onnx"; DestDir: "{app}\voice"; Flags: external ignoreversion; Check: VoiceReady
Source: "{tmp}\hy_AM-gor-medium.onnx.json"; DestDir: "{app}\voice"; Flags: external ignoreversion; Check: VoiceReady
Source: "output\voice\dictation-model-NOTICE.txt"; DestDir: "{app}\voice\licenses"; Flags: ignoreversion
Source: "{tmp}\vocab.txt"; DestDir: "{app}\voice\dictation"; Flags: external ignoreversion skipifsourcedoesntexist; Tasks: dictation
Source: "{tmp}\nemo80.onnx"; DestDir: "{app}\voice\dictation"; Flags: external ignoreversion skipifsourcedoesntexist; Tasks: dictation
Source: "{tmp}\encoder-model.int8.onnx"; DestDir: "{app}\voice\dictation"; Flags: external ignoreversion skipifsourcedoesntexist; Tasks: dictation
Source: "{tmp}\decoder_joint-model.int8.onnx"; DestDir: "{app}\voice\dictation"; Flags: external ignoreversion skipifsourcedoesntexist; Tasks: dictation
Source: "output\ArmWriter Pro.docx"; DestDir: "{app}"; Attribs: readonly; Flags: ignoreversion overwritereadonly uninsremovereadonly
Source: "{tmp}\NotoSansArmenian-Regular.ttf"; DestDir: "{userfonts}"; FontInstall: "Noto Sans Armenian"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyNotoSans
Source: "{tmp}\NotoSansArmenian-Bold.ttf"; DestDir: "{userfonts}"; FontInstall: "Noto Sans Armenian Bold"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyNotoSans
Source: "{tmp}\NotoSansArmenian-OFL.txt"; DestDir: "{app}\font-licenses"; Flags: external ignoreversion; Check: FontReadyNotoSans
Source: "{tmp}\NotoSerifArmenian-Regular.ttf"; DestDir: "{userfonts}"; FontInstall: "Noto Serif Armenian"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyNotoSerif
Source: "{tmp}\NotoSerifArmenian-Bold.ttf"; DestDir: "{userfonts}"; FontInstall: "Noto Serif Armenian Bold"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyNotoSerif
Source: "{tmp}\NotoSerifArmenian-OFL.txt"; DestDir: "{app}\font-licenses"; Flags: external ignoreversion; Check: FontReadyNotoSerif
Source: "{tmp}\Handjet-Regular.ttf"; DestDir: "{userfonts}"; FontInstall: "Handjet"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyHandjet
Source: "{tmp}\Handjet-Bold.ttf"; DestDir: "{userfonts}"; FontInstall: "Handjet Bold"; Flags: external ignoreversion onlyifdoesntexist uninsneveruninstall; Check: FontReadyHandjet
Source: "{tmp}\Handjet-OFL.txt"; DestDir: "{app}\font-licenses"; Flags: external ignoreversion; Check: FontReadyHandjet

[Icons]
Name: "{userprograms}\ArmWriter Pro"; Filename: "{app}\ArmWriter Pro.docx"; IconFilename: "{app}\ArmWriterPro.ico"
Name: "{userdesktop}\ArmWriter Pro"; Filename: "{app}\ArmWriter Pro.docx"; IconFilename: "{app}\ArmWriterPro.ico"; Tasks: desktop

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Office\16.0\WEF\Developer"; ValueType: string; ValueName: "{#AddInId}"; ValueData: "{app}\manifest.xml"; Flags: uninsdeletevalue
Root: HKCU; Subkey: "Software\Classes\armwriter-voice"; ValueType: string; ValueName: ""; ValueData: "URL:ArmWriter Voice Protocol"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\armwriter-voice"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\armwriter-voice\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\voice\ArmWriterVoice.exe"" ""%1"""

; Piper is unpacked after the files are copied, and the helper writes its log and temporary audio later,
; so the uninstaller does not know about them.
[UninstallDelete]
Type: filesandordirs; Name: "{app}\voice"
Type: filesandordirs; Name: "{localappdata}\ArmWriter Pro\voice"
Type: dirifempty; Name: "{localappdata}\ArmWriter Pro"
Type: dirifempty; Name: "{app}"

[Run]
Filename: "{app}\ArmWriter Pro.docx"; Description: "{cm:OpenNow}"; Flags: postinstall shellexec nowait skipifsilent
Filename: "{#Site}"; Description: "{cm:Guide}"; Flags: postinstall shellexec nowait skipifsilent unchecked

[Code]
const
  WordKey = 'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Winword.exe';
  FontNotoSans = 0;
  FontNotoSerif = 1;
  FontHandjet = 2;

var
  FontsPage: TWizardPage;
  InstallFontsCheck: TNewCheckBox;
  FontsHint: TNewStaticText;
  FontsList: TNewCheckListBox;
  DownloadPage: TDownloadWizardPage;
  VoiceDownloadPage: TDownloadWizardPage;
  DictationDownloadPage: TDownloadWizardPage;
  FontsReady: array[0..2] of Boolean;
  FontsInstalled: Boolean;
  FontsFailed: String;
  OldWindowsTold: Boolean;
  VoiceInstalled: Boolean;

function DownloadChosenFonts(): Boolean; forward;
function DownloadVoice(): Boolean; forward;
function DownloadDictation(): Boolean; forward;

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

function CanInstallUserFonts(): Boolean;
var
  Version: TWindowsVersion;
begin
  GetWindowsVersionEx(Version);
  Result := (Version.Major > 10) or ((Version.Major = 10) and (Version.Build >= 17134));
end;

function FontsWanted(): Boolean;
begin
  Result := CanInstallUserFonts() and (not WizardSilent()) and InstallFontsCheck.Checked;
end;

function FamilyWanted(Index: Integer): Boolean;
begin
  Result := FontsWanted() and FontsList.Checked[Index];
end;

function FontReadyNotoSans(): Boolean;
begin
  Result := FontsReady[FontNotoSans];
end;

function FontReadyNotoSerif(): Boolean;
begin
  Result := FontsReady[FontNotoSerif];
end;

function FontReadyHandjet(): Boolean;
begin
  Result := FontsReady[FontHandjet];
end;

function VoiceReady(): Boolean;
begin
  Result := VoiceInstalled;
end;

function FamilyTitle(Index: Integer): String;
begin
  case Index of
    FontNotoSans: Result := 'Noto Sans Armenian';
    FontNotoSerif: Result := 'Noto Serif Armenian';
  else
    Result := 'Handjet';
  end;
end;

procedure InstallFontsCheckClick(Sender: TObject);
var
  I: Integer;
begin
  FontsList.Enabled := InstallFontsCheck.Checked;
  FontsHint.Enabled := InstallFontsCheck.Checked;
  if InstallFontsCheck.Checked then
  begin
    for I := 0 to FontsList.Items.Count - 1 do
      FontsList.Checked[I] := True;
  end;
end;

procedure InitializeWizard();
begin
  FontsPage := CreateCustomPage(wpSelectTasks, CustomMessage('FontsTitle'), CustomMessage('FontsDesc'));

  InstallFontsCheck := TNewCheckBox.Create(WizardForm);
  InstallFontsCheck.Parent := FontsPage.Surface;
  InstallFontsCheck.Left := 0;
  InstallFontsCheck.Top := 0;
  InstallFontsCheck.Width := FontsPage.SurfaceWidth;
  InstallFontsCheck.Height := ScaleY(18);
  InstallFontsCheck.Caption := CustomMessage('FontsCheck');
  InstallFontsCheck.Checked := False;
  InstallFontsCheck.OnClick := @InstallFontsCheckClick;

  FontsHint := TNewStaticText.Create(WizardForm);
  FontsHint.Parent := FontsPage.Surface;
  FontsHint.Left := 0;
  FontsHint.Top := InstallFontsCheck.Top + InstallFontsCheck.Height + ScaleY(8);
  FontsHint.Width := FontsPage.SurfaceWidth;
  FontsHint.AutoSize := False;
  FontsHint.WordWrap := True;
  FontsHint.Caption := CustomMessage('FontsHint');
  FontsHint.Enabled := False;
  WizardForm.AdjustLabelHeight(FontsHint);

  FontsList := TNewCheckListBox.Create(WizardForm);
  FontsList.Parent := FontsPage.Surface;
  FontsList.Left := 0;
  FontsList.Top := FontsHint.Top + FontsHint.Height + ScaleY(8);
  FontsList.Width := FontsPage.SurfaceWidth;
  FontsList.Height := FontsPage.SurfaceHeight - FontsList.Top;
  FontsList.Enabled := False;
  FontsList.AddCheckBox(CustomMessage('FontNotoSans'), '', 0, False, True, False, True, nil);
  FontsList.AddCheckBox(CustomMessage('FontNotoSerif'), '', 0, False, True, False, True, nil);
  FontsList.AddCheckBox(CustomMessage('FontHandjet'), '', 0, False, True, False, True, nil);

  DownloadPage := CreateDownloadPage(CustomMessage('FontsDownload'), CustomMessage('FontsDownloadDesc'), nil);
  DownloadPage.ShowBaseNameInsteadOfUrl := True;
  VoiceDownloadPage := CreateDownloadPage(CustomMessage('VoiceDownload'), CustomMessage('VoiceDownloadDesc'), nil);
  VoiceDownloadPage.ShowBaseNameInsteadOfUrl := True;
  DictationDownloadPage := CreateDownloadPage(CustomMessage('DictationDownload'), CustomMessage('DictationDownloadDesc'), nil);
  DictationDownloadPage.ShowBaseNameInsteadOfUrl := True;
end;

function DownloadVoice(): Boolean;
var
  Error: String;
begin
  Result := True;
  VoiceInstalled := False;
  VoiceDownloadPage.Clear;
  VoiceDownloadPage.Add('{#VoiceUrl}piper_windows_amd64.zip', 'piper_windows_amd64.zip', '{#Hash_piper_windows_amd64_zip}');
  VoiceDownloadPage.Add('{#VoiceUrl}hy_AM-gor-medium.onnx', 'hy_AM-gor-medium.onnx', '{#Hash_hy_AM_gor_medium_onnx}');
  VoiceDownloadPage.Add('{#VoiceUrl}hy_AM-gor-medium.onnx.json', 'hy_AM-gor-medium.onnx.json', '{#Hash_hy_AM_gor_medium_onnx_json}');
  VoiceDownloadPage.Show;
  try
    try
      VoiceDownloadPage.Download;
      VoiceInstalled := True;
    except
      if VoiceDownloadPage.AbortedByUser then
        Result := False
      else
      begin
        Error := CustomMessage('VoiceFailed');
        Log(GetExceptionMessage);
        SuppressibleMsgBox(Error, mbInformation, MB_OK, IDOK);
        Result := True;
      end;
    end;
  finally
    VoiceDownloadPage.Hide;
  end;
end;

{ An update keeps the files that are installed already. Returns 1 if the file has to be downloaded. }
function AddDictationFile(const FileName, Hash: String): Integer;
var
  Installed: String;
begin
  Result := 1;
  Installed := ExpandConstant('{app}\voice\dictation\') + FileName;
  if FileExists(Installed) then
    if CompareText(GetSHA256OfFile(Installed), Hash) = 0 then
      Result := 0;
  if Result = 1 then
    DictationDownloadPage.Add('{#DictationUrl}' + FileName, FileName, Hash);
end;

function DownloadDictation(): Boolean;
var
  Count: Integer;
begin
  Result := True;
  if not WizardIsTaskSelected('dictation') then
    Exit;
  DictationDownloadPage.Clear;
  Count := AddDictationFile('vocab.txt', '{#Hash_vocab_txt}');
  Count := Count + AddDictationFile('nemo80.onnx', '{#Hash_nemo80_onnx}');
  Count := Count + AddDictationFile('decoder_joint-model.int8.onnx', '{#Hash_decoder_joint_model_int8_onnx}');
  Count := Count + AddDictationFile('encoder-model.int8.onnx', '{#Hash_encoder_model_int8_onnx}');
  if Count = 0 then
    Exit;
  DictationDownloadPage.Show;
  try
    try
      DictationDownloadPage.Download;
    except
      if DictationDownloadPage.AbortedByUser then
        Result := False
      else
      begin
        Log(GetExceptionMessage);
        SuppressibleMsgBox(CustomMessage('DictationFailed'), mbInformation, MB_OK, IDOK);
      end;
    end;
  finally
    DictationDownloadPage.Hide;
  end;
end;

function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := False;
  if PageID = FontsPage.ID then
  begin
    if WizardSilent() then
      Result := True
    else if not CanInstallUserFonts() then
    begin
      Result := True;
      if not OldWindowsTold then
      begin
        OldWindowsTold := True;
        SuppressibleMsgBox(CustomMessage('FontsOldWindows'), mbInformation, MB_OK, IDOK);
      end;
    end;
  end;
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  I: Integer;
  Any: Boolean;
begin
  Result := True;
  if CurPageID = FontsPage.ID then
  begin
    if InstallFontsCheck.Checked then
    begin
      Any := False;
      for I := 0 to FontsList.Items.Count - 1 do
        if FontsList.Checked[I] then
          Any := True;
      if not Any then
      begin
        SuppressibleMsgBox(CustomMessage('FontsNeedChoice'), mbError, MB_OK, IDOK);
        Result := False;
      end;
    end;
  end
  else if CurPageID = wpReady then
  begin
    Result := DownloadChosenFonts();
    if Result then
      Result := DownloadVoice();
    if Result then
      Result := DownloadDictation();
  end;
end;

function UpdateReadyMemo(Space, NewLine, MemoUserInfoInfo, MemoDirInfo, MemoTypeInfo,
  MemoComponentsInfo, MemoGroupInfo, MemoTasksInfo: String): String;
var
  I: Integer;
  Fonts: String;
begin
  Result := '';
  if MemoUserInfoInfo <> '' then
    Result := Result + MemoUserInfoInfo + NewLine + NewLine;
  if MemoDirInfo <> '' then
    Result := Result + MemoDirInfo + NewLine + NewLine;
  if MemoTypeInfo <> '' then
    Result := Result + MemoTypeInfo + NewLine + NewLine;
  if MemoComponentsInfo <> '' then
    Result := Result + MemoComponentsInfo + NewLine + NewLine;
  if MemoGroupInfo <> '' then
    Result := Result + MemoGroupInfo + NewLine + NewLine;
  if MemoTasksInfo <> '' then
    Result := Result + MemoTasksInfo + NewLine + NewLine;

  if FontsWanted() then
  begin
    Fonts := '';
    for I := 0 to FontsList.Items.Count - 1 do
      if FontsList.Checked[I] then
        Fonts := Fonts + Space + FamilyTitle(I) + NewLine;
    if Fonts <> '' then
      Result := Result + CustomMessage('FontsReady') + NewLine + Fonts
    else
      Result := Result + CustomMessage('FontsNone') + NewLine;
  end
  else
    Result := Result + CustomMessage('FontsNone') + NewLine;
end;

procedure AddFontDownload(const FileName, Hash: String);
begin
  DownloadPage.Add('{#FontUrl}' + FileName, FileName, Hash);
end;

function DownloadFamily(Index: Integer): Boolean;
var
  Error: String;
begin
  Result := False;
  DownloadPage.Clear;
  case Index of
    FontNotoSans:
      begin
        AddFontDownload('NotoSansArmenian-Regular.ttf', '{#Hash_NotoSansArmenian_Regular_ttf}');
        AddFontDownload('NotoSansArmenian-Bold.ttf', '{#Hash_NotoSansArmenian_Bold_ttf}');
        AddFontDownload('NotoSansArmenian-OFL.txt', '{#Hash_NotoSansArmenian_OFL_txt}');
      end;
    FontNotoSerif:
      begin
        AddFontDownload('NotoSerifArmenian-Regular.ttf', '{#Hash_NotoSerifArmenian_Regular_ttf}');
        AddFontDownload('NotoSerifArmenian-Bold.ttf', '{#Hash_NotoSerifArmenian_Bold_ttf}');
        AddFontDownload('NotoSerifArmenian-OFL.txt', '{#Hash_NotoSerifArmenian_OFL_txt}');
      end;
    FontHandjet:
      begin
        AddFontDownload('Handjet-Regular.ttf', '{#Hash_Handjet_Regular_ttf}');
        AddFontDownload('Handjet-Bold.ttf', '{#Hash_Handjet_Bold_ttf}');
        AddFontDownload('Handjet-OFL.txt', '{#Hash_Handjet_OFL_txt}');
      end;
  end;

  DownloadPage.Show;
  try
    try
      DownloadPage.Download;
      Result := True;
    except
      if DownloadPage.AbortedByUser then
        Result := False
      else
      begin
        Error := FamilyTitle(Index);
        if FontsFailed <> '' then
          FontsFailed := FontsFailed + ', ';
        FontsFailed := FontsFailed + Error;
        Log(Format('%s: %s', [DownloadPage.LastBaseNameOrUrl, GetExceptionMessage]));
        Result := False;
      end;
    end;
  finally
    DownloadPage.Hide;
  end;
end;

function DownloadChosenFonts(): Boolean;
var
  I: Integer;
begin
  Result := True;
  FontsInstalled := False;
  FontsFailed := '';
  for I := 0 to 2 do
    FontsReady[I] := False;

  if not FontsWanted() then
    Exit;

  for I := 0 to 2 do
    if FamilyWanted(I) then
    begin
      if DownloadFamily(I) then
        FontsReady[I] := True
      else if DownloadPage.AbortedByUser then
      begin
        Result := False;
        Exit;
      end;
    end;

  FontsInstalled := FontsReady[0] or FontsReady[1] or FontsReady[2];
  if FontsFailed <> '' then
    SuppressibleMsgBox(FmtMessage(CustomMessage('FontsFailed'), [FontsFailed]), mbInformation, MB_OK, IDOK);
end;

procedure CurPageChanged(CurPageID: Integer);
begin
  if (CurPageID = wpFinished) and FontsInstalled then
    WizardForm.FinishedLabel.Caption := CustomMessage('FinishedFonts');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
begin
  if (CurStep = ssPostInstall) and VoiceInstalled then
  begin
    if not Exec('powershell.exe',
      '-NoProfile -ExecutionPolicy Bypass -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; $dest = ''' + ExpandConstant('{app}\voice') + '''; $zip = ''' + ExpandConstant('{tmp}\piper_windows_amd64.zip') + '''; if (Test-Path (Join-Path $dest ''piper'')) { Remove-Item -Recurse -Force (Join-Path $dest ''piper'') }; [IO.Compression.ZipFile]::ExtractToDirectory($zip, $dest)"',
      '', SW_HIDE, ewWaitUntilTerminated, ResultCode) or (ResultCode <> 0) then
    begin
      VoiceInstalled := False;
      SuppressibleMsgBox(CustomMessage('VoiceFailed'), mbInformation, MB_OK, IDOK);
    end;
  end;
end;

{ Ends a reading, because it keeps the voice files in use. This does not start the helper: an antivirus
  program can hold that back, and Setup would wait for it. The names are the ones in ArmWriterVoice.cs. }
function OpenEvent(Access: LongWord; Inherit: LongBool; Name: String): THandle;
  external 'OpenEventW@kernel32.dll stdcall';
function SetEvent(Event: THandle): LongBool;
  external 'SetEvent@kernel32.dll stdcall';
function CloseHandle(Handle: THandle): LongBool;
  external 'CloseHandle@kernel32.dll stdcall';

procedure StopVoice();
var
  Event: THandle;
  I: Integer;
begin
  Event := OpenEvent(2, False, 'Local\ArmWriterVoice.Stop');
  if Event <> 0 then
  begin
    SetEvent(Event);
    CloseHandle(Event);
  end;
  for I := 1 to 50 do
  begin
    if not CheckForMutexes('Local\ArmWriterVoice.Speaking') then
      Exit;
    Sleep(100);
  end;
end;

function InitializeUninstall(): Boolean;
begin
  StopVoice();
  Result := True;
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
  StopVoice();
end;
