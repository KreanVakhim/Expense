// Check login
if (!localStorage.getItem('currentUser')) {
    window.location.href = 'Register.html';
}

function confirmLogout() {
    Swal.fire({
        title: 'Logout?',
        text: 'Are you sure you want to logout?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes'
    }).then((result) => {
        if (result.isConfirmed) {
            localStorage.removeItem('currentUser');
            localStorage.removeItem('currentUsername');
            window.location.href = 'Register.html';
        }
    });
}

// === MULTI-CURRENCY SYSTEM ===
let selectedCurrency = localStorage.getItem('selectedCurrency') || 'USD';

let exchangeRates = JSON.parse(localStorage.getItem('exchangeRates')) || {
    USD_TO_KHR: 4011,
    USD_TO_EUR: 0.856
};

exchangeRates.KHR_TO_USD = 1 / exchangeRates.USD_TO_KHR;
exchangeRates.EUR_TO_USD = 1 / exchangeRates.USD_TO_EUR;

const SYMBOL = { USD: '$', KHR: '៛', EUR: '€' };

function formatCurrency(usdAmount) {
    let amount = usdAmount;
    if (selectedCurrency === 'KHR') amount *= exchangeRates.USD_TO_KHR;
    if (selectedCurrency === 'EUR') amount *= exchangeRates.USD_TO_EUR;

    const formatted = Math.abs(amount).toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
    return (usdAmount < 0 ? '-' : '') + SYMBOL[selectedCurrency] + formatted;
}

function toUSD(amount) {
    if (selectedCurrency === 'KHR') return amount * exchangeRates.KHR_TO_USD;
    if (selectedCurrency === 'EUR') return amount * exchangeRates.EUR_TO_USD;
    return amount;
}

function fromUSD(usd) {
    if (selectedCurrency === 'KHR') return usd * exchangeRates.USD_TO_KHR;
    if (selectedCurrency === 'EUR') return usd * exchangeRates.USD_TO_EUR;
    return usd;
}

// Profile
document.getElementById('profile-name').textContent = localStorage.getItem('currentUsername') || 'User';

document.getElementById('profilePictureInput').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
        const data = ev.target.result;
        localStorage.setItem('profilePicture', data);
        document.getElementById('profilePicture').src = data;
        document.getElementById('settingsProfilePicture').src = data;
        Swal.fire('Success', 'Profile picture updated!', 'success');
    };
    reader.readAsDataURL(file);
});

function loadProfilePicture() {
    const pic = localStorage.getItem('profilePicture');
    if (pic) {
        document.getElementById('profilePicture').src = pic;
        document.getElementById('settingsProfilePicture').src = pic;
    }
}

// Data
let transactions = JSON.parse(localStorage.getItem('spendwise_final')) || [];
transactions = transactions.map(t => {
    t.amountUsd = t.amountUsd || toUSD(parseFloat(t.amount || 0));
    return t;
});

let currentPeriod = 'daily';
let budgetLimitsUsd = JSON.parse(localStorage.getItem('budgetLimitsUsd')) || { daily: 60, weekly: 400, monthly: 1600 };

// Charts
const donutChart = new Chart(document.getElementById('expenseDonut').getContext('2d'), {
    type: 'doughnut',
    data: { labels: ['Food & Drinks', 'Rent', 'Bills', 'Shopping', 'Travel', 'Other'], datasets: [{ backgroundColor: ['#3b82f6','#10b981','#6366f1','#ef4444','#f59e0b','#94a3b8'], data: [0,0,0,0,0,0] }] },
    options: { cutout: '70%', plugins: { legend: { position: 'bottom' } } }
});

const trendChart = new Chart(document.getElementById('trendChart').getContext('2d'), {
    type: 'bar',
    data: { labels: [], datasets: [{ label: 'Income', backgroundColor: '#10b981', data: [] }, { label: 'Expense', backgroundColor: '#ef4444', data: [] }] },
    options: { responsive: true, scales: { x: { grid: { display: false } } } }
});

