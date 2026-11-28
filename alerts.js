// ==================== PESSO ACTIVITY & ALERTS CONTROLLER ====================
// History of movements, smart alerts/reminders, keyword search and filter tabs.

(function () {
    let currentTab = 'all';
    let allTransactions = [];

    async function initAlerts() {
        try {
            await loadTransactions();
            await loadReminders();
            setupSearch();
        } catch (error) {
            console.error('Error inicializando alerts:', error);
        }
    }

    async function loadReminders() {
        const envelopes = await getAllFromStore('envelopes');
        const goals = await getAllFromStore('goals');
        const remindersContainer = document.getElementById('remindersSection');
        if (!remindersContainer) return;

        let remindersHTML = '';

        const safeName = (name) => typeof escapeHtml === 'function' ? escapeHtml(name) : (name || '');

        // Check for low balance envelopes
        envelopes.forEach(env => {
            const goalAmount = parseFloat(env.goal);
            const currentAmount = parseFloat(env.amount) || 0;
            if (goalAmount && goalAmount > 0) {
                const percent = (currentAmount / goalAmount) * 100;
                if (percent < 20 && currentAmount < 50) {
                    remindersHTML += `
                        <div class="reminder-card danger">
                            <div class="reminder-header">
                                <ion-icon name="warning-outline"></ion-icon>
                                <span>Low Balance Alert</span>
                            </div>
                            <div class="reminder-text">
                                "${safeName(env.name)}" is at ${percent.toFixed(0)}% of goal ($${currentAmount.toFixed(2)}). Consider adding funds.
                            </div>
                            <div class="reminder-actions">
                                <button class="reminder-btn" onclick="navigateToScreen('home')">Add Cash</button>
                            </div>
                        </div>
                    `;
                } else if (percent >= 100) {
                    remindersHTML += `
                        <div class="reminder-card success">
                            <div class="reminder-header">
                                <ion-icon name="trophy-outline"></ion-icon>
                                <span>Goal Reached! 🎉</span>
                            </div>
                            <div class="reminder-text">
                                Congratulations! You've reached your goal for "${safeName(env.name)}" ($${goalAmount.toFixed(2)})
                            </div>
                        </div>
                    `;
                }
            }
        });

        // Check for goals with approaching deadlines, overdue, or completed
        goals.forEach(goal => {
            const target = parseFloat(goal.target) || 1;
            const percent = ((parseFloat(goal.saved) || 0) / target) * 100;

            if (percent >= 100) {
                remindersHTML += `
                    <div class="reminder-card success">
                        <div class="reminder-header">
                            <ion-icon name="trophy-outline"></ion-icon>
                            <span>Goal Reached! 🎉</span>
                        </div>
                        <div class="reminder-text">
                            Congratulations! You've reached your goal for "${safeName(goal.name)}" ($${target.toFixed(2)})
                        </div>
                        <div class="reminder-actions">
                            <button class="reminder-btn" onclick="navigateToScreen('goals')">View Goals</button>
                        </div>
                    </div>
                `;
            } else if (goal.date) {
                const parts = goal.date.split('-');
                const targetDate = parts.length === 3
                    ? new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
                    : new Date(goal.date);
                if (!targetDate || isNaN(targetDate.getTime())) return;
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const daysLeft = Math.round((targetDate - today) / (1000 * 60 * 60 * 24));

                if (daysLeft < 0 && percent < 100) {
                    const overdueDays = Math.abs(daysLeft);
                    remindersHTML += `
                        <div class="reminder-card danger">
                            <div class="reminder-header">
                                <ion-icon name="alert-circle-outline"></ion-icon>
                                <span>Goal Overdue! ⚠️</span>
                            </div>
                            <div class="reminder-text">
                                "${safeName(goal.name)}" is overdue by ${overdueDays} day${overdueDays !== 1 ? 's' : ''}. You've saved ${percent.toFixed(0)}% of $${target.toFixed(2)}.
                            </div>
                            <div class="reminder-actions">
                                <button class="reminder-btn" onclick="navigateToScreen('goals')">View Goal</button>
                            </div>
                        </div>
                    `;
                } else if (daysLeft <= 7 && daysLeft >= 0 && percent < 100) {
                    const isDueToday = daysLeft === 0;
                    const headerTitle = isDueToday ? 'Goal Due Today! ⚠️' : 'Goal Deadline Approaching';
                    const dueText = isDueToday ? 'is due today!' : `is due in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.`;
                    remindersHTML += `
                        <div class="reminder-card${isDueToday ? ' danger' : ''}">
                            <div class="reminder-header">
                                <ion-icon name="${isDueToday ? 'alert-circle-outline' : 'time-outline'}"></ion-icon>
                                <span>${headerTitle}</span>
                            </div>
                            <div class="reminder-text">
                                "${safeName(goal.name)}" ${dueText} You've saved ${percent.toFixed(0)}% of $${target.toFixed(2)}
                            </div>
                            <div class="reminder-actions">
                                <button class="reminder-btn" onclick="navigateToScreen('goals')">View Goal</button>
                            </div>
                        </div>
                    `;
                }
            }
        });

        // Weekly summary check-in
        const lastWeeklyCheckin = parseInt(localStorage.getItem('pesso_last_weekly_checkin') || '0');
        const now = Date.now();
        const daysSinceCheckin = lastWeeklyCheckin ? Math.floor((now - lastWeeklyCheckin) / (1000 * 60 * 60 * 24)) : 7;

        if (daysSinceCheckin >= 7) {
            const totalEnvelopes = envelopes.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
            const totalGoals = goals.reduce((sum, g) => sum + (parseFloat(g.saved) || 0), 0);
            const totalSaved = totalEnvelopes + totalGoals;
            remindersHTML += `
                <div class="reminder-card" style="background: linear-gradient(135deg, var(--primary) 0%, var(--info) 100%);">
                    <div class="reminder-header">
                        <ion-icon name="calendar-outline"></ion-icon>
                        <span>Weekly Check-in</span>
                    </div>
                    <div class="reminder-text">
                        You have $${totalSaved.toFixed(2)} total saved. Review your progress and keep saving!
                    </div>
                    <div class="reminder-actions">
                        <button class="reminder-btn" onclick="acknowledgeWeeklyCheckin()">View Goals</button>
                    </div>
                </div>
            `;
        }

        if (remindersHTML) {
            remindersContainer.innerHTML = '<div class="section-title-activity" style="margin-bottom: 12px; padding-left: 4px;">Reminders</div>' + remindersHTML;
            remindersContainer.style.display = 'block';
        } else {
            remindersContainer.style.display = 'none';
        }
    }

    async function loadTransactions() {
        try {
            allTransactions = await getRecentTransactions(30);
            renderTransactions();
        } catch (error) {
            console.error('Error cargando transacciones:', error);
        }
    }

    function renderTransactions() {
        const list = document.getElementById('transactionsList');
        if (!list) return;

        const searchInput = document.getElementById('searchAlerts');
        const term = searchInput ? searchInput.value.toLowerCase().trim() : '';

        let filtered = [];
        if (currentTab === 'all') {
            filtered = allTransactions;
        } else if (currentTab === 'add') {
            filtered = allTransactions.filter(t => t.type === 'add' || t.type === 'goal' || t.type === 'envelope_created' || t.type === 'account_created' || t.type === 'goal_created');
        } else if (currentTab === 'withdraw') {
            filtered = allTransactions.filter(t => t.type === 'withdraw' || t.type === 'envelope_deleted' || t.type === 'account_deleted' || t.type === 'goal_deleted');
        } else if (currentTab === 'transfer') {
            filtered = allTransactions.filter(t => t.type === 'transfer');
        }

        if (term) {
            filtered = filtered.filter(t =>
                (t.title && t.title.toLowerCase().includes(term)) ||
                (t.description && t.description.toLowerCase().includes(term))
            );
        }

        updateCount(filtered.length);

        if (filtered.length === 0) {
            const noMatchesMsg = term ? 'No transactions match your search' : 'Your activity will appear here';
            list.innerHTML = `
                <div class="empty-state-activity">
                    <ion-icon name="receipt-outline"></ion-icon>
                    <h3>No transactions yet</h3>
                    <p>${noMatchesMsg}</p>
                </div>
            `;
            return;
        }

        list.innerHTML = filtered.map(trx => {
            const date = new Date(trx.date);
            const timeStr = typeof formatTimeAgo === 'function' ? formatTimeAgo(date) : date.toLocaleDateString();
            const icon = typeof getTransactionIcon === 'function' ? getTransactionIcon(trx.type) : 'notifications-outline';
            const color = typeof getTransactionColor === 'function' ? getTransactionColor(trx.type) : 'bg-primary';

            let sign = '';
            let amountText = '';
            const isFinancialMovement = trx.type === 'add' || trx.type === 'withdraw' || trx.type === 'transfer' || trx.type === 'goal';
            const parsedAmount = parseFloat(trx.amount);
            if (isFinancialMovement && !isNaN(parsedAmount) && parsedAmount > 0) {
                if (trx.type === 'add' || trx.type === 'goal') {
                    sign = '+';
                } else if (trx.type === 'withdraw') {
                    sign = '-';
                } else {
                    sign = '↔';
                }
                amountText = `$${parsedAmount.toFixed(2)}`;
            }

            const amountBadge = amountText ? `<span class="transaction-amount ${trx.type}">${sign}${amountText}</span>` : '';

            return `
                <div class="transaction-item" data-type="${trx.type}">
                    <div class="transaction-icon ${color}">
                        <ion-icon name="${icon}"></ion-icon>
                    </div>
                    <div class="transaction-content">
                        <div class="transaction-header">
                            <span class="transaction-title">${typeof escapeHtml === 'function' ? escapeHtml(trx.title) : trx.title}</span>
                            ${amountBadge}
                        </div>
                        <div class="transaction-desc">${typeof escapeHtml === 'function' ? escapeHtml(trx.description) : trx.description}</div>
                        <div class="transaction-time">${timeStr}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function updateCount(count = null) {
        const countEl = document.getElementById('transactionCount');
        if (countEl) {
            const total = count !== null ? count : allTransactions.length;
            countEl.textContent = `${total} transaction${total !== 1 ? 's' : ''}`;
        }
    }

    async function clearAllNotifications() {
        if (!confirm('Clear all transaction history?')) return;

        try {
            if (typeof clearStore === 'function') {
                await clearStore('notifications');
            } else if (window.clearStore) {
                await window.clearStore('notifications');
            } else {
                const targetDb = window.db || (typeof db !== 'undefined' ? db : null);
                if (targetDb && targetDb.objectStoreNames.contains('notifications')) {
                    const tx = targetDb.transaction('notifications', 'readwrite');
                    const store = tx.objectStore('notifications');
                    await new Promise((resolve, reject) => {
                        const request = store.clear();
                        request.onsuccess = () => resolve();
                        request.onerror = () => reject(request.error);
                    });
                }
            }

            allTransactions = [];
            renderTransactions();
            updateCount(0);
            if (typeof showToast === 'function') showToast('History cleared');
        } catch (error) {
            console.error('Error clearing notifications:', error);
            if (typeof showToast === 'function') showToast('Error clearing history');
        }
    }

    function switchTab(tabName) {
        currentTab = tabName;

        document.querySelectorAll('#alertTabs .nav-link').forEach(tab => {
            tab.classList.remove('active');
        });

        const tabs = document.querySelectorAll('#alertTabs .nav-link');
        tabs.forEach(tab => {
            const tabAttr = tab.getAttribute('data-tab');
            const labelEl = tab.querySelector('.circle-tab-label');
            const text = (labelEl ? labelEl.textContent : tab.textContent).trim().toLowerCase();
            if (tabAttr === tabName ||
                (tabName === 'all' && (text === 'all' || tabAttr === 'all')) ||
                (tabName === 'add' && (text === 'added' || tabAttr === 'add')) ||
                (tabName === 'withdraw' && (text === 'withdrawn' || tabAttr === 'withdraw')) ||
                (tabName === 'transfer' && (text === 'transfers' || tabAttr === 'transfer'))) {
                tab.classList.add('active');
            }
        });

        renderTransactions();
    }

    let searchListenerAdded = false;
    function setupSearch() {
        if (searchListenerAdded) return;
        searchListenerAdded = true;

        const searchInput = document.getElementById('searchAlerts');
        if (!searchInput) return;

        searchInput.addEventListener('input', () => {
            renderTransactions();
        });
    }

    function acknowledgeWeeklyCheckin() {
        localStorage.setItem('pesso_last_weekly_checkin', Date.now().toString());
        loadReminders();
        if (typeof navigateToScreen === 'function') {
            navigateToScreen('goals');
        }
    }

    // Expose to window
    window.initAlerts = initAlerts;
    window.refreshAlerts = async () => {
        await loadTransactions();
        await loadReminders();
    };
    window.switchTab = switchTab;
    window.clearAllNotifications = clearAllNotifications;
    window.acknowledgeWeeklyCheckin = acknowledgeWeeklyCheckin;
})();
