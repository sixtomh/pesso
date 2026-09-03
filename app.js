// ==================== CONFIGURATION ====================
const DB_NAME = 'PessoDB';
const DB_VERSION = 4;
const PRIMARY_COLOR = '#1C5CCF';

let db = null;
let envelopes = [];
let goals = [];
let userName = 'Maria';
let isLoggedIn = false;
let pendingWithdrawal = null;

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    try {
        applyTheme();

        // Verify session first
        if (!checkSession()) {
            console.log('No valid session found, redirecting to login...');
            window.location.href = 'login.html';
            return;
        }

        login();

        // Initialize DB
        await initDB();

        // Load data
        await loadData();

        isLoggedIn = true;

        // Update UI
        updateDate();
        populateSelects();
        renderSavingsCards();
        updateUserName();
        updateActivity();

        // Check hash routing for transfer modal
        if (window.location.hash === '#transfer') {
            setTimeout(showTransferModal, 200);
            window.history.replaceState(null, null, ' ');
        }

        console.log('App initialized successfully. User:', userName);

    } catch (error) {
        console.error('Error initializing app:', error);
    }
}

function applyTheme() {
    const isDarkMode = localStorage.getItem('pesso_dark_mode') === 'true';
    if (isDarkMode) {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
}

function updateUserName() {
    const savedName = localStorage.getItem('pesso_user') || 'Maria';
    const initialEl = document.getElementById('headerAvatarInitial');
    if (initialEl) {
        initialEl.textContent = savedName.charAt(0).toUpperCase();
    }
}

// ==================== SESSION ====================

function checkSession() {
    const session = localStorage.getItem('pesso_session');
    const lastActivity = parseInt(localStorage.getItem('pesso_last_activity') || '0');
    const fiveMinutes = 5 * 60 * 1000;

    if (!session) return false;
    if (Date.now() - lastActivity > fiveMinutes) {
        localStorage.removeItem('pesso_session');
        return false;
    }
    return true;
}

function updateActivity() {
    localStorage.setItem('pesso_last_activity', Date.now().toString());
}

function login() {
    localStorage.setItem('pesso_session', 'active');
    localStorage.setItem('pesso_login_time', Date.now().toString());
    localStorage.setItem('pesso_last_activity', Date.now().toString());
    isLoggedIn = true;
}

// ==================== DATABASE ====================

async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Error opening DB:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            console.log('DB opened successfully, version:', DB_VERSION);
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            console.log('Upgrading DB to version:', event.newVersion);
            const db = event.target.result;

            if (!db.objectStoreNames.contains('envelopes')) {
                db.createObjectStore('envelopes', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('goals')) {
                db.createObjectStore('goals', { keyPath: 'id' });
            }

            if (!db.objectStoreNames.contains('notifications')) {
                const notifStore = db.createObjectStore('notifications', { 
                    keyPath: 'id', 
                    autoIncrement: true 
                });
                notifStore.createIndex('date', 'date', { unique: false });
            }
        };
    });
}

