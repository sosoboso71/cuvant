 // =========================
//   CONECTARE WEBSOCKET
// =========================

function connectWS() {
    const socket = new WebSocket("ws://localhost:62024");

    socket.onopen = () => {
        console.log("WS conectat");
    };

    socket.onclose = () => {
        console.log("WS deconectat, reconectare...");
        setTimeout(connectWS, 2000);
    };

    socket.onerror = () => {
        socket.close();
    };

    socket.onmessage = (event) => {
        let packet;
        try { packet = JSON.parse(event.data); } catch { return; }

        if (packet.event !== "chat") return;

        const user =
            packet.data.nickname ||
            packet.data.uniqueId ||
            packet.data.displayName ||
            packet.data.username ||
            "necunoscut";

        const msg = packet.data.comment || "";

        handleChat(user, msg);
    };
}

connectWS();


// =========================
//   ELEMENTE DIN PAGINĂ
// =========================

const sentenceBox = document.getElementById("sentence-box");
const timerEl = document.getElementById("timer");
const infoPanel = document.getElementById("info-panel");


// =========================
//   VARIABILE JOC
// =========================

let currentSentence = "";
let timeLeft = 90;
let roundActive = false;

let scores = {};       // GLOBAL PERMANENT
let dailyScores = {};  // ZILNIC
let lastDay = new Date().getDate();

let combo = {};

// pentru 2 cuvinte lipsă
let missingWords = [];     // ex: ["gusta", "calda"]
let missingTypes = [];     // ex: ["verb", "adj"]
let missingIndex = 0;      // 0 -> primul cuvânt, 1 -> al doilea
let baseTemplate = "";     // propoziția cu placeholder-e


// =========================
//   NORMALIZARE TEXT
// =========================

function normalize(text) {
    if (!text) return "";
    return text
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/Ă/g, "A").replace(/Â/g, "A")
        .replace(/Î/g, "I")
        .replace(/Ș/g, "S").replace(/Ş/g, "S")
        .replace(/Ț/g, "T").replace(/Ţ/g, "T");
}

function cleanForCompare(text) {
    return normalize(text).replace(/ /g, "");
}


// =========================
//   RANDOM HELPER
// =========================

Array.prototype.random = function () {
    return this[Math.floor(Math.random() * this.length)];
};


// =========================
//   LISTE LOGICE (VARIANTA C)
// =========================

const subjects = [
    "Vecinul", "Vecina", "Bunicul", "Bunica", "Fata", "Băiatul",
    "Profesorul", "Doctorul", "Șoferul", "Chelnerul", "Directorul",
    "Turistul", "Clientul", "Mecanicul", "Sportivul", "Vânzătorul",
    "Casierița", "Elevul", "Studentul", "Antrenorul"
];

const objects = [
    "ciorba", "cafeaua", "ceaiul", "sandvișul", "prăjitura",
    "ziarul", "cartea", "caietul", "telefonul", "laptopul",
    "umbrela", "geanta", "mingea", "paharul", "farfuria",
    "tortul", "pizza", "salata", "supa", "biscuiții"
];

const verbs = [
    "gustă", "citește", "ține", "ridică", "verifică", "pregătește",
    "notează", "miroase", "împinge", "trage", "mută", "întoarce",
    "ascultă", "privește", "numără", "aranjează", "controlează",
    "pipăie", "studiază", "inspectează"
];

const adjectives = [
    "caldă", "rece", "dulce", "amară", "sărată", "iute",
    "tare", "moale", "subțire", "groasă", "mare", "mică",
    "veche", "nouă", "plină", "goală", "curată", "murdară",
    "frumoasă", "ciudată"
];

const places = [
    "în bucătărie", "în garaj", "în parc", "în living",
    "în grădină", "la magazin", "în autobuz", "în stație",
    "la birou", "la școală", "în hol", "în balcon",
    "în dormitor", "în sufragerie", "în cafenea", "în restaurant",
    "în tren", "în metrou", "în curte", "în fața blocului"
];


// =========================
//   GENERARE PROPOZIȚIE
//   SUBIECT + ___ + OBIECT + ___ + LOC
// =========================

function generateSentence() {
    const subject = subjects.random();
    const object = objects.random();
    const verb = verbs.random();
    const adj = adjectives.random();
    const place = places.random();

    // template cu două spații lipsă
    const template = `${subject} ___ ${object} ___ ${place}.`;

    return {
        template,
        missing: [verb, adj],
        types: ["verb", "adj"]
    };
}


// =========================
//   CULORI RANDOM DINAMICE
// =========================

const strongColors = [
    "#ff0055", "#00eaff", "#39ff14", "#ffcc00",
    "#ff00ff", "#ff6600", "#00ff99", "#00aaff"
];

function randomColor() {
    return strongColors[Math.floor(Math.random() * strongColors.length)];
}

function startColorCycle() {
    const interval = setInterval(() => {
        if (!roundActive) {
            clearInterval(interval);
            return;
        }

        const c = randomColor();

        sentenceBox.style.color = c;
        sentenceBox.style.textShadow = `0 0 20px ${c}`;

        timerEl.style.color = c;
        timerEl.style.textShadow = `0 0 20px ${c}`;

    }, 800);
}


// =========================
//   REPLICI FUNNY
// =========================

const funnyLines = [
    "🔥 A rupt tastatura!",
    "😂 A dat cuvântul de pământ!",
    "💥 A spart runda ca pe semințe!",
    "🤯 A ghicit mai repede decât gândesc eu!",
    "⚡ Turbo‑creier activat!",
    "😎 A intrat în modul LEGENDĂ!",
    "🚀 A decolat cu răspunsul!",
    "🎯 A nimerit din prima, fără să clipească!"
];


