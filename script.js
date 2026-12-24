
// SpendWise — Personal Expense Tracker
// Data is stored locally in your browser.

const STORAGE_KEY = "spendwiseTransactions";
const BUDGET_KEY = "spendwiseBudget";

let transactions = loadTransactions();
let monthlyBudget = Number(localStorage.getItem(BUDGET_KEY)) || 6500;
let monthlyChart = null;
let categoryChart = null;
let editingTransactionId = null;

const categoryColors = {
  Food: "#087443",
  Travel: "#75b798",
  Shopping: "#e6a04d",
  Education: "#7294c5",
  Bills: "#a68bc4",
  Others: "#aab5ae"
};

const categorySymbols = {
  Food: "☕",
  Travel: "↗",
  Shopping: "◇",
  Education: "▣",
  Bills: "⌂",
  Others: "•••"
};

function loadTransactions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not load saved transactions:", error);
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function formatMoney(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function calculateTotals() {
  let income = 0;
  let expenses = 0;

  transactions.forEach(transaction => {
    const amount = Number(transaction.amount) || 0;

    if (transaction.type === "income") {
      income += amount;
    } else {
      expenses += amount;
    }
  });

  return {
    income,
    expenses,
    balance: income - expenses
  };
}

function updateSummary() {
  const totals = calculateTotals();

  document.getElementById("total-balance").textContent =
    formatMoney(totals.balance);

  document.getElementById("total-income").textContent =
    formatMoney(totals.income);

  document.getElementById("total-expenses").textContent =
    formatMoney(totals.expenses);

  document.getElementById("total-savings").textContent =
    formatMoney(totals.balance);
}

function displayTransactions() {
  const list = document.getElementById("transactions-list");
  const empty = document.getElementById("empty-transactions");

  list.innerHTML = "";

  const sorted = [...transactions].sort((a, b) => {
    const dateOrder = String(b.date).localeCompare(String(a.date));
    return dateOrder || Number(b.id) - Number(a.id);
  });

  const recent = sorted.slice(0, 6);

  empty.classList.toggle("hidden", recent.length !== 0);

  recent.forEach(transaction => {
    const row = document.createElement("div");
    row.className = "transaction-row";

    const symbol = document.createElement("div");
    symbol.className =
      "transaction-symbol" +
      (transaction.type === "income" ? " income" : "");

    symbol.textContent =
      transaction.type === "income"
        ? "↗"
        : (categorySymbols[transaction.category] || "•");

    const info = document.createElement("div");
    info.className = "transaction-info";

    const title = document.createElement("strong");
    title.textContent = transaction.description;

    const meta = document.createElement("span");
    const date = new Date(transaction.date + "T00:00:00");

    meta.textContent =
      `${transaction.category} · ` +
      date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });

    info.append(title, meta);

    const value = document.createElement("div");
    value.className = "transaction-value " + transaction.type;

    value.textContent =
      (transaction.type === "income" ? "+" : "−") +
      formatMoney(transaction.amount);

    // EDIT BUTTON
    const editButton = document.createElement("button");
    editButton.className = "edit-transaction";
    editButton.type = "button";
    editButton.textContent = "✎";
    editButton.title = "Edit transaction";
    editButton.setAttribute(
      "aria-label",
      "Edit " + transaction.description
    );

    editButton.addEventListener("click", () => {
      editTransaction(transaction.id);
    });

    // DELETE BUTTON
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-transaction";
    deleteButton.type = "button";
    deleteButton.textContent = "×";
    deleteButton.title = "Delete transaction";

    deleteButton.addEventListener("click", () => {
      deleteTransaction(transaction.id);
    });

    row.append(
      symbol,
      info,
      value,
      editButton,
      deleteButton
    );

    list.appendChild(row);
  });
}

