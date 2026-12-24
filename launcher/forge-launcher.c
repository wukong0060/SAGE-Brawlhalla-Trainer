/* ============================================================================
 * SAGE FORGE — native Windows launcher (v12.4.0).
 *
 * A real Win32 GUI application, not a cmd script:
 *   - double-click FORGE-Launcher.exe -> Forge starts in a hidden local
 *     server process and the workspace opens in the default browser;
 *   - the portable runtime shipped next to the launcher (runtime\node.exe)
 *     is used first, so the user never installs or downloads Node;
 *   - a tray icon keeps Forge alive with Open Workspace / Open Log / Exit;
 *   - closing the window minimizes to the tray (Forge keeps running);
 *   - the server child process is terminated through its own process handle
 *     on exit (never shells out to external tools, never writes the
 *     registry, never downloads anything, never touches the game or any
 *     system setting).
 *
 * Rebuild (Linux cross-compile, no Windows machine required):
 *   zig cc -target x86_64-windows-gnu -O ReleaseFast \
 *        -lkernel32 -luser32 -lshell32 -lgdi32 \
 *        launcher/forge-launcher.c -o build/launcher/FORGE-Launcher.exe
 * (scripts/build_launcher.mjs wraps this, including the icon step.)
 *
 * Safety contract (mirrors AGENTS.md): this launcher only starts the local
 * Node workspace server and opens a browser. It never touches the game, the
 * network beyond localhost, the registry, or any system setting.
 * ==========================================================================*/

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define WM_TRAYICON (WM_APP + 1)
#define IDM_OPEN_WORKSPACE 2001
#define IDM_OPEN_LOG       2002
#define IDM_EXIT           2003
#define MUTEX_NAME         L"SAGE-FORGE-Launcher-SingleInstance-Mutex"
#define SERVER_URL_PREFIX  "http://127.0.0.1:"
#define URL_SCAN_BYTES     4096

static HANDLE g_childProcess = NULL;   /* node server.mjs */
static HANDLE g_childStdoutRead = NULL;
static HANDLE g_pipeThread = NULL;
static HWND g_hWnd = NULL;
static NOTIFYICONDATAW g_nid;
static BOOL g_trayAdded = FALSE;
static BOOL g_serverReady = FALSE;
static wchar_t g_exeDir[MAX_PATH];
static wchar_t g_url[256];
static wchar_t g_logPath[MAX_PATH];
static wchar_t g_statePath[MAX_PATH];
static CRITICAL_SECTION g_logLock;

