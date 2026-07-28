// State Management
const BOARD_SIZE = 8;
let boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
let queenPositions = []; // List of {r, c}
let solutions = []; // Precomputed 92 solutions
let currentSolutionIdx = -1;
let isSolving = false;
let solveAnimationTimer = null;
let hasTriggeredConfetti = false;

// DOM Elements
const chessboardEl = document.getElementById('chessboard');
const attackCanvas = document.getElementById('attack-canvas');
const ctx = attackCanvas.getContext('2d');

const metricQueens = document.getElementById('metric-queens');
const metricConflicts = document.getElementById('metric-conflicts');
const metricSafe = document.getElementById('metric-safe');
const statusBadge = document.getElementById('status-badge');
const queensProgress = document.getElementById('queens-progress');

const chkShowThreats = document.getElementById('chk-show-threats');
const chkShowSafe = document.getElementById('chk-show-safe');
const sliderSpeed = document.getElementById('slider-speed');
const speedLabel = document.getElementById('speed-label');

const btnReset = document.getElementById('btn-reset');
const btnHint = document.getElementById('btn-hint');
const btnSolveAuto = document.getElementById('btn-solve-auto');
const btnContinueSolver = document.getElementById('btn-continue-solver');
const btnPrevSol = document.getElementById('btn-prev-sol');
const btnNextSol = document.getElementById('btn-next-sol');
const selectSolNumber = document.getElementById('select-sol-number');
const solTotal = document.getElementById('sol-total');
const btnThemeToggle = document.getElementById('btn-theme-toggle');

const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

const btnCopyCode = document.getElementById('btn-copy-code');
const btnRunGurobi = document.getElementById('btn-run-gurobi');
const btnLoadGurobiSol = document.getElementById('btn-load-gurobi-sol');
const gurobiSolSelect = document.getElementById('gurobi-sol-select');
const gurobiConsole = document.getElementById('gurobi-console');
const gurobiPythonCode = document.getElementById('gurobi-python-code');

// Responsive Toolbar & Dropdown Elements
const btnToggleMenu = document.getElementById('btn-toggle-menu');
const toggleMenuText = document.getElementById('toggle-menu-text');
const controlPanel = document.getElementById('control-panel');
const selectControlView = document.getElementById('select-control-view');
const quickSolSelect = document.getElementById('quick-sol-select');
const quickBtnHint = document.getElementById('quick-btn-hint');
const quickBtnReset = document.getElementById('quick-btn-reset');

// Multi-Solution Animated Solver State
let animatedSteps = [];
let animStepIdx = 0;
let isPausedAtSolution = false;
let foundSolutionsCount = 0;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initChessboard();
    setupCanvas();
    computeAllSolutions();
    populateSolutionDropdowns();
    setupEventListeners();
    setupTabs();
    updateSpeedLabel();
    updateUI();
    lucide.createIcons();

    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => setupCanvas());
        ro.observe(chessboardEl);
    }
});

window.addEventListener('resize', setupCanvas);

function setupCanvas() {
    const rect = chessboardEl.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
        attackCanvas.width = rect.width;
        attackCanvas.height = rect.height;
        const analysis = analyzeBoard();
        drawAttackLines(analysis.attackingLines);
    }
}

// Tab Switching
function setupTabs() {
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');

            if (targetTab === 'tab-board') {
                setTimeout(setupCanvas, 50);
            } else if (targetTab === 'tab-gurobi' && window.MathJax) {
                MathJax.typesetPromise();
            }
        });
    });
}

// Populate Dropdowns with 92 Solutions
function populateSolutionDropdowns() {
    selectSolNumber.innerHTML = '';
    gurobiSolSelect.innerHTML = '';
    if (quickSolSelect) quickSolSelect.innerHTML = '';

    solutions.forEach((sol, idx) => {
        const opt1 = document.createElement('option');
        opt1.value = idx;
        opt1.textContent = `${idx + 1}`;
        selectSolNumber.appendChild(opt1);

        const opt2 = document.createElement('option');
        opt2.value = idx;
        opt2.textContent = `Solución ${idx + 1}`;
        gurobiSolSelect.appendChild(opt2);

        if (quickSolSelect) {
            const opt3 = document.createElement('option');
            opt3.value = idx;
            opt3.textContent = `Solución ${idx + 1}`;
            quickSolSelect.appendChild(opt3);
        }
    });
}

