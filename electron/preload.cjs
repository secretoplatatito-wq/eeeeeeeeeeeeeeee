const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('coolexcDesktop', {
  isDesktop: true,
  platform: process.platform,
});
