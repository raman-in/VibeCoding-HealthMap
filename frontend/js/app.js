// =====================================================
// HealthMap Dashboard — App Logic & Navigation
// =====================================================

// ── State ─────────────────────────────────────────
const state = {
    activeUser: null, // Will be set by backend ID
    activePage: 'dashboard',
    users: [], // Real users loaded from backend
    chartInstances: {},
};

// ── Sample Data (now state.data) ────────────────────────────────────
// These will be populated from the backend
let sampleParams = [];
let trendData = { labels: [] };
let insightsData = [];

let reportHistory = []; // Now loaded dynamically from backend

// ── Navigation ─────────────────────────────────────
function navigate(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const pageEl = document.getElementById('page-' + page);
    if (pageEl) pageEl.classList.add('active');
    const navEl = document.querySelector(`[data-page="${page}"]`);
    if (navEl) navEl.classList.add('active');
    state.activePage = page;
    // Render page-specific content
    const renderers = {
        dashboard: fetchAndRenderDashboard,
        users: renderUsers,
        analysis: renderAnalysis,
        trends: renderTrends,
        history: renderHistory,
        upload: renderUploadPage,
    };
    if (renderers[page]) renderers[page]();
}

function renderUserSelector() {
    const sel = document.getElementById('user-selector');
    if (!sel) return;
    sel.innerHTML = state.users.map(u =>
        `<option value="${u.id}" ${u.id === state.activeUser ? 'selected' : ''}>${u.name}</option>`
    ).join('');
}

function switchUser(id) {
    state.activeUser = parseInt(id);
    // Clear local analytics state to prevent data bleed when switching users
    trendData = { labels: [] };
    sampleParams = [];
    reportHistory = [];

    renderUserSelector();
    renderSidebarUser();

    // Always go to dashboard to force a fresh data pull
    navigate('dashboard');
}

function renderSidebarUser() {
    const u = state.users.find(x => x.id === state.activeUser);
    const el = document.getElementById('sidebar-user');
    if (!el) return;
    if (!u) { el.innerHTML = ''; return; }

    const { score } = calculateHealthScore();
    const scoreText = score === '-' ? '--' : score;

    el.innerHTML = `
    <div class="avatar" style="background:${u.color};width:36px;height:36px;font-size:0.85rem;margin-bottom:10px">${u.initials}</div>
    <div class="user-details">
      <div style="font-size:0.78rem;font-weight:600;color:var(--text-primary)">${u.name.split(' ')[0]}</div>
      <div style="font-size:0.7rem;color:var(--text-secondary)">${u.age}y · ${u.gender}</div>
      <div style="margin-top:6px;font-size:0.68rem;color:var(--accent)">Health Score: ${scoreText}</div>
    </div>
  `;
}

function calculateHealthScore() {
    // Normal count tracking
    const abnormal = sampleParams.filter(p => p.isAbnormal);

    const trackedCount = sampleParams.length;
    const abnormalCount = abnormal.length;
    let score = trackedCount > 0 ? Math.round(100 - ((abnormalCount / trackedCount) * 100)) : 0;

    if (score < 0) score = 0;
    if (trackedCount === 0) score = '-';

    return { score, abnormalCount, trackedCount };
}