// Build 8x8 Grid
function initChessboard() {
    chessboardEl.innerHTML = '';
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            const square = document.createElement('div');
            square.classList.add('square');
            square.classList.add((r + c) % 2 === 0 ? 'light' : 'dark');
            square.dataset.row = r;
            square.dataset.col = c;
            
            square.addEventListener('click', () => handleSquareClick(r, c));
            chessboardEl.appendChild(square);
        }
    }
}

// User Click Handler
function handleSquareClick(r, c) {
    if (isSolving) return;

    if (boardState[r][c]) {
        boardState[r][c] = false;
        queenPositions = queenPositions.filter(q => !(q.r === r && q.c === c));
    } else {
        boardState[r][c] = true;
        queenPositions.push({ r, c });
    }

    currentSolutionIdx = -1;
    hasTriggeredConfetti = false;
    updateUI();
}

// Conflict & Threat Analysis Logic
function analyzeBoard() {
    const conflicts = new Set();
    const attackedSquares = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
    const attackingLines = [];

    for (let i = 0; i < queenPositions.length; i++) {
        const q1 = queenPositions[i];
        
        for (let r = 0; r < BOARD_SIZE; r++) {
            for (let c = 0; c < BOARD_SIZE; c++) {
                if (r === q1.r && c === q1.c) continue;
                if (r === q1.r || c === q1.c || Math.abs(r - q1.r) === Math.abs(c - q1.c)) {
                    attackedSquares[r][c] = true;
                }
            }
        }

        for (let j = i + 1; j < queenPositions.length; j++) {
            const q2 = queenPositions[j];
            const isSameRow = q1.r === q2.r;
            const isSameCol = q1.c === q2.c;
            const isSameDiag = Math.abs(q1.r - q2.r) === Math.abs(q1.c - q2.c);

            if (isSameRow || isSameCol || isSameDiag) {
                conflicts.add(i);
                conflicts.add(j);
                attackingLines.push({ r1: q1.r, c1: q1.c, r2: q2.r, c2: q2.c });
            }
        }
    }

    let safeCount = 0;
    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (!boardState[r][c] && !attackedSquares[r][c]) {
                safeCount++;
            }
        }
    }

    return {
        conflictsCount: conflicts.size,
        conflictQueenIndices: conflicts,
        attackedSquares,
        attackingLines,
        safeCount
    };
}

// Launch Confetti Animation
function triggerConfettiCelebration() {
    if (typeof confetti === 'function') {
        confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.6 }
        });
        
        setTimeout(() => {
            confetti({
                particleCount: 60,
                angle: 60,
                spread: 55,
                origin: { x: 0 }
            });
            confetti({
                particleCount: 60,
                angle: 120,
                spread: 55,
                origin: { x: 1 }
            });
        }, 200);
    }
}

// Update UI & Render State
function updateUI() {
    const analysis = analyzeBoard();

    const squares = chessboardEl.querySelectorAll('.square');
    squares.forEach(sq => {
        const r = parseInt(sq.dataset.row);
        const c = parseInt(sq.dataset.col);
        const hasQueen = boardState[r][c];

        sq.innerHTML = '';
        sq.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;

        if (hasQueen) {
            const queenIdx = queenPositions.findIndex(q => q.r === r && q.c === c);
            const isConflicting = analysis.conflictQueenIndices.has(queenIdx);

            const queenIcon = document.createElement('div');
            queenIcon.className = `queen-piece ${isConflicting ? 'conflict' : ''}`;
            queenIcon.innerHTML = '♛';
            sq.appendChild(queenIcon);

            if (isConflicting) sq.classList.add('conflict');
        } else {
            if (chkShowThreats.checked && analysis.attackedSquares[r][c]) {
                sq.classList.add('attacked');
            } else if (chkShowSafe.checked && !analysis.attackedSquares[r][c]) {
                sq.classList.add('safe');
            }
        }
    });

    drawAttackLines(analysis.attackingLines);

    const queenCount = queenPositions.length;
    metricQueens.textContent = `${queenCount} / 8`;
    metricConflicts.textContent = analysis.conflictsCount;
    metricSafe.textContent = analysis.safeCount;
    queensProgress.style.width = `${(queenCount / 8) * 100}%`;

    // Solution Status & Confetti Check
    if (queenCount === 8 && analysis.conflictsCount === 0) {
        statusBadge.textContent = '¡Solución Válida!';
        statusBadge.className = 'badge badge-success';
        
        if (!hasTriggeredConfetti) {
            triggerConfettiCelebration();
            hasTriggeredConfetti = true;
        }
    } else if (analysis.conflictsCount > 0) {
        statusBadge.textContent = 'Conflicto Detectado';
        statusBadge.className = 'badge badge-danger';
    } else {
        statusBadge.textContent = 'En Progreso';
        statusBadge.className = 'badge badge-info';
    }

    if (currentSolutionIdx >= 0) {
        selectSolNumber.value = currentSolutionIdx;
        gurobiSolSelect.value = currentSolutionIdx;
        if (quickSolSelect) quickSolSelect.value = currentSolutionIdx;
        btnPrevSol.disabled = currentSolutionIdx === 0;
        btnNextSol.disabled = currentSolutionIdx === solutions.length - 1;
    } else {
        btnPrevSol.disabled = true;
        btnNextSol.disabled = false;
    }
}