// EDIT EXISTING TRANSACTION
function editTransaction(id) {
  const transaction = transactions.find(
    item => String(item.id) === String(id)
  );

  if (!transaction) return;

  editingTransactionId = transaction.id;

  document.getElementById("type").value = transaction.type;
  document.getElementById("amount").value = transaction.amount;
  document.getElementById("category").value = transaction.category;
  document.getElementById("description").value =
    transaction.description;
  document.getElementById("date").value = transaction.date;

  document.querySelector("#transaction-modal h2").textContent =
    "Edit transaction";

  document.querySelector(
    "#transaction-modal .modal-subtitle"
  ).textContent = "Update your transaction details.";

  document.querySelector(
    "#transaction-form button[type='submit']"
  ).innerHTML = 'Save Changes <span>→</span>';

  openModal("transaction-modal");
}

// RESET FORM TO ADD MODE
function resetTransactionForm() {
  editingTransactionId = null;

  const form = document.getElementById("transaction-form");
  form.reset();

  setTodayDate();

  document.querySelector("#transaction-modal h2").textContent =
    "Add a transaction";

  document.querySelector(
    "#transaction-modal .modal-subtitle"
  ).textContent = "Record money coming in or going out.";

  document.querySelector(
    "#transaction-form button[type='submit']"
  ).innerHTML = 'Save Transaction <span>→</span>';
}

function deleteTransaction(id) {
  const transaction = transactions.find(
    item => String(item.id) === String(id)
  );

  if (!transaction) return;

  const confirmed = window.confirm(
    `Delete "${transaction.description}"?`
  );

  if (!confirmed) return;

  transactions = transactions.filter(
    item => String(item.id) !== String(id)
  );

  refreshDashboard();
  showToast("Transaction deleted.");
}

function getLastSixMonths() {
  const now = new Date();
  const months = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - i,
      1
    );

    months.push({
      key:
        `${date.getFullYear()}-` +
        `${String(date.getMonth() + 1).padStart(2, "0")}`,
      label: date.toLocaleString("en-IN", {
        month: "short"
      })
    });
  }

  return months;
}

function getMonthlyExpenseData() {
  const months = getLastSixMonths();

  const values = months.map(month =>
    transactions.reduce((sum, transaction) => {
      if (
        transaction.type === "expense" &&
        String(transaction.date).startsWith(month.key)
      ) {
        return sum + Number(transaction.amount || 0);
      }

      return sum;
    }, 0)
  );

  return {
    labels: months.map(month => month.label),
    values
  };
}

function createSpendingChart() {
  const canvas = document.getElementById("spending-chart");
  const data = getMonthlyExpenseData();

  if (monthlyChart) monthlyChart.destroy();

  monthlyChart = new Chart(canvas, {
    type: "line",

    data: {
      labels: data.labels,

      datasets: [{
        label: "Expenses",
        data: data.values,
        borderColor: "#087443",
        backgroundColor: "rgba(8, 116, 67, 0.10)",
        borderWidth: 3,
        fill: true,
        tension: 0.38,
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBackgroundColor: "#087443"
      }]
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,

      interaction: {
        intersect: false,
        mode: "index"
      },

      plugins: {
        legend: {
          display: false
        },

        tooltip: {
          backgroundColor: "#173b2a",
          padding: 11,
          displayColors: false,

          callbacks: {
            label: context =>
              "Expenses: " + formatMoney(context.parsed.y)
          }
        }
      },

      scales: {
        x: {
          grid: {
            display: false
          },
          ticks: {
            color: "#96a199",
            font: {
              size: 10
            }
          }
        },

        y: {
          beginAtZero: true,

          grid: {
            display: false,
            color: "#edf2ee"
          },

          ticks: {
            color: "#96a199",

            font: {
              size: 10
            },

            callback: value =>
              "₹" + Number(value).toLocaleString("en-IN")
          }
        }
      }
    }
  });
}

