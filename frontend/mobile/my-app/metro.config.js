const { getDefaultConfig } = require('expo/metro-config');
const http = require('node:http');

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;

// Expo Web uses the same origin as Metro for local API requests.
config.server.enhanceMiddleware = (middleware, server) => {
  const next = enhance ? enhance(middleware, server) : middleware;
  return (req, res, done) => {
    if (!req.url.startsWith('/api/v1/')) return next(req, res, done);
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) {
      res.writeHead(403).end();
      return;
    }
    const headers = {};
    for (const key of ['authorization', 'content-type', 'accept']) {
      if (req.headers[key]) headers[key] = req.headers[key];
    }
    const upstream = http.request({
      hostname: '127.0.0.1', port: 5000, path: req.url, method: req.method, headers,
    }, response => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Cannot reach the local CRM backend on port 5000.' }));
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  };
};

module.exports = config;