// =========================
//   AFIȘARE MESAJ
// =========================

function showInfo(text) {
    infoPanel.innerHTML = text;
    infoPanel.style.opacity = 1;

    setTimeout(() => {
        infoPanel.style.opacity = 0;
    }, 3000);
}


// =========================
//   ACTUALIZARE PROPOZIȚIE
// =========================

function buildSentenceWithReveals() {
    // baseTemplate: "SUBIECT ___ OBIECT ___ LOC."
    let parts = baseTemplate.split("___");

    // parts: [ "SUBIECT ", " OBIECT ", " LOC." ]
    // reconstruim în funcție de missingIndex
    let result = parts[0];

    if (missingIndex >= 1) {
        // primul cuvânt a fost ghicit
        result += missingWords[0] + parts[1];
    } else {
        result += "___" + parts[1];
    }

    if (missingIndex >= 2) {
        // al doilea cuvânt a fost ghicit
        result += missingWords[1] + parts[2];
    } else {
        result += "___" + parts[2];
    }

    return result;
}


// =========================
//   PORNIRE RUNDA
// =========================

function startRound() {

    // RESET ZILNIC
    const today = new Date().getDate();
    if (today !== lastDay) {
        dailyScores = {};
        lastDay = today;
    }

    const data = generateSentence();
    baseTemplate = data.template;
    missingWords = data.missing;   // [verb, adj]
    missingTypes = data.types;     // ["verb", "adj"]
    missingIndex = 0;

    currentSentence = baseTemplate;

    timeLeft = 90;
    roundActive = true;

    sentenceBox.textContent = currentSentence;
    timerEl.textContent = `⏳ ${timeLeft}s`;

    startColorCycle();

    const timer = setInterval(() => {
        if (!roundActive) return clearInterval(timer);

        timeLeft--;
        timerEl.textContent = `⏳ ${timeLeft}s`;

        if (timeLeft <= 0) {
            roundActive = false;
            clearInterval(timer);

            const finalSentence = buildSentenceWithReveals();
            showInfo(`⏳ Timp expirat!<br>${finalSentence}`);

            setTimeout(startRound, 3000);
        }
    }, 1000);
}


// =========================
//   PROCESARE CHAT + COMENZI
// =========================

function handleChat(user, msg) {

    console.log("CHAT:", user, msg);

    // SCORE
    if (msg === ".score") {
        const sc = scores[user] || 0;
        showInfo(`📊 <b>${user}</b><br>Scor: <b>${sc}</b>`);
        return;
    }

    // TOP GLOBAL
    if (msg === ".global") {
        const sorted = Object.entries(scores)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        let text = "🌍 TOP 5 GLOBAL<br>";

        if (sorted.length === 0) {
            text += "Nimeni nu are puncte încă!";
        } else {
            sorted.forEach(([u, s], i) => {
                text += `${i + 1}. <b>${u}</b> — ${s} pct<br>`;
            });
        }

        showInfo(text);
        return;
    }

    // TOP ZILNIC
    if (msg === ".topday") {
        const sorted = Object.entries(dailyScores)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        let text = "📅 TOP 5 ZILNIC<br>";

        if (sorted.length === 0) {
            text += "Nimeni nu are puncte azi!";
        } else {
            sorted.forEach(([u, s], i) => {
                text += `${i + 1}. <b>${u}</b> — ${s} pct<br>`;
            });
        }

        showInfo(text);
        return;
    }

    // TOP GLOBAL (alias .top)
    if (msg === ".top") {
        const sorted = Object.entries(scores)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        let text = "🏆 TOP 5<br>";

        if (sorted.length === 0) {
            text += "Nimeni nu are puncte încă!";
        } else {
            sorted.forEach(([u, s], i) => {
                text += `${i + 1}. <b>${u}</b> — ${s} pct<br>`;
            });
        }

        showInfo(text);
        return;
    }

    // GHICIRE
    if (!roundActive) return;

    const hashIndex = msg.indexOf("#");
    if (hashIndex === -1) return;

    const guess = msg.substring(hashIndex + 1).trim();
    if (!guess) return;

    if (missingIndex >= missingWords.length) return; // deja ghicite toate

    const target = missingWords[missingIndex];

    if (cleanForCompare(guess) !== cleanForCompare(target)) return;

    // SCOR
    if (!scores[user]) scores[user] = 0;
    if (!dailyScores[user]) dailyScores[user] = 0;
    if (!combo[user]) combo[user] = 0;

    combo[user]++;

    let bonus = combo[user] >= 10 ? 25 :
                combo[user] >= 5 ? 10 :
                combo[user] >= 3 ? 5 : 0;

    const basePoints = 10;
    const total = basePoints + bonus;

    scores[user] += total;
    dailyScores[user] += total;

    const line = funnyLines[Math.floor(Math.random() * funnyLines.length)];

    // actualizăm propoziția cu cuvântul ghicit
    missingIndex++;
    const updatedSentence = buildSentenceWithReveals();
    sentenceBox.textContent = updatedSentence;

    showInfo(`${line}<br><b>${user}</b> +${total}p`);

    // dacă s-au ghicit toate cuvintele → runda s-a terminat
    if (missingIndex >= missingWords.length) {
        roundActive = false;
        setTimeout(startRound, 3000);
    }
}


// =========================
//   START JOC
// =========================

startRound();