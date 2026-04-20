import { useState } from 'react';
import { decodeVIN } from './vinDatabase';
import { analyzeVehicle } from './fleetAnalysis';

const GOLD = "#b8860b";
const DARK = "#1a1a1a";
const GREEN = "#2d7a3a";
const RED = "#c0392b";
const BG = "#f5f3ee";
const CARD = "#ffffff";
const MUTED = "#8a8578";

const labelStyle = { fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: MUTED, display: "block", marginBottom: 6 };
const inputStyle = { width: "100%", padding: "12px 14px", fontSize: 15, border: "1px solid #ddd", borderRadius: 10, background: "#fff", outline: "none", boxSizing: "border-box", fontFamily: "inherit" };
const navBtn = { flex: 1, padding: 12, fontSize: 14, fontWeight: 600, border: "1px solid #ddd", borderRadius: 8, background: "#fff", cursor: "pointer", fontFamily: "inherit" };

// ── VIN SCANNER ──
function VINScanner() {
  const [vin, setVin] = useState("");
  const [price, setPrice] = useState("");
  const [miles, setMiles] = useState("");
  const [loading, setLoading] = useState(false);
  const [decoded, setDecoded] = useState(null);
  const [result, setResult] = useState(null);
  const [recalls, setRecalls] = useState(null);
  const [error, setError] = useState(null);

  const analyze = async () => {
    const v = vin.trim().toUpperCase();
    if (v.length !== 17) { setError("VIN must be exactly 17 characters"); return; }
    setLoading(true); setError(null); setResult(null); setDecoded(null); setRecalls(null);

    try {
      const d = await decodeVIN(v);
      if (!d || !d.make) { setError("Could not decode this VIN. Check that it's entered correctly."); setLoading(false); return; }
      setDecoded(d);
      const analysis = analyzeVehicle(d, price, miles);
      setResult(analysis);

      // Try to fetch recalls (non-blocking)
      if (d.make && d.model && d.year) {
        try {
          const recallResp = await fetch(`https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(d.make)}&model=${encodeURIComponent(d.model)}&modelYear=${d.year}`);
          if (recallResp.ok) {
            const recallData = await recallResp.json();
            setRecalls(recallData.results || []);
          }
        } catch { /* recalls are bonus — don't fail on this */ }
      }
    } catch (e) {
      setError("Decode failed. Trying offline...");
    }
    setLoading(false);
  };

  const statusColor = result?.status === "pass" ? GREEN : result?.status === "warn" ? GOLD : RED;

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>VIN Number</label>
        <input value={vin} onChange={e => setVin(e.target.value.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, ""))} placeholder="Paste 17-character VIN" maxLength={17}
          style={{ ...inputStyle, fontFamily: "'JetBrains Mono', monospace", fontSize: 16, letterSpacing: 1.5, border: `2px solid ${vin.length === 17 ? GREEN : "#ddd"}` }} />
        <div style={{ textAlign: "right", fontSize: 12, color: vin.length === 17 ? GREEN : MUTED, marginTop: 4, fontWeight: 600 }}>{vin.length}/17</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <div><label style={labelStyle}>Asking Price</label><input value={price} onChange={e => setPrice(e.target.value.replace(/\D/g, ""))} placeholder="$7,500" style={inputStyle} /></div>
        <div><label style={labelStyle}>Mileage</label><input value={miles} onChange={e => setMiles(e.target.value.replace(/\D/g, ""))} placeholder="95,000" style={inputStyle} /></div>
      </div>
      <button onClick={analyze} disabled={loading}
        style={{ width: "100%", padding: 14, fontSize: 15, fontWeight: 700, border: "none", borderRadius: 10, background: loading ? MUTED : DARK, color: "#fff", cursor: loading ? "default" : "pointer", fontFamily: "inherit", letterSpacing: 0.5 }}>
        {loading ? "⏳ Decoding..." : "🔍 Decode & Analyze VIN"}
      </button>
      <div style={{ textAlign: "center", fontSize: 11, color: MUTED, marginTop: 6 }}>NHTSA live API → offline fallback</div>

      {error && <div style={{ marginTop: 16, padding: 16, background: "#fef5f5", borderRadius: 10, color: RED, fontWeight: 600, fontSize: 14 }}>{error}</div>}

      {decoded && result && (
        <div style={{ marginTop: 20 }}>
          <div style={{ padding: 20, borderRadius: 12, border: `2px solid ${statusColor}`, background: result.status === "pass" ? "#f0f7f0" : result.status === "warn" ? "#fffbf0" : "#fef5f5" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{decoded.year || "????"} {decoded.make}</div>
                <div style={{ fontSize: 16, fontWeight: 500, color: "#555" }}>{decoded.model || "Unknown Model"} {decoded.trim || ""}</div>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, padding: "6px 14px", borderRadius: 20, background: statusColor, color: "#fff", whiteSpace: "nowrap" }}>
                {result.status === "pass" ? "✅ PASS" : result.status === "warn" ? "⚠️ CAUTION" : "❌ FAIL"}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16, padding: 14, background: "rgba(255,255,255,0.7)", borderRadius: 8 }}>
              {[
                { label: "Transmission", value: decoded.transmission || "Unknown", highlight: decoded.isCVT },
                { label: "Fuel", value: decoded.fuel || "Gasoline" },
                decoded.engine ? { label: "Engine", value: decoded.engine } : { label: "Make", value: decoded.make },
                decoded.driveType ? { label: "Drive", value: decoded.driveType } : { label: "Model", value: decoded.model || "Verify" },
                decoded.doors ? { label: "Body", value: `${decoded.doors}-door ${decoded.bodyClass || ""}` } : null,
                decoded.plant ? { label: "Assembly", value: decoded.plant } : null,
              ].filter(Boolean).map((spec, i) => (
                <div key={i} style={{ padding: "4px 0" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: MUTED }}>{spec.label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: spec.highlight ? RED : DARK }}>{spec.value}{spec.highlight ? " ⛔" : ""}</div>
                </div>
              ))}
            </div>

            <div style={{ borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: 12 }}>
              {result.flags.map((f, i) => (
                <div key={i} style={{ padding: "5px 0", fontSize: 13, fontWeight: 500, color: f.type === "fail" ? RED : f.type === "warn" ? "#996600" : GREEN, lineHeight: 1.4 }}>
                  {f.msg}
                </div>
              ))}
            </div>
          </div>

          {result.paybackMonths && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
              <div style={{ padding: 16, borderRadius: 10, background: CARD, border: "1px solid #e8e4dc", textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: parseFloat(result.paybackMonths) <= 6 ? GREEN : parseFloat(result.paybackMonths) <= 8 ? GOLD : RED }}>{result.paybackMonths}</div>
                <div style={{ fontSize: 10, color: MUTED, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>Mo. Payback</div>
              </div>
              <div style={{ padding: 16, borderRadius: 10, background: CARD, border: "1px solid #e8e4dc", textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: parseInt(result.roi) > 100 ? GREEN : GOLD }}>{result.roi}%</div>
                <div style={{ fontSize: 10, color: MUTED, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>Year 1 ROI</div>
              </div>
            </div>
          )}

          {/* Recalls */}
          {recalls && recalls.length > 0 && (
            <div style={{ marginTop: 12, padding: 16, borderRadius: 10, background: "#fef5f5", border: "1px solid #f5bfbf" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: RED, marginBottom: 8 }}>⚠️ {recalls.length} NHTSA Recall{recalls.length > 1 ? "s" : ""} Found</div>
              {recalls.slice(0, 5).map((r, i) => (
                <div key={i} style={{ padding: "8px 0", borderTop: i > 0 ? "1px solid #f5e0e0" : "none", fontSize: 13, color: "#555" }}>
                  <div style={{ fontWeight: 600, color: DARK }}>{r.Component}</div>
                  <div style={{ marginTop: 2 }}>{(r.Summary || "").substring(0, 150)}{(r.Summary || "").length > 150 ? "..." : ""}</div>
                </div>
              ))}
              {recalls.length > 5 && <div style={{ fontSize: 12, color: MUTED, marginTop: 8 }}>+ {recalls.length - 5} more recalls — check NHTSA.gov for full details</div>}
            </div>
          )}
          {recalls && recalls.length === 0 && (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "#f0f7f0", textAlign: "center", fontSize: 13, color: GREEN, fontWeight: 600 }}>
              ✅ No open NHTSA recalls found for this vehicle
            </div>
          )}

          <div style={{ marginTop: 12, padding: 16, borderRadius: 10, background: result.status === "pass" ? "#f0f7f0" : result.status === "warn" ? "#fffbf0" : "#fef5f5", border: `1px solid ${result.status === "pass" ? "#b5d4b5" : result.status === "warn" ? "#e8d5a0" : "#f5bfbf"}`, textAlign: "center" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: statusColor }}>
              {result.status === "pass" ? "Vehicle qualifies — proceed with seller & history report"
                : result.status === "warn" ? "Proceed with caution — review warnings above"
                : "Vehicle does not qualify — pass on this one"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── DEAL CALCULATOR ──
function DealCalculator() {
  const [askingPrice, setAskingPrice] = useState("");
  const [offerPrice, setOfferPrice] = useState("");
  const [estRepairs, setEstRepairs] = useState("");
  const ask = parseInt(askingPrice) || 0;
  const offer = parseInt(offerPrice) || ask;
  const repairs = parseInt(estRepairs) || 0;
  const totalCost = offer + repairs;
  const monthlyRev = 1199;
  const payback = totalCost > 0 ? (totalCost / monthlyRev).toFixed(1) : 0;
  const annualNet = totalCost > 0 ? (monthlyRev * 12) - totalCost : 0;
  const yearOneROI = totalCost > 0 ? (((monthlyRev * 12 - totalCost) / totalCost) * 100).toFixed(0) : 0;
  const savings = ask > 0 && offer > 0 && offer < ask ? ask - offer : 0;

  return (
    <div>
      <div style={{ marginBottom: 16 }}><label style={labelStyle}>Asking Price</label><input value={askingPrice} onChange={e => setAskingPrice(e.target.value.replace(/\D/g, ""))} placeholder="$8,900" style={{ ...inputStyle, fontSize: 16 }} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        <div><label style={labelStyle}>Your Offer</label><input value={offerPrice} onChange={e => setOfferPrice(e.target.value.replace(/\D/g, ""))} placeholder="$7,000" style={inputStyle} /></div>
        <div><label style={labelStyle}>Est. Repairs</label><input value={estRepairs} onChange={e => setEstRepairs(e.target.value.replace(/\D/g, ""))} placeholder="$500" style={inputStyle} /></div>
      </div>
      {totalCost > 0 && (<div>
        <div style={{ padding: 20, borderRadius: 12, background: parseFloat(payback) <= 6 ? "#f0f7f0" : parseFloat(payback) <= 8 ? "#fffbf0" : "#fef5f5", border: `1px solid ${parseFloat(payback) <= 6 ? "#b5d4b5" : parseFloat(payback) <= 8 ? "#e8d5a0" : "#f5bfbf"}`, marginBottom: 12, textAlign: "center" }}>
          <div style={{ fontSize: 40, fontWeight: 700, color: parseFloat(payback) <= 6 ? GREEN : parseFloat(payback) <= 8 ? GOLD : RED }}>{payback}</div>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: MUTED }}>Months to Payback</div>
          <div style={{ fontSize: 13, marginTop: 6, color: parseFloat(payback) <= 6 ? GREEN : parseFloat(payback) <= 8 ? GOLD : RED, fontWeight: 600 }}>
            {parseFloat(payback) <= 6 ? "✅ Within target — strong deal" : parseFloat(payback) <= 8 ? "⚠️ Acceptable — negotiate lower" : "❌ Outside target — pass or renegotiate"}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[{ val: `$${totalCost.toLocaleString()}`, label: "Total Cost", color: DARK },{ val: `$${monthlyRev}`, label: "Monthly Rev", color: GREEN },{ val: `${yearOneROI}%`, label: "Year 1 ROI", color: parseInt(yearOneROI) > 100 ? GREEN : GOLD },{ val: `$${annualNet.toLocaleString()}`, label: "Year 1 Net", color: GREEN }].map((c, i) => (
            <div key={i} style={{ padding: 14, borderRadius: 10, background: CARD, border: "1px solid #e8e4dc", textAlign: "center" }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: c.color }}>{c.val}</div>
              <div style={{ fontSize: 10, color: MUTED, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, marginTop: 2 }}>{c.label}</div>
            </div>))}
        </div>
        {savings > 0 && <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "#f0f7f0", textAlign: "center", fontSize: 14, color: GREEN, fontWeight: 600 }}>Negotiation savings: ${savings.toLocaleString()}</div>}
      </div>)}
    </div>
  );
}

