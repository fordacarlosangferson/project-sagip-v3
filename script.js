// --- 1. GLOBAL STATE ---
let currentWind = 4.5; 
let selElev = 150; 
let selClima = "Type II (No Dry Season)";
let fieldMap = null;
let marker = null;
let testCounter = 1; 
let activePlotIndex = 'avg'; // Default to Average view

const varietyDatabase = {
    "Longping 937": { h: [95, 110], benchmarkH: 100, highRiskStage: ["Late Ripening"] },
    "NSIC Rc 222": { h: [100, 115], benchmarkH: 105, highRiskStage: ["Maturity"] },
    "NSIC Rc 480": { h: [95, 110], benchmarkH: 100, highRiskStage: ["Ripening"] },
    "NSIC Rc 194": { h: [105, 120], benchmarkH: 110, highRiskStage: ["Submergence period"] },
    "Elon-elon": { h: [120, 140], benchmarkH: 130, highRiskStage: ["Reproductive"] },
    "NSIC Rc 216": { h: [90, 100], benchmarkH: 95, highRiskStage: ["Ripening"] },
    "NSIC Rc 160": { h: [95, 110], benchmarkH: 102, highRiskStage: ["Maturity"] },
    "SL-8H": { h: [100, 115], benchmarkH: 108, highRiskStage: ["Late Ripening"] },
    "NSIC Rc 300": { h: [90, 100], benchmarkH: 95, highRiskStage: ["Ripening"] }
};

// --- 2. NAVIGATION & SYNC ---
function showView(viewId) {
    document.querySelectorAll('.view-section').forEach(s => {
        s.classList.add('hidden');
        s.classList.remove('active');
    });

    const target = document.getElementById(viewId + '-view');
    if (target) {
        target.classList.remove('hidden');
        target.classList.add('active');
    }

    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById('btn-' + viewId);
    if (activeBtn) activeBtn.classList.add('active');

    document.getElementById('view-title').innerText = viewId.toUpperCase();

    if (viewId === 'form') {
        document.getElementById('f-elev').value = selElev + "m (Synced)";
        if(document.getElementById('f-clima')) document.getElementById('f-clima').value = selClima;
        if(document.getElementById('f-wind')) document.getElementById('f-wind').value = currentWind + " m/s";
    }

    if (viewId === 'map') setTimeout(() => { if(!fieldMap) initMap(); else fieldMap.invalidateSize(); }, 300);
    if (viewId === 'analytics') renderAnalytics();
    if (viewId === 'dashboard') updateDashboard();
    if (viewId === 'records') loadRecords();
}

