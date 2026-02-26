export type ElementBlock = "s" | "p" | "d" | "f";

export interface Element {
  Z: number;
  symbol: string;
  name: string;
  group: number | null; // null for lanthanides/actinides in main table
  period: number;
  block: ElementBlock;
  interactive: boolean; // only H is true initially
}

export const ELEMENTS: Element[] = [
  // Period 1
  { Z:1,   symbol:"H",  name:"Hydrogen",      group:1,   period:1, block:"s", interactive:true  },
  { Z:2,   symbol:"He", name:"Helium",         group:18,  period:1, block:"s", interactive:false },
  // Period 2
  { Z:3,   symbol:"Li", name:"Lithium",        group:1,   period:2, block:"s", interactive:false },
  { Z:4,   symbol:"Be", name:"Beryllium",      group:2,   period:2, block:"s", interactive:false },
  { Z:5,   symbol:"B",  name:"Boron",          group:13,  period:2, block:"p", interactive:false },
  { Z:6,   symbol:"C",  name:"Carbon",         group:14,  period:2, block:"p", interactive:false },
  { Z:7,   symbol:"N",  name:"Nitrogen",       group:15,  period:2, block:"p", interactive:false },
  { Z:8,   symbol:"O",  name:"Oxygen",         group:16,  period:2, block:"p", interactive:false },
  { Z:9,   symbol:"F",  name:"Fluorine",       group:17,  period:2, block:"p", interactive:false },
  { Z:10,  symbol:"Ne", name:"Neon",           group:18,  period:2, block:"p", interactive:false },
  // Period 3
  { Z:11,  symbol:"Na", name:"Sodium",         group:1,   period:3, block:"s", interactive:false },
  { Z:12,  symbol:"Mg", name:"Magnesium",      group:2,   period:3, block:"s", interactive:false },
  { Z:13,  symbol:"Al", name:"Aluminum",       group:13,  period:3, block:"p", interactive:false },
  { Z:14,  symbol:"Si", name:"Silicon",        group:14,  period:3, block:"p", interactive:false },
  { Z:15,  symbol:"P",  name:"Phosphorus",     group:15,  period:3, block:"p", interactive:false },
  { Z:16,  symbol:"S",  name:"Sulfur",         group:16,  period:3, block:"p", interactive:false },
  { Z:17,  symbol:"Cl", name:"Chlorine",       group:17,  period:3, block:"p", interactive:false },
  { Z:18,  symbol:"Ar", name:"Argon",          group:18,  period:3, block:"p", interactive:false },
  // Period 4
  { Z:19,  symbol:"K",  name:"Potassium",      group:1,   period:4, block:"s", interactive:false },
  { Z:20,  symbol:"Ca", name:"Calcium",        group:2,   period:4, block:"s", interactive:false },
  { Z:21,  symbol:"Sc", name:"Scandium",       group:3,   period:4, block:"d", interactive:false },
  { Z:22,  symbol:"Ti", name:"Titanium",       group:4,   period:4, block:"d", interactive:false },
  { Z:23,  symbol:"V",  name:"Vanadium",       group:5,   period:4, block:"d", interactive:false },
  { Z:24,  symbol:"Cr", name:"Chromium",       group:6,   period:4, block:"d", interactive:false },
  { Z:25,  symbol:"Mn", name:"Manganese",      group:7,   period:4, block:"d", interactive:false },
  { Z:26,  symbol:"Fe", name:"Iron",           group:8,   period:4, block:"d", interactive:false },
  { Z:27,  symbol:"Co", name:"Cobalt",         group:9,   period:4, block:"d", interactive:false },
  { Z:28,  symbol:"Ni", name:"Nickel",         group:10,  period:4, block:"d", interactive:false },
  { Z:29,  symbol:"Cu", name:"Copper",         group:11,  period:4, block:"d", interactive:false },
  { Z:30,  symbol:"Zn", name:"Zinc",           group:12,  period:4, block:"d", interactive:false },
  { Z:31,  symbol:"Ga", name:"Gallium",        group:13,  period:4, block:"p", interactive:false },
  { Z:32,  symbol:"Ge", name:"Germanium",      group:14,  period:4, block:"p", interactive:false },
  { Z:33,  symbol:"As", name:"Arsenic",        group:15,  period:4, block:"p", interactive:false },
  { Z:34,  symbol:"Se", name:"Selenium",       group:16,  period:4, block:"p", interactive:false },
  { Z:35,  symbol:"Br", name:"Bromine",        group:17,  period:4, block:"p", interactive:false },
  { Z:36,  symbol:"Kr", name:"Krypton",        group:18,  period:4, block:"p", interactive:false },
  // Period 5
  { Z:37,  symbol:"Rb", name:"Rubidium",       group:1,   period:5, block:"s", interactive:false },
  { Z:38,  symbol:"Sr", name:"Strontium",      group:2,   period:5, block:"s", interactive:false },
  { Z:39,  symbol:"Y",  name:"Yttrium",        group:3,   period:5, block:"d", interactive:false },
  { Z:40,  symbol:"Zr", name:"Zirconium",      group:4,   period:5, block:"d", interactive:false },
  { Z:41,  symbol:"Nb", name:"Niobium",        group:5,   period:5, block:"d", interactive:false },
  { Z:42,  symbol:"Mo", name:"Molybdenum",     group:6,   period:5, block:"d", interactive:false },
  { Z:43,  symbol:"Tc", name:"Technetium",     group:7,   period:5, block:"d", interactive:false },
  { Z:44,  symbol:"Ru", name:"Ruthenium",      group:8,   period:5, block:"d", interactive:false },
  { Z:45,  symbol:"Rh", name:"Rhodium",        group:9,   period:5, block:"d", interactive:false },
  { Z:46,  symbol:"Pd", name:"Palladium",      group:10,  period:5, block:"d", interactive:false },
  { Z:47,  symbol:"Ag", name:"Silver",         group:11,  period:5, block:"d", interactive:false },
  { Z:48,  symbol:"Cd", name:"Cadmium",        group:12,  period:5, block:"d", interactive:false },
  { Z:49,  symbol:"In", name:"Indium",         group:13,  period:5, block:"p", interactive:false },
  { Z:50,  symbol:"Sn", name:"Tin",            group:14,  period:5, block:"p", interactive:false },
  { Z:51,  symbol:"Sb", name:"Antimony",       group:15,  period:5, block:"p", interactive:false },
  { Z:52,  symbol:"Te", name:"Tellurium",      group:16,  period:5, block:"p", interactive:false },
  { Z:53,  symbol:"I",  name:"Iodine",         group:17,  period:5, block:"p", interactive:false },
  { Z:54,  symbol:"Xe", name:"Xenon",          group:18,  period:5, block:"p", interactive:false },
  // Period 6
  { Z:55,  symbol:"Cs", name:"Cesium",         group:1,   period:6, block:"s", interactive:false },
  { Z:56,  symbol:"Ba", name:"Barium",         group:2,   period:6, block:"s", interactive:false },
  { Z:57,  symbol:"La", name:"Lanthanum",      group:null, period:6, block:"f", interactive:false },
  { Z:58,  symbol:"Ce", name:"Cerium",         group:null, period:6, block:"f", interactive:false },
  { Z:59,  symbol:"Pr", name:"Praseodymium",   group:null, period:6, block:"f", interactive:false },
  { Z:60,  symbol:"Nd", name:"Neodymium",      group:null, period:6, block:"f", interactive:false },
  { Z:61,  symbol:"Pm", name:"Promethium",     group:null, period:6, block:"f", interactive:false },
  { Z:62,  symbol:"Sm", name:"Samarium",       group:null, period:6, block:"f", interactive:false },
  { Z:63,  symbol:"Eu", name:"Europium",       group:null, period:6, block:"f", interactive:false },
  { Z:64,  symbol:"Gd", name:"Gadolinium",     group:null, period:6, block:"f", interactive:false },
  { Z:65,  symbol:"Tb", name:"Terbium",        group:null, period:6, block:"f", interactive:false },
  { Z:66,  symbol:"Dy", name:"Dysprosium",     group:null, period:6, block:"f", interactive:false },
  { Z:67,  symbol:"Ho", name:"Holmium",        group:null, period:6, block:"f", interactive:false },
  { Z:68,  symbol:"Er", name:"Erbium",         group:null, period:6, block:"f", interactive:false },
  { Z:69,  symbol:"Tm", name:"Thulium",        group:null, period:6, block:"f", interactive:false },
  { Z:70,  symbol:"Yb", name:"Ytterbium",      group:null, period:6, block:"f", interactive:false },
  { Z:71,  symbol:"Lu", name:"Lutetium",       group:3,   period:6, block:"d", interactive:false },
  { Z:72,  symbol:"Hf", name:"Hafnium",        group:4,   period:6, block:"d", interactive:false },
  { Z:73,  symbol:"Ta", name:"Tantalum",       group:5,   period:6, block:"d", interactive:false },
  { Z:74,  symbol:"W",  name:"Tungsten",       group:6,   period:6, block:"d", interactive:false },
  { Z:75,  symbol:"Re", name:"Rhenium",        group:7,   period:6, block:"d", interactive:false },
  { Z:76,  symbol:"Os", name:"Osmium",         group:8,   period:6, block:"d", interactive:false },
  { Z:77,  symbol:"Ir", name:"Iridium",        group:9,   period:6, block:"d", interactive:false },
  { Z:78,  symbol:"Pt", name:"Platinum",       group:10,  period:6, block:"d", interactive:false },
  { Z:79,  symbol:"Au", name:"Gold",           group:11,  period:6, block:"d", interactive:false },
  { Z:80,  symbol:"Hg", name:"Mercury",        group:12,  period:6, block:"d", interactive:false },
  { Z:81,  symbol:"Tl", name:"Thallium",       group:13,  period:6, block:"p", interactive:false },
  { Z:82,  symbol:"Pb", name:"Lead",           group:14,  period:6, block:"p", interactive:false },
  { Z:83,  symbol:"Bi", name:"Bismuth",        group:15,  period:6, block:"p", interactive:false },
  { Z:84,  symbol:"Po", name:"Polonium",       group:16,  period:6, block:"p", interactive:false },
  { Z:85,  symbol:"At", name:"Astatine",       group:17,  period:6, block:"p", interactive:false },
  { Z:86,  symbol:"Rn", name:"Radon",          group:18,  period:6, block:"p", interactive:false },
  // Period 7
  { Z:87,  symbol:"Fr", name:"Francium",       group:1,   period:7, block:"s", interactive:false },
  { Z:88,  symbol:"Ra", name:"Radium",         group:2,   period:7, block:"s", interactive:false },
  { Z:89,  symbol:"Ac", name:"Actinium",       group:null, period:7, block:"f", interactive:false },
  { Z:90,  symbol:"Th", name:"Thorium",        group:null, period:7, block:"f", interactive:false },
  { Z:91,  symbol:"Pa", name:"Protactinium",   group:null, period:7, block:"f", interactive:false },
  { Z:92,  symbol:"U",  name:"Uranium",        group:null, period:7, block:"f", interactive:false },
  { Z:93,  symbol:"Np", name:"Neptunium",      group:null, period:7, block:"f", interactive:false },
  { Z:94,  symbol:"Pu", name:"Plutonium",      group:null, period:7, block:"f", interactive:false },
  { Z:95,  symbol:"Am", name:"Americium",      group:null, period:7, block:"f", interactive:false },
  { Z:96,  symbol:"Cm", name:"Curium",         group:null, period:7, block:"f", interactive:false },
  { Z:97,  symbol:"Bk", name:"Berkelium",      group:null, period:7, block:"f", interactive:false },
  { Z:98,  symbol:"Cf", name:"Californium",    group:null, period:7, block:"f", interactive:false },
  { Z:99,  symbol:"Es", name:"Einsteinium",    group:null, period:7, block:"f", interactive:false },
  { Z:100, symbol:"Fm", name:"Fermium",        group:null, period:7, block:"f", interactive:false },
  { Z:101, symbol:"Md", name:"Mendelevium",    group:null, period:7, block:"f", interactive:false },
  { Z:102, symbol:"No", name:"Nobelium",       group:null, period:7, block:"f", interactive:false },
  { Z:103, symbol:"Lr", name:"Lawrencium",     group:3,   period:7, block:"d", interactive:false },
  { Z:104, symbol:"Rf", name:"Rutherfordium",  group:4,   period:7, block:"d", interactive:false },
  { Z:105, symbol:"Db", name:"Dubnium",        group:5,   period:7, block:"d", interactive:false },
  { Z:106, symbol:"Sg", name:"Seaborgium",     group:6,   period:7, block:"d", interactive:false },
  { Z:107, symbol:"Bh", name:"Bohrium",        group:7,   period:7, block:"d", interactive:false },
  { Z:108, symbol:"Hs", name:"Hassium",        group:8,   period:7, block:"d", interactive:false },
  { Z:109, symbol:"Mt", name:"Meitnerium",     group:9,   period:7, block:"d", interactive:false },
  { Z:110, symbol:"Ds", name:"Darmstadtium",   group:10,  period:7, block:"d", interactive:false },
  { Z:111, symbol:"Rg", name:"Roentgenium",    group:11,  period:7, block:"d", interactive:false },
  { Z:112, symbol:"Cn", name:"Copernicium",    group:12,  period:7, block:"d", interactive:false },
  { Z:113, symbol:"Nh", name:"Nihonium",       group:13,  period:7, block:"p", interactive:false },
  { Z:114, symbol:"Fl", name:"Flerovium",      group:14,  period:7, block:"p", interactive:false },
  { Z:115, symbol:"Mc", name:"Moscovium",      group:15,  period:7, block:"p", interactive:false },
  { Z:116, symbol:"Lv", name:"Livermorium",    group:16,  period:7, block:"p", interactive:false },
  { Z:117, symbol:"Ts", name:"Tennessine",     group:17,  period:7, block:"p", interactive:false },
  { Z:118, symbol:"Og", name:"Oganesson",      group:18,  period:7, block:"p", interactive:false },
];

// 3D tile position for each element (col, row) in the standard periodic table layout
// Returns [col, row] where col 0..17, row 0..8 (0=period1, 7=lanthanides, 8=actinides)
export function tilePosition(el: Element): [number, number] {
  if (el.group !== null) {
    const col = el.group - 1;
    const row = el.period - 1;
    // d-block: shift right to leave gap for f-block display
    return [col, row];
  }
  // f-block: lanthanides row 7, actinides row 8
  const fRow = el.period === 6 ? 7 : 8;
  // La=57 starts at col 2; Ac=89 starts at col 2
  const fCol = el.period === 6
    ? 2 + (el.Z - 57)
    : 2 + (el.Z - 89);
  return [fCol, fRow];
}