// ── CHECKLIST ──
function Checklist() {
  const [checked, setChecked] = useState({});
  const [section, setSection] = useState(0);
  const toggle = id => setChecked(p => ({ ...p, [id]: !p[id] }));
  const SECTIONS = [
    { title: "Pre-Contact", icon: "🔍", items: [{id:"c1",label:"Model year 2014+",critical:true},{id:"c2",label:"Toyota, Honda, or Hyundai",critical:true},{id:"c3",label:"Under 120K miles",critical:true},{id:"c4",label:"Clean title stated",critical:true},{id:"c5",label:"Price $4,500–$8,000",critical:false},{id:"c6",label:"Multiple clear photos",critical:false}]},
    { title: "Seller", icon: "📱", items: [{id:"s1",label:"Title clean & in seller's name",critical:true},{id:"s2",label:"No accidents or frame damage",critical:true},{id:"s3",label:"No mechanical issues",critical:true},{id:"s4",label:"VIN provided & checked",critical:true},{id:"s5",label:"Maintenance records",critical:false}]},
    { title: "Inspect", icon: "🔧", items: [{id:"i1",label:"No rust/dents/paint mismatch",critical:true},{id:"i2",label:"Engine starts clean",critical:true},{id:"i3",label:"Transmission smooth",critical:true},{id:"i4",label:"No warning lights",critical:true},{id:"i5",label:"OBD-II scan clean",critical:true},{id:"i6",label:"A/C, windows, locks",critical:false},{id:"i7",label:"Brakes good",critical:true},{id:"i8",label:"Test drive 10+ min",critical:true},{id:"i9",label:"No smoke smell",critical:true}]},
    { title: "Title", icon: "📋", items: [{id:"d1",label:"Clean title verified",critical:true},{id:"d2",label:"Title in seller's name",critical:true},{id:"d3",label:"Odometer matches",critical:true},{id:"d4",label:"No liens",critical:true},{id:"d5",label:"VIN matches everywhere",critical:true},{id:"d6",label:"Bill of sale signed",critical:true}]},
    { title: "Fleet", icon: "🚗", items: [{id:"f1",label:"Added to Roamly policy",critical:true},{id:"f2",label:"Registered to R&B Ventures",critical:true},{id:"f3",label:"GPS installed",critical:false},{id:"f4",label:"Listed on AIRentoSoft",critical:true}]},
  ];
  const s = SECTIONS[section];
  const allCrit = SECTIONS.flatMap(s => s.items.filter(i => i.critical));
  const critDone = allCrit.filter(i => checked[i.id]).length;
  return (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 4 }}>
        {SECTIONS.map((sec, i) => { const done = sec.items.filter(it => checked[it.id]).length; return (
          <button key={i} onClick={() => setSection(i)} style={{ flex:"0 0 auto", padding:"8px 12px", fontSize:12, fontWeight:section===i?700:500, border:section===i?`2px solid ${GOLD}`:"1px solid #ddd", borderRadius:8, background:section===i?"#fdf8ef":"#fff", color:section===i?GOLD:MUTED, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap" }}>
            {sec.icon} {done===sec.items.length?"✓":`${done}/${sec.items.length}`}
          </button>);})}
      </div>
      <div style={{ fontSize:12, color:critDone===allCrit.length?GREEN:GOLD, fontWeight:600, marginBottom:12, textAlign:"center" }}>
        {critDone===allCrit.length?"✅ All critical items passed":`⚠️ ${allCrit.length-critDone} critical remaining`}
      </div>
      <div style={{ background:CARD, border:"1px solid #e8e4dc", borderRadius:12, overflow:"hidden" }}>
        <div style={{ padding:"12px 16px", borderBottom:"1px solid #e8e4dc", background:BG, fontWeight:700, fontSize:15 }}>{s.icon} {s.title}</div>
        {s.items.map(item => (
          <div key={item.id} onClick={() => toggle(item.id)} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 16px", cursor:"pointer", background:checked[item.id]?"#f8fdf8":"transparent", borderBottom:"1px solid #f5f5f5" }}>
            <div style={{ width:22, height:22, minWidth:22, borderRadius:6, border:checked[item.id]?`2px solid ${GREEN}`:`2px solid ${item.critical?RED:"#ccc"}`, background:checked[item.id]?GREEN:"transparent", display:"flex", alignItems:"center", justifyContent:"center" }}>
              {checked[item.id] && <span style={{ color:"#fff", fontSize:13, fontWeight:700 }}>✓</span>}
            </div>
            <span style={{ fontSize:14, fontWeight:500, textDecoration:checked[item.id]?"line-through":"none", color:checked[item.id]?"#999":DARK, flex:1 }}>{item.label}</span>
            {item.critical && !checked[item.id] && <span style={{ fontSize:9, fontWeight:700, color:RED }}>REQ</span>}
          </div>))}
      </div>
      <div style={{ display:"flex", gap:10, marginTop:16 }}>
        {section>0 && <button onClick={() => setSection(p=>p-1)} style={navBtn}>← Back</button>}
        {section<SECTIONS.length-1 && <button onClick={() => setSection(p=>p+1)} style={{ ...navBtn, background:GOLD, color:"#fff", border:"none" }}>Next →</button>}
        {section===SECTIONS.length-1 && <button onClick={() => {setChecked({});setSection(0);}} style={{ ...navBtn, border:`1px solid ${RED}`, color:RED }}>Reset</button>}
      </div>
    </div>
  );
}

