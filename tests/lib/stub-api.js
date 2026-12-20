// A stand-in for Anthropic's API, so the tests cost nothing and always get
// the same kind of answer. It reads what the site sent and answers with a
// line that says what it understood (who is speaking, what about), which is
// what the tests check. Every request is also appended to STUB_LOG, one JSON
// object a line, so a test can look at exactly what the site asked.
//  - beside a game: "coach line N from WHO ..."; PASS when the site is only
//    watching and the last event's text is "quiet"; a FOLLOW line when the
//    player asks for something "every move", and FOLLOW: off on "stop"
//  - in the TV's chat: "stub line N from WHO about <what's on>"
const http = require('http'); const fs = require('fs');
const PORT = +process.env.STUB_PORT || 8199, LOG = process.env.STUB_LOG || require('path').join(require('os').tmpdir(), 'stub-api.log');
let n = 0;
http.createServer((req, res) => {
  let body = ''; req.on('data', d => body += d); req.on('end', () => {
    fs.appendFileSync(LOG, JSON.stringify({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') }) + '\n');
    const b = JSON.parse(body || '{}');
    let u = (b.messages && b.messages[0] && b.messages[0].content) || ''; const img = Array.isArray(u) && u.some(c => c.type === 'image'); if (Array.isArray(u)) u = u.filter(c => c.type === 'text').map(c => c.text).join('\n');
    const who = (/Write (.+?)'s next/.exec(u) || /You are (.+?), keeping/.exec(u) || [])[1] || '?';
    if (/keeping .+ company/.test(u) && /You're watching/.test(u) && /quiet<\/events>/.test(u)) { return setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'msg_p', type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text: 'PASS' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } })); }, 300); }
    if (/keeping .+ company/.test(u)) { n++; const t = `coach line ${n} from ${who}` + (/just said/.test(u) ? ' answering ' + ((/just said: "([^"]*)"/.exec(u) || [])[1]) + '\nNOTE player: asks for tips' + (/just said: "[^"]*every move/.test(u) && !/just said: "stop/.test(u) ? '\nFOLLOW: best move each turn' : /just said: "stop/.test(u) ? '\nFOLLOW: off' : '') : /<follow>/.test(u) ? ' following: ' + ((/What just happened:\n(?:.*\n)*?(- [^\n]*)\n<\/events>/.exec(u) || [])[1] || '') : ' on ' + ((/What just happened:\n(.*)/.exec(u) || [])[1] || '')); return setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'msg_c' + n, type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text: t }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } })); }, 400); }
    n++;
    const text = (process.env.NOTE && /Write .+?'s next message, responding/.test(u) ? '' : '') + (n === 3 ? `${who}: "stub line ${n} with a name in front"` : `stub line ${n} from ${who} about ${(/<on_tv_now>(.*?)<\/on_tv_now>/.exec(u) || [])[1]}${img ? ' [saw a picture]' : ''}`) + (/responding to the chat/.test(u) ? '\nNOTE ' + ((/\n([^\n:]+): [^\n]*\n<\/chat>/.exec(u) || [])[1] || 'x') + ': likes stub tests' : '');
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_stub' + n, type: 'message', role: 'assistant', model: b.model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } }));
    }, 600);
  });
}).listen(PORT, () => console.log('stand-in API on ' + PORT));
