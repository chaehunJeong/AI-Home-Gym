/**
 * AI Home-Gym Main Application Controller
 *
 * This module handles the core application logic including:
 * - DOM element management and initialization
 * - Application state management
 * - UI event handlers
 * - Main exercise loop with pose detection
 * - Voice feedback using Web Speech API
 * - Session results and sharing functionality
 * - Loading states and error handling
 */

// ============================================================================
// 1. DOM ELEMENT REFERENCES
// ============================================================================

const DOMElements = {
    // Video and canvas elements
    video: null,
    canvas: null,
    canvasCtx: null,

    // Control buttons
    startStopBtn: null,
    resetBtn: null,
    exerciseSelector: null,

    // Display elements
    repCounter: null,
    scoreDisplay: null,
    feedbackDisplay: null,
    timerDisplay: null,

    // Loading and error elements
    loadingOverlay: null,
    loadingMessage: null,
    errorModal: null,
    errorMessage: null,

    // Results/Dashboard elements
    resultsModal: null,
    totalRepsDisplay: null,
    avgScoreDisplay: null,
    timeElapsedDisplay: null,
    shareBtn: null,
    closeResultsBtn: null
};

/**
 * Initialize DOM element references
 * @returns {boolean} True if all required elements are found
 */
function initializeDOMElements() {
    // Video and canvas
    DOMElements.video = document.getElementById('video');
    DOMElements.canvas = document.getElementById('canvas');
    if (DOMElements.canvas) {
        DOMElements.canvasCtx = DOMElements.canvas.getContext('2d');
    }

    // Control buttons
    DOMElements.startStopBtn = document.getElementById('start-stop-btn');
    DOMElements.resetBtn = document.getElementById('reset-btn');
    DOMElements.exerciseSelector = document.getElementById('exercise-selector');

    // Display elements
    DOMElements.repCounter = document.getElementById('rep-counter');
    DOMElements.scoreDisplay = document.getElementById('score-display');
    DOMElements.feedbackDisplay = document.getElementById('feedback-display');
    DOMElements.timerDisplay = document.getElementById('timer-display');

    // Loading and error elements
    DOMElements.loadingOverlay = document.getElementById('loading-overlay');
    DOMElements.loadingMessage = document.getElementById('loading-message');
    DOMElements.errorModal = document.getElementById('error-modal');
    DOMElements.errorMessage = document.getElementById('error-message');

    // Results elements
    DOMElements.resultsModal = document.getElementById('results-modal');
    DOMElements.totalRepsDisplay = document.getElementById('total-reps');
    DOMElements.avgScoreDisplay = document.getElementById('avg-score');
    DOMElements.timeElapsedDisplay = document.getElementById('time-elapsed');
    DOMElements.shareBtn = document.getElementById('share-btn');
    DOMElements.closeResultsBtn = document.getElementById('close-results-btn');

    // Validate required elements
    const requiredElements = ['video', 'canvas', 'startStopBtn'];
    const missingElements = requiredElements.filter(el => !DOMElements[el]);

    if (missingElements.length > 0) {
        console.warn('Missing required DOM elements:', missingElements);
        return false;
    }

    return true;
}

// ============================================================================
// 2. APPLICATION STATE MANAGEMENT
// ============================================================================

const AppState = {
    // Exercise state
    currentExerciseType: 'squat',  // squat, pushup, lunge, plank
    isExerciseActive: false,
    isPaused: false,

    // Counters and scores
    repCount: 0,
    sessionScore: 0,
    totalScoreSum: 0,  // For calculating average
    scoreCount: 0,     // Number of score samples

    // Feedback tracking
    feedbackHistory: [],
    maxFeedbackHistory: 100,

    // Session timing
    sessionStartTime: null,
    sessionEndTime: null,
    elapsedTime: 0,

    // Animation frame
    animationFrameId: null,

    // Voice feedback state
    lastVoiceFeedbackTime: 0,
    voiceFeedbackThrottleMs: 3000,  // Minimum 3 seconds between voice feedback

    // Model loading state
    isModelLoaded: false,
    isCameraReady: false
};

