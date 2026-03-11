"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// ── Secure API call (server-side key, never exposed to browser) ───────────────
async function callClaude(systemPrompt, userMessage) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ systemPrompt, userMessage }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.text || "";
}

// ── CSV Parser ────────────────────────────────────────────────────────────────
function parseCSV(text) {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  return lines
    .slice(1)
    .map((line) => {
      const vals = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row = {};
      headers.forEach((h, i) => {
        const n = parseFloat(vals[i]);
        row[h] = isNaN(n) ? vals[i] : n;
      });
      return row;
    })
    .filter((row) => Object.values(row).some((v) => v !== "" && v !== undefined));
}

// ── Data summarizer ───────────────────────────────────────────────────────────
function summarizeData(data) {
  if (!data || data.length === 0) return "No data loaded.";
  const headers = Object.keys(data[0]);
  const numericCols = headers.filter((h) => typeof data[0][h] === "number");
  const strCols = headers.filter((h) => typeof data[0][h] === "string");
  const summary = { rows: data.length, headers, numericCols, strCols };
  numericCols.forEach((col) => {
    const vals = data.map((r) => r[col]).filter((v) => !isNaN(v));
    summary[col + "_sum"] = vals.reduce((a, b) => a + b, 0).toFixed(2);
    summary[col + "_avg"] = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
    summary[col + "_max"] = Math.max(...vals);
    summary[col + "_min"] = Math.min(...vals);
  });
  strCols.forEach((col) => {
    summary[col + "_unique"] = [...new Set(data.map((r) => r[col]))];
  });
  return JSON.stringify({ summary, sample: data.slice(0, 5), allData: data.slice(0, 100) }, null, 2);
}