// ── Dashboard Data Fetching ─────────────────────────
async function fetchUserParameters() {
    if (state.activeUser === null) return;
    try {
        const res = await fetch(`http://127.0.0.1:8000/api/v1/parameters/user/${state.activeUser}`);
        if (res.ok) {
            const data = await res.json();

            // RESET global data to avoid mixing users or old report runs
            trendData = { labels: [] };
            sampleParams = [];

            // 1. Map all parameters by report
            const reports = {}; // { id: { date, params: { name: val } } }
            const allParamNames = new Set();
            const paramMetadata = {}; // { name: { refMin, refMax, unit } }

            data.forEach(p => {
                if (!reports[p.report_id]) {
                    reports[p.report_id] = { date: p.report_date, values: {}, abnormalities: {} };
                }
                reports[p.report_id].values[p.canonical_name] = p.value;
                reports[p.report_id].abnormalities[p.canonical_name] = p.is_abnormal;

                allParamNames.add(p.canonical_name);
                // Always take latest metadata
                paramMetadata[p.canonical_name] = {
                    refMin: p.ref_min,
                    refMax: p.ref_max,
                    unit: p.unit,
                    isLatestAbnormal: p.is_abnormal // We'll overwrite with latest below
                };
            });

            // 2. Sort Report IDs by Date then ID
            const sortedReportIds = Object.keys(reports).sort((a, b) => {
                const dateCompare = new Date(reports[a].date) - new Date(reports[b].date);
                return dateCompare !== 0 ? dateCompare : parseInt(a) - parseInt(b);
            });

            // 3. Generate master labels and series
            // We'll use the date as the label, but Chart.js will show one label per entry in labels[]
            trendData.labels = sortedReportIds.map(id => reports[id].date);

            allParamNames.forEach(name => {
                trendData[name] = {
                    ...paramMetadata[name],
                    data: sortedReportIds.map(id => reports[id].values[name] !== undefined ? reports[id].values[name] : null)
                };
            });


            // Build analysis list
            sampleParams = Object.keys(trendData).filter(k => k !== 'labels').map(k => {
                const param = trendData[k];
                let latestVal = null;
                for (let i = param.data.length - 1; i >= 0; i--) {
                    if (param.data[i] !== null) { latestVal = param.data[i]; break; }
                }
                return {
                    name: k,
                    value: latestVal,
                    unit: param.unit,
                    refMin: param.refMin,
                    refMax: param.refMax,
                    isAbnormal: reports[sortedReportIds[sortedReportIds.length - 1]].abnormalities[k] || false,
                    spark: param.data.filter(v => v !== null)
                };
            }).filter(p => p.value !== null);

        }
    } catch (e) {
        console.error("Failed to fetch parameters", e);
    }
}

async function fetchAndRenderDashboard() {
    if (state.activeUser === null) {
        document.getElementById('dash-greeting').textContent = `Hello! Please add a user.`;
        return;
    }

    // Fetch fresh data for graphs
    await fetchUserParameters();
    renderSidebarUser(); // Ensure sidebar score is in sync with fetched params
    renderDashboard();
    renderWatchlist();
    fetchAndRenderInsights();
}

async function fetchAndRenderInsights() {
    const container = document.getElementById('insights-container');
    if (!container) return;

    if (state.activeUser === null) {
        container.innerHTML = '<div class="insight-card">No user selected.</div>';
        return;
    }

    try {
        const res = await fetch(`http://127.0.0.1:8000/api/v1/insights/user/${state.activeUser}`);
        if (res.ok) {
            const insights = await res.json();
            if (insights.length === 0) {
                container.innerHTML = '<div class="insight-card"><div style="font-size:0.8rem;color:var(--text-secondary)">No insights generated yet. Upload more reports to see patterns.</div></div>';
                return;
            }
            container.innerHTML = insights.map(ins => `
                <div class="insight-card" style="border-left: 3px solid var(--${ins.severity === 'red' ? 'red' : ins.severity === 'amber' ? 'amber' : 'green'})">
                    <div style="font-weight:600;font-size:0.875rem;margin-bottom:4px">${ins.title}</div>
                    <div style="font-size:0.8rem;color:var(--text-secondary)">${ins.description}</div>
                </div>
            `).join('');
        }
    } catch (e) {
        console.error("Failed to fetch insights", e);
    }
}