/**
 * Reset application state for a new session
 */
function resetAppState() {
    AppState.repCount = 0;
    AppState.sessionScore = 0;
    AppState.totalScoreSum = 0;
    AppState.scoreCount = 0;
    AppState.feedbackHistory = [];
    AppState.sessionStartTime = null;
    AppState.sessionEndTime = null;
    AppState.elapsedTime = 0;
    AppState.isExerciseActive = false;
    AppState.isPaused = false;

    updateUIDisplays();
}

/**
 * Add feedback to history
 * @param {Object} feedback - Feedback object with message and timestamp
 */
function addFeedbackToHistory(feedback) {
    AppState.feedbackHistory.push({
        ...feedback,
        timestamp: Date.now()
    });

    // Limit history size
    if (AppState.feedbackHistory.length > AppState.maxFeedbackHistory) {
        AppState.feedbackHistory.shift();
    }
}

// ============================================================================
// 3. UI EVENT HANDLERS
// ============================================================================

/**
 * Set up all UI event listeners
 */
function setupEventListeners() {
    // Start/Stop button
    if (DOMElements.startStopBtn) {
        DOMElements.startStopBtn.addEventListener('click', handleStartStopClick);
    }

    // Reset button
    if (DOMElements.resetBtn) {
        DOMElements.resetBtn.addEventListener('click', handleResetClick);
    }

    // Exercise type selector
    if (DOMElements.exerciseSelector) {
        DOMElements.exerciseSelector.addEventListener('change', handleExerciseChange);
    }

    // Share button
    if (DOMElements.shareBtn) {
        DOMElements.shareBtn.addEventListener('click', handleShareClick);
    }

    // Close results button
    if (DOMElements.closeResultsBtn) {
        DOMElements.closeResultsBtn.addEventListener('click', hideResultsModal);
    }

    // Close error modal on click outside
    if (DOMElements.errorModal) {
        DOMElements.errorModal.addEventListener('click', (e) => {
            if (e.target === DOMElements.errorModal) {
                hideErrorModal();
            }
        });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyboardShortcuts);
}

/**
 * Handle Start/Stop button click
 */
function handleStartStopClick() {
    if (AppState.isExerciseActive) {
        stopExercise();
    } else {
        startExercise();
    }
}

/**
 * Handle Reset button click
 */
function handleResetClick() {
    // Stop current session if active
    if (AppState.isExerciseActive) {
        cancelAnimationFrame(AppState.animationFrameId);
        AppState.isExerciseActive = false;
    }

    // Reset state and UI
    resetAppState();

    // Update button text
    if (DOMElements.startStopBtn) {
        DOMElements.startStopBtn.textContent = '운동 시작';
        DOMElements.startStopBtn.classList.remove('active');
    }

    // Clear feedback display
    if (DOMElements.feedbackDisplay) {
        DOMElements.feedbackDisplay.textContent = '운동을 시작하세요';
    }

    speakFeedback('새로운 세션을 시작할 준비가 되었습니다', true);
}

/**
 * Handle exercise type change
 * @param {Event} event - Change event
 */
function handleExerciseChange(event) {
    const newExerciseType = event.target.value;

    // If exercise is active, confirm change
    if (AppState.isExerciseActive) {
        const confirmed = confirm('운동 중입니다. 운동 종류를 변경하시겠습니까?');
        if (!confirmed) {
            event.target.value = AppState.currentExerciseType;
            return;
        }
        stopExercise();
    }

    AppState.currentExerciseType = newExerciseType;
    resetAppState();

    const exerciseNames = {
        'squat': '스쿼트',
        'pushup': '푸쉬업',
        'lunge': '런지',
        'plank': '플랭크'
    };

    speakFeedback(`${exerciseNames[newExerciseType] || newExerciseType} 운동이 선택되었습니다`, true);
}

