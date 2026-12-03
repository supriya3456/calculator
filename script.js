
// ==========================================
// CALCULUX - PREMIUM SCIENTIFIC CALCULATOR
// Vanilla JavaScript - No eval() used
// ==========================================

const expressionDisplay = document.getElementById("expression");
const resultDisplay = document.getElementById("result");
const errorDisplay = document.getElementById("errorMessage");

const scientificKeys = document.getElementById("scientificKeys");
const modeSwitch = document.querySelector(".mode-switch");
const modeButtons = document.querySelectorAll(".mode-btn");

const historyPanel = document.getElementById("historyPanel");
const historyList = document.getElementById("historyList");
const toast = document.getElementById("toast");

let expression = "";
let lastResult = 0;
let memory = 0;
let angleMode = "DEG";
let justCalculated = false;

let history = loadStorage("calcHistory", []);


// ==========================================
// LOCAL STORAGE
// ==========================================

function loadStorage(key, fallback) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
}

function saveStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        showToast("Storage is unavailable");
    }
}


// ==========================================
// DISPLAY
// ==========================================

function formatNumber(number) {
    if (!Number.isFinite(number)) {
        throw new Error("Invalid mathematical result");
    }

    if (Object.is(number, -0)) number = 0;

    if (Math.abs(number) < 1e15 &&
        Math.abs(number) >= 1e-7) {
        return Number(number.toPrecision(12)).toString();
    }

    return number.toPrecision(10)
        .replace(/\.?0+e/, "e");
}

function render() {
    expressionDisplay.textContent = expression || "0";

    try {
        const preview = evaluateExpression(expression);

        resultDisplay.textContent = formatNumber(preview);
        errorDisplay.textContent = "";
    } catch {
        resultDisplay.textContent = justCalculated
            ? formatNumber(lastResult)
            : "0";
    }
}

function showError(message) {
    errorDisplay.textContent = message;
}

function animateResult() {
    resultDisplay.classList.remove("updated");
    void resultDisplay.offsetWidth;
    resultDisplay.classList.add("updated");
}


// ==========================================
// SAFE MATHEMATICAL PARSER
// No eval() or new Function()
// ==========================================

function tokenize(input) {
    const tokens = [];
    const regex = /\s*(?:(\d*\.?\d+(?:e[+-]?\d+)?)|([a-zA-Z]+)|(.))/gy;

    let position = 0;

    while (position < input.length) {
        regex.lastIndex = position;
        const match = regex.exec(input);

        if (!match) {
            throw new Error("Invalid expression");
        }

        position = regex.lastIndex;

        if (match[1]) {
            const number = Number(match[1]);

            if (!Number.isFinite(number)) {
                throw new Error("Invalid number");
            }

            tokens.push({ type: "number", value: number });
        } else if (match[2]) {
            tokens.push({ type: "name", value: match[2].toLowerCase() });
        } else if (match[3]) {
            const symbol = match[3];

            if (!"+-*/^!%()".includes(symbol)) {
                throw new Error("Invalid character");
            }

            tokens.push({ type: "symbol", value: symbol });
        }
    }

    // Insert multiplication for expressions such as 2pi and 2(3+4).
    const expanded = [];

    for (let i = 0; i < tokens.length; i++) {
        const current = tokens[i];
        const previous = expanded[expanded.length - 1];

        const endsValue = previous && (
            previous.type === "number" ||
            previous.value === "pi" ||
            previous.value === "e" ||
            previous.value === ")" ||
            previous.value === "!" ||
            previous.value === "%"
        );

        const startsValue = (
            current.type === "number" ||
            current.value === "pi" ||
            current.value === "e" ||
            current.value === "("
        );

        if (endsValue && startsValue) {
            expanded.push({ type: "symbol", value: "*" });
        }

        expanded.push(current);
    }

    return expanded;
}