// ── MESSAGES ──
function Messages() {
  const [copied, setCopied] = useState(null);
  const MSGS = [
    {title:"Initial Inquiry",label:"First contact",text:`Hi, I'm interested in the [YEAR/MAKE/MODEL]. Is the title clean and in your name? Do you have the VIN so I can run the vehicle history? I'm a cash buyer and can move quickly if everything checks out.`},
    {title:"Negotiate",label:"After VIN checks out",text:`Thanks for the VIN — history looks clean. I'm seeing market value around $[VALUE] at this mileage. I can come look [TODAY/TOMORROW]. What's the lowest you'd take? Cash buyer, can close same day.`},
    {title:"Volume Buyer",label:"High-volume sellers",text:`Hey [NAME], appreciate the info. I'm buying multiple vehicles for my fleet — clean title Toyota Camrys, Corollas, Honda Civics, 2014+, under 120K miles. Cash deals or financing if you work with lenders. I close fast and I'll be a repeat customer.`},
    {title:"Pass — Stay Connected",label:"Keep the door open",text:`Hey [NAME], appreciate the details. Going to pass on this one but I'm actively buying clean title Toyotas and Hondas, 2014+. If you come across any, hit me up — cash buyer, repeat customer.`},
    {title:"Schedule Visit",label:"Ready to inspect",text:`VIN checks out — I'd like to come see it. Need about 20 minutes to inspect and test drive. Available [TIME]? Bringing cash if everything looks good.`},
  ];
  const copy = (text, i) => {
    try { navigator.clipboard.writeText(text); } catch(e) { const ta=document.createElement("textarea"); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); }
    setCopied(i); setTimeout(() => setCopied(null), 2000);
  };
  return (
    <div>
      <div style={{ fontSize:13, color:MUTED, marginBottom:16, textAlign:"center" }}>Tap to copy · Replace [BRACKETS] before sending</div>
      {MSGS.map((m,i) => (
        <div key={i} onClick={() => copy(m.text,i)} style={{ background:CARD, border:copied===i?`2px solid ${GREEN}`:"1px solid #e8e4dc", borderRadius:12, padding:16, marginBottom:10, cursor:"pointer" }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
            <span style={{ fontSize:14, fontWeight:700 }}>{m.title}</span>
            <span style={{ fontSize:11, fontWeight:600, color:copied===i?GREEN:GOLD }}>{copied===i?"✓ Copied!":"Tap to copy"}</span>
          </div>
          <div style={{ fontSize:11, color:MUTED, marginBottom:8 }}>{m.label}</div>
          <div style={{ fontSize:13, color:"#555", lineHeight:1.5 }}>{m.text}</div>
        </div>))}
    </div>
  );
}

