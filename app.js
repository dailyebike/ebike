// State
let customers = JSON.parse(localStorage.getItem('ebike_customers')) || {};
let reservations = JSON.parse(localStorage.getItem('ebike_reservations')) || {};
// Data structure:
// customers: { "010-1234-5678": { phone: "010-1234-5678", model: "모델명", records: [ {id, date, details, cost} ] } }
// reservations: { "2026-07-27": [ { id, phone, model, memo } ] }

// DOM Elements
const views = document.querySelectorAll('.view');
const navItems = document.querySelectorAll('.nav-item');
const modal = document.getElementById('modal-new-record');
const formNewRecord = document.getElementById('form-new-record');
const searchInput = document.getElementById('search-input');
const customerListContainer = document.getElementById('customer-list-container');
const revenueMonthInput = document.getElementById('input-revenue-month');

// Format phone input to 010 and max 11 digits
const enforcePhoneFormat = (e) => {
    let val = e.target.value.replace(/[^0-9]/g, '');
    if (val.length < 3) val = '010';
    if (!val.startsWith('010')) val = '010' + val.substring(3);
    if (val.length > 11) val = val.substring(0, 11);
    e.target.value = val;
};
document.getElementById('input-phone').addEventListener('input', enforcePhoneFormat);
document.getElementById('edit-input-phone').addEventListener('input', enforcePhoneFormat);
document.getElementById('res-input-phone').addEventListener('input', enforcePhoneFormat);

// Set default month to current month and disable future months
function updateMonthPickerLimits() {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    if (!revenueMonthInput.value) {
        revenueMonthInput.value = currentMonthStr;
    }
    revenueMonthInput.max = currentMonthStr; // Disable future months
}
updateMonthPickerLimits();
revenueMonthInput.addEventListener('change', () => {
    renderDashboard();
});

// Navigation
navItems.forEach(item => {
    item.addEventListener('click', () => {
        // Update active nav
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        
        // Update active view
        const targetId = `view-${item.dataset.target}`;
        views.forEach(v => v.classList.remove('active'));
        document.getElementById(targetId).classList.add('active');
        
        if(item.dataset.target === 'dashboard') {
            renderDashboard();
        } else if (item.dataset.target === 'customers') {
            renderCustomers();
        } else if (item.dataset.target === 'reservations') {
            renderCalendar();
        }
    });
});

// Modal Logic
document.getElementById('btn-new-record').addEventListener('click', () => {
    formNewRecord.reset();
    document.getElementById('modal-record-title').textContent = '새 정비 기록 추가';
    document.getElementById('input-record-id').value = '';
    document.getElementById('input-phone').readOnly = false;
    document.getElementById('input-phone').value = '010';
    document.getElementById('input-memo').value = '';
    document.getElementById('input-date').valueAsDate = new Date();
    modal.classList.add('active');
});

const closeModal = () => modal.classList.remove('active');
document.getElementById('btn-close-modal').addEventListener('click', closeModal);
document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);

// Handle Form Submit
formNewRecord.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const recordId = document.getElementById('input-record-id').value;
    const phone = document.getElementById('input-phone').value.trim();
    const model = document.getElementById('input-model').value.trim();
    const memo = document.getElementById('input-memo').value.trim();
    const date = document.getElementById('input-date').value;
    const details = document.getElementById('input-details').value.trim();
    const cost = parseInt(document.getElementById('input-cost').value, 10);
    
    // Create customer if not exists
    if (!customers[phone]) {
        customers[phone] = { phone, model, memo, records: [] };
    } else {
        // Update model and memo if changed
        customers[phone].model = model;
        customers[phone].memo = memo;
    }
    
    if (recordId) {
        // Edit record
        const rIndex = customers[phone].records.findIndex(r => r.id === recordId);
        if (rIndex > -1) {
            customers[phone].records[rIndex] = { id: recordId, date, details, cost };
        }
    } else {
        // Add record
        customers[phone].records.push({
            id: Date.now().toString(),
            date,
            details,
            cost
        });
    }
    
    // Sort records by date descending
    customers[phone].records.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    saveData();
    closeModal();
    renderCustomers(searchInput.value);
});