function showPage(page) {
    document.querySelectorAll('.page-content').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-links li').forEach(l => l.classList.remove('active'));
    document.getElementById(page + '-page').classList.add('active');
    document.getElementById('nav-' + page).classList.add('active');
    updateUI();

    const sidebar = document.querySelector('.sidebar');
    if (sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
        document.getElementById('menu-toggle').textContent = '☰';
    }
}

function updateUI() {
    const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amountUsd, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountUsd, 0);

    document.getElementById('income').textContent = formatCurrency(income);
    document.getElementById('expenses').textContent = formatCurrency(-expense);
    document.getElementById('balance').textContent = formatCurrency(income - expense);

    // Budget
    const todayExp = transactions.filter(t => t.type === 'expense' && moment(t.date).isSame(moment(), 'day')).reduce((s, t) => s + t.amountUsd, 0);
    const weekExp = transactions.filter(t => t.type === 'expense' && moment(t.date).isSame(moment(), 'week')).reduce((s, t) => s + t.amountUsd, 0);
    const monthExp = transactions.filter(t => t.type === 'expense' && moment(t.date).isSame(moment(), 'month')).reduce((s, t) => s + t.amountUsd, 0);

    const usage = currentPeriod === 'daily' ? todayExp : currentPeriod === 'weekly' ? weekExp : monthExp;
    const limit = budgetLimitsUsd[currentPeriod];
    const pct = limit > 0 ? Math.min(100, (usage / limit) * 100) : 0;

    document.getElementById('budgetLabel').textContent = currentPeriod.charAt(0).toUpperCase() + currentPeriod.slice(1) + ' Budget Progress';
    document.getElementById('budgetUsed').textContent = Math.round(pct) + '%';
    document.getElementById('budgetBar').style.width = pct + '%';
    document.getElementById('budgetBar').style.background = pct > 90 ? 'var(--danger)' : 'var(--primary)';

    // Donut
    const cats = ['Food & Drinks', 'Rent', 'Bills', 'Shopping', 'Travel', 'Other'];
    const catData = cats.map(c => transactions.filter(t => t.type === 'expense' && t.category === c).reduce((s, t) => s + t.amountUsd, 0));
    donutChart.data.datasets[0].data = catData.map(v => fromUSD(v));
    donutChart.update();

    // Trend
    updateTrendChart();

    renderTable();
}

function updateTrendChart() {
    let labels = [], incomeData = [], expenseData = [];

    if (currentPeriod === 'daily') {
        labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const start = moment().startOf('isoWeek');
        for (let i = 0; i < 7; i++) {
            const day = start.clone().add(i, 'days');
            const dayTrans = transactions.filter(t => moment(t.date).isSame(day, 'day'));
            incomeData.push(dayTrans.filter(t => t.type === 'income').reduce((s, t) => s + t.amountUsd, 0));
            expenseData.push(dayTrans.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountUsd, 0));
        }
    } else if (currentPeriod === 'weekly') {
        labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
        const start = moment().startOf('month');
        for (let i = 0; i < 4; i++) {
            const weekTrans = transactions.filter(t => moment(t.date).isBetween(start.clone().add(i, 'weeks'), start.clone().add(i+1, 'weeks')));
            incomeData.push(weekTrans.filter(t => t.type === 'income').reduce((s, t) => s + t.amountUsd, 0));
            expenseData.push(weekTrans.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountUsd, 0));
        }
    } else {
        labels = moment.monthsShort();
        for (let i = 0; i < 12; i++) {
            const monthTrans = transactions.filter(t => moment(t.date).month() === i);
            incomeData.push(monthTrans.filter(t => t.type === 'income').reduce((s, t) => s + t.amountUsd, 0));
            expenseData.push(monthTrans.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountUsd, 0));
        }
    }

    trendChart.data.labels = labels;
    trendChart.data.datasets[0].data = incomeData.map(v => fromUSD(v));
    trendChart.data.datasets[1].data = expenseData.map(v => fromUSD(v));
    trendChart.update();
}

