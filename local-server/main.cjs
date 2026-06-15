const { app, BrowserWindow, Tray, Menu } = require('electron');
const path = require('path');

let tray = null;
let window = null;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('ready', () => {
    // Start Express server
    require('./server');

    // Create a visible window that loads the local server UI
    window = new BrowserWindow({
      width: 800,
      height: 600,
      title: 'ClinicFlow Local Server',
      webPreferences: {
        nodeIntegration: false
      }
    });

    const port = process.env.PORT || 5001;
    
    // Wait a brief moment for Express to start listening
    setTimeout(() => {
      window.loadURL(`http://localhost:${port}/`);
      window.webContents.openDevTools();
    }, 1000);
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