function evaluateExpression(input) {
    if (!input.trim()) return 0;

    const tokens = tokenize(input);
    let index = 0;

    function peek(value) {
        return tokens[index]?.value === value;
    }

    function consume(value) {
        if (!peek(value)) {
            throw new Error("Invalid expression");
        }

        index++;
    }

    function factorial(number) {
        if (!Number.isInteger(number) ||
            number < 0 || number > 170) {
            throw new Error("Factorial requires an integer from 0 to 170");
        }

        let answer = 1;

        for (let i = 2; i <= number; i++) {
            answer *= i;
        }

        return answer;
    }

    function callFunction(name, value) {
        const angle = angleMode === "DEG"
            ? value * Math.PI / 180
            : value;

        switch (name) {
            case "sin": return Math.sin(angle);
            case "cos": return Math.cos(angle);

            case "tan":
                if (Math.abs(Math.cos(angle)) < 1e-12) {
                    throw new Error("Tangent is undefined");
                }
                return Math.tan(angle);

            case "sqrt":
                if (value < 0) {
                    throw new Error("Cannot calculate square root of a negative number");
                }
                return Math.sqrt(value);

            case "log":
                if (value <= 0) throw new Error("Log requires a positive number");
                return Math.log10(value);

            case "ln":
                if (value <= 0) throw new Error("Ln requires a positive number");
                return Math.log(value);

            case "abs": return Math.abs(value);
            default: throw new Error("Unknown function");
        }
    }

    function primary() {
        if (peek("(")) {
            consume("(");
            const value = addition();
            consume(")");
            return value;
        }

        const token = tokens[index];

        if (!token) throw new Error("Incomplete expression");

        if (token.type === "number") {
            index++;
            return token.value;
        }

        if (token.type === "name") {
            index++;

            if (token.value === "pi") return Math.PI;
            if (token.value === "e") return Math.E;

            const name = token.value;

            if (!peek("(")) {
                throw new Error("Unknown constant or function");
            }

            consume("(");
            const argument = addition();
            consume(")");

            return callFunction(name, argument);
        }

        throw new Error("Invalid expression");
    }

    function postfix() {
        let value = primary();

        while (peek("!") || peek("%")) {
            if (peek("!")) {
                consume("!");
                value = factorial(value);
            } else {
                consume("%");
                value /= 100;
            }
        }

        return value;
    }

    function power() {
        let left = postfix();

        if (peek("^")) {
            consume("^");
            left = Math.pow(left, unary());
        }

        return left;
    }

    function unary() {
        if (peek("+")) {
            consume("+");
            return unary();
        }

        if (peek("-")) {
            consume("-");
            return -unary();
        }

        return power();
    }

    function multiplication() {
        let value = unary();

        while (peek("*") || peek("/")) {
            const operator = tokens[index++].value;
            const right = unary();

            if (operator === "/" && right === 0) {
                throw new Error("Cannot divide by zero");
            }

            value = operator === "*"
                ? value * right
                : value / right;
        }

        return value;
    }

    function addition() {
        let value = multiplication();

        while (peek("+") || peek("-")) {
            const operator = tokens[index++].value;
            const right = multiplication();

            value = operator === "+"
                ? value + right
                : value - right;
        }

        return value;
    }

    const answer = addition();

    if (index !== tokens.length) {
        throw new Error("Invalid mathematical expression");
    }

    if (!Number.isFinite(answer)) {
        throw new Error("Result is outside the supported range");
    }

    return answer;
}


// ==========================================
// INPUT HANDLING
// ==========================================

function appendValue(value) {
    if (justCalculated) {
        if (/^[0-9.]$/.test(value) || value === "pi" || value === "e") {
            expression = "";
        }
        justCalculated = false;
    }

    if (value === ".") {
        const currentNumber = expression.split(/[+\-*/^()]/).pop();

        if (currentNumber.includes(".")) return;

        if (!currentNumber || /[a-zA-Z!]$/.test(currentNumber)) {
            expression += "0";
        }
    }

    if (/^[+\-*/^]$/.test(value)) {
        if (!expression && value !== "-") return;

        if (/[+\-*/^]$/.test(expression)) {
            expression = expression.slice(0, -1);
        }
    }

    expression += value;
    errorDisplay.textContent = "";
    render();
}