// Search Logic
searchInput.addEventListener('input', (e) => {
    renderCustomers(e.target.value);
});

// Formatting Helpers
const formatCurrency = (amount) => {
    return new Intl.NumberFormat('ko-KR').format(amount) + '원';
};

// Rendering Logic
function renderCustomers(searchTerm = '') {
    customerListContainer.innerHTML = '';
    
    let filteredPhones = Object.keys(customers);
    
    if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredPhones = filteredPhones.filter(phone => phone.includes(term));
    }
    
    if (filteredPhones.length === 0) {
        customerListContainer.innerHTML = `<p class="subtitle" style="text-align: center; padding: 40px;">검색된 고객이 없습니다.</p>`;
        return;
    }
    
    // Sort by most recently added record
    filteredPhones.sort((a, b) => {
        const aRecords = customers[a].records;
        const bRecords = customers[b].records;
        const aLast = aRecords.length > 0 ? aRecords[0].id : 0;
        const bLast = bRecords.length > 0 ? bRecords[0].id : 0;
        return bLast - aLast;
    });
    
    filteredPhones.forEach(phone => {
        const customer = customers[phone];
        const card = document.createElement('div');
        card.className = 'customer-card';
        
        let recordsHTML = customer.records.map(r => `
            <div class="record-item" style="align-items: center;">
                <div class="record-date">${r.date}</div>
                <div class="record-details">${r.details}</div>
                <div class="record-cost">${formatCurrency(r.cost)}</div>
                <div style="display:flex; gap:4px; margin-left: 12px;">
                    <button class="btn-secondary" style="width:auto; padding: 4px 8px; font-size: 0.75rem; background: transparent; border: 1px solid var(--border);" onclick="editRecord('${customer.phone}', '${r.id}')">수정</button>
                    <button class="btn-secondary" style="width:auto; padding: 4px 8px; font-size: 0.75rem; background: transparent; border: 1px solid var(--border);" onclick="deleteRecord('${customer.phone}', '${r.id}')">삭제</button>
                </div>
            </div>
        `).join('');
        
        if (customer.records.length === 0) {
            recordsHTML = `<div class="record-item"><div class="record-details" style="color:var(--text-muted)">정비 내역이 없습니다.</div></div>`;
        }
        
        card.innerHTML = `
            <div class="customer-header">
                <div>
                    <div class="customer-phone">${customer.phone}</div>
                    <div class="customer-model">${customer.model} ${customer.memo ? `<span style="color:var(--text-muted); font-size:0.85rem; margin-left:8px;">📝 ${customer.memo}</span>` : ''}</div>
                </div>
                <div style="display:flex; gap:8px;">
                    <button class="btn-secondary" style="width:auto; padding: 6px 12px; font-size: 0.8rem; border: 1px solid var(--border); background: transparent;" onclick="editCustomer('${customer.phone}')">정보 수정</button>
                    <button class="btn-secondary" style="width:auto; padding: 6px 12px; font-size: 0.8rem; border: 1px solid var(--danger); color: var(--danger); background: transparent;" onclick="deleteCustomer('${customer.phone}')">고객 삭제</button>
                    <button class="btn-secondary" style="width:auto; padding: 6px 12px; font-size: 0.8rem;" onclick="openRecordFor('${customer.phone}', '${customer.model}')">+ 정비 추가</button>
                </div>
            </div>
            <div class="customer-records">
                ${recordsHTML}
            </div>
        `;
        
        customerListContainer.appendChild(card);
    });
}

// Helper to open modal for specific customer
window.openRecordFor = (phone, model) => {
    formNewRecord.reset();
    document.getElementById('modal-record-title').textContent = '새 정비 기록 추가';
    document.getElementById('input-record-id').value = '';
    document.getElementById('input-phone').value = phone;
    document.getElementById('input-phone').readOnly = false;
    document.getElementById('input-model').value = model;
    document.getElementById('input-memo').value = customers[phone].memo || '';
    document.getElementById('input-date').valueAsDate = new Date();
    modal.classList.add('active');
};