/**
 * Handle keyboard shortcuts
 * @param {KeyboardEvent} event - Keyboard event
 */
function handleKeyboardShortcuts(event) {
    // Spacebar to start/stop
    if (event.code === 'Space' && event.target.tagName !== 'INPUT') {
        event.preventDefault();
        handleStartStopClick();
    }

    // R key to reset
    if (event.code === 'KeyR' && event.target.tagName !== 'INPUT') {
        event.preventDefault();
        handleResetClick();
    }

    // Escape to close modals
    if (event.code === 'Escape') {
        hideResultsModal();
        hideErrorModal();
    }
}

// ============================================================================
// 4. MAIN EXERCISE LOOP
// ============================================================================

/**
 * Start the exercise session
 */
async function startExercise() {
    // Check if models are loaded
    if (!AppState.isModelLoaded) {
        showError('포즈 감지 모델이 아직 로딩 중입니다. 잠시 후 다시 시도해주세요.');
        return;
    }

    // Check camera
    if (!AppState.isCameraReady) {
        showError('카메라가 준비되지 않았습니다. 카메라 권한을 확인해주세요.');
        return;
    }

    // Update state
    AppState.isExerciseActive = true;
    AppState.isPaused = false;
    AppState.sessionStartTime = Date.now();

    // Update UI
    if (DOMElements.startStopBtn) {
        DOMElements.startStopBtn.textContent = '운동 중지';
        DOMElements.startStopBtn.classList.add('active');
    }

    // Announce start
    const exerciseNames = {
        'squat': '스쿼트',
        'pushup': '푸쉬업',
        'lunge': '런지',
        'plank': '플랭크'
    };
    speakFeedback(`${exerciseNames[AppState.currentExerciseType]} 운동을 시작합니다`, true);

    // Start the exercise loop
    exerciseLoop();
}

/**
 * Stop the exercise session
 */
function stopExercise() {
    // Stop the loop
    if (AppState.animationFrameId) {
        cancelAnimationFrame(AppState.animationFrameId);
        AppState.animationFrameId = null;
    }

    // Update state
    AppState.isExerciseActive = false;
    AppState.sessionEndTime = Date.now();

    // Update UI
    if (DOMElements.startStopBtn) {
        DOMElements.startStopBtn.textContent = '운동 시작';
        DOMElements.startStopBtn.classList.remove('active');
    }

    // Calculate final stats and show results
    showResultsModal();

    // Announce completion
    speakFeedback('운동이 종료되었습니다. 수고하셨습니다!', true);
}

/**
 * Main exercise loop using requestAnimationFrame
 */
async function exerciseLoop() {
    if (!AppState.isExerciseActive) return;

    try {
        // 1. Get pose from poseDetection module
        const pose = await getPoseFromDetector();

        if (pose) {
            // 2. Draw pose on canvas
            drawPose(pose);

            // 3. Analyze pose with exerciseAnalysis module
            const analysis = analyzePose(pose, AppState.currentExerciseType);

            if (analysis) {
                // 4. Process analysis results
                processAnalysisResults(analysis);
            }
        }

        // 5. Update timer
        updateTimer();

    } catch (error) {
        console.error('Exercise loop error:', error);
    }

    // Continue the loop
    AppState.animationFrameId = requestAnimationFrame(exerciseLoop);
}

/**
 * Get pose data from pose detection module
 * @returns {Object|null} Pose data or null if not available
 */
async function getPoseFromDetector() {
    // Check if poseDetection module is available
    if (typeof window.poseDetection !== 'undefined' &&
        typeof window.poseDetection.detectPose === 'function') {
        return await window.poseDetection.detectPose(DOMElements.video);
    }

    // Fallback: return null if module not loaded
    console.warn('Pose detection module not available');
    return null;
}