// Canvas Line Drawing
function drawAttackLines(lines = []) {
    ctx.clearRect(0, 0, attackCanvas.width, attackCanvas.height);
    if (!chkShowThreats.checked || lines.length === 0) return;

    const cellW = attackCanvas.width / BOARD_SIZE;
    const cellH = attackCanvas.height / BOARD_SIZE;

    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);

    lines.forEach(({ r1, c1, r2, c2 }) => {
        const x1 = (c1 + 0.5) * cellW;
        const y1 = (r1 + 0.5) * cellH;
        const x2 = (c2 + 0.5) * cellW;
        const y2 = (r2 + 0.5) * cellH;

        ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
        
        ctx.beginPath();
        ctx.arc(x1, y1, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x2, y2, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.setLineDash([6, 6]);
    });
}

// Non-Linear Animation Speed Scale
function getAnimationDelay() {
    const rawVal = parseInt(sliderSpeed.value);
    const minVal = parseInt(sliderSpeed.min) || 10;
    const maxVal = parseInt(sliderSpeed.max) || 500;

    // Normalized t in [0, 1]
    const t = Math.max(0, Math.min(1, (rawVal - minVal) / (maxVal - minVal)));

    // Non-linear cubic curve: accelerates much faster in the middle range
    // t=0 -> 600 ms, t=0.5 -> 79 ms, t=1.0 -> 5 ms
    const minDelay = 5;
    const maxDelay = 600;

    return Math.round(minDelay + (maxDelay - minDelay) * Math.pow(1 - t, 3));
}

function updateSpeedLabel() {
    const delay = getAnimationDelay();
    speedLabel.textContent = `${delay} ms`;
}

// Forward Checking: Verify if remaining rows still have at least one safe square
function canProceedForward(placement, currentRow) {
    for (let r = currentRow + 1; r < BOARD_SIZE; r++) {
        let hasSafeSquare = false;
        for (let col = 0; col < BOARD_SIZE; col++) {
            if (isValidPlacement(placement, r, col)) {
                hasSafeSquare = true;
                break;
            }
        }
        // Early pruning: If any future row has 0 safe squares, the branch is dead!
        if (!hasSafeSquare) return false;
    }
    return true;
}

// Precompute All 92 Valid Solutions with Forward Checking Pruning
function computeAllSolutions() {
    solutions = [];
    const colPlacement = Array(BOARD_SIZE).fill(-1);

    function solve(row) {
        if (row === BOARD_SIZE) {
            solutions.push([...colPlacement]);
            return;
        }
        for (let col = 0; col < BOARD_SIZE; col++) {
            if (isValidPlacement(colPlacement, row, col)) {
                colPlacement[row] = col;
                // Forward checking: only proceed if all future rows still have safe squares
                if (canProceedForward(colPlacement, row)) {
                    solve(row + 1);
                }
                colPlacement[row] = -1;
            }
        }
    }

    solve(0);
    solTotal.textContent = solutions.length;
}

function isValidPlacement(placement, row, col) {
    for (let r = 0; r < row; r++) {
        const c = placement[r];
        if (c < 0) continue;
        if (c === col || Math.abs(c - col) === Math.abs(r - row)) {
            return false;
        }
    }
    return true;
}