function clearCalculator() {
    expression = "";
    justCalculated = false;
    errorDisplay.textContent = "";
    render();
}

function deleteLast() {
    if (justCalculated) {
        clearCalculator();
        return;
    }

    expression = expression.slice(0, -1);
    errorDisplay.textContent = "";
    render();
}

function toggleSign() {
    if (!expression) {
        expression = "-";
    } else {
        expression = `-(${expression})`;
    }

    justCalculated = false;
    render();
}

function percentage() {
    if (!expression) return;

    expression = `(${expression})/100`;
    justCalculated = false;
    render();
}


// ==========================================
// SCIENTIFIC FUNCTIONS
// ==========================================

function scientificAction(action) {
    if (!expression) {
        showToast("Enter a number first");
        return;
    }

    const functions = {
        sin: "sin",
        cos: "cos",
        tan: "tan",
        sqrt: "sqrt",
        log: "log",
        ln: "ln"
    };

    if (functions[action]) {
        expression = `${functions[action]}(${expression})`;
    }

    if (action === "square") {
        expression = `(${expression})^2`;
    }

    if (action === "cube") {
        expression = `(${expression})^3`;
    }

    if (action === "factorial") {
        expression = `(${expression})!`;
    }

    if (action === "reciprocal") {
        expression = `1/(${expression})`;
    }

    justCalculated = false;
    render();
}


// ==========================================
// CALCULATE AND HISTORY
// ==========================================

function calculate() {
    if (!expression) return;

    try {
        const original = expression;
        const answer = evaluateExpression(expression);
        const formatted = formatNumber(answer);

        lastResult = answer;

        history.unshift({
            expression: original,
            result: formatted,
            time: new Date().toLocaleString()
        });

        history = history.slice(0, 50);
        saveStorage("calcHistory", history);

        expression = formatted;
        justCalculated = true;

        expressionDisplay.textContent = original;
        resultDisplay.textContent = formatted;
        errorDisplay.textContent = "";

        animateResult();
        renderHistory();

    } catch (error) {
        showError(error.message || "Invalid calculation");
    }
}


// ==========================================
// MEMORY FUNCTIONS
// ==========================================

function memoryAction(action) {
    let current = lastResult;

    if (expression && !justCalculated) {
        try {
            current = evaluateExpression(expression);
        } catch {
            showToast("Enter a valid calculation");
            return;
        }
    }

    switch (action) {
        case "MC":
            memory = 0;
            showToast("Memory cleared");
            break;

        case "MR":
            expression = formatNumber(memory);
            justCalculated = false;
            render();
            break;

        case "M+":
            memory += current;
            showToast("Added to memory");
            break;

        case "M-":
            memory -= current;
            showToast("Subtracted from memory");
            break;
    }
}


// ==========================================
// MODE SWITCH
// ==========================================

modeButtons.forEach(button => {
    button.addEventListener("click", () => {
        const mode = button.dataset.mode;

        modeButtons.forEach(btn => btn.classList.remove("active"));
        button.classList.add("active");

        modeSwitch.classList.toggle(
            "scientific",
            mode === "scientific"
        );

        scientificKeys.classList.toggle(
            "hidden",
            mode !== "scientific"
        );
    });
});


// ==========================================
// DEGREE / RADIAN
// ==========================================

document.getElementById("angleToggle").addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";

    document.getElementById("angleToggle").textContent = angleMode;
    render();
});


// ==========================================
// BUTTON EVENTS
// ==========================================