// ── MAIN APP ──
const TABS = ["Scanner","Calculator","Checklist","Messages"];
const TAB_ICONS = ["🔍","💰","✅","💬"];

export default function App() {
  const [tab, setTab] = useState(0);
  return (
    <div style={{ fontFamily:"'DM Sans', sans-serif", maxWidth:720, margin:"0 auto", background:BG, minHeight:"100vh" }}>
      <div style={{ background:DARK, padding:"20px 20px 16px", textAlign:"center" }}>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:3, textTransform:"uppercase", color:GOLD, marginBottom:4 }}>R&B Ventures, LLC</div>
        <div style={{ fontFamily:"'DM Serif Display', serif", fontSize:22, color:"#fff" }}>Fleet Acquisition Hub</div>
      </div>
      <div style={{ display:"flex", background:"#fff", borderBottom:"1px solid #e8e4dc", position:"sticky", top:0, zIndex:10 }}>
        {TABS.map((t,i) => (
          <button key={t} onClick={() => setTab(i)} style={{ flex:1, padding:"12px 0", fontSize:12, fontWeight:tab===i?700:500, border:"none", borderBottom:tab===i?`3px solid ${GOLD}`:"3px solid transparent", background:"transparent", color:tab===i?DARK:MUTED, cursor:"pointer", fontFamily:"inherit" }}>
            <div style={{ fontSize:18, marginBottom:2 }}>{TAB_ICONS[i]}</div>{t}
          </button>))}
      </div>
      <div style={{ padding:20 }}>
        {tab===0 && <VINScanner />}
        {tab===1 && <DealCalculator />}
        {tab===2 && <Checklist />}
        {tab===3 && <Messages />}
      </div>
      <div style={{ textAlign:"center", fontSize:10, color:"#ccc", padding:"12px 0 24px" }}>R&B Ventures · Rentals. Done. Right. · (725) 777-1696</div>
    </div>
  );
}
