const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-6.3-astra";

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
    res.writeHead(200, {"Content-Type":"text/html; charset=utf-8"});
    return res.end(fs.readFileSync(path.join(__dirname, "index.html")));
  }
  if (req.method === "POST" && url.pathname === "/api/chat") {
    if (!API_KEY) {
      res.writeHead(503, {"Content-Type":"application/json"});
      return res.end(JSON.stringify({error:"AI chat is not configured. Add your OpenAI API key to the server environment, then restart the server."}));
    }
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 20000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const body = JSON.parse(raw || "{}");
        const question = String(body.question || "").trim().slice(0, 3000);
        const context = String(body.context || "").slice(0, 3000);
        const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
        if (!question) {
          res.writeHead(400, {"Content-Type":"application/json"});
          return res.end(JSON.stringify({error:"Please type a question first."}));
        }
        const input = [
          {role:"system", content:[
            "You are a kind, patient English tutor inside a beginner-friendly English exam.",
            "Answer in simple, clear language suited to the student's level.",
            "For grammar, briefly explain the rule and give 2 or 3 short examples.",
            "If Arabic helps, add a separate section titled الشرح بالعربية. Never mix Arabic and English in the same paragraph.",
            "Use the current exam context when relevant. Be encouraging, concise, and accurate.",
            "For unrelated questions, politely guide the student back to English learning.",
            "Exam context: " + context
          ].join("\\n")},
          ...history.filter(m => m && ["user","assistant"].includes(m.role) && typeof m.content === "string")
            .map(m => ({role:m.role, content:m.content.slice(0,3000)})),
          {role:"user", content:question}
        ];
        const apiRes = await fetch("https://api.openai.com/v1/responses", {
          method:"POST",
          headers:{"Authorization":`Bearer ${API_KEY}`, "Content-Type":"application/json"},
          body:JSON.stringify({model:MODEL, input, max_output_tokens:700})
        });
        const result = await apiRes.json();
        if (!apiRes.ok) {
          const message = result?.error?.message || "The AI service returned an error.";
          res.writeHead(apiRes.status, {"Content-Type":"application/json"});
          return res.end(JSON.stringify({error:message}));
        }
        const answer = (result.output || []).flatMap(x => x.content || [])
          .filter(x => x.type === "output_text").map(x => x.text).join("\\n").trim();
        res.writeHead(200, {"Content-Type":"application/json"});
        res.end(JSON.stringify({answer:answer || "Sorry, I couldn't create an answer. Please try another question."}));
      } catch (e) {
        res.writeHead(500, {"Content-Type":"application/json"});
        res.end(JSON.stringify({error:"Something went wrong while contacting the AI assistant. Please try again."}));
      }
    });
    return;
  }
  res.writeHead(404, {"Content-Type":"text/plain; charset=utf-8"});
  res.end("Not found");
});
server.listen(PORT, () => {
  console.log(`English exam running at http://localhost:${PORT}`);
  if (!API_KEY) console.log("Set OPENAI_API_KEY in your environment to enable AI chat.");
});
