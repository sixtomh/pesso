// ==================== CONFIGURACIÓN ====================
const DB_NAME = 'PessoDB';
const DB_VERSION = 5;
const PRIMARY_COLOR = '#1C5CCF';

let db = null;
let envelopes = [];
let goals = [];
let currentPin = '';
let userName = 'Maria';
let isLoggedIn = false;
let pendingWithdrawal = null;
let transferSwapDeg = 0;

// ==================== INICIALIZACIÓN ====================

// Variables para creación de sobres
let selectedEnvelopeEmoji = 'cash-outline';

// Helpers para iconos
function isEmoji(str) {
    if (!str) return false;
    return !/^[a-z0-9-]+$/.test(str);
}

function getEnvelopeEmoji(icon) {
    if (!icon) return '💰';
    if (isEmoji(icon)) return icon;
    
    const mapping = {
        'cash-outline': '💵',
        'card-outline': '💳',
        'wallet-outline': '👛',
        'cart-outline': '🛒',
        'home-outline': '🏠',
        'car-outline': '🚗',
        'airplane-outline': '✈️',
        'gift-outline': '🎁',
        'heart-outline': '❤️',
        'construct-outline': '🛠️',
        'school-outline': '🎓',
        'fast-food-outline': '🍔',
        'trending-up-outline': '📈',
        'umbrella-outline': '☔',
        'game-controller-outline': '🎮',
        'medkit-outline': '🏥'
    };
    const clean = icon.replace('-outline', '');
    const cleanMapping = {
        'cash': '💵',
        'card': '💳',
        'wallet': '👛',
        'cart': '🛒',
        'home': '🏠',
        'car': '🚗',
        'airplane': '✈️',
        'gift': '🎁',
        'heart': '❤️',
        'construct': '🛠️',
        'school': '🎓',
        'fast-food': '🍔',
        'trending-up': '📈',
        'umbrella': '☔',
        'game-controller': '🎮',
        'medkit': '🏥',
        'medical': '🏥',
        'fitness': '🏋️',
        'cafe': '☕'
    };
    return mapping[icon] || cleanMapping[clean] || '📁';
}

function roundMoney(val) {
    return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

document.addEventListener('DOMContentLoaded', () => {
    initApp();
    initEnvelopeIconPicker();
});

// ==================== ENVELOPE / ACCOUNT MANAGEMENT (v1.3.7) ====================
let selectedEnvelopeIcon = 'cash';

function initEnvelopeIconPicker() {
    const picker = document.getElementById('envelopeIconPicker');
    if (!picker) return;
    picker.querySelectorAll('.icon-choice').forEach(choice => {
        choice.onclick = () => {
            picker.querySelectorAll('.icon-choice').forEach(c => c.classList.remove('selected'));
            choice.classList.add('selected');
            selectedEnvelopeIcon = choice.getAttribute('data-icon') || 'cash';
        };
    });
}

function setSelectedEnvelopeIcon(iconName) {
    selectedEnvelopeIcon = iconName || 'cash';
    const picker = document.getElementById('envelopeIconPicker');
    if (!picker) return;
    picker.querySelectorAll('.icon-choice').forEach(choice => {
        if (choice.getAttribute('data-icon') === selectedEnvelopeIcon) {
            choice.classList.add('selected');
        } else {
            choice.classList.remove('selected');
        }
    });
}

function openEnvelopeModal(envelopeId = null) {
    if (!isLoggedIn) {
        showToast('You must log in');
        return;
    }

    const modal = document.getElementById('envelopeModal');
    const titleEl = document.getElementById('envelopeModalTitle');
    const idInput = document.getElementById('envelopeEditId');
    const nameInput = document.getElementById('envelopeName');
    const goalInput = document.getElementById('envelopeGoal');

    if (!modal) return;

    if (envelopeId) {
        const envelope = envelopes.find(e => String(e.id) === String(envelopeId));
        if (!envelope) return;

        if (titleEl) titleEl.textContent = 'Edit Account';
        if (idInput) idInput.value = envelope.id;
        if (nameInput) nameInput.value = envelope.name || '';
        if (goalInput) goalInput.value = envelope.goal ? envelope.goal : '';
        setSelectedEnvelopeIcon(envelope.icon || 'cash');
    } else {
        if (titleEl) titleEl.textContent = 'New Account';
        if (idInput) idInput.value = '';
        if (nameInput) nameInput.value = '';
        if (goalInput) goalInput.value = '';
        setSelectedEnvelopeIcon('cash');
    }

    modal.classList.remove('hidden', 'closing');
    document.body.classList.add('modal-open');
    if (nameInput) {
        setTimeout(() => nameInput.focus(), 150);
    }
}

function showCreateEnvelopeModal() {
    openEnvelopeModal();
}

async function saveEnvelope() {
    const idInput = document.getElementById('envelopeEditId');
    const nameInput = document.getElementById('envelopeName');
    const goalInput = document.getElementById('envelopeGoal');

    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
        showToast('Please enter an account name');
        if (nameInput) nameInput.focus();
        return;
    }

    if (name.toLowerCase() === 'wallet') {
        showToast('Name "Wallet" is reserved');
        return;
    }

    const editId = idInput ? idInput.value.trim() : '';
    const goalRaw = goalInput && goalInput.value ? parseFloat(goalInput.value) : null;
    const goalVal = (goalRaw && !isNaN(goalRaw) && goalRaw > 0) ? roundMoney(goalRaw) : null;

    try {
        if (editId) {
            const envelope = envelopes.find(e => String(e.id) === String(editId));
            if (!envelope) {
                showToast('Account not found');
                return;
            }
            envelope.name = name;
            envelope.icon = selectedEnvelopeIcon;
            envelope.goal = goalVal;

            await saveToStore('envelopes', envelope);
            await addNotification(
                'account_updated',
                'Account Updated',
                `Updated account "${name}"`
            );
            showToast('Account updated successfully');
        } else {
            const newEnvelope = {
                id: 'env_' + Date.now().toString(),
                name: name,
                icon: selectedEnvelopeIcon,
                amount: 0,
                goal: goalVal
            };
            envelopes.push(newEnvelope);
            await saveToStore('envelopes', newEnvelope);
            await addNotification(
                'account_created',
                'New Account Created',
                `Created new account "${name}"`
            );
            showToast('Account created successfully');
        }

        closeModal('envelopeModal');
        await syncAllData(true);
        renderSavingsCards();
        populateSelects();
        updateTotal();
        updateActivity();
    } catch (error) {
        console.error('Error saving account:', error);
        showToast('Error saving account');
    }
}

function saveNewEnvelope() {
    return saveEnvelope();
}