/**
 * Analyze pose using exercise analysis module
 * @param {Object} pose - Detected pose data
 * @param {string} exerciseType - Type of exercise
 * @returns {Object|null} Analysis results or null
 */
function analyzePose(pose, exerciseType) {
    // Check if exerciseAnalysis module is available
    if (typeof window.exerciseAnalysis !== 'undefined' &&
        typeof window.exerciseAnalysis.analyze === 'function') {
        return window.exerciseAnalysis.analyze(pose, exerciseType);
    }

    // Fallback: return mock analysis for testing
    console.warn('Exercise analysis module not available, using mock data');
    return {
        isRepComplete: Math.random() < 0.02,  // Occasionally trigger rep
        score: 70 + Math.random() * 30,
        feedback: null
    };
}

/**
 * Draw pose on canvas
 * @param {Object} pose - Pose data to draw
 */
function drawPose(pose) {
    if (!DOMElements.canvas || !DOMElements.canvasCtx) return;

    const ctx = DOMElements.canvasCtx;
    const canvas = DOMElements.canvas;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw video frame
    if (DOMElements.video) {
        ctx.drawImage(DOMElements.video, 0, 0, canvas.width, canvas.height);
    }

    // Check if poseDetection has a draw function
    if (typeof window.poseDetection !== 'undefined' &&
        typeof window.poseDetection.drawPose === 'function') {
        window.poseDetection.drawPose(ctx, pose);
    }
}

/**
 * Process analysis results and update UI
 * @param {Object} analysis - Analysis results from exerciseAnalysis module
 */
function processAnalysisResults(analysis) {
    // Update rep count if rep is complete
    if (analysis.isRepComplete) {
        AppState.repCount++;
        updateRepCounter();

        // Announce milestone reps
        if (AppState.repCount % 10 === 0) {
            speakFeedback(`좋아요! ${AppState.repCount}회 완료`, true);
        } else if (AppState.repCount % 5 === 0) {
            speakFeedback(`${AppState.repCount}회`);
        }
    }

    // Update score
    if (typeof analysis.score === 'number') {
        updateScore(analysis.score);
    }

    // Process feedback
    if (analysis.feedback) {
        displayFeedback(analysis.feedback);
        addFeedbackToHistory(analysis.feedback);

        // Voice feedback for posture corrections (throttled)
        if (analysis.feedback.type === 'correction') {
            speakFeedback(analysis.feedback.message);
        }
    }
}

/**
 * Update timer display
 */
function updateTimer() {
    if (!AppState.sessionStartTime) return;

    AppState.elapsedTime = Date.now() - AppState.sessionStartTime;

    if (DOMElements.timerDisplay) {
        DOMElements.timerDisplay.textContent = formatTime(AppState.elapsedTime);
    }
}

/**
 * Format milliseconds to MM:SS format
 * @param {number} ms - Milliseconds
 * @returns {string} Formatted time string
 */
function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// ============================================================================
// 5. WEB SPEECH API INTEGRATION
// ============================================================================

// Speech synthesis instance
let speechSynthesis = null;
let speechVoice = null;

/**
 * Initialize Web Speech API
 */
function initializeSpeechSynthesis() {
    if ('speechSynthesis' in window) {
        speechSynthesis = window.speechSynthesis;

        // Load voices
        const loadVoices = () => {
            const voices = speechSynthesis.getVoices();
            // Try to find a Korean voice
            speechVoice = voices.find(voice => voice.lang.startsWith('ko')) ||
                          voices.find(voice => voice.lang === 'ko-KR') ||
                          voices[0];
        };

        // Voices may not be loaded immediately
        if (speechSynthesis.getVoices().length > 0) {
            loadVoices();
        } else {
            speechSynthesis.addEventListener('voiceschanged', loadVoices);
        }
    } else {
        console.warn('Web Speech API not supported in this browser');
    }
}

/**
 * Speak feedback using Web Speech API
 * @param {string} message - Message to speak
 * @param {boolean} force - Force speak even if throttled
 */
