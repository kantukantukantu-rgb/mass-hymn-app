// 빛가람 전례 - 윈도우용 껍데기 (Electron)
// 화면은 안드로이드 앱과 같은 app/index.html 을 그대로 씀.
// 브라우저 보안 규칙 때문에 화면이 굿뉴스를 직접 읽을 수 없어서, 이 파일이 대신 읽어 전달함.
const { app, BrowserWindow, ipcMain, net, powerSaveBlocker, Menu } = require("electron");
const path = require("path");

if (!app.requestSingleInstanceLock()) app.quit();   // 두 번 실행해도 창은 하나만
Menu.setApplicationMenu(null);                       // 위쪽 메뉴 줄 없앰

// 굿뉴스 페이지만 읽어 줌 (다른 주소는 거절)
ipcMain.handle("http-get", async (_e, url) => {
  if (!/^https:\/\/maria\.catholic\.or\.kr\//.test(String(url))) throw new Error("허용되지 않은 주소");
  const r = await net.fetch(url);
  return await r.text();
});

ipcMain.on("quit", () => app.quit());   // 화면의 '종료' 버튼

let win = null;
app.whenReady().then(() => {
  powerSaveBlocker.start("prevent-display-sleep");   // 미사 중 화면 꺼짐 방지
  win = new BrowserWindow({
    width: 1280, height: 800, fullscreen: true,
    backgroundColor: "#16130f", title: "빛가람 전례",
    icon: path.join(__dirname, "icon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true }
  });
  win.loadFile(path.join(__dirname, "app", "index.html"));
  // F11: 전체 화면 켜기/끄기
  win.webContents.on("before-input-event", (e, i) => {
    if (i.type === "keyDown" && i.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
});
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on("window-all-closed", () => app.quit());