// ── Dashboard Page ─────────────────────────────────
function renderDashboard() {
    const u = state.users.find(x => x.id === state.activeUser);
    if (!u) return;

    const { score, abnormalCount, trackedCount } = calculateHealthScore();

    // Stat cards
    const scoreVal = score === '-' ? 0 : score;
    const scoreCol = scoreVal >= 70 ? 'green' : scoreVal >= 40 ? 'amber' : 'red';
    const scoreLabel = score === '-' ? 'N/A' : (scoreVal >= 70 ? 'Healthy' : scoreVal >= 40 ? 'Fair' : 'Poor');
    const scoreEmoji = score === '-' ? '⚪' : (scoreVal >= 70 ? '🟢' : scoreVal >= 40 ? '🟡' : '🔴');

    const scoreCard = document.getElementById('stat-score-card');
    const scoreBadge = document.getElementById('stat-score-badge');
    const scoreNum = document.getElementById('stat-score');

    if (scoreCard) {
        scoreCard.className = `glass stat-card stat-${scoreCol}`;
    }
    if (scoreBadge) {
        scoreBadge.className = `badge badge-${scoreCol}`;
        scoreBadge.textContent = `${scoreEmoji} ${scoreLabel}`;
    }
    if (scoreNum) {
        scoreNum.style.color = `var(--${scoreCol})`;
        scoreNum.textContent = score;
    }

    document.getElementById('stat-reports').textContent = u.reports;
    document.getElementById('stat-abnormal').textContent = abnormalCount;
    document.getElementById('stat-tracked').textContent = trackedCount;
    document.getElementById('dash-greeting').textContent = `Hello, ${u.name.split(' ')[0]} 👋`;

    // Gauge
    destroyChart('gauge');
    if (score !== '-') state.chartInstances['gauge'] = createGaugeChart('gaugeChart', score);

    // Dynamic Alerts
    const alertContainer = document.getElementById('alerts-container');
    if (alertContainer) {
        if (abnormalCount === 0) {
            alertContainer.innerHTML = `
                <div class="alert-item alert-green" style="margin-top:10px">
                    <i data-lucide="check-circle" width="16" height="16" style="color:var(--green);flex-shrink:0;"></i>
                    <div style="font-size:0.83rem;font-weight:600">All tracked parameters are within normal range.</div>
                </div>
            `;
        } else {
            // Filter only abnormal for the latest values
            const latestAbnormals = sampleParams.filter(p => p.refMin !== null && p.refMax !== null && (p.value < p.refMin || p.value > p.refMax));
            alertContainer.innerHTML = latestAbnormals.map(p => {
                const isHigh = p.value > p.refMax;
                return `
                    <div class="alert-item alert-red" style="margin-top:10px">
                        <i data-lucide="alert-circle" width="16" height="16" style="color:var(--red);flex-shrink:0;margin-top:2px"></i>
                        <div>
                            <div style="font-size:0.83rem;font-weight:600">${p.name} is ${isHigh ? 'High' : 'Low'} — ${p.value} ${p.unit || ''}</div>
                            <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:2px">Reference range: ${p.refMin} - ${p.refMax}. Consult a physician if persistent.</div>
                        </div>
                    </div>
                `;
            }).join('');
        }
        lucide.createIcons();
    }

    // Radar Data grouping (Dynamic)
    const catMap = { 'Metabolic': 0, 'Lipid': 0, 'Thyroid': 0, 'Kidney': 0, 'Liver': 0, 'Blood': 0 };
    const catTotal = { 'Metabolic': 0, 'Lipid': 0, 'Thyroid': 0, 'Kidney': 0, 'Liver': 0, 'Blood': 0 };

    sampleParams.forEach(p => {
        let cat = 'Blood';
        const n = p.name.toLowerCase();
        if (n.includes('sugar') || n.includes('glucose') || n.includes('hba1c')) cat = 'Metabolic';
        else if (n.includes('cholesterol') || n.includes('ldl') || n.includes('trig')) cat = 'Lipid';
        else if (n.includes('tsh') || n.includes('thyroxine') || n.includes('t3') || n.includes('t4')) cat = 'Thyroid';
        else if (n.includes('creatinine') || n.includes('urea') || n.includes('egfr')) cat = 'Kidney';
        else if (n.includes('sgot') || n.includes('sgpt') || n.includes('bilirubin')) cat = 'Liver';

        catTotal[cat]++;
        if (p.refMin !== null && p.refMax !== null && p.value >= p.refMin && p.value <= p.refMax) {
            catMap[cat]++;
        }
    });

    const radarCats = Object.keys(catMap);
    const radarData = radarCats.map(c => catTotal[c] > 0 ? Math.round((catMap[c] / catTotal[c]) * 100) : 0);

    destroyChart('radar');
    state.chartInstances['radar'] = createRadarChart('radarChart', radarCats, radarData);

    // Abnormal table with sparklines
    const tbody = document.getElementById('abnormal-tbody');
    if (!tbody) return;

    if (abnormal.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-secondary);padding:20px;">No recent abnormal parameters detected! 🎉</td></tr>`;
        return;
    }

    tbody.innerHTML = abnormal.slice(0, 5).map((p, i) => {
        const isHigh = p.value > p.refMax;
        const badge = isHigh ? '<span class="badge badge-red">▲ High</span>' : '<span class="badge badge-red">▼ Low</span>';
        const diff = isHigh ? '+' + (p.value - p.refMax).toFixed(1) : '-' + (p.refMin - p.value).toFixed(1);
        return `
      <tr>
        <td><span style="font-weight:600">${p.name}</span></td>
        <td class="value-cell" style="color:var(--red)">${p.value} <small style="color:var(--text-muted)">${p.unit || ''}</small></td>
        <td class="value-cell" style="color:var(--text-secondary)">${p.refMin}–${p.refMax}</td>
        <td><canvas id="spark-dash-${i}" width="80" height="30"></canvas></td>
        <td>${badge} <small style="color:var(--text-muted);margin-left:4px">${diff}</small></td>
      </tr>
    `;
    }).join('');

    // Draw sparklines after DOM update
    setTimeout(() => {
        abnormal.slice(0, 5).forEach((p, i) => {
            destroyChart('spark-dash-' + i);
            state.chartInstances['spark-dash-' + i] = createSparkline('spark-dash-' + i, p.spark);
        });
    }, 50);
}

