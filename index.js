/* =========================================================================
   HR Employee Dashboard Controller
   ========================================================================= */

let chartInstances = { deptDistribution: null, joiningTrend: null };
let currentPage = 1;
const PAGE_SIZE = 8;
let currentFiltered = [];

const AVATAR_COLORS = [
    '#8b5cf6', '#6366f1', '#3b82f6', '#06b6d4', '#10b981',
    '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#84cc16'
];

document.addEventListener('DOMContentLoaded', () => {
    updateDateDisplay();
    populateFilterDropdowns();
    renderDashboard(employeeData);
    setupEventListeners();
});

function updateDateDisplay() {
    const today = new Date();
    const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const formatted = `${today.getFullYear()}년 ${(today.getMonth() + 1).toString().padStart(2, '0')}월 ${today.getDate().toString().padStart(2, '0')}일 ${days[today.getDay()]}`;
    document.getElementById('current-date').innerText = formatted;
}

function populateFilterDropdowns() {
    const deptSelect = document.getElementById('filter-dept');
    const posSelect = document.getElementById('filter-pos');

    const depts = [...new Set(employeeData.map(e => e['부서']).filter(Boolean))].sort();
    const poses = [...new Set(employeeData.map(e => e['직급']).filter(Boolean))].sort();

    depts.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d; opt.innerText = d;
        deptSelect.appendChild(opt);
    });
    poses.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p; opt.innerText = p;
        posSelect.appendChild(opt);
    });
}

function renderDashboard(data) {
    currentFiltered = data;
    currentPage = 1;
    calculateKPIs(data);
    initDeptDistributionChart(data);
    initJoiningTrendChart(data);
    renderLeaveList(data);
    renderNewcomerList(data);
    renderEmployeeTable();
    document.getElementById('filtered-count').innerText = `전체 ${data.length}명`;
}

function calculateKPIs(data) {
    const totalEmp = data.length;
    const deptsSet = new Set();
    let newEmpCount = 0;
    const currentYear = new Date().getFullYear();

    data.forEach(e => {
        if (e['부서']) deptsSet.add(e['부서']);
        const date = e['입사일'];
        if (date && date.length >= 4) {
            const y = parseInt(date.substring(0, 4));
            if (!isNaN(y) && y >= currentYear - 1) newEmpCount++;
        }
    });

    // 휴가 신청: 직급별 임의 가중치 (데모 — 직원 데이터에 휴가 필드가 없어서)
    const leaveCnt = Math.max(3, Math.round(totalEmp * 0.045));
    const activeCnt = totalEmp - leaveCnt;
    const lastYearCount = Math.max(1, totalEmp - newEmpCount);
    const growth = ((newEmpCount / lastYearCount) * 100);

    document.getElementById('kpi-total-emp').innerText = totalEmp.toLocaleString();
    document.getElementById('kpi-active-emp').innerText = activeCnt.toLocaleString();
    document.getElementById('kpi-leave-cnt').innerText = leaveCnt.toLocaleString();
    document.getElementById('kpi-new-emp').innerText = newEmpCount.toLocaleString();
    document.getElementById('kpi-growth').innerText = `${growth.toFixed(1)}%`;
}

/* ========== Charts ========== */
function initDeptDistributionChart(data) {
    if (chartInstances.deptDistribution) chartInstances.deptDistribution.destroy();

    const deptCounts = {};
    data.forEach(e => {
        const d = e['부서'] || '미지정';
        deptCounts[d] = (deptCounts[d] || 0) + 1;
    });

    const sorted = Object.entries(deptCounts).sort((a, b) => b[1] - a[1]);
    const labels = sorted.map(x => x[0]);
    const counts = sorted.map(x => x[1]);

    const ctx = document.getElementById('chart-dept-distribution').getContext('2d');
    chartInstances.deptDistribution = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: counts,
                backgroundColor: ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#14b8a6', '#84cc16', '#64748b'],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        font: { size: 10, family: 'Inter' },
                        boxWidth: 10,
                        padding: 8
                    }
                }
            }
        }
    });
}