function speakFeedback(message, force = false) {
    if (!speechSynthesis) return;

    const now = Date.now();

    // Throttle voice feedback unless forced
    if (!force && (now - AppState.lastVoiceFeedbackTime) < AppState.voiceFeedbackThrottleMs) {
        return;
    }

    AppState.lastVoiceFeedbackTime = now;

    // Cancel any ongoing speech
    speechSynthesis.cancel();

    // Create utterance
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.voice = speechVoice;
    utterance.lang = 'ko-KR';
    utterance.rate = 1.1;  // Slightly faster
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    // Speak
    speechSynthesis.speak(utterance);
}

// Korean feedback messages for different corrections
const KoreanFeedbackMessages = {
    squat: {
        kneesForward: '무릎이 앞으로 나갔어요',
        backNotStraight: '허리를 더 펴세요',
        notDeepEnough: '더 깊이 앉으세요',
        kneesInward: '무릎이 안쪽으로 모이고 있어요',
        goodForm: '자세가 좋아요!'
    },
    pushup: {
        hipsUp: '엉덩이를 낮추세요',
        hipsDown: '엉덩이를 올리세요',
        elbowsWide: '팔꿈치를 몸에 더 붙이세요',
        notLowEnough: '더 낮게 내려가세요',
        goodForm: '자세가 좋아요!'
    },
    lunge: {
        kneePastToe: '앞 무릎이 발끝을 넘어갔어요',
        backKneeNotBent: '뒷무릎을 더 구부리세요',
        torsoLeaning: '상체를 세워주세요',
        goodForm: '자세가 좋아요!'
    },
    plank: {
        hipsUp: '엉덩이를 낮추세요',
        hipsDown: '엉덩이를 올리세요',
        headDown: '머리를 들어주세요',
        goodForm: '잘 버티고 있어요!'
    }
};

// ============================================================================
// 6. UI UPDATE FUNCTIONS
// ============================================================================

/**
 * Update all UI displays
 */
function updateUIDisplays() {
    updateRepCounter();
    updateScoreDisplay();
    updateTimer();
}

/**
 * Update rep counter display
 */
function updateRepCounter() {
    if (DOMElements.repCounter) {
        DOMElements.repCounter.textContent = AppState.repCount;
    }
}

/**
 * Update score with new value
 * @param {number} score - New score value (0-100)
 */
function updateScore(score) {
    AppState.totalScoreSum += score;
    AppState.scoreCount++;
    AppState.sessionScore = Math.round(AppState.totalScoreSum / AppState.scoreCount);

    updateScoreDisplay();
}

/**
 * Update score display
 */
function updateScoreDisplay() {
    if (DOMElements.scoreDisplay) {
        DOMElements.scoreDisplay.textContent = `${AppState.sessionScore}점`;

        // Color coding based on score
        DOMElements.scoreDisplay.classList.remove('score-low', 'score-medium', 'score-high');
        if (AppState.sessionScore >= 80) {
            DOMElements.scoreDisplay.classList.add('score-high');
        } else if (AppState.sessionScore >= 60) {
            DOMElements.scoreDisplay.classList.add('score-medium');
        } else {
            DOMElements.scoreDisplay.classList.add('score-low');
        }
    }
}

/**
 * Display feedback message
 * @param {Object} feedback - Feedback object with message and type
 */
function displayFeedback(feedback) {
    if (!DOMElements.feedbackDisplay) return;

    DOMElements.feedbackDisplay.textContent = feedback.message;

    // Style based on feedback type
    DOMElements.feedbackDisplay.classList.remove('feedback-correction', 'feedback-positive', 'feedback-neutral');

    switch (feedback.type) {
        case 'correction':
            DOMElements.feedbackDisplay.classList.add('feedback-correction');
            break;
        case 'positive':
            DOMElements.feedbackDisplay.classList.add('feedback-positive');
            break;
        default:
            DOMElements.feedbackDisplay.classList.add('feedback-neutral');
    }
}

