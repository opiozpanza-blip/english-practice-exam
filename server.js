const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const PORT = Number(process.env.PORT || 3000);
const INDEX = path.join(__dirname, "index.html");

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store"
    });
    return res.end(fs.readFileSync(INDEX));
  }
  res.writeHead(404, {"Content-Type": "text/plain; charset=utf-8"});
  res.end("Not found");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`English exam running on port ${PORT}`);
});
