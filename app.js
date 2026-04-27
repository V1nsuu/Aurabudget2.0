'use strict';

function resolveApiBaseUrl() {
    const isHttpPage = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    const isFlaskOrigin = isHttpPage && window.location.port === '5000';

    if (isFlaskOrigin) {
        return '';
    }

    return 'http://127.0.0.1:5000';
}

const API_BASE_URL = resolveApiBaseUrl();

function apiUrl(path) {
    return `${API_BASE_URL}${path}`;
}

const AUTH_TOKEN_KEY = 'vget.auth.token';
const STARTUP_VIEW = 'dashboard';
localStorage.removeItem(AUTH_TOKEN_KEY);
sessionStorage.removeItem(AUTH_TOKEN_KEY);

const API = {
    auth: {
        login: apiUrl('/login'),
        session: apiUrl('/session'),
        logout: apiUrl('/logout')
    },
    categories: apiUrl('/categories'),
    transactions: {
        list: apiUrl('/transactions'),
        create: apiUrl('/add_transaction'),
        update(transactionId) {
            return apiUrl(`/update_transaction/${transactionId}`);
        },
        remove(transactionId) {
            return apiUrl(`/delete_transaction/${transactionId}`);
        }
    },
    plans: {
        list: apiUrl('/plans'),
        create: apiUrl('/plans'),
        update(planId) {
            return apiUrl(`/plans/${planId}`);
        },
        remove(planId) {
            return apiUrl(`/plans/${planId}`);
        }
    },
    goals: {
        list: apiUrl('/goals'),
        create: apiUrl('/goals'),
        update(goalId) {
            return apiUrl(`/goals/${goalId}`);
        },
        remove(goalId) {
            return apiUrl(`/goals/${goalId}`);
        }
    },
    bills: {
        list: apiUrl('/bills'),
        create: apiUrl('/bills'),
        update(billId) {
            return apiUrl(`/bills/${billId}`);
        },
        remove(billId) {
            return apiUrl(`/bills/${billId}`);
        }
    },
    settings: apiUrl('/settings')
};

const VIEW_METADATA = {
    dashboard: {
        kicker: 'Financial Workspace',
        title: 'Welcome to VGET'
    },
    statistics: {
        kicker: 'Statistics',
        title: 'Cashflow and Spending Trends'
    },
    planning: {
        kicker: 'Planning',
        title: 'Budget and Review Planner'
    },
    goals: {
        kicker: 'Goals',
        title: 'Savings and Milestone Tracker'
    },
    bills: {
        kicker: 'Bills',
        title: 'Upcoming Payments and Reminders'
    },
    settings: {
        kicker: 'Settings',
        title: 'Profile and App Preferences'
    }
};

const appState = {
    categories: [],
    transactions: [],
    plans: [],
    goals: [],
    bills: [],
    settings: {
        name: 'New User',
        currency: 'PHP',
        week_start: 'Monday',
        default_view: STARTUP_VIEW,
        bill_reminders: true,
        goal_alerts: false
    }
};

const authState = {
    token: '',
    user: null,
    submitting: false
};

const modalState = {
    mode: 'create',
    kind: 'income',
    id: null
};

const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const pageKicker = document.getElementById('page-kicker');
const pageTitle = document.getElementById('page-title');
const navItems = Array.from(document.querySelectorAll('[data-nav-item]'));
const panels = Array.from(document.querySelectorAll('[data-view-panel]'));
const themeToggleButton = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const themeLabel = document.getElementById('theme-label');
const logoutButton = document.getElementById('logout-button');
const userAvatarText = document.getElementById('user-avatar-text');

const authRefs = {
    form: document.getElementById('login-form'),
    email: document.getElementById('login-email'),
    password: document.getElementById('login-password'),
    passwordToggle: document.getElementById('login-password-toggle'),
    passwordIcon: document.getElementById('login-password-icon'),
    submit: document.getElementById('login-submit'),
    emailError: document.getElementById('login-email-error'),
    passwordError: document.getElementById('login-password-error'),
    feedback: document.getElementById('login-feedback'),
    success: document.getElementById('login-success')
};

const dashboardRefs = {
    goalCount: document.getElementById('dashboard-goal-count'),
    transactionCount: document.getElementById('dashboard-transaction-count'),
    onboardingNote: document.getElementById('dashboard-onboarding-note'),
    totalBalanceValue: document.getElementById('total-balance-value'),
    totalBalanceNote: document.getElementById('total-balance-note'),
    totalBalanceProgress: document.getElementById('total-balance-progress'),
    totalBalanceProgressLabel: document.getElementById('total-balance-progress-label'),
    billsValue: document.getElementById('bills-value'),
    billsNote: document.getElementById('bills-note'),
    billsProgress: document.getElementById('bills-progress'),
    billsProgressLabel: document.getElementById('bills-progress-label'),
    savingsValue: document.getElementById('savings-value'),
    savingsNote: document.getElementById('savings-note'),
    savingsProgress: document.getElementById('savings-progress'),
    savingsProgressLabel: document.getElementById('savings-progress-label'),
    netWorthValue: document.getElementById('net-worth-value'),
    netWorthNote: document.getElementById('net-worth-note'),
    netWorthProgress: document.getElementById('net-worth-progress'),
    netWorthProgressLabel: document.getElementById('net-worth-progress-label'),
    planCountBadge: document.getElementById('dashboard-plan-count-badge'),
    weeklyIncomeValue: document.getElementById('weekly-income-value'),
    weeklySpendingValue: document.getElementById('weekly-spending-value'),
    weeklySummaryNote: document.getElementById('weekly-summary-note'),
    focusList: document.getElementById('dashboard-focus-list'),
    spendingTotalValue: document.getElementById('spending-total-value'),
    spendingCategoriesList: document.getElementById('spending-categories-list'),
    recentTransactionsBody: document.getElementById('recent-transactions-body')
};

const recentTransactionsModalRefs = {
    trigger: document.getElementById('recent-transactions-view-all'),
    overlay: document.getElementById('recent-transactions-modal'),
    closeButton: document.getElementById('close-recent-transactions-modal'),
    summary: document.getElementById('recent-transactions-modal-summary'),
    body: document.getElementById('recent-transactions-modal-body')
};

const statisticsRefs = {
    monthlyIncome: document.getElementById('statistics-monthly-income'),
    monthlyExpense: document.getElementById('statistics-monthly-expense'),
    savingsRate: document.getElementById('statistics-savings-rate'),
    averageTransaction: document.getElementById('statistics-average-transaction'),
    cashflowIncomeBars: Array.from({ length: 6 }, (_, index) => document.getElementById(`cashflow-income-${index}`)),
    cashflowExpenseBars: Array.from({ length: 6 }, (_, index) => document.getElementById(`cashflow-expense-${index}`)),
    cashflowLabels: Array.from({ length: 6 }, (_, index) => document.getElementById(`cashflow-label-${index}`)),
    spendingMixBars: Array.from({ length: 4 }, (_, index) => document.getElementById(`spending-mix-bar-${index}`)),
    spendingMixLabels: Array.from({ length: 4 }, (_, index) => document.getElementById(`spending-mix-label-${index}`))
};

const planningRefs = {
    totalPlanned: document.getElementById('planning-total-planned'),
    activeCount: document.getElementById('planning-active-count'),
    nextReview: document.getElementById('planning-next-review'),
    averagePlanned: document.getElementById('planning-average-planned'),
    list: document.getElementById('planning-list'),
    milestonesList: document.getElementById('planning-milestones-list'),
    boardList: document.getElementById('planning-board-list')
};

const goalsRefs = {
    list: document.getElementById('goals-list'),
    timelineList: document.getElementById('goals-timeline-list')
};

const billsRefs = {
    upcomingTotal: document.getElementById('bills-upcoming-total'),
    paidCount: document.getElementById('bills-paid-count'),
    overdueCount: document.getElementById('bills-overdue-count'),
    autopayCount: document.getElementById('bills-autopay-count'),
    list: document.getElementById('bills-list'),
    reminderList: document.getElementById('bills-reminder-list')
};

const settingsRefs = {
    displayName: document.getElementById('settings-display-name'),
    currency: document.getElementById('settings-currency'),
    weekStart: document.getElementById('settings-week-start'),
    defaultView: document.getElementById('settings-default-view'),
    saveButton: document.getElementById('settings-save-button'),
    billRemindersToggle: document.getElementById('settings-bill-reminders-toggle'),
    goalAlertsToggle: document.getElementById('settings-goal-alerts-toggle')
};