function updateCategoryChart() {
  const categories = Object.keys(categoryColors);

  const totals = categories.map(category =>
    transactions.reduce((sum, transaction) => {
      return transaction.type === "expense" &&
        transaction.category === category
        ? sum + Number(transaction.amount || 0)
        : sum;
    }, 0)
  );

  const canvas = document.getElementById("category-chart");

  if (categoryChart) categoryChart.destroy();

  const hasExpenses = totals.some(total => total > 0);

  categoryChart = new Chart(canvas, {
    type: "doughnut",

    data: {
      labels: categories,

      datasets: [{
        data: hasExpenses ? totals : [1, 0, 0, 0, 0, 0],

        backgroundColor: hasExpenses
          ? categories.map(category => categoryColors[category])
          : ["#e8efea"],

        borderWidth: 0,
        hoverOffset: 4
      }]
    },

    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",

      plugins: {
        legend: {
          display: false
        },

        tooltip: {
          enabled: hasExpenses
        }
      }
    }
  });

  const legend = document.getElementById("category-legend");
  legend.innerHTML = "";

  categories.forEach((category, index) => {
    if (totals[index] <= 0) return;

    const item = document.createElement("div");
    item.className = "legend-item";

    const dot = document.createElement("span");
    dot.className = "legend-dot";
    dot.style.background = categoryColors[category];

    const name = document.createElement("span");
    name.textContent = category;

    const amount = document.createElement("strong");
    amount.textContent = formatMoney(totals[index]);

    item.append(dot, name, amount);
    legend.appendChild(item);
  });

  if (!hasExpenses) {
    legend.textContent = "Add an expense to see your categories.";
    legend.style.color = "#98a39c";
    legend.style.fontSize = "10px";
  } else {
    legend.style.color = "";
    legend.style.fontSize = "";
  }
}

function getCurrentMonthExpenses() {
  const now = new Date();

  const currentMonth =
    `${now.getFullYear()}-` +
    `${String(now.getMonth() + 1).padStart(2, "0")}`;

  return transactions.reduce((sum, transaction) => {
    return transaction.type === "expense" &&
      String(transaction.date).startsWith(currentMonth)
      ? sum + Number(transaction.amount || 0)
      : sum;
  }, 0);
}

function updateBudget() {
  const spent = getCurrentMonthExpenses();
  const remaining = monthlyBudget - spent;

  const percentage =
    monthlyBudget > 0 ? (spent / monthlyBudget) * 100 : 0;

  const progress = document.getElementById("budget-progress");

  progress.style.width = Math.min(percentage, 100) + "%";

  progress.classList.remove("warning", "danger");

  if (percentage >= 100) {
    progress.classList.add("danger");
  } else if (percentage >= 80) {
    progress.classList.add("warning");
  }

  document.getElementById("budget-message").textContent =
    `You've spent ${percentage.toFixed(1)}% of your monthly budget.`;

  document.getElementById("budget-amount").textContent =
    `${formatMoney(spent)} / ${formatMoney(monthlyBudget)}`;

  const remainingText =
    document.getElementById("budget-remaining");

  if (remaining < 0) {
    remainingText.textContent =
      `You've exceeded your budget by ${formatMoney(Math.abs(remaining))}.`;

    remainingText.style.color = "#d65d5d";
  } else {
    remainingText.textContent =
      `${formatMoney(remaining)} remaining`;

    remainingText.style.color = "#087443";
  }
}

function refreshDashboard() {
  saveTransactions();
  updateSummary();
  displayTransactions();
  createSpendingChart();
  updateCategoryChart();
  updateBudget();
}

