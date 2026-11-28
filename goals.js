// ==================== PESSO GOALS CONTROLLER ====================
// Handles SVG donut chart, goal cards, creation, editing, deleting, and quick actions.

(function () {
    let goals = [];
    let selectedEmoji = '🎯';
    let editingGoalId = null;
    let activeGoalForSheet = null;
    let tempEnvelopes = [];
    let quickTransferType = 'deposit';

    function parseLocalDate(dateStr) {
        if (!dateStr) return null;
        let d = null;
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        } else {
            d = new Date(dateStr);
        }
        return (d && !isNaN(d.getTime())) ? d : null;
    }

    function setupEventListeners() {
        const fab = document.getElementById('fabAddGoal');
        if (fab) {
            fab.addEventListener('click', openGoalModal);
        }

        const picker = document.getElementById('emojiPicker');
        if (picker) {
            picker.addEventListener('click', (e) => {
                const targetOption = e.target.closest('.emoji-option-goal');
                if (targetOption) {
                    picker.querySelectorAll('.emoji-option-goal').forEach(el => el.classList.remove('selected'));
                    targetOption.classList.add('selected');
                    selectedEmoji = targetOption.dataset.emoji;
                }
            });
        }
    }

    async function initGoals() {
        try {
            setupEventListeners();
            await loadGoals();
        } catch (error) {
            console.error('Error inicializando goals:', error);
            if (typeof showToast === 'function') showToast('Error loading goals');
        }
    }

    async function loadGoals() {
        try {
            let allGoals = await getAllFromStore('goals');
            const now = new Date();
            const validGoals = [];

            for (const goal of allGoals) {
                const saved = goal.saved || 0;
                const target = goal.target || 1;
                const isCompleted = saved >= target;

                if (isCompleted && goal.completedAt) {
                    const completedDate = new Date(goal.completedAt);
                    const daysSinceCompleted = Math.floor((now - completedDate) / (1000 * 60 * 60 * 24));
                    if (daysSinceCompleted > 7) {
                        try {
                            if (goal.saved > 0) {
                                const envelopes = await getAllFromStore('envelopes');
                                let wallet = envelopes.find(e => e.id === 'wallet');
                                if (!wallet) {
                                    wallet = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
                                }
                                wallet.amount = Math.round((wallet.amount + goal.saved) * 100) / 100;
                                await saveToStore('envelopes', wallet);
                                if (typeof addNotification === 'function') {
                                    await addNotification('transfer', 'Goal Auto-Archived', `Completed goal "${goal.name}" auto-archived. Transferred remaining $${goal.saved.toFixed(2)} to Wallet`, goal.saved);
                                }
                            }
                            await deleteFromStore('goals', goal.id);
                        } catch (err) {
                            console.error('Error auto-deleting goal:', err);
                        }
                        continue;
                    }
                }
                validGoals.push(goal);
            }

            goals = validGoals;
            updateTotalGoals();
            renderGoals();
        } catch (error) {
            console.error('Error cargando goals:', error);
        }
    }

    function updateTotalGoals() {
        const totalSaved = goals.reduce((sum, g) => sum + (g.saved || 0), 0);
        const totalTarget = goals.reduce((sum, g) => sum + (g.target || 0), 0);
        const percent = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

        const totalEl = document.getElementById('totalGoalsAmount');
        const textEl = document.getElementById('totalProgressText');
        const fillEl = document.getElementById('totalGoalsProgressFill');

        if (totalEl) {
            totalEl.textContent = `$${totalSaved.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        if (textEl) {
            textEl.textContent = `${percent.toFixed(0)}% of ${goals.length} goal${goals.length !== 1 ? 's' : ''}`;
        }
        if (fillEl) {
            fillEl.style.width = `${Math.min(100, Math.max(0, percent))}%`;
        }

        renderDonutChart(goals);
    }

    function renderDonutChart(goalsList) {
        const svg = document.getElementById('goalsDonutChart');
        const legend = document.getElementById('chartLegend');
        const percentText = document.getElementById('donutPercentText');
        if (!svg || !legend) return;

        const slices = svg.querySelectorAll('.donut-slice');
        slices.forEach(s => s.remove());
        legend.innerHTML = '';

        const totalSaved = goalsList.reduce((sum, g) => sum + (g.saved || 0), 0);
        const totalTarget = goalsList.reduce((sum, g) => sum + (g.target || 0), 0);
        const overallPercent = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

        if (percentText) {
            percentText.textContent = `${overallPercent.toFixed(0)}%`;
        }

        if (totalSaved === 0) {
            legend.innerHTML = `<span style="color: rgba(255,255,255,0.7); display: flex; align-items: center; gap: 4px;"><span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:rgba(255,255,255,0.3);"></span>No savings yet</span>`;
            return;
        }

        const colors = [
            '#FF9500', '#34C759', '#5AC8FA', '#5856D6',
            '#FF2D55', '#AF52DE', '#FFCC00', '#FF3B30'
        ];

        const radius = 45;
        const circumference = 2 * Math.PI * radius;
        let accumulatedOffset = 0;

        goalsList.forEach((goal, index) => {
            const saved = goal.saved || 0;
            if (saved <= 0) return;

            const fraction = saved / totalSaved;
            const color = colors[index % colors.length];

            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('class', 'donut-slice');
            circle.setAttribute('cx', '55');
            circle.setAttribute('cy', '55');
            circle.setAttribute('r', radius.toString());
            circle.setAttribute('fill', 'none');
            circle.setAttribute('stroke', color);
            circle.setAttribute('stroke-width', '10');
            circle.setAttribute('stroke-dasharray', `${fraction * circumference} ${circumference}`);
            circle.setAttribute('stroke-dashoffset', (-accumulatedOffset).toString());
            circle.setAttribute('stroke-linecap', goalsList.length > 1 ? 'butt' : 'round');
            circle.style.transition = 'stroke-dasharray 0.5s ease';
            svg.appendChild(circle);

            accumulatedOffset += fraction * circumference;

            const item = document.createElement('div');
            item.style.display = 'flex';
            item.style.alignItems = 'center';
            item.style.gap = '4px';
            item.style.color = 'white';
            const safeGoalName = typeof escapeHtml === 'function' ? escapeHtml(goal.name) : (goal.name || '');
            item.innerHTML = `
                <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${color};"></span>
                <span>${goal.emoji || '🎯'} ${safeGoalName} (${(fraction * 100).toFixed(0)}%)</span>
            `;
            legend.appendChild(item);
        });
    }

    function openGoalDetailSheet(goalId) {
        activeGoalForSheet = goals.find(g => String(g.id) === String(goalId));
        if (!activeGoalForSheet) return;

        const emojiEl = document.getElementById('sheetGoalEmoji');
        const nameEl = document.getElementById('sheetGoalName');
        const savedEl = document.getElementById('sheetGoalSavedAmount');
        const textEl = document.getElementById('sheetGoalProgressText');
        const fillEl = document.getElementById('sheetGoalProgressBarFill');

        if (emojiEl) emojiEl.textContent = activeGoalForSheet.emoji || '🎯';
        if (nameEl) nameEl.textContent = activeGoalForSheet.name;

        const saved = activeGoalForSheet.saved || 0;
        const target = activeGoalForSheet.target || 1;
        const percent = Math.min(100, (saved / target) * 100);

        if (savedEl) savedEl.textContent = `$${saved.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        if (textEl) textEl.textContent = `Saved of $${target.toLocaleString('en-US', { minimumFractionDigits: 2 })} goal (${percent.toFixed(0)}%)`;
        if (fillEl) fillEl.style.width = `${percent}%`;

        const detailRows = document.getElementById('sheetGoalDetailRows');
        if (detailRows) {
            detailRows.innerHTML = '';

            const targetDate = activeGoalForSheet.date ? parseLocalDate(activeGoalForSheet.date) : null;
            if (targetDate) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                let daysText = '';
                let isOverdue = false;
                let isDueToday = false;

                if (targetDate < today) {
                    const diffTime = Math.abs(today - targetDate);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    daysText = `Overdue by ${diffDays} day${diffDays !== 1 ? 's' : ''}`;
                    isOverdue = true;
                } else if (targetDate.getTime() === today.getTime()) {
                    daysText = 'Due today!';
                    isDueToday = true;
                } else {
                    const diffTime = Math.abs(targetDate - today);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    daysText = `${diffDays} day${diffDays !== 1 ? 's' : ''} remaining`;
                }

                const dateStr = targetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                let dateColor = 'var(--text-secondary)';
                if (isOverdue) dateColor = 'var(--danger)';
                else if (isDueToday) dateColor = 'var(--warning)';

                detailRows.innerHTML += `
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-color);">
                        <span style="color: var(--text-secondary);">Target Date</span>
                        <span style="font-weight: 600;">${dateStr}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-color);">
                        <span style="color: var(--text-secondary);">Timeline</span>
                        <span style="font-weight: 700; color: ${dateColor};">${daysText}</span>
                    </div>
                `;
            } else {
                detailRows.innerHTML += `
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-color);">
                        <span style="color: var(--text-secondary);">Target Date</span>
                        <span style="font-weight: 600; color: var(--text-secondary);">No deadline set</span>
                    </div>
                `;
            }

            const isCompleted = saved >= target;
            if (isCompleted && activeGoalForSheet.completedAt) {
                const completedDate = new Date(activeGoalForSheet.completedAt);
                const now = new Date();
                const daysSinceCompleted = Math.floor((now - completedDate) / (1000 * 60 * 60 * 24));
                const daysUntilDelete = 7 - daysSinceCompleted;

                detailRows.innerHTML += `
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-color);">
                        <span style="color: var(--text-secondary);">Completed On</span>
                        <span style="font-weight: 600; color: var(--success);">${completedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--border-color);">
                        <span style="color: var(--text-secondary);">Status</span>
                        <span style="font-weight: 700; color: var(--success);">Auto-deleting in ${daysUntilDelete} day${daysUntilDelete !== 1 ? 's' : ''}</span>
                    </div>
                `;
            }
        }

        const sheet = document.getElementById('goalDetailSheet');
        if (sheet) {
            sheet.classList.add('active');
            document.body.classList.add('modal-open');
        }
    }

    function closeGoalDetailSheet() {
        const sheet = document.getElementById('goalDetailSheet');
        if (sheet) {
            sheet.classList.remove('active');
            document.body.classList.remove('modal-open');
        }
        activeGoalForSheet = null;
    }

    async function triggerQuickAction(type) {
        if (!activeGoalForSheet) return;

        quickTransferType = type;
        const titleEl = document.getElementById('quickTransferTitle');
        const selectEl = document.getElementById('quickTransferSourceEnvelope');
        const selectLabel = document.getElementById('quickTransferSelectLabel');
        const amountInput = document.getElementById('quickTransferAmount');
        if (amountInput) amountInput.value = '';

        try {
            tempEnvelopes = await getAllFromStore('envelopes');
        } catch (e) {
            console.error('Error loading envelopes:', e);
            tempEnvelopes = [{ id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null }];
        }

        if (selectEl) {
            selectEl.innerHTML = '';
            tempEnvelopes.forEach(env => {
                const option = document.createElement('option');
                option.value = env.id;
                const displayName = env.id === 'wallet' ? 'Wallet' : env.name;
                const emoji = env.id === 'wallet' ? '💰' : (typeof getEnvelopeEmoji === 'function' ? getEnvelopeEmoji(env.icon) : '💰');
                option.textContent = `${emoji} ${displayName} ($${(parseFloat(env.amount) || 0).toFixed(2)})`;
                selectEl.appendChild(option);
            });
        }

        if (type === 'deposit' || type === 'add') {
            if (titleEl) titleEl.textContent = `Deposit to ${activeGoalForSheet.name}`;
            if (selectLabel) selectLabel.textContent = 'Source Envelope';
        } else {
            if (titleEl) titleEl.textContent = `Withdraw from ${activeGoalForSheet.name}`;
            if (selectLabel) selectLabel.textContent = 'Destination Envelope';
        }

        updateQuickTransferLimits();
        const modal = document.getElementById('quickTransferModal');
        if (modal) {
            modal.classList.add('active');
            document.body.classList.add('modal-open');
        }
    }

    function updateQuickTransferLimits() {
        const selectEl = document.getElementById('quickTransferSourceEnvelope');
        const limitEl = document.getElementById('quickTransferLimits');
        if (!selectEl || !limitEl) return;

        const selectedEnvId = selectEl.value;
        const selectedEnv = tempEnvelopes.find(e => e.id === selectedEnvId);
        const envName = selectedEnv ? (selectedEnv.id === 'wallet' ? 'Wallet' : selectedEnv.name) : 'Wallet';

        if (quickTransferType === 'deposit' || quickTransferType === 'add') {
            const availableAmount = selectedEnv ? selectedEnv.amount : 0;
            limitEl.textContent = `Available in ${envName}: $${availableAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        } else {
            const savedAmount = activeGoalForSheet ? (activeGoalForSheet.saved || 0) : 0;
            limitEl.textContent = `Available in Goal: $${savedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
        }
    }

    function closeQuickTransferModal() {
        const modal = document.getElementById('quickTransferModal');
        if (modal) modal.classList.remove('active');
        if (!activeGoalForSheet) {
            document.body.classList.remove('modal-open');
        }
    }

    async function confirmQuickTransfer() {
        if (!activeGoalForSheet) return;

        const amountInput = document.getElementById('quickTransferAmount');
        const selectEl = document.getElementById('quickTransferSourceEnvelope');
        if (!amountInput || !selectEl) return;

        let amount = parseFloat(amountInput.value);
        if (!amount || amount <= 0 || isNaN(amount)) {
            if (typeof showToast === 'function') showToast('Enter a valid amount');
            return;
        }
        amount = Math.round(amount * 100) / 100;

        const envelopeId = selectEl.value;

        try {
            const savedEnvelopes = await getAllFromStore('envelopes');
            let envelope = savedEnvelopes.find(e => e.id === envelopeId);

            if (!envelope) {
                if (envelopeId === 'wallet') {
                    envelope = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
                } else {
                    if (typeof showToast === 'function') showToast('Selected envelope not found');
                    return;
                }
            }

            const envName = envelope.id === 'wallet' ? 'Wallet' : envelope.name;

            const currentEnvAmount = parseFloat(envelope.amount) || 0;
            const currentGoalTarget = parseFloat(activeGoalForSheet.target) || 1;

            if (quickTransferType === 'deposit' || quickTransferType === 'add') {
                if (amount > currentEnvAmount) {
                    if (typeof showToast === 'function') showToast(`Insufficient funds in ${envName}`);
                    return;
                }

                envelope.amount = Math.round((currentEnvAmount - amount) * 100) / 100;
                activeGoalForSheet.saved = Math.round(((parseFloat(activeGoalForSheet.saved) || 0) + amount) * 100) / 100;

                const wasCompleted = activeGoalForSheet.saved >= currentGoalTarget && !activeGoalForSheet.completedAt;
                if (wasCompleted) {
                    activeGoalForSheet.completedAt = new Date().toISOString();
                    if (typeof addNotification === 'function') {
                        await addNotification('goal', 'Goal Completed! 🎉', `Congratulations! You've reached your goal for ${activeGoalForSheet.name}`, activeGoalForSheet.saved);
                    }
                }

                await saveToStore('envelopes', envelope);
                await saveToStore('goals', activeGoalForSheet);

                if (typeof addNotification === 'function') {
                    await addNotification('transfer', 'Goal Deposit', `Deposited $${amount.toFixed(2)} to ${activeGoalForSheet.name} from ${envName}`, amount);
                }

                if (typeof showToast === 'function') showToast(`Deposited $${amount.toFixed(2)} successfully!`);
            } else {
                const savedAmount = activeGoalForSheet.saved || 0;
                if (amount > savedAmount) {
                    if (typeof showToast === 'function') showToast('Insufficient funds in Goal');
                    return;
                }

                envelope.amount = Math.round((envelope.amount + amount) * 100) / 100;
                activeGoalForSheet.saved = Math.round((savedAmount - amount) * 100) / 100;
                if (activeGoalForSheet.saved < activeGoalForSheet.target) {
                    activeGoalForSheet.completedAt = null;
                }

                await saveToStore('envelopes', envelope);
                await saveToStore('goals', activeGoalForSheet);

                if (typeof addNotification === 'function') {
                    await addNotification('transfer', 'Goal Withdrawal', `Withdrew $${amount.toFixed(2)} from ${activeGoalForSheet.name} to ${envName}`, amount);
                }

                if (typeof showToast === 'function') showToast(`Withdrew $${amount.toFixed(2)} successfully!`);
            }

            // Sync global total across all screens
            if (typeof syncAllData === 'function') {
                await syncAllData(true);
            } else {
                if (typeof loadData === 'function') await loadData();
                await loadGoals();
            }

            closeQuickTransferModal();
            closeGoalDetailSheet();
        } catch (e) {
            console.error(e);
            if (typeof showToast === 'function') showToast('Error executing transfer');
        }
    }

    function renderGoals() {
        const goalsList = document.getElementById('goalsList');
        if (!goalsList) return;

        goalsList.innerHTML = '';
        const now = new Date();

        const goalsToShow = goals.filter(goal => {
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

        if (goalsToShow.length === 0) {
            goalsList.innerHTML = `
                <div class="empty-state">
                    <ion-icon name="flag-outline" style="font-size: 64px; color: var(--text-secondary);"></ion-icon>
                    <p>No goals yet</p>
                    <p style="font-size:13px; margin-top:8px;">Tap + to create your first goal</p>
                    <button type="button" class="btn-goal btn-goal-primary" onclick="openGoalModal()" style="margin-top: 16px; padding: 12px 24px; border-radius: var(--radius-full); font-weight: 700; width: auto; display: inline-flex; align-items: center; gap: 8px;">
                        <ion-icon name="add-outline" style="font-size: 18px;"></ion-icon>
                        Create Goal
                    </button>
                </div>
            `;
            return;
        }

        goalsToShow.forEach(goal => {
            const saved = goal.saved || 0;
            const target = goal.target || 1;
            const percent = Math.min(100, (saved / target) * 100);
            const emoji = goal.emoji || '🎯';
            const remaining = target - saved;
            const isCompleted = saved >= target;

            let daysLeft = null;
            let metaHTML = '';
            let completedBadge = '';
            const deleteButton = `
                <button type="button" class="btn-delete-goal" onclick="event.stopPropagation(); deleteGoal('${goal.id}')" title="Delete goal">
                    <ion-icon name="trash-outline"></ion-icon>
                </button>
            `;

            if (isCompleted) {
                const completedDate = goal.completedAt ? new Date(goal.completedAt) : new Date();
                const daysSinceCompleted = Math.floor((now - completedDate) / (1000 * 60 * 60 * 24));
                const daysUntilDelete = 7 - daysSinceCompleted;

                completedBadge = `
                    <div class="goal-completed-badge">
                        <ion-icon name="checkmark-circle-outline"></ion-icon>
                        <span>Completed!</span>
                    </div>
                `;

                if (daysUntilDelete > 0) {
                    metaHTML = `
                        <div class="goal-meta completed">
                            <ion-icon name="time-outline"></ion-icon>
                            <span>Auto-delete in ${daysUntilDelete} day${daysUntilDelete !== 1 ? 's' : ''}</span>
                        </div>
                    `;
                } else {
                    metaHTML = `
                        <div class="goal-meta completed">
                            <ion-icon name="alert-outline"></ion-icon>
                            <span>Will be deleted soon</span>
                        </div>
                    `;
                }
            } else if (goal.date && parseLocalDate(goal.date)) {
                const targetDate = parseLocalDate(goal.date);
                const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                daysLeft = Math.round((targetDate - todayDate) / (1000 * 60 * 60 * 24));

                if (daysLeft < 0) {
                    metaHTML = `
                        <div class="goal-meta overdue">
                            <ion-icon name="alert-circle-outline"></ion-icon>
                            <span>Overdue by ${Math.abs(daysLeft)} day${Math.abs(daysLeft) !== 1 ? 's' : ''}</span>
                        </div>
                    `;
                } else if (daysLeft === 0) {
                    metaHTML = `
                        <div class="goal-meta due-today">
                            <ion-icon name="today-outline"></ion-icon>
                            <span>Due today!</span>
                        </div>
                    `;
                } else {
                    metaHTML = `
                        <div class="goal-meta">
                            <ion-icon name="time-outline"></ion-icon>
                            <span>${daysLeft} days left • $${remaining.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} to go</span>
                        </div>
                    `;
                }
            } else {
                metaHTML = `
                    <div class="goal-meta">
                        <ion-icon name="trending-up-outline"></ion-icon>
                        <span>$${remaining.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} to reach goal</span>
                    </div>
                `;
            }

            const card = document.createElement('div');
            card.className = `goal-card-new ${isCompleted ? 'completed-goal' : ''}`;

            card.innerHTML = `
                <div class="goal-card-header">
                    <div class="goal-icon-large">
                        ${emoji}
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        ${completedBadge}
                        <div class="goal-percent-badge ${isCompleted ? 'completed' : ''}">
                            ${percent.toFixed(0)}%
                        </div>
                        <button type="button" class="btn-edit-goal" onclick="event.stopPropagation(); openEditGoalModal('${goal.id}')" title="Edit goal">
                            <ion-icon name="create-outline"></ion-icon>
                        </button>
                        ${deleteButton}
                    </div>
                </div>
                
                <div class="goal-info-new">
                    <div class="goal-name-new">${(typeof escapeHtml === 'function' ? escapeHtml(goal.name) : goal.name) || 'Goal'}</div>
                    <div class="goal-amount-new">
                        <strong>$${saved.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> of $${target.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    
                    <div class="goal-progress-new">
                        <div class="goal-progress-fill-new ${isCompleted ? 'completed' : ''}" style="width: ${percent}%;"></div>
                    </div>
                    
                    ${metaHTML}
                </div>
            `;
            card.onclick = (e) => {
                if (e.target.closest('.btn-delete-goal') || e.target.closest('.btn-edit-goal')) {
                    return;
                }
                openGoalDetailSheet(goal.id);
            };

            goalsList.appendChild(card);
        });
    }

    function openGoalModal() {
        editingGoalId = null;
        const modal = document.getElementById('addGoalModal');
        const titleEl = document.getElementById('goalModalTitle');
        const submitBtn = document.getElementById('goalModalSubmitBtn');
        const nameInput = document.getElementById('newGoalName');
        const targetInput = document.getElementById('newGoalTarget');
        const dateInput = document.getElementById('newGoalDate');
        const picker = document.getElementById('emojiPicker');

        if (titleEl) titleEl.textContent = 'New Goal';
        if (submitBtn) submitBtn.textContent = 'Create Goal';

        if (nameInput) nameInput.value = '';
        if (targetInput) targetInput.value = '';
        if (dateInput) dateInput.value = '';

        selectedEmoji = '🎯';

        if (picker) {
            picker.querySelectorAll('.emoji-option-goal').forEach(el => el.classList.remove('selected'));
            const defaultEmoji = picker.querySelector('[data-emoji="🎯"]');
            if (defaultEmoji) defaultEmoji.classList.add('selected');
        }

        if (modal) {
            modal.classList.add('active');
            document.body.classList.add('modal-open');
            document.body.style.overflow = 'hidden';
        }
    }

    function openEditGoalModal(goalId) {
        const goal = goals.find(g => String(g.id) === String(goalId));
        if (!goal) return;

        editingGoalId = goal.id;

        const modal = document.getElementById('addGoalModal');
        const titleEl = document.getElementById('goalModalTitle');
        const submitBtn = document.getElementById('goalModalSubmitBtn');
        const nameInput = document.getElementById('newGoalName');
        const targetInput = document.getElementById('newGoalTarget');
        const dateInput = document.getElementById('newGoalDate');
        const picker = document.getElementById('emojiPicker');

        if (titleEl) titleEl.textContent = 'Edit Goal';
        if (submitBtn) submitBtn.textContent = 'Save Changes';

        if (nameInput) nameInput.value = goal.name || '';
        if (targetInput) targetInput.value = goal.target || '';
        if (dateInput) dateInput.value = goal.date || '';

        selectedEmoji = goal.emoji || '🎯';

        if (picker) {
            picker.querySelectorAll('.emoji-option-goal').forEach(el => el.classList.remove('selected'));
            const matchEmoji = picker.querySelector(`[data-emoji="${selectedEmoji}"]`) || picker.querySelector('[data-emoji="🎯"]');
            if (matchEmoji) matchEmoji.classList.add('selected');
        }

        if (modal) {
            modal.classList.add('active');
            document.body.classList.add('modal-open');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeGoalModal() {
        editingGoalId = null;
        const modal = document.getElementById('addGoalModal');
        if (modal) {
            modal.classList.remove('active');
            document.body.classList.remove('modal-open');
            document.body.style.overflow = '';
        }
    }

    async function saveNewGoal() {
        const nameInput = document.getElementById('newGoalName');
        const targetInput = document.getElementById('newGoalTarget');
        const dateInput = document.getElementById('newGoalDate');

        if (!nameInput || !targetInput) {
            if (typeof showToast === 'function') showToast('Error: Form not found');
            return;
        }

        const name = nameInput.value.trim();
        let target = parseFloat(targetInput.value);
        const date = dateInput && dateInput.value ? dateInput.value : null;

        if (!name) {
            if (typeof showToast === 'function') showToast('Enter a goal name');
            return;
        }

        if (!target || target <= 0 || isNaN(target)) {
            if (typeof showToast === 'function') showToast('Enter a valid target amount');
            return;
        }
        target = Math.round(target * 100) / 100;

        // If editing an existing goal
        if (editingGoalId) {
            const existingGoal = goals.find(g => String(g.id) === String(editingGoalId));
            if (!existingGoal) {
                editingGoalId = null;
                return;
            }
            existingGoal.name = name;
            existingGoal.target = target;
            existingGoal.emoji = selectedEmoji || '🎯';
            existingGoal.date = date;

            const isNowCompleted = (existingGoal.saved || 0) >= target;
            if (isNowCompleted && !existingGoal.completedAt) {
                existingGoal.completedAt = new Date().toISOString();
            } else if (!isNowCompleted) {
                existingGoal.completedAt = null;
            }

            try {
                await saveToStore('goals', existingGoal);
                editingGoalId = null;

                if (typeof addNotification === 'function') {
                    await addNotification(
                        'goal_updated',
                        'Goal Updated',
                        `Updated goal "${name}" ${selectedEmoji || '🎯'}`
                    );
                }

                if (typeof syncAllData === 'function') {
                    await syncAllData(true);
                } else {
                    updateTotalGoals();
                    renderGoals();
                }
                closeGoalModal();
                if (typeof showToast === 'function') showToast('Goal updated successfully!');
            } catch (error) {
                console.error('Error updating goal:', error);
                if (typeof showToast === 'function') showToast('Error updating goal');
            }
            return;
        }

        const newGoal = {
            id: Date.now().toString(),
            name: name,
            target: target,
            saved: 0,
            emoji: selectedEmoji || '🎯',
            date: date,
            created: new Date().toISOString(),
            completedAt: null
        };

        try {
            await saveToStore('goals', newGoal);
            goals.push(newGoal);

            if (typeof addNotification === 'function') {
                await addNotification(
                    'goal_created',
                    'New Goal Created',
                    `Created goal "${name}" ${selectedEmoji || '🎯'} with target of $${target.toFixed(2)}`
                );
            }

            if (typeof syncAllData === 'function') {
                await syncAllData(true);
            } else {
                updateTotalGoals();
                renderGoals();
            }
            closeGoalModal();
            if (typeof showToast === 'function') showToast('Goal created successfully!');
        } catch (error) {
            console.error('Error creating goal:', error);
            if (typeof showToast === 'function') showToast('Error creating goal');
        }
    }

    function openTransferGoalModal() {
        if (!goals || goals.length < 2) {
            if (typeof showToast === 'function') {
                showToast('You need at least 2 active goals to transfer between goals');
            }
            return;
        }
        populateGoalTransferSelects();
        const modal = document.getElementById('transferGoalModal');
        if (modal) {
            modal.classList.add('active');
            document.body.classList.add('modal-open');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeTransferGoalModal() {
        const modal = document.getElementById('transferGoalModal');
        if (modal) {
            modal.classList.remove('active');
            document.body.classList.remove('modal-open');
            document.body.style.overflow = '';
        }
        const amtInput = document.getElementById('transferGoalAmount');
        if (amtInput) amtInput.value = '';
    }

    function populateGoalTransferSelects() {
        const fromSelect = document.getElementById('transferFromGoal');
        const toSelect = document.getElementById('transferToGoal');

        if (!fromSelect || !toSelect) return;

        fromSelect.innerHTML = '';
        toSelect.innerHTML = '';

        if (goals.length < 2) {
            const option = document.createElement('option');
            option.textContent = 'Need 2+ goals';
            fromSelect.appendChild(option.cloneNode(true));
            toSelect.appendChild(option.cloneNode(true));
            return;
        }

        goals.forEach((goal) => {
            const optionFrom = document.createElement('option');
            optionFrom.value = goal.id;
            optionFrom.textContent = `${goal.emoji} ${goal.name} ($${(goal.saved || 0).toFixed(2)})`;
            fromSelect.appendChild(optionFrom);

            const optionTo = document.createElement('option');
            optionTo.value = goal.id;
            optionTo.textContent = `${goal.emoji} ${goal.name} ($${(goal.saved || 0).toFixed(2)})`;
            toSelect.appendChild(optionTo);
        });

        if (goals.length >= 2) {
            toSelect.selectedIndex = 1;
        }
    }

    async function confirmTransferGoal() {
        const fromSelect = document.getElementById('transferFromGoal');
        const toSelect = document.getElementById('transferToGoal');
        const amountInput = document.getElementById('transferGoalAmount');

        if (!fromSelect || !toSelect || !amountInput) return;

        const fromId = fromSelect.value;
        const toId = toSelect.value;
        let amount = parseFloat(amountInput.value);

        if (fromId === toId) {
            if (typeof showToast === 'function') showToast('Select different goals');
            return;
        }

        if (!amount || amount <= 0 || isNaN(amount)) {
            if (typeof showToast === 'function') showToast('Enter a valid amount');
            return;
        }
        amount = Math.round(amount * 100) / 100;

        const fromGoal = goals.find(g => String(g.id) === String(fromId));
        const toGoal = goals.find(g => String(g.id) === String(toId));

        if (!fromGoal || !toGoal) {
            if (typeof showToast === 'function') showToast('Goals not found');
            return;
        }

        if (amount > (fromGoal.saved || 0)) {
            if (typeof showToast === 'function') showToast('Insufficient funds in source goal');
            return;
        }

        fromGoal.saved = Math.round(((fromGoal.saved || 0) - amount) * 100) / 100;
        toGoal.saved = Math.round(((toGoal.saved || 0) + amount) * 100) / 100;

        if (fromGoal.saved < (fromGoal.target || 0)) {
            fromGoal.completedAt = null;
        }

        const wasCompleted = toGoal.saved >= (toGoal.target || 0) && !toGoal.completedAt;
        if (wasCompleted) {
            toGoal.completedAt = new Date().toISOString();
            if (typeof addNotification === 'function') {
                await addNotification('goal', 'Goal Completed! 🎉', `Congratulations! You've reached your goal for ${toGoal.name}`, toGoal.saved);
            }
        }

        try {
            await saveToStore('goals', fromGoal);
            await saveToStore('goals', toGoal);

            if (typeof addNotification === 'function') {
                await addNotification(
                    'transfer',
                    'Goal Transfer Completed',
                    `Transferred $${amount.toFixed(2)} from ${fromGoal.name} to ${toGoal.name}`,
                    amount
                );
            }

            if (typeof syncAllData === 'function') {
                await syncAllData(true);
            } else {
                updateTotalGoals();
                renderGoals();
            }
            if (typeof showToast === 'function') showToast(`Transferred $${amount.toFixed(2)}`);

            closeTransferGoalModal();
            amountInput.value = '';
        } catch (error) {
            console.error('Error transferring:', error);
            if (typeof showToast === 'function') showToast('Error transferring');
        }
    }

    async function deleteGoal(goalId) {
        const goal = goals.find(g => String(g.id) === String(goalId));
        if (!goal) return;

        const savedAmount = goal.saved || 0;
        const confirmMsg = savedAmount > 0
            ? `Are you sure you want to delete "${goal.name}"? Any remaining balance ($${savedAmount.toFixed(2)}) will be transferred back to your Wallet.`
            : `Are you sure you want to delete "${goal.name}"?`;

        if (!confirm(confirmMsg)) {
            return;
        }

        try {
            if (savedAmount > 0) {
                const envelopes = await getAllFromStore('envelopes');
                let wallet = envelopes.find(e => e.id === 'wallet');
                if (!wallet) {
                    wallet = { id: 'wallet', name: 'Wallet', icon: 'wallet', amount: 0, goal: null };
                }
                wallet.amount = Math.round((wallet.amount + savedAmount) * 100) / 100;
                await saveToStore('envelopes', wallet);
                if (typeof addNotification === 'function') {
                    await addNotification('transfer', 'Goal Funds Returned', `Deleted goal "${goal.name}". Transferred $${savedAmount.toFixed(2)} to Wallet`, savedAmount);
                }
            } else {
                if (typeof addNotification === 'function') {
                    await addNotification('goal_deleted', 'Goal Deleted', `Deleted goal "${goal.name}"`, 0);
                }
            }

            await deleteFromStore('goals', goalId);
            goals = goals.filter(g => g.id !== goalId);

            if (typeof syncAllData === 'function') {
                await syncAllData(true);
            } else {
                if (typeof loadData === 'function') await loadData();
                updateTotalGoals();
                renderGoals();
            }
            if (typeof showToast === 'function') showToast(savedAmount > 0 ? `Deleted goal and refunded $${savedAmount.toFixed(2)} to Wallet` : 'Goal deleted');
        } catch (error) {
            console.error('Error deleting goal:', error);
            if (typeof showToast === 'function') showToast('Error deleting goal');
        }
    }

    function deleteActiveSheetGoal() {
        if (!activeGoalForSheet) return;
        const id = activeGoalForSheet.id;
        closeGoalDetailSheet();
        deleteGoal(id);
    }

    // Expose functions to window
    window.initGoals = initGoals;
    window.refreshGoals = loadGoals;
    window.openGoalModal = openGoalModal;
    window.openEditGoalModal = openEditGoalModal;
    window.closeGoalModal = closeGoalModal;
    window.saveNewGoal = saveNewGoal;
    window.openTransferGoalModal = openTransferGoalModal;
    window.closeTransferGoalModal = closeTransferGoalModal;
    window.confirmTransferGoal = confirmTransferGoal;
    window.openGoalDetailSheet = openGoalDetailSheet;
    window.closeGoalDetailSheet = closeGoalDetailSheet;
    window.triggerQuickAction = triggerQuickAction;
    window.updateQuickTransferLimits = updateQuickTransferLimits;
    window.closeQuickTransferModal = closeQuickTransferModal;
    window.confirmQuickTransfer = confirmQuickTransfer;
    window.deleteGoal = deleteGoal;
    window.deleteActiveSheetGoal = deleteActiveSheetGoal;
})();
