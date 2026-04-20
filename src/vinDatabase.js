// WMI (World Manufacturer Identifier) — first 3 chars of VIN
export const WMI_MAP = {
  "1N4":"Nissan","3N1":"Nissan","5N1":"Nissan","JN1":"Nissan","JN8":"Nissan",
  "4T1":"Toyota","2T1":"Toyota","5TD":"Toyota","JTD":"Toyota","JTE":"Toyota","JTN":"Toyota","5TF":"Toyota","5TB":"Toyota","4T3":"Toyota","4T4":"Toyota",
  "1HG":"Honda","2HG":"Honda","5FN":"Honda","19X":"Honda","JHM":"Honda","SHH":"Honda",
  "5NP":"Hyundai","KMH":"Hyundai","5NM":"Hyundai",
  "KNA":"Kia","5XX":"Kia","KND":"Kia",
  "JTH":"Lexus","2T2":"Lexus",
  "19U":"Acura","JH4":"Acura",
  "1G1":"Chevrolet","2G1":"Chevrolet","3G1":"Chevrolet",
  "1FA":"Ford","1FM":"Ford","3FA":"Ford",
  "JM1":"Mazda","3MZ":"Mazda",
  "JF1":"Subaru","JF2":"Subaru","4S3":"Subaru","4S4":"Subaru",
};

export const YEAR_MAP = {
  E:2014,F:2015,G:2016,H:2017,J:2018,K:2019,L:2020,M:2021,N:2022,P:2023,R:2024,S:2025,T:2026,
  D:2013,C:2012,B:2011,A:2010,
};

// Models identified by VDS (VIN positions 4-8) patterns
export const MODEL_DB = {
  "Nissan": {
    "AB7":"Sentra","AA0":"Sentra","AB0":"Sentra",
    "AL0":"Altima","AL8":"Altima",
    "BW0":"Rogue","BW1":"Rogue",
    "BC0":"Versa","BC4":"Versa","BA0":"Versa",
    "BN0":"Murano",
    "AT0":"Maxima","AT8":"Maxima",
    "AN0":"Pathfinder",
    "BL0":"Leaf",
    "AJ0":"Juke",
  },
  "Toyota": {
    "BF1":"Camry","BK1":"Camry","BU1":"Camry","BF4":"Camry",
    "BUR":"Corolla","BUE":"Corolla","BU2":"Corolla",
    "BU5":"RAV4","4R3":"RAV4",
    "H33":"Prius","HK5":"Prius","H34":"Prius",
    "DK3":"Tacoma","FFF":"Tundra",
  },
  "Honda": {
    "FC3":"Civic","FC1":"Civic","FK7":"Civic","FK8":"Civic","FE1":"Civic",
    "TA0":"Accord","TA1":"Accord","CV1":"Accord","CV3":"Accord",
    "RW1":"CR-V","RW2":"CR-V","RM4":"CR-V","RLH":"CR-V",
    "RL5":"Odyssey","RL6":"Odyssey",
    "TB3":"Fit","GK5":"Fit",
  },
  "Hyundai": {
    "DU2":"Elantra","AD3":"Elantra","AD0":"Elantra",
    "F18":"Sonata","F1H":"Sonata","F2H":"Sonata",
    "C18":"Tucson","C1H":"Tucson",
    "D28":"Santa Fe",
    "M86":"Accent","LC0":"Accent",
  },
};

// CVT transmission mapping by make + model
export const CVT_MODELS = {
  "Nissan": ["Sentra","Altima","Versa","Rogue","Juke","Maxima","Murano","Pathfinder"],
};

export const CONVENTIONAL_AUTO_MODELS = {
  "Toyota": ["Camry","Corolla","RAV4","Tacoma","Tundra"],
  "Honda": ["Civic","Accord","CR-V","Odyssey","Fit"],
  "Hyundai": ["Elantra","Sonata","Tucson","Santa Fe","Accent"],
  "Lexus": ["ES","IS","RX","GS","LS"],
  "Acura": ["TLX","RDX","MDX","ILX"],
};

export const HYBRID_MODELS = ["Prius"];

export const APPROVED_MAKES = ["Toyota","Honda","Hyundai","Lexus","Acura"];
export const CAUTION_MAKES = ["Kia","Mazda","Subaru"];