const modalRefs = {
    overlay: document.getElementById('entry-modal'),
    panel: document.getElementById('entry-modal-panel'),
    kicker: document.getElementById('entry-modal-kicker'),
    title: document.getElementById('entry-modal-title'),
    description: document.getElementById('entry-modal-description'),
    error: document.getElementById('entry-form-error'),
    form: document.getElementById('entry-form'),
    submit: document.getElementById('entry-submit'),
    kindInput: document.getElementById('entry-kind'),
    recordIdInput: document.getElementById('entry-record-id'),
    closeButton: document.getElementById('close-entry-modal'),
    cancelButton: document.getElementById('cancel-entry-modal'),
    transactionFields: document.getElementById('transaction-fields'),
    planFields: document.getElementById('plan-fields'),
    goalFields: document.getElementById('goal-fields'),
    billFields: document.getElementById('bill-fields'),
    transactionAmount: document.getElementById('transaction-amount'),
    transactionCategory: document.getElementById('transaction-category'),
    transactionDate: document.getElementById('transaction-date'),
    transactionNote: document.getElementById('transaction-note'),
    planName: document.getElementById('plan-name'),
    planPlannedAmount: document.getElementById('plan-planned-amount'),
    planActualAmount: document.getElementById('plan-actual-amount'),
    planReviewDate: document.getElementById('plan-review-date'),
    planNote: document.getElementById('plan-note'),
    goalTitle: document.getElementById('goal-title'),
    goalTargetAmount: document.getElementById('goal-target-amount'),
    goalCurrentAmount: document.getElementById('goal-current-amount'),
    goalTargetDate: document.getElementById('goal-target-date'),
    goalNote: document.getElementById('goal-note'),
    billName: document.getElementById('bill-name'),
    billAmount: document.getElementById('bill-amount'),
    billDueDate: document.getElementById('bill-due-date'),
    billFrequency: document.getElementById('bill-frequency'),
    billStatus: document.getElementById('bill-status'),
    billAutopay: document.getElementById('bill-autopay'),
    billNote: document.getElementById('bill-note')
};

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatCurrency(value) {
    return new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: appState.settings.currency || 'PHP',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number(value || 0));
}

function formatShortDate(dateValue) {
    if (!dateValue) {
        return 'Not Set';
    }

    const parsedDate = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) {
        return dateValue;
    }

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    }).format(parsedDate);
}

function formatMonthLabel(dateValue) {
    const parsedDate = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) {
        return dateValue;
    }

    return new Intl.DateTimeFormat('en-PH', {
        month: 'short'
    }).format(parsedDate);
}

function pluralize(count, singular, plural) {
    return count === 1 ? singular : plural;
}

function todayString() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function storeAuthToken(token) {
    authState.token = token || '';
    if (authState.token) {
        sessionStorage.setItem(AUTH_TOKEN_KEY, authState.token);
    } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
}

function resetAppState() {
    appState.categories = [];
    appState.transactions = [];
    appState.plans = [];
    appState.goals = [];
    appState.bills = [];
    appState.settings = {
        name: 'New User',
        currency: 'PHP',
        week_start: 'Monday',
        default_view: STARTUP_VIEW,
        bill_reminders: true,
        goal_alerts: false
    };
}

function showAuthScreen() {
    closeEntryModal();
    closeRecentTransactionsModal();
    appShell.classList.add('opacity-0');
    window.setTimeout(function () {
        appShell.classList.add('hidden');
    }, 200);
    authScreen.classList.remove('hidden');
    window.setTimeout(function () {
        authRefs.email.focus();
    }, 80);
}

function showAppShell() {
    authScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    window.requestAnimationFrame(function () {
        appShell.classList.remove('opacity-0');
    });
}

function fetchJson(url, options, requestOptions) {
    const settings = requestOptions || {};
    const requestHeaders = Object.assign({}, options && options.headers ? options.headers : {});

    if (authState.token && !settings.publicRequest) {
        requestHeaders['X-Auth-Token'] = authState.token;
    }

    return fetch(url, Object.assign({}, options, {
        headers: requestHeaders
    }))
        .then(async function (response) {
            const payload = await response.json().catch(function () {
                return {};
            });

            if (!response.ok) {
                if (response.status === 401 && !settings.publicRequest) {
                    storeAuthToken('');
                    authState.user = null;
                    resetAppState();
                    setActiveView(STARTUP_VIEW);
                    showAuthScreen();
                    throw new Error(payload.error || 'Your session has ended. Please log in again.');
                }
                throw new Error(payload.error || payload.message || 'Request failed.');
            }

            return payload;
        })
        .catch(function (error) {
            if (error instanceof TypeError) {
                const runningFromFile = window.location.protocol === 'file:';
                const contextMessage = runningFromFile
                    ? 'The page is opened directly from a file, so the browser needs the Flask server at http://127.0.0.1:5000.'
                    : `The browser could not reach the Flask backend at ${API_BASE_URL || window.location.origin}.`;

                throw new Error(`${contextMessage} Start it with "python app.py", then reload the page.`);
            }

            throw error;
        });
}

function showAlert(message) {
    window.alert(message);
}

function showModalError(message) {
    modalRefs.error.textContent = message;
    modalRefs.error.classList.remove('hidden');
}

function clearModalError() {
    modalRefs.error.textContent = '';
    modalRefs.error.classList.add('hidden');
}

function setLoginFieldError(fieldName, message) {
    const target = fieldName === 'email' ? authRefs.emailError : authRefs.passwordError;
    target.textContent = message || '';
}

function setLoginFeedback(message, tone) {
    authRefs.feedback.textContent = message || '';
    authRefs.feedback.classList.toggle('hidden', !message);
    authRefs.feedback.classList.remove(
        'border-danger/30',
        'bg-danger/10',
        'text-danger',
        'border-emerald-400/30',
        'bg-emerald-500/10',
        'text-emerald-700',
        'dark:text-emerald-300'
    );

    if (!message) {
        return;
    }

    if (tone === 'success') {
        authRefs.feedback.classList.add('border-emerald-400/30', 'bg-emerald-500/10', 'text-emerald-700', 'dark:text-emerald-300');
    } else {
        authRefs.feedback.classList.add('border-danger/30', 'bg-danger/10', 'text-danger');
    }
}

function setLoginSuccess(message) {
    authRefs.success.textContent = message || '';
    authRefs.success.classList.toggle('hidden', !message);
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function validateLoginForm(showErrors) {
    const emailValue = authRefs.email.value.trim();
    const passwordValue = authRefs.password.value;
    const emailError = !emailValue
        ? 'Email is required.'
        : (!isValidEmail(emailValue) ? 'Please enter a valid email address.' : '');
    const passwordError = !passwordValue ? 'Password is required.' : '';

    if (showErrors) {
        setLoginFieldError('email', emailError);
        setLoginFieldError('password', passwordError);
    }

    return !emailError && !passwordError;
}

function syncLoginSubmitState() {
    const hasEmail = Boolean(authRefs.email.value.trim());
    const hasPassword = Boolean(authRefs.password.value);
    const canSubmit = hasEmail && hasPassword && isValidEmail(authRefs.email.value.trim()) && !authState.submitting;
    authRefs.submit.disabled = !canSubmit;
    authRefs.submit.textContent = authState.submitting ? 'Signing In...' : 'Log In';
}

function clearLoginMessages() {
    setLoginFieldError('email', '');
    setLoginFieldError('password', '');
    setLoginFeedback('', 'error');
    setLoginSuccess('');
}

function getCurrentDisplayName() {
    const displayName = String(appState.settings.name || (authState.user && authState.user.name) || 'User').trim();
    return displayName || 'User';
}

function updatePageHeading(viewName) {
    const nextView = viewName && VIEW_METADATA[viewName] ? viewName : getActiveView();
    const metadata = VIEW_METADATA[nextView] || VIEW_METADATA.dashboard;

    pageKicker.textContent = metadata.kicker;
    pageTitle.textContent = nextView === 'dashboard'
        ? `Welcome to VGET, ${getCurrentDisplayName()}`
        : metadata.title;
}

function toggleLoginPasswordVisibility() {
    const isVisible = authRefs.password.type === 'text';
    authRefs.password.type = isVisible ? 'password' : 'text';
    authRefs.passwordIcon.className = isVisible ? 'fa fa-eye' : 'fa fa-eye-slash';
    authRefs.passwordToggle.setAttribute('aria-label', isVisible ? 'Show password' : 'Hide password');
    authRefs.passwordToggle.setAttribute('aria-pressed', String(!isVisible));
}

function renderCurrentUser() {
    const displayName = getCurrentDisplayName();
    userAvatarText.textContent = displayName.charAt(0).toUpperCase();
    updatePageHeading();
}

async function handleLoginSubmit(event) {
    event.preventDefault();
    clearLoginMessages();

    if (!validateLoginForm(true)) {
        syncLoginSubmitState();
        return;
    }

    authState.submitting = true;
    syncLoginSubmitState();

    try {
        const response = await fetchJson(API.auth.login, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: authRefs.email.value.trim(),
                password: authRefs.password.value
            })
        }, {
            publicRequest: true
        });

        storeAuthToken(response.token);
        authState.user = response.user || null;
        setLoginSuccess(response.message || 'Login successful.');
        await loadInitialData();
        renderAll();
        setActiveView(STARTUP_VIEW);
        renderCurrentUser();
        window.setTimeout(function () {
            showAppShell();
            clearLoginMessages();
            authRefs.form.reset();
            syncLoginSubmitState();
        }, 220);
    } catch (error) {
        setLoginFeedback(error.message === 'Incorrect email or password.' ? error.message : error.message, 'error');
    } finally {
        authState.submitting = false;
        syncLoginSubmitState();
    }
}