// ============================================================================
// 7. RESULTS/DASHBOARD
// ============================================================================

/**
 * Show results modal with session summary
 */
function showResultsModal() {
    if (!DOMElements.resultsModal) {
        // Create modal if it doesn't exist
        createResultsModal();
    }

    // Calculate statistics
    const totalTime = AppState.sessionEndTime - AppState.sessionStartTime;
    const avgScore = AppState.scoreCount > 0 ?
        Math.round(AppState.totalScoreSum / AppState.scoreCount) : 0;

    // Update displays
    if (DOMElements.totalRepsDisplay) {
        DOMElements.totalRepsDisplay.textContent = AppState.repCount;
    }
    if (DOMElements.avgScoreDisplay) {
        DOMElements.avgScoreDisplay.textContent = `${avgScore}점`;
    }
    if (DOMElements.timeElapsedDisplay) {
        DOMElements.timeElapsedDisplay.textContent = formatTime(totalTime);
    }

    // Show modal
    if (DOMElements.resultsModal) {
        DOMElements.resultsModal.classList.add('visible');
        DOMElements.resultsModal.style.display = 'flex';
    }
}

/**
 * Hide results modal
 */
function hideResultsModal() {
    if (DOMElements.resultsModal) {
        DOMElements.resultsModal.classList.remove('visible');
        DOMElements.resultsModal.style.display = 'none';
    }
}

/**
 * Create results modal dynamically if not in HTML
 */
function createResultsModal() {
    const modal = document.createElement('div');
    modal.id = 'results-modal';
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content results-content">
            <h2>운동 결과</h2>
            <div class="results-stats">
                <div class="stat-item">
                    <span class="stat-label">총 횟수</span>
                    <span id="total-reps" class="stat-value">0</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">평균 점수</span>
                    <span id="avg-score" class="stat-value">0점</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label">운동 시간</span>
                    <span id="time-elapsed" class="stat-value">00:00</span>
                </div>
            </div>
            <div class="results-actions">
                <button id="share-btn" class="btn btn-primary">결과 공유하기</button>
                <button id="close-results-btn" class="btn btn-secondary">닫기</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Update references
    DOMElements.resultsModal = modal;
    DOMElements.totalRepsDisplay = document.getElementById('total-reps');
    DOMElements.avgScoreDisplay = document.getElementById('avg-score');
    DOMElements.timeElapsedDisplay = document.getElementById('time-elapsed');
    DOMElements.shareBtn = document.getElementById('share-btn');
    DOMElements.closeResultsBtn = document.getElementById('close-results-btn');

    // Add event listeners
    DOMElements.shareBtn.addEventListener('click', handleShareClick);
    DOMElements.closeResultsBtn.addEventListener('click', hideResultsModal);
}

/**
 * Handle share button click
 */
async function handleShareClick() {
    const exerciseNames = {
        'squat': '스쿼트',
        'pushup': '푸쉬업',
        'lunge': '런지',
        'plank': '플랭크'
    };

    const totalTime = AppState.sessionEndTime - AppState.sessionStartTime;
    const avgScore = AppState.scoreCount > 0 ?
        Math.round(AppState.totalScoreSum / AppState.scoreCount) : 0;

    const shareText = `AI 홈짐 운동 결과
운동: ${exerciseNames[AppState.currentExerciseType]}
횟수: ${AppState.repCount}회
평균 점수: ${avgScore}점
운동 시간: ${formatTime(totalTime)}

#AI홈짐 #홈트레이닝 #운동기록`;

    // Try Web Share API first
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'AI 홈짐 운동 결과',
                text: shareText
            });
            return;
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.warn('Share failed, falling back to clipboard:', error);
            }
        }
    }

    // Fallback: Copy to clipboard
    try {
        await navigator.clipboard.writeText(shareText);
        showNotification('결과가 클립보드에 복사되었습니다!');
    } catch (error) {
        console.error('Clipboard copy failed:', error);
        showNotification('공유에 실패했습니다. 다시 시도해주세요.');
    }
}