function saveTransaction() {
    const desc = document.getElementById('desc').value.trim();
    const amtDisplay = parseFloat(document.getElementById('amt').value);
    if (!desc || isNaN(amtDisplay) || amtDisplay <= 0) {
        Swal.fire('Error', 'Enter valid description and amount', 'error');
        return;
    }

    const amtUsd = toUSD(amtDisplay);
    const item = {
        name: desc,
        amountUsd: amtUsd,
        category: document.getElementById('cat').value,
        type: document.getElementById('type').value,
        date: document.getElementById('transDate').value || moment().format('YYYY-MM-DD')
    };

    const idx = parseInt(document.getElementById('editIndex').value);
    if (idx === -1) transactions.push(item);
    else transactions[idx] = item;

    localStorage.setItem('spendwise_final', JSON.stringify(transactions));
    clearForm();
    updateUI();
    Swal.fire('Success!', 'Transaction saved', 'success');
}

function editT(idx) {
    const t = transactions[idx];
    document.getElementById('desc').value = t.name;
    document.getElementById('amt').value = fromUSD(t.amountUsd).toFixed(2);
    document.getElementById('cat').value = t.category;
    document.getElementById('type').value = t.type;
    document.getElementById('transDate').value = t.date;
    document.getElementById('editIndex').value = idx;
    document.getElementById('formTitle').textContent = 'Edit Record';
    document.getElementById('saveBtn').textContent = 'Update';
    document.getElementById('cancelBtn').style.display = 'inline-block';
}

function clearForm() {
    document.getElementById('desc').value = '';
    document.getElementById('amt').value = '';
    document.getElementById('cat').value = 'Food & Drinks';
    document.getElementById('type').value = 'expense';
    document.getElementById('transDate').value = '';
    document.getElementById('editIndex').value = '-1';
    document.getElementById('formTitle').textContent = 'Add Record';
    document.getElementById('saveBtn').textContent = 'Save';
    document.getElementById('cancelBtn').style.display = 'none';
}

function deleteT(idx) {
    Swal.fire({
        title: 'Delete?',
        text: 'This cannot be undone',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Yes, delete'
    }).then(res => {
        if (res.isConfirmed) {
            transactions.splice(idx, 1);
            localStorage.setItem('spendwise_final', JSON.stringify(transactions));
            updateUI();
            Swal.fire('Deleted', '', 'success');
        }
    });
}

function renderTable() {
    const tbody = document.getElementById('transactionList');
    const search = document.getElementById('searchInput').value.toLowerCase();
    const filtered = transactions.filter(t => t.name.toLowerCase().includes(search) || t.category.toLowerCase().includes(search));

    tbody.innerHTML = filtered.reverse().map((t, i) => {
        const idx = transactions.indexOf(t);
        const amt = fromUSD(t.amountUsd);
        return `<tr>
            <td>${t.date}</td>
            <td style="font-weight:700">${t.name}</td>
            <td><span class="badge ${t.type==='income'?'badge-inc':'badge-exp'}">${t.category}</span></td>
            <td style="font-weight:bold;color:${t.type==='income'?'var(--success)':'var(--danger)'}">
                ${t.type==='income'?'+' : '-'}${SYMBOL[selectedCurrency]}${Math.abs(amt).toFixed(2)}
            </td>
            <td>
                <button class="btn-icon edit-btn" onclick="editT(${idx})">✏️</button>
                <button class="btn-icon del-btn" onclick="deleteT(${idx})">🗑</button>
            </td>
        </tr>`;
    }).join('');
}

function exportToCSV() {
    let csv = `Date,Item,Category,Type,Amount (${selectedCurrency})\n`;
    transactions.forEach(t => {
        csv += `${t.date},${t.name},${t.category},${t.type},${fromUSD(t.amountUsd).toFixed(2)}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SpendWise_${selectedCurrency}.csv`;
    a.click();
}

function exportToPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.text(`SpendWise History (${selectedCurrency})`, 14, 15);
    doc.autoTable({
        startY: 25,
        head: [['Date', 'Item', 'Category', 'Type', 'Amount']],
        body: transactions.map(t => [
            t.date,
            t.name,
            t.category,
            t.type,
            `${t.type === 'income' ? '+' : '-'}${SYMBOL[selectedCurrency]}${fromUSD(t.amountUsd).toFixed(2)}`
        ])
    });
    doc.save(`SpendWise_${selectedCurrency}.pdf`);
}

function generateReport() {
    const start = document.getElementById('reportStartDate').value;
    const end = document.getElementById('reportEndDate').value;
    if (!start || !end) return Swal.fire('Error', 'Select dates', 'error');

    const filtered = transactions.filter(t => moment(t.date).isBetween(start, end, null, '[]'));
    if (filtered.length === 0) return Swal.fire('No data', '', 'info');

    const income = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amountUsd, 0);
    const expense = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountUsd, 0);

    let html = `<p><strong>Period:</strong> ${start} to ${end}</p>
                <p><strong>Total Income:</strong> ${formatCurrency(income)}</p>
                <p><strong>Total Expense:</strong> ${formatCurrency(-expense)}</p>
                <p><strong>Net Balance:</strong> ${formatCurrency(income - expense)}</p>`;

    document.getElementById('reportContent').innerHTML = html;
    document.getElementById('reportResult').style.display = 'block';
}

function exportReportToPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.text("SpendWise Report", 14, 15);
    doc.text(document.getElementById('reportContent').innerText, 14, 25);
    doc.save("SpendWise_Report.pdf");
}

document.querySelectorAll('.period-btn').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentPeriod = btn.dataset.period;
        updateUI();
    };
});

function saveProfileSettings() {
    const name = document.getElementById('profileName').value.trim();
    if (!name) return Swal.fire('Error', 'Enter name', 'error');
    localStorage.setItem('currentUsername', name);
    document.getElementById('profile-name').textContent = name;
    document.getElementById('loggedInUser').textContent = name;
    Swal.fire('Saved!', 'Profile updated', 'success');
}

function saveBudgetAndCurrency() {
    budgetLimitsUsd.daily = parseFloat(document.getElementById('dailyBudget').value) || 0;
    budgetLimitsUsd.weekly = parseFloat(document.getElementById('weeklyBudget').value) || 0;
    budgetLimitsUsd.monthly = parseFloat(document.getElementById('monthlyBudget').value) || 0;
    localStorage.setItem('budgetLimitsUsd', JSON.stringify(budgetLimitsUsd));

    selectedCurrency = document.getElementById('currencySelect').value;
    exchangeRates.USD_TO_KHR = parseFloat(document.getElementById('usdToKhrRate').value) || 4011;
    exchangeRates.USD_TO_EUR = parseFloat(document.getElementById('usdToEurRate').value) || 0.856;
    exchangeRates.KHR_TO_USD = 1 / exchangeRates.USD_TO_KHR;
    exchangeRates.EUR_TO_USD = 1 / exchangeRates.USD_TO_EUR;

    localStorage.setItem('selectedCurrency', selectedCurrency);
    localStorage.setItem('exchangeRates', JSON.stringify(exchangeRates));

    updateUI();
    Swal.fire('Success!', `Now using ${selectedCurrency} currency!`, 'success');
}

// Load on start
document.addEventListener('DOMContentLoaded', () => {
    loadProfilePicture();
    const name = localStorage.getItem('currentUsername') || 'User';
    document.getElementById('profileName').value = name;
    document.getElementById('loggedInUser').textContent = name;

    document.getElementById('currencySelect').value = selectedCurrency;
    document.getElementById('usdToKhrRate').value = exchangeRates.USD_TO_KHR;
    document.getElementById('usdToEurRate').value = exchangeRates.USD_TO_EUR;

    document.getElementById('dailyBudget').value = budgetLimitsUsd.daily;
    document.getElementById('weeklyBudget').value = budgetLimitsUsd.weekly;
    document.getElementById('monthlyBudget').value = budgetLimitsUsd.monthly;

    updateUI();
    showPage('dashboard');

    // Mobile menu
    document.getElementById('menu-toggle').addEventListener('click', e => {
        e.stopPropagation();
        document.querySelector('.sidebar').classList.toggle('open');
        e.target.textContent = document.querySelector('.sidebar').classList.contains('open') ? '×' : '☰';
    });

    document.addEventListener('click', e => {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar.contains(e.target) && !document.getElementById('menu-toggle').contains(e.target)) {
            sidebar.classList.remove('open');
            document.getElementById('menu-toggle').textContent = '☰';
        }
    });
});