async function restoreSession() {
    if (!authState.token) {
        setDefaultGuestTheme();
        showAuthScreen();
        syncLoginSubmitState();
        return false;
    }

    try {
        const sessionResponse = await fetchJson(API.auth.session);
        authState.user = sessionResponse.user || null;
        await loadInitialData();
        renderAll();
        setActiveView(STARTUP_VIEW);
        renderCurrentUser();
        showAppShell();
        return true;
    } catch (error) {
        storeAuthToken('');
        authState.user = null;
        resetAppState();
        setActiveView(STARTUP_VIEW);
        setDefaultGuestTheme();
        showAuthScreen();
        syncLoginSubmitState();
        return false;
    }
}

async function handleLogout() {
    try {
        if (authState.token) {
            await fetchJson(API.auth.logout, {
                method: 'POST'
            });
        }
    } catch (error) {
        // Let logout finish locally even if the request fails.
    }

    storeAuthToken('');
    authState.user = null;
    resetAppState();
    setActiveView(STARTUP_VIEW);
    renderAll();
    setDefaultGuestTheme();
    showAuthScreen();
    authRefs.password.type = 'password';
    authRefs.passwordIcon.className = 'fa fa-eye';
    authRefs.passwordToggle.setAttribute('aria-label', 'Show password');
    authRefs.passwordToggle.setAttribute('aria-pressed', 'false');
    authRefs.form.reset();
    clearLoginMessages();
    syncLoginSubmitState();
}

function setProgressRing(pathElement, labelElement, percentValue, labelText) {
    const safePercent = Math.max(0, Math.min(100, Number(percentValue || 0)));
    pathElement.setAttribute('stroke-dasharray', `${safePercent}, 100`);
    labelElement.textContent = labelText || `${Math.round(safePercent)}%`;
}

function getActiveView() {
    const activeItem = navItems.find(function (item) {
        return item.classList.contains('bg-light') || item.classList.contains('dark:bg-slate-800');
    });
    return activeItem ? activeItem.dataset.view : 'dashboard';
}

function setActiveView(viewName) {
    const nextView = VIEW_METADATA[viewName] ? viewName : 'dashboard';

    navItems.forEach(function (item) {
        const isActive = item.dataset.view === nextView;
        item.classList.toggle('bg-light', isActive);
        item.classList.toggle('text-primary', isActive);
        item.classList.toggle('dark:bg-slate-800', isActive);
        item.classList.toggle('dark:text-sky-300', isActive);
    });

    panels.forEach(function (panel) {
        panel.classList.toggle('hidden', panel.dataset.viewPanel !== nextView);
    });

    updatePageHeading(nextView);
}