function openModal(id) {
  const modal = document.getElementById(id);

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
  const modal = document.getElementById(id);

  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");

  if (id === "transaction-modal") {
    resetTransactionForm();
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.add("show");

  window.clearTimeout(showToast.timer);

  showToast.timer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

function setTodayDate() {
  const now = new Date();

  const localDate =
    `${now.getFullYear()}-` +
    `${String(now.getMonth() + 1).padStart(2, "0")}-` +
    `${String(now.getDate()).padStart(2, "0")}`;

  document.getElementById("date").value = localDate;
}

function setupEventListeners() {
  const openTransaction = () => {
    resetTransactionForm();
    openModal("transaction-modal");
  };

  document.getElementById("open-transaction")
    .addEventListener("click", openTransaction);

  document.getElementById("nav-add")
    .addEventListener("click", openTransaction);

  // ADD OR UPDATE TRANSACTION
  document.getElementById("transaction-form")
    .addEventListener("submit", event => {
      event.preventDefault();

      const amount = Number(
        document.getElementById("amount").value
      );

      if (!Number.isFinite(amount) || amount <= 0) {
        showToast("Please enter a valid amount.");
        return;
      }

      const transactionData = {
        type: document.getElementById("type").value,
        amount,
        category: document.getElementById("category").value,
        description: document.getElementById("description").value.trim(),
        date: document.getElementById("date").value
      };

      if (
        !transactionData.description ||
        !transactionData.date
      ) {
        showToast("Please complete all transaction details.");
        return;
      }

      if (editingTransactionId !== null) {
        transactions = transactions.map(transaction =>
          String(transaction.id) === String(editingTransactionId)
            ? { ...transaction, ...transactionData }
            : transaction
        );

        resetTransactionForm();
        refreshDashboard();
        closeModal("transaction-modal");

        showToast("Transaction updated successfully.");
      } else {
        transactions.push({
          id: Date.now(),
          ...transactionData
        });

        refreshDashboard();
        closeModal("transaction-modal");

        showToast("Transaction saved successfully.");
      }
    });

  // BUDGET MODAL
  document.getElementById("set-budget-btn")
    .addEventListener("click", () => {
      document.getElementById("budget-input").value =
        monthlyBudget;

      openModal("budget-modal");
    });

  document.getElementById("budget-form")
    .addEventListener("submit", event => {
      event.preventDefault();

      const amount = Number(
        document.getElementById("budget-input").value
      );

      if (!Number.isFinite(amount) || amount <= 0) {
        showToast("Please enter a valid budget amount.");
        return;
      }

      monthlyBudget = amount;

      localStorage.setItem(
        BUDGET_KEY,
        String(monthlyBudget)
      );

      updateBudget();
      closeModal("budget-modal");

      showToast("Monthly budget updated.");
    });

  // CLOSE BUTTONS
  document.querySelectorAll("[data-close]")
    .forEach(button => {
      button.addEventListener("click", () => {
        closeModal(button.dataset.close);
      });
    });

  // CLICK OUTSIDE MODAL
  document.querySelectorAll(".modal-overlay")
    .forEach(overlay => {
      overlay.addEventListener("click", event => {
        if (event.target === overlay) {
          closeModal(overlay.id);
        }
      });
    });

  // ESCAPE KEY
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal-overlay.show")
        .forEach(modal => closeModal(modal.id));
    }
  });

  // NAVIGATION
  document.querySelectorAll(".main-nav [data-section]")
    .forEach(link => {
      link.addEventListener("click", () => {
        document.querySelectorAll(".main-nav .nav-link")
          .forEach(item => item.classList.remove("active"));

        link.classList.add("active");
      });
    });

  // VIEW ALL
  document.getElementById("view-all")
    .addEventListener("click", () => {
      document.getElementById("transactions-list")
        .scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

      showToast("Showing your latest transactions.");
    });

  // CLEAR ALL TRANSACTIONS
  document.getElementById("clear-data")
    .addEventListener("click", () => {
      if (transactions.length === 0) {
        showToast("There are no transactions to clear.");
        return;
      }

      const confirmed = window.confirm(
        "This will permanently delete all saved transactions from this browser. Continue?"
      );

      if (!confirmed) return;

      transactions = [];

      refreshDashboard();
      showToast("All transactions cleared.");
    });
}

function initializeSpendWise() {
  document.getElementById("today-label").textContent =
    new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });

  setTodayDate();
  setupEventListeners();
  refreshDashboard();
}

initializeSpendWise();