// ── Users Page ─────────────────────────────────────
function renderUsers() {
    const grid = document.getElementById('users-grid');
    if (!grid) return;
    if (state.users.length === 0) {
        grid.innerHTML = `<div style="color:var(--text-secondary)">No users found. Please add a user first.</div>`;
        return;
    }
    grid.innerHTML = state.users.map(u => `
    <div class="glass user-card ${u.id === state.activeUser ? 'selected' : ''}" onclick="switchUser(${u.id})">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
        <div class="avatar" style="background:${u.color}">${u.initials}</div>
        <div>
          <div style="font-weight:700">${u.name}</div>
          <div style="font-size:0.8rem;color:var(--text-secondary)">${u.age}y · ${u.gender}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:0.8rem;color:var(--text-secondary)">${u.reports} reports</span>
        <div style="display:flex;gap:8px">
          <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();editUser(${u.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="event.stopPropagation();deleteUser(${u.id})">Delete</button>
        </div>
      </div>
    </div>
  `).join('');
}

// ── Analysis Page ──────────────────────────────────
async function renderAnalysis() {
    // Ensure we have current parameters
    await fetchUserParameters();
    renderAnalysisTable('all');
    fetchAndRenderInsights();
}

function renderAnalysisTable(filter) {
    const tbody = document.getElementById('analysis-tbody');
    if (!tbody) return;
    document.querySelectorAll('#analysis-pills .pill').forEach(p => p.classList.remove('active'));
    const activePill = document.querySelector(`#analysis-pills [data-filter="${filter}"]`);
    if (activePill) activePill.classList.add('active');

    let rows = sampleParams;
    if (filter === 'abnormal') rows = sampleParams.filter(p => p.refMin !== null && (p.value < p.refMin || p.value > p.refMax));
    if (filter === 'normal') rows = sampleParams.filter(p => p.refMin === null || (p.value >= p.refMin && p.value <= p.refMax));

    if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--text-secondary)">No parameters found. Please upload a report with extracted parameters.</td></tr>`;
        return;
    }

    tbody.innerHTML = rows.map((p, i) => {
        const hasRef = p.refMin !== null && p.refMax !== null;
        const isNorm = hasRef ? (p.value >= p.refMin && p.value <= p.refMax) : true;
        const isHigh = hasRef ? p.value > p.refMax : false;

        let badge = '<span class="badge badge-green">🟢 Normal</span>';
        let delta = '';
        if (hasRef && !isNorm) {
            badge = isHigh ? '<span class="badge badge-red pulse-red">🔴 High</span>' : '<span class="badge badge-red pulse-red">🔴 Low</span>';
            delta = isHigh ? `<span class="trend-up">▲ +${(p.value - p.refMax).toFixed(1)}</span>` : `<span class="trend-down">▼ -${(p.refMin - p.value).toFixed(1)}</span>`;
        } else if (!hasRef) {
            badge = '<span class="badge" style="background:rgba(255,255,255,0.05)">⚪ Unrated</span>';
        }

        return `
      <tr>
        <td style="font-weight:600">${p.name}</td>
        <td class="value-cell" style="color:${isNorm ? 'var(--green)' : 'var(--red)'}">${p.value}</td>
        <td class="value-cell" style="color:var(--text-secondary)">${hasRef ? p.refMin + '–' + p.refMax : 'N/A'}</td>
        <td style="color:var(--text-secondary)">${p.unit || ''}</td>
        <td><canvas id="spark-an-${i}" width="80" height="28"></canvas></td>
        <td>${badge} ${delta}</td>
      </tr>
    `;
    }).join('');

    setTimeout(() => {
        rows.forEach((p, i) => {
            destroyChart('spark-an-' + i);
            state.chartInstances['spark-an-' + i] = createSparkline('spark-an-' + i, p.spark);
        });
    }, 50);
}

