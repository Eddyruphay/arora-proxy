const http = require('http');
const net = require('net');
const { URL } = require('url');

// Create an HTTP server to listen for proxy requests
const server = http.createServer((req, res) => {
  // This handles regular HTTP proxy requests
  console.log(`[${new Date().toISOString()}] PROXY HTTP Request: ${req.method} ${req.url}`);

  const { hostname, port, pathname, search, hash } = new URL(req.url);
  const options = {
    hostname,
    port: port || 80,
    path: `${pathname}${search}${hash}`,
    method: req.method,
    headers: req.headers,
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (e) => {
    console.error(`Proxy request error: ${e.message}`);
    res.writeHead(502); // Bad Gateway
    res.end(`Proxy request error: ${e.message}`);
  });

  req.pipe(proxyReq, { end: true });
});

// Listen for CONNECT requests (for HTTPS)
server.on('connect', (req, clientSocket, head) => {
  const { port, hostname } = new URL(`http://${req.url}`);
  const serverPort = port || 443;

  console.log(`[${new Date().toISOString()}] PROXY HTTPS (CONNECT): ${hostname}:${serverPort}`);

  const serverSocket = net.connect(serverPort, hostname, () => {
    clientSocket.write('HTTP/1.1 200 Connection Established\r\n' +
                      'Proxy-agent: Node.js-Proxy\r\n' + 
                      '\r\n');
    serverSocket.write(head);
    serverSocket.pipe(clientSocket, { end: true });
    clientSocket.pipe(serverSocket, { end: true });
  });

  serverSocket.on('error', (e) => {
    console.error(`Server socket error: ${e.message}`);
    clientSocket.end(`HTTP/1.1 502 Bad Gateway\r\n\r\n`);
  });

  clientSocket.on('error', (e) => {
    console.error(`Client socket error: ${e.message}`);
    serverSocket.end();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Forward Proxy server running on port ${PORT}`);
});