/* Fergie Time: interactive site for Békés, Borza & Fleck (2024).
   All numbers come from data/site_data.js, produced by prepare_site_data.py. */
(function () {
  "use strict";
  var D = window.SITE_DATA;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- helpers ----------
  function fmtClock(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function pct(p) { return p < 0.01 ? (100 * p).toFixed(2) + "%" : (100 * p).toFixed(1) + "%"; }
  function stars(b, se) {
    if (!se) return "";
    var t = Math.abs(b / se);
    return t > 2.576 ? "***" : t > 1.96 ? "**" : t > 1.645 ? "*" : "";
  }
  function eqProb(stoppageSec) {
    var z = D.logit[0] + D.logit[1] * (stoppageSec / 60);
    return 1 / (1 + Math.exp(-z));
  }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  // ---------- game setup ----------
  var NS = "http://www.w3.org/2000/svg";
  var leagues = ["England", "France", "Germany", "Italy", "Spain"];
  var COMP = { England: "Premier League", France: "Ligue 1", Germany: "Bundesliga", Italy: "Serie A", Spain: "La Liga" };
  var COMP_IN = { England: "the Premier League", France: "Ligue 1", Germany: "the Bundesliga", Italy: "Serie A", Spain: "La Liga" };
  var STEPS = ["Country", "Season", "Teams", "Referee", "Crowd", "Kick-off"];
  var REFS = ["newcomer", "domestic", "european", "elite"], EXP = { newcomer: 1, domestic: 2, european: 3, elite: 4 };
  var state = { step: 0, maxStep: 0, league: "England", season: null, home: null, away: null, ref: "domestic", crowd: "30", score: "lose" };
  var playBtn = $("play"), board = $("board"), timers = [];

  function seasonLabel(y) { y = +y; return (y - 1) + "/" + String(y).slice(2); }
  function ordinal(n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function svgEl(markup, vb, cls) {
    var x = document.createElementNS(NS, "svg");
    x.setAttribute("viewBox", vb); x.setAttribute("aria-hidden", "true"); if (cls) x.setAttribute("class", cls);
    x.innerHTML = markup; return x;
  }

  // flags (simple national flags)
  var FLAGS = {
    England: '<rect width="60" height="40" fill="#fff"/><rect x="25" width="10" height="40" fill="#CE1124"/><rect y="15" width="60" height="10" fill="#CE1124"/>',
    France: '<rect width="20" height="40" fill="#0055A4"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#EF4135"/>',
    Germany: '<rect width="60" height="13.4" fill="#000"/><rect y="13.3" width="60" height="13.4" fill="#DD0000"/><rect y="26.6" width="60" height="13.4" fill="#FFCE00"/>',
    Italy: '<rect width="20" height="40" fill="#009246"/><rect x="20" width="20" height="40" fill="#fff"/><rect x="40" width="20" height="40" fill="#CE2B37"/>',
    Spain: '<rect width="60" height="40" fill="#AA151B"/><rect y="10" width="60" height="20" fill="#F1BF00"/>'
  };

  // original club badges: colours and initials generated from the club name (not official crests)
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function initials(name) {
    var w = name.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    if (w.length === 1) return w[0].slice(0, 3).toUpperCase();
    return (w[0][0] + w[w.length - 1][0]).toUpperCase();
  }
  var badgeN = 0;
  // real club colours: [primary, secondary, pattern] pattern 0 halves, 1 centre stripe, 2 hoop, 3 sash, 4 stripes, 5 plain
  var CLUB = {
    "Arsenal":["#EF0107","#FFFFFF",5],"Aston Villa":["#670E36","#95BFE5",0],"Blackburn":["#009EE0","#FFFFFF",0],"Bolton":["#FFFFFF","#263C7E",2],"Bournemouth":["#DA291C","#111111",4],"Brighton":["#0057B8","#FFFFFF",4],"Burnley":["#6C1D45","#99D6EA",0],"Cardiff":["#0070B5","#FFFFFF",5],"Chelsea":["#034694","#FFFFFF",5],"Crystal Palace":["#1B458F","#C4122E",4],"Everton":["#003399","#FFFFFF",5],"Fulham":["#FFFFFF","#111111",2],"Huddersfield":["#0E63AD","#FFFFFF",4],"Hull":["#F5A12D","#111111",4],"Leeds":["#FFFFFF","#1D428A",2],"Leicester":["#003090","#FDBE11",5],"Liverpool":["#C8102E","#FFFFFF",5],"Man City":["#6CABDD","#FFFFFF",5],"Man Utd":["#DA291C","#FBE122",5],"Middlesbrough":["#E11B22","#FFFFFF",2],"Newcastle":["#241F20","#FFFFFF",4],"Norwich":["#FFF200","#00A650",5],"QPR":["#1D5BA4","#FFFFFF",2],"Reading":["#004494","#FFFFFF",2],"Sheff Utd":["#EE2737","#FFFFFF",4],"Southampton":["#D71920","#FFFFFF",4],"Stoke":["#E03A3E","#FFFFFF",4],"Sunderland":["#EB172B","#FFFFFF",4],"Swansea":["#FFFFFF","#121212",5],"Tottenham":["#FFFFFF","#132257",5],"Watford":["#FBEE23","#ED2127",5],"West Brom":["#122F67","#FFFFFF",4],"West Ham":["#7A263A","#1BB1E7",0],"Wigan":["#1D59AF","#FFFFFF",4],"Wolves":["#FDB913","#231F20",5],
    "AC Ajaccio":["#FFFFFF","#D2001F",2],"Amiens":["#FFFFFF","#111111",3],"Angers":["#111111","#FFFFFF",4],"Auxerre":["#FFFFFF","#0060A8",2],"Bordeaux":["#1A2C5B","#FFFFFF",2],"Brest":["#E4002B","#FFFFFF",5],"Caen":["#1D3E8C","#E30613",4],"Dijon":["#E30613","#FFFFFF",5],"Evian":["#E6007E","#FFFFFF",5],"GFC Ajaccio":["#D2001F","#1C3E94",0],"Guingamp":["#E3001B","#111111",0],"Lens":["#FFE600","#E30613",0],"Lille":["#E01E13","#1E2D5C",5],"Lorient":["#F58113","#111111",5],"Lyon":["#FFFFFF","#1E3D8F",2],"Marseille":["#FFFFFF","#2FAEE0",5],"Metz":["#8B1538","#FFFFFF",5],"Monaco":["#E51B22","#FFFFFF",3],"Montpellier":["#1A2A5A","#F58220",5],"Nancy":["#E2001A","#FFFFFF",2],"Nantes":["#FCD405","#009645",5],"Nice":["#E2001A","#111111",4],"Nimes":["#E30613","#FFFFFF",5],"PSG":["#004170","#DA291C",1],"Reims":["#E2001A","#FFFFFF",0],"Rennes":["#E13327","#111111",0],"SC Bastia":["#0054A3","#FFFFFF",5],"Saint-Etienne":["#009639","#FFFFFF",5],"Sochaux":["#FFD700","#0A2D6E",5],"Strasbourg":["#009FE3","#FFFFFF",5],"Toulouse":["#5B2E87","#FFFFFF",5],"Troyes":["#0055A4","#FFFFFF",5],"Valenciennes":["#E2001A","#FFFFFF",5],
    "Arminia Bielefeld":["#005EA8","#FFFFFF",5],"Augsburg":["#BA3733","#46714D",2],"Bayern":["#DC052D","#0066B2",5],"Borussia Dortmund":["#FDE100","#111111",5],"Borussia M.Gladbach":["#FFFFFF","#009036",2],"Darmstadt":["#004E9E","#FFFFFF",5],"Eintracht Braunschweig":["#FFCC00","#1E3C8C",5],"Eintracht Frankfurt":["#E1000F","#111111",4],"FC Koln":["#FFFFFF","#ED1C24",2],"Fortuna Duesseldorf":["#E2001A","#FFFFFF",5],"Freiburg":["#E30613","#111111",5],"Greuther Fuerth":["#009440","#FFFFFF",5],"Hamburg":["#FFFFFF","#0A3F86",1],"Hannover":["#C3161C","#111111",5],"Hertha Berlin":["#005CA9","#FFFFFF",4],"Hoffenheim":["#1C63B7","#FFFFFF",5],"Ingolstadt":["#111111","#E2001A",1],"Kaiserslautern":["#E2001A","#FFFFFF",5],"Leverkusen":["#E32221","#111111",0],"Mainz":["#C3141E","#FFFFFF",5],"Nuernberg":["#AD1732","#111111",5],"Paderborn":["#005CA9","#111111",5],"RBL":["#FFFFFF","#DD0741",2],"Schalke":["#004D9D","#FFFFFF",5],"Stuttgart":["#FFFFFF","#E32219",2],"Union Berlin":["#EB1923","#FFFFFF",5],"Werder Bremen":["#1D9053","#FFFFFF",1],"Wolfsburg":["#65B32E","#FFFFFF",5],
    "AC Milan":["#FB090B","#111111",4],"Atalanta":["#1E71B8","#111111",4],"Benevento":["#E2001A","#FFD700",4],"Bologna":["#1A2F48","#A21C26",0],"Brescia":["#005BAC","#FFFFFF",2],"Cagliari":["#A6192E","#002350",0],"Carpi":["#FFFFFF","#E2001A",4],"Catania":["#E2001A","#0055A4",4],"Cesena":["#FFFFFF","#111111",5],"Chievo":["#FFD700","#002E7D",5],"Crotone":["#E2001A","#1E3D8F",4],"Empoli":["#005BAC","#FFFFFF",5],"Fiorentina":["#482E92","#FFFFFF",5],"Frosinone":["#FFD700","#005BAC",0],"Genoa":["#A11E22","#001F3F",0],"Inter":["#0068A8","#111111",4],"Juventus":["#FFFFFF","#111111",4],"Lazio":["#87D8F7","#FFFFFF",5],"Lecce":["#FFD700","#E2001A",4],"Livorno":["#8B1538","#FFFFFF",5],"Napoli":["#12A0D7","#FFFFFF",5],"Novara":["#005BAC","#FFFFFF",5],"Palermo FC":["#F4A6C0","#111111",5],"Parma Calcio 1913":["#FFFFFF","#111111",1],"Pescara":["#FFFFFF","#2C9AD8",4],"Robur Siena":["#111111","#FFFFFF",4],"Roma":["#8E1F2F","#F0BC42",5],"SPAL 2013":["#FFFFFF","#2D7AC4",4],"Sampdoria":["#1B5497","#FFFFFF",2],"Sassuolo":["#00A752","#111111",4],"Spezia":["#FFFFFF","#111111",5],"Torino":["#8A1E03","#FFFFFF",5],"Udinese":["#FFFFFF","#111111",4],"Verona":["#FFD700","#003E7E",0],
    "Almeria":["#E2001A","#FFFFFF",4],"Athletic Bilbao":["#EE2523","#FFFFFF",4],"Atletico":["#CB3524","#FFFFFF",4],"Barcelona":["#A50044","#004D98",4],"Cadiz":["#FFE600","#1C3B8E",5],"Celta Vigo":["#8AC3EE","#FFFFFF",5],"Cordoba":["#FFFFFF","#009540",4],"Deportivo":["#FFFFFF","#0067B1",4],"Deportivo Alaves":["#005BAC","#FFFFFF",4],"Eibar":["#A50044","#004D98",4],"Elche":["#FFFFFF","#00843D",2],"Espanyol":["#007FC8","#FFFFFF",4],"Getafe":["#005999","#FFFFFF",5],"Girona":["#E30613","#FFFFFF",4],"Granada":["#E30613","#FFFFFF",2],"Las Palmas":["#FFE400","#0055A4",5],"Leganes":["#FFFFFF","#0055A4",4],"Levante":["#004D98","#B4053F",4],"Malaga":["#FFFFFF","#0091D7",4],"Mallorca":["#E20613","#111111",5],"Osasuna":["#D91A21","#0A346F",5],"Racing Santander":["#FFFFFF","#00843D",5],"Rayo Vallecano":["#FFFFFF","#E53027",3],"Real Betis":["#00954C","#FFFFFF",4],"Real Madrid":["#FFFFFF","#FEBE10",5],"Real Sociedad":["#0067B1","#FFFFFF",4],"Real Valladolid":["#921B88","#FFFFFF",4],"Real Zaragoza":["#FFFFFF","#0E4EA3",5],"SD Huesca":["#0F3D7C","#A21C26",4],"Sevilla":["#FFFFFF","#D81E05",5],"Sporting Gijon":["#E2001A","#FFFFFF",4],"Valencia":["#FFFFFF","#EE3524",5],"Villarreal":["#FFE667","#005187",5]
  };
  function club(name) {
    if (CLUB[name]) return CLUB[name];
    var h = hash(name); return ["hsl(" + (h % 360) + ",62%,38%)", "#FFFFFF", h % 6];
  }
  function rgb(c) { var d = document.createElement("div"); d.style.color = c; document.body.appendChild(d); var m = getComputedStyle(d).color.match(/\d+/g).map(Number); d.remove(); return m; }
  function dist(a, b) { a = rgb(a); b = rgb(b); return Math.sqrt(Math.pow(a[0]-b[0],2) + Math.pow(a[1]-b[1],2) + Math.pow(a[2]-b[2],2)); }
  function light(c) { var m = rgb(c); return 0.299*m[0] + 0.587*m[1] + 0.114*m[2] > 170; }
  function badgeSVG(name) {
    var uid = 'b' + (++badgeN), k = club(name), c1 = k[0], c2 = k[1], pat = k[2];
    var shield = "M4 4h52v26c0 16-12 25-26 30C16 55 4 46 4 30z";
    var fill = '<rect width="60" height="70" fill="' + c1 + '"/>' + [
      '<rect x="30" width="30" height="70" fill="' + c2 + '"/>',
      '<rect x="22" width="16" height="70" fill="' + c2 + '"/>',
      '<rect y="20" width="60" height="16" fill="' + c2 + '"/>',
      '<path d="M0 8L52 70H64V58L12 -4H0z" fill="' + c2 + '"/>',
      '<rect x="10" width="8" height="70" fill="' + c2 + '"/><rect x="26" width="8" height="70" fill="' + c2 + '"/><rect x="42" width="8" height="70" fill="' + c2 + '"/>',
      '<rect y="4" width="60" height="7" fill="' + c2 + '"/>'
    ][pat];
    var ini = initials(name), edge = light(c1) && light(c2) ? "#18211C" : "#fff";
    return '<defs><clipPath id="' + uid + '"><path d="' + shield + '"/></clipPath></defs><g clip-path="url(#' + uid + ')">' + fill + '</g>' +
      '<path d="' + shield + '" fill="none" stroke="' + edge + '" stroke-width="3"/>' +
      '<rect x="' + (30 - ini.length * 6.5) + '" y="36" width="' + (ini.length * 13) + '" height="17" rx="3" fill="rgba(0,0,0,.6)"/>' +
      '<text x="30" y="49.5" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="15" fill="#fff">' + ini + '</text>';
  }
  function badge(name, cls) { return svgEl(badgeSVG(name), "0 0 60 66", cls || "badge"); }

  // referee illustrations (drawn for this site)
  function refSVG(k) {
    var o = {
      newcomer: { shirt: "#22262E", trim: "#6B7280", skin: "#F1C7A3", hair: "#2E1F17",
        hairD: "M41 51C39 34 49 27 60 27s21 7 19 24c-3-7-9-11-19-11s-16 4-19 11z", badge: "" },
      domestic: { shirt: "#1B1B1B", trim: "#F2C230", skin: "#E0A982", hair: "#B4B8BC",
        hairD: "M41 53c-1-11 4-18 11-20-2 4-2 8 0 10-6 2-9 5-11 10zM79 53c1-11-4-18-11-20 2 4 2 8 0 10 6 2 9 5 11 10z",
        beard: "M42 59c1 14 9 21 18 21s17-7 18-21c-3 7-9 10-18 10s-15-3-18-10z",
        badge: '<path d="M80 106h12v7c0 4-3 6-6 7-3-1-6-3-6-7z" fill="#F2C230"/>' },
      european: { shirt: "#1E4FA8", trim: "#FFFFFF", skin: "#8D5B3E", hair: "#151515",
        hairD: "M41 51c-2-15 8-22 19-22s21 7 19 22c-3-6-9-10-19-10s-16 4-19 10z",
        badge: '<circle cx="86" cy="112" r="7" fill="#fff"/><circle cx="86" cy="112" r="4" fill="none" stroke="#1E4FA8" stroke-width="1.6" stroke-dasharray="1.6 1.6"/>' },
      elite: { shirt: "#141C2E", trim: "#D9B44A", skin: "#C98E6B", hair: "#5A3A22",
        hairD: "M41 54c-3-18 7-27 20-27s21 8 18 25c-3-8-9-13-23-12-6 2-11 7-15 14z",
        badge: '<circle cx="86" cy="112" r="8" fill="#D9B44A"/><path d="M86 106.5l1.6 3.4 3.7.4-2.8 2.5.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.8-2.5 3.7-.4z" fill="#141C2E"/>' }
    }[k];
    var shade = "rgba(0,0,0,.18)";
    return '<rect width="120" height="130" fill="#2C7A4B"/><circle cx="60" cy="60" r="44" fill="#348A56"/>' +
      // shirt, seams, collar
      '<path d="M10 130c0-24 16-36 36-39l14 9 14-9c20 3 36 15 36 39z" fill="' + o.shirt + '"/>' +
      '<path d="M30 99l5 31M90 99l-5 31" stroke="' + shade + '" stroke-width="2"/>' +
      // neck
      '<path d="M51 72h18v17l-9 11-9-11z" fill="' + o.skin + '"/><path d="M51 76c5 4 13 4 18 0v-4H51z" fill="' + shade + '"/>' +
      '<path d="M46 91l14 9-7 9-11-14zM74 91l-14 9 7 9 11-14z" fill="' + o.trim + '"/>' +
      // whistle on a lanyard
      '<path d="M47 96c-4 6-5 12-5 18" stroke="' + o.trim + '" stroke-width="1.6" fill="none"/><rect x="36" y="113" width="12" height="6" rx="3" fill="#C9CED2"/>' +
      o.badge +
      // head
      '<ellipse cx="41.5" cy="56" rx="3.5" ry="5" fill="' + o.skin + '"/><ellipse cx="78.5" cy="56" rx="3.5" ry="5" fill="' + o.skin + '"/>' +
      '<ellipse cx="60" cy="54" rx="18" ry="21" fill="' + o.skin + '"/>' +
      (o.beard ? '<path d="' + o.beard + '" fill="' + o.hair + '"/>' : '') +
      '<path d="' + o.hairD + '" fill="' + o.hair + '"/>' +
      '<path d="M49 49.5q4-2.5 8 0M63 49.5q4-2.5 8 0" stroke="' + (k === "domestic" ? "#8A8F94" : o.hair) + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="53" cy="55" rx="2" ry="2.4" fill="#1F1A17"/><ellipse cx="67" cy="55" rx="2" ry="2.4" fill="#1F1A17"/>' +
      '<path d="M60 57q-2 5 1 6" stroke="rgba(0,0,0,.25)" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M54 66q6 4 12 0" stroke="#6B3326" stroke-width="2" fill="none" stroke-linecap="round"/>';
  }
  function starsSVG(n) {
    var out = el("span", { "class": "ref-stars", role: "img", "aria-label": "Experience: " + n + " of 4" });
    for (var i = 0; i < 4; i++) out.appendChild(svgEl('<path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8 4.8 17.6l1-5.8L1.5 7.7l5.9-.8z" fill="' + (i < n ? "#F2C230" : "none") + '" stroke="' + (i < n ? "#F2C230" : "rgba(220,229,221,.45)") + '" stroke-width="1.4" stroke-linejoin="round"/>', "0 0 20 20"));
    return out;
  }

  // stadium pictures
  function stadiumSVG(frac) {
    var h = 7, full = frac > 0, loud = frac >= 0.7, out = '<rect width="320" height="170" fill="' + (full ? "#2E3B4E" : "#3B4450") + '"/>';
    var cols = ["#E8343A", "#F2C230", "#FFFFFF", "#1E4FA8", "#E8343A", "#FFFFFF", "#D9A27A", "#8D5B3E"];
    for (var row = 0; row < 7; row++) {
      var y = 18 + row * 14, inset = 26 - row * 3;
      out += '<rect x="' + inset + '" y="' + (y - 3) + '" width="' + (320 - 2 * inset) + '" height="12" fill="' + (full ? "#3A4A60" : "#4A5562") + '"/>';
      for (var x = inset + 6; x < 320 - inset - 4; x += 10) {
        h = (h * 1103515245 + 12345) & 0x7fffffff;
        // lower rows fill first, so a small crowd sits near the pitch
        var p = (h % 1000) / 1000, need = frac * (1.35 - row * 0.1);
        if (p < need) {
          var hop = (loud && h % 5 === 0) ? -3 : 0;
          out += '<circle cx="' + x + '" cy="' + (y + 2 + hop) + '" r="3.6" fill="' + cols[h % cols.length] + '"/>';
          if (loud && h % 13 === 0) out += '<path d="M' + (x - 2) + ' ' + (y - 3 + hop) + 'l-2 -6M' + (x + 2) + ' ' + (y - 3 + hop) + 'l2 -6" stroke="#F2C230" stroke-width="1.6"/>';
        } else {
          out += '<rect x="' + (x - 3) + '" y="' + (y - 1) + '" width="6" height="6" rx="1" fill="' + (full ? "#56637A" : "#7C8794") + '"/>';
        }
      }
    }
    out += '<rect y="120" width="320" height="50" fill="#2A7447"/><rect y="120" width="320" height="4" fill="#fff" opacity=".7"/>';
    if (loud) out += '<rect x="20" y="104" width="280" height="12" fill="#E8343A"/><text x="160" y="113.5" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="700" font-size="10" fill="#fff">HOME END</text>';
    return out;
  }
  var crowdRange = $("crowdRange");
  function drawCrowd() {
    var n = +crowdRange.value, avg = Math.round(D.att_mean * 10) * 1000;
    state.crowd = n === 0 ? "empty" : String(n / 1000);
    $("crowdSVG").innerHTML = stadiumSVG(n / 100000);
    $("crowdValue").textContent = n === 0 ? "Empty stadium" : n.toLocaleString("en-GB") + " fans";
    crowdRange.setAttribute("aria-valuetext", $("crowdValue").textContent);
    $("crowdNote").textContent = n === 0 ? "Like the COVID-19 matches: no fans at all." :
      "The average league crowd in the data is " + avg.toLocaleString("en-GB") + ". " +
      (n > avg + 2000 ? "A bigger crowd than usual." : n < avg - 2000 ? "A smaller crowd than usual." : "About average.");
  }
  crowdRange.addEventListener("input", drawCrowd);
  drawCrowd();

  // ---------- scroll wheel ----------
  function Wheel(el, label, onChange) {
    var self = this; this.el = el; this.idx = 0; this.onChange = onChange; this.nodes = [];
    el.setAttribute("role", "listbox"); el.setAttribute("aria-label", label); el.tabIndex = 0;
    var raf = 0, settle = 0;
    el.addEventListener("scroll", function () {
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; self.mark(); });
      clearTimeout(settle);
      settle = setTimeout(function () { var i = self.centre(); if (i !== self.idx) { self.idx = i; self.onChange(i); } }, 110);
    });
    el.addEventListener("keydown", function (e) {
      var k = e.key, i = self.target != null ? self.target : self.idx;
      if (k === "ArrowDown" || k === "ArrowRight") i++; else if (k === "ArrowUp" || k === "ArrowLeft") i--;
      else if (k === "Home") i = 0; else if (k === "End") i = self.nodes.length - 1; else return;
      e.preventDefault(); self.go(Math.max(0, Math.min(self.nodes.length - 1, i)), true);
    });
  }
  Wheel.prototype.ih = function () { return this.nodes[0] ? this.nodes[0].offsetHeight || 56 : 56; };
  Wheel.prototype.centre = function () { return Math.max(0, Math.min(this.nodes.length - 1, Math.round(this.el.scrollTop / this.ih()))); };
  Wheel.prototype.mark = function () {
    var c = this.centre();
    this.nodes.forEach(function (n, i) {
      n.classList.toggle("sel", i === c); n.classList.toggle("near", Math.abs(i - c) === 1);
      n.setAttribute("aria-selected", String(i === c));
    });
  };
  Wheel.prototype.set = function (items, render, start) {
    var self = this, el = this.el;
    el.innerHTML = "";
    el.appendChild(el.ownerDocument.createElement("div")).className = "wheel-band";
    el.appendChild(el.ownerDocument.createElement("div")).className = "wheel-pad";
    this.nodes = items.map(function (it, i) {
      var n = el.ownerDocument.createElement("div");
      n.className = "wheel-item"; n.setAttribute("role", "option"); n.id = el.id + "-" + i;
      render(n, it);
      n.addEventListener("click", function () { self.go(i, true); });
      el.appendChild(n); return n;
    });
    el.appendChild(el.ownerDocument.createElement("div")).className = "wheel-pad";
    this.idx = start || 0; this.refresh();
  };
  Wheel.prototype.refresh = function () {
    var self = this;
    requestAnimationFrame(function () { self.el.scrollTop = self.idx * self.ih(); self.mark(); });
  };
  Wheel.prototype.go = function (i, smooth) {
    var self = this; this.target = i; clearTimeout(this.tt);
    this.tt = setTimeout(function () { self.target = null; }, 600);
    this.el.scrollTo({ top: i * this.ih(), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
    if (!smooth) { this.idx = i; this.mark(); this.onChange(i); }
  };

  // ---------- wheels and choices ----------
  function seasonsOf(lg) { return Object.keys(D.seasons[lg]).sort().reverse(); }
  function teams() { return D.seasons[state.league][state.season] || []; }
  function team(name) { return teams().find(function (c) { return c.name === name; }); }

  var wCountry = new Wheel($("wCountry"), "Country", function (i) { state.league = leagues[i]; buildSeasons(); });
  var wSeason = new Wheel($("wSeason"), "Season", function (i) { state.season = seasonsOf(state.league)[i]; buildTeams(); });
  var wHome = new Wheel($("wHome"), "Home team", function (i) { state.home = teams()[i].name; updateMatch(); });
  var wAway = new Wheel($("wAway"), "Away team", function (i) { state.away = teams()[i].name; updateMatch(); });

  wCountry.set(leagues, function (n, lg) {
    n.appendChild(svgEl(FLAGS[lg], "0 0 60 40", "flag"));
    n.appendChild(el("span", { "class": "wi-main" }, lg));
    n.appendChild(el("span", { "class": "wi-sub" }, COMP[lg]));
  }, 0);

  function buildSeasons() {
    var ss = seasonsOf(state.league);
    var keep = ss.indexOf(state.season);
    state.season = ss[keep >= 0 ? keep : 0];
    wSeason.set(ss, function (n, y) {
      n.appendChild(el("span", { "class": "wi-main" }, seasonLabel(y)));
      n.appendChild(el("span", { "class": "wi-sub" }, D.seasons[state.league][y].length + " clubs"));
    }, Math.max(0, keep));
    buildTeams();
  }
  function buildTeams() {
    var t = teams(), names = t.map(function (c) { return c.name; });
    if (names.indexOf(state.home) < 0) state.home = names[Math.min(2, names.length - 1)];
    if (names.indexOf(state.away) < 0 || state.away === state.home) state.away = names[names.length - 1];
    var render = function (n, c) {
      n.appendChild(badge(c.name));
      n.appendChild(el("span", { "class": "wi-main" }, c.name));
      n.appendChild(el("span", { "class": "pos" }, ordinal(c.rank)));
    };
    wHome.set(t, render, names.indexOf(state.home));
    wAway.set(t, render, names.indexOf(state.away));
    updateMatch();
  }
  function sbTeams() {
    var show = state.maxStep >= 2;
    [["Home", state.home], ["Away", state.away]].forEach(function (t) {
      $("sb" + t[0]).textContent = show ? t[1] : t[0];
      var bx = $("sb" + t[0] + "Badge"); bx.innerHTML = ""; bx.classList.toggle("blank", !show);
      bx.appendChild(show ? badge(t[1], "") : svgEl('<path d="M4 4h52v26c0 16-12 25-26 30C16 55 4 46 4 30z" fill="none" stroke="#DCE5DD" stroke-width="3" stroke-dasharray="5 4"/>', "0 0 60 66", ""));
    });
  }
  function updateMatch() {
    var same = state.home === state.away;
    $("sameWarn").hidden = !same;
    sbTeams();
    resetBoard(); renderNav();
  }

  // referees
  var refBox = $("refs");
  REFS.forEach(function (k) {
    var p = D.profiles[k];
    var b = el("button", { type: "button", "class": "ref", role: "radio", "aria-checked": String(k === state.ref), "data-ref": k });
    b.appendChild(svgEl(refSVG(k), "0 0 120 130"));
    b.appendChild(el("span", { "class": "ref-name" }, p.label));
    b.appendChild(starsSVG(EXP[k]));
    b.appendChild(el("span", { "class": "ref-desc" }, p.desc));
    b.addEventListener("click", function () {
      state.ref = k;
      Array.prototype.forEach.call(refBox.children, function (x) { x.setAttribute("aria-checked", String(x.getAttribute("data-ref") === k)); });
      resetBoard();
    });
    refBox.appendChild(b);
  });
  // score at 90:00
  Array.prototype.forEach.call(document.querySelectorAll(".score-pick button"), function (b) {
    b.addEventListener("click", function () {
      state.score = b.getAttribute("data-score");
      Array.prototype.forEach.call(document.querySelectorAll(".score-pick button"), function (x) { x.setAttribute("aria-checked", String(x === b)); });
      resetBoard();
    });
  });

  // ---------- steps ----------
  var stepList = $("stepList");
  STEPS.forEach(function (name, i) {
    var li = el("li"), b = el("button", { type: "button", id: "stepBtn" + i }, name);
    b.addEventListener("click", function () { goStep(i); });
    li.appendChild(b); stepList.appendChild(li);
  });
  function goStep(i) {
    state.step = i; state.maxStep = Math.max(state.maxStep, i);
    sbTeams();
    Array.prototype.forEach.call(document.querySelectorAll(".step"), function (s) { s.hidden = +s.getAttribute("data-step") !== i; });
    [wCountry, wSeason, wHome, wAway].forEach(function (w) { w.refresh(); });
    if (i === 5) {
      var h = team(state.home), a = team(state.away);
      $("kickSummary").textContent = h.name + " (" + ordinal(h.rank) + ") host " + a.name + " (" + ordinal(a.rank) + ") in " + COMP_IN[state.league] +
        ", " + seasonLabel(state.season) + ", " + (state.score === "lead" ? "home side leading 1–0" : "home side losing 0–1") + ". " + D.profiles[state.ref].label + ", " +
        (state.crowd === "empty" ? "empty stadium." : (+state.crowd * 1000).toLocaleString("en-GB") + " fans in the stands.");
    }
    renderNav();
  }
  function renderNav() {
    var same = state.home === state.away;
    STEPS.forEach(function (n, i) {
      var b = $("stepBtn" + i);
      if (state.step === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.classList.toggle("done", i < state.step);
      b.disabled = i > state.maxStep || (same && i > 2);
    });
    $("back").hidden = state.step === 0;
    $("next").hidden = state.step === 5;
    $("next").disabled = state.step === 2 && same;
    $("next").textContent = state.step < 5 ? "Next: " + STEPS[state.step + 1].toLowerCase() : "";
  }
  $("back").addEventListener("click", function () { goStep(Math.max(0, state.step - 1)); });
  $("next").addEventListener("click", function () { goStep(Math.min(5, state.step + 1)); });

  // sticky scoreboard shadow
  window.addEventListener("scroll", function () { $("sbWrap").classList.toggle("stuck", $("sbWrap").getBoundingClientRect().top <= parseFloat(getComputedStyle($("sbWrap")).top) + 0.5); }, { passive: true });

  // ---------- the model ----------
  function predict() {
    var lg = state.league, h = team(state.home), a = team(state.away), empty = state.crowd === "empty", lead = state.score === "lead";
    var K = D.coef2;
    var fans = empty ? 0 : +state.crowd * 1000;
    var parts = [
      ["Typical extra time for a losing home team (" + COMP[lg] + ")", K.homelose_90 + (lg === "England" ? 0 : K["hl_" + lg.toLowerCase()])],
      [h.name + " finished " + ordinal(h.rank), K.hl_home * (h.rank - 10.5)],
      [a.name + " finished " + ordinal(a.rank), K.hl_away * (a.rank - 10.5)],
      [D.profiles[state.ref].label, D.profiles[state.ref].b],
      [empty ? "Empty stadium" : fans.toLocaleString("en-GB") + " fans (average is " + Math.round(D.att_mean * 10) + ",000)", empty ? K.hl_closed : K.hl_att * (fans / 10000 - D.att_mean)]
    ];
    var bias = parts.reduce(function (s, p) { return s + p[1]; }, 0);
    var base = D.base_ls[lg][state.season];
    var total = lead ? base : Math.max(30, base + bias);
    var Lg = lead ? D.logit_away : D.logit2;
    function eq(sec) { var z = Lg[0] + Lg[1] * sec / 60 + Lg[2] * (h.rank - 10.5) + Lg[3] * (a.rank - 10.5); return 1 / (1 + Math.exp(-z)); }
    var pEq = eq(total), pEq0 = eq(base);
    return { lg: lg, season: state.season, home: h, away: a, ref: D.profiles[state.ref], empty: empty, fans: fans, parts: parts, lead: lead,
             bias: bias, base: base, total: total, pEq: pEq, pEq0: pEq0, pWin: pEq * (lead ? D.away_win_given_eq : D.win_given_eq) };
  }

  // ---------- play ----------
  var ball = $("ball"), goalText = $("goalText"), net = $("net"), netL = $("netL");
  var playersG = document.createElementNS(NS, "g"); $("livePitch").insertBefore(playersG, ball);
  // 4-4-2 v 4-4-2; [x, y, pull toward the ball]
  var HOME0 = [[60,280,.06],[230,110,.3],[210,225,.3],[210,335,.3],[230,450,.3],[390,100,.45],[370,225,.45],[370,335,.45],[390,460,.45],[465,235,.55],[465,325,.55]];
  var AWAY0 = [[940,280,.06],[770,110,.3],[790,225,.3],[790,335,.3],[770,450,.3],[610,100,.4],[630,225,.4],[630,335,.4],[610,460,.4],[560,200,.5],[560,360,.5]];
  var players = HOME0.map(function (p, i) { return { team: "h", gk: i === 0, x0: p[0], y0: p[1], pull: p[2] }; })
    .concat(AWAY0.map(function (p, i) { return { team: "a", gk: i === 0, x0: p[0], y0: p[1], pull: p[2] }; }));
  players.forEach(function (p) {
    p.el = document.createElementNS(NS, "g"); p.el.setAttribute("class", "player" + (p.gk ? " gk" : ""));
    p.el.innerHTML = '<circle r="13" stroke-width="3"/>';
    playersG.appendChild(p.el);
  });
  var awayGK = players[11];
  function kitColours() {
    var h = club(state.home), a = club(state.away);
    var hk = h[0], ak = a[0];
    if (dist(hk, ak) < 120) ak = dist(hk, a[1]) >= 120 ? a[1] : (light(hk) ? "#18211C" : "#FFFFFF");
    players.forEach(function (p) {
      var c = p.gk ? (p.team === "h" ? "#7A3FB0" : "#FF8A1F") : (p.team === "h" ? hk : ak);
      var circ = p.el.firstChild;
      circ.setAttribute("fill", c);
      circ.setAttribute("stroke", light(c) ? "#18211C" : "#fff");
    });
  }
  function put(p, x, y) { p.el.setAttribute("transform", "translate(" + Math.round(x) + " " + Math.round(y) + ")"); }
  function placePlayers(bx, by, spread) {
    players.forEach(function (p) {
      var x = p.x0 + (bx - p.x0) * p.pull + (Math.random() - .5) * spread * (p.gk ? .2 : 1);
      var y = p.y0 + (by - p.y0) * p.pull * (p.gk ? 3 : 1) + (Math.random() - .5) * spread * (p.gk ? .3 : 1);
      if (p.gk) { y = Math.max(235, Math.min(325, y)); x = p.team === "h" ? Math.max(40, Math.min(90, x)) : Math.max(910, Math.min(960, x)); }
      var sg = surge || 0;
      if (p.team === "h" && !p.gk) x = Math.min(930, Math.max(150, x + Math.max(0, sg) * (0.5 + p.pull)));
      if (p.team === "a" && !p.gk) x = Math.max(70, Math.min(900, x + Math.min(0, sg) * (0.5 + p.pull)));
      p.el.classList.remove("dive");
      put(p, x, y);
    });
  }
  placePlayers(500, 280, 0);
  function setBall(x, y) { ball.setAttribute("transform", "translate(" + Math.round(x) + " " + Math.round(y) + ")"); }
  function moveBall(x, y) { setBall(x, y); placePlayers(x, y, 50); }
  var frozen = false, surge = 0;
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function resetBoard() {
    clearTimers(); frozen = false; surge = 0;
    board.classList.remove("up");
    $("sbClock").textContent = "90:00";
    var lead = state.score === "lead";
    $("sbHomeGoals").textContent = lead ? "1" : "0"; $("sbAwayGoals").textContent = lead ? "0" : "1";
    $("sbHomeGoals").classList.remove("flash"); $("sbAwayGoals").classList.remove("flash");
    $("attackNote").textContent = lead ? "The away side attacks to the left, chasing an equalizer." : "The home side attacks to the right, chasing an equalizer.";
    ball.classList.remove("shot"); net.classList.remove("bulge"); netL.classList.remove("bulge");
    kitColours();
    moveBall(500, 280); placePlayers(500, 280, 0); goalText.setAttribute("opacity", "0");
    playBtn.disabled = false; playBtn.textContent = "Play stoppage time";
  }
  // the trailing side attacks and shoots; scored → ball into the back of the net, else the keeper saves
  function attack(scored, n) {
    frozen = true;
    var away = state.score === "lead", dir = away ? -1 : 1;
    var X = function (x) { return away ? 1000 - x : x; };   // mirror for the away side
    var gk = away ? players[0] : awayGK, theNet = away ? netL : net, sbGoals = away ? $("sbAwayGoals") : $("sbHomeGoals");
    var aimY = 252 + Math.random() * 56, fromY = 160 + Math.random() * 240;
    surge = 260 * dir;
    moveBall(X(780 + Math.random() * 40), fromY);
    timers.push(setTimeout(function () {
      ball.classList.add("shot");
      gk.el.classList.add("dive");
      if (scored) {
        put(gk, X(966), aimY < 280 ? 312 : 248);       // keeper goes the wrong way
        setBall(X(1004), aimY);
      } else {
        put(gk, X(962), aimY);
        setBall(X(958), aimY);
      }
    }, 450));
    timers.push(setTimeout(function () {
      if (scored) {
        theNet.classList.add("bulge");
        goalText.setAttribute("opacity", "1");
        sbGoals.textContent = String(n); sbGoals.classList.add("flash");
      } else {
        setBall(X(900), aimY < 280 ? 150 : 410);          // parried wide
      }
    }, 780));
    timers.push(setTimeout(function () {
      theNet.classList.remove("bulge");
      goalText.setAttribute("opacity", "0");
      ball.classList.remove("shot");
      surge = 0;
      moveBall(500, 280); placePlayers(500, 280, 0);
      frozen = false;
    }, scored ? 2000 : 1300));
  }

  function play() {
    if (state.step !== 5) goStep(5);
    resetBoard();
    var P = predict();
    var r = Math.random();
    var homeGoals = r < P.pWin ? 2 : r < P.pEq ? 1 : 0;
    var goalAt = homeGoals === 2 ? 0.12 + Math.random() * 0.2 : 0.25 + Math.random() * 0.45, goal2At = goalAt + 0.42;
    var saveAt = homeGoals === 0 ? 0.55 + Math.random() * 0.2 : -1;
    playBtn.disabled = true; playBtn.textContent = "Playing…";
    $("result").hidden = true;
    $("boardDigits").textContent = fmtClock(P.total);
    $("livePitch").scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });

    function finish() {
      $("sbClock").textContent = "90+" + fmtClock(P.total);
      if (P.lead) $("sbAwayGoals").textContent = String(homeGoals); else $("sbHomeGoals").textContent = String(homeGoals);
      board.classList.remove("up");
      showResult(P, homeGoals, goalAt);
      playBtn.disabled = false; playBtn.textContent = "Play again";
      timers.push(setTimeout(function () { $("result").scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" }); }, 700));
    }
    if (reduceMotion) { finish(); return; }

    board.classList.add("up");
    timers.push(setTimeout(function () { board.classList.remove("up"); }, 1400));
    var start = 1600, dur = 5200, steps = 60, scored = 0;
    for (var i = 1; i <= steps; i++) {
      (function (i) {
        timers.push(setTimeout(function () {
          var share = i / steps;
          $("sbClock").textContent = "90+" + fmtClock(P.total * share);
          if (homeGoals >= 1 && scored === 0 && share >= goalAt) { scored = 1; attack(true, 1); }
          else if (homeGoals === 2 && scored === 1 && share >= goal2At) { scored = 2; attack(true, 2); }
          else if (saveAt > 0 && share >= saveAt) { saveAt = -1; attack(false); }
          else if (!frozen && i % 3 === 0) {
            var fwd = Math.random() < 0.72, bx = fwd ? 520 + Math.random() * 380 : 160 + Math.random() * 340;
            moveBall(state.score === "lead" ? 1000 - bx : bx, 90 + Math.random() * 380);
          }
          if (i === steps) timers.push(setTimeout(finish, frozen ? 1300 : 0));
        }, start + (dur / steps) * i));
      })(i);
    }
  }
  playBtn.addEventListener("click", play);
  $("again").addEventListener("click", play);
  $("newMatch").addEventListener("click", function () { $("result").hidden = true; goStep(2); $("stage").scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" }); });

  function sec(x) { var r = Math.round(x); return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r) + " s"; }
  function showResult(P, homeGoals, goalAt) {
    var box = $("result");
    box.hidden = false;
    box.classList.toggle("scored", homeGoals > 0);
    var minute = 90 + Math.max(1, Math.ceil((P.total * goalAt) / 60));
    var name = P.home.name, aw = P.away.name, g = homeGoals;   // g = goals by the side that was behind
    $("resultHeadline").textContent = !P.lead ?
      (g === 2 ? "Unbelievable. " + name + " score twice and win 2–1." :
       g === 1 ? "Equalizer in minute " + minute + "! " + name + " rescue a 1–1 draw." :
       "Full time, 0–1. " + aw + " hold on.") :
      (g === 2 ? "Stunning. " + aw + " score twice and win 1–2 away." :
       g === 1 ? "Equalizer in minute " + minute + "! " + aw + " snatch a 1–1 draw." :
       "Full time, 1–0. " + name + " see it out.");
    $("rStoppage").textContent = fmtClock(P.total) + " min";
    $("rBiasLabel").textContent = P.lead ? "Extra if the home side were losing" : "Extra for losing at home";
    $("rBias").textContent = sec(P.bias);
    $("rEq").textContent = pct(P.pEq);
    $("rWin").textContent = pct(P.pWin);
    var scale = 0.3, lowP = Math.min(P.pEq0, P.pEq);
    $("meterBase").style.width = Math.min(100, 100 * lowP / scale) + "%";
    $("meterBias").style.width = Math.max(0, Math.min(100, 100 * (P.pEq - P.pEq0) / scale)) + "%";
    var verb = P.bias >= 0 ? "adds about " + Math.round(P.bias) + " seconds more" : "actually adds about " + Math.round(-P.bias) + " seconds less";
    $("resultNote").textContent = !P.lead ?
      "In " + COMP_IN[P.lg] + " in " + seasonLabel(P.season) + ", a home team one goal ahead got about " + fmtClock(P.base) +
      " minutes of stoppage time. With " + name + " losing at home to " + aw + ", the referee " + verb +
      ". That moves the chance of an equalizer from " + pct(P.pEq0) + " to " + pct(P.pEq) + "." :
      "This is the comparison case in the paper. In " + COMP_IN[P.lg] + " in " + seasonLabel(P.season) + ", a home team one goal ahead got about " + fmtClock(P.base) +
      " minutes of stoppage time, and that is what " + name + " get here. Had they been losing 0–1 instead, the model says the referee would have " +
      verb.replace("adds", "added") + ". " + aw + " get no such help: their chance of an equalizer is " + pct(P.pEq) + ".";
    var tb = document.querySelector("#breakdown tbody"); tb.innerHTML = "";
    P.parts.forEach(function (p) {
      var tr = el("tr"); tr.appendChild(el("td", null, p[0])); tr.appendChild(el("td", null, sec(p[1]))); tb.appendChild(tr);
    });
    var tr = el("tr", { "class": "total" }); tr.appendChild(el("td", null, P.lead ? "Extra the home side would get if losing" : "Extra time for losing at home")); tr.appendChild(el("td", null, sec(P.bias))); tb.appendChild(tr);
  }

  buildSeasons();
  goStep(0);

  // ---------- chart ----------
  var chartLeague = "All", chartCrowd = "all";
  var lgOpts = ["All"].concat(leagues), crOpts = [["all", "All matches"], ["fans", "With fans"], ["empty", "Empty stadiums"]];
  function segButtons(container, opts, current, onPick) {
    container.innerHTML = "";
    opts.forEach(function (o) {
      var val = Array.isArray(o) ? o[0] : o, lab = Array.isArray(o) ? o[1] : (o === "All" ? "All leagues" : o);
      var b = el("button", { type: "button", "aria-pressed": String(val === current) }, lab);
      b.addEventListener("click", function () { onPick(val); });
      container.appendChild(b);
    });
  }
  function renderControls() {
    segButtons($("lgButtons"), lgOpts, chartLeague, function (v) { chartLeague = v; renderControls(); drawChart(); });
    segButtons($("crButtons"), crOpts, chartCrowd, function (v) { chartCrowd = v; renderControls(); drawChart(); });
  }

  function drawChart() {
    var rows = D.chart[chartLeague + "|" + chartCrowd];
    var svg = $("chart");
    var W = 760, H = 340, m = { t: 28, r: 16, b: 58, l: 56 };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var NS = "http://www.w3.org/2000/svg";
    function s(tag, attrs, text) {
      var e = document.createElementNS(NS, tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      if (text != null) e.textContent = text;
      svg.appendChild(e); return e;
    }
    var vals = [];
    rows.forEach(function (r) { if (r.gap != null) { vals.push(r.lo, r.hi, r.gap); } });
    var lo = Math.min(0, Math.min.apply(null, vals.concat([0]))), hi = Math.max(10, Math.max.apply(null, vals.concat([10])));
    lo = Math.floor(lo / 10) * 10; hi = Math.ceil(hi / 10) * 10;
    var y = function (v) { return m.t + (H - m.t - m.b) * (hi - v) / (hi - lo); };
    var step = (hi - lo) > 60 ? 20 : 10;
    for (var t = lo; t <= hi; t += step) {
      s("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), "class": t === 0 ? "zero" : "gridline" });
      s("text", { x: m.l - 8, y: y(t) + 4, "text-anchor": "end", "class": "lbl" }, t);
    }
    s("text", { x: 14, y: m.t + (H - m.t - m.b) / 2, transform: "rotate(-90 14 " + (m.t + (H - m.t - m.b) / 2) + ")", "text-anchor": "middle", "class": "lbl" }, "Extra seconds when losing");
    var bw = (W - m.l - m.r) / rows.length;
    rows.forEach(function (r, i) {
      var cx = m.l + bw * i + bw / 2;
      s("text", { x: cx, y: H - m.b + 24, "text-anchor": "middle", "class": "grp" }, r.group);
      s("text", { x: cx, y: H - m.b + 44, "text-anchor": "middle", "class": "lbl" }, r.n.toLocaleString("en") + " matches");
      if (r.gap == null) {
        s("text", { x: cx, y: y(0) - 10, "text-anchor": "middle", "class": "na" }, "too few matches");
        return;
      }
      var top = i < 2;
      var y0 = y(0), y1 = y(r.gap);
      var rect = s("rect", { x: cx - bw * 0.28, width: bw * 0.56, y: Math.min(y0, y1), height: Math.max(1, Math.abs(y1 - y0)), "class": "bar" + (top ? " top" : "") });
      rect.appendChild(document.createElementNS(NS, "title")).textContent = r.group + ": " + r.gap + " s (95% CI " + r.lo + " to " + r.hi + ")";
      s("line", { x1: cx, x2: cx, y1: y(r.lo), y2: y(r.hi), "class": "ci" });
      s("line", { x1: cx - 6, x2: cx + 6, y1: y(r.lo), y2: y(r.lo), "class": "ci" });
      s("line", { x1: cx - 6, x2: cx + 6, y1: y(r.hi), y2: y(r.hi), "class": "ci" });
      s("text", { x: cx + bw * 0.28 + 4, y: y1 + (r.gap >= 0 ? 16 : -6), "text-anchor": "start", "class": "val" }, (r.gap > 0 ? "+" : "") + r.gap.toFixed(0));
    });

    var topRows = rows.slice(0, 2).filter(function (r) { return r.gap != null; });
    var restRows = rows.slice(2).filter(function (r) { return r.gap != null; });
    var avg = function (a) { return a.reduce(function (s, r) { return s + r.gap * r.n; }, 0) / a.reduce(function (s, r) { return s + r.n; }, 0); };
    var note = "";
    if (topRows.length && restRows.length) {
      note = "Here, home teams that finished in the top six get about " + avg(topRows).toFixed(0) +
        " extra seconds when losing, compared with about " + avg(restRows).toFixed(0) + " for the rest of the table.";
    }
    if (chartCrowd === "empty") note += " Only about " + rows.reduce(function (s, r) { return s + r.n; }, 0).toLocaleString("en") +
      " matches were played without fans, so these bars are much less precise. The pattern for top clubs does not disappear without a crowd.";
    if (chartLeague !== "All" && chartCrowd !== "all") note += " Splitting by league and by crowd at the same time leaves few matches per bar, so read single bars with care.";
    $("chartNote").textContent = note;
  }

  // ---------- table ----------
  var P = D.profiles, K2 = D.coef2, S2 = D.se2;
  var TABLES = [
    { tab: "Is there a home bias?", caption: "Extra stoppage time when the home team is losing (paper, Tables 1 and A3)",
      rows: [
        ["Simple difference, nothing held constant", 12.40, 2.07, "Raw gap between matches where the home team is losing and winning."],
        ["Holding match events, league and club constant", 13.41, 1.65, "The paper's main result: about 13 seconds more for a losing home team."],
        ["Also comparing the same referee with himself", 13.40, 1.62, "Adding referee fixed effects changes nothing, so it is not a few biased referees."]
      ], note: "6,667 matches (6,646 with referee fixed effects). Standard errors clustered by home team." },
    { tab: "Does the crowd matter?", caption: "Home bias with and without fans (paper, Table 1, columns 4 and 3)",
      rows: [
        ["Extra time for a losing home team, with fans in the stadium", 13.70, 1.61, "Column 4. Not the same as 13.41: once the empty-stadium row is added, this row only measures matches with fans."],
        ["Change when the stadium is empty", -0.99, 5.08, "Column 4. Close to zero and not significant: the bias stays when the crowd is gone."],
        ["Extra time for a losing home team, outside the COVID seasons", 13.81, 1.60, "Column 3. A second regression that uses the whole COVID period instead of only empty stadiums."],
        ["Change in COVID seasons (closed or partly open)", -2.41, 5.19, "Column 3. Same conclusion with this broader definition of the COVID period."]
      ], note: "Rows 1–2 and rows 3–4 come from two separate regressions; in each, every control is allowed to work differently in COVID matches. 6,667 matches." },
    { tab: "Do big clubs get more?", caption: "Home bias by the home team's status (paper, Table 2)",
      rows: [
        ["Extra time for a losing home team outside the top six", 10.86, 1.74, "The bias for an ordinary club."],
        ["Additional time if the home team finishes in the top six", 12.09, 3.05, "Top-six clubs get about 23 seconds in total, twice as much."],
        ["Change per league place lower in the table", -0.75, 0.27, "Each place further down the table means about 0.75 seconds less."],
        ["Additional time if the home team is 10+ places above its opponent", 17.35, 5.74, "The bias is largest when a much stronger team is at home."]
      ], note: "Each row of the last three is from a separate regression. All include match controls, league and home-team fixed effects." },
    { tab: "How the game predicts", caption: "Our own estimate behind the game (an extra extension, not in the paper or our PS3 report)",
      rows: [
        ["Extra time for a losing home team (Premier League, mid-table teams, established domestic referee, average crowd)", K2.homelose_90, S2.homelose_90, "Starting point of the game's prediction."],
        ["Per place higher the home team finished", -K2.hl_home, S2.hl_home, "Better home teams get more, as in the paper."],
        ["Per place lower the away team finished", K2.hl_away, S2.hl_away, "Weaker visitors mean more extra time for the home side."],
        ["Ligue 1 instead of the Premier League", K2.hl_france, S2.hl_france, "No clear difference."],
        ["Bundesliga instead of the Premier League", K2.hl_germany, S2.hl_germany, "Highest, like in the paper, but not statistically clear."],
        ["Serie A instead of the Premier League", K2.hl_italy, S2.hl_italy, "No clear difference."],
        ["La Liga instead of the Premier League", K2.hl_spain, S2.hl_spain, "No clear difference."],
        ["Newcomer referee", P.newcomer.b, P.newcomer.se, "A few seconds more, not significant."],
        ["European referee", P.european.b, P.european.se, "No clear difference."],
        ["Champions League referee", P.elite.b, P.elite.se, "No clear difference: top referees show the same bias."],
        ["Empty stadium", K2.hl_closed, S2.hl_closed, "No difference, as in the paper."],
        ["Per 10,000 more fans in the stands", K2.hl_att, S2.hl_att, "Bigger crowds go with more extra time. Our own extension: bigger crowds also mean bigger clubs, so read it as a link, not proof that noise sways the referee."]
      ], note: "A separate extension built for this website: it is not part of the paper or of our Problem Set 3 replication report. One regression on " + D.n_model2.toLocaleString("en") + " matches with the paper's controls and home-team fixed effects; standard errors clustered by home team. Team positions are measured from mid-table (10.5th). Referee profiles use the referee's top-flight seasons and European appointments. The data contains domestic league matches only." }
  ];
  var tabBox = $("tableTabs"), current = 0;
  TABLES.forEach(function (t, i) {
    var b = el("button", { type: "button", role: "tab", "aria-selected": String(i === 0), id: "tab" + i }, t.tab);
    b.addEventListener("click", function () { current = i; renderTable(); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        current = (current + (e.key === "ArrowRight" ? 1 : TABLES.length - 1)) % TABLES.length;
        renderTable(); $("tab" + current).focus();
      }
    });
    tabBox.appendChild(b);
  });
  function renderTable() {
    var t = TABLES[current];
    Array.prototype.forEach.call(tabBox.children, function (b, i) {
      b.setAttribute("aria-selected", String(i === current)); b.tabIndex = i === current ? 0 : -1;
    });
    $("tableCaption").textContent = t.caption;
    var tb = document.querySelector("#resTable tbody"); tb.innerHTML = "";
    t.rows.forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("td", { "class": "est" }, r[0]));
      var td = el("td", { "class": "num" }, (r[1] > 0 ? "+" : r[1] < 0 ? "−" : "") + Math.abs(r[1]).toFixed(2) + stars(r[1], r[2]));
      td.appendChild(el("span", { "class": "se" }, "(" + r[2].toFixed(2) + ")"));
      tr.appendChild(td);
      tr.appendChild(el("td", null, r[3]));
      tb.appendChild(tr);
    });
    $("tableNote").textContent = t.note + " *** p < 0.01, ** p < 0.05, * p < 0.1.";
  }

  renderControls(); drawChart(); renderTable();

  // ---------- tabs ----------
  var PAGES = ["home", "game", "results", "sources"];
  function showPage() {
    var tab = (location.hash || "#home").slice(1);
    var name = tab === "quiz" ? "results" : tab;    // the questions sit at the end of the Results page
    if (PAGES.indexOf(name) < 0) { name = "home"; tab = "home"; }
    PAGES.forEach(function (p) { $("page-" + p).hidden = p !== name; });
    Array.prototype.forEach.call(document.querySelectorAll(".navtabs a"), function (a) {
      if (a.getAttribute("data-page") === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (name === "game") [wCountry, wSeason, wHome, wAway].forEach(function (w) { w.refresh(); });
    if (name !== "game") resetBoard();
    if (tab === "quiz") $("quiz").scrollIntoView(); else window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", showPage);
  showPage();
})();