// Eliminar sobre de forma segura, transfiriendo su dinero a Wallet
async function confirmDeleteEnvelope(event, id) {
    if (event && typeof event.stopPropagation === 'function') {
        event.stopPropagation(); // Prevenir abrir otras acciones de la tarjeta
    }

    const env = envelopes.find(e => String(e.id) === String(id));
    if (!env) return;

    if (id === 'wallet') {
        showToast('Cannot delete default Wallet');
        return;
    }

    const envAmount = parseFloat(env.amount) || 0;
    const confirmMsg = `Are you sure you want to delete "${env.name}"? Any remaining balance ($${envAmount.toFixed(2)}) will be transferred to your Wallet.`;
    if (confirm(confirmMsg)) {
        try {
            let wallet = envelopes.find(e => e.id === 'wallet');
            if (!wallet) {
                wallet = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
                envelopes.push(wallet);
            }
            if (envAmount > 0) {
                wallet.amount = Math.round(((parseFloat(wallet.amount) || 0) + envAmount) * 100) / 100;
                await saveToStore('envelopes', wallet);
            }

            await deleteFromStore('envelopes', id);
            envelopes = envelopes.filter(e => String(e.id) !== String(id));

            const notifTitle = 'Envelope Deleted';
            const notifDesc = `Deleted envelope "${env.name}", transferred $${envAmount.toFixed(2)} to Wallet`;
            await addNotification('envelope_deleted', notifTitle, notifDesc, envAmount);

            await syncAllData(true);
            showToast(`Deleted "${env.name}" successfully`);
            updateActivity();
        } catch (error) {
            console.error('Error deleting envelope:', error);
            showToast('Error deleting envelope');
        }
    }
}

async function initApp() {
    try {
        applyTheme();

        // Verificar sesión primero
        if (!checkSession()) {
            console.log('No hay sesión válida, redirigiendo a login...');
            window.location.href = 'login.html';
            return;
        }

        // Si hay sesión, marcar como logueado
        login();

        // Inicializar DB
        await initDB();

        // Cargar datos
        await loadData();

        // Marcar como logueado
        isLoggedIn = true;

        // Actualizar UI
        populateSelects();
        renderSavingsCards();
        renderHomeGoals();
        await renderHomeRecentActivity();
        updateUserName();
        updateActivity();

        // ==================== INICIALIZACIÓN DE SUBMÓDULOS SPA ====================
        if (typeof window.initGoals === 'function') {
            await window.initGoals();
        }
        if (typeof window.initTransfer === 'function') {
            await window.initTransfer();
        }
        if (typeof window.initAlerts === 'function') {
            await window.initAlerts();
        }

        // Navegar a la pantalla inicial según el hash de la URL
        handleRoute();

        console.log('App inicializada correctamente. Usuario:', userName);

    } catch (error) {
        console.error('Error inicializando app:', error);
    }
}

// ==================== SPA ROUTING & SCREEN MANAGEMENT ====================
let currentActiveScreen = 'home';

function navigateToScreen(screenName, updateHistory = true) {
    if (screenName === 'transfer') {
        window.location.href = 'transfer.html';
        return;
    }

    const validScreens = ['home', 'goals', 'activity'];
    if (!validScreens.includes(screenName)) {
        screenName = 'home';
    }

    currentActiveScreen = screenName;

    // 1. Alternar visibilidad de pantallas
    document.querySelectorAll('.screen-content').forEach(screen => {
        screen.classList.remove('active');
    });
    const targetScreen = document.getElementById(`screen-${screenName}`);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }

    // 2. Clases de pantalla en body
    document.body.classList.remove('screen-transfer-active');

    if (screenName === 'goals') {
        document.body.classList.add('screen-goals-active');
    } else {
        document.body.classList.remove('screen-goals-active');
    }

    // Actualizar barra superior iOS
    const topNav = document.getElementById('iosTopNav');
    const iosTitle = document.getElementById('iosNavTitle');
    const fabGoal = document.getElementById('fabAddGoal');

    if (topNav) {
        topNav.style.display = 'flex';
    }
    if (iosTitle) {
        if (screenName === 'home') iosTitle.textContent = 'Money';
        else if (screenName === 'goals') iosTitle.textContent = 'Goals';
        else if (screenName === 'activity') iosTitle.textContent = 'Activity';
    }
    if (fabGoal) {
        fabGoal.style.setProperty('display', screenName === 'goals' ? 'flex' : 'none', 'important');
    }

    // 3. Actualizar estado activo en la barra flotante
    document.querySelectorAll('.floating-navbar .nav-item').forEach(item => {
        const itemScreen = item.getAttribute('data-screen');
        if (itemScreen && itemScreen === screenName) {
            item.classList.add('active');
        } else if (itemScreen) {
            item.classList.remove('active');
        }
    });

    // Actualizar iconos activos (relleno vs outline)
    const iconHome = document.getElementById('navIcon-home');
    const iconGoals = document.getElementById('navIcon-goals');
    const iconActivity = document.getElementById('navIcon-activity');

    if (iconHome) iconHome.setAttribute('name', screenName === 'home' ? 'home' : 'home-outline');
    if (iconGoals) iconGoals.setAttribute('name', screenName === 'goals' ? 'flag' : 'flag-outline');
    if (iconActivity) iconActivity.setAttribute('name', screenName === 'activity' ? 'time' : 'time-outline');

    // 4. Actualizar historial de URL
    if (updateHistory) {
        const targetHash = screenName === 'home' ? '' : `#${screenName}`;
        if (window.location.hash !== targetHash) {
            history.pushState(null, '', targetHash || window.location.pathname);
        }
    }

    // 5. Scroll arriba instantáneo
    window.scrollTo({ top: 0, behavior: 'instant' });
    handleIosScrollTitle();

    // 6. Refrescar datos de la vista correspondiente
    if (screenName === 'home') {
        loadData().then(() => {
            renderSavingsCards();
            renderHomeGoals();
            renderHomeRecentActivity();
            updateTotal();
        });
    } else if (screenName === 'goals') {
        if (typeof window.refreshGoals === 'function') {
            window.refreshGoals();
        }
    } else if (screenName === 'activity') {
        if (typeof window.refreshAlerts === 'function') {
            window.refreshAlerts();
        }
    }

    updateUserName();
}

function handleIosScrollTitle() {
    const topNav = document.getElementById('iosTopNav');
    if (!topNav) return;
    if (window.scrollY > 25) {
        topNav.classList.add('scrolled');
    } else {
        topNav.classList.remove('scrolled');
    }
}
window.addEventListener('scroll', handleIosScrollTitle, { passive: true });

function handleRoute() {
    const hash = window.location.hash.replace('#', '').toLowerCase();
    if (hash === 'goals' || hash === 'transfer' || hash === 'activity') {
        navigateToScreen(hash, false);
    } else {
        navigateToScreen('home', false);
    }
}

window.addEventListener('popstate', handleRoute);
window.addEventListener('hashchange', handleRoute);
window.navigateToScreen = navigateToScreen;

function applyTheme() {
    const theme = localStorage.getItem('pesso_theme') || 'system';
    let isDark = false;
    if (theme === 'dark') {
        isDark = true;
    } else if (theme === 'light') {
        isDark = false;
    } else {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
}

// Escuchar cambios automáticos del tema del sistema operativo
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    applyTheme();
});

function showMainApp() {
    const loginScreen = document.getElementById('loginScreen');
    const mainApp = document.getElementById('mainApp');
    if (loginScreen) loginScreen.classList.add('hidden');
    if (mainApp) mainApp.classList.remove('hidden');
    isLoggedIn = true;
}

function updateUserName() {
    const savedName = localStorage.getItem('pesso_user') || 'Maria';
    const initial = savedName.charAt(0).toUpperCase();
    const savedColor = localStorage.getItem('pesso_avatar_color') || '#00D6C2';

    // Update early-user-styles if present to prevent !important style conflict
    const earlyStyle = document.getElementById('early-user-styles');
    if (earlyStyle) {
        earlyStyle.textContent = `.header-avatar { background: ${savedColor} !important; }`;
    }

    document.querySelectorAll('.header-avatar').forEach(avatarBtn => {
        avatarBtn.style.setProperty('background', savedColor, 'important');
    });

    const savedEmoji = localStorage.getItem('pesso_avatar_emoji');
    document.querySelectorAll('#headerAvatarInitial, .header-avatar span').forEach(initialEl => {
        initialEl.textContent = savedEmoji || initial;
        if (savedEmoji) {
            initialEl.style.fontSize = '22px';
        } else {
            initialEl.style.fontSize = '';
        }
    });
}