function syncThemeToggle() {
    if (window.VgetTheme) {
        window.VgetTheme.syncThemeToggle(themeToggleButton, themeIcon, themeLabel);
        return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    themeToggleButton.setAttribute('aria-pressed', String(isDark));
    themeIcon.className = isDark ? 'fa fa-sun-o' : 'fa fa-moon-o';
    themeLabel.textContent = isDark ? 'Light' : 'Dark';
}

function setDefaultGuestTheme() {
    if (window.VgetTheme) {
        window.VgetTheme.resetTheme();
    } else {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
    }

    syncThemeToggle();
}

function toggleTheme() {
    if (window.VgetTheme) {
        window.VgetTheme.toggleTheme();
    } else {
        const isDark = document.documentElement.classList.toggle('dark');
        document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    }

    syncThemeToggle();
}

function sortByDateAscending(items, keyName) {
    return items.slice().sort(function (left, right) {
        return left[keyName].localeCompare(right[keyName]);
    });
}

function sortByDateDescending(items, keyName) {
    return items.slice().sort(function (left, right) {
        return right[keyName].localeCompare(left[keyName]);
    });
}

function getIncomeTransactions() {
    return appState.transactions.filter(function (transaction) {
        return transaction.type === 'income';
    });
}

function getExpenseTransactions() {
    return appState.transactions.filter(function (transaction) {
        return transaction.type === 'expense';
    });
}

function getTotals() {
    const totalIncome = getIncomeTransactions().reduce(function (sum, transaction) {
        return sum + Number(transaction.amount);
    }, 0);

    const totalExpenses = getExpenseTransactions().reduce(function (sum, transaction) {
        return sum + Number(transaction.amount);
    }, 0);

    const totalGoalSavings = appState.goals.reduce(function (sum, goal) {
        return sum + Number(goal.current_amount);
    }, 0);

    const unpaidBills = appState.bills.filter(function (bill) {
        return bill.status !== 'paid';
    });
    const unpaidBillsTotal = unpaidBills.reduce(function (sum, bill) {
        return sum + Number(bill.amount);
    }, 0);

    return {
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        totalBalance: Number((totalIncome - totalExpenses).toFixed(2)),
        totalGoalSavings: Number(totalGoalSavings.toFixed(2)),
        totalNetWorth: Number((totalIncome - totalExpenses).toFixed(2)),
        unpaidBillsTotal: Number(unpaidBillsTotal.toFixed(2))
    };
}

function getWeeklyTransactions() {
    const currentDate = new Date();
    const threshold = new Date(currentDate);
    threshold.setDate(currentDate.getDate() - 6);

    return appState.transactions.filter(function (transaction) {
        const transactionDate = new Date(`${transaction.date}T00:00:00`);
        return transactionDate >= threshold && transactionDate <= currentDate;
    });
}

function getCurrentMonthPrefix() {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

function buildLastSixMonths() {
    const months = [];
    const today = new Date();

    for (let offset = 5; offset >= 0; offset -= 1) {
        const date = new Date(today.getFullYear(), today.getMonth() - offset, 1);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const prefix = `${year}-${month}`;
        months.push({
            prefix: prefix,
            label: formatMonthLabel(`${prefix}-01`),
            income: 0,
            expense: 0
        });
    }

    appState.transactions.forEach(function (transaction) {
        const bucket = months.find(function (month) {
            return transaction.date.startsWith(month.prefix);
        });
        if (!bucket) {
            return;
        }

        if (transaction.type === 'income') {
            bucket.income += Number(transaction.amount);
        } else {
            bucket.expense += Number(transaction.amount);
        }
    });

    return months;
}

function getSpendingBuckets() {
    const buckets = {
        essentials: 0,
        lifestyle: 0,
        bills: 0,
        savings: 0
    };

    getExpenseTransactions().forEach(function (transaction) {
        const category = String(transaction.category_name || '').toLowerCase();
        if (category === 'bills') {
            buckets.bills += Number(transaction.amount);
        } else if (category === 'savings') {
            buckets.savings += Number(transaction.amount);
        } else if (['food', 'transport', 'health', 'education'].includes(category)) {
            buckets.essentials += Number(transaction.amount);
        } else {
            buckets.lifestyle += Number(transaction.amount);
        }
    });

    return [
        { label: 'Essentials', amount: buckets.essentials, tone: 'primary' },
        { label: 'Lifestyle', amount: buckets.lifestyle, tone: 'warning' },
        { label: 'Bills', amount: buckets.bills, tone: 'danger' },
        { label: 'Savings', amount: buckets.savings, tone: 'teal' }
    ];
}

function renderDashboard() {
    const totals = getTotals();
    const weeklyTransactions = getWeeklyTransactions();
    const weeklyIncome = weeklyTransactions.reduce(function (sum, transaction) {
        return sum + (transaction.type === 'income' ? Number(transaction.amount) : 0);
    }, 0);
    const weeklySpending = weeklyTransactions.reduce(function (sum, transaction) {
        return sum + (transaction.type === 'expense' ? Number(transaction.amount) : 0);
    }, 0);
    const goalCount = appState.goals.length;
    const planCount = appState.plans.length;
    const transactionCount = appState.transactions.length;
    const unpaidBillsCount = appState.bills.filter(function (bill) {
        return bill.status !== 'paid';
    }).length;
    const savingsTarget = appState.goals.reduce(function (sum, goal) {
        return sum + Number(goal.target_amount);
    }, 0);

    dashboardRefs.goalCount.textContent = String(goalCount);
    dashboardRefs.transactionCount.textContent = String(transactionCount);
    dashboardRefs.planCountBadge.textContent = `${planCount} ${pluralize(planCount, 'plan', 'plans')}`;
    dashboardRefs.weeklyIncomeValue.textContent = formatCurrency(weeklyIncome);
    dashboardRefs.weeklySpendingValue.textContent = formatCurrency(weeklySpending);

    if (!transactionCount) {
        dashboardRefs.onboardingNote.textContent = 'Add income, expense, bill, or goal data to turn the dashboard into a live workspace.';
        dashboardRefs.weeklySummaryNote.textContent = 'Your first income and expenses will appear here.';
    } else {
        dashboardRefs.onboardingNote.textContent = `${transactionCount} ${pluralize(transactionCount, 'entry is', 'entries are')} already synced from the database.`;
        dashboardRefs.weeklySummaryNote.textContent = `${weeklyTransactions.length} ${pluralize(weeklyTransactions.length, 'entry landed', 'entries landed')} in the last 7 days.`;
    }

    dashboardRefs.totalBalanceValue.textContent = formatCurrency(totals.totalBalance);
    dashboardRefs.totalBalanceNote.textContent = totals.totalIncome
        ? `${formatCurrency(totals.totalIncome)} earned minus ${formatCurrency(totals.totalExpenses)} spent`
        : 'No recorded income yet';
    setProgressRing(
        dashboardRefs.totalBalanceProgress,
        dashboardRefs.totalBalanceProgressLabel,
        totals.totalIncome ? (totals.totalBalance / totals.totalIncome) * 100 : 0
    );

    dashboardRefs.billsValue.textContent = formatCurrency(totals.unpaidBillsTotal);
    dashboardRefs.billsNote.textContent = unpaidBillsCount
        ? `${unpaidBillsCount} ${pluralize(unpaidBillsCount, 'bill still needs', 'bills still need')} attention`
        : 'No unpaid bills right now';
    setProgressRing(
        dashboardRefs.billsProgress,
        dashboardRefs.billsProgressLabel,
        totals.totalBalance > 0 ? (totals.unpaidBillsTotal / Math.max(totals.totalBalance, totals.unpaidBillsTotal || 1)) * 100 : 0
    );

    dashboardRefs.savingsValue.textContent = formatCurrency(totals.totalGoalSavings);
    dashboardRefs.savingsNote.textContent = goalCount
        ? `${goalCount} ${pluralize(goalCount, 'goal is', 'goals are')} tracking saved progress`
        : 'Create a goal to start measuring savings progress';
    setProgressRing(
        dashboardRefs.savingsProgress,
        dashboardRefs.savingsProgressLabel,
        savingsTarget ? (totals.totalGoalSavings / savingsTarget) * 100 : 0
    );

    dashboardRefs.netWorthValue.textContent = formatCurrency(totals.totalNetWorth);
    dashboardRefs.netWorthNote.textContent = totals.totalNetWorth >= 0
        ? 'Net position stays positive after recorded expenses'
        : 'Expenses are ahead of income right now';
    setProgressRing(
        dashboardRefs.netWorthProgress,
        dashboardRefs.netWorthProgressLabel,
        totals.totalIncome ? (totals.totalNetWorth / totals.totalIncome) * 100 : 0
    );

    renderDashboardFocusList();
    renderDashboardSpending();
    renderRecentTransactions();
}

function renderDashboardFocusList() {
    const previewPlans = sortByDateAscending(appState.plans, 'review_date').slice(0, 4);

    if (!previewPlans.length) {
        dashboardRefs.focusList.innerHTML = `
            <div class="rounded-lg border border-dashed border-gray-200 p-4 text-sm text-gray-500 transition-colors duration-300 dark:border-slate-700 dark:text-slate-400">
                Create your first planning category to map out upcoming spending.
            </div>
        `;
        return;
    }

    dashboardRefs.focusList.innerHTML = previewPlans.map(function (plan) {
        return `
            <div class="rounded-lg border border-gray-100 p-4 transition-colors duration-300 dark:border-slate-800">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <p class="font-medium dark:text-white">${escapeHtml(plan.name)}</p>
                        <p class="mt-1 text-xs text-gray-500 dark:text-slate-400">Review ${escapeHtml(formatShortDate(plan.review_date))}</p>
                    </div>
                    <span class="rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                        ${Math.round(plan.planned_amount ? (plan.actual_amount / plan.planned_amount) * 100 : 0)}%
                    </span>
                </div>
                <div class="mt-4 h-2 rounded-full bg-gray-100 dark:bg-slate-800">
                    <div class="h-2 rounded-full bg-primary" style="width:${Math.max(0, Math.min(100, plan.planned_amount ? (plan.actual_amount / plan.planned_amount) * 100 : 0))}%"></div>
                </div>
                <div class="mt-4 flex items-center justify-between text-sm">
                    <span class="text-gray-500 dark:text-slate-400">Actual</span>
                    <span class="font-medium dark:text-white">${escapeHtml(formatCurrency(plan.actual_amount))} / ${escapeHtml(formatCurrency(plan.planned_amount))}</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderDashboardSpending() {
    const spendingBuckets = getSpendingBuckets();
    const totalExpense = spendingBuckets.reduce(function (sum, bucket) {
        return sum + bucket.amount;
    }, 0);

    dashboardRefs.spendingTotalValue.textContent = formatCurrency(totalExpense);

    if (!totalExpense) {
        dashboardRefs.spendingCategoriesList.innerHTML = `
            <div class="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
                <div class="h-3 w-3 rounded-full bg-gray-300 dark:bg-slate-700"></div>
                <span>No expense categories yet</span>
            </div>
        `;
    } else {
        dashboardRefs.spendingCategoriesList.innerHTML = spendingBuckets.filter(function (bucket) {
            return bucket.amount > 0;
        }).map(function (bucket) {
            const percent = totalExpense ? (bucket.amount / totalExpense) * 100 : 0;
            const colorClass = {
                primary: 'bg-primary',
                warning: 'bg-warning',
                danger: 'bg-danger',
                teal: 'bg-teal'
            }[bucket.tone];

            return `
                <div class="space-y-2">
                    <div class="flex items-center justify-between text-xs">
                        <div class="flex items-center gap-2">
                            <div class="h-3 w-3 rounded-full ${colorClass}"></div>
                            <span class="text-gray-600 dark:text-slate-300">${escapeHtml(bucket.label)}</span>
                        </div>
                        <span class="text-gray-500 dark:text-slate-400">${Math.round(percent)}%</span>
                    </div>
                    <div class="h-2 rounded-full bg-gray-100 dark:bg-slate-800">
                        <div class="h-2 rounded-full ${colorClass}" style="width:${percent}%"></div>
                    </div>
                </div>
            `;
        }).join('');
    }

    const arcIds = ['spending-arc-0', 'spending-arc-1', 'spending-arc-2', 'spending-arc-3'];
    let offset = 0;
    spendingBuckets.forEach(function (bucket, index) {
        const arcElement = document.getElementById(arcIds[index]);
        const percent = totalExpense ? (bucket.amount / totalExpense) * 100 : 0;
        arcElement.setAttribute('stroke-dasharray', `${percent}, 100`);
        arcElement.setAttribute('stroke-dashoffset', `${-offset}`);
        offset += percent;
    });
}

function renderRecentTransactions() {
    const transactions = sortByDateDescending(appState.transactions, 'date').slice(0, 8);
    dashboardRefs.recentTransactionsBody.innerHTML = buildTransactionTableRows(transactions, {
        emptyMessage: 'No transactions yet. Your first income or expense will appear here.'
    });
    renderRecentTransactionsModal();
}

function renderRecentTransactionsModal() {
    const allTransactions = sortByDateDescending(appState.transactions, 'date');
    recentTransactionsModalRefs.summary.textContent = allTransactions.length
        ? `${allTransactions.length} ${pluralize(allTransactions.length, 'transaction is', 'transactions are')} saved in your account.`
        : 'All saved income and expense entries appear here.';
    recentTransactionsModalRefs.body.innerHTML = buildTransactionTableRows(allTransactions, {
        expanded: true,
        emptyMessage: 'No transactions yet. Your first income or expense will appear here.'
    });
}

function renderStatistics() {
    const monthPrefix = getCurrentMonthPrefix();
    const currentMonthTransactions = appState.transactions.filter(function (transaction) {
        return transaction.date.startsWith(monthPrefix);
    });
    const currentMonthIncome = currentMonthTransactions.reduce(function (sum, transaction) {
        return sum + (transaction.type === 'income' ? Number(transaction.amount) : 0);
    }, 0);
    const currentMonthExpense = currentMonthTransactions.reduce(function (sum, transaction) {
        return sum + (transaction.type === 'expense' ? Number(transaction.amount) : 0);
    }, 0);
    const savingsRate = currentMonthIncome > 0
        ? ((currentMonthIncome - currentMonthExpense) / currentMonthIncome) * 100
        : 0;
    const averageTransaction = appState.transactions.length
        ? appState.transactions.reduce(function (sum, transaction) {
            return sum + Number(transaction.amount);
        }, 0) / appState.transactions.length
        : 0;

    statisticsRefs.monthlyIncome.textContent = formatCurrency(currentMonthIncome);
    statisticsRefs.monthlyExpense.textContent = formatCurrency(currentMonthExpense);
    statisticsRefs.savingsRate.textContent = `${Math.round(Math.max(0, savingsRate))}%`;
    statisticsRefs.averageTransaction.textContent = formatCurrency(averageTransaction);

    const lastSixMonths = buildLastSixMonths();
    const maxCashflowValue = Math.max(1, ...lastSixMonths.flatMap(function (bucket) {
        return [bucket.income, bucket.expense];
    }));

    lastSixMonths.forEach(function (bucket, index) {
        statisticsRefs.cashflowLabels[index].textContent = bucket.label;
        statisticsRefs.cashflowIncomeBars[index].style.height = `${Math.max(6, (bucket.income / maxCashflowValue) * 180)}px`;
        statisticsRefs.cashflowExpenseBars[index].style.height = `${Math.max(6, (bucket.expense / maxCashflowValue) * 180)}px`;
    });

    const spendingBuckets = getSpendingBuckets();
    const totalExpense = spendingBuckets.reduce(function (sum, bucket) {
        return sum + bucket.amount;
    }, 0);

    spendingBuckets.forEach(function (bucket, index) {
        const percent = totalExpense ? (bucket.amount / totalExpense) * 100 : 0;
        statisticsRefs.spendingMixBars[index].style.width = `${percent}%`;
        statisticsRefs.spendingMixLabels[index].textContent = `${Math.round(percent)}%`;
    });
}

function renderPlanning() {
    const plans = sortByDateAscending(appState.plans, 'review_date');
    const totalPlanned = plans.reduce(function (sum, plan) {
        return sum + Number(plan.planned_amount);
    }, 0);
    const averagePlanned = plans.length ? totalPlanned / plans.length : 0;
    const nextReview = plans.length ? plans[0].review_date : '';

    planningRefs.totalPlanned.textContent = formatCurrency(totalPlanned);
    planningRefs.activeCount.textContent = String(plans.length);
    planningRefs.nextReview.textContent = nextReview ? formatShortDate(nextReview) : 'Not Set';
    planningRefs.averagePlanned.textContent = formatCurrency(averagePlanned);

    if (!plans.length) {
        planningRefs.list.innerHTML = `
            <div class="px-4 py-6 text-sm text-gray-500 dark:text-slate-400">
                No planning categories yet. Add one to start comparing planned and actual amounts.
            </div>
        `;
        planningRefs.milestonesList.innerHTML = `
            <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
                <p class="font-medium dark:text-white">No milestones yet</p>
                <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">Review dates from your planning categories will appear here.</p>
            </div>
        `;
        planningRefs.boardList.innerHTML = `
            <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
                <p class="text-sm font-medium dark:text-white">No board items yet</p>
                <p class="mt-2 text-sm text-gray-500 dark:text-slate-400">Your next four review reminders will appear here once planning entries exist.</p>
            </div>
        `;
        return;
    }

    planningRefs.list.innerHTML = plans.map(function (plan) {
        return `
            <div class="grid grid-cols-[1.2fr_0.8fr_0.8fr] px-4 py-4 text-sm">
                <div>
                    <span class="dark:text-white">${escapeHtml(plan.name)}</span>
                    <div class="mt-1 flex flex-wrap gap-3 text-xs">
                        <button type="button" data-plan-action="edit" data-plan-id="${plan.id}" class="text-primary">Edit</button>
                        <button type="button" data-plan-action="delete" data-plan-id="${plan.id}" class="text-danger">Delete</button>
                    </div>
                </div>
                <span class="text-gray-500 dark:text-slate-400">${escapeHtml(formatCurrency(plan.planned_amount))}</span>
                <span class="${Number(plan.actual_amount) > Number(plan.planned_amount) ? 'text-red-500' : 'text-gray-500 dark:text-slate-400'}">${escapeHtml(formatCurrency(plan.actual_amount))}</span>
            </div>
        `;
    }).join('');

    planningRefs.milestonesList.innerHTML = plans.slice(0, 3).map(function (plan) {
        return `
            <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
                <p class="font-medium dark:text-white">${escapeHtml(plan.name)}</p>
                <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">Review on ${escapeHtml(formatShortDate(plan.review_date))}</p>
            </div>
        `;
    }).join('');

    planningRefs.boardList.innerHTML = plans.slice(0, 4).map(function (plan, index) {
        return `
            <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
                <p class="text-sm font-medium dark:text-white">Week ${index + 1}</p>
                <p class="mt-2 text-sm text-gray-500 dark:text-slate-400">${escapeHtml(plan.name)} review on ${escapeHtml(formatShortDate(plan.review_date))}</p>
            </div>
        `;
    }).join('');
}

function renderGoals() {
    const goals = sortByDateAscending(appState.goals, 'target_date');

    if (!goals.length) {
        goalsRefs.list.innerHTML = `
            <div class="rounded-xl bg-white p-5 shadow-sm transition-colors duration-300 dark:bg-slate-900 dark:shadow-none xl:col-span-3">
                <p class="text-sm text-gray-500 dark:text-slate-400">No goals yet. Create one to start tracking target amounts and progress.</p>
            </div>
        `;
        goalsRefs.timelineList.innerHTML = `
            <div class="flex gap-4">
                <div class="mt-1 h-3 w-3 rounded-full bg-primary"></div>
                <div>
                    <p class="font-medium dark:text-white">No goal milestones yet</p>
                    <p class="text-sm text-gray-500 dark:text-slate-400">Target dates and progress highlights will appear here.</p>
                </div>
            </div>
        `;
        return;
    }

    goalsRefs.list.innerHTML = goals.map(function (goal, index) {
        const tones = ['primary', 'warning', 'teal'];
        const tone = tones[index % tones.length];
        const pillClass = {
            primary: 'bg-primary/10 text-primary',
            warning: 'bg-warning/10 text-warning',
            teal: 'bg-teal/10 text-teal'
        }[tone];
        const barClass = {
            primary: 'bg-primary',
            warning: 'bg-warning',
            teal: 'bg-teal'
        }[tone];
        const progress = goal.target_amount ? (goal.current_amount / goal.target_amount) * 100 : 0;

        return `
            <div class="rounded-xl bg-white p-5 shadow-sm transition-colors duration-300 dark:bg-slate-900 dark:shadow-none">
                <div class="mb-4 flex items-center justify-between gap-3">
                    <h3 class="text-lg font-semibold dark:text-white">${escapeHtml(goal.title)}</h3>
                    <span class="rounded-full px-3 py-1 text-xs font-medium ${pillClass}">${Math.round(progress)}%</span>
                </div>
                <p class="text-sm text-gray-500 dark:text-slate-400">${escapeHtml(goal.notes || `Target date: ${formatShortDate(goal.target_date)}`)}</p>
                <div class="mt-5 h-2 rounded-full bg-gray-100 dark:bg-slate-800">
                    <div class="h-2 rounded-full ${barClass}" style="width:${Math.max(0, Math.min(100, progress))}%"></div>
                </div>
                <div class="mt-4 flex items-center justify-between text-sm">
                    <span class="text-gray-500 dark:text-slate-400">Saved</span>
                    <span class="font-medium dark:text-white">${escapeHtml(formatCurrency(goal.current_amount))} / ${escapeHtml(formatCurrency(goal.target_amount))}</span>
                </div>
                <div class="mt-4 flex flex-wrap gap-3 text-xs">
                    <button type="button" data-goal-action="edit" data-goal-id="${goal.id}" class="text-primary">Edit</button>
                    <button type="button" data-goal-action="delete" data-goal-id="${goal.id}" class="text-danger">Delete</button>
                </div>
            </div>
        `;
    }).join('');

    goalsRefs.timelineList.innerHTML = goals.slice(0, 3).map(function (goal) {
        const progress = goal.target_amount ? Math.round((goal.current_amount / goal.target_amount) * 100) : 0;
        return `
            <div class="flex gap-4">
                <div class="mt-1 h-3 w-3 rounded-full bg-primary"></div>
                <div>
                    <p class="font-medium dark:text-white">${escapeHtml(goal.title)}</p>
                    <p class="text-sm text-gray-500 dark:text-slate-400">${progress}% complete by ${escapeHtml(formatShortDate(goal.target_date))}</p>
                </div>
            </div>
        `;
    }).join('');
}

function renderBills() {
    const bills = sortByDateAscending(appState.bills, 'due_date');
    const monthPrefix = getCurrentMonthPrefix();
    const upcomingThisMonth = bills.filter(function (bill) {
        return bill.due_date.startsWith(monthPrefix) && bill.status !== 'paid';
    });
    const paidThisMonth = bills.filter(function (bill) {
        return bill.due_date.startsWith(monthPrefix) && bill.status === 'paid';
    });
    const overdueBills = bills.filter(function (bill) {
        return bill.status === 'overdue';
    });
    const autopayBills = bills.filter(function (bill) {
        return bill.autopay;
    });
    const upcomingTotal = upcomingThisMonth.reduce(function (sum, bill) {
        return sum + Number(bill.amount);
    }, 0);

    billsRefs.upcomingTotal.textContent = formatCurrency(upcomingTotal);
    billsRefs.paidCount.textContent = `${paidThisMonth.length} ${pluralize(paidThisMonth.length, 'Bill', 'Bills')}`;
    billsRefs.overdueCount.textContent = String(overdueBills.length);
    billsRefs.autopayCount.textContent = String(autopayBills.length);

    if (!bills.length) {
        billsRefs.list.innerHTML = `
            <div class="rounded-xl border border-dashed border-gray-200 px-4 py-6 text-sm text-gray-500 dark:border-slate-700 dark:text-slate-400">
                No bills yet. Add a bill to track due dates, status, and autopay.
            </div>
        `;
        billsRefs.reminderList.innerHTML = `
            <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
                <p class="font-medium dark:text-white">No bill reminders yet</p>
                <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">This panel will summarize upcoming, overdue, and autopay bill states.</p>
            </div>
        `;
        return;
    }

    billsRefs.list.innerHTML = bills.map(function (bill) {
        const statusClasses = {
            pending: 'bg-warning/10 text-warning',
            upcoming: 'bg-danger/10 text-danger',
            paid: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300',
            overdue: 'bg-danger/10 text-danger'
        };
        const badgeClass = statusClasses[bill.status] || 'bg-gray-100 text-gray-600';

        return `
            <div class="flex items-center justify-between rounded-xl border border-gray-100 px-4 py-4 dark:border-slate-800">
                <div>
                    <p class="font-medium dark:text-white">${escapeHtml(bill.name)}</p>
                    <p class="text-sm text-gray-500 dark:text-slate-400">${escapeHtml(bill.frequency)} • due ${escapeHtml(formatShortDate(bill.due_date))}</p>
                    <div class="mt-2 flex flex-wrap gap-3 text-xs">
                        <button type="button" data-bill-action="edit" data-bill-id="${bill.id}" class="text-primary">Edit</button>
                        <button type="button" data-bill-action="delete" data-bill-id="${bill.id}" class="text-danger">Delete</button>
                        ${bill.status !== 'paid' ? `<button type="button" data-bill-action="mark-paid" data-bill-id="${bill.id}" class="text-green-600">Mark Paid</button>` : ''}
                    </div>
                </div>
                <div class="text-right">
                    <p class="font-semibold dark:text-white">${escapeHtml(formatCurrency(bill.amount))}</p>
                    <div class="mt-2 flex flex-wrap justify-end gap-2">
                        <span class="rounded-full px-2 py-1 text-xs ${badgeClass}">${escapeHtml(bill.status)}</span>
                        ${bill.autopay ? '<span class="rounded-full bg-teal/10 px-2 py-1 text-xs text-teal">Autopay</span>' : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');

    const nextDue = bills[0];
    billsRefs.reminderList.innerHTML = `
        <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
            <p class="font-medium dark:text-white">Next due bill</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">${escapeHtml(nextDue.name)} on ${escapeHtml(formatShortDate(nextDue.due_date))}</p>
        </div>
        <div class="rounded-xl bg-gray-50 p-4 dark:bg-slate-800">
            <p class="font-medium dark:text-white">Overdue bills</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">${overdueBills.length} ${pluralize(overdueBills.length, 'bill is', 'bills are')} marked overdue.</p>
        </div>
        <div class="rounded-xl border border-dashed border-gray-200 p-4 dark:border-slate-700">
            <p class="font-medium dark:text-white">Autopay coverage</p>
            <p class="mt-1 text-sm text-gray-500 dark:text-slate-400">${autopayBills.length} ${pluralize(autopayBills.length, 'bill is', 'bills are')} currently on autopay.</p>
        </div>
    `;
}

function renderSettings() {
    settingsRefs.displayName.value = appState.settings.name || 'New User';
    settingsRefs.currency.value = appState.settings.currency || 'PHP';
    settingsRefs.weekStart.value = appState.settings.week_start || 'Monday';
    settingsRefs.defaultView.value = STARTUP_VIEW;
    settingsRefs.defaultView.disabled = true;
    settingsRefs.defaultView.title = 'The app always opens on Dashboard.';
    renderSettingsToggle(settingsRefs.billRemindersToggle, Boolean(appState.settings.bill_reminders));
    renderSettingsToggle(settingsRefs.goalAlertsToggle, Boolean(appState.settings.goal_alerts));
}

function renderSettingsToggle(element, isEnabled) {
    element.textContent = isEnabled ? 'On' : 'Off';
    element.classList.toggle('bg-primary/10', isEnabled);
    element.classList.toggle('text-primary', isEnabled);
    element.classList.toggle('bg-gray-200', !isEnabled);
    element.classList.toggle('text-gray-700', !isEnabled);
    element.classList.toggle('dark:bg-slate-700', !isEnabled);
    element.classList.toggle('dark:text-slate-200', !isEnabled);
}

function renderAll() {
    renderDashboard();
    renderStatistics();
    renderPlanning();
    renderGoals();
    renderBills();
    renderSettings();
    renderCurrentUser();
}

function fillTransactionCategories(selectedValue) {
    const kind = modalState.kind;
    const incomeDefaults = ['Salary', 'Freelance', 'Allowance', 'Bonus', 'Interest', 'Other Income'];
    const expenseDefaults = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'Education', 'Savings', 'Other Expense'];
    const backendNames = appState.categories.map(function (category) {
        return category.name;
    });

    const allowedBackendNames = backendNames.filter(function (name) {
        if (kind === 'income') {
            return incomeDefaults.indexOf(name) >= 0;
        }
        return expenseDefaults.indexOf(name) >= 0;
    });
    const categoryOptions = Array.from(new Set((kind === 'income' ? incomeDefaults : expenseDefaults).concat(allowedBackendNames)));

    modalRefs.transactionCategory.innerHTML = categoryOptions.map(function (categoryName) {
        return `<option value="${escapeHtml(categoryName)}">${escapeHtml(categoryName)}</option>`;
    }).join('');

    if (selectedValue && categoryOptions.includes(selectedValue)) {
        modalRefs.transactionCategory.value = selectedValue;
    } else if (categoryOptions.length) {
        modalRefs.transactionCategory.value = categoryOptions[0];
    }
}

function resetModalFields() {
    modalRefs.form.reset();
    modalRefs.recordIdInput.value = '';
    modalRefs.transactionDate.value = todayString();
    modalRefs.planReviewDate.value = todayString();
    modalRefs.goalTargetDate.value = todayString();
    modalRefs.billDueDate.value = todayString();
    modalRefs.billAutopay.value = 'false';
    modalRefs.billStatus.value = 'pending';
}

function setVisibleFieldGroup(kind) {
    modalRefs.transactionFields.classList.add('hidden');
    modalRefs.planFields.classList.add('hidden');
    modalRefs.goalFields.classList.add('hidden');
    modalRefs.billFields.classList.add('hidden');

    if (kind === 'income' || kind === 'expense') {
        modalRefs.transactionFields.classList.remove('hidden');
    } else if (kind === 'plan') {
        modalRefs.planFields.classList.remove('hidden');
    } else if (kind === 'goal') {
        modalRefs.goalFields.classList.remove('hidden');
    } else if (kind === 'bill') {
        modalRefs.billFields.classList.remove('hidden');
    }
}

function openEntryModal(kind, record) {
    modalState.mode = record ? 'edit' : 'create';
    modalState.kind = kind;
    modalState.id = record ? Number(record.id) : null;
    resetModalFields();
    modalRefs.kindInput.value = kind;
    modalRefs.recordIdInput.value = record ? String(record.id) : '';
    clearModalError();
    setVisibleFieldGroup(kind);

    const isEdit = Boolean(record);
    const modalTitles = {
        income: ['Cashflow', isEdit ? 'Edit income entry' : 'Add income', 'Record money coming in and update the dashboard totals instantly.'],
        expense: ['Cashflow', isEdit ? 'Edit expense entry' : 'Add expense', 'Record spending and let the statistics update automatically.'],
        plan: ['Planning', isEdit ? 'Edit planning category' : 'Add planning category', 'Set planned and actual amounts so your planner stays grounded in real numbers.'],
        goal: ['Goals', isEdit ? 'Edit goal' : 'Create goal', 'Track target amounts, saved progress, and upcoming milestones.'],
        bill: ['Bills', isEdit ? 'Edit bill' : 'Add bill', 'Track due dates, status, and whether a payment is on autopay.']
    };

    const [kicker, title, description] = modalTitles[kind];
    modalRefs.kicker.textContent = kicker;
    modalRefs.title.textContent = title;
    modalRefs.description.textContent = description;
    modalRefs.submit.textContent = isEdit ? 'Save Changes' : 'Save Entry';

    if (kind === 'income' || kind === 'expense') {
        fillTransactionCategories(record ? record.category_name : '');
        if (record) {
            modalRefs.transactionAmount.value = String(record.amount);
            modalRefs.transactionDate.value = record.date;
            modalRefs.transactionNote.value = record.description || '';
        }
    } else if (kind === 'plan' && record) {
        modalRefs.planName.value = record.name;
        modalRefs.planPlannedAmount.value = String(record.planned_amount);
        modalRefs.planActualAmount.value = String(record.actual_amount);
        modalRefs.planReviewDate.value = record.review_date;
        modalRefs.planNote.value = record.notes || '';
    } else if (kind === 'goal' && record) {
        modalRefs.goalTitle.value = record.title;
        modalRefs.goalTargetAmount.value = String(record.target_amount);
        modalRefs.goalCurrentAmount.value = String(record.current_amount);
        modalRefs.goalTargetDate.value = record.target_date;
        modalRefs.goalNote.value = record.notes || '';
    } else if (kind === 'bill' && record) {
        modalRefs.billName.value = record.name;
        modalRefs.billAmount.value = String(record.amount);
        modalRefs.billDueDate.value = record.due_date;
        modalRefs.billFrequency.value = record.frequency;
        modalRefs.billStatus.value = record.status;
        modalRefs.billAutopay.value = String(Boolean(record.autopay));
        modalRefs.billNote.value = record.notes || '';
    }

    modalRefs.overlay.classList.remove('hidden');
    modalRefs.overlay.classList.add('flex');
}

function closeEntryModal() {
    modalRefs.overlay.classList.add('hidden');
    modalRefs.overlay.classList.remove('flex');
    clearModalError();
}

function isRecentTransactionsModalOpen() {
    return recentTransactionsModalRefs.overlay.classList.contains('flex');
}

function openRecentTransactionsModal() {
    renderRecentTransactionsModal();
    recentTransactionsModalRefs.overlay.classList.remove('hidden');
    recentTransactionsModalRefs.overlay.classList.add('flex');
}

function closeRecentTransactionsModal() {
    recentTransactionsModalRefs.overlay.classList.add('hidden');
    recentTransactionsModalRefs.overlay.classList.remove('flex');
}

function buildTransactionTableRows(transactions, options) {
    const settings = options || {};
    const emptyMessage = settings.emptyMessage || 'No transactions yet.';
    const colspan = settings.expanded ? 5 : 4;

    if (!transactions.length) {
        return `
            <tr>
                <td colspan="${colspan}" class="py-10 text-center text-sm text-gray-500 dark:text-slate-400">
                    ${escapeHtml(emptyMessage)}
                </td>
            </tr>
        `;
    }

    return transactions.map(function (transaction) {
        const badgeClasses = transaction.type === 'income'
            ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300'
            : 'bg-warning/10 text-warning';
        const amountClass = transaction.type === 'income' ? 'text-green-600' : 'text-red-500';
        const amountPrefix = transaction.type === 'income' ? '+' : '-';

        if (settings.expanded) {
            return `
                <tr class="border-b dark:border-slate-800">
                    <td class="py-3 pr-4 align-top">
                        <div class="font-medium dark:text-white">${escapeHtml(transaction.category_name || 'Transaction')}</div>
                        <div class="mt-1 text-xs text-gray-500 dark:text-slate-400">${escapeHtml(transaction.description || 'No details added')}</div>
                    </td>
                    <td class="py-3 pr-4 align-top text-gray-500 dark:text-slate-400">${escapeHtml(formatShortDate(transaction.date))}</td>
                    <td class="py-3 pr-4 align-top font-medium ${amountClass}">
                        ${amountPrefix}${escapeHtml(formatCurrency(transaction.amount))}
                    </td>
                    <td class="py-3 pr-4 align-top">
                        <span class="rounded-full px-2 py-1 text-xs font-medium ${badgeClasses}">${escapeHtml(transaction.type)}</span>
                    </td>
                    <td class="py-3 align-top">
                        <div class="flex flex-wrap items-center gap-2">
                            <button type="button" data-transaction-action="edit" data-transaction-id="${transaction.id}" class="text-xs text-primary">Edit</button>
                            <button type="button" data-transaction-action="delete" data-transaction-id="${transaction.id}" class="text-xs text-danger">Delete</button>
                        </div>
                    </td>
                </tr>
            `;
        }

        return `
            <tr class="border-b dark:border-slate-800">
                <td class="py-3 pr-4 align-top">
                    <div class="font-medium dark:text-white">${escapeHtml(transaction.category_name || 'Transaction')}</div>
                    <div class="mt-1 text-xs text-gray-500 dark:text-slate-400">${escapeHtml(transaction.description || 'No details added')}</div>
                </td>
                <td class="py-3 pr-4 align-top text-gray-500 dark:text-slate-400">${escapeHtml(formatShortDate(transaction.date))}</td>
                <td class="py-3 pr-4 align-top font-medium ${amountClass}">
                    ${amountPrefix}${escapeHtml(formatCurrency(transaction.amount))}
                </td>
                <td class="py-3 align-top">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="rounded-full px-2 py-1 text-xs font-medium ${badgeClasses}">${escapeHtml(transaction.type)}</span>
                        <button type="button" data-transaction-action="edit" data-transaction-id="${transaction.id}" class="text-xs text-primary">Edit</button>
                        <button type="button" data-transaction-action="delete" data-transaction-id="${transaction.id}" class="text-xs text-danger">Delete</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function buildTransactionPayload() {
    return {
        type: modalState.kind,
        amount: modalRefs.transactionAmount.value,
        category: modalRefs.transactionCategory.value,
        date: modalRefs.transactionDate.value,
        description: modalRefs.transactionNote.value
    };
}

function buildPlanPayload() {
    return {
        name: modalRefs.planName.value,
        planned_amount: modalRefs.planPlannedAmount.value,
        actual_amount: modalRefs.planActualAmount.value || '0',
        review_date: modalRefs.planReviewDate.value,
        notes: modalRefs.planNote.value
    };
}

function buildGoalPayload() {
    return {
        title: modalRefs.goalTitle.value,
        target_amount: modalRefs.goalTargetAmount.value,
        current_amount: modalRefs.goalCurrentAmount.value || '0',
        target_date: modalRefs.goalTargetDate.value,
        notes: modalRefs.goalNote.value
    };
}

function buildBillPayload() {
    return {
        name: modalRefs.billName.value,
        amount: modalRefs.billAmount.value,
        due_date: modalRefs.billDueDate.value,
        frequency: modalRefs.billFrequency.value,
        status: modalRefs.billStatus.value,
        autopay: modalRefs.billAutopay.value,
        notes: modalRefs.billNote.value
    };
}

async function loadInitialData() {
    const responses = await Promise.all([
        fetchJson(API.categories),
        fetchJson(API.transactions.list),
        fetchJson(API.plans.list),
        fetchJson(API.goals.list),
        fetchJson(API.bills.list),
        fetchJson(API.settings)
    ]);

    appState.categories = Array.isArray(responses[0].categories) ? responses[0].categories : [];
    appState.transactions = Array.isArray(responses[1].transactions) ? responses[1].transactions : [];
    appState.plans = Array.isArray(responses[2].plans) ? responses[2].plans : [];
    appState.goals = Array.isArray(responses[3].goals) ? responses[3].goals : [];
    appState.bills = Array.isArray(responses[4].bills) ? responses[4].bills : [];
    appState.settings = responses[5].settings || appState.settings;
    appState.settings.default_view = STARTUP_VIEW;
}

async function refreshEntity(entityName) {
    if (entityName === 'transactions') {
        const response = await fetchJson(API.transactions.list);
        appState.transactions = Array.isArray(response.transactions) ? response.transactions : [];
    } else if (entityName === 'plans') {
        const response = await fetchJson(API.plans.list);
        appState.plans = Array.isArray(response.plans) ? response.plans : [];
    } else if (entityName === 'goals') {
        const response = await fetchJson(API.goals.list);
        appState.goals = Array.isArray(response.goals) ? response.goals : [];
    } else if (entityName === 'bills') {
        const response = await fetchJson(API.bills.list);
        appState.bills = Array.isArray(response.bills) ? response.bills : [];
    } else if (entityName === 'settings') {
        const response = await fetchJson(API.settings);
        appState.settings = response.settings || appState.settings;
        appState.settings.default_view = STARTUP_VIEW;
    }
}

async function handleEntrySubmit(event) {
    event.preventDefault();
    clearModalError();

    try {
        let url = '';
        let method = '';
        let payload = null;
        let refreshTarget = '';

        if (modalState.kind === 'income' || modalState.kind === 'expense') {
            payload = buildTransactionPayload();
            url = modalState.mode === 'edit' ? API.transactions.update(modalState.id) : API.transactions.create;
            method = modalState.mode === 'edit' ? 'PUT' : 'POST';
            refreshTarget = 'transactions';
        } else if (modalState.kind === 'plan') {
            payload = buildPlanPayload();
            url = modalState.mode === 'edit' ? API.plans.update(modalState.id) : API.plans.create;
            method = modalState.mode === 'edit' ? 'PUT' : 'POST';
            refreshTarget = 'plans';
        } else if (modalState.kind === 'goal') {
            payload = buildGoalPayload();
            url = modalState.mode === 'edit' ? API.goals.update(modalState.id) : API.goals.create;
            method = modalState.mode === 'edit' ? 'PUT' : 'POST';
            refreshTarget = 'goals';
        } else if (modalState.kind === 'bill') {
            payload = buildBillPayload();
            url = modalState.mode === 'edit' ? API.bills.update(modalState.id) : API.bills.create;
            method = modalState.mode === 'edit' ? 'PUT' : 'POST';
            refreshTarget = 'bills';
        }

        await fetchJson(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        await refreshEntity(refreshTarget);
        renderAll();
        closeEntryModal();
        showAlert(modalState.mode === 'edit' ? 'Saved successfully.' : 'Created successfully.');
    } catch (error) {
        showModalError(error.message);
    }
}

async function deleteRecord(kind, recordId) {
    const config = {
        transaction: {
            url: API.transactions.remove(recordId),
            message: 'Delete this transaction?',
            refreshTarget: 'transactions'
        },
        plan: {
            url: API.plans.remove(recordId),
            message: 'Delete this planning category?',
            refreshTarget: 'plans'
        },
        goal: {
            url: API.goals.remove(recordId),
            message: 'Delete this goal?',
            refreshTarget: 'goals'
        },
        bill: {
            url: API.bills.remove(recordId),
            message: 'Delete this bill?',
            refreshTarget: 'bills'
        }
    }[kind];

    if (!config || !window.confirm(config.message)) {
        return;
    }

    try {
        await fetchJson(config.url, {
            method: 'DELETE'
        });
        await refreshEntity(config.refreshTarget);
        renderAll();
        showAlert('Deleted successfully.');
    } catch (error) {
        showAlert(error.message);
    }
}

async function markBillPaid(billId) {
    const bill = appState.bills.find(function (item) {
        return Number(item.id) === Number(billId);
    });

    if (!bill) {
        return;
    }

    try {
        await fetchJson(API.bills.update(billId), {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: bill.name,
                amount: bill.amount,
                due_date: bill.due_date,
                frequency: bill.frequency,
                status: 'paid',
                autopay: bill.autopay,
                notes: bill.notes
            })
        });
        await refreshEntity('bills');
        renderAll();
        showAlert('Bill marked as paid.');
    } catch (error) {
        showAlert(error.message);
    }
}

function handleDashboardTableClick(event) {
    const actionButton = event.target.closest('[data-transaction-action]');
    if (!actionButton) {
        return;
    }

    const transactionId = Number(actionButton.dataset.transactionId);
    const transaction = appState.transactions.find(function (item) {
        return Number(item.id) === transactionId;
    });
    if (!transaction) {
        return;
    }

    if (actionButton.dataset.transactionAction === 'edit') {
        closeRecentTransactionsModal();
        openEntryModal(transaction.type, transaction);
    } else if (actionButton.dataset.transactionAction === 'delete') {
        deleteRecord('transaction', transactionId);
    }
}

function handlePlanningClick(event) {
    const actionButton = event.target.closest('[data-plan-action]');
    if (!actionButton) {
        return;
    }

    const planId = Number(actionButton.dataset.planId);
    const plan = appState.plans.find(function (item) {
        return Number(item.id) === planId;
    });
    if (!plan) {
        return;
    }

    if (actionButton.dataset.planAction === 'edit') {
        openEntryModal('plan', plan);
    } else if (actionButton.dataset.planAction === 'delete') {
        deleteRecord('plan', planId);
    }
}

function handleGoalsClick(event) {
    const actionButton = event.target.closest('[data-goal-action]');
    if (!actionButton) {
        return;
    }

    const goalId = Number(actionButton.dataset.goalId);
    const goal = appState.goals.find(function (item) {
        return Number(item.id) === goalId;
    });
    if (!goal) {
        return;
    }

    if (actionButton.dataset.goalAction === 'edit') {
        openEntryModal('goal', goal);
    } else if (actionButton.dataset.goalAction === 'delete') {
        deleteRecord('goal', goalId);
    }
}

function handleBillsClick(event) {
    const actionButton = event.target.closest('[data-bill-action]');
    if (!actionButton) {
        return;
    }

    const billId = Number(actionButton.dataset.billId);
    const bill = appState.bills.find(function (item) {
        return Number(item.id) === billId;
    });
    if (!bill) {
        return;
    }

    if (actionButton.dataset.billAction === 'edit') {
        openEntryModal('bill', bill);
    } else if (actionButton.dataset.billAction === 'delete') {
        deleteRecord('bill', billId);
    } else if (actionButton.dataset.billAction === 'mark-paid') {
        markBillPaid(billId);
    }
}

function toggleSettingsFlag(flagName) {
    appState.settings[flagName] = !Boolean(appState.settings[flagName]);
    renderSettings();
}

async function saveSettings() {
    try {
        const payload = {
            name: settingsRefs.displayName.value,
            currency: settingsRefs.currency.value,
            week_start: settingsRefs.weekStart.value,
            default_view: STARTUP_VIEW,
            bill_reminders: Boolean(appState.settings.bill_reminders),
            goal_alerts: Boolean(appState.settings.goal_alerts)
        };

        const response = await fetchJson(API.settings, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        appState.settings = response.settings || appState.settings;
        appState.settings.default_view = STARTUP_VIEW;
        if (authState.user) {
            authState.user.name = appState.settings.name;
        }
        renderAll();
        showAlert('Settings saved successfully.');
    } catch (error) {
        showAlert(error.message);
    }
}

function attachEventListeners() {
    themeToggleButton.addEventListener('click', toggleTheme);
    logoutButton.addEventListener('click', handleLogout);

    navItems.forEach(function (item) {
        item.addEventListener('click', function (event) {
            event.preventDefault();
            setActiveView(item.dataset.view);
        });
    });

    document.querySelectorAll('[data-open-form]').forEach(function (button) {
        button.addEventListener('click', function () {
            openEntryModal(button.dataset.openForm);
        });
    });

    modalRefs.closeButton.addEventListener('click', closeEntryModal);
    modalRefs.cancelButton.addEventListener('click', closeEntryModal);
    modalRefs.overlay.addEventListener('click', function (event) {
        if (event.target === modalRefs.overlay) {
            closeEntryModal();
        }
    });
    modalRefs.form.addEventListener('submit', handleEntrySubmit);

    recentTransactionsModalRefs.trigger.addEventListener('click', openRecentTransactionsModal);
    recentTransactionsModalRefs.closeButton.addEventListener('click', closeRecentTransactionsModal);
    recentTransactionsModalRefs.overlay.addEventListener('click', function (event) {
        if (event.target === recentTransactionsModalRefs.overlay) {
            closeRecentTransactionsModal();
        }
    });

    dashboardRefs.recentTransactionsBody.addEventListener('click', handleDashboardTableClick);
    recentTransactionsModalRefs.body.addEventListener('click', handleDashboardTableClick);
    planningRefs.list.addEventListener('click', handlePlanningClick);
    goalsRefs.list.addEventListener('click', handleGoalsClick);
    billsRefs.list.addEventListener('click', handleBillsClick);

    settingsRefs.billRemindersToggle.addEventListener('click', function () {
        toggleSettingsFlag('bill_reminders');
    });
    settingsRefs.goalAlertsToggle.addEventListener('click', function () {
        toggleSettingsFlag('goal_alerts');
    });
    settingsRefs.billRemindersToggle.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggleSettingsFlag('bill_reminders');
        }
    });
    settingsRefs.goalAlertsToggle.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggleSettingsFlag('goal_alerts');
        }
    });
    settingsRefs.saveButton.addEventListener('click', saveSettings);

    authRefs.form.addEventListener('submit', handleLoginSubmit);
    authRefs.email.addEventListener('input', function () {
        if (authRefs.emailError.textContent) {
            validateLoginForm(true);
        }
        setLoginFeedback('', 'error');
        setLoginSuccess('');
        syncLoginSubmitState();
    });
    authRefs.password.addEventListener('input', function () {
        if (authRefs.passwordError.textContent) {
            validateLoginForm(true);
        }
        setLoginFeedback('', 'error');
        setLoginSuccess('');
        syncLoginSubmitState();
    });
    authRefs.email.addEventListener('blur', function () {
        validateLoginForm(true);
        syncLoginSubmitState();
    });
    authRefs.password.addEventListener('blur', function () {
        validateLoginForm(true);
        syncLoginSubmitState();
    });
    authRefs.passwordToggle.addEventListener('click', toggleLoginPasswordVisibility);
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && isRecentTransactionsModalOpen()) {
            closeRecentTransactionsModal();
        }
    });
}

async function bootstrap() {
    try {
        syncThemeToggle();
        attachEventListeners();
        renderAll();
        syncLoginSubmitState();
        await restoreSession();
    } catch (error) {
        showAlert(error.message);
    }
}

bootstrap();