async function loadData() {
    try {
        const savedEnvelopes = await getAllFromStore('envelopes');
        if (savedEnvelopes.length === 0) {
            envelopes = [
                { id: '1', name: 'Travels', icon: 'airplane', amount: 0, goal: null },
                { id: '2', name: 'Car', icon: 'car', amount: 0, goal: null },
                { id: '3', name: 'Savings', icon: 'cash', amount: 0, goal: null },
                { id: '4', name: 'House', icon: 'home', amount: 0, goal: null },
                { id: '5', name: 'Investments', icon: 'trending-up', amount: 0, goal: null },
                { id: '6', name: 'Emergencies', icon: 'medical', amount: 0, goal: null }
            ];
            for (let e of envelopes) await saveToStore('envelopes', e);
        } else {
            envelopes = savedEnvelopes;
        }

        const savedGoals = await getAllFromStore('goals');
        goals = savedGoals || [];

        updateTotal();

    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// ==================== HOME ====================

function updateDate() {
    const date = new Date();
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    const dateEl = document.getElementById('currentDate');
    if (dateEl) {
        dateEl.textContent = date.toLocaleDateString('en-US', options);
    }
}

function updateTotal() {
    const total = envelopes.reduce((sum, e) => sum + (e.amount || 0), 0);
    const formatted = total.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const balanceEl = document.getElementById('totalBalance');
    if (balanceEl) {
        balanceEl.textContent = `$${formatted}`;
    }

    const menuBalanceEl = document.getElementById('menuBalance');
    if (menuBalanceEl) {
        menuBalanceEl.textContent = `$${formatted}`;
    }

    localStorage.setItem('pesso_balance', formatted);
}

// ==================== SAVINGS CARDS ====================

function renderSavingsCards() {
    const container = document.getElementById('savingsList');
    if (!container) return;

    container.innerHTML = '';

    if (envelopes.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>No savings accounts yet</p>
            </div>
        `;
        return;
    }

    envelopes.forEach(env => {
        const card = document.createElement('div');
        card.className = 'ios-card savings-card';
        card.onclick = () => showQuickActions(env.id);

        let goalHtml = '';
        if (env.goal && env.goal > 0) {
            const progress = Math.min(100, ((env.amount || 0) / env.goal) * 100);
            goalHtml = `
                <div class="savings-goal-indicator">
                    <ion-icon name="flag-outline"></ion-icon>
                    <span class="savings-goal-text">Goal: $${env.goal.toLocaleString()} (${progress.toFixed(0)}%)</span>
                </div>
            `;
        }

        let iconBg = 'bg-primary';
        if (env.icon === 'airplane' || env.icon === 'home') {
            iconBg = 'bg-info';
        } else if (env.icon === 'cash' || env.icon === 'trending-up') {
            iconBg = 'bg-success';
        } else if (env.icon === 'medical') {
            iconBg = 'bg-danger';
        }

        const safeName = escapeHtml(env.name);
        const amountDisplay = (env.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 });

        card.innerHTML = `
            <div class="ios-card-header compact">
                <div>
                    <div class="ios-card-title">${safeName} <ion-icon name="chevron-forward-outline" style="font-size: 11px; opacity: 0.4; vertical-align: middle; margin-left: 2px;"></ion-icon></div>
                    <div class="ios-card-subtitle">Savings</div>
                </div>
                <div class="icon-box ${iconBg} compact-icon">
                    <ion-icon name="${env.icon || 'cash'}-outline"></ion-icon>
                </div>
            </div>
            <div class="ios-card-amount compact-amount">$${amountDisplay}</div>
            ${goalHtml}
        `;

        container.appendChild(card);
    });
}

// Quick Actions Modal for Savings Accounts
function showQuickActions(envelopeId) {
    const envelope = envelopes.find(e => e.id === envelopeId);
    if (!envelope) return;

    const modal = document.getElementById('accountQuickModal');
    if (!modal) return;

    // Fill modal data
    const iconBox = document.getElementById('quickActionIcon');
    const titleEl = document.getElementById('quickActionTitle');
    const amountEl = document.getElementById('quickActionAmount');
    const goalCard = document.getElementById('quickActionGoalCard');

    let iconBg = 'bg-primary';
    if (envelope.icon === 'airplane' || envelope.icon === 'home') iconBg = 'bg-info';
    else if (envelope.icon === 'cash' || envelope.icon === 'trending-up') iconBg = 'bg-success';
    else if (envelope.icon === 'medical') iconBg = 'bg-danger';

    if (iconBox) {
        iconBox.className = `account-quick-icon ${iconBg}`;
        iconBox.innerHTML = `<ion-icon name="${envelope.icon || 'cash'}-outline"></ion-icon>`;
    }
    if (titleEl) titleEl.textContent = envelope.name;
    if (amountEl) amountEl.textContent = `$${(envelope.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

    if (goalCard) {
        if (envelope.goal && envelope.goal > 0) {
            const progress = Math.min(100, ((envelope.amount || 0) / envelope.goal) * 100);
            goalCard.innerHTML = `
                <div class="account-quick-goal-header">
                    <span>Target: $${envelope.goal.toLocaleString()}</span>
                    <span>${progress.toFixed(0)}% reached</span>
                </div>
                <div class="account-quick-goal-bar">
                    <div class="account-quick-goal-fill" style="width: ${progress}%;"></div>
                </div>
            `;
            goalCard.style.display = 'block';
        } else {
            goalCard.style.display = 'none';
        }
    }

    // Set actions
    const addBtn = document.getElementById('quickActionAddBtn');
    const withdrawBtn = document.getElementById('quickActionWithdrawBtn');
    const transferBtn = document.getElementById('quickActionTransferBtn');

    if (addBtn) {
        addBtn.onclick = () => {
            closeModal('accountQuickModal');
            showAddModal(envelope.id);
        };
    }
    if (withdrawBtn) {
        withdrawBtn.onclick = () => {
            closeModal('accountQuickModal');
            showWithdrawModal(envelope.id);
        };
    }
    if (transferBtn) {
        transferBtn.onclick = () => {
            closeModal('accountQuickModal');
            showTransferModal(envelope.id);
        };
    }

    modal.classList.remove('hidden');
    document.body.classList.add('modal-open');
}

// ==================== MODALS ====================

function showAddModal(preselectedEnvelopeId = null) {
    if (!isLoggedIn) {
        showToast('Please log in');
        return;
    }

    document.getElementById('addAmount').value = '';
    document.getElementById('savingGoalCheck').checked = false;
    document.getElementById('savingGoalGroup').classList.add('hidden');
    document.getElementById('savingGoalAmount').value = '';

    document.getElementById('addToSavings').checked = true;
    toggleAddDestination();

    populateSelects(preselectedEnvelopeId);

    const modal = document.getElementById('addModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function showWithdrawModal(preselectedEnvelopeId = null) {
    if (!isLoggedIn) {
        showToast('Please log in');
        return;
    }

    document.getElementById('withdrawAmount').value = '';
    populateSelects(preselectedEnvelopeId);

    const modal = document.getElementById('withdrawModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function showTransferModal(preselectedFromId = null) {
    if (!isLoggedIn) {
        showToast('Please log in');
        return;
    }

    const amountInput = document.getElementById('transferAmount');
    if (amountInput) amountInput.value = '';

    populateTransferSelects(preselectedFromId);

    const modal = document.getElementById('transferModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function closeModal(modalId) {
    if (modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('hidden');
        }
    } else {
        document.querySelectorAll('.modal').forEach(m => {
            m.classList.add('hidden');
        });
    }

    // Only remove modal-open if no visible modals remain
    const anyModalOpen = document.querySelectorAll('.modal:not(.hidden)').length > 0;
    if (!anyModalOpen) {
        document.body.classList.remove('modal-open');
    }
}

function toggleAddDestination() {
    const isSavings = document.getElementById('addToSavings').checked;
    const savingsGroup = document.getElementById('savingsSelectGroup');
    const goalsGroup = document.getElementById('goalsSelectGroup');
    const goalCheckGroup = document.getElementById('goalCheckGroup');

    if (savingsGroup) savingsGroup.classList.toggle('hidden', !isSavings);
    if (goalsGroup) goalsGroup.classList.toggle('hidden', isSavings);
    if (goalCheckGroup) goalCheckGroup.classList.toggle('hidden', !isSavings);
}

function toggleSavingGoal() {
    const isChecked = document.getElementById('savingGoalCheck').checked;
    const group = document.getElementById('savingGoalGroup');
    if (group) group.classList.toggle('hidden', !isChecked);
}

// ==================== SELECTS ====================

function populateSelects(preselectedEnvelopeId = null) {
    const addSavingsSelect = document.getElementById('addSavingsSelect');
    const addGoalSelect = document.getElementById('addGoalSelect');
    const withdrawSelect = document.getElementById('withdrawEnvelope');

    // Add to Savings select
    if (addSavingsSelect) {
        addSavingsSelect.innerHTML = '';
        if (envelopes.length === 0) {
            const option = document.createElement('option');
            option.textContent = 'No accounts available';
            addSavingsSelect.appendChild(option);
        } else {
            envelopes.forEach(env => {
                const option = document.createElement('option');
                option.value = env.id;
                option.textContent = `${env.name} ($${(env.amount || 0).toFixed(2)})`;
                if (preselectedEnvelopeId && env.id === preselectedEnvelopeId) {
                    option.selected = true;
                }
                addSavingsSelect.appendChild(option);
            });
        }
    }

    // Add to Goals select
    if (addGoalSelect) {
        addGoalSelect.innerHTML = '';
        if (goals.length === 0) {
            const option = document.createElement('option');
            option.textContent = 'No goals available';
            addGoalSelect.appendChild(option);
        } else {
            goals.forEach(goal => {
                const option = document.createElement('option');
                option.value = goal.id;
                const savedVal = (goal.saved || 0).toFixed(2);
                const targetVal = (goal.target || 0).toFixed(2);
                option.textContent = `${goal.emoji || '🎯'} ${goal.name} ($${savedVal} / $${targetVal})`;
                addGoalSelect.appendChild(option);
            });
        }
    }

    // Withdraw select
    if (withdrawSelect) {
        withdrawSelect.innerHTML = '';
        if (envelopes.length === 0) {
            const option = document.createElement('option');
            option.textContent = 'No accounts available';
            withdrawSelect.appendChild(option);
        } else {
            envelopes.forEach(env => {
                const option = document.createElement('option');
                option.value = env.id;
                option.textContent = `${env.name} ($${(env.amount || 0).toFixed(2)})`;
                if (preselectedEnvelopeId && env.id === preselectedEnvelopeId) {
                    option.selected = true;
                }
                withdrawSelect.appendChild(option);
            });
        }
        withdrawSelect.onchange = updateMaxAvailable;
        updateMaxAvailable();
    }
}

function populateTransferSelects(preselectedFromId = null) {
    const fromSelect = document.getElementById('transferFrom');
    const toSelect = document.getElementById('transferTo');

    if (!fromSelect || !toSelect) return;

    fromSelect.innerHTML = '';
    toSelect.innerHTML = '';

    if (!envelopes || envelopes.length === 0) {
        const option = document.createElement('option');
        option.textContent = 'No accounts';
        fromSelect.appendChild(option.cloneNode(true));
        toSelect.appendChild(option.cloneNode(true));
        return;
    }

    if (envelopes.length < 2) {
        const option = document.createElement('option');
        option.textContent = 'Need 2+ accounts';
        fromSelect.appendChild(option.cloneNode(true));
        toSelect.appendChild(option.cloneNode(true));
        return;
    }

    envelopes.forEach((env) => {
        const optionFrom = document.createElement('option');
        optionFrom.value = env.id;
        optionFrom.textContent = `${env.name} ($${(env.amount || 0).toFixed(2)})`;
        if (preselectedFromId && env.id === preselectedFromId) {
            optionFrom.selected = true;
        }
        fromSelect.appendChild(optionFrom);

        const optionTo = document.createElement('option');
        optionTo.value = env.id;
        optionTo.textContent = `${env.name} ($${(env.amount || 0).toFixed(2)})`;
        toSelect.appendChild(optionTo);
    });

    // Default 'to' to different account
    if (fromSelect.selectedIndex === 0 && envelopes.length >= 2) {
        toSelect.selectedIndex = 1;
    } else if (fromSelect.selectedIndex === toSelect.selectedIndex && envelopes.length >= 2) {
        toSelect.selectedIndex = (fromSelect.selectedIndex + 1) % envelopes.length;
    }
}

function updateMaxAvailable() {
    const select = document.getElementById('withdrawEnvelope');
    const maxDiv = document.getElementById('maxAvailable');
    const goalInfo = document.getElementById('goalInfo');

    if (!select) return;

    const envelope = envelopes.find(e => e.id === select.value);
    if (envelope) {
        if (maxDiv) maxDiv.textContent = `Max available: $${(envelope.amount || 0).toFixed(2)}`;

        if (goalInfo) {
            if (envelope.goal && envelope.goal > 0) {
                goalInfo.textContent = `⚠️ Active goal: $${envelope.goal.toFixed(2)}`;
                goalInfo.classList.remove('hidden');
            } else {
                goalInfo.classList.add('hidden');
            }
        }
    }
}

// ==================== TRANSACTIONS ====================

async function confirmAdd() {
    const amountInput = document.getElementById('addAmount');
    const isSavings = document.getElementById('addToSavings').checked;

    if (!amountInput) return;

    const amount = roundMoney(parseFloat(amountInput.value));

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Please enter a valid amount');
        return;
    }

    if (isSavings) {
        const envelopeSelect = document.getElementById('addSavingsSelect');
        const goalCheck = document.getElementById('savingGoalCheck');
        const goalAmountInput = document.getElementById('savingGoalAmount');

        if (!envelopeSelect) return;

        const envelopeId = envelopeSelect.value;
        const envelope = envelopes.find(e => e.id === envelopeId);

        if (!envelope) return;

        envelope.amount = roundMoney((envelope.amount || 0) + amount);

        if (goalCheck && goalCheck.checked && goalAmountInput) {
            const goalAmount = roundMoney(parseFloat(goalAmountInput.value));
            if (goalAmount && goalAmount > 0) {
                envelope.goal = goalAmount;
            }
        }

        try {
            await saveToStore('envelopes', envelope);
            await addNotification(
                'add',
                'Money Added',
                `Added $${amount.toFixed(2)} to ${envelope.name}`,
                amount
            );
            updateTotal();
            populateSelects();
            renderSavingsCards();
            showToast(`Added $${amount.toFixed(2)} to ${envelope.name}`);
            updateActivity();

            closeModal('addModal');
            amountInput.value = '';
        } catch (error) {
            console.error('Error:', error);
            showToast('Error saving data');
        }
    } else {
        const goalSelect = document.getElementById('addGoalSelect');
        if (!goalSelect || goals.length === 0) {
            showToast('No goals available');
            return;
        }

        const goalId = goalSelect.value;
        const goal = goals.find(g => g.id === goalId);

        if (!goal) return;

        goal.saved = roundMoney((goal.saved || 0) + amount);

        const wasCompleted = goal.saved >= goal.target && !goal.completedAt;
        if (wasCompleted) {
            goal.completedAt = new Date().toISOString();
            await addNotification(
                'goal',
                'Goal Completed! 🎉',
                `Congratulations! You've reached your goal for ${goal.name}`,
                goal.saved
            );
        }

        try {
            await saveToStore('goals', goal);
            if (!wasCompleted) {
                await addNotification(
                    'goal',
                    'Goal Progress!',
                    `Added $${amount.toFixed(2)} to ${goal.name}. Total: $${goal.saved.toFixed(2)}`,
                    amount
                );
            }
            populateSelects();
            showToast(`Added $${amount.toFixed(2)} to goal ${goal.name}`);
            updateActivity();

            closeModal('addModal');
            amountInput.value = '';
        } catch (error) {
            console.error('Error:', error);
            showToast('Error saving data');
        }
    }
}

async function confirmWithdraw() {
    const amountInput = document.getElementById('withdrawAmount');
    const envelopeSelect = document.getElementById('withdrawEnvelope');

    if (!amountInput || !envelopeSelect) return;

    const amount = roundMoney(parseFloat(amountInput.value));
    const envelopeId = envelopeSelect.value;

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Please enter a valid amount');
        return;
    }

    const envelope = envelopes.find(e => e.id === envelopeId);
    if (!envelope) return;

    if (amount > (envelope.amount || 0)) {
        showErrorModal(envelope.name, envelope.amount || 0, amount);
        return;
    }

    if (envelope.goal && envelope.goal > 0 && envelope.amount < envelope.goal) {
        pendingWithdrawal = { envelope, amount };
        showGoalWarning(envelope);
        return;
    }

    await processWithdrawal(envelope, amount);
    closeModal('withdrawModal');
    amountInput.value = '';
}

function showGoalWarning(envelope) {
    const warningEl = document.getElementById('warningGoalAmount');
    if (warningEl) {
        warningEl.textContent = `$${(envelope.goal || 0).toFixed(2)}`;
    }
    const modal = document.getElementById('goalWarningModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function closeGoalWarning() {
    const modal = document.getElementById('goalWarningModal');
    if (modal) {
        modal.classList.add('hidden');
    }
    const anyModalOpen = document.querySelectorAll('.modal:not(.hidden)').length > 0;
    if (!anyModalOpen) {
        document.body.classList.remove('modal-open');
    }
    pendingWithdrawal = null;
}

async function confirmWithdrawAnyway() {
    if (pendingWithdrawal) {
        await processWithdrawal(pendingWithdrawal.envelope, pendingWithdrawal.amount);
        closeGoalWarning();
        closeModal('withdrawModal');
        const amountInput = document.getElementById('withdrawAmount');
        if (amountInput) amountInput.value = '';
    }
}

async function processWithdrawal(envelope, amount) {
    envelope.amount = roundMoney((envelope.amount || 0) - amount);

    try {
        await saveToStore('envelopes', envelope);
        await addNotification(
            'withdraw',
            'Money Withdrawn',
            `Withdrew $${amount.toFixed(2)} from ${envelope.name}`,
            amount
        );
        updateTotal();
        populateSelects();
        renderSavingsCards();
        showToast(`Withdrew $${amount.toFixed(2)} from ${envelope.name}`);
        updateActivity();
    } catch (error) {
        console.error('Error:', error);
        showToast('Error saving data');
    }
}

async function confirmTransfer() {
    const fromSelect = document.getElementById('transferFrom');
    const toSelect = document.getElementById('transferTo');
    const amountInput = document.getElementById('transferAmount');

    if (!fromSelect || !toSelect || !amountInput) {
        showToast('Error: Form not found');
        return;
    }

    const fromId = fromSelect.value;
    const toId = toSelect.value;
    const amount = roundMoney(parseFloat(amountInput.value));

    if (fromId === toId) {
        showToast('Select different accounts');
        return;
    }

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Please enter a valid amount');
        return;
    }

    const fromEnvelope = envelopes.find(e => e.id === fromId);
    const toEnvelope = envelopes.find(e => e.id === toId);

    if (!fromEnvelope || !toEnvelope) {
        showToast('Accounts not found');
        return;
    }

    if (amount > (fromEnvelope.amount || 0)) {
        showToast('Insufficient funds');
        return;
    }

    fromEnvelope.amount = roundMoney((fromEnvelope.amount || 0) - amount);
    toEnvelope.amount = roundMoney((toEnvelope.amount || 0) + amount);

    try {
        await saveToStore('envelopes', fromEnvelope);
        await saveToStore('envelopes', toEnvelope);
        await addNotification(
            'transfer',
            'Transfer Completed',
            `Transferred $${amount.toFixed(2)} from ${fromEnvelope.name} to ${toEnvelope.name}`,
            amount
        );
        updateTotal();
        populateSelects();
        renderSavingsCards();
        showToast(`Transferred $${amount.toFixed(2)}`);
        updateActivity();

        closeModal('transferModal');
        amountInput.value = '';
    } catch (error) {
        console.error('Error transferring:', error);
        showToast('Error transferring funds');
    }
}

// ==================== NOTIFICATIONS ====================

async function addNotification(type, title, description, amount = null) {
    if (!db || !db.objectStoreNames.contains('notifications')) return;

    const notification = {
        type: type,
        title: title,
        description: description,
        amount: amount,
        date: new Date().toISOString(),
        read: false
    };

    try {
        await saveToStore('notifications', notification);
    } catch (error) {
        console.error('Error saving notification:', error);
    }
}

// ==================== ERROR MODAL ====================

function showErrorModal(envelopeName, available, attempted) {
    const errorAvailable = document.getElementById('errorAvailable');
    const errorAttempted = document.getElementById('errorAttempted');
    const errorModal = document.getElementById('errorModal');

    if (errorAvailable) errorAvailable.textContent = `$${Number(available).toFixed(2)}`;
    if (errorAttempted) errorAttempted.textContent = `$${Number(attempted).toFixed(2)}`;
    if (errorModal) {
        errorModal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function closeErrorModal() {
    const errorModal = document.getElementById('errorModal');
    if (errorModal) {
        errorModal.classList.add('hidden');
    }
    const anyModalOpen = document.querySelectorAll('.modal:not(.hidden)').length > 0;
    if (!anyModalOpen) {
        document.body.classList.remove('modal-open');
    }
}

// ==================== UTILITIES ====================

function roundMoney(val) {
    return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function saveToStore(storeName, data) {
    return new Promise((resolve, reject) => {
        if (!db) {
            reject(new Error('DB not initialized'));
            return;
        }

        if (!db.objectStoreNames.contains(storeName)) {
            reject(new Error(`Object store ${storeName} does not exist`));
            return;
        }

        try {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const request = store.put(data);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        } catch (error) {
            reject(error);
        }
    });
}

async function getAllFromStore(storeName) {
    return new Promise((resolve) => {
        if (!db) {
            resolve([]);
            return;
        }

        if (!db.objectStoreNames.contains(storeName)) {
            resolve([]);
            return;
        }

        try {
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => resolve([]);
        } catch (error) {
            resolve([]);
        }
    });
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) {
        alert(message);
        return;
    }

    toast.textContent = message;
    toast.classList.remove('hidden');

    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Session activity listeners
document.addEventListener('click', updateActivity);
document.addEventListener('touchstart', updateActivity);
document.addEventListener('keydown', updateActivity);

// Close modal on click outside dialog
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        const modalId = e.target.id;
        if (modalId === 'errorModal') {
            closeErrorModal();
        } else if (modalId === 'goalWarningModal') {
            closeGoalWarning();
        } else {
            closeModal(modalId);
        }
    }
});

// Register Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then((registration) => {
                console.log('SW registered:', registration.scope);
            })
            .catch((error) => {
                console.log('Error registering SW:', error);
            });
    });
}