; The agent keeps its data (paired phones, settings, control token, logs) in %APPDATA%\lol-remote, outside the
; bundle identifier folders that Tauri's "Delete the application data" checkbox clears.
; Same folder as config_dir() in src/agent.rs. A custom LOL_REMOTE_CONFIG_DIR is left alone on purpose.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    Push $R0
    ; the agent exits shortly after the app is closed; until then agent.exe can't be deleted and it may still write
    ${For} $R0 1 20
      Delete "$INSTDIR\agent.exe"
      ${IfNot} ${FileExists} "$INSTDIR\agent.exe"
        RMDir /r "$APPDATA\lol-remote"
        ${IfNot} ${FileExists} "$APPDATA\lol-remote\*.*"
          ${ExitFor}
        ${EndIf}
      ${EndIf}
      Sleep 250
    ${Next}
    ; still locked after 5 seconds: remove what can be removed
    RMDir /r "$APPDATA\lol-remote"
    RMDir "$INSTDIR"
    Pop $R0
  ${EndIf}
!macroend
