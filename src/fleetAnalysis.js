import { APPROVED_MAKES, CAUTION_MAKES } from './vinDatabase';

export function analyzeVehicle(decoded, price, miles) {
  const flags = [];
  let hasFailure = false;
  let hasWarning = false;

  if (!decoded) return { flags: [{ type: "fail", msg: "❌ Could not decode VIN" }], status: "fail" };

  const make = (decoded.make || "").trim();
  const model = decoded.model || "";

  // Make
  if (APPROVED_MAKES.includes(make)) {
    flags.push({ type: "pass", msg: `✅ ${make} — approved fleet make` });
  } else if (CAUTION_MAKES.includes(make)) {
    flags.push({ type: "warn", msg: `⚠️ ${make} — acceptable but not primary target` }); hasWarning = true;
  } else if (make.toUpperCase() === "NISSAN") {
    flags.push({ type: "warn", msg: `⚠️ Nissan — review CVT risk below` }); hasWarning = true;
  } else {
    flags.push({ type: "warn", msg: `⚠️ ${make || "Unknown make"} — not on approved list` }); hasWarning = true;
  }

  // Model
  if (model) {
    flags.push({ type: "pass", msg: `✅ Model: ${model}${decoded.trim ? ` ${decoded.trim}` : ""}` });
  } else {
    flags.push({ type: "warn", msg: `⚠️ Model not identified — verify manually` }); hasWarning = true;
  }

  // Year
  if (decoded.year >= 2014 && decoded.year <= 2026) {
    flags.push({ type: "pass", msg: `✅ ${decoded.year} model year — meets 2014+ requirement` });
  } else if (decoded.year && decoded.year < 2014) {
    flags.push({ type: "fail", msg: `❌ ${decoded.year} model year — below 2014 minimum` }); hasFailure = true;
  } else {
    flags.push({ type: "warn", msg: `⚠️ Year not confirmed — verify manually` }); hasWarning = true;
  }

  // Transmission
  if (decoded.isCVT) {
    if (make.toUpperCase() === "NISSAN") {
      flags.push({ type: "fail", msg: `❌ CVT TRANSMISSION — Nissan CVT high-failure risk. Shuddering, overheating, failure at 80K–130K miles. Replacement: $3,000–$4,500. PASS on this vehicle.` });
      hasFailure = true;
    } else {
      flags.push({ type: "warn", msg: `⚠️ CVT transmission — higher risk for fleet use` }); hasWarning = true;
    }
  } else if (decoded.isManual) {
    flags.push({ type: "fail", msg: `❌ Manual transmission — not suitable for rental fleet` }); hasFailure = true;
  } else if (decoded.transmission?.includes("Conventional") || decoded.transmission?.includes("Automatic")) {
    flags.push({ type: "pass", msg: `✅ Conventional automatic — reliable for fleet use` });
  } else {
    flags.push({ type: "warn", msg: `⚠️ Transmission: ${decoded.transmission || "unknown"} — verify during inspection` }); hasWarning = true;
  }

  // Engine (NHTSA enriched)
  if (decoded.engineCyl) {
    if (decoded.engineCyl <= 4) {
      flags.push({ type: "pass", msg: `✅ ${decoded.engine} — efficient for fleet` });
    } else if (decoded.engineCyl === 6) {
      flags.push({ type: "warn", msg: `⚠️ ${decoded.engine} V6 — higher maintenance cost` }); hasWarning = true;
    } else {
      flags.push({ type: "fail", msg: `❌ ${decoded.engine} — too large for fleet economics` }); hasFailure = true;
    }
  }

  // Doors (NHTSA enriched)
  if (decoded.doors) {
    if (decoded.doors >= 4) {
      flags.push({ type: "pass", msg: `✅ ${decoded.doors}-door ${decoded.bodyClass || "sedan"} — platform compliant` });
    } else {
      flags.push({ type: "fail", msg: `❌ ${decoded.doors}-door — not rideshare compliant` }); hasFailure = true;
    }
  }

  // Fuel
  if (decoded.isHybrid) {
    flags.push({ type: "pass", msg: `✅ ${decoded.fuel} — excellent fuel efficiency` });
  }

  // Mileage
  const m = parseInt(miles);
  if (m > 0) {
    if (m > 150000) { flags.push({ type: "fail", msg: `❌ ${m.toLocaleString()} miles — above 150K hard limit` }); hasFailure = true; }
    else if (m > 120000) { flags.push({ type: "warn", msg: `⚠️ ${m.toLocaleString()} miles — above 120K. Ally won't finance. Cash only.` }); hasWarning = true; }
    else { flags.push({ type: "pass", msg: `✅ ${m.toLocaleString()} miles — within range` }); }

    const allyOk = decoded.year >= 2014 && m <= 120000;
    flags.push({ type: allyOk ? "pass" : "warn", msg: allyOk ? `✅ Ally financing eligible` : `⚠️ Not Ally eligible — cash only` });
    if (!allyOk) hasWarning = true;
  }

  // Price
  const p = parseInt(price);
  if (p > 0) {
    if (p > 8500) { flags.push({ type: "warn", msg: `⚠️ $${p.toLocaleString()} — above $8,000 ceiling` }); hasWarning = true; }
    else if (p > 7500) { flags.push({ type: "warn", msg: `⚠️ $${p.toLocaleString()} — negotiate below $7,500` }); hasWarning = true; }
    else { flags.push({ type: "pass", msg: `✅ $${p.toLocaleString()} — within target range` }); }
  }

  // Assembly (NHTSA enriched)
  if (decoded.plant) {
    flags.push({ type: "pass", msg: `ℹ️ Assembled: ${decoded.plant}` });
  }

  // Source indicator
  flags.push({ type: "pass", msg: decoded.source === "nhtsa" ? `🌐 Data source: NHTSA live API` : `📱 Data source: Offline VIN database` });

  const paybackMonths = p > 0 ? (p / 1199).toFixed(1) : null;
  const roi = p > 0 ? (((1199 * 12 - p) / p) * 100).toFixed(0) : null;

  return {
    flags,
    status: hasFailure ? "fail" : hasWarning ? "warn" : "pass",
    paybackMonths,
    roi,
  };
}
