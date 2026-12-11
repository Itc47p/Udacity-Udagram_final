'use strict';

const { validateApiUrl } = require('./build-production');
const apiUrl = new URL(validateApiUrl(process.env.API_URL));

module.exports = {
  '/api/v0': {
    target: apiUrl.origin,
    secure: true,
    changeOrigin: true,
    pathRewrite: { '^/api/v0': apiUrl.pathname.replace(/\/+$/, '') }
  }
};
