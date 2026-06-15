const { updateCloudUrl } = require('../utils/config');

const configMiddleware = (req, res, next) => {
  const xCloudUrl = req.headers['x-cloud-url'];
  if (xCloudUrl) {
    updateCloudUrl(xCloudUrl);
  }
  next();
};

module.exports = configMiddleware;