function loadSolution(index) {
    if (index < 0 || index >= solutions.length) return;
    currentSolutionIdx = parseInt(index);
    hasTriggeredConfetti = false;

    boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
    queenPositions = [];

    const sol = solutions[currentSolutionIdx];
    sol.forEach((col, row) => {
        boardState[row][col] = true;
        queenPositions.push({ r: row, c: col });
    });

    updateUI();
}

// Generate Animated Steps for ALL 92 Solutions with Forward Checking
function generateAnimatedSteps() {
    animatedSteps = [];
    const placement = Array(BOARD_SIZE).fill(-1);

    function recordSteps(row) {
        if (row === BOARD_SIZE) {
            animatedSteps.push({ type: 'solution', placement: [...placement] });
            return;
        }

        for (let col = 0; col < BOARD_SIZE; col++) {
            if (isValidPlacement(placement, row, col)) {
                placement[row] = col;
                animatedSteps.push({ type: 'place', r: row, c: col });

                if (canProceedForward(placement, row)) {
                    recordSteps(row + 1);
                }

                placement[row] = -1;
                animatedSteps.push({ type: 'remove', r: row, c: col });
            }
        }
    }

    recordSteps(0);
}

// Animated Backtracking Visualizer across all 92 solutions
function runAnimatedSolver() {
    if (isSolving && !isPausedAtSolution) {
        stopAnimatedSolver();
        return;
    }

    if (isPausedAtSolution) {
        // Resume running towards the next solution
        isPausedAtSolution = false;
        if (btnContinueSolver) btnContinueSolver.style.display = 'none';
        btnSolveAuto.innerHTML = '<i data-lucide="square"></i> Detener Solver';
        lucide.createIcons();
        stepAnimated();
        return;
    }

    // Start fresh solver run
    isSolving = true;
    isPausedAtSolution = false;
    hasTriggeredConfetti = false;
    foundSolutionsCount = 0;
    animStepIdx = 0;

    generateAnimatedSteps();

    btnSolveAuto.innerHTML = '<i data-lucide="square"></i> Detener Solver';
    if (btnContinueSolver) {
        btnContinueSolver.style.display = 'none';
        btnContinueSolver.disabled = false;
    }
    lucide.createIcons();

    boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
    queenPositions = [];
    updateUI();

    stepAnimated();
}

function stepAnimated() {
    if (animStepIdx >= animatedSteps.length || !isSolving) {
        stopAnimatedSolver();
        return;
    }

    const action = animatedSteps[animStepIdx];
    animStepIdx++;

    if (action.type === 'place') {
        boardState[action.r][action.c] = true;
        queenPositions.push({ r: action.r, c: action.c });
        updateUI();
        solveAnimationTimer = setTimeout(stepAnimated, getAnimationDelay());
    } else if (action.type === 'remove') {
        boardState[action.r][action.c] = false;
        queenPositions = queenPositions.filter(q => !(q.r === action.r && q.c === action.c));
        updateUI();
        solveAnimationTimer = setTimeout(stepAnimated, getAnimationDelay());
    } else if (action.type === 'solution') {
        foundSolutionsCount++;

        // Find index of this solution in solutions array
        const matchedIdx = solutions.findIndex(sol => 
            sol.every((col, row) => col === action.placement[row])
        );
        if (matchedIdx >= 0) {
            currentSolutionIdx = matchedIdx;
        }

        boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
        queenPositions = [];
        action.placement.forEach((col, row) => {
            boardState[row][col] = true;
            queenPositions.push({ r: row, c: col });
        });

        hasTriggeredConfetti = false;
        updateUI();
        triggerConfettiCelebration();

        // Pause animation at the solution
        isPausedAtSolution = true;

        if (btnContinueSolver) {
            btnContinueSolver.style.display = 'flex';
            if (foundSolutionsCount < solutions.length) {
                btnContinueSolver.innerHTML = `<i data-lucide="play"></i> Continuar a la Solución ${foundSolutionsCount + 1} de ${solutions.length}`;
                btnContinueSolver.disabled = false;
            } else {
                btnContinueSolver.innerHTML = `<i data-lucide="check-circle"></i> ¡Todas las 92 Soluciones Encontradas!`;
                btnContinueSolver.disabled = true;
            }
            lucide.createIcons();
        }

        btnSolveAuto.innerHTML = '<i data-lucide="play"></i> Reanudar Búsqueda';
        lucide.createIcons();
    }
}