// ── Trends Page ────────────────────────────────────
async function renderTrends(param) {
    await fetchUserParameters();

    // Get unique params to populate the select and pills
    const allParams = Object.keys(trendData).filter(k => k !== 'labels');

    // Rebuild pills
    const pillContainer = document.getElementById('param-pills');
    if (pillContainer) {
        pillContainer.innerHTML = allParams.map(k => `<div class="pill" data-param="${k}">${k}</div>`).join('');
        // Re-attach listeners
        document.querySelectorAll('#param-pills .pill').forEach(p => {
            p.addEventListener('click', () => renderTrends(p.dataset.param));
        });
    }

    param = param || (allParams.length > 0 ? allParams[0] : null);

    const select = document.getElementById('trend-param-select');
    if (select) {
        select.innerHTML = allParams.map(k => `<option value="${k}">${k}</option>`).join('');
        if (param && allParams.includes(param)) {
            select.value = param;
        }
    }

    // Always render the watchlist first to sync the UI
    renderWatchlist(param);

    destroyChart('trendChart');

    if (!param) {
        document.getElementById('trend-chart-title').textContent = "No Data Uploaded Yet";
        state.chartInstances['trendChart'] = createTrendChart(
            'trendChart',
            ['No Data'],
            [{ label: 'Upload report to see trends', data: [null] }],
            0, 100
        );
        return;
    }

    document.getElementById('trend-chart-title').textContent = `${param} Trend`;

    // Update pill UI
    document.querySelectorAll('#param-pills .pill').forEach(p => {
        p.classList.toggle('active', p.dataset.param === param);
    });

    const td = trendData[param];
    if (!td || !td.data || td.data.length === 0 || td.data.every(v => v === null)) {
        document.getElementById('trend-chart-title').textContent = `${param} Trend (No Data Yet)`;
        state.chartInstances['trendChart'] = createTrendChart(
            'trendChart',
            ['No Data'],
            [{ label: param, data: [null] }],
            0, 100
        );
        return;
    }

    // Filter out dates where this param is null, so chart connects smoothly
    const filteredLabels = [];
    const filteredData = [];
    trendData.labels.forEach((label, i) => {
        if (td.data[i] !== null) {
            filteredLabels.push(label);
            filteredData.push(td.data[i]);
        }
    });

    if (filteredData.length > 0) {
        state.chartInstances['trendChart'] = createTrendChart(
            'trendChart',
            filteredLabels,
            [{ label: param, data: filteredData }],
            td.refMin, td.refMax
        );
    }
}

// ── Watchlist ──────────────────────────────────────
function renderWatchlist(activeParam) {
    const container = document.getElementById('watchlist-pills');
    if (!container) return;

    const u = state.users.find(x => x.id === state.activeUser);
    if (!u) return;

    let params = u.tracked_parameters || [];
    const coreDefaults = ['Fasting Sugar', 'HbA1c', 'Vitamin D', 'Vitamin B12', 'Total Cholesterol'];

    // Merge core defaults into the user's tracked list if not already there
    coreDefaults.forEach(def => {
        if (!params.some(p => p.toLowerCase() === def.toLowerCase())) {
            params.push(def);
        }
    });

    container.innerHTML = params.map(p => `
        <div class="pill ${p === activeParam ? 'active' : ''}" onclick="renderTrends('${p.replace(/'/g, "\\'")}')">${p}</div>
    `).join('') + `
        <div class="pill" style="border-style:dashed;color:var(--accent);cursor:pointer" onclick="addTrackedParameter()">+ Add parameter</div>
    `;
}