/* ------------------------------------------------------------------ log -- */
static void LogLineA(const char *textA) {
  if (!textA) return;
  EnterCriticalSection(&g_logLock);
  HANDLE f = CreateFileW(g_logPath, FILE_APPEND_DATA, FILE_SHARE_READ, NULL,
                         OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  if (f != INVALID_HANDLE_VALUE) {
    SYSTEMTIME st;
    GetLocalTime(&st);
    char stamp[64];
    const char *mon = "?";
    switch (st.wMonth) { /* fixed 3-letter stamps keep the log ASCII-only */
      case 1: mon = "Jan"; break; case 2: mon = "Feb"; break; case 3: mon = "Mar"; break;
      case 4: mon = "Apr"; break; case 5: mon = "May"; break; case 6: mon = "Jun"; break;
      case 7: mon = "Jul"; break; case 8: mon = "Aug"; break; case 9: mon = "Sep"; break;
      case 10: mon = "Oct"; break; case 11: mon = "Nov"; break; case 12: mon = "Dec"; break;
    }
    wsprintfA(stamp, "[%04d-%s-%02d %02d:%02d:%02d] ", (int)st.wYear, mon,
              (int)st.wDay, (int)st.wHour, (int)st.wMinute, (int)st.wSecond);
    DWORD written = 0;
    WriteFile(f, stamp, lstrlenA(stamp), &written, NULL);
    WriteFile(f, textA, lstrlenA(textA), &written, NULL);
    WriteFile(f, "\r\n", 2, &written, NULL);
    CloseHandle(f);
  }
  LeaveCriticalSection(&g_logLock);
}

static void LogLineW(const wchar_t *textW) {
  char buffer[1024];
  int n = WideCharToMultiByte(CP_UTF8, 0, textW, -1, buffer, sizeof(buffer) - 1, NULL, NULL);
  if (n > 0) { buffer[sizeof(buffer) - 1] = 0; LogLineA(buffer); }
}

/* --------------------------------------------------------------- paths -- */
static void BuildAppPaths(void) {
  wchar_t exePath[MAX_PATH];
  GetModuleFileNameW(NULL, exePath, MAX_PATH);
  lstrcpynW(g_exeDir, exePath, MAX_PATH);
  /* strip the file name -> directory that ships with runtime\ + dist\ */
  wchar_t *slash = g_exeDir + lstrlenW(g_exeDir);
  while (slash > g_exeDir && *slash != L'\\' && *slash != L'/') slash--;
  if (slash > g_exeDir) *slash = 0;
  wsprintfW(g_logPath, L"%s\\forge-launcher.log", g_exeDir);
  wsprintfW(g_statePath, L"%s\\launcher-state.json", g_exeDir);
}

static BOOL FileExistsW(const wchar_t *path) {
  DWORD attrs = GetFileAttributesW(path);
  return attrs != INVALID_FILE_ATTRIBUTES && !(attrs & FILE_ATTRIBUTE_DIRECTORY);
}

/* ---------------------------------------------------------- state file -- */
static void WriteStateFile(int port, DWORD pid) {
  HANDLE f = CreateFileW(g_statePath, GENERIC_WRITE, 0, NULL,
                         CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  if (f == INVALID_HANDLE_VALUE) return;
  char body[256];
  int n = wsprintfA(body,
    "{\n  \"product\": \"SAGE FORGE launcher\",\n  \"url\": \"http://127.0.0.1:%d\",\n  \"pid\": %lu,\n  \"writtenBy\": \"FORGE-Launcher.exe\"\n}\n",
    port, (unsigned long)pid);
  DWORD written = 0;
  WriteFile(f, body, n, &written, NULL);
  CloseHandle(f);
}

/* ----------------------------------------------------------- node path -- */
/* The portable runtime shipped next to the launcher wins; the system PATH is
 * the fallback. The launcher never downloads anything. */
static BOOL ResolveNodePath(wchar_t *out, DWORD cch) {
  wchar_t candidate[MAX_PATH];
  wsprintfW(candidate, L"%s\\runtime\\node.exe", g_exeDir);
  if (FileExistsW(candidate)) {
    lstrcpynW(out, candidate, (int)cch);
    LogLineW(L"node runtime: bundled runtime\\node.exe");
    return TRUE;
  }
  DWORD found = SearchPathW(NULL, L"node.exe", NULL, cch, out, NULL);
  if (found > 0 && found < cch) {
    LogLineW(L"node runtime: system PATH node.exe (no bundled runtime\\node.exe found)");
    return TRUE;
  }
  return FALSE;
}

/* ----------------------------------------------------------- tray icon -- */
static void AddTrayIcon(HWND hWnd) {
  if (g_trayAdded) return;
  ZeroMemory(&g_nid, sizeof(g_nid));
  g_nid.cbSize = sizeof(g_nid);
  g_nid.hWnd = hWnd;
  g_nid.uID = 1;
  g_nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
  g_nid.uCallbackMessage = WM_TRAYICON;
  g_nid.hIcon = LoadIconW(NULL, (LPCWSTR)IDI_APPLICATION);
  lstrcpynW(g_nid.szTip, L"SAGE FORGE - running", ARRAYSIZE(g_nid.szTip));
  g_trayAdded = Shell_NotifyIconW(NIM_ADD, &g_nid) != FALSE;
}

static void RemoveTrayIcon(void) {
  if (g_trayAdded) {
    Shell_NotifyIconW(NIM_DELETE, &g_nid);
    g_trayAdded = FALSE;
  }
}

/* ------------------------------------------------------------- browser -- */
static void OpenWorkspace(void) {
  if (!g_serverReady) return;
  LogLineW(g_url);
  ShellExecuteW(NULL, L"open", g_url, NULL, NULL, SW_SHOWNORMAL);
}

static void OpenLogFile(void) {
  ShellExecuteW(NULL, L"open", g_logPath, NULL, NULL, SW_SHOWNORMAL);
}

/* ------------------------------------------------------- server output -- */
/* Scans the child's stdout for the server's ready line:
 *   "Forge local workspace: http://127.0.0.1:4173 ..."
 * (src/server-port.js prints it after the bind succeeds). */
static DWORD ExtractPort(const char *text, DWORD len) {
  const char *needle = SERVER_URL_PREFIX;
  const size_t needleLen = strlen(needle);
  for (DWORD i = 0; i + needleLen < len; i++) {
    if (memcmp(text + i, needle, needleLen) == 0) {
      DWORD port = 0;
      DWORD j = i + (DWORD)needleLen;
      BOOL digits = FALSE;
      while (j < len && text[j] >= '0' && text[j] <= '9') {
        port = port * 10 + (DWORD)(text[j] - '0');
        digits = TRUE;
        j++;
        if (port > 99999) return 0;
      }
      return digits ? port : 0;
    }
  }
  return 0;
}

struct PipeCtx { char carry[URL_SCAN_BYTES]; DWORD carryLen; };

static void HandleServerOutput(struct PipeCtx *ctx, const char *chunk, DWORD len) {
  /* Log everything the server prints (server output is ASCII). */
  {
    char stamp[URL_SCAN_BYTES + 16];
    lstrcpynA(stamp, "[server] ", ARRAYSIZE(stamp));
    DWORD copy = len < (URL_SCAN_BYTES - 16) ? len : (URL_SCAN_BYTES - 16);
    memcpy(stamp + 9, chunk, copy);
    stamp[9 + copy] = 0;
    LogLineA(stamp);
  }
  /* Carry window so a URL split across reads is still found. */
  DWORD total = ctx->carryLen + len;
  char *window = (char *)HeapAlloc(GetProcessHeap(), 0, total + 1);
  if (!window) return;
  memcpy(window, ctx->carry, ctx->carryLen);
  memcpy(window + ctx->carryLen, chunk, len);
  window[total] = 0;
  if (!g_serverReady) {
    DWORD port = ExtractPort(window, total);
    if (port > 0 && port < 65536) {
      wsprintfW(g_url, L"http://127.0.0.1:%lu", (unsigned long)port);
      g_serverReady = TRUE;
      WriteStateFile((int)port, g_childProcess ? GetProcessId(g_childProcess) : 0);
      LogLineW(L"server ready; opening the workspace in the default browser");
      OpenWorkspace();
      if (g_hWnd) ShowWindow(g_hWnd, SW_HIDE); /* minimize to tray */
    }
  }
  /* Keep the tail for the next chunk. */
  DWORD keep = total < URL_SCAN_BYTES ? total : URL_SCAN_BYTES;
  memcpy(ctx->carry, window + total - keep, keep);
  ctx->carryLen = keep;
  HeapFree(GetProcessHeap(), 0, window);
}

static DWORD WINAPI PipeReaderThread(LPVOID param) {
  (void)param;
  struct PipeCtx ctx; ctx.carryLen = 0; ctx.carry[0] = 0;
  char buffer[1024];
  DWORD read = 0;
  for (;;) {
    if (!ReadFile(g_childStdoutRead, buffer, sizeof(buffer), &read, NULL) || read == 0) break;
    HandleServerOutput(&ctx, buffer, read);
  }
  /* The pipe closed: the server process ended. */
  if (g_serverReady) {
    LogLineW(L"server process ended");
    if (g_hWnd) {
      MessageBoxW(g_hWnd,
        L"The Forge local server process has exited.\n\nOpen forge-launcher.log for the server output, then start Forge again.",
        L"SAGE FORGE", MB_OK | MB_ICONINFORMATION);
    }
  }
  return 0;
}

/* ---------------------------------------------------------- server run -- */
static BOOL StartServer(HWND hWnd, wchar_t *problem, DWORD cchProblem) {
  (void)hWnd;
  wchar_t nodePath[MAX_PATH];
  if (!ResolveNodePath(nodePath, MAX_PATH)) {
    lstrcpynW(problem,
      L"No Node runtime found.\n\nThis launcher expects the portable runtime shipped next to it (runtime\\node.exe). Without it, install Node.js 20+ from nodejs.org or re-download the full FORGE release.",
      cchProblem);
    return FALSE;
  }
  wchar_t distIndex[MAX_PATH];
  wsprintfW(distIndex, L"%s\\dist\\index.html", g_exeDir);
  if (!FileExistsW(distIndex)) {
    lstrcpynW(problem,
      L"The built workspace (dist\\index.html) is missing.\n\nRe-download the full FORGE release, or run START-FORGE.cmd --rebuild once to build it.",
      cchProblem);
    return FALSE;
  }

  SECURITY_ATTRIBUTES sa = { sizeof(sa), NULL, TRUE };
  HANDLE stdoutWrite = NULL, stderrWrite = NULL;
  if (!CreatePipe(&g_childStdoutRead, &stdoutWrite, &sa, 0) ||
      !CreatePipe(NULL, &stderrWrite, &sa, 0)) {
    lstrcpynW(problem, L"Could not create the server output pipes.", cchProblem);
    return FALSE;
  }
  SetHandleInformation(g_childStdoutRead, HANDLE_FLAG_INHERIT, 0);

  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  ZeroMemory(&si, sizeof(si));
  si.cb = sizeof(si);
  si.dwFlags = STARTF_USESTDHANDLES | STARTF_USESHOWWINDOW;
  si.wShowWindow = SW_HIDE;
  si.hStdOutput = stdoutWrite;
  si.hStdError = stderrWrite;
  wchar_t cmdLine[MAX_PATH * 2];
  wsprintfW(cmdLine, L"\"%s\" server.mjs", nodePath);
  LogLineW(L"starting the local Forge workspace server (node server.mjs)");

  BOOL ok = CreateProcessW(NULL, cmdLine, NULL, NULL, TRUE,
                           CREATE_NO_WINDOW, NULL, g_exeDir, &si, &pi);
  CloseHandle(stdoutWrite);
  CloseHandle(stderrWrite);
  if (!ok) {
    CloseHandle(g_childStdoutRead);
    g_childStdoutRead = NULL;
    wsprintfW(problem, L"Could not start the Forge server process (error %lu).", (unsigned long)GetLastError());
    return FALSE;
  }
  CloseHandle(pi.hThread);
  g_childProcess = pi.hProcess;
  g_pipeThread = CreateThread(NULL, 0, PipeReaderThread, NULL, 0, NULL);
  return TRUE;
}

static void StopServer(void) {
  if (g_childProcess) {
    LogLineW(L"stopping the Forge server");
    TerminateProcess(g_childProcess, 0);
    WaitForSingleObject(g_childProcess, 5000);
    CloseHandle(g_childProcess);
    g_childProcess = NULL;
  }
  if (g_childStdoutRead) { CloseHandle(g_childStdoutRead); g_childStdoutRead = NULL; }
  if (g_pipeThread) { CloseHandle(g_pipeThread); g_pipeThread = NULL; }
}

/* ------------------------------------------------------------ window ---- */
static LRESULT CALLBACK WndProc(HWND hWnd, UINT msg, WPARAM wParam, LPARAM lParam) {
  switch (msg) {
    case WM_CREATE:
      AddTrayIcon(hWnd);
      return 0;
    case WM_TRAYICON:
      if (LOWORD(lParam) == WM_RBUTTONUP) {
        HMENU menu = CreatePopupMenu();
        AppendMenuW(menu, MF_STRING, IDM_OPEN_WORKSPACE, L"Open Workspace");
        AppendMenuW(menu, MF_STRING, IDM_OPEN_LOG, L"Open Log");
        AppendMenuW(menu, MF_SEPARATOR, 0, NULL);
        AppendMenuW(menu, MF_STRING, IDM_EXIT, L"Exit Forge");
        POINT pt;
        GetCursorPos(&pt);
        SetForegroundWindow(hWnd);
        DWORD cmd = TrackPopupMenu(menu, TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_NONOTIFY,
                                   pt.x, pt.y, 0, hWnd, NULL);
        DestroyMenu(menu);
        if (cmd == IDM_OPEN_WORKSPACE) OpenWorkspace();
        else if (cmd == IDM_OPEN_LOG) OpenLogFile();
        else if (cmd == IDM_EXIT) { StopServer(); RemoveTrayIcon(); PostQuitMessage(0); }
      } else if (LOWORD(lParam) == WM_LBUTTONDBLCLK || LOWORD(lParam) == WM_LBUTTONUP) {
        OpenWorkspace();
      }
      return 0;
    case WM_COMMAND:
      if (LOWORD(wParam) == IDM_OPEN_WORKSPACE) OpenWorkspace();
      else if (LOWORD(wParam) == IDM_OPEN_LOG) OpenLogFile();
      else if (LOWORD(wParam) == IDM_EXIT) { StopServer(); RemoveTrayIcon(); PostQuitMessage(0); }
      return 0;
    case WM_CLOSE:
      /* Closing the window keeps Forge running in the tray. */
      ShowWindow(hWnd, SW_HIDE);
      return 0;
    case WM_DESTROY:
      RemoveTrayIcon();
      PostQuitMessage(0);
      return 0;
  }
  return DefWindowProcW(hWnd, msg, wParam, lParam);
}

static DWORD WINAPI ServerWatchdogThread(LPVOID param) {
  (void)param;
  /* Show a real status window briefly; it hides to the tray when the server
   * is ready (PipeReaderThread hides it). */
  if (g_hWnd) {
    ShowWindow(g_hWnd, SW_SHOWNORMAL);
    UpdateWindow(g_hWnd);
  }
  WaitForSingleObject(g_childProcess, 15000);
  return 0;
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR cmdLine, int nShow) {
  (void)hPrev; (void)cmdLine; (void)nShow;
  InitializeCriticalSection(&g_logLock);
  BuildAppPaths();
  LogLineA("----- FORGE launcher start -----");

  /* Single instance: a second launch just opens the running workspace. */
  HANDLE mutex = CreateMutexW(NULL, TRUE, MUTEX_NAME);
  BOOL alreadyRunning = (GetLastError() == ERROR_ALREADY_EXISTS);
  if (alreadyRunning) {
    /* Read the state file written by the running instance. */
    HANDLE f = CreateFileW(g_statePath, GENERIC_READ, FILE_SHARE_WRITE, NULL,
                           OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (f != INVALID_HANDLE_VALUE) {
      char body[512];
      DWORD read = 0;
      ReadFile(f, body, sizeof(body) - 1, &read, NULL);
      CloseHandle(f);
      body[read] = 0;
      const char *needle = SERVER_URL_PREFIX;
      char *hit = strstr(body, needle);
      if (hit) {
        int port = atoi(hit + strlen(needle));
        if (port > 0 && port < 65536) {
          wsprintfW(g_url, L"http://127.0.0.1:%d", port);
          ShellExecuteW(NULL, L"open", g_url, NULL, NULL, SW_SHOWNORMAL);
          ReleaseMutex(mutex);
          CloseHandle(mutex);
          return 0;
        }
      }
    }
    MessageBoxW(NULL, L"Forge is already running (see the tray icon near the clock).",
                L"SAGE FORGE", MB_OK | MB_ICONINFORMATION);
    ReleaseMutex(mutex);
    CloseHandle(mutex);
    return 0;
  }

  /* Register the status window class. */
  const wchar_t *cls = L"FORGELauncherWnd";
  WNDCLASSW wc;
  ZeroMemory(&wc, sizeof(wc));
  wc.lpfnWndProc = WndProc;
  wc.hInstance = hInst;
  wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
  wc.hIcon = LoadIconW(NULL, (LPCWSTR)IDI_APPLICATION);
  wc.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
  wc.lpszClassName = cls;
  RegisterClassW(&wc);

  g_hWnd = CreateWindowExW(WS_EX_APPWINDOW, cls,
    L"SAGE FORGE - starting", WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
    CW_USEDEFAULT, CW_USEDEFAULT, 420, 150, NULL, NULL, hInst, NULL);
  if (!g_hWnd) return 1;

  wchar_t problem[1024];
  problem[0] = 0;
  if (!StartServer(g_hWnd, problem, ARRAYSIZE(problem))) {
    LogLineW(problem);
    MessageBoxW(NULL, problem, L"SAGE FORGE - could not start", MB_OK | MB_ICONERROR);
    /* Open the app folder so the user can see what is present. */
    ShellExecuteW(NULL, L"open", g_exeDir, NULL, NULL, SW_SHOWNORMAL);
    ReleaseMutex(mutex);
    CloseHandle(mutex);
    return 1;
  }

  MSG msg;
  CreateThread(NULL, 0, ServerWatchdogThread, NULL, 0, NULL);
  while (GetMessageW(&msg, NULL, 0, 0) > 0) {
    TranslateMessage(&msg);
    DispatchMessageW(&msg);
  }
  LogLineA("----- FORGE launcher exit -----");
  ReleaseMutex(mutex);
  CloseHandle(mutex);
  DeleteCriticalSection(&g_logLock);
  return 0;
}
