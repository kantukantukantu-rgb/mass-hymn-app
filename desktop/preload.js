// 화면(index.html)에 굿뉴스 읽기와 앱 종료 두 가지만 열어 줌
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktopHttp", {
  get: (url) => ipcRenderer.invoke("http-get", url),   // 굿뉴스 읽기
  quit: () => ipcRenderer.send("quit")                   // 앱 종료 버튼
});
