import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  platform: process.platform,
  listModels: (baseUrl: string) => ipcRenderer.invoke('backend:models', baseUrl),
  getContext: (kind: string, baseUrl: string, model: string) =>
    ipcRenderer.invoke('backend:context', kind, baseUrl, model),
  startChat: (id: string, req: unknown) => ipcRenderer.send('chat:start', id, req),
  stopChat: (id: string) => ipcRenderer.send('chat:stop', id),
  onChatEvent: (cb: (ev: any) => void) => {
    const handler = (_e: unknown, ev: any) => cb(ev);
    ipcRenderer.on('chat:event', handler);
    return () => ipcRenderer.removeListener('chat:event', handler);
  },
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    toggleMaximize: () => ipcRenderer.send('win:toggleMaximize'),
    close: () => ipcRenderer.send('win:close'),
    isMaximized: () => ipcRenderer.invoke('win:isMaximized') as Promise<boolean>,
    onState: (cb: (maximized: boolean) => void) => {
      const handler = (_e: unknown, v: boolean) => cb(v);
      ipcRenderer.on('win:state', handler);
      return () => ipcRenderer.removeListener('win:state', handler);
    },
  },
});
