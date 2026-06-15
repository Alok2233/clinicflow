const { io: ClientIO } = require('socket.io-client');

let cloudUrl = process.env.CLOUD_URL || 'http://localhost:5000';
let cloudSocket = null;
let localIo = null;
let db = null;
let performDownstreamSync = null;

function setLocalIo(ioInstance) {
  localIo = ioInstance;
}

function setDb(dbInstance) {
  db = dbInstance;
}

function setSyncFunc(syncFunc) {
  performDownstreamSync = syncFunc;
}

function getCloudUrl() {
  return cloudUrl;
}

function updateCloudUrl(newUrl) {
  if (!newUrl || newUrl === cloudUrl) return;
  console.log(`Updating Cloud URL in local server to: ${newUrl}`);
  cloudUrl = newUrl;
  connectCloudSocket();
}

function connectCloudSocket() {
  if (cloudSocket) {
    cloudSocket.disconnect();
  }

  console.log(`Connecting to Cloud Socket at ${cloudUrl}...`);
  cloudSocket = ClientIO(cloudUrl);

  cloudSocket.on('connect', () => {
    console.log('✅ Local Server connected to Cloud Socket');
  });

  cloudSocket.on('data_changed', async () => {
    console.log('☁️ Cloud data changed! Triggering downstream sync...');
    if (!db || !performDownstreamSync || !localIo) {
      console.warn('DB, localIo or performDownstreamSync not set yet in config utility');
      return;
    }
    const user = db.prepare('SELECT id FROM users WHERE cloud_token IS NOT NULL LIMIT 1').get();
    if (user) {
      try {
        await performDownstreamSync(user.id);
        localIo.emit('local_data_changed');
      } catch (err) {
        console.error('Downstream sync failed via socket trigger', err.message);
      }
    }
  });
}

module.exports = {
  getCloudUrl,
  updateCloudUrl,
  setLocalIo,
  setDb,
  setSyncFunc,
  connectCloudSocket
};