// ── Chart ─────────────────────────────────────────────────────────────────────
function SmartChart({ chartSpec }) {
  if (!chartSpec?.data?.length) return null;
  const COLORS = ["#00C2CB", "#F5A623", "#A78BFA", "#00D68F", "#FF4F4F", "#60A5FA"];
  const wrap = {
    background: "rgba(10,14,42,0.6)",
    border: "1px solid rgba(0,194,203,0.2)",
    borderRadius: 12,
    padding: "20px 12px 12px",
    marginTop: 16,
  };
  const titleStyle = {
    color: "#00C2CB", fontFamily: "monospace", fontSize: 12, fontWeight: 700,
    marginBottom: 12, paddingLeft: 8, letterSpacing: "0.08em", textTransform: "uppercase",
  };
  const axis = { tick: { fill: "#8892B0", fontSize: 11 }, axisLine: { stroke: "#1A2654" }, tickLine: { stroke: "#1A2654" } };
  const grid = { stroke: "#1A2654", strokeDasharray: "3 3" };
  const tip = {
    contentStyle: { background: "#0D1B4B", border: "1px solid #00C2CB", borderRadius: 8, color: "#CCD6F6", fontSize: 12 },
    labelStyle: { color: "#00C2CB" },
  };

  if (chartSpec.type === "bar") return (
    <div style={wrap}>
      <div style={titleStyle}>{chartSpec.title}</div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={chartSpec.data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey={chartSpec.xKey} {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tip} />
          {chartSpec.yKeys.map((k, i) => <Bar key={k} dataKey={k} fill={COLORS[i % COLORS.length]} radius={[4,4,0,0]} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  if (chartSpec.type === "line") return (
    <div style={wrap}>
      <div style={titleStyle}>{chartSpec.title}</div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartSpec.data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey={chartSpec.xKey} {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tip} />
          {chartSpec.yKeys.map((k, i) => (
            <Line key={k} type="monotone" dataKey={k} stroke={COLORS[i % COLORS.length]}
              strokeWidth={2.5} dot={{ fill: COLORS[i % COLORS.length], r: 4 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  if (chartSpec.type === "pie") return (
    <div style={wrap}>
      <div style={titleStyle}>{chartSpec.title}</div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie data={chartSpec.data} cx="50%" cy="50%" outerRadius={80}
            dataKey={chartSpec.yKeys[0]} nameKey={chartSpec.xKey}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            labelLine={{ stroke: "#8892B0" }}>
            {chartSpec.data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip {...tip} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );

  return null;
}

// ── Suggestion chips ──────────────────────────────────────────────────────────
function SuggestionChips({ data, onSelect }) {
  if (!data?.length) return null;
  const headers = Object.keys(data[0]);
  const num = headers.filter((h) => typeof data[0][h] === "number");
  const str = headers.filter((h) => typeof data[0][h] === "string");
  const suggestions = [];
  if (num.length && str.length) {
    suggestions.push(`Which ${str[0]} had the highest ${num[0]}?`);
    suggestions.push(`Show a chart of ${num[0]} by ${str[0]}`);
    if (num.length > 1) suggestions.push(`Compare ${num[0]} vs ${num[1]}`);
    suggestions.push(`What is the total ${num[0]}?`);
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
      {suggestions.slice(0, 4).map((s, i) => (
        <button key={i} onClick={() => onSelect(s)} style={{
          background: "rgba(0,194,203,0.08)", border: "1px solid rgba(0,194,203,0.3)",
          borderRadius: 20, color: "#CCD6F6", padding: "6px 14px",
          fontSize: 12, fontFamily: "monospace", cursor: "pointer",
        }}>
          {s}
        </button>
      ))}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function TalkingRabbitt() {
  const [data, setData] = useState(null);
  const [fileName, setFileName] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();
  const chatRef = useRef();

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages]);

  const processFile = useCallback((file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const parsed = parseCSV(e.target.result);
      if (!parsed.length) { alert("Could not parse CSV. Please check the format."); return; }
      setData(parsed);
      setFileName(file.name);
      const cols = Object.keys(parsed[0]);
      setMessages([{
        role: "assistant",
        text: `🐇 Data loaded! I found **${parsed.length} rows** and **${cols.length} columns**: \`${cols.join(", ")}\`\n\nAsk me anything about your data in plain English.`,
        chart: null, ts: Date.now(),
      }]);
    };
    reader.readAsText(file);
  }, []);

  const loadSample = useCallback(() => {
    const csv = `Region,Quarter,Revenue,Units,Growth\nNorth,Q1,142000,1820,12.3\nSouth,Q1,98000,1240,8.7\nEast,Q1,167000,2100,18.5\nWest,Q1,203000,2580,22.1\nNorth,Q2,158000,2010,11.3\nSouth,Q2,112000,1420,14.3\nEast,Q2,189000,2380,13.2\nWest,Q2,224000,2840,10.3\nNorth,Q3,171000,2180,8.2\nSouth,Q3,125000,1590,11.6\nEast,Q3,201000,2540,6.3\nWest,Q3,247000,3130,10.3\nNorth,Q4,195000,2490,14.0\nSouth,Q4,143000,1820,14.4\nEast,Q4,228000,2900,13.4\nWest,Q4,281000,3580,13.8`;
    processFile(new File([new Blob([csv], { type: "text/csv" })], "sales_data_2024.csv"));
  }, [processFile]);

  const handleSend = useCallback(async (text) => {
    const q = (text || input).trim();
    if (!q || !data) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q, ts: Date.now() }]);
    setLoading(true);
    try {
      const systemPrompt = `You are Talking Rabbitt, an AI data analyst. Analyze CSV data and answer questions in plain English.

Data summary:
${summarizeData(data)}

Rules:
1. Give a direct, clear answer in 1-3 sentences with specific numbers.
2. ALWAYS return a JSON chart spec wrapped in <CHART>...</CHART> tags.

Chart spec format:
{"type":"bar"|"line"|"pie","title":"Chart Title","xKey":"column","yKeys":["column"],"data":[{"key":"val","metric":123},...]}

Choose chart type wisely: comparisons→bar, trends→line, proportions→pie. Limit to top 8 items.`;

      const response = await callClaude(systemPrompt, q);
      let chartSpec = null;
      const match = response.match(/<CHART>([\s\S]*?)<\/CHART>/);
      if (match) { try { chartSpec = JSON.parse(match[1].trim()); } catch (_) {} }
      const cleanText = response.replace(/<CHART>[\s\S]*?<\/CHART>/g, "").trim();
      setMessages((prev) => [...prev, { role: "assistant", text: cleanText, chart: chartSpec, ts: Date.now() }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", text: `⚠️ ${err.message}`, chart: null, ts: Date.now() }]);
    }
    setLoading(false);
  }, [input, data]);

  function renderText(text) {
    return text.split("**").map((part, i) =>
      i % 2 === 1 ? <strong key={i} style={{ color: "#00C2CB" }}>{part}</strong> : part
    );
  }

  const S = {
    app: { minHeight: "100vh", background: "#0A0E2A", fontFamily: "'Segoe UI', Trebuchet MS, sans-serif", color: "#CCD6F6", display: "flex", flexDirection: "column" },
    header: { background: "linear-gradient(135deg,#0D1B4B 0%,#0A0E2A 100%)", borderBottom: "1px solid rgba(0,194,203,0.2)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 },
    main: { flex: 1, display: "flex", maxWidth: 900, width: "100%", margin: "0 auto", padding: "24px 16px", flexDirection: "column", gap: 20 },
    dropzone: { border: `2px dashed ${dragOver ? "#00C2CB" : "rgba(0,194,203,0.3)"}`, borderRadius: 16, padding: "40px 24px", textAlign: "center", background: dragOver ? "rgba(0,194,203,0.06)" : "rgba(13,27,75,0.4)", cursor: "pointer", transition: "all 0.3s" },
    chatBox: { background: "rgba(13,27,75,0.3)", border: "1px solid rgba(26,38,84,0.8)", borderRadius: 16, display: "flex", flexDirection: "column", height: 480 },
    messages: { flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 },
    msgUser: { alignSelf: "flex-end", background: "#00C2CB", color: "#0A0E2A", borderRadius: "16px 16px 4px 16px", padding: "10px 16px", maxWidth: "75%", fontSize: 14, fontWeight: 600 },
    msgBot: { alignSelf: "flex-start", background: "rgba(26,38,84,0.8)", border: "1px solid rgba(0,194,203,0.15)", borderRadius: "16px 16px 16px 4px", padding: "12px 16px", maxWidth: "85%", fontSize: 14, lineHeight: 1.6 },
    inputRow: { padding: "12px 16px", borderTop: "1px solid rgba(26,38,84,0.8)", display: "flex", gap: 10, alignItems: "flex-end" },
    inputWrap: { flex: 1, background: "rgba(10,14,42,0.8)", border: "1px solid rgba(0,194,203,0.3)", borderRadius: 12, padding: "10px 14px" },
    input: { width: "100%", background: "transparent", border: "none", outline: "none", color: "#CCD6F6", fontSize: 14, fontFamily: "monospace", resize: "none" },
    sendBtn: { background: loading || !data ? "rgba(0,194,203,0.2)" : "#00C2CB", border: "none", borderRadius: 10, width: 44, height: 44, cursor: loading || !data ? "not-allowed" : "pointer", fontSize: 18, flexShrink: 0 },
    dot: { width: 8, height: 8, borderRadius: "50%", background: "#00C2CB", margin: "0 2px", display: "inline-block", animation: "pulse 1.4s infinite" },
  };

  return (
    <div style={S.app}>
      {/* Header */}
      <header style={S.header}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 28 }}>🐇</span>
          <span style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: "0.05em" }}>
            TALKING <span style={{ color: "#00C2CB" }}>RABBITT</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <span style={{ background: "rgba(0,194,203,0.15)", border: "1px solid rgba(0,194,203,0.4)", borderRadius: 20, padding: "3px 12px", fontSize: 11, color: "#00C2CB", fontFamily: "monospace", letterSpacing: "0.1em" }}>MVP v0.1</span>
          {data && <span style={{ background: "rgba(0,214,143,0.1)", border: "1px solid rgba(0,214,143,0.4)", borderRadius: 20, padding: "3px 12px", fontSize: 11, color: "#00D68F", fontFamily: "monospace" }}>● LIVE</span>}
        </div>
      </header>

      <main style={S.main}>
        {/* Upload / File info */}
        {!data ? (
          <div style={S.dropzone}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f?.name.endsWith(".csv")) processFile(f); }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>📊</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 8 }}>Drop your sales CSV here</div>
            <div style={{ fontSize: 13, color: "#8892B0", marginBottom: 20 }}>or load sample data to see the magic instantly</div>
            <input ref={fileRef} type="file" accept=".csv" style={{ display: "none" }} onChange={(e) => processFile(e.target.files[0])} />
            <button onClick={() => fileRef.current.click()} style={{ background: "#00C2CB", color: "#0A0E2A", border: "none", borderRadius: 8, padding: "10px 24px", fontSize: 13, fontWeight: 800, cursor: "pointer", marginRight: 12 }}>
              Upload CSV
            </button>
            <button onClick={loadSample} style={{ background: "transparent", color: "#00C2CB", border: "1px solid rgba(0,194,203,0.4)", borderRadius: 8, padding: "10px 24px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Try Sample Data
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 12, background: "rgba(0,214,143,0.08)", border: "1px solid rgba(0,214,143,0.3)", borderRadius: 10, padding: "12px 16px" }}>
            <span style={{ fontSize: 24 }}>📁</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#00D68F" }}>{fileName}</div>
              <div style={{ fontSize: 12, color: "#8892B0", marginTop: 2 }}>{data.length} rows · {Object.keys(data[0]).length} columns · {Object.keys(data[0]).join(", ")}</div>
            </div>
            <button onClick={() => { setData(null); setFileName(""); setMessages([]); }}
              style={{ marginLeft: "auto", background: "transparent", border: "1px solid rgba(255,79,79,0.3)", color: "#FF4F4F", borderRadius: 8, padding: "4px 12px", cursor: "pointer", fontSize: 12 }}>
              ✕ Clear
            </button>
          </div>
        )}

        {/* Suggestion chips */}
        {data && messages.length > 0 && <SuggestionChips data={data} onSelect={(s) => handleSend(s)} />}

        {/* Chat */}
        <div style={S.chatBox}>
          <div style={{ padding: "14px 20px", borderBottom: "1px solid rgba(26,38,84,0.8)", display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: data ? "#00D68F" : "#FF4F4F" }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: "#8892B0", letterSpacing: "0.1em", fontFamily: "monospace" }}>
              {data ? `ANALYSING: ${fileName.toUpperCase()}` : "WAITING FOR DATA..."}
            </span>
          </div>

          <div ref={chatRef} style={S.messages}>
            {!messages.length && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#8892B0", gap: 8, paddingTop: 80 }}>
                <span style={{ fontSize: 40 }}>💬</span>
                <span style={{ fontSize: 14 }}>Upload data to start the conversation</span>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className="msg-anim">
                <div style={msg.role === "user" ? S.msgUser : S.msgBot}>
                  {renderText(msg.text)}
                  {msg.chart && <SmartChart chartSpec={msg.chart} />}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ ...S.msgBot, display: "flex", alignItems: "center", gap: 4, padding: "14px 16px" }}>
                <span style={{ ...S.dot, animationDelay: "0s" }} />
                <span style={{ ...S.dot, animationDelay: "0.2s" }} />
                <span style={{ ...S.dot, animationDelay: "0.4s" }} />
              </div>
            )}
          </div>

          <div style={S.inputRow}>
            <div style={S.inputWrap}>
              <textarea value={input} onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder={data ? "Ask anything about your data..." : "Upload a CSV to begin..."}
                disabled={!data || loading} style={S.input} rows={1} />
            </div>
            <button style={S.sendBtn} onClick={() => handleSend()} disabled={!data || loading}>
              {loading ? "⏳" : "→"}
            </button>
          </div>
        </div>

        <div style={{ textAlign: "center", color: "#3a4568", fontSize: 12, fontFamily: "monospace", paddingBottom: 8 }}>
          Stop dashboarding. Start talking. · Talking Rabbitt AI · MVP v0.1
        </div>
      </main>
    </div>
  );
}