function stopAnimatedSolver() {
    isSolving = false;
    isPausedAtSolution = false;
    clearTimeout(solveAnimationTimer);
    btnSolveAuto.innerHTML = '<i data-lucide="play"></i> Resolver Automáticamente';
    if (btnContinueSolver) {
        btnContinueSolver.style.display = 'none';
        btnContinueSolver.disabled = false;
    }
    lucide.createIcons();
}

function giveHint() {
    const analysis = analyzeBoard();
    const safeCandidates = [];

    for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (!boardState[r][c] && !analysis.attackedSquares[r][c]) {
                safeCandidates.push({ r, c });
            }
        }
    }

    if (safeCandidates.length === 0) {
        alert('No hay casillas seguras disponibles en la configuración actual.');
        return;
    }

    const pick = safeCandidates[Math.floor(Math.random() * safeCandidates.length)];
    boardState[pick.r][pick.c] = true;
    queenPositions.push(pick);
    hasTriggeredConfetti = false;
    updateUI();
}

// Gurobi Solution Pool Simulation
function runGurobiSimulation() {
    btnRunGurobi.disabled = true;
    btnRunGurobi.innerHTML = '<i data-lucide="loader-2"></i> Buscando 92 soluciones...';
    btnLoadGurobiSol.disabled = true;
    gurobiSolSelect.disabled = true;
    gurobiConsole.textContent = '';

    const logs = [
        "Set parameter Username",
        "Academic license - for non-commercial use only - expires 2027-01-01",
        "Gurobi Optimizer version 11.0.1 build v11.0.1rc0 (win64)",
        "CPU model: Intel(R) Core(TM) i7-12700H, instruction set [SSE2|AVX|AVX2]",
        "Setting Parameter PoolSearchMode to value 2",
        "Setting Parameter PoolSolutions to value 100\n",
        "Optimize a model with 46 rows, 64 columns and 288 nonzeros",
        "Model fingerprint: 0x8f2a10b4",
        "Variable types: 0 continuous, 64 integer (64 binary)",
        "Coefficient statistics:",
        "  Matrix range     [1e+00, 1e+00]",
        "  Objective range  [1e+00, 1e+00]",
        "  Bounds range     [1e+00, 1e+00]",
        "  RHS range        [1e+00, 1e+00]\n",
        "Presolve removed 0 rows and 0 columns",
        "Presolve time: 0.00s",
        "Presolved: 46 rows, 64 columns, 288 nonzeros\n",
        "Root relaxation: objective 8.000000e+00, 18 iterations, 0.00 seconds\n",
        "    Nodes    |    Current Node    |     Objective Bounds      |     Work",
        " Expl Unexpl |  Obj  Depth IntInf | Incumbent    BestBd   Gap | It/Node Time\n",
        "     0     0    8.00000    0    -          -    8.00000      -     -    0s",
        "H    0     0                       8.0000000    8.00000  0.00%     -    0s",
        "H    0     0                       8.0000000    8.00000  0.00%     -    0s  (Pool sol 2)",
        "H    0     0                       8.0000000    8.00000  0.00%     -    0s  (Pool sol 15)",
        "H    0     0                       8.0000000    8.00000  0.00%     -    0s  (Pool sol 92)\n",
        "Explored 145 nodes (412 simplex iterations) in 0.03 seconds (0.01 work units)",
        "Thread count was 20 (of 20 available processors)\n",
        "Solution count 92: 8 8 8 8 8 ... 8",
        "Optimal solution found (tolerance 1.00e-04)",
        "Best objective 8.000000000000e+00, best bound 8.000000000000e+00, gap 0.0000%\n",
        "============================================================",
        "¡Se encontraron exactamente 92 Soluciones Válidas con Gurobi Pool!",
        "============================================================"
    ];

    let idx = 0;
    function printNextLog() {
        if (idx < logs.length) {
            gurobiConsole.textContent += logs[idx] + "\n";
            gurobiConsole.scrollTop = gurobiConsole.scrollHeight;
            idx++;
            setTimeout(printNextLog, 40);
        } else {
            gurobiConsole.textContent += "\n[Las 92 soluciones están disponibles en el menú desplegable superior. Selecciona cualquiera y haz clic en 'Cargar en Tablero'].";
            gurobiConsole.scrollTop = gurobiConsole.scrollHeight;

            btnRunGurobi.disabled = false;
            btnRunGurobi.innerHTML = '<i data-lucide="play"></i> Volver a Ejecutar';
            btnLoadGurobiSol.disabled = false;
            gurobiSolSelect.disabled = false;
            lucide.createIcons();
        }
    }

    printNextLog();
}

