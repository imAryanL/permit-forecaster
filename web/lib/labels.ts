// This file turns the API's city, permit and category names into names people understand.

// The ids match the city names the API uses.
export const cities = [
  { id: "miami", name: "Miami" },
  { id: "orlando", name: "Orlando" },
  { id: "chicago", name: "Chicago" },
  { id: "san_francisco", name: "San Francisco" },
  { id: "austin", name: "Austin" },
];

export function cityName(id: string) {
  const city = cities.find((c) => c.id === id);
  return city ? city.name : "";
}

// "Work category" means something different in each city.
export const categoryQuestions: Record<string, string> = {
  miami: "Is it a home or a business?",
  orlando: "What exactly is the job?",
  chicago: "How will the plans be checked?",
  san_francisco: "What kind of building is it?",
  austin: "What exactly is the job?",
};

// City codes that don't make sense on their own.
const specialLabels: Record<string, string> = {
  // any city: choices too rare to list on their own
  OTHER: "Something else",
  // Miami
  "BUILDING ROOFING": "Roofing",
  "REMODELING/REPAIRS": "Remodeling or repairs",
  "PLUMBING GAS": "Gas plumbing",
  Residential: "Home (residential)",
  Commercial: "Business (commercial)",
  // Chicago
  "PERMIT - RENOVATION/ALTERATION": "Renovation or alteration",
  "PERMIT - EXPRESS PERMIT PROGRAM": "Small job (express permit)",
  "PERMIT - WRECKING/DEMOLITION": "Demolition",
  "STANDARD PLAN REVIEW": "The city reviews them (standard)",
  "SELF CERT": "My architect certifies them (self-cert)",
  "DIRECT DEVELOPER SERVICES": "Developer services (large projects)",
  // San Francisco
  "otc alterations permit": "Small alteration (over the counter)",
  "additions alterations or repairs": "Addition, alteration or repair",
  "new construction wood frame": "New wood-frame building",
  "new construction": "New building",
  "sign - erect": "New sign",
  "1 family dwelling": "Single-family home",
  "2 family dwelling": "Two-family home",
  "retail sales": "Store",
  "food/beverage hndlng": "Restaurant or food business",
  "tourist hotel/motel": "Hotel or motel",
  "clinics-medic/dental": "Medical or dental clinic",
  "warehouse,no frnitur": "Warehouse",
  "warehouse, furniture": "Furniture warehouse",
  "lending institution": "Bank",
  "misc group residns.": "Group home",
  "prkng garage/private": "Private garage",
  "prkng garage/public": "Public garage",
  "filling/service stn": "Gas station",
  "public assmbly other": "Public assembly",
  "recreation bldg": "Recreation building",
  // Austin
  "Change Out": "Replacing equipment",
  "Interior Demo Non-Structural": "Interior demolition",
  "Homebuilder Loop": "Temporary power for a new home",
  "Temporary  Loop": "Temporary power",
  "Cut Over/Tank Abandonment": "Septic to sewer change",
  Demo: "Demolition",
  Wall: "Wall sign",
  Freestanding: "Freestanding sign",
  Projecting: "Projecting sign",
  Awning: "Awning sign",
  // Orlando
  ChangeUse: "Change of use",
  LowVoltage: "Low voltage wiring",
  Alt: "Alteration",
  EVCS: "EV charger",
  Tempol: "Temporary power pole",
  Cos: "Change of service",
  SiteWO: "Site work",
  SFR: "Single-family home",
  Comm: "Commercial",
  FireSupp: "Fire sprinklers or suppression",
  FA: "Fire alarm",
  Undergrnd: "Underground fire line",
  BDADAS: "Emergency radio system (BDA/DAS)",
  TankIns: "Tank installation",
  ElevCert: "Elevation certificate",
  LOMC: "Flood map change (LOMC)",
  MasterFile: "Master file plan",
};

// "Mechanical Permit" becomes "Mechanical"
export function cleanLabel(text: string) {
  if (text === "") return "";
  if (text in specialLabels) return specialLabels[text];

  const label = text
    .toLowerCase()
    .replace("permit - ", "")
    .replace(" permit", "");
  return label[0].toUpperCase() + label.slice(1);
}

// Miami's descriptions are standard phrases from the city, so they need cleaning up.
// "FLAT ROOF|TILE ROOF" becomes "Flat roof, tile roof". Other cities' are what the user typed.
export function descriptionLabel(text: string, city: string) {
  if (text === "" || city !== "miami") return text;

  const label = text
    .toLowerCase()
    .replaceAll("&lt;", "under ")
    .replaceAll("&amp;", "and")
    .replaceAll("|", ", ")
    .replaceAll("a/c", "A/C")
    .replaceAll("ac central", "AC central");
  return label[0].toUpperCase() + label.slice(1);
}

// "15000" becomes "$15,000"
export function money(cost: string) {
  if (cost === "") return "";
  return `$${Number(cost).toLocaleString("en-US")}`;
}
