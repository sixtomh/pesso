// ==================== PESSO TRANSFER CONTROLLER ====================
// Pure standalone controller matching Pesso React Native mobile transfer screen.

(function () {
    const DB_NAME = 'PessoDB';
    const DB_VERSION = 5;

    let db = null;
    let envelopes = [];
    let goals = [];

    let amountStr = '0';
    let fromType = 'envelope';
    let fromId = 'wallet';
    let toType = 'goal';
    let toId = '';

    let activePickerMode = null; // 'from' | 'to'
    let swapAngle = 0;

    // ==================== DATABASE HELPERS ====================

    function openDB() {
        return new Promise((resolve, reject) => {
            if (db) return resolve(db);
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onsuccess = () => {
                db = req.result;
                resolve(db);
            };
            req.onerror = () => reject(req.error);
            req.onupgradeneeded = (event) => {
                const upgradeDb = event.target.result;
                if (!upgradeDb.objectStoreNames.contains('envelopes')) {
                    upgradeDb.createObjectStore('envelopes', { keyPath: 'id' });
                }
                if (!upgradeDb.objectStoreNames.contains('goals')) {
                    upgradeDb.createObjectStore('goals', { keyPath: 'id' });
                }
                if (!upgradeDb.objectStoreNames.contains('notifications')) {
                    const notifStore = upgradeDb.createObjectStore('notifications', {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    notifStore.createIndex('date', 'date', { unique: false });
                }
            };
        });
    }

    async function getAll(storeName) {
        const database = await openDB();
        return new Promise((resolve) => {
            if (!database || !database.objectStoreNames.contains(storeName)) {
                return resolve([]);
            }
            try {
                const tx = database.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                const req = store.getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => resolve([]);
            } catch (e) {
                resolve([]);
            }
        });
    }

    async function save(storeName, data) {
        const database = await openDB();
        return new Promise((resolve, reject) => {
            if (!database || !database.objectStoreNames.contains(storeName)) {
                return reject(new Error('Store not found'));
            }
            try {
                const tx = database.transaction(storeName, 'readwrite');
                const store = tx.objectStore(storeName);
                const req = store.put(data);
                req.onsuccess = () => resolve();
                req.onerror = () => reject(req.error);
            } catch (e) {
                reject(e);
            }
        });
    }

    async function addNotification(type, title, description, amount = null) {
        const database = await openDB();
        if (!database || !database.objectStoreNames.contains('notifications')) return;

        const notif = {
            id: Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            type: type,
            title: title,
            description: description,
            amount: amount,
            date: new Date().toISOString(),
            read: false
        };

        try {
            await save('notifications', notif);
        } catch (e) {
            console.error('Error recording notification:', e);
        }
    }

    // ==================== INIT ====================

    async function init() {
        try {
            await loadData();
            applyUserHeader();
            parseQueryParams();
            updateUI();
            setupKeyboard();
        } catch (error) {
            console.error('Transfer init error:', error);
        }
    }

    async function loadData() {
        envelopes = await getAll('envelopes');
        goals = await getAll('goals');

        let wallet = envelopes.find(e => e.id === 'wallet');
        if (!wallet) {
            wallet = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
            await save('envelopes', wallet);
            envelopes.unshift(wallet);
        }

        // Set initial from
        if (!fromId) {
            fromId = wallet.id;
            fromType = 'envelope';
        }

        // Set initial to
        if (!toId) {
            if (goals.length > 0) {
                toId = goals[0].id;
                toType = 'goal';
            } else {
                const other = envelopes.find(e => e.id !== fromId);
                if (other) {
                    toId = other.id;
                    toType = 'envelope';
                }
            }
        }
    }

    function parseQueryParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const paramFrom = urlParams.get('from') || urlParams.get('fromId');
        const paramTo = urlParams.get('to') || urlParams.get('toId');

        if (paramFrom) {
            if (paramFrom.startsWith('goal_')) {
                fromId = paramFrom.replace('goal_', '');
                fromType = 'goal';
            } else {
                fromId = paramFrom;
                fromType = 'envelope';
            }
        }

        if (paramTo) {
            if (paramTo.startsWith('goal_')) {
                toId = paramTo.replace('goal_', '');
                toType = 'goal';
            } else {
                toId = paramTo;
                toType = 'envelope';
            }
        }
    }

    function applyUserHeader() {
        const savedName = localStorage.getItem('pesso_user') || 'Maria';
        const savedColor = localStorage.getItem('pesso_avatar_color') || '#00D6C2';
        const savedEmoji = localStorage.getItem('pesso_avatar_emoji');

        const avatarBtn = document.getElementById('headerAvatarBtn');
        const avatarInitial = document.getElementById('headerAvatarInitial');

        if (avatarBtn) {
            avatarBtn.style.setProperty('background', savedColor, 'important');
        }

        if (avatarInitial) {
            if (savedEmoji) {
                avatarInitial.textContent = savedEmoji;
                avatarInitial.style.fontSize = '22px';
            } else {
                avatarInitial.textContent = savedName.charAt(0).toUpperCase();
                avatarInitial.style.fontSize = '';
            }
        }
    }

    // ==================== STATE HELPERS ====================

    function getFromAccount() {
        if (fromType === 'envelope') {
            const found = envelopes.find(e => String(e.id) === String(fromId));
            if (found) return found;
            if (envelopes[0]) {
                fromId = envelopes[0].id;
                return envelopes[0];
            }
            return null;
        } else {
            const found = goals.find(g => String(g.id) === String(fromId));
            if (found) return found;
            if (goals[0]) {
                fromId = goals[0].id;
                return goals[0];
            }
            return null;
        }
    }

    function getToAccount() {
        if (toType === 'envelope') {
            return envelopes.find(e => String(e.id) === String(toId));
        } else {
            return goals.find(g => String(g.id) === String(toId));
        }
    }

    function getFromBalance() {
        const acc = getFromAccount();
        if (!acc) return 0;
        return parseFloat(fromType === 'envelope' ? (acc.amount || 0) : (acc.saved || 0)) || 0;
    }

    // ==================== UI UPDATES ====================

    function updateUI() {
        const fromAcc = getFromAccount();
        const toAcc = getToAccount();
        const fromBal = getFromBalance();
        const currentAmount = parseFloat(amountStr) || 0;

        // Display amount
        const display = document.getElementById('amountDisplay');
        if (display) {
            display.textContent = `$${amountStr}`;
        }

        // FROM Card
        const fromNameEl = document.getElementById('fromAccountName');
        const fromBalEl = document.getElementById('fromAccountBalance');
        if (fromNameEl) {
            fromNameEl.textContent = fromAcc ? (fromAcc.id === 'wallet' ? 'Wallet' : fromAcc.name) : 'Select Source';
        }
        if (fromBalEl) {
            fromBalEl.textContent = `$${fromBal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }

        // TO Card
        const toNameEl = document.getElementById('toAccountName');
        const toSubtextEl = document.getElementById('toAccountSubtext');
        if (toNameEl) {
            toNameEl.textContent = toAcc ? (toAcc.id === 'wallet' ? 'Wallet' : toAcc.name) : 'Select Destination';
        }
        if (toSubtextEl) {
            toSubtextEl.textContent = toType === 'goal' ? 'Goal' : 'Envelope';
        }

        // Submit Button State
        const submitBtn = document.getElementById('transferSubmitBtn');
        const submitText = document.getElementById('transferSubmitBtnText');

        if (submitBtn && submitText) {
            if (currentAmount <= 0) {
                submitBtn.classList.add('disabled');
                submitText.textContent = 'Transfer';
            } else if (currentAmount > fromBal) {
                submitBtn.classList.add('disabled');
                submitText.textContent = 'Insufficient Balance';
            } else if (fromType === toType && fromId === toId) {
                submitBtn.classList.add('disabled');
                submitText.textContent = 'Select Different Accounts';
            } else {
                submitBtn.classList.remove('disabled');
                submitText.textContent = `Transfer $${currentAmount.toFixed(2)}`;
            }
        }
    }

    // ==================== KEYPAD ACTIONS ====================

    function handleKeyPress(char) {
        if (char === '.') {
            if (!amountStr.includes('.')) {
                amountStr += '.';
            }
        } else {
            if (amountStr === '0') {
                amountStr = char;
            } else {
                const dotIndex = amountStr.indexOf('.');
                if (dotIndex !== -1 && amountStr.length - dotIndex > 2) {
                    return; // Max 2 decimal digits
                }
                if (amountStr.length >= 8) return;
                amountStr += char;
            }
        }

        triggerPulse();
        updateUI();
    }

    function handleBackspace() {
        if (amountStr.length <= 1) {
            amountStr = '0';
        } else {
            amountStr = amountStr.slice(0, -1);
        }

        triggerPulse();
        updateUI();
    }

    function setPreset(amt) {
        const current = parseFloat(amountStr) || 0;
        const next = current + amt;
        amountStr = (next % 1 === 0) ? next.toString() : next.toFixed(2);
        triggerPulse();
        updateUI();
    }

    function setMax() {
        const bal = getFromBalance();
        amountStr = bal > 0 ? bal.toFixed(2) : '0';
        triggerPulse();
        updateUI();
    }

    function handleSwap() {
        const tempType = fromType;
        const tempId = fromId;
        fromType = toType;
        fromId = toId;
        toType = tempType;
        toId = tempId;

        swapAngle += 180;
        const swapBtn = document.getElementById('swapAccountsBtn');
        if (swapBtn) {
            swapBtn.style.transform = `rotate(${swapAngle}deg)`;
        }

        updateUI();
    }

    let audioCtx = null;
    function playTactileTick() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!audioCtx) audioCtx = new AudioCtx();
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(160, audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + 0.018);
            gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.018);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.02);
        } catch (e) { }
    }

    function triggerHaptic(pattern = 15) {
        if (localStorage.getItem('pesso_haptics') === 'false') return;
        if (navigator.vibrate) {
            try { navigator.vibrate(pattern); } catch (e) { }
        } else {
            playTactileTick();
        }
    }

    function triggerPulse() {
        const display = document.getElementById('amountDisplay');
        if (display) {
            display.classList.add('pulse');
            setTimeout(() => display.classList.remove('pulse'), 90);
        }
        triggerHaptic(15);
    }

    // ==================== PHYSICAL KEYBOARD ====================

    function setupKeyboard() {
        document.addEventListener('keydown', (e) => {
            const picker = document.getElementById('accountPickerSheet');
            if (picker && picker.classList.contains('active')) return;

            const dialog = document.getElementById('transferSuccessDialog');
            if (dialog && dialog.style.display === 'flex') return;

            if (e.key >= '0' && e.key <= '9') {
                handleKeyPress(e.key);
            } else if (e.key === '.' || e.key === ',') {
                handleKeyPress('.');
            } else if (e.key === 'Backspace' || e.key === 'Delete') {
                handleBackspace();
            } else if (e.key === 'Enter') {
                const currentAmount = parseFloat(amountStr) || 0;
                const fromBal = getFromBalance();
                if (currentAmount > 0 && currentAmount <= fromBal) {
                    executeTransfer();
                }
            }
        });
    }

    // ==================== ACCOUNT PICKER SHEET ====================

    function openAccountSheet(mode) {
        activePickerMode = mode;
        const sheet = document.getElementById('accountPickerSheet');
        const titleEl = document.getElementById('pickerSheetTitle');
        const listEl = document.getElementById('pickerAccountsList');

        if (!sheet || !listEl) return;

        titleEl.textContent = mode === 'from' ? 'Select Source Account' : 'Select Destination Account';

        let html = '';

        // Category: ENVELOPES
        html += '<div class="picker-section-title">Envelopes</div>';
        envelopes.forEach(env => {
            const isWallet = env.id === 'wallet';
            const isSelected = (mode === 'from' && fromType === 'envelope' && String(fromId) === String(env.id)) ||
                               (mode === 'to' && toType === 'envelope' && String(toId) === String(env.id));
            const iconName = isWallet ? 'wallet-outline' : 'cash-outline';
            const iconColor = isWallet ? '#0052FF' : '#8E8E93';

            html += `
                <div class="picker-account-item ${isSelected ? 'selected' : ''}" onclick="selectAccount('${env.id}', 'envelope')">
                    <div class="picker-item-icon" style="color: ${iconColor};">
                        <ion-icon name="${iconName}"></ion-icon>
                    </div>
                    <div class="picker-item-name">${escapeHtml(isWallet ? 'Wallet' : env.name)}</div>
                    <div class="picker-item-balance">$${(parseFloat(env.amount) || 0).toFixed(2)}</div>
                </div>
            `;
        });

        // Category: GOALS
        if (goals.length > 0) {
            html += '<div class="picker-section-title" style="margin-top: 18px;">Goals</div>';
            goals.forEach(goal => {
                const isSelected = (mode === 'from' && fromType === 'goal' && String(fromId) === String(goal.id)) ||
                                   (mode === 'to' && toType === 'goal' && String(toId) === String(goal.id));

                html += `
                    <div class="picker-account-item ${isSelected ? 'selected' : ''}" onclick="selectAccount('${goal.id}', 'goal')">
                        <div class="picker-item-icon" style="background: rgba(255, 149, 0, 0.15); color: #FF9500;">
                            <span>${goal.emoji || '🎯'}</span>
                        </div>
                        <div class="picker-item-name">${escapeHtml(goal.name)}</div>
                        <div class="picker-item-balance">$${(parseFloat(goal.saved) || 0).toFixed(2)}</div>
                    </div>
                `;
            });
        }

        listEl.innerHTML = html;
        sheet.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeAccountSheet() {
        const sheet = document.getElementById('accountPickerSheet');
        if (sheet) {
            sheet.classList.remove('active');
            document.body.style.overflow = '';
        }
        activePickerMode = null;
    }

    function selectAccount(id, type) {
        if (activePickerMode === 'from') {
            if (toType === type && String(toId) === String(id)) {
                showToast('Source and Destination must be different');
                return;
            }
            fromId = id;
            fromType = type;
        } else {
            if (fromType === type && String(fromId) === String(id)) {
                showToast('Source and Destination must be different');
                return;
            }
            toId = id;
            toType = type;
        }

        closeAccountSheet();
        updateUI();
    }

    // ==================== EXECUTE TRANSFER ====================

    async function executeTransfer() {
        let amount = parseFloat(amountStr);
        const fromBal = getFromBalance();

        if (!amount || amount <= 0 || isNaN(amount)) {
            showToast('Enter a valid amount');
            return;
        }
        amount = Math.round(amount * 100) / 100;

        if (amount > fromBal) {
            showToast('Insufficient funds');
            return;
        }

        if (fromType === toType && fromId === toId) {
            showToast('Select different accounts');
            return;
        }

        const fromAcc = getFromAccount();
        const toAcc = getToAccount();

        if (!fromAcc || !toAcc) {
            showToast('Accounts not found');
            return;
        }

        try {
            // 1. Deduct from Source
            if (fromType === 'envelope') {
                fromAcc.amount = Math.round(((parseFloat(fromAcc.amount) || 0) - amount) * 100) / 100;
                await save('envelopes', fromAcc);
            } else {
                fromAcc.saved = Math.round(((parseFloat(fromAcc.saved) || 0) - amount) * 100) / 100;
                if (fromAcc.saved < fromAcc.target) {
                    fromAcc.completedAt = null;
                }
                await save('goals', fromAcc);
            }

            // 2. Add to Destination
            let goalJustCompleted = false;
            if (toType === 'envelope') {
                toAcc.amount = Math.round(((parseFloat(toAcc.amount) || 0) + amount) * 100) / 100;
                await save('envelopes', toAcc);
            } else {
                toAcc.saved = Math.round(((parseFloat(toAcc.saved) || 0) + amount) * 100) / 100;
                if (toAcc.saved >= toAcc.target && !toAcc.completedAt) {
                    toAcc.completedAt = new Date().toISOString();
                    goalJustCompleted = true;
                }
                await save('goals', toAcc);
            }

            // 3. Record Notification
            const fromDisplayName = fromAcc.id === 'wallet' ? 'Wallet' : fromAcc.name;
            const toDisplayName = toAcc.id === 'wallet' ? 'Wallet' : toAcc.name;
            await addNotification(
                'transfer',
                'Transfer Completed',
                `Transferred $${amount.toFixed(2)} from ${fromDisplayName} to ${toDisplayName}`,
                amount
            );

            if (goalJustCompleted) {
                await addNotification(
                    'goal',
                    'Goal Completed! 🎉',
                    `Congratulations! You've reached your goal for ${toAcc.name}`,
                    toAcc.saved
                );
            }

            // 4. Sync total balance in localStorage
            let allEnvs = await getAll('envelopes');
            let allGoals = await getAll('goals');
            let total = allEnvs.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0) +
                        allGoals.reduce((s, g) => s + (parseFloat(g.saved) || 0), 0);
            total = Math.round(total * 100) / 100;
            localStorage.setItem('pesso_balance', total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
            localStorage.setItem('pesso_last_activity', Date.now().toString());

            // 5. Update local data arrays
            envelopes = allEnvs;
            goals = allGoals;

            // 6. Reset amount
            amountStr = '0';
            updateUI();

            // 7. Show success feedback dialog
            const descEl = document.getElementById('transferSuccessDesc');
            if (descEl) {
                descEl.textContent = `$${amount.toFixed(2)} was successfully transferred to ${toDisplayName}.`;
            }

            const dialog = document.getElementById('transferSuccessDialog');
            if (dialog) {
                dialog.style.display = 'flex';
            } else {
                showToast(`Transferred $${amount.toFixed(2)} to ${toDisplayName} 🎉`);
            }

            triggerHaptic([40, 60, 40]);

        } catch (error) {
            console.error('Transfer execution error:', error);
            showToast('Error executing transfer');
        }
    }

    function closeSuccessDialog() {
        const dialog = document.getElementById('transferSuccessDialog');
        if (dialog) {
            dialog.style.display = 'none';
        }
    }

    // ==================== UTILS ====================

    let toastTimeout = null;
    function showToast(msg) {
        const toast = document.getElementById('transferToast');
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('visible');
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => toast.classList.remove('visible'), 2400);
    }

    function escapeHtml(text) {
        if (!text) return '';
        return text.toString()
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    // Global listeners for activity & bounce prevention
    function updateActivity() {
        localStorage.setItem('pesso_last_activity', Date.now().toString());
    }
    document.addEventListener('click', updateActivity);
    document.addEventListener('touchstart', updateActivity);

    // Prevent iOS rubber-band overscroll bounce
    document.addEventListener('touchmove', function (e) {
        if (!e.target.closest('.transfer-scroll-area, .account-picker-sheet')) {
            e.preventDefault();
        }
    }, { passive: false });

    // Expose to window
    window.handleKeyPress = handleKeyPress;
    window.handleBackspace = handleBackspace;
    window.setPreset = setPreset;
    window.setMax = setMax;
    window.handleSwap = handleSwap;
    window.openAccountSheet = openAccountSheet;
    window.closeAccountSheet = closeAccountSheet;
    window.selectAccount = selectAccount;
    window.executeTransfer = executeTransfer;
    window.closeSuccessDialog = closeSuccessDialog;

    // Start on DOM ready
    document.addEventListener('DOMContentLoaded', init);
})();