// --- 3. MAP & WEATHER ENGINE ---
function initMap() {
    if (fieldMap) return; 
    fieldMap = L.map('map').setView([14.0256, 121.5173], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(fieldMap);

    fieldMap.on('click', async e => {
        const { lat, lng } = e.latlng;
        if (marker) fieldMap.removeLayer(marker);
        marker = L.marker([lat, lng]).addTo(fieldMap);
        
        selClima = "Type II (No Dry Season)"; 
        document.getElementById('map-clima').innerText = selClima;
        document.getElementById('map-elev').innerText = "🛰️ Fetching...";

        try {
            const targetUrl = `https://api.opentopodata.org/v1/mapzen?locations=${lat},${lng}`;
            const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
            const response = await fetch(proxyUrl);
            const rawData = await response.json();
            const data = JSON.parse(rawData.contents);
            selElev = Math.round(data.results[0].elevation || 150);
        } catch (err) {
            selElev = 158; 
        }
        document.getElementById('map-elev').innerText = selElev + "m ASL";
    });
}

async function fetchWind() {
    try {
        const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=Tayabas&appid=a7fa67eda6b209b1485c2f6cd5f74856&units=metric`);
        const data = await res.json();
        currentWind = data.wind.speed || 4.5;
        const windDisp = document.getElementById('wind-speed');
        if(windDisp) windDisp.innerText = Math.round(currentWind) + " m/s";
    } catch { 
        currentWind = 4.5; 
        const windDisp = document.getElementById('wind-speed');
        if(windDisp) windDisp.innerText = "4.5 m/s (Est.)"; 
    }
}

// PALITAN ANG BUONG SECTION 4 (RISK ENGINE) NG ITO:
function calculateRisk(last) {
    let score = 0;
    const v = varietyDatabase[last.variety] || { benchmarkH: 100, highRiskStage: [] };
    const h = parseFloat(last.h);
    const n = parseFloat(last.d);
    const w = parseFloat(last.wind);

    // 1. Height Risk (Kapag lumampas sa benchmark, mas prone itumba ng hangin)
    if (h > v.benchmarkH + 10) score += 30;

    // 2. Wind Speed Scoring (Crucial sa Tayabas weather)
    if (w > 11) score += 60;        // 🚨 Critical (Strong Breeze/Gale)
    else if (w >= 7) score += 40;   // 🔴 High
    else if (w >= 2.8) score += 20; // 🟡 Moderate
    else score += 5;                // 🟢 Low

    // 3. Synergy: Matangkad + Malago (High NDVI) + Mahangin
    if (h > v.benchmarkH && n > 0.70 && w > 5) score += 15;

    // Final Level Result
    if (score >= 60 || w > 11) return { level: "CRITICAL", color: "#b91c1c", desc: "🚨 DANGER: High lodging risk due to wind/height." };
    if (score >= 40) return { level: "HIGH", color: "#ef4444", desc: "🔴 HIGH RISK: Monitor field closely for stem bending." };
    if (score >= 20) return { level: "MODERATE", color: "#b45309", desc: "🟡 MODERATE: Stable but keep watch on weather updates." };
    return { level: "OPTIMAL", color: "#15803d", desc: "✅ OPTIMAL: Crop structure is standing firm." };
}
// --- 5. ANALYTICS COMMAND CENTER ---
function switchTestData(plotNum) {
    activePlotIndex = plotNum;
    
    // Update Button UI
    document.querySelectorAll('.test-btn').forEach(btn => btn.classList.remove('active'));
    
    if(plotNum === 'avg') {
        const avgBtn = document.getElementById('t-btn-avg');
        if(avgBtn) avgBtn.classList.add('active');
    } else {
        const plotBtn = document.getElementById('t-btn-' + plotNum);
        if(plotBtn) plotBtn.classList.add('active');
    }
    
    renderAnalytics(); 
}
function renderAnalytics() {
    const db = JSON.parse(localStorage.getItem('sagip_final_db')) || [];
    if (!db.length) return;

    const latest = db[db.length - 1];
    let displayH, displayD, displayW;

    // --- 1. LOGIC FOR PER PLOT VS AVERAGE ---
    if (activePlotIndex === 'avg') {
        displayH = parseFloat(latest.h);
        displayD = parseFloat(latest.d);
        displayW = parseFloat(latest.wind);
    } else {
        // Variation per plot simulator (1 = -4, 2 = 0, 3 = +4)
        const offset = (activePlotIndex === 1) ? -4 : (activePlotIndex === 3 ? 4 : 0);
        displayH = (parseFloat(latest.h) + offset).toFixed(1);
        displayD = (parseFloat(latest.d) + (offset * 0.02)).toFixed(2);
        displayW = parseFloat(latest.wind); // Wind is constant for the whole cycle
    }

    if (activePlotIndex === 'avg') {
    displayW = parseFloat(latest.wind); // Kunin ang average wind sa record
} else {
    // Magdagdag ng kaunting "noise" o variation sa wind per plot (±0.5 m/s)
    const windVariation = (Math.random() * 1) - 0.5;
    displayW = (parseFloat(latest.wind) + windVariation).toFixed(1);
}

    // --- 2. UPDATE TOP STAT CARDS ---
    document.getElementById('ana-h').innerText = displayH + " cm";
    document.getElementById('ana-d').innerText = displayD;

    // --- 3. WIND SPEED INDICATOR LOGIC (Corrected Reference) ---
    const windDisplay = document.getElementById('ana-w');
    if (windDisplay) {
        let windStatus = "";
        let windColor = "";

        if (displayW > 11) {
            windStatus = "🚨 CRITICAL";
            windColor = "#b91c1c";
        } else if (displayW >= 7) {
            windStatus = "🔴 HIGH";
            windColor = "#ef4444";
        } else if (displayW >= 2.8) {
            windStatus = "🟡 MODERATE";
            windColor = "#b45309";
        } else {
            windStatus = "🟢 LOW";
            windColor = "#15803d";
        }

        windDisplay.style.color = windColor;
        windDisplay.innerHTML = `${displayW} <small>m/s</small> <br> <span style="font-size:0.65rem; font-weight:bold;">${windStatus}</span>`;
    }

    // --- 4. CHART: HEIGHT VS OPTIMAL ---
    const vInfo = varietyDatabase[latest.variety] || { benchmarkH: 100 };
    const ctx1 = document.getElementById('heightComparisonChart').getContext('2d');
    
    if (window.chart1) window.chart1.destroy();
    window.chart1 = new Chart(ctx1, {
        type: 'bar',
        data: {
            labels: [activePlotIndex === 'avg' ? 'Field Average' : 'Plot ' + activePlotIndex, 'Optimal Benchmark'],
            datasets: [{
                label: 'Height (cm)',
                data: [displayH, vInfo.benchmarkH],
                backgroundColor: [displayH > (vInfo.benchmarkH + 10) ? '#ef4444' : '#22c55e', '#1e293b'],
                borderRadius: 8
            }]
        },
        options: { 
            responsive: true, 
            maintainAspectRatio: false,
            plugins: { legend: { display: false } } 
        }
    });

    // --- 5. INTENSE NDVI VISUAL CALL ---
    // Siguraduhin na ang input ay normalized float
    renderNDVIVisual(parseFloat(displayD));

  // E. AUTOMATED INSIGHT LOGIC
    const insightBox = document.getElementById('analysis-text');
    const insightText = document.getElementById('insight-brief');
    
    let densityMsg = "";
    let riskLevel = "LOW";
    let advice = "";

    // Density Assessment (NDVI)
    if (displayD > 0.75) {
        densityMsg = "<b>DENSE (Siksik):</b> Masyadong malago ang dahon. Delikado sa 'wind sail' effect.";
    } else if (displayD >= 0.45) {
        densityMsg = "<b>OPTIMAL (Sakto):</b> Maayos ang spacing. Nakakadaloy ang hangin sa pagitan ng puno.";
    } else {
        densityMsg = "<b>SPARSE (Watak-watak):</b> Kakaunti ang laman ng field. Ligtas sa lodging pero mababa ang yield.";
    }

    // Risk Calculation
    if (displayW > 10 && displayH > vInfo.benchmarkH) {
        riskLevel = "CRITICAL";
        insightBox.style.borderLeftColor = "#b91c1c";
        advice = `🚨 <b>DANGER:</b> Matangkad ang palay at malakas ang hangin. High probability of lodging within 24hrs.`;
    } else if (displayD > 0.75 && displayW > 6) {
        riskLevel = "HIGH";
        insightBox.style.borderLeftColor = "#ef4444";
        advice = `🟠 <b>CAUTION:</b> Dahil siksik ang tanim, hihigupin nito ang hangin na parang layag. Standby for field support.`;
    } else {
        riskLevel = "STABLE";
        insightBox.style.borderLeftColor = "#22c55e";
        advice = `✅ <b>SAFE:</b> Ang structure ng ${latest.variety} ay sapat para kayanin ang kasalukuyang wind load.`;
    }

    if(insightText) {
        const viewMode = activePlotIndex === 'avg' ? "FIELD AVERAGE" : `PLOT ${activePlotIndex}`;
        insightText.innerHTML = `
            <div style="font-size: 0.9rem;">
                <span style="letter-spacing:1px; font-weight:bold; color:#64748b;">[${viewMode}]</span><br>
                ${densityMsg}<br>
                <span style="color:#1e293b;"><b>Recommendation:</b> ${advice}</span>
            </div>
        `;
    }
}
// --- 5. INTENSE NDVI VISUAL CALL ---
function renderNDVIVisual(avgNDVI) {
    const canvas = document.getElementById('analyticsNDVICanvas');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Clear at itakda ang deep soil background
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#1a0f0f"; // Dark soil/putik background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dynamic parameters base sa NDVI value
    let noiseFactor, particleSize, opacityBoost, plantDensity;
    let baseColor, noiseColor;

    // BAGONG LOGIC PARA SA LODGING RISK DENSITY (Organic Top View):
    if (avgNDVI > 0.75) {
        // GREEN: Masyadong makapal (High Risk for Lodging)
        noiseFactor = 0.9;     // Mataas na noise, siksik na siksik
        particleSize = 6;      // Maraming maliliit na dahon
        opacityBoost = 0.8;
        plantDensity = 1.0;     // Siksik na siksik na puno
        baseColor = [34, 197, 94]; // Green (#22c55e)
        noiseColor = `rgba(34, 197, 94, 0.4)`;
    } else if (avgNDVI >= 0.45 && avgNDVI <= 0.75) {
        // YELLOW: Optimal / Proper Spacing
        noiseFactor = 0.5;     // Katamtamang noise, maayos ang agwat
        particleSize = 8;      // Balanseng populasyon ng dahon
        opacityBoost = 0.6;
        plantDensity = 0.7;     // Balanseng puno
        baseColor = [234, 179, 8]; // Yellow (#eab308)
        noiseColor = `rgba(234, 179, 8, 0.2)`;
    } else {
        // RED: Masyadong watak-watak / Low Density
        noiseFactor = 0.1;     // Mababang noise, kakaunting dahon
        particleSize = 10;     // Kakaunting malalaking dahon
        opacityBoost = 0.4;
        plantDensity = 0.4;     // Kakaunting puno
        baseColor = [239, 68, 68]; // Red (#ef4444)
        noiseColor = `rgba(239, 68, 68, 0.1)`;
    }

    // 1. Draw Glow Layer (Para sa "density heat" feel)
    ctx.fillStyle = noiseColor;
    ctx.beginPath();
    ctx.arc(canvas.width / 2, canvas.height / 2, canvas.height * 0.8, 0, Math.PI * 2);
    ctx.fill();

    // 2. Procedural Noise Generation (Organic Field Structure)
    const noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = canvas.width;
    noiseCanvas.height = canvas.height;
    const noiseCtx = noiseCanvas.getContext('2d');

    const imageData = noiseCtx.getImageData(0, 0, noiseCanvas.width, noiseCanvas.height);
    const data = imageData.data;

    let seed = 42; 

    for (let i = 0; i < data.length; i += 4) {
        seed = (seed * 9301 + 49297) % 233280;
        const noiseValue = (seed / 233280);

        if (noiseValue < noiseFactor) {
            data[i] = baseColor[0] + (255 - baseColor[0]) * Math.random() * 0.4;
            data[i + 1] = baseColor[1] + (255 - baseColor[1]) * Math.random() * 0.4;
            data[i + 2] = baseColor[2] + (255 - baseColor[2]) * Math.random() * 0.4;
            data[i + 3] = (opacityBoost + Math.random() * 0.2) * 255;
        } else {
            data[i + 3] = 0; // Transparent
        }
    }

    noiseCtx.putImageData(imageData, 0, 0);

    // 3. Draw Organic Field (Noise-based)
    ctx.globalCompositeOperation = "lighter"; 
    ctx.drawImage(noiseCanvas, 0, 0);

    // 4. Procedural Plant Generation (Top View ng 4 na Puno na may Noise)
    const plantPositions = [
        { x: canvas.width * 0.25, y: canvas.height * 0.25 },
        { x: canvas.width * 0.75, y: canvas.height * 0.25 },
        { x: canvas.width * 0.25, y: canvas.height * 0.75 },
        { x: canvas.width * 0.75, y: canvas.height * 0.75 },
    ];

    plantPositions.forEach(pos => {
        const x = pos.x;
        const y = pos.y;

        // Realistic variation ng halaman (top view)
        const plantRadius = 25 * plantDensity + (Math.random() * 5); // Lapad ng puno

        const colorVariation = Math.random() * 0.4;
        const finalColor = `rgba(${baseColor[0] + (255 - baseColor[0]) * colorVariation}, 
                                 ${baseColor[1] + (255 - baseColor[1]) * colorVariation}, 
                                 ${baseColor[2] + (255 - baseColor[2]) * colorVariation}, 
                                 ${opacityBoost + Math.random() * 0.2})`;

        // Gumuhit ng isang "stem/leaf cluster" (top view na may noise)
        for (let i = 0; i < 20 * plantDensity; i++) {
            const angle = Math.random() * Math.PI * 2;
            const leafLength = plantRadius + (Math.random() * 10);
            const leafWidth = 2 + (Math.random() * 2);
            ctx.beginPath();
            ctx.ellipse(x, y, leafWidth, leafLength, angle, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    
    // Ibalik sa normal blending para sa susunod na drawing
    ctx.globalCompositeOperation = "source-over";
}

// --- 6. MACHINE MODAL & AUTOMATION ---
function openMachinePage() {
    if (testCounter > 3) {
        alert("All 3 tests completed. You can now save the record.");
        return;
    }
    const modal = document.getElementById('machine-page');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('test-indicator').innerText = `TEST ${testCounter} OF 3`;
        document.getElementById('machine-title').innerText = `Plot Scan #${testCounter}`;
    }
}

function closeMachinePage() {
    const modal = document.getElementById('machine-page');
    if (modal) modal.style.display = 'none';
}

function runAutomation() {
    const status = document.getElementById('machine-status');
    const bar = document.getElementById('progress-bar');
    const container = document.getElementById('progress-container');
    const btn = document.getElementById('start-scan-btn');
    const canvas = document.getElementById('scanCanvas');
    const ctx = canvas.getContext('2d');

    btn.style.display = 'none';
    container.style.display = 'block';
    
    const stages = [
        { name: "Connecting with machine...", duration: 5 },
        { name: "Actuator extending...", duration: 60 },
        { name: "Conveyor processing...", duration: 15 },
        { name: "Actuator retracting...", duration: 60 },
        { name: "Initializing sensors...", duration: 5 }
    ];

    const totalTime = stages.reduce((a, b) => a + b.duration, 0); // 145 seconds total
    let elapsedSeconds = 0;
    let currentStageIndex = 0;
    let stageTimer = 0;

    const interval = setInterval(() => {
        elapsedSeconds++;
        stageTimer++;

        // Update Progress Bar (%)
        const progressPercent = (elapsedSeconds / totalTime) * 100;
        bar.style.width = progressPercent + "%";

        // Check kung tapos na ang current stage at lilipat sa susunod
        if (stageTimer > stages[currentStageIndex].duration) {
            currentStageIndex++;
            stageTimer = 1; // reset timer para sa susunod na stage
        }

        // Display current stage name sa UI
        if (currentStageIndex < stages.length) {
            status.innerHTML = `🛰️ <b>${stages[currentStageIndex].name}</b><br>
                                <small>Time: ${stageTimer}s / ${stages[currentStageIndex].duration}s</small>`;
        }

        // Animation Effect sa Canvas
        ctx.fillStyle = "#2563eb";
        ctx.beginPath();
        ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, 2, 0, Math.PI * 2);
        ctx.fill();

        // KAPAG TAPOS NA ANG LAHAT (145 seconds)
        if (elapsedSeconds >= totalTime) {
            clearInterval(interval);
            
            // Generate Realistic Values
            const hVal = (80 + Math.random() * 25).toFixed(1);
            const dVal = (0.4 + Math.random() * 0.4).toFixed(2);
            const wVal = (3 + Math.random() * 8).toFixed(1);

            // Auto-fill form inputs
            if(document.getElementById(`h${testCounter}`)) document.getElementById(`h${testCounter}`).value = hVal;
            if(document.getElementById(`d${testCounter}`)) document.getElementById(`d${testCounter}`).value = dVal;
            if(document.getElementById(`w${testCounter}`)) document.getElementById(`w${testCounter}`).value = wVal;

            status.innerHTML = `✅ <b>PLOT ${testCounter} SCAN COMPLETE!</b>`;
            
            setTimeout(() => {
                testCounter++;
                closeMachinePage();
                
                // Reset UI for next test
                btn.style.display = 'inline-block';
                container.style.display = 'none';
                bar.style.width = "0%";
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Calculate Average Wind if done with 3 tests
                if(testCounter > 3) {
                    const w1 = parseFloat(document.getElementById('w1').value) || 0;
                    const w2 = parseFloat(document.getElementById('w2').value) || 0;
                    const w3 = parseFloat(document.getElementById('w3').value) || 0;
                    document.getElementById('f-wind-avg').value = ((w1 + w2 + w3) / 3).toFixed(1);
                    testCounter = 1;
                    alert("✅ Triple Plot Scan Successful!");
                }
            }, 1500);
        }
    }, 1000); // Tumatakbo bawat 1 segundo
}
// --- 7. DATABASE & UTILS ---
document.getElementById('fis-form').onsubmit = function(e) {
    e.preventDefault();
    const h1 = parseFloat(document.getElementById('h1').value) || 0;
    const h2 = parseFloat(document.getElementById('h2').value) || 0;
    const h3 = parseFloat(document.getElementById('h3').value) || 0;
    const d1 = parseFloat(document.getElementById('d1').value) || 0;
    const d2 = parseFloat(document.getElementById('d2').value) || 0;
    const d3 = parseFloat(document.getElementById('d3').value) || 0;

    const avgH = (h1 + h2 + h3) / 3;
    const avgD = (d1 + d2 + d3) / 3;

    const entry = {
        variety: document.getElementById('variety').value,
        stage: document.getElementById('veg_stage').value,
        h: avgH.toFixed(1),
        d: avgD.toFixed(1),
        wind: currentWind,
        clima: selClima,
        elev: selElev,
        officer: document.getElementById('fname').value + " " + document.getElementById('lname').value,
        date: new Date().toLocaleDateString()
    };

    
    const db = JSON.parse(localStorage.getItem('sagip_final_db')) || [];
    db.push(entry);
    localStorage.setItem('sagip_final_db', JSON.stringify(db));
    
    alert("Field Record Saved!");
    this.reset();
    testCounter = 1; 
    showView('dashboard');
};