// Delete functions
window.deleteCustomer = (phone) => {
    if (confirm(`정말 ${phone} 고객의 모든 기록을 통째로 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.`)) {
        delete customers[phone];
        saveData();
        renderCustomers(searchInput.value);
        renderDashboard(); // Update dashboard in background
    }
};

window.deleteRecord = (phone, recordId) => {
    if (confirm('이 세부 정비 내역을 삭제하시겠습니까?')) {
        customers[phone].records = customers[phone].records.filter(r => r.id !== recordId);
        saveData();
        renderCustomers(searchInput.value);
        renderDashboard(); // Update dashboard in background
    }
};

function renderDashboard() {
    let totalCustomers = 0;
    let totalRepairs = 0;
    let monthRepairs = 0;
    let totalRevenue = 0;
    let allRecords = [];
    
    // Ensure limit is correct if date changes
    updateMonthPickerLimits();
    const selectedMonth = revenueMonthInput.value;
    
    for (const phone in customers) {
        totalCustomers++;
        const customer = customers[phone];
        customer.records.forEach(r => {
            totalRepairs++;
            if (r.date.startsWith(selectedMonth)) {
                monthRepairs++;
                totalRevenue += r.cost;
            }
            allRecords.push({ phone, model: customer.model, ...r });
        });
    }
    
    document.getElementById('stat-total-customers').textContent = totalCustomers + '명';
    document.getElementById('stat-total-repairs').textContent = totalRepairs + '건';
    document.getElementById('stat-month-repairs').textContent = monthRepairs + '건';
    document.getElementById('stat-total-revenue').textContent = formatCurrency(totalRevenue);
    
    // Recent repairs table
    allRecords.sort((a, b) => new Date(b.date) - new Date(a.date));
    const recentRecords = allRecords.slice(0, 10);
    
    const tbody = document.querySelector('#table-recent-repairs tbody');
    tbody.innerHTML = '';
    
    if (recentRecords.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">정비 내역이 없습니다.</td></tr>`;
    } else {
        recentRecords.forEach(r => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${r.date}</td>
                <td style="color:var(--primary); font-weight:500;">${r.phone}</td>
                <td>${r.model}</td>
                <td>${r.details}</td>
                <td style="color:#4cd137; font-weight:600;">${formatCurrency(r.cost)}</td>
            `;
            tbody.appendChild(tr);
        });
    }
}

// Storage functions
function saveData() {
    localStorage.setItem('ebike_customers', JSON.stringify(customers));
    localStorage.setItem('ebike_reservations', JSON.stringify(reservations));
}

// Backup & Restore functionality
document.getElementById('btn-export').addEventListener('click', () => {
    const allData = { customers, reservations };
    const dataStr = JSON.stringify(allData, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ebike_backup_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
});

const fileImport = document.getElementById('file-import');
document.getElementById('btn-import').addEventListener('click', () => {
    fileImport.click();
});

fileImport.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const importedData = JSON.parse(e.target.result);
            if(confirm("기존 데이터에 덮어쓰시겠습니까?")) {
                // 새 포맷(customers + reservations 묶음) 및 구 포맷(customers만) 모두 지원
                if (importedData.customers !== undefined) {
                    customers = importedData.customers;
                    reservations = importedData.reservations || {};
                } else {
                    // 구 버전 백업 파일 호환
                    customers = importedData;
                }
                saveData();
                renderDashboard();
                if(document.getElementById('view-customers').classList.contains('active')) {
                    renderCustomers();
                }
                if(document.getElementById('view-reservations').classList.contains('active')) {
                    renderCalendar();
                }
                alert("데이터 복구가 완료되었습니다.");
            }
        } catch(err) {
            alert("잘못된 백업 파일입니다.");
        }
    };
    reader.readAsText(file);
    fileImport.value = ''; // Reset
});

// Initialize
renderDashboard();

// Edit Record Function
window.editRecord = (phone, recordId) => {
    const customer = customers[phone];
    const record = customer.records.find(r => r.id === recordId);
    if (!record) return;

    formNewRecord.reset();
    document.getElementById('modal-record-title').textContent = '정비 기록 수정';
    document.getElementById('input-record-id').value = record.id;
    document.getElementById('input-phone').value = customer.phone;
    document.getElementById('input-phone').readOnly = true; // Prevent changing phone while editing record
    document.getElementById('input-model').value = customer.model;
    document.getElementById('input-memo').value = customer.memo || '';
    document.getElementById('input-date').value = record.date;
    document.getElementById('input-details').value = record.details;
    document.getElementById('input-cost').value = record.cost;
    modal.classList.add('active');
};

// Edit Customer Logic
const modalEditCustomer = document.getElementById('modal-edit-customer');
const formEditCustomer = document.getElementById('form-edit-customer');

const closeEditCustomerModal = () => modalEditCustomer.classList.remove('active');
document.getElementById('btn-close-edit-customer').addEventListener('click', closeEditCustomerModal);
document.getElementById('btn-cancel-edit-customer').addEventListener('click', closeEditCustomerModal);

window.editCustomer = (phone) => {
    const customer = customers[phone];
    if (!customer) return;
    
    document.getElementById('edit-original-phone').value = phone;
    document.getElementById('edit-input-phone').value = customer.phone;
    document.getElementById('edit-input-model').value = customer.model;
    document.getElementById('edit-input-memo').value = customer.memo || '';
    
    modalEditCustomer.classList.add('active');
};

formEditCustomer.addEventListener('submit', (e) => {
    e.preventDefault();
    const originalPhone = document.getElementById('edit-original-phone').value;
    const newPhone = document.getElementById('edit-input-phone').value.trim();
    const newModel = document.getElementById('edit-input-model').value.trim();
    const newMemo = document.getElementById('edit-input-memo').value.trim();
    
    if (newPhone !== originalPhone && customers[newPhone]) {
        alert('이미 등록된 다른 고객의 연락처입니다.');
        return;
    }
    
    const customerData = customers[originalPhone];
    customerData.phone = newPhone;
    customerData.model = newModel;
    customerData.memo = newMemo;
    
    if (newPhone !== originalPhone) {
        customers[newPhone] = customerData;
        delete customers[originalPhone];
    }
    
    saveData();
    closeEditCustomerModal();
    renderCustomers(searchInput.value);
    renderDashboard();
});

// --- Reservation Calendar Logic ---
let currentCalDate = new Date();
const calendarGrid = document.getElementById('calendar-grid');
const calendarMonthDisplay = document.getElementById('calendar-month-display');
const modalReservation = document.getElementById('modal-reservation');
const formReservation = document.getElementById('form-reservation');

document.getElementById('btn-prev-month').addEventListener('click', () => {
    currentCalDate.setMonth(currentCalDate.getMonth() - 1);
    renderCalendar();
});
document.getElementById('btn-next-month').addEventListener('click', () => {
    currentCalDate.setMonth(currentCalDate.getMonth() + 1);
    renderCalendar();
});

function renderCalendar() {
    if (!calendarGrid) return;
    calendarGrid.innerHTML = '';
    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();
    
    calendarMonthDisplay.textContent = `${year}년 ${month + 1}월`;
    
    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    
    for (let i = 0; i < firstDayIndex; i++) {
        const div = document.createElement('div');
        div.className = 'calendar-day empty';
        calendarGrid.appendChild(div);
    }
    
    for (let i = 1; i <= lastDay; i++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        const div = document.createElement('div');
        div.className = 'calendar-day';
        
        if (year === today.getFullYear() && month === today.getMonth() && i === today.getDate()) {
            div.classList.add('today');
        }
        
        let badgesHTML = '';
        if (reservations[dateStr]) {
            badgesHTML = reservations[dateStr].map(res => `
                <div class="reservation-badge ${res.completed ? 'completed' : ''}" title="${res.model} - ${res.memo}" onclick="event.stopPropagation(); openEditReservation('${dateStr}', '${res.id}')">
                    ${res.phone} <br> ${res.model} <br> <span style="font-size:0.75rem; opacity:0.8;">${res.memo || ''}</span>
                </div>
            `).join('');
        }
        
        div.innerHTML = `<div class="day-num">${i}</div>${badgesHTML}`;
        div.addEventListener('click', () => openNewReservation(dateStr));
        
        calendarGrid.appendChild(div);
    }
}

window.openNewReservation = (dateStr) => {
    formReservation.reset();
    document.getElementById('res-date-display').textContent = dateStr;
    document.getElementById('res-input-date').value = dateStr;
    document.getElementById('res-input-id').value = '';
    document.getElementById('btn-delete-reservation').style.display = 'none';
    document.getElementById('btn-complete-reservation').style.display = 'none';
    document.getElementById('btn-restore-reservation').style.display = 'none';
    document.getElementById('res-input-phone').value = '010';
    modalReservation.classList.add('active');
}

window.openEditReservation = (dateStr, id) => {
    const resList = reservations[dateStr];
    const res = resList.find(r => r.id === id);
    if (!res) return;
    
    formReservation.reset();
    document.getElementById('res-date-display').textContent = dateStr;
    document.getElementById('res-input-date').value = dateStr;
    document.getElementById('res-input-id').value = res.id;
    document.getElementById('res-input-phone').value = res.phone;
    document.getElementById('res-input-model').value = res.model;
    document.getElementById('res-input-memo').value = res.memo || '';
    
    document.getElementById('btn-delete-reservation').style.display = 'block';
    if (res.completed) {
        document.getElementById('btn-complete-reservation').style.display = 'none';
        document.getElementById('btn-restore-reservation').style.display = 'block';
    } else {
        document.getElementById('btn-complete-reservation').style.display = 'block';
        document.getElementById('btn-restore-reservation').style.display = 'none';
    }
    modalReservation.classList.add('active');
};

const closeResModal = () => modalReservation.classList.remove('active');
document.getElementById('btn-close-reservation').addEventListener('click', closeResModal);
document.getElementById('btn-cancel-reservation').addEventListener('click', closeResModal);

formReservation.addEventListener('submit', (e) => {
    e.preventDefault();
    const dateStr = document.getElementById('res-input-date').value;
    const id = document.getElementById('res-input-id').value;
    const phone = document.getElementById('res-input-phone').value.trim();
    const model = document.getElementById('res-input-model').value.trim();
    const memo = document.getElementById('res-input-memo').value.trim();
    
    if (!reservations[dateStr]) reservations[dateStr] = [];
    
    if (id) {
        const idx = reservations[dateStr].findIndex(r => r.id === id);
        if (idx > -1) {
            const completed = reservations[dateStr][idx].completed || false;
            reservations[dateStr][idx] = { id, phone, model, memo, completed };
        }
    } else {
        reservations[dateStr].push({ id: Date.now().toString(), phone, model, memo, completed: false });
    }
    
    saveData();
    closeResModal();
    renderCalendar();
});

document.getElementById('btn-delete-reservation').addEventListener('click', () => {
    if (confirm('이 예약을 삭제하시겠습니까?')) {
        const dateStr = document.getElementById('res-input-date').value;
        const id = document.getElementById('res-input-id').value;
        reservations[dateStr] = reservations[dateStr].filter(r => r.id !== id);
        saveData();
        closeResModal();
        renderCalendar();
    }
});

document.getElementById('btn-complete-reservation').addEventListener('click', () => {
    toggleReservationCompletion(true);
});
document.getElementById('btn-restore-reservation').addEventListener('click', () => {
    toggleReservationCompletion(false);
});

function toggleReservationCompletion(isCompleted) {
    const dateStr = document.getElementById('res-input-date').value;
    const id = document.getElementById('res-input-id').value;
    const idx = reservations[dateStr].findIndex(r => r.id === id);
    if (idx > -1) {
        reservations[dateStr][idx].completed = isCompleted;
        saveData();
        closeResModal();
        renderCalendar();
    }
}

// Initialize Calendar
renderCalendar();