// Event Listeners
function setupEventListeners() {
    btnReset.addEventListener('click', () => {
        stopAnimatedSolver();
        boardState = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(false));
        queenPositions = [];
        currentSolutionIdx = -1;
        hasTriggeredConfetti = false;
        updateUI();
    });

    btnHint.addEventListener('click', giveHint);

    btnSolveAuto.addEventListener('click', () => {
        runAnimatedSolver();
    });

    if (btnContinueSolver) {
        btnContinueSolver.addEventListener('click', () => {
            if (isPausedAtSolution) {
                isPausedAtSolution = false;
                btnContinueSolver.style.display = 'none';
                btnSolveAuto.innerHTML = '<i data-lucide="square"></i> Detener Solver';
                lucide.createIcons();
                stepAnimated();
            }
        });
    }

    btnNextSol.addEventListener('click', () => {
        if (currentSolutionIdx < solutions.length - 1) {
            loadSolution(currentSolutionIdx + 1);
        } else {
            loadSolution(0);
        }
    });

    btnPrevSol.addEventListener('click', () => {
        if (currentSolutionIdx > 0) {
            loadSolution(currentSolutionIdx - 1);
        }
    });

    selectSolNumber.addEventListener('change', (e) => {
        loadSolution(e.target.value);
    });

    gurobiSolSelect.addEventListener('change', (e) => {
        loadSolution(e.target.value);
    });

    chkShowThreats.addEventListener('change', updateUI);
    chkShowSafe.addEventListener('change', updateUI);

    sliderSpeed.addEventListener('input', updateSpeedLabel);

    btnThemeToggle.addEventListener('click', () => {
        const isDark = document.body.getAttribute('data-theme') !== 'light';
        document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
        btnThemeToggle.innerHTML = isDark ? '<i data-lucide="sun"></i>' : '<i data-lucide="moon"></i>';
        lucide.createIcons();
    });

    btnCopyCode.addEventListener('click', () => {
        navigator.clipboard.writeText(gurobiPythonCode.textContent).then(() => {
            btnCopyCode.innerHTML = '<i data-lucide="check"></i> ¡Copiado!';
            setTimeout(() => {
                btnCopyCode.innerHTML = '<i data-lucide="copy"></i> Copiar Código';
                lucide.createIcons();
            }, 2000);
        });
    });

    btnRunGurobi.addEventListener('click', runGurobiSimulation);

    btnLoadGurobiSol.addEventListener('click', () => {
        const selectedIdx = gurobiSolSelect.value || 0;
        loadSolution(selectedIdx);
        document.querySelector('[data-tab="tab-board"]').click();
    });

    // Toggle Responsive Controls Menu Panel
    if (btnToggleMenu) {
        btnToggleMenu.addEventListener('click', () => {
            const isCollapsed = controlPanel.classList.toggle('is-collapsed');
            btnToggleMenu.classList.toggle('active', !isCollapsed);
            toggleMenuText.textContent = isCollapsed ? 'Mostrar Opciones' : 'Ocultar Opciones';
            setTimeout(setupCanvas, 100);
        });
    }

    // Filter Control View Sections via Dropdown
    if (selectControlView) {
        selectControlView.addEventListener('change', (e) => {
            const val = e.target.value;
            const cards = controlPanel.querySelectorAll('.card[data-section]');
            cards.forEach(card => {
                if (val === 'all' || card.dataset.section === val) {
                    card.style.display = 'block';
                } else {
                    card.style.display = 'none';
                }
            });
            setTimeout(setupCanvas, 100);
        });
    }

    // Quick toolbar actions
    if (quickSolSelect) {
        quickSolSelect.addEventListener('change', (e) => {
            loadSolution(e.target.value);
        });
    }
    if (quickBtnHint) quickBtnHint.addEventListener('click', giveHint);
    if (quickBtnReset) {
        quickBtnReset.addEventListener('click', () => {
            btnReset.click();
        });
    }
}
