// 화면(index.html)에 굿뉴스 읽기 기능 하나만 열어 줌
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktopHttp", { get: (url) => ipcRenderer.invoke("http-get", url) });