function initJoiningTrendChart(data) {
    if (chartInstances.joiningTrend) chartInstances.joiningTrend.destroy();

    const yearCounts = {};
    data.forEach(e => {
        const date = e['입사일'];
        if (date && date.length >= 4) {
            const year = date.substring(0, 4);
            if (/^\d{4}$/.test(year)) yearCounts[year] = (yearCounts[year] || 0) + 1;
        }
    });

    const sortedYears = Object.keys(yearCounts).sort();
    const counts = sortedYears.map(y => yearCounts[y]);

    const ctx = document.getElementById('chart-joining-trend').getContext('2d');
    chartInstances.joiningTrend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sortedYears,
            datasets: [{
                label: '입사자',
                data: counts,
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                pointHoverRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { font: { size: 10, family: 'Outfit' }, color: '#94a3b8' }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: '#f1f5f9' },
                    ticks: { font: { size: 10, family: 'Outfit' }, color: '#94a3b8' }
                }
            }
        }
    });
}

/* ========== Widgets ========== */
function getAvatarColor(name) {
    let sum = 0;
    for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function cleanName(name) {
    return (name || '').replace(/\*/g, '◯');
}

function getInitial(name) {
    const c = cleanName(name);
    return c.charAt(0) || '?';
}

function renderLeaveList(data) {
    const list = document.getElementById('leave-list');
    list.innerHTML = '';
    const pool = data.slice().sort(() => 0.5 - Math.random()).slice(0, 4);
    const today = new Date();

    pool.forEach((e, idx) => {
        const offset = idx + 1;
        const d = new Date(today.getTime() + offset * 86400000 * (idx + 1));
        const dateStr = `${(d.getMonth() + 1).toString().padStart(2, '0')}.${d.getDate().toString().padStart(2, '0')}`;
        const name = cleanName(e['이름']);
        const color = getAvatarColor(name);
        const li = document.createElement('li');
        li.className = 'leave-item';
        li.innerHTML = `
            <div class="emp-avatar" style="background:${color}">${getInitial(name)}</div>
            <div class="leave-item-info">
                <div class="leave-item-name">${name}</div>
                <div class="leave-item-meta">${e['부서'] || '미지정'} · ${e['직급'] || '-'}</div>
            </div>
            <div class="leave-item-date">${dateStr}</div>
        `;
        list.appendChild(li);
    });
}

function renderNewcomerList(data) {
    const list = document.getElementById('newcomer-list');
    list.innerHTML = '';

    const sorted = data
        .filter(e => e['입사일'] && /^\d{4}-\d{2}-\d{2}$/.test(e['입사일']))
        .sort((a, b) => b['입사일'].localeCompare(a['입사일']))
        .slice(0, 4);

    sorted.forEach(e => {
        const name = cleanName(e['이름']);
        const color = getAvatarColor(name);
        const li = document.createElement('li');
        li.className = 'newcomer-item';
        li.innerHTML = `
            <div class="emp-avatar" style="background:${color}">${getInitial(name)}</div>
            <div class="newcomer-item-info">
                <div class="newcomer-item-name">${name}</div>
                <div class="newcomer-item-meta">${e['부서'] || '미지정'} · ${e['입사일']}</div>
            </div>
        `;
        list.appendChild(li);
    });
}

/* ========== Table + Pagination ========== */
function renderEmployeeTable() {
    const tableBody = document.getElementById('employee-table-body');
    tableBody.innerHTML = '';

    if (currentFiltered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:40px 0;">검색 결과가 없습니다.</td></tr>`;
        renderPagination();
        return;
    }

    const start = (currentPage - 1) * PAGE_SIZE;
    const pageData = currentFiltered.slice(start, start + PAGE_SIZE);

    pageData.forEach(e => {
        const tr = document.createElement('tr');
        const salRaw = e['연봉(원)'];
        const salFormatted = salRaw ? `${parseInt(salRaw).toLocaleString()}원` : '-';
        const name = cleanName(e['이름']);
        const color = getAvatarColor(name);

        tr.innerHTML = `
            <td><span class="emp-id-badge">${e['사번']}</span></td>
            <td>
                <div class="emp-name-cell">
                    <div class="emp-avatar" style="background:${color}">${getInitial(name)}</div>
                    <div>
                        <div class="emp-name">${name}</div>
                        <div class="emp-email">${e['이메일'] || ''}</div>
                    </div>
                </div>
            </td>
            <td><span class="badge-dept">${e['부서'] || '미지정'}</span></td>
            <td><span class="badge-pos pos-${e['직급']}">${e['직급'] || '-'}</span></td>
            <td class="emp-date">${e['입사일'] || '-'}</td>
            <td class="emp-phone">${e['전화번호'] || '-'}</td>
            <td class="emp-salary text-right">${salFormatted}</td>
        `;
        tableBody.appendChild(tr);
    });

    renderPagination();
}

function renderPagination() {
    const totalPages = Math.max(1, Math.ceil(currentFiltered.length / PAGE_SIZE));
    const container = document.getElementById('pagination');
    container.innerHTML = '';

    const prevBtn = document.createElement('button');
    prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
    prevBtn.disabled = currentPage === 1;
    prevBtn.addEventListener('click', () => {
        if (currentPage > 1) { currentPage--; renderEmployeeTable(); }
    });
    container.appendChild(prevBtn);

    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);

    for (let i = startPage; i <= endPage; i++) {
        const btn = document.createElement('button');
        btn.innerText = i;
        if (i === currentPage) btn.classList.add('active');
        btn.addEventListener('click', () => { currentPage = i; renderEmployeeTable(); });
        container.appendChild(btn);
    }

    const nextBtn = document.createElement('button');
    nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.addEventListener('click', () => {
        if (currentPage < totalPages) { currentPage++; renderEmployeeTable(); }
    });
    container.appendChild(nextBtn);
}

