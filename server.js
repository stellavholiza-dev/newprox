'use strict';

require('dotenv').config();
const net = require('node:net');

const REMOTE_HOST = process.env.REMOTE_HOST;
const REMOTE_PORT = Number(process.env.REMOTE_PORT);
const LOCAL_HOST = process.env.LOCAL_HOST || '0.0.0.0';
const LOCAL_PORT = Number(process.env.LOCAL_PORT || 443);
const CONNECT_TIMEOUT_MS = Number(process.env.CONNECT_TIMEOUT_MS || 15000);

function validPort(port) {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

if (!REMOTE_HOST || !validPort(REMOTE_PORT) || !validPort(LOCAL_PORT) ||
    !Number.isFinite(CONNECT_TIMEOUT_MS) || CONNECT_TIMEOUT_MS < 1000) {
  console.error('Configuration error: check REMOTE_HOST, REMOTE_PORT, LOCAL_PORT and CONNECT_TIMEOUT_MS.');
  process.exit(1);
}

const server = net.createServer((client) => {
  const peer = `${client.remoteAddress || 'unknown'}:${client.remotePort || 'unknown'}`;
  console.log(`[${peer}] client connected`);

  const upstream = net.createConnection({ host: REMOTE_HOST, port: REMOTE_PORT });
  let settled = false;
  let connected = false;

  const connectTimer = setTimeout(() => {
    if (!connected) {
      console.error(`[${peer}] upstream connect timed out after ${CONNECT_TIMEOUT_MS}ms`);
      client.destroy(new Error('Upstream connect timeout'));
      upstream.destroy();
    }
  }, CONNECT_TIMEOUT_MS);
  connectTimer.unref();

  // Buffer client data until the upstream TCP connection is ready.
  client.pause();

  upstream.once('connect', () => {
    connected = true;
    clearTimeout(connectTimer);
    console.log(`[${peer}] upstream connected to ${REMOTE_HOST}:${REMOTE_PORT}`);

    // pipe() manages write-buffer backpressure in both directions.
    client.pipe(upstream);
    upstream.pipe(client);
    client.resume();
  });

  function destroyPair(side, err) {
    if (settled) return;
    settled = true;
    clearTimeout(connectTimer);
    const code = err && (err.code || err.message);
    console.error(`[${peer}] ${side} socket error${code ? `: ${code}` : ''}`);
    if (!client.destroyed) client.destroy();
    if (!upstream.destroyed) upstream.destroy();
  }

  client.on('error', (err) => destroyPair('client', err));
  upstream.on('error', (err) => destroyPair('upstream', err));

  client.on('close', () => {
    clearTimeout(connectTimer);
    if (!upstream.destroyed) upstream.destroy();
    console.log(`[${peer}] client socket closed`);
  });

  upstream.on('close', () => {
    clearTimeout(connectTimer);
    if (!client.destroyed) client.destroy();
    console.log(`[${peer}] upstream socket closed`);
  });
});

server.on('error', (err) => {
  console.error(`Proxy listener error: ${err.code || err.message}`);
  process.exitCode = 1;
});

server.listen(LOCAL_PORT, LOCAL_HOST, () => {
  console.log(`TCP proxy listening on ${LOCAL_HOST}:${LOCAL_PORT}`);
  console.log(`Forwarding to ${REMOTE_HOST}:${REMOTE_PORT}`);
  console.log('Raw payload logging is disabled.');
});

function shutdown(signal) {
  console.log(`${signal} received; stopping listener`);
  server.close(() => process.exit(0));
  // Existing sockets are allowed a short time to close, then process exits.
  const forceExit = setTimeout(() => process.exit(1), 5000);
  forceExit.unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