document.querySelectorAll("[data-value]").forEach(button => {
    button.addEventListener("click", () => {
        appendValue(button.dataset.value);
    });
});

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        const action = button.dataset.action;

        switch (action) {
            case "clear": clearCalculator(); break;
            case "delete": deleteLast(); break;
            case "sign": toggleSign(); break;
            case "percent": percentage(); break;
            case "calculate": calculate(); break;
            default: scientificAction(action);
        }
    });
});

document.querySelectorAll("[data-memory]").forEach(button => {
    button.addEventListener("click", () => {
        memoryAction(button.dataset.memory);
    });
});


// ==========================================
// KEYBOARD SUPPORT
// ==========================================

document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key;

    if (/^[0-9.]$/.test(key)) {
        appendValue(key);
    } else if (["+", "-", "*", "/", "^", "(", ")"].includes(key)) {
        appendValue(key);
    } else if (key === "Enter" || key === "=") {
        event.preventDefault();
        calculate();
    } else if (key === "Backspace") {
        deleteLast();
    } else if (key === "Escape") {
        clearCalculator();
    } else if (key === "%") {
        percentage();
    }
});


// ==========================================
// CALCULATION HISTORY
// ==========================================

function renderHistory() {
    historyList.innerHTML = "";

    if (!history.length) {
        const empty = document.createElement("p");
        empty.className = "empty-history";
        empty.textContent = "No calculations yet.";
        historyList.appendChild(empty);
        return;
    }

    history.forEach(item => {
        const card = document.createElement("div");
        card.className = "history-item";
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", `Reuse result ${item.result}`);

        const exp = document.createElement("div");
        exp.className = "history-expression";
        exp.textContent = item.expression;

        const result = document.createElement("div");
        result.className = "history-result";
        result.textContent = "= " + item.result;

        const time = document.createElement("span");
        time.className = "history-time";
        time.textContent = item.time;

        card.append(exp, result, time);

        const reuse = () => {
            expression = item.result;
            justCalculated = false;
            render();
            historyPanel.classList.remove("open");
        };

        card.addEventListener("click", reuse);
        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                reuse();
            }
        });

        historyList.appendChild(card);
    });
}

document.getElementById("historyToggle").addEventListener("click", () => {
    historyPanel.classList.add("open");
});

document.getElementById("closeHistory").addEventListener("click", () => {
    historyPanel.classList.remove("open");
});

document.getElementById("clearHistory").addEventListener("click", () => {
    history = [];
    saveStorage("calcHistory", history);
    renderHistory();
    showToast("History cleared");
});


// ==========================================
// DARK / LIGHT THEME
// ==========================================

const themeToggle = document.getElementById("themeToggle");

function applyTheme(theme) {
    document.body.classList.toggle("light", theme === "light");
    themeToggle.textContent = theme === "light" ? "☾" : "☀";
    themeToggle.setAttribute(
        "aria-label",
        theme === "light" ? "Switch to dark theme" : "Switch to light theme"
    );

    try {
        localStorage.setItem("calcTheme", theme);
    } catch {
        // Theme still works for the current session.
    }
}

let savedTheme = "dark";

try {
    savedTheme = localStorage.getItem("calcTheme") || "dark";
} catch {
    savedTheme = "dark";
}

applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
    const newTheme = document.body.classList.contains("light")
        ? "dark"
        : "light";

    applyTheme(newTheme);
});


// ==========================================
// COPY RESULT
// ==========================================

document.getElementById("copyButton").addEventListener("click", async () => {
    let value;

    try {
        value = expression
            ? formatNumber(evaluateExpression(expression))
            : "0";
    } catch {
        value = resultDisplay.textContent;
    }

    try {
        if (!navigator.clipboard) {
            throw new Error("Clipboard unavailable");
        }

        await navigator.clipboard.writeText(value);
        showToast("✓ Result copied successfully!");
    } catch {
        showToast("Clipboard unavailable. Use a secure browser connection.");
    }
});


// ==========================================
// TOAST NOTIFICATION
// ==========================================

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2200);
}


// ==========================================
// INITIALIZE
// ==========================================

render();
renderHistory();