/**
 * Show a temporary notification
 * @param {string} message - Notification message
 */
function showNotification(message) {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    document.body.appendChild(notification);

    // Animate in
    setTimeout(() => notification.classList.add('visible'), 10);

    // Remove after delay
    setTimeout(() => {
        notification.classList.remove('visible');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ============================================================================
// 8. LOADING STATES AND ERROR HANDLING
// ============================================================================

/**
 * Show loading overlay
 * @param {string} message - Loading message to display
 */
function showLoading(message = '로딩 중...') {
    if (DOMElements.loadingOverlay) {
        DOMElements.loadingOverlay.style.display = 'flex';
        DOMElements.loadingOverlay.classList.add('visible');
    }

    if (DOMElements.loadingMessage) {
        DOMElements.loadingMessage.textContent = message;
    }
}

/**
 * Hide loading overlay
 */
function hideLoading() {
    if (DOMElements.loadingOverlay) {
        DOMElements.loadingOverlay.classList.remove('visible');
        setTimeout(() => {
            DOMElements.loadingOverlay.style.display = 'none';
        }, 300);
    }
}

/**
 * Update loading message
 * @param {string} message - New loading message
 */
function updateLoadingMessage(message) {
    if (DOMElements.loadingMessage) {
        DOMElements.loadingMessage.textContent = message;
    }
}

/**
 * Show error modal
 * @param {string} message - Error message to display
 */
function showError(message) {
    if (!DOMElements.errorModal) {
        createErrorModal();
    }

    if (DOMElements.errorMessage) {
        DOMElements.errorMessage.textContent = message;
    }

    if (DOMElements.errorModal) {
        DOMElements.errorModal.style.display = 'flex';
        DOMElements.errorModal.classList.add('visible');
    }
}

/**
 * Hide error modal
 */
function hideErrorModal() {
    if (DOMElements.errorModal) {
        DOMElements.errorModal.classList.remove('visible');
        setTimeout(() => {
            DOMElements.errorModal.style.display = 'none';
        }, 300);
    }
}

/**
 * Create error modal dynamically if not in HTML
 */
function createErrorModal() {
    const modal = document.createElement('div');
    modal.id = 'error-modal';
    modal.className = 'modal error-modal';
    modal.innerHTML = `
        <div class="modal-content error-content">
            <h2>오류 발생</h2>
            <p id="error-message">알 수 없는 오류가 발생했습니다.</p>
            <button onclick="hideErrorModal()" class="btn btn-primary">확인</button>
        </div>
    `;

    document.body.appendChild(modal);

    DOMElements.errorModal = modal;
    DOMElements.errorMessage = document.getElementById('error-message');
}

/**
 * Handle camera permission errors
 * @param {Error} error - The error object
 */
function handleCameraError(error) {
    let message = '카메라에 접근할 수 없습니다.';

    if (error.name === 'NotAllowedError') {
        message = '카메라 권한이 거부되었습니다. 브라우저 설정에서 카메라 권한을 허용해주세요.';
    } else if (error.name === 'NotFoundError') {
        message = '카메라를 찾을 수 없습니다. 카메라가 연결되어 있는지 확인해주세요.';
    } else if (error.name === 'NotReadableError') {
        message = '카메라가 다른 애플리케이션에서 사용 중입니다. 다른 앱을 종료하고 다시 시도해주세요.';
    } else if (error.name === 'OverconstrainedError') {
        message = '요청된 카메라 설정을 지원하지 않습니다.';
    }

    showError(message);
    hideLoading();

    // Graceful degradation: disable exercise functionality
    if (DOMElements.startStopBtn) {
        DOMElements.startStopBtn.disabled = true;
        DOMElements.startStopBtn.textContent = '카메라 필요';
    }
}

/**
 * Handle model loading errors
 * @param {Error} error - The error object
 */
function handleModelError(error) {
    console.error('Model loading error:', error);
    showError('포즈 감지 모델을 불러오는데 실패했습니다. 페이지를 새로고침해주세요.');
    hideLoading();
}

// ============================================================================
// 9. INITIALIZATION
// ============================================================================

/**
 * Initialize camera stream
 */
async function initializeCamera() {
    showLoading('카메라 연결 중...');

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 640 },
                height: { ideal: 480 },
                facingMode: 'user'
            },
            audio: false
        });

        if (DOMElements.video) {
            DOMElements.video.srcObject = stream;
            await DOMElements.video.play();

            // Set canvas dimensions to match video
            if (DOMElements.canvas) {
                DOMElements.canvas.width = DOMElements.video.videoWidth || 640;
                DOMElements.canvas.height = DOMElements.video.videoHeight || 480;
            }
        }

        AppState.isCameraReady = true;
        updateLoadingMessage('카메라 준비 완료');

        return true;
    } catch (error) {
        handleCameraError(error);
        return false;
    }
}