async function addTrackedParameter() {
    if (state.activeUser === null) return;
    const currentParams = state.users.find(x => x.id === state.activeUser)?.tracked_parameters || [];

    const newParam = prompt("Enter the exact name of the parameter to track:");
    if (!newParam || newParam.trim() === '') return;

    // Add to local array
    let updated = [...currentParams, newParam.trim()];

    // API Call to Update User Profile
    try {
        const u = state.users.find(x => x.id === state.activeUser);
        const res = await fetch(`http://127.0.0.1:8000/api/v1/users/${state.activeUser}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: u.name,
                age: u.age,
                gender: u.gender,
                tracked_parameters: updated
            })
        });

        if (res.ok) {
            u.tracked_parameters = updated; // Update local state directly to avoid full reload
            renderWatchlist(document.getElementById('trend-param-select')?.value);
        } else {
            alert("Failed to save parameter to cloud.");
        }
    } catch (e) {
        console.error(e);
        alert("Failed to connect to server.");
    }
}

// ── History Page ───────────────────────────────────
async function renderHistory() {
    const list = document.getElementById('history-list');
    if (!list) return;

    // Fetch reports for active user
    list.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-secondary)">Loading history...</div>`;

    if (state.activeUser === null) {
        list.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-secondary)">Please select or add a user first.</div>`;
        return;
    }

    try {
        const res = await fetch(`http://127.0.0.1:8000/api/v1/reports/${state.activeUser}`);
        if (res.ok) {
            const reports = await res.json();
            // Map backend data to frontend model
            reportHistory = reports.map(r => {
                const abnormalCount = r.parameters ? r.parameters.filter(p => p.is_abnormal).length : 0;
                let sev = 'green';
                if (abnormalCount > 2) sev = 'red';
                else if (abnormalCount > 0) sev = 'amber';

                return {
                    id: r.id,
                    date: new Date(r.report_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
                    sortDate: new Date(r.report_date),
                    lab: r.lab_name || 'General Clinic',
                    type: r.report_type || 'Diagnostic Report',
                    abnormal: abnormalCount,
                    severity: sev,
                    score: r.health_score,
                    file_path: r.file_path
                };
            });
        } else {
            reportHistory = [];
        }
    } catch (e) {
        console.error("Failed to load history", e);
        reportHistory = [];
    }

    if (reportHistory.length === 0) {
        list.innerHTML = `
        <div style="text-align:center;padding:40px 20px;">
            <i data-lucide="file-x-2" width="40" height="40" style="color:var(--text-muted);margin:0 auto 10px;"></i>
            <div style="color:var(--text-secondary);margin-bottom:14px">No reports found for this user.</div>
            <button class="btn btn-primary btn-sm" onclick="navigate('upload')">Upload First Report</button>
        </div>`;
        lucide.createIcons();
        return;
    }

    const byYear = {};
    // Sort descending by actual date object
    reportHistory.sort((a, b) => b.sortDate - a.sortDate);

    reportHistory.forEach(r => {
        const yr = r.sortDate.getFullYear();
        if (!byYear[yr]) byYear[yr] = [];
        byYear[yr].push(r);
    });

    list.innerHTML = Object.entries(byYear).sort((a, b) => b[0] - a[0]).map(([yr, rows]) => `
    <div style="margin-bottom:20px">
      <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);letter-spacing:0.1em;margin-bottom:10px">${yr}</div>
      ${rows.map(r => `
        <div class="timeline-item glass-sm" style="border-left:3px solid var(--${r.severity === 'red' ? 'red' : r.severity === 'amber' ? 'amber' : 'green'})">
          <div class="timeline-dot" style="background:var(--${r.severity === 'red' ? 'red' : r.severity === 'amber' ? 'amber' : 'green'})"></div>
          <div style="flex:1">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-weight:600;font-size:0.875rem">${r.date}</div>
                <div style="font-size:0.8rem;color:var(--text-secondary)">${r.lab} · ${r.type}</div>
              </div>
              <div style="display:flex;align-items:center;gap:10px">
                <span class="badge badge-${r.severity === 'green' ? 'green' : r.severity === 'amber' ? 'amber' : 'red'}">${r.abnormal} abnormal</span>
                <button class="btn btn-ghost btn-sm" onclick="deleteReport(${r.id})">
                    <i data-lucide="trash-2" width="14" height="14" style="color:var(--red)"></i>
                </button>
                <a href="http://127.0.0.1:8000/api/v1${r.file_path}" target="_blank" class="btn btn-ghost btn-sm">View</a>
              </div>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `).join('');

    // Re-init lucide icons for dynamically added trash buttons
    setTimeout(() => lucide.createIcons(), 50);
}

// Global delete report handler
async function deleteReport(reportId) {
    const user = state.users.find(u => u.id === state.activeUser);
    const userName = user ? user.name : "this user";
    if (!confirm(`Are you sure you want to permanently delete this report for ${userName}?`)) return;
    try {
        const res = await fetch(`http://127.0.0.1:8000/api/v1/reports/${reportId}`, { method: 'DELETE' });
        if (res.ok) {
            renderHistory(); // Reload history section
            loadUsers();     // Reload users to update report count in sidebar
        } else {
            alert("Failed to delete report on backend.");
        }
    } catch (e) {
        console.error(e);
        alert("Server error when deleting report.");
    }
}

async function clearAllReports() {
    if (state.activeUser === null) return;
    const user = state.users.find(u => u.id === state.activeUser);
    const userName = user ? user.name : "this user";

    if (!confirm(`Are you sure you want to permanently delete ALL reports for ${userName}? This cannot be undone.`)) return;

    try {
        const res = await fetch(`http://127.0.0.1:8000/api/v1/reports/user/${state.activeUser}`, { method: 'DELETE' });
        if (res.ok) {
            alert(`All reports for ${userName} have been deleted.`);
            renderHistory();
            loadUsers();
        } else {
            alert("Failed to clear reports on backend.");
        }
    } catch (e) {
        console.error(e);
        alert("Server error when clearing reports.");
    }
}

// ── Modal helpers ──────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function editUser(id) {
    const u = state.users.find(x => x.id === id);
    if (!u) return;
    document.getElementById('edit-name').value = u.name;
    document.getElementById('edit-age').value = u.age;
    document.getElementById('edit-gender').value = u.gender;
    document.getElementById('edit-user-id').value = id;
    openModal('modal-edit-user');
}
function saveUser() {
    // Basic local update since we don't have PUT endpoint yet, but updating state for now
    const id = parseInt(document.getElementById('edit-user-id').value);
    const u = state.users.find(x => x.id === id);
    if (u) {
        u.name = document.getElementById('edit-name').value;
        u.age = parseInt(document.getElementById('edit-age').value);
        u.gender = document.getElementById('edit-gender').value;
        u.initials = u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    }
    closeModal('modal-edit-user');
    renderUsers(); renderUserSelector(); renderSidebarUser();
}
async function addNewUser() {
    const name = document.getElementById('new-name').value.trim();
    const age = parseInt(document.getElementById('new-age').value) || 30;
    const gender = document.getElementById('new-gender').value;
    if (!name) return;

    try {
        const res = await fetch('http://127.0.0.1:8000/api/v1/users/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, age, gender })
        });
        if (res.ok) {
            await loadUsers(); // Refresh whole list from backend
        } else {
            alert("Failed to create user on backend");
        }
    } catch (e) {
        console.error(e);
        alert("Failed to connect to backend");
    }
    closeModal('modal-add-user');
}
async function deleteUser(id) {
    const u = state.users.find(x => x.id === id);
    if (!confirm(`Delete ${u.name} and all their reports from the database?`)) return;

    try {
        await fetch('http://127.0.0.1:8000/api/v1/users/' + id, { method: 'DELETE' });
        await loadUsers();
    } catch (e) {
        console.error(e);
        alert("Failed to delete user");
    }
}