// ==================== SESIÓN ====================

function checkSession() {
    const session = localStorage.getItem('pesso_session');
    const lastActivity = parseInt(localStorage.getItem('pesso_last_activity') || '0', 10) || 0;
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
    localStorage.setItem('pesso_last_activity', Date.now().toString());
    isLoggedIn = true;
}

// ==================== BASE DE DATOS ====================

async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Error opening DB:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            window.db = db;
            console.log('DB opened successfully, version:', DB_VERSION);
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            console.log('Updating DB a versión:', event.newVersion);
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
        let savedEnvelopes = await getAllFromStore('envelopes');
        let walletEnv = savedEnvelopes.find(e => e.id === 'wallet');

        if (!walletEnv) {
            // Si no hay wallet, crear una por defecto con saldo 0
            const wallet = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
            await saveToStore('envelopes', wallet);
            savedEnvelopes.push(wallet);
        }

        envelopes = savedEnvelopes;

        const savedGoals = await getAllFromStore('goals');
        const now = new Date();
        const validGoals = [];

        for (const goal of savedGoals) {
            const saved = goal.saved || 0;
            const target = goal.target || 1;
            const isCompleted = saved >= target;

            if (isCompleted && goal.completedAt) {
                const completedDate = new Date(goal.completedAt);
                const daysSinceCompleted = Math.floor((now - completedDate) / (1000 * 60 * 60 * 24));
                if (daysSinceCompleted > 7) {
                    try {
                        if (goal.saved > 0) {
                            let wallet = savedEnvelopes.find(e => e.id === 'wallet');
                            if (wallet) {
                                wallet.amount = Math.round((wallet.amount + goal.saved) * 100) / 100;
                                await saveToStore('envelopes', wallet);
                            }
                            await addNotification('transfer', 'Goal Auto-Archived', `Completed goal "${goal.name}" auto-archived. Transferred remaining $${goal.saved.toFixed(2)} to Wallet`, goal.saved);
                        }
                        await deleteFromStore('goals', goal.id);
                    } catch (err) {
                        console.error('Error auto-archiving goal:', err);
                    }
                    continue;
                }
            }
            validGoals.push(goal);
        }

        goals = validGoals;

        updateTotal();

    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// ==================== GLOBAL SPA SYNCHRONIZATION ====================
async function syncAllData(preserveTransferSelection = true) {
    try {
        await loadData();
        renderSavingsCards();
        renderHomeGoals();
        await renderHomeRecentActivity();
        populateSelects();
        populateTransferSelects();
        updateUserName();

        if (typeof window.refreshGoals === 'function') {
            await window.refreshGoals();
        }
        if (typeof window.refreshTransfer === 'function') {
            await window.refreshTransfer(preserveTransferSelection);
        }
        if (typeof window.refreshAlerts === 'function') {
            await window.refreshAlerts();
        }
    } catch (err) {
        console.error('Error syncing all data:', err);
    }
}
window.syncAllData = syncAllData;

// ==================== HOME ====================

function updateTotal() {
    const totalEnvelopes = envelopes.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
    const totalGoals = goals.reduce((sum, g) => sum + (parseFloat(g.saved) || 0), 0);
    const total = totalEnvelopes + totalGoals;
    const formatted = total.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const isHidden = localStorage.getItem('pesso_hide_balance') === 'true';
    const balanceEl = document.getElementById('totalBalance');
    const toggleIcon = document.getElementById('toggleBalanceIcon');

    if (balanceEl) {
        if (isHidden) {
            balanceEl.textContent = '$••••';
            balanceEl.style.opacity = '0.7';
        } else {
            balanceEl.textContent = `$${formatted}`;
            balanceEl.style.opacity = '1';
        }
    }

    if (toggleIcon) {
        if (isHidden) {
            toggleIcon.setAttribute('name', 'eye-off-outline');
        } else {
            toggleIcon.setAttribute('name', 'eye-outline');
        }
    }

    localStorage.setItem('pesso_balance', formatted);
}

function toggleBalanceVisibility() {
    const isHidden = localStorage.getItem('pesso_hide_balance') === 'true';
    localStorage.setItem('pesso_hide_balance', (!isHidden).toString());
    updateTotal();
}

async function getRecentTransactions(days = 30) {
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
    return new Promise((resolve) => {
        if (!db || !db.objectStoreNames.contains('notifications')) {
            resolve([]);
            return;
        }
        try {
            const tx = db.transaction('notifications', 'readonly');
            const store = tx.objectStore('notifications');
            const request = store.getAll();
            request.onsuccess = () => {
                const allNotifications = request.result || [];
                const cutoffDate = new Date();
                cutoffDate.setDate(cutoffDate.getDate() - days);
                const filtered = allNotifications
                    .filter(n => new Date(n.date) >= cutoffDate)
                    .sort((a, b) => new Date(b.date) - new Date(a.date));
                resolve(filtered);
            };
            request.onerror = () => resolve([]);
        } catch (error) {
            resolve([]);
        }
    });
}