/**
 * Initialize pose detection model
 */
async function initializePoseDetection() {
    updateLoadingMessage('포즈 감지 모델 로딩 중...');

    try {
        // Check if poseDetection module is available
        if (typeof window.poseDetection !== 'undefined' &&
            typeof window.poseDetection.initialize === 'function') {
            await window.poseDetection.initialize();
        } else {
            console.warn('Pose detection module not found. Running in demo mode.');
        }

        AppState.isModelLoaded = true;
        updateLoadingMessage('모델 로딩 완료');

        return true;
    } catch (error) {
        handleModelError(error);
        return false;
    }
}

/**
 * Main initialization function
 */
async function initializeApp() {
    console.log('AI Home-Gym Application Initializing...');

    // 1. Initialize DOM elements
    if (!initializeDOMElements()) {
        console.error('Failed to initialize DOM elements');
        // Create minimal UI for error display
        createErrorModal();
        showError('필수 UI 요소를 찾을 수 없습니다. 페이지를 새로고침해주세요.');
        return;
    }

    // 2. Set up event listeners
    setupEventListeners();

    // 3. Initialize speech synthesis
    initializeSpeechSynthesis();

    // 4. Show loading overlay
    showLoading('애플리케이션 초기화 중...');

    // 5. Initialize camera
    const cameraReady = await initializeCamera();
    if (!cameraReady) {
        return;  // Error handling already done in initializeCamera
    }

    // 6. Initialize pose detection model
    const modelReady = await initializePoseDetection();
    if (!modelReady) {
        return;  // Error handling already done in initializePoseDetection
    }

    // 7. Hide loading overlay
    hideLoading();

    // 8. Set initial UI state
    if (DOMElements.feedbackDisplay) {
        DOMElements.feedbackDisplay.textContent = '운동을 시작하세요';
    }

    // 9. Announce readiness
    speakFeedback('AI 홈짐이 준비되었습니다. 운동을 시작해주세요.', true);

    console.log('AI Home-Gym Application Initialized Successfully');
}

// ============================================================================
// 10. APP ENTRY POINT
// ============================================================================

// Initialize app on DOMContentLoaded
document.addEventListener('DOMContentLoaded', initializeApp);

// Export functions for external access (e.g., from other modules or testing)
window.AIHomeGym = {
    // State
    getState: () => ({ ...AppState }),

    // Controls
    start: startExercise,
    stop: stopExercise,
    reset: handleResetClick,

    // UI
    showLoading,
    hideLoading,
    showError,
    hideErrorModal,
    showResultsModal,
    hideResultsModal,

    // Voice
    speak: speakFeedback,

    // Feedback messages
    feedbackMessages: KoreanFeedbackMessages,

    // Re-initialize (useful for testing)
    reinitialize: initializeApp
};