// Offline decode from VIN structure
export function offlineDecode(vin) {
  const v = vin.toUpperCase();
  const wmi = v.substring(0, 3);
  const vds = v.substring(3, 8);
  const yearChar = v[9];

  const make = WMI_MAP[wmi] || null;
  const year = YEAR_MAP[yearChar] || null;

  let model = null;
  if (make && MODEL_DB[make]) {
    for (const [code, name] of Object.entries(MODEL_DB[make])) {
      if (vds.startsWith(code) || vds.includes(code)) { model = name; break; }
    }
  }

  let transmission = "Unknown";
  let isCVT = false;
  let isManual = false;

  if (make && model) {
    if (CVT_MODELS[make]?.includes(model)) { transmission = "CVT (Continuously Variable)"; isCVT = true; }
    if (CONVENTIONAL_AUTO_MODELS[make]?.includes(model)) { transmission = "Automatic (Conventional)"; isCVT = false; }
  }

  const isHybrid = HYBRID_MODELS.includes(model);
  const fuel = isHybrid ? "Hybrid" : "Gasoline";

  return { make, model, year, transmission, isCVT, isManual, fuel, isHybrid, vin: v, source: "offline" };
}

// Live NHTSA API decode
export async function nhtsaDecode(vin) {
  const resp = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${vin}?format=json`);
  const data = await resp.json();
  const r = data.Results?.[0];
  if (!r || r.ErrorCode?.includes("1")) return null;

  const make = (r.Make || "").trim();
  const model = (r.Model || "").trim();
  const year = parseInt(r.ModelYear) || null;
  const trim = (r.Trim || "").trim();
  const engineCyl = r.EngineCylinders ? parseInt(r.EngineCylinders) : null;
  const engineL = r.DisplacementL ? parseFloat(r.DisplacementL).toFixed(1) : null;
  const engine = engineCyl ? `${engineCyl}-cyl ${engineL || ""}L` : "";
  const fuelType = r.FuelTypePrimary || "";
  const transRaw = (r.TransmissionStyle || "").toUpperCase();
  const bodyClass = r.BodyClass || "";
  const doors = r.Doors ? parseInt(r.Doors) : null;
  const driveType = r.DriveType || "";
  const plant = r.PlantCity ? `${r.PlantCity}, ${r.PlantCountry}` : r.PlantCountry || "";

  const isCVT = transRaw.includes("CVT") || transRaw.includes("CONTINUOUSLY VARIABLE");
  const isManual = transRaw.includes("MANUAL");
  const isAuto = transRaw.includes("AUTOMATIC") || transRaw.includes("AUTO");
  const isHybrid = fuelType.toLowerCase().includes("hybrid") || fuelType.toLowerCase().includes("electric");

  let transmission = r.TransmissionStyle || "Unknown";
  if (isCVT) transmission = "CVT (Continuously Variable)";
  else if (isAuto) transmission = "Automatic (Conventional)";
  else if (isManual) transmission = "Manual";

  return {
    make, model, year, trim, engine, engineCyl, fuelType, transmission,
    isCVT, isManual, isAuto, isHybrid,
    bodyClass, doors, driveType, plant,
    fuel: isHybrid ? "Hybrid/Electric" : fuelType || "Gasoline",
    vin: vin.toUpperCase(), source: "nhtsa",
  };
}

// NHTSA Recalls API
export async function nhtsaRecalls(vin) {
  try {
    const resp = await fetch(`https://api.nhtsa.gov/recalls/recallsByVehicle?make=&model=&modelYear=`);
    // The VIN-based recall endpoint
    const resp2 = await fetch(`https://api.nhtsa.gov/recalls/recallsByVehicle?vin=${vin}`);
    if (!resp2.ok) return [];
    const data = await resp2.json();
    return data.results || [];
  } catch {
    return [];
  }
}

// Combined decode: try NHTSA first, fall back to offline
export async function decodeVIN(vin) {
  // Try NHTSA live first
  try {
    const nhtsa = await nhtsaDecode(vin);
    if (nhtsa && nhtsa.make) {
      // Enrich with our CVT knowledge if NHTSA didn't detect transmission
      if (nhtsa.transmission === "Unknown" || !nhtsa.transmission) {
        const makeUpper = nhtsa.make.toUpperCase();
        const offline = offlineDecode(vin);
        if (offline.isCVT) { nhtsa.isCVT = true; nhtsa.transmission = "CVT (Continuously Variable)"; }
        if (offline.transmission === "Automatic (Conventional)") { nhtsa.transmission = "Automatic (Conventional)"; }
      }
      return nhtsa;
    }
  } catch (e) {
    // NHTSA unavailable — fall through to offline
  }

  // Offline fallback
  const offline = offlineDecode(vin);
  if (offline.make) return offline;

  return null;
}
