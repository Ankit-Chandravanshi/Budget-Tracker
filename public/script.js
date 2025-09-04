document.addEventListener('DOMContentLoaded', () => {
    // --- 1. DOM ELEMENTS ---
    const balanceEl = document.getElementById('balance-total');
    const listEl = document.getElementById('list');
    const addForm = document.getElementById('add-form');
    const descriptionInput = document.getElementById('description');
    const amountInput = document.getElementById('amount');
    const categoryInput = document.getElementById('category');
    const dateInput = document.getElementById('date');
    const summaryIncomeEl = document.getElementById('summary-income');
    const summaryExpenseEl = document.getElementById('summary-expense');
    const summarySavingsEl = document.getElementById('summary-savings');
    const categoryChartCanvas = document.getElementById('category-chart').getContext('2d');
    const chartCenterTextEl = document.getElementById('chart-center-text');
    const budgetListEl = document.getElementById('budget-list');
    const filterForm = document.getElementById('filter-form');
    const searchTermInput = document.getElementById('search-term');
    const filterCategorySelect = document.getElementById('filter-category');
    const tabs = document.querySelectorAll('.tab-link');
    const tabContents = document.querySelectorAll('.tab-content');
    // Group Elements
    const groupListView = document.getElementById('group-list-view');
    const groupDetailView = document.getElementById('group-detail-view');
    const createGroupForm = document.getElementById('create-group-form');
    const groupNameInput = document.getElementById('group-name');
    const groupMembersInput = document.getElementById('group-members');
    const groupListEl = document.getElementById('group-list');
    const backToGroupsBtn = document.getElementById('back-to-groups-btn');
    const detailGroupNameEl = document.getElementById('detail-group-name');
    const groupBalancesEl = document.getElementById('group-balances');
    const addGroupExpenseForm = document.getElementById('add-group-expense-form');
    const groupExpenseDescInput = document.getElementById('group-expense-desc');
    const groupExpenseAmountInput = document.getElementById('group-expense-amount');
    const groupExpensePaidBySelect = document.getElementById('group-expense-paid-by');
    const groupExpenseListEl = document.getElementById('group-expense-list');

    // --- 2. GLOBAL STATE & CONFIG ---
    let transactions = [];
    let budgets = {};
    let categoryChart;
    let currentGroupId = null;
    const API_BASE_URL = 'http://localhost:3000/api';
    const CATEGORIES = ["Food", "Transport", "Shopping", "Bills", "Salary", "Other"];

    // --- 3. API HELPER FUNCTIONS ---
    const api = {
        get: async (endpoint) => { try { const response = await fetch(`${API_BASE_URL}/${endpoint}`); if (!response.ok) throw new Error(`Network Error`); return await response.json(); } catch (error) { console.error(`GET Error:`, error); return null; } },
        post: async (endpoint, data) => { try { const response = await fetch(`${API_BASE_URL}/${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), }); if (!response.ok) throw new Error(`Network Error`); return await response.json(); } catch (error) { console.error(`POST Error:`, error); return null; } },
        put: async (endpoint, data) => { try { const response = await fetch(`${API_BASE_URL}/${endpoint}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), }); if (!response.ok) throw new Error(`Network Error`); return await response.json(); } catch (error) { console.error(`PUT Error:`, error); return null; } },
        delete: async (endpoint) => { try { const response = await fetch(`${API_BASE_URL}/${endpoint}`, { method: 'DELETE' }); if (!response.ok) throw new Error(`Network Error`); return true; } catch (error) { console.error(`DELETE Error:`, error); return false; } }
    };

    // --- 4. RENDER & UI FUNCTIONS ---
    // Personal Finance Renders
    const createTransactionItem = (t) => {
        const item = document.createElement('li');
        item.classList.add(t.amount > 0 ? 'income' : 'expense');
        item.setAttribute('data-id', t.id);
        const displayDate = new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        item.innerHTML = `
            <div class="transaction-details"><span class="transaction-text">${t.description}</span><span class="transaction-meta">${t.category} &bull; ${displayDate}</span></div>
            <div class="transaction-right"><span class="transaction-amount">₹${Math.abs(t.amount).toFixed(2)}</span><div class="transaction-actions">
            <button class="edit-btn"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>
            <button class="delete-btn"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
            </div></div>`;
        return item;
    };
    const renderTransactions = (transactionsToRender) => { listEl.innerHTML = ''; if (!transactionsToRender || transactionsToRender.length === 0) { listEl.innerHTML = '<li class="transaction-text">No transactions found.</li>'; return; } transactionsToRender.forEach(t => listEl.appendChild(createTransactionItem(t))); };
    const toggleEditMode = (id) => {
        const item = document.querySelector(`li[data-id="${id}"]`); const transaction = transactions.find(t => t.id === Number(id));
        if (item.classList.contains('editing')) { item.parentNode.replaceChild(createTransactionItem(transaction), item); return; }
        item.classList.add('editing');
        item.innerHTML = `<input type="text" class="edit-description" value="${transaction.description}"><div class="edit-details"><select class="edit-category">${CATEGORIES.map(c => `<option value="${c}" ${transaction.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select><input type="date" class="edit-date" value="${transaction.date}"><input type="number" class="edit-amount" value="${transaction.amount}"></div><div class="edit-actions"><button class="save-btn">Save</button><button class="cancel-btn">Cancel</button></div>`;
    };
    const renderSummary = (summary) => {
        if (!summary) return; const format = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(val);
        summaryIncomeEl.textContent = format(summary.income); summaryExpenseEl.textContent = format(summary.expense); summarySavingsEl.textContent = format(summary.savings);
        summarySavingsEl.classList.toggle('positive', summary.savings >= 0); summarySavingsEl.classList.toggle('negative', summary.savings < 0);
    };
    const renderChart = (spendingData) => {
        if (categoryChart) categoryChart.destroy(); const totalSpent = spendingData.reduce((sum, item) => sum + item.total, 0);
        if (totalSpent > 0) { chartCenterTextEl.innerHTML = `<div class="total-amount">${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalSpent)}</div><div class="total-label">Total Spent</div>`; } else { chartCenterTextEl.innerHTML = ''; }
        if (!spendingData || spendingData.length === 0) { if (categoryChartCanvas.canvas.width > 0) { categoryChartCanvas.clearRect(0, 0, categoryChartCanvas.canvas.width, categoryChartCanvas.canvas.height); } return; };
        categoryChart = new Chart(categoryChartCanvas, { type: 'doughnut', data: { labels: spendingData.map(d => d.category), datasets: [{ data: spendingData.map(d => d.total), backgroundColor: ['#8b5cf6', '#ef4444', '#f97316', '#eab308', '#22c55e', '#0ea5e9'], borderColor: '#1e1e32', borderWidth: 2, }] }, options: { responsive: true, cutout: '70%', plugins: { legend: { position: 'bottom', labels: { color: 'white' } } } } });
    };
    const renderBudgets = (spendingData) => {
        budgetListEl.innerHTML = '';
        const spendingMap = new Map(spendingData.map(item => [item.category, item.total]));
        CATEGORIES.filter(c => c !== 'Salary' && budgets[c]).forEach(category => {
            const budgetAmount = budgets[category] || 0;
            const spentAmount = spendingMap.get(category) || 0;
            const percentage = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
            const budgetItem = document.createElement('div');
            budgetItem.classList.add('budget-item');
            budgetItem.dataset.category = category;
            budgetItem.innerHTML = `<div class="budget-info"><span>${category}</span><span>₹${spentAmount.toFixed(0)} / ₹${budgetAmount}</span></div><div class="progress-bar"><div class="progress-fill ${percentage > 100 ? 'over-budget' : ''}" style="width: ${Math.min(percentage, 100)}%;"></div></div>`;
            budgetListEl.appendChild(budgetItem);
        });
    };

    // Group Finance Renders
    const renderGroupList = (groups) => {
        groupListEl.innerHTML = ''; if (!groups || groups.length === 0) { groupListEl.innerHTML = '<p class="empty-state">No groups yet. Create one!</p>'; return; }
        groups.forEach(group => {
            const item = document.createElement('div');
            item.className = 'group-list-item';
            item.innerHTML = `<h3>${group.name}</h3><p>${group.members.join(', ')}</p>`;
            item.dataset.groupId = group.id;
            groupListEl.appendChild(item);
        });
    };
    const renderGroupDetail = (groupDetails) => {
        detailGroupNameEl.textContent = groupDetails.name;
        groupExpensePaidBySelect.innerHTML = groupDetails.members.map(m => `<option value="${m}">${m}</option>`).join('');
        groupBalancesEl.innerHTML = '';
        Object.entries(groupDetails.balances).forEach(([member, balance]) => {
            const balanceItem = document.createElement('div');
            balanceItem.className = 'balance-item';
            if (balance > 0.01) { balanceItem.innerHTML = `<span>${member}</span> is owed <span class="owed">₹${balance.toFixed(2)}</span>`;
            } else if (balance < -0.01) { balanceItem.innerHTML = `<span>${member}</span> owes <span class="owes">₹${Math.abs(balance).toFixed(2)}</span>`;
            } else { balanceItem.innerHTML = `<span>${member}</span> is settled up`; }
            groupBalancesEl.appendChild(balanceItem);
        });
        groupExpenseListEl.innerHTML = '';
        groupDetails.expenses.forEach(exp => {
            const item = document.createElement('li');
            item.innerHTML = `<span>${exp.description} (₹${exp.amount})</span><span>Paid by <strong>${exp.paid_by}</strong></span>`;
            groupExpenseListEl.appendChild(item);
        });
    };
    const showGroupDetailView = async (groupId) => {
        currentGroupId = groupId;
        const groupDetails = await api.get(`groups/${groupId}/details`);
        if (groupDetails) { renderGroupDetail(groupDetails); groupListView.style.display = 'none'; groupDetailView.style.display = 'block'; }
    };
    const showGroupListView = () => { currentGroupId = null; groupListView.style.display = 'block'; groupDetailView.style.display = 'none'; updateUI(); };

    // --- 5. MASTER UPDATE UI FUNCTION ---
    const updateUI = async () => {
        const [transactionsData, summaryData, spendingData, budgetData, groupsData] = await Promise.all([
            api.get(`transactions?q=${searchTermInput.value}&category=${filterCategorySelect.value}`),
            api.get('reports/summary'),
            api.get('reports/spending-by-category'),
            api.get('budgets'),
            api.get('groups')
        ]);
        if (transactionsData) {
            transactions = transactionsData;
            const total = transactions.reduce((acc, t) => acc + t.amount, 0);
            balanceEl.textContent = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(total);
            renderTransactions(transactions);
        }
        if (summaryData) renderSummary(summaryData);
        if (spendingData) {
            renderChart(spendingData);
            if (budgetData) {
                budgets = budgetData.reduce((acc, b) => ({...acc, [b.category]: b.limit_amount}), {});
                renderBudgets(spendingData);
            }
        }
        if (groupsData) renderGroupList(groupsData);
    };

    // --- 6. EVENT LISTENERS ---
    addForm.addEventListener('submit', async (e) => {
        e.preventDefault(); const newTx = { description: descriptionInput.value, amount: parseFloat(amountInput.value), category: categoryInput.value, date: dateInput.value, };
        if (!newTx.description || isNaN(newTx.amount) || !newTx.category || !newTx.date) { alert("Please fill out all fields."); return; }
        if (await api.post('transactions', newTx)) { addForm.reset(); dateInput.valueAsDate = new Date(); updateUI(); }
    });
    listEl.addEventListener('click', async (e) => {
        const li = e.target.closest('li'); if (!li) return; const id = li.dataset.id;
        if (e.target.closest('.delete-btn')) { if (confirm("Are you sure?")) { if (await api.delete(`transactions/${id}`)) updateUI(); } } 
        else if (e.target.closest('.edit-btn')) { toggleEditMode(id); } 
        else if (e.target.closest('.cancel-btn')) { toggleEditMode(id); } 
        else if (e.target.closest('.save-btn')) {
            const updatedTx = { description: li.querySelector('.edit-description').value, amount: parseFloat(li.querySelector('.edit-amount').value), category: li.querySelector('.edit-category').value, date: li.querySelector('.edit-date').value };
            if (await api.put(`transactions/${id}`, updatedTx)) { updateUI(); }
        }
    });
    filterForm.addEventListener('input', () => updateUI());
    budgetListEl.addEventListener('click', async (e) => {
        const budgetItem = e.target.closest('.budget-item'); if (!budgetItem) { const newCat = prompt("Which category do you want to set a budget for?"); if (newCat && CATEGORIES.includes(newCat)) { const newLim = prompt(`Set budget for ${newCat}`); if(newLim !== null && !isNaN(newLim)) { await api.post('budgets', { category: newCat, limit_amount: parseFloat(newLim) }); updateUI();} } return; }
        const category = budgetItem.dataset.category; const currentLimit = budgets[category] || 0; const newLimit = prompt(`Set monthly budget for ${category}:`, currentLimit);
        if (newLimit !== null && !isNaN(newLimit)) { if (await api.post('budgets', { category, limit_amount: parseFloat(newLimit) })) { updateUI(); } }
    });
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active')); tab.classList.add('active');
            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(`${tab.dataset.tab}-tab-content`).classList.add('active');
        });
    });
    createGroupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const members = groupMembersInput.value.split(',').map(m => m.trim()).filter(m => m);
        const newGroup = { name: groupNameInput.value, members: members };
        if (await api.post('groups', newGroup)) { createGroupForm.reset(); updateUI(); }
    });
    groupListEl.addEventListener('click', (e) => {
        const groupItem = e.target.closest('.group-list-item');
        if (groupItem) { showGroupDetailView(groupItem.dataset.groupId); }
    });
    backToGroupsBtn.addEventListener('click', showGroupListView);
    addGroupExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const expense = {
            description: groupExpenseDescInput.value, amount: parseFloat(groupExpenseAmountInput.value),
            paid_by: groupExpensePaidBySelect.value, date: new Date().toISOString().split('T')[0]
        };
        if (await api.post(`groups/${currentGroupId}/expenses`, expense)) { addGroupExpenseForm.reset(); showGroupDetailView(currentGroupId); }
    });

    // --- 7. INITIALIZATION ---
    dateInput.valueAsDate = new Date();
    updateUI();
});