function loadRecords() {
    const db = JSON.parse(localStorage.getItem('sagip_final_db')) || [];
    const body = document.getElementById('rec-body');
    if(!body) return;
    body.innerHTML = db.slice().reverse().map((d, i) => `
        <tr>
            <td><input type="checkbox"></td>
            <td><b>${d.date}</b></td>
            <td>${d.variety}</td>
            <td>${d.h}cm</td>
            <td>${d.d}</td>
            <td>${d.officer}</td>
            <td style="text-align:right;"><button onclick="deleteRecord(${db.length-1-i})">🗑️</button></td>
        </tr>
    `).join('');
}

function deleteRecord(idx) {
    if(!confirm("Delete this record?")) return;
    let db = JSON.parse(localStorage.getItem('sagip_final_db'));
    db.splice(idx, 1);
    localStorage.setItem('sagip_final_db', JSON.stringify(db));
    loadRecords();
}

function updateDashboard() {
    const db = JSON.parse(localStorage.getItem('sagip_final_db')) || [];
    if (db.length === 0) return;

    const latest = db[db.length - 1];
    document.getElementById('dash-height').innerHTML = `${latest.h}<small>cm</small>`;
    document.getElementById('dash-density').innerText = latest.d;
    document.getElementById('dash-variety').innerText = latest.variety;
    
    const windDisp = document.getElementById('wind-speed');
    if(windDisp) windDisp.innerText = latest.wind + " m/s";

    const risk = calculateRisk(latest);
    const badge = document.getElementById('risk-badge');
    badge.innerText = risk.level;
    badge.style.background = risk.color;
    document.getElementById('dash-risk-desc').innerText = risk.desc;
}

// --- INIT ---
window.onload = () => {
    fetchWind();
    updateDashboard();
};