function formatTimeAgo(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (!d || isNaN(d.getTime())) return '';
    const now = new Date();
    const diff = now - d;
    if (diff < 0) return 'Just now';
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}min`;
    if (hours < 24) return `${hours}h`;
    if (days < 7) return `${days}d`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getTransactionIcon(type) {
    const icons = {
        'add': 'arrow-down-outline',
        'withdraw': 'arrow-up-outline',
        'transfer': 'swap-horizontal-outline',
        'goal': 'trophy-outline',
        'goal_created': 'flag-outline',
        'goal_updated': 'create-outline',
        'goal_deleted': 'trash-outline',
        'envelope_created': 'folder-open-outline',
        'envelope_deleted': 'trash-outline',
        'account_created': 'folder-open-outline',
        'account_updated': 'create-outline',
        'account_deleted': 'trash-outline'
    };
    return icons[type] || 'notifications-outline';
}

function getTransactionColor(type) {
    const colors = {
        'add': 'bg-success',
        'withdraw': 'bg-danger',
        'transfer': 'bg-info',
        'goal': 'bg-primary',
        'goal_created': 'bg-warning',
        'goal_updated': 'bg-info',
        'goal_deleted': 'bg-danger',
        'envelope_created': 'bg-primary',
        'envelope_deleted': 'bg-danger',
        'account_created': 'bg-primary',
        'account_updated': 'bg-info',
        'account_deleted': 'bg-danger'
    };
    return colors[type] || 'bg-primary';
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

        // Determine colored circle class and content
        let iconBg = 'bg-primary';
        let iconHtml = '';

        if (env.id === 'wallet') {
            iconBg = 'bg-success';
            iconHtml = `<ion-icon name="wallet-outline"></ion-icon>`;
        } else {
            // custom envelope
            iconBg = 'bg-primary';
            const iconVal = env.icon || 'cash-outline';
            if (isEmoji(iconVal)) {
                iconHtml = `<span style="font-size: 20px;">${iconVal}</span>`;
            } else {
                iconHtml = `<ion-icon name="${iconVal}"></ion-icon>`;
            }
        }

        const displayName = env.id === 'wallet' ? 'Wallet' : env.name;
        const subtitleText = env.id === 'wallet' ? 'Available Balance' : 'Cash envelope';

        let deleteBtnHtml = '';
        if (env.id !== 'wallet') {
            deleteBtnHtml = `
                <button class="delete-envelope-btn" onclick="confirmDeleteEnvelope(event, '${env.id}')" title="Delete envelope">
                    <ion-icon name="trash-outline"></ion-icon>
                </button>
            `;
        }

        card.innerHTML = `
            <div class="ios-card-header compact">
                <div>
                    <div class="ios-card-title" style="display: flex; align-items: center; gap: 4px;">
                        <span>${escapeHtml(displayName)}</span>
                        <ion-icon name="chevron-forward-outline" style="font-size: 11px; opacity: 0.4; vertical-align: middle; margin-left: 2px;"></ion-icon>
                    </div>
                    <div class="ios-card-subtitle">${subtitleText}</div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                    ${deleteBtnHtml}
                    <div class="icon-box ${iconBg} compact-icon" style="display: flex; align-items: center; justify-content: center;">
                        ${iconHtml}
                    </div>
                </div>
            </div>
            <div class="ios-card-amount compact-amount">$${(parseFloat(env.amount) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        `;

        container.appendChild(card);
    });
}

function renderHomeGoals() {
    const container = document.getElementById('homeGoalsList');
    if (!container) return;

    container.innerHTML = '';

    const now = new Date();
    const activeGoals = goals.filter(goal => {
        const saved = goal.saved || 0;
        const target = goal.target || 1;
        const isCompleted = saved >= target;
        
        if (isCompleted && goal.completedAt) {
            const completedDate = new Date(goal.completedAt);
            const daysSinceCompleted = Math.floor((now - completedDate) / (1000 * 60 * 60 * 24));
            if (daysSinceCompleted > 7) {
                return false;
            }
        }
        return true;
    });

    // Sort by created date descending, or fallback to id
    const sortedGoals = [...activeGoals].sort((a, b) => {
        const getTime = (item) => {
            if (item.created) {
                const t = new Date(item.created).getTime();
                if (!isNaN(t)) return t;
            }
            const num = Number(item.id);
            if (!isNaN(num)) return num;
            const t2 = new Date(item.id).getTime();
            return !isNaN(t2) ? t2 : 0;
        };
        return getTime(b) - getTime(a);
    });

    const recentGoals = sortedGoals.slice(0, 3);

    const section = document.getElementById('homeGoalsSection');
    if (recentGoals.length === 0) {
        if (section) section.style.display = 'none';
        return;
    } else {
        if (section) section.style.display = 'block';
    }

    recentGoals.forEach(goal => {
        const card = document.createElement('div');
        card.className = 'ios-card savings-card';
        card.style.cursor = 'pointer';
        card.onclick = () => {
            navigateToScreen('goals');
        };

        const saved = goal.saved || 0;
        const target = goal.target || 1;
        const progress = Math.min(100, (saved / target) * 100);

        card.innerHTML = `
            <div class="ios-card-header compact" style="margin-bottom: 8px;">
                <div>
                    <div class="ios-card-title" style="font-size: 15px; font-weight: 700; color: var(--text); display: flex; align-items: center; gap: 4px;">
                        ${escapeHtml(goal.name)}
                        <ion-icon name="chevron-forward-outline" style="font-size: 11px; opacity: 0.4;"></ion-icon>
                    </div>
                    <div class="ios-card-subtitle" style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">Goal</div>
                </div>
                <div class="icon-box bg-primary compact-icon" style="font-size: 18px; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%); width: 32px; height: 32px; border-radius: 50%; color: white;">
                    <span>${goal.emoji || '🎯'}</span>
                </div>
            </div>
            <div class="ios-card-amount compact-amount" style="font-size: 17px; font-weight: 700; color: var(--text); margin-bottom: 8px;">$${saved.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
            <div class="savings-goal-indicator" style="margin-top: 6px;">
                <div style="background: var(--bg); height: 6px; border-radius: 3px; overflow: hidden; width: 100%;">
                    <div style="height: 100%; background: linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 100%); width: ${progress}%; border-radius: 3px;"></div>
                </div>
                <div style="font-size: 11px; color: var(--text-secondary); margin-top: 4px; font-weight: 500;">
                    ${progress.toFixed(0)}% of $${target.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </div>
            </div>
        `;

        container.appendChild(card);
    });
}

async function renderHomeRecentActivity() {
    const container = document.getElementById('homeRecentActivityList');
    if (!container) return;

    try {
        const recent = (await getRecentTransactions(30)).slice(0, 1);
        if (recent.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 18px 12px; text-align: center; color: var(--text-secondary); font-size: 14px;">
                    No recent activity yet
                </div>
            `;
            return;
        }

        container.innerHTML = recent.map(trx => {
            const date = new Date(trx.date);
            const timeStr = formatTimeAgo(date);
            const icon = getTransactionIcon(trx.type);
            const color = getTransactionColor(trx.type);

            let sign = '';
            let amountText = '';
            const isFinancialMovement = trx.type === 'add' || trx.type === 'withdraw' || trx.type === 'transfer' || trx.type === 'goal';
            const parsedAmount = parseFloat(trx.amount);
            if (isFinancialMovement && !isNaN(parsedAmount) && parsedAmount > 0) {
                if (trx.type === 'add' || trx.type === 'goal') sign = '+';
                else if (trx.type === 'withdraw') sign = '-';
                else sign = '↔';
                amountText = `$${parsedAmount.toFixed(2)}`;
            }

            const amountBadge = amountText ? `<span class="transaction-amount ${trx.type}">${sign}${amountText}</span>` : '';

            return `
                <div class="transaction-item" data-type="${trx.type}" onclick="navigateToScreen('activity')" style="cursor: pointer;">
                    <div class="transaction-icon ${color}">
                        <ion-icon name="${icon}"></ion-icon>
                    </div>
                    <div class="transaction-content">
                        <div class="transaction-header">
                            <span class="transaction-title">${escapeHtml(trx.title)}</span>
                            ${amountBadge}
                        </div>
                        <div class="transaction-desc">${escapeHtml(trx.description)}</div>
                        <div class="transaction-time">${timeStr}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error rendering home recent activity:', error);
    }
}

function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    return text
        .toString()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

let currentQuickEnvelopeId = null;

// Quick Actions Modal for Savings Accounts (v1.3.7)
function showQuickActions(envelopeId) {
    const envelope = envelopes.find(e => String(e.id) === String(envelopeId));
    if (!envelope) return;

    const modal = document.getElementById('accountQuickModal');
    if (!modal) return;

    const iconBox = document.getElementById('quickActionIcon');
    const titleEl = document.getElementById('quickActionTitle');
    const amountEl = document.getElementById('quickActionAmount');
    const goalCard = document.getElementById('quickActionGoalCard');

    let iconBg = 'bg-primary';
    if (envelope.icon === 'airplane' || envelope.icon === 'home') iconBg = 'bg-info';
    else if (envelope.icon === 'cash' || envelope.icon === 'trending-up' || envelope.id === 'wallet') iconBg = 'bg-success';
    else if (envelope.icon === 'medical') iconBg = 'bg-danger';

    if (iconBox) {
        iconBox.className = `account-quick-icon ${iconBg}`;
        const iconName = envelope.id === 'wallet' ? 'wallet' : (envelope.icon || 'cash');
        iconBox.innerHTML = `<ion-icon name="${iconName}-outline"></ion-icon>`;
    }
    if (titleEl) titleEl.textContent = envelope.id === 'wallet' ? 'Wallet' : envelope.name;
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
    const editBtn = document.getElementById('quickActionEditBtn');
    const deleteBtn = document.getElementById('quickActionDeleteBtn');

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
    if (editBtn) {
        editBtn.style.display = envelope.id === 'wallet' ? 'none' : 'flex';
        editBtn.onclick = () => {
            closeModal('accountQuickModal');
            openEnvelopeModal(envelope.id);
        };
    }
    if (deleteBtn) {
        deleteBtn.style.display = envelope.id === 'wallet' ? 'none' : 'flex';
        deleteBtn.onclick = (e) => {
            if (e) e.stopPropagation();
            deleteEnvelope(envelope.id);
        };
    }

    currentQuickEnvelopeId = envelope.id;

    modal.classList.remove('hidden', 'closing');
    document.body.classList.add('modal-open');
}

function deleteActiveEnvelope() {
    if (!currentQuickEnvelopeId) return;
    deleteEnvelope(currentQuickEnvelopeId);
}

async function deleteEnvelope(envelopeId) {
    if (!envelopeId) return;

    if (envelopeId === 'wallet') {
        showToast('Main Wallet cannot be deleted');
        return;
    }

    if (envelopes.length <= 1) {
        showToast('You must keep at least one account');
        return;
    }

    const envelope = envelopes.find(e => String(e.id) === String(envelopeId));
    if (!envelope) return;

    const remainingEnvelopes = envelopes.filter(e => String(e.id) !== String(envelopeId));
    const targetEnvelope = remainingEnvelopes[0];

    closeModal('accountQuickModal');

    const msgEl = document.getElementById('deleteEnvelopeMessage');
    const confirmBtn = document.getElementById('confirmDeleteEnvelopeBtn');
    const deleteModal = document.getElementById('deleteEnvelopeModal');

    const envAmount = parseFloat(envelope.amount) || 0;
    if (envAmount > 0) {
        if (msgEl) {
            msgEl.innerHTML = `Account <strong>"${escapeHtml(envelope.name)}"</strong> has a balance of <strong>$${envAmount.toFixed(2)}</strong>.<br><br>Deleting it will safely move all funds into <strong>"${escapeHtml(targetEnvelope.name)}"</strong>.<br><br>Do you want to proceed?`;
        }
    } else {
        if (msgEl) {
            msgEl.innerHTML = `Are you sure you want to delete account <strong>"${escapeHtml(envelope.name)}"</strong>? This action cannot be undone.`;
        }
    }

    if (confirmBtn) {
        confirmBtn.onclick = async () => {
            closeModal('deleteEnvelopeModal');
            await executeDeleteEnvelope(envelope, targetEnvelope, remainingEnvelopes);
        };
    }

    if (deleteModal) {
        deleteModal.classList.remove('hidden', 'closing');
        document.body.classList.add('modal-open');
    }
}

async function executeDeleteEnvelope(envelope, targetEnvelope, remainingEnvelopes) {
    try {
        if ((envelope.amount || 0) > 0 && targetEnvelope) {
            targetEnvelope.amount = Math.round(((targetEnvelope.amount || 0) + envelope.amount) * 100) / 100;
            await saveToStore('envelopes', targetEnvelope);

            await addNotification(
                'transfer',
                'Funds Consolidated',
                `Moved $${envelope.amount.toFixed(2)} from deleted account "${envelope.name}" to "${targetEnvelope.name}"`,
                envelope.amount
            );
        }

        await deleteFromStore('envelopes', envelope.id);
        envelopes = envelopes.filter(e => String(e.id) !== String(envelope.id));

        await addNotification(
            'account_deleted',
            'Account Deleted',
            `Deleted account "${envelope.name}"`
        );

        await syncAllData(true);
        renderSavingsCards();
        populateSelects();
        updateTotal();
        updateActivity();
        showToast('Account deleted');
    } catch (error) {
        console.error('Error deleting account:', error);
        showToast('Error deleting account');
    }
}

// ==================== MODALS (v1.3.7) ====================

function showAddModal(preselectedEnvelopeId = null) {
    if (!isLoggedIn) {
        showToast('You must log in');
        return;
    }

    const amountInput = document.getElementById('addAmount');
    if (amountInput) amountInput.value = '';

    const goalCheck = document.getElementById('savingGoalCheck');
    if (goalCheck) goalCheck.checked = false;

    const goalGroup = document.getElementById('savingGoalGroup');
    if (goalGroup) goalGroup.classList.add('hidden');

    const goalAmount = document.getElementById('savingGoalAmount');
    if (goalAmount) goalAmount.value = '';

    const radioSavings = document.getElementById('addToSavings');
    if (radioSavings) radioSavings.checked = true;
    toggleAddDestination();

    populateSelects(preselectedEnvelopeId);

    const modal = document.getElementById('addModal');
    if (modal) {
        modal.classList.remove('hidden', 'closing');
        document.body.classList.add('modal-open');
    }
}

function showWithdrawModal(preselectedEnvelopeId = null) {
    if (!isLoggedIn) {
        showToast('You must log in');
        return;
    }

    const amountInput = document.getElementById('withdrawAmount');
    if (amountInput) amountInput.value = '';

    populateSelects(preselectedEnvelopeId);

    const modal = document.getElementById('withdrawModal');
    if (modal) {
        modal.classList.remove('hidden', 'closing');
        document.body.classList.add('modal-open');
    }
}

function showTransferModal(preselectedFromId = null) {
    if (preselectedFromId) {
        window.location.href = `transfer.html?from=${encodeURIComponent(preselectedFromId)}`;
    } else {
        window.location.href = 'transfer.html';
    }
}

function closeModal(modalId) {
    const doClose = (m) => {
        if (!m || m.classList.contains('hidden')) return;
        m.classList.add('closing');
        setTimeout(() => {
            if (m.classList.contains('closing')) {
                m.classList.remove('closing');
                m.classList.add('hidden');
            }
            const anyOverlayOpen = document.querySelector('.modal:not(.hidden), .modal-goal.active, .modal-sheet.active');
            if (!anyOverlayOpen) {
                document.body.classList.remove('modal-open');
            }
        }, 210);
    };

    if (modalId) {
        const modal = document.getElementById(modalId);
        if (modal) doClose(modal);
    } else {
        document.querySelectorAll('.modal:not(.hidden)').forEach(m => doClose(m));
    }
}

function toggleAddDestination() {
    const isSavings = document.getElementById('addToSavings')?.checked;
    const savingsGroup = document.getElementById('savingsSelectGroup');
    const goalsGroup = document.getElementById('goalsSelectGroup');
    const goalCheckGroup = document.getElementById('goalCheckGroup');

    if (savingsGroup) savingsGroup.classList.toggle('hidden', !isSavings);
    if (goalsGroup) goalsGroup.classList.toggle('hidden', isSavings);
    if (goalCheckGroup) goalCheckGroup.classList.toggle('hidden', !isSavings);
}

function toggleSavingGoal() {
    const check = document.getElementById('savingGoalCheck');
    const group = document.getElementById('savingGoalGroup');
    if (check && group) {
        group.classList.toggle('hidden', !check.checked);
    }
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
            option.value = '';
            option.disabled = true;
            option.textContent = 'No accounts available';
            addSavingsSelect.appendChild(option);
        } else {
            envelopes.forEach(env => {
                const option = document.createElement('option');
                option.value = env.id;
                const emoji = env.id === 'wallet' ? '💰' : (typeof getEnvelopeEmoji === 'function' ? getEnvelopeEmoji(env.icon) : '💰');
                option.textContent = `${emoji} ${env.id === 'wallet' ? 'Wallet' : env.name} ($${(parseFloat(env.amount) || 0).toFixed(2)})`;
                if (preselectedEnvelopeId && String(env.id) === String(preselectedEnvelopeId)) {
                    option.selected = true;
                }
                addSavingsSelect.appendChild(option);
            });
        }
        if (preselectedEnvelopeId) {
            addSavingsSelect.value = preselectedEnvelopeId;
        }
    }

    // Add to Goals select
    if (addGoalSelect) {
        addGoalSelect.innerHTML = '';
        if (goals.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.disabled = true;
            option.textContent = 'No goals available';
            addGoalSelect.appendChild(option);
        } else {
            goals.forEach(goal => {
                const option = document.createElement('option');
                option.value = goal.id;
                const saved = (parseFloat(goal.saved) || 0).toFixed(2);
                option.textContent = `${goal.emoji || '🎯'} ${goal.name} ($${saved})`;
                addGoalSelect.appendChild(option);
            });
        }
    }

    // Withdraw select
    if (withdrawSelect) {
        withdrawSelect.innerHTML = '';
        if (envelopes.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.disabled = true;
            option.textContent = 'No accounts available';
            withdrawSelect.appendChild(option);
        } else {
            envelopes.forEach(env => {
                const option = document.createElement('option');
                option.value = env.id;
                const emoji = env.id === 'wallet' ? '💰' : (typeof getEnvelopeEmoji === 'function' ? getEnvelopeEmoji(env.icon) : '💰');
                const amt = (parseFloat(env.amount) || 0).toFixed(2);
                option.textContent = `${emoji} ${env.id === 'wallet' ? 'Wallet' : env.name} ($${amt})`;
                if (preselectedEnvelopeId && String(env.id) === String(preselectedEnvelopeId)) {
                    option.selected = true;
                }
                withdrawSelect.appendChild(option);
            });
        }
        if (preselectedEnvelopeId) {
            withdrawSelect.value = preselectedEnvelopeId;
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

    // Add all Home envelopes
    envelopes.forEach(env => {
        const option = document.createElement('option');
        option.value = env.id;
        const displayName = env.id === 'wallet' ? 'Wallet' : env.name;
        const emoji = env.id === 'wallet' ? '💰' : (typeof getEnvelopeEmoji === 'function' ? getEnvelopeEmoji(env.icon) : '💰');
        option.textContent = `${emoji} ${displayName} ($${(env.amount || 0).toFixed(2)})`;

        fromSelect.appendChild(option.cloneNode(true));
        toSelect.appendChild(option.cloneNode(true));
    });

    // Add all goals
    goals.forEach(goal => {
        const option = document.createElement('option');
        option.value = `goal_${goal.id}`;
        option.textContent = `${goal.emoji || '🎯'} ${goal.name} ($${(goal.saved || 0).toFixed(2)})`;

        fromSelect.appendChild(option.cloneNode(true));
        toSelect.appendChild(option.cloneNode(true));
    });

    if (preselectedFromId) {
        fromSelect.value = preselectedFromId;
    }

    if (toSelect.options.length >= 2) {
        if (toSelect.value === fromSelect.value) {
            for (let i = 0; i < toSelect.options.length; i++) {
                if (toSelect.options[i].value !== fromSelect.value) {
                    toSelect.selectedIndex = i;
                    break;
                }
            }
        }
    }

    fromSelect.onchange = updateTransferAvailableHint;
    updateTransferAvailableHint();
}

function updateTransferAvailableHint() {
    const fromSelect = document.getElementById('transferFrom');
    const badge = document.getElementById('transferFromBadge');
    if (!fromSelect || !badge) return;

    const fromVal = fromSelect.value;
    let available = 0;
    if (fromVal.startsWith('goal_')) {
        const id = fromVal.replace('goal_', '');
        const goal = goals.find(g => String(g.id) === String(id));
        if (goal) available = parseFloat(goal.saved) || 0;
    } else {
        const env = envelopes.find(e => String(e.id) === String(fromVal));
        if (env) available = parseFloat(env.amount) || 0;
    }

    badge.textContent = `Available: $${available.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function swapTransferAccounts() {
    const fromSelect = document.getElementById('transferFrom');
    const toSelect = document.getElementById('transferTo');
    if (!fromSelect || !toSelect) return;

    const prevFrom = fromSelect.value;
    const prevTo = toSelect.value;

    fromSelect.value = prevTo;
    toSelect.value = prevFrom;

    // Animate swap button
    transferSwapDeg = (transferSwapDeg || 0) + 180;
    const swapBtn = document.getElementById('transferSwapBtn');
    if (swapBtn) {
        swapBtn.style.transform = `rotate(${transferSwapDeg}deg)`;
    }

    updateTransferAvailableHint();
}

function fillMaxTransfer() {
    const fromSelect = document.getElementById('transferFrom');
    const amountInput = document.getElementById('transferAmount');
    if (!fromSelect || !amountInput) return;

    const fromVal = fromSelect.value;
    let available = 0;
    if (fromVal.startsWith('goal_')) {
        const id = fromVal.replace('goal_', '');
        const goal = goals.find(g => String(g.id) === String(id));
        if (goal) available = parseFloat(goal.saved) || 0;
    } else {
        const env = envelopes.find(e => String(e.id) === String(fromVal));
        if (env) available = parseFloat(env.amount) || 0;
    }

    amountInput.value = available > 0 ? available.toFixed(2) : '0.00';
    amountInput.dispatchEvent(new Event('input', { bubbles: true }));
}

window.swapTransferAccounts = swapTransferAccounts;
window.fillMaxTransfer = fillMaxTransfer;
window.updateTransferAvailableHint = updateTransferAvailableHint;

function updateMaxAvailable() {
    const select = document.getElementById('withdrawEnvelope');
    const maxDiv = document.getElementById('maxAvailable');
    const goalInfo = document.getElementById('goalInfo');

    if (!select) return;

    const envelope = envelopes.find(e => String(e.id) === String(select.value));
    if (envelope) {
        const maxText = 'Maximum available';
        const availAmt = parseFloat(envelope.amount) || 0;
        const goalAmt = parseFloat(envelope.goal) || 0;
        if (maxDiv) maxDiv.textContent = `${maxText}: $${availAmt.toFixed(2)}`;

        if (goalInfo) {
            if (goalAmt > 0) {
                const goalText = '⚠️ Active goal';
                goalInfo.textContent = `${goalText}: $${goalAmt.toFixed(2)}`;
                goalInfo.classList.remove('hidden');
            } else {
                goalInfo.classList.add('hidden');
            }
        }
    }
}

// ==================== TRANSACCIONES ====================

async function confirmAdd() {
    const amountInput = document.getElementById('addAmount');
    if (!amountInput) return;

    let amount = parseFloat(amountInput.value);

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Enter a valid amount');
        return;
    }
    amount = Math.round(amount * 100) / 100;

    const isSavings = document.getElementById('addToSavings').checked;

    if (isSavings) {
        const select = document.getElementById('addSavingsSelect');
        const envelopeId = select ? select.value : 'wallet';
        const envelope = envelopes.find(e => String(e.id) === String(envelopeId));

        if (!envelope) {
            showToast('Envelope not found');
            return;
        }

        envelope.amount = Math.round(((parseFloat(envelope.amount) || 0) + amount) * 100) / 100;

        const goalCheck = document.getElementById('savingGoalCheck');
        const goalAmountInput = document.getElementById('savingGoalAmount');
        if (goalCheck && goalCheck.checked && goalAmountInput) {
            const goalAmount = roundMoney(parseFloat(goalAmountInput.value));
            if (goalAmount && goalAmount > 0) {
                envelope.goal = goalAmount;
            }
        }

        try {
            await saveToStore('envelopes', envelope);
            const notifTitle = 'Money Added';
            const displayName = envelope.id === 'wallet' ? 'Wallet' : envelope.name;
            const notifDesc = `Added $${amount.toFixed(2)} to ${displayName}`;
            await addNotification('add', notifTitle, notifDesc, amount);

            await syncAllData(true);
            showToast(`Added $${amount.toFixed(2)} to ${displayName}`);
            updateActivity();

            closeModal('addModal');
            amountInput.value = '';
        } catch (error) {
            console.error('Error:', error);
            showToast('Error saving');
        }
    } else {
        const select = document.getElementById('addGoalSelect');
        if (!select) return;
        const goalId = select.value;
        const goal = goals.find(g => String(g.id) === String(goalId));

        if (!goal) {
            showToast('Goal not found');
            return;
        }

        goal.saved = Math.round(((parseFloat(goal.saved) || 0) + amount) * 100) / 100;

        const wasCompleted = goal.saved >= goal.target && !goal.completedAt;
        if (wasCompleted) {
            goal.completedAt = new Date().toISOString();
            const notifTitle = 'Goal Completed! 🎉';
            const notifDesc = `Congratulations! You've reached your goal for ${goal.name}`;
            await addNotification('goal', notifTitle, notifDesc, goal.saved);
        }

        try {
            await saveToStore('goals', goal);
            const notifTitle = 'Money Added';
            const notifDesc = `Added $${amount.toFixed(2)} to goal ${goal.name}`;
            await addNotification('add', notifTitle, notifDesc, amount);

            await syncAllData(true);
            showToast(`Added $${amount.toFixed(2)} to goal ${goal.name}`);
            updateActivity();

            closeModal('addModal');
            amountInput.value = '';
        } catch (error) {
            console.error('Error:', error);
            showToast('Error saving');
        }
    }
}

async function confirmWithdraw() {
    const amountInput = document.getElementById('withdrawAmount');
    if (!amountInput) return;

    let amount = parseFloat(amountInput.value);

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Enter a valid amount');
        return;
    }
    amount = Math.round(amount * 100) / 100;

    const select = document.getElementById('withdrawEnvelope');
    const envelopeId = select ? select.value : 'wallet';
    const envelope = envelopes.find(e => String(e.id) === String(envelopeId));

    if (!envelope) {
        showToast('Envelope not found');
        return;
    }

    const currentEnvAmount = parseFloat(envelope.amount) || 0;
    const currentEnvGoal = parseFloat(envelope.goal) || 0;

    if (amount > currentEnvAmount) {
        showErrorModal(envelope.id === 'wallet' ? 'Wallet' : envelope.name, currentEnvAmount, amount);
        return;
    }

    if (currentEnvGoal > 0 && (currentEnvAmount - amount) < currentEnvGoal) {
        pendingWithdrawal = { envelope, amount };
        showGoalWarning(envelope);
        return;
    }

    envelope.amount = Math.round((currentEnvAmount - amount) * 100) / 100;

    try {
        await saveToStore('envelopes', envelope);
        const notifTitle = 'Money Withdrawn';
        const displayName = envelope.id === 'wallet' ? 'Wallet' : envelope.name;
        const notifDesc = `Withdrew $${amount.toFixed(2)} from ${displayName}`;
        await addNotification('withdraw', notifTitle, notifDesc, amount);

        await syncAllData(true);
        showToast(`Withdrawn $${amount.toFixed(2)} from ${displayName}`);
        updateActivity();

        closeModal('withdrawModal');
        amountInput.value = '';
    } catch (error) {
        console.error('Error:', error);
        showToast('Error saving');
    }
}

function showGoalWarning(envelope) {
    const warningEl = document.getElementById('warningGoalAmount');
    if (warningEl) {
        warningEl.textContent = `$${envelope.goal.toFixed(2)}`;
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
        document.body.classList.remove('modal-open');
    }
    pendingWithdrawal = null;
}

async function confirmWithdrawAnyway() {
    if (pendingWithdrawal) {
        await processWithdrawal(pendingWithdrawal.envelope, pendingWithdrawal.amount);
        closeGoalWarning();
    }
}

async function processWithdrawal(envelope, amount) {
    envelope.amount = Math.round((envelope.amount - amount) * 100) / 100;

    try {
        await saveToStore('envelopes', envelope);
        const notifTitle = 'Money Withdrawn';
        const displayName = envelope.id === 'wallet' ? 'Wallet' : envelope.name;
        const notifDesc = `Withdrew $${amount.toFixed(2)} from ${displayName}`;
        await addNotification('withdraw', notifTitle, notifDesc, amount);

        await syncAllData(true);
        showToast(`Withdrawn $${amount.toFixed(2)} from ${displayName}`);
        updateActivity();

        // Limpiar input y cerrar modal
        const amountInput = document.getElementById('withdrawAmount');
        if (amountInput) amountInput.value = '';
        closeModal('withdrawModal');
    } catch (error) {
        console.error('Error:', error);
        showToast('Error saving');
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

    const fromVal = fromSelect.value;
    const toVal = toSelect.value;
    let amount = parseFloat(amountInput.value);

    if (fromVal === toVal) {
        showToast('Select different accounts');
        return;
    }

    if (!amount || amount <= 0 || isNaN(amount)) {
        showToast('Enter a valid amount');
        return;
    }
    amount = Math.round(amount * 100) / 100;

    let fromObj = null;
    let fromType = ''; // 'envelope' or 'goal'
    if (fromVal.startsWith('goal_')) {
        const id = fromVal.replace('goal_', '');
        fromObj = goals.find(g => String(g.id) === String(id));
        fromType = 'goal';
    } else {
        fromObj = envelopes.find(e => String(e.id) === String(fromVal));
        fromType = 'envelope';
    }

    let toObj = null;
    let toType = ''; // 'envelope' or 'goal'
    if (toVal.startsWith('goal_')) {
        const id = toVal.replace('goal_', '');
        toObj = goals.find(g => String(g.id) === String(id));
        toType = 'goal';
    } else {
        toObj = envelopes.find(e => String(e.id) === String(toVal));
        toType = 'envelope';
    }

    if (!fromObj || !toObj) {
        showToast('Accounts not found');
        return;
    }

    const fromAmount = fromType === 'envelope' ? (parseFloat(fromObj.amount) || 0) : (parseFloat(fromObj.saved) || 0);
    if (amount > fromAmount) {
        showToast('Insufficient funds');
        return;
    }

    if (fromType === 'envelope') {
        fromObj.amount = Math.round((fromAmount - amount) * 100) / 100;
    } else {
        fromObj.saved = Math.round((fromAmount - amount) * 100) / 100;
        if (fromObj.saved < fromObj.target) {
            fromObj.completedAt = null;
        }
    }

    if (toType === 'envelope') {
        toObj.amount = Math.round(((parseFloat(toObj.amount) || 0) + amount) * 100) / 100;
    } else {
        toObj.saved = Math.round(((parseFloat(toObj.saved) || 0) + amount) * 100) / 100;

        const wasCompleted = toObj.saved >= toObj.target && !toObj.completedAt;
        if (wasCompleted) {
            toObj.completedAt = new Date().toISOString();
            const notifTitle = 'Goal Completed! 🎉';
            const notifDesc = `Congratulations! You've reached your goal for ${toObj.name}`;
            await addNotification('goal', notifTitle, notifDesc, toObj.saved);
        }
    }

    try {
        if (fromType === 'envelope') {
            await saveToStore('envelopes', fromObj);
        } else {
            await saveToStore('goals', fromObj);
        }

        if (toType === 'envelope') {
            await saveToStore('envelopes', toObj);
        } else {
            await saveToStore('goals', toObj);
        }

        const fromName = fromType === 'envelope' ? (fromObj.id === 'wallet' ? 'Wallet' : fromObj.name) : fromObj.name;
        const toName = toType === 'envelope' ? (toObj.id === 'wallet' ? 'Wallet' : toObj.name) : toObj.name;
        const notifTitle = 'Transfer Completed';
        const notifDesc = `Transferred $${amount.toFixed(2)} from ${fromName} to ${toName}`;
        await addNotification('transfer', notifTitle, notifDesc, amount);

        await syncAllData(true);
        showToast(`Transferred $${amount.toFixed(2)}`);
        updateActivity();

        closeModal('transferModal');
        amountInput.value = '';
    } catch (error) {
        console.error('Error transferring:', error);
        showToast('Error transferring');
    }
}

// ==================== NOTIFICACIONES ====================

async function addNotification(type, title, description, amount = null) {
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
    if (!db || !db.objectStoreNames.contains('notifications')) {
        console.error('Object store notifications does not exist or DB not initialized');
        return;
    }

    const notification = {
        id: Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        type: type,
        title: title,
        description: description,
        amount: amount,
        date: new Date().toISOString(),
        read: false
    };

    try {
        await saveToStore('notifications', notification);
        console.log('Notification saved:', title);

        if (localStorage.getItem('pesso_notifications') !== 'false' && 'Notification' in window && Notification.permission === 'granted') {
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.ready.then((reg) => {
                    if (reg && typeof reg.showNotification === 'function') {
                        reg.showNotification(title, {
                            body: description,
                            icon: 'assets/icons/icon-192.png'
                        });
                    }
                }).catch(() => {});
            } else {
                try {
                    new Notification(title, { body: description, icon: 'assets/icons/icon-192.png' });
                } catch (e) {}
            }
        }
    } catch (error) {
        console.error('Error saving notification:', error);
    }
}

// ==================== ERROR MODAL ====================

function showErrorModal(envelopeName, available, attempted) {
    const errorAvailable = document.getElementById('errorAvailable');
    const errorAttempted = document.getElementById('errorAttempted');
    const errorModal = document.getElementById('errorModal');

    const availNum = (parseFloat(available) || 0).toFixed(2);
    const attNum = (parseFloat(attempted) || 0).toFixed(2);

    if (errorAvailable) errorAvailable.textContent = `$${availNum}`;
    if (errorAttempted) errorAttempted.textContent = `$${attNum}`;
    if (errorModal) {
        const errorDesc = errorModal.querySelector('.modal-body p');
        if (errorDesc) {
            errorDesc.textContent = envelopeName ? `You can't withdraw more than available in ${envelopeName}.` : "You can't withdraw more than available in this envelope.";
        }
        errorModal.classList.remove('hidden');
        document.body.classList.add('modal-open');
    }
}

function closeErrorModal() {
    const errorModal = document.getElementById('errorModal');
    if (errorModal) {
        errorModal.classList.add('hidden');
        document.body.classList.remove('modal-open');
    }
}

// ==================== UTILIDADES ====================

async function saveToStore(storeName, data) {
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
    return new Promise((resolve, reject) => {
        if (!db) {
            reject(new Error('DB not initialized'));
            return;
        }

        if (!db.objectStoreNames.contains(storeName)) {
            reject(new Error(`Object store ${storeName} no existe`));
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
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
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

async function deleteFromStore(storeName, id) {
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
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
            const request = store.delete(id);
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        } catch (error) {
            reject(error);
        }
    });
}

async function clearStore(storeName) {
    if (!db) {
        try { await initDB(); } catch (e) {}
    }
    return new Promise((resolve, reject) => {
        if (!db) {
            resolve();
            return;
        }
        if (!db.objectStoreNames.contains(storeName)) {
            resolve();
            return;
        }
        try {
            const tx = db.transaction(storeName, 'readwrite');
            const store = tx.objectStore(storeName);
            const request = store.clear();
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        } catch (error) {
            reject(error);
        }
    });
}

let toastTimeout = null;
function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) {
        alert(message);
        return;
    }

    toast.textContent = message;
    toast.classList.remove('hidden');

    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Event listeners for activity tracking
document.addEventListener('click', updateActivity);
document.addEventListener('touchstart', updateActivity);
document.addEventListener('keydown', updateActivity);
document.addEventListener('scroll', updateActivity, { passive: true });

// Real-time inactivity check (5 minutes timeout)
function checkSessionAndLock() {
    const session = localStorage.getItem('pesso_session');
    const lastActivity = parseInt(localStorage.getItem('pesso_last_activity') || '0', 10) || 0;
    const fiveMinutes = 5 * 60 * 1000;

    if (!session || (Date.now() - lastActivity > fiveMinutes)) {
        localStorage.removeItem('pesso_session');
        window.location.href = 'login.html';
    }
}

setInterval(checkSessionAndLock, 15000);

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        checkSessionAndLock();
    }
});

// BFCache support (Safari / Chrome back-forward cache)
window.addEventListener('pageshow', (event) => {
    checkSessionAndLock();
    applyTheme();
    updateUserName();
    if (typeof syncAllData === 'function') {
        syncAllData(true);
    }
});

// Cerrar modales al hacer click fuera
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

// Expose modal handlers globally
window.openEnvelopeModal = openEnvelopeModal;
window.saveEnvelope = saveEnvelope;
window.deleteActiveEnvelope = deleteActiveEnvelope;
window.deleteEnvelope = deleteEnvelope;
window.executeDeleteEnvelope = executeDeleteEnvelope;
window.showQuickActions = showQuickActions;
window.showAddModal = showAddModal;
window.showWithdrawModal = showWithdrawModal;
window.showTransferModal = showTransferModal;
window.closeModal = closeModal;
window.toggleAddDestination = toggleAddDestination;
window.toggleSavingGoal = toggleSavingGoal;
window.confirmAdd = confirmAdd;
window.confirmWithdraw = confirmWithdraw;
window.confirmTransfer = confirmTransfer;
window.closeGoalWarning = closeGoalWarning;
window.confirmWithdrawAnyway = confirmWithdrawAnyway;
window.closeErrorModal = closeErrorModal;
window.showErrorModal = showErrorModal;
window.showToast = showToast;
window.escapeHtml = escapeHtml;
window.getEnvelopeEmoji = getEnvelopeEmoji;
window.getAllFromStore = getAllFromStore;
window.saveToStore = saveToStore;
window.deleteFromStore = deleteFromStore;
window.clearStore = clearStore;
window.addNotification = addNotification;
window.initDB = initDB;
window.loadData = loadData;