/* ========== Events ========== */
function setupEventListeners() {
    const searchInput = document.getElementById('search-input');
    const filterDept = document.getElementById('filter-dept');
    const filterPos = document.getElementById('filter-pos');
    const btnReset = document.getElementById('btn-reset-filters');
    const navList = document.getElementById('nav-list');

    function handleFilters() {
        const query = searchInput.value.toLowerCase().trim();
        const selectedDept = filterDept.value;
        const selectedPos = filterPos.value;

        const filtered = employeeData.filter(emp => {
            const matchesQuery = !query ||
                cleanName(emp['이름']).toLowerCase().includes(query) ||
                (emp['이메일'] || '').toLowerCase().includes(query) ||
                (emp['사번'] || '').toLowerCase().includes(query);
            const matchesDept = !selectedDept || emp['부서'] === selectedDept;
            const matchesPos = !selectedPos || emp['직급'] === selectedPos;
            return matchesQuery && matchesDept && matchesPos;
        });

        renderDashboard(filtered);
    }

    searchInput.addEventListener('input', handleFilters);
    filterDept.addEventListener('change', handleFilters);
    filterPos.addEventListener('change', handleFilters);

    btnReset.addEventListener('click', () => {
        searchInput.value = '';
        filterDept.value = '';
        filterPos.value = '';
        renderDashboard(employeeData);
    });

    navList.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('table-section').scrollIntoView({ behavior: 'smooth' });
    });

    document.querySelectorAll('.sidebar-menu .menu-item').forEach(item => {
        item.addEventListener('click', function() {
            if (this.getAttribute('href') === '#' || this.id === 'nav-list') {
                document.querySelectorAll('.sidebar-menu .menu-item').forEach(m => m.classList.remove('active'));
                this.classList.add('active');
            }
        });
    });
}