// ── Upload Handlers ────────────────────────────────
function setupUploadZone() {
    const zone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const progressWrap = document.getElementById('upload-progress');
    const progressFill = document.getElementById('progress-fill');
    const progressText = document.getElementById('progress-text');
    const btnExtract = document.getElementById('btn-extract-analyze');
    const btnClear = document.getElementById('btn-clear-upload');

    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', e => {
        e.preventDefault(); zone.classList.remove('drag-over');
        handleFileSelect(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', () => handleFileSelect(fileInput.files[0]));

    function handleFileSelect(file) {
        if (!file) return;
        document.getElementById('upload-filename').textContent = file.name;
        // Do not start progress yet, wait for button click
        progressWrap.style.display = 'none';
        progressFill.style.width = '0%';
    }

    btnClear.addEventListener('click', () => {
        fileInput.value = '';
        document.getElementById('upload-filename').textContent = '';
        progressWrap.style.display = 'none';
        progressFill.style.width = '0%';
    });

    btnExtract.addEventListener('click', async () => {
        const file = fileInput.files[0];
        if (!file) {
            alert("Please select a file to upload first.");
            return;
        }

        const userId = document.getElementById('upload-user').value;
        const reportDate = document.getElementById('upload-date').value;
        const labName = document.getElementById('upload-lab').value;
        const reportType = document.getElementById('upload-type').value;

        if (!userId) {
            alert("Please select a user first.");
            return;
        }

        const formData = new FormData();
        formData.append("user_id", userId);
        if (reportDate) formData.append("report_date", reportDate);
        if (labName) formData.append("lab_name", labName);
        formData.append("report_type", reportType);
        formData.append("file", file);

        progressWrap.style.display = 'block';

        let pct = 0;
        const steps = ['Reading file...', 'Uploading...', 'Processing image...', 'Running OCR...', 'Normalizing parameters...', 'Detecting abnormalities...', 'Done!'];
        const interval = setInterval(() => {
            pct += Math.random() * 15 + 5;
            if (pct >= 90) pct = 90; // Hold at 90 until fetch returns
            progressFill.style.width = pct + '%';
            progressText.textContent = steps[Math.floor((pct / 100) * (steps.length - 1))] || 'Processing...';
        }, 350);

        try {
            // Using absolute URL to ensure it hits the FastAPI running on local port 8000
            const response = await fetch('http://127.0.0.1:8000/api/v1/reports/', {
                method: 'POST',
                body: formData
            });

            clearInterval(interval);
            progressFill.style.width = '100%';
            progressText.textContent = 'Done!';

            if (response.ok) {
                const data = await response.json();
                const user = state.users.find(u => u.id == userId);
                const userName = user ? user.name : "the user";

                console.log("Upload Success:", data);
                setTimeout(() => {
                    alert(`Report for ${userName} successfully extracted! Switching to History page.`);
                    fileInput.value = '';
                    document.getElementById('upload-filename').textContent = '';
                    progressWrap.style.display = 'none';
                    navigate('history');
                    loadUsers(); // Refresh sidebar report counts
                }, 800);
            } else {
                const errData = await response.json();
                console.error("Backend returned error:", errData);
                alert("Upload failed: " + JSON.stringify(errData.detail || errData));
                progressWrap.style.display = 'none';
            }
        } catch (error) {
            clearInterval(interval);
            console.error("Fetch Error:", error);
            alert("Failed to connect to the backend server. Is uvicorn running on port 8000?");
            progressWrap.style.display = 'none';
        }
    });
}

// ── Upload Page Rendering ──────────────────────────
function renderUploadPage() {
    const user = state.users.find(u => u.id === state.activeUser);
    if (!user) return;

    const select = document.getElementById('upload-user');
    if (select) {
        select.value = state.activeUser;
    }

    const note = document.getElementById('upload-sync-note');
    if (note) {
        note.innerHTML = `The report will be attached to the currently active user (<strong>${user.name}</strong>). To upload for a different user, please change the <strong>Active User</strong> at the top.`;
    }
}

// ── Utility ────────────────────────────────────────
function destroyChart(key) {
    if (state.chartInstances[key]) {
        state.chartInstances[key].destroy();
        delete state.chartInstances[key];
    }
}

// ── Backend Integration Data Load ────────────────────
async function loadUsers() {
    try {
        const res = await fetch('http://127.0.0.1:8000/api/v1/users/');
        if (res.ok) {
            const data = await res.json();
            const colors = ['#38BDF8', '#818CF8', '#F59E0B', '#22C55E', '#EF4444'];
            state.users = data.map((u, i) => ({
                id: u.id, // Real backend ID used in foreign keys!
                name: u.name,
                age: u.age,
                gender: u.gender,
                initials: u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
                color: colors[i % colors.length],
                reports: u.reports_count || 0,
                tracked_parameters: u.tracked_parameters || []
            }));

            if (state.users.length > 0) {
                // Default to first user if active is invalid
                if (!state.users.find(u => u.id === state.activeUser)) {
                    state.activeUser = state.users[0].id;
                }
            } else {
                state.activeUser = null;
            }

            renderUserSelector();
            renderSidebarUser();

            // If active page is users or history, re-render them to sync data
            if (state.activePage === 'users') renderUsers();
            if (state.activePage === 'history') renderHistory();

            // Always try to fetch parameters for active user to keep sidebar score fresh
            if (state.activeUser) {
                await fetchUserParameters();
                renderSidebarUser();
            }

            const uploadSel = document.getElementById('upload-user');
            if (uploadSel) {
                uploadSel.innerHTML = state.users.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
            }
        }
    } catch (e) {
        console.error("Failed to fetch users from API, is backend running?", e);
    }
}

// ── Init ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    // Load data first
    await loadUsers();

    // Nav click events
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
        el.addEventListener('click', () => navigate(el.dataset.page));
    });

    // User selector
    document.getElementById('user-selector').addEventListener('change', e => switchUser(e.target.value));

    // Trend param select
    document.getElementById('trend-param-select')?.addEventListener('change', e => renderTrends(e.target.value));

    // Analysis filter pills
    document.querySelectorAll('#analysis-pills .pill').forEach(p => {
        p.addEventListener('click', () => renderAnalysisTable(p.dataset.filter));
    });

    // Param pills for trends
    document.querySelectorAll('#param-pills .pill').forEach(p => {
        p.addEventListener('click', () => renderTrends(p.dataset.param));
    });

    // Upload zone
    setupUploadZone();

    // Auto popup create user if db empty
    if (state.users.length === 0) {
        openModal('modal-add-user');
    }

    // Initial navigation using async wrapper so dashboard data loads immediately
    navigate('dashboard');
});
