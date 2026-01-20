/**
 * AI Home-Gym Exercise Analysis Module
 *
 * 이 모듈은 운동 자세 분석을 위한 핵심 기능을 제공합니다.
 * - 관절 각도 계산
 * - 스쿼트, 런지, 푸시업 분석
 * - 자세 점수 산출
 * - 피드백 생성
 *
 * @module exerciseAnalysis
 * @version 1.0.0
 */

// ============================================================================
// 상수 정의 (Constants)
// ============================================================================

/**
 * 스쿼트 관련 상수
 */
export const SQUAT_CONSTANTS = {
    // 무릎 각도 범위 (hip-knee-ankle)
    KNEE_ANGLE_MIN: 70,        // 최소 무릎 각도 (깊은 스쿼트)
    KNEE_ANGLE_MAX: 100,       // 최대 무릎 각도 (적절한 깊이)
    KNEE_ANGLE_STANDING: 160,  // 서 있을 때 무릎 각도

    // 엉덩이 각도 범위 (shoulder-hip-knee)
    HIP_ANGLE_MIN: 70,         // 최소 엉덩이 각도
    HIP_ANGLE_MAX: 100,        // 최대 엉덩이 각도
    HIP_ANGLE_STANDING: 160,   // 서 있을 때 엉덩이 각도

    // 단계 감지 임계값
    GOING_DOWN_THRESHOLD: 140, // 내려가는 중으로 인식되는 각도
    BOTTOM_THRESHOLD: 110,     // 바닥 위치로 인식되는 각도
    STANDING_THRESHOLD: 155,   // 서 있는 것으로 인식되는 각도
};

/**
 * 런지 관련 상수
 */
export const LUNGE_CONSTANTS = {
    // 앞 무릎 각도 범위
    FRONT_KNEE_ANGLE_MIN: 80,
    FRONT_KNEE_ANGLE_MAX: 100,

    // 뒷 무릎 각도 범위
    BACK_KNEE_ANGLE_MIN: 80,
    BACK_KNEE_ANGLE_MAX: 100,

    // 상체 직립 허용 오차 (도)
    TORSO_UPRIGHT_TOLERANCE: 15,

    // 단계 감지 임계값
    STANDING_THRESHOLD: 150,
    BOTTOM_THRESHOLD: 110,
};

/**
 * 푸시업 관련 상수
 */
export const PUSHUP_CONSTANTS = {
    // 팔꿈치 각도 범위
    ELBOW_ANGLE_MIN: 70,       // 최소 팔꿈치 각도 (바닥 위치)
    ELBOW_ANGLE_MAX: 90,       // 적절한 팔꿈치 각도
    ELBOW_ANGLE_UP: 160,       // 위 위치 팔꿈치 각도

    // 몸 정렬 허용 오차 (도)
    BODY_ALIGNMENT_TOLERANCE: 15,

    // 단계 감지 임계값
    UP_THRESHOLD: 150,
    DOWN_THRESHOLD: 100,
};

/**
 * 자세 점수 관련 상수
 */
export const SCORING_CONSTANTS = {
    // 점수 가중치
    ANGLE_WEIGHT: 0.4,         // 각도 정확도 가중치
    STABILITY_WEIGHT: 0.3,     // 안정성 가중치
    ROM_WEIGHT: 0.3,           // 가동 범위 가중치

    // 최소/최대 점수
    MIN_SCORE: 0,
    MAX_SCORE: 100,

    // 점수 등급 임계값
    EXCELLENT_THRESHOLD: 90,
    GOOD_THRESHOLD: 70,
    FAIR_THRESHOLD: 50,
};

/**
 * 운동 단계 상태
 */
export const EXERCISE_PHASES = {
    STANDING: 'standing',
    GOING_DOWN: 'going_down',
    BOTTOM: 'bottom',
    COMING_UP: 'coming_up',
};

/**
 * 피드백 심각도 레벨
 */
export const FEEDBACK_SEVERITY = {
    INFO: 'info',
    WARNING: 'warning',
    ERROR: 'error',
};

// ============================================================================
// 유틸리티 함수 (Utility Functions)
// ============================================================================

/**
 * 라디안을 도(degree)로 변환
 * @param {number} radians - 라디안 값
 * @returns {number} 도 값
 */
export function radiansToDegrees(radians) {
    return radians * (180 / Math.PI);
}

/**
 * 도(degree)를 라디안으로 변환
 * @param {number} degrees - 도 값
 * @returns {number} 라디안 값
 */
export function degreesToRadians(degrees) {
    return degrees * (Math.PI / 180);
}

/**
 * 세 점 사이의 각도를 계산 (관절 각도)
 *
 * 이 함수는 atan2를 사용하여 정확한 각도를 계산합니다.
 * 점 A와 C를 연결하는 선분들이 점 B에서 만나는 각도를 계산합니다.
 *
 * @param {Object} pointA - 첫 번째 점 {x: number, y: number}
 * @param {Object} pointB - 중심점 (관절) {x: number, y: number}
 * @param {Object} pointC - 세 번째 점 {x: number, y: number}
 * @returns {number} 각도 (도 단위, 0-180)
 *
 * @example
 * // 무릎 각도 계산 (엉덩이-무릎-발목)
 * const kneeAngle = calculateAngle(hip, knee, ankle);
 */
export function calculateAngle(pointA, pointB, pointC) {
    // 유효성 검사
    if (!pointA || !pointB || !pointC) {
        console.warn('calculateAngle: 유효하지 않은 점이 전달되었습니다.');
        return null;
    }

    // 벡터 BA와 BC 계산
    const vectorBA = {
        x: pointA.x - pointB.x,
        y: pointA.y - pointB.y
    };

    const vectorBC = {
        x: pointC.x - pointB.x,
        y: pointC.y - pointB.y
    };

    // atan2를 사용하여 각 벡터의 각도 계산
    const angleBA = Math.atan2(vectorBA.y, vectorBA.x);
    const angleBC = Math.atan2(vectorBC.y, vectorBC.x);

    // 두 각도의 차이 계산
    let angle = angleBA - angleBC;

    // 각도를 0-180 범위로 정규화
    angle = Math.abs(radiansToDegrees(angle));

    // 180도를 초과하면 360에서 빼기
    if (angle > 180) {
        angle = 360 - angle;
    }

    return angle;
}

/**
 * 두 점 사이의 거리 계산
 * @param {Object} pointA - 첫 번째 점 {x: number, y: number}
 * @param {Object} pointB - 두 번째 점 {x: number, y: number}
 * @returns {number} 거리
 */
export function calculateDistance(pointA, pointB) {
    if (!pointA || !pointB) {
        return null;
    }

    const dx = pointB.x - pointA.x;
    const dy = pointB.y - pointA.y;

    return Math.sqrt(dx * dx + dy * dy);
}

/**
 * 값이 특정 범위 내에 있는지 확인
 * @param {number} value - 확인할 값
 * @param {number} min - 최소값
 * @param {number} max - 최대값
 * @returns {boolean} 범위 내 여부
 */
export function isInRange(value, min, max) {
    return value >= min && value <= max;
}

/**
 * 수직선과의 각도 계산 (상체 직립도 확인용)
 * @param {Object} topPoint - 상단 점 (예: 어깨)
 * @param {Object} bottomPoint - 하단 점 (예: 엉덩이)
 * @returns {number} 수직선과의 각도 (도 단위)
 */
export function calculateVerticalAngle(topPoint, bottomPoint) {
    if (!topPoint || !bottomPoint) {
        return null;
    }

    const dx = bottomPoint.x - topPoint.x;
    const dy = bottomPoint.y - topPoint.y;

    // 수직선(아래 방향)과의 각도 계산
    const angle = Math.abs(radiansToDegrees(Math.atan2(dx, dy)));

    return angle;
}

// ============================================================================
// 스쿼트 분석 (Squat Analysis)
// ============================================================================

/**
 * 스쿼트 분석기 클래스
 * 스쿼트 자세를 분석하고 피드백을 제공합니다.
 */
export class SquatAnalyzer {
    constructor() {
        // 현재 단계
        this.currentPhase = EXERCISE_PHASES.STANDING;
        // 이전 단계
        this.previousPhase = EXERCISE_PHASES.STANDING;
        // 반복 횟수
        this.repCount = 0;
        // 세션 점수 기록
        this.sessionScores = [];
        // 최저 무릎 각도 (현재 반복에서)
        this.lowestKneeAngle = 180;
        // 안정성 측정을 위한 이전 각도 기록
        this.angleHistory = [];
        // 히스토리 최대 길이
        this.maxHistoryLength = 10;
    }

    /**
     * 스쿼트 자세 분석
     * @param {Object} landmarks - 포즈 랜드마크 객체
     * @returns {Object} 분석 결과
     */
    analyze(landmarks) {
        // 필요한 랜드마크 추출
        const { shoulder, hip, knee, ankle } = this.extractLandmarks(landmarks);

        if (!shoulder || !hip || !knee || !ankle) {
            return {
                success: false,
                message: '필요한 관절점을 감지할 수 없습니다.',
                feedback: []
            };
        }

        // 각도 계산
        const kneeAngle = calculateAngle(hip, knee, ankle);
        const hipAngle = calculateAngle(shoulder, hip, knee);

        // 히스토리 업데이트
        this.updateAngleHistory({ kneeAngle, hipAngle });

        // 단계 감지
        this.detectPhase(kneeAngle);

        // 반복 횟수 업데이트
        this.updateRepCount();

        // 피드백 생성
        const feedback = this.generateFeedback(kneeAngle, hipAngle, knee, ankle);

        // 점수 계산
        const score = this.calculateScore(kneeAngle, hipAngle);

        return {
            success: true,
            kneeAngle: Math.round(kneeAngle),
            hipAngle: Math.round(hipAngle),
            phase: this.currentPhase,
            repCount: this.repCount,
            score: score,
            feedback: feedback,
            isGoodForm: this.isGoodForm(kneeAngle, hipAngle)
        };
    }

    /**
     * 랜드마크에서 필요한 점 추출
     * MediaPipe Pose 랜드마크 인덱스 기준
     * @param {Object} landmarks - 포즈 랜드마크
     * @returns {Object} 추출된 점들
     */
    extractLandmarks(landmarks) {
        // MediaPipe Pose 랜드마크 인덱스
        // 오른쪽 기준 (왼쪽도 동일하게 처리 가능)
        const LANDMARK_INDICES = {
            RIGHT_SHOULDER: 12,
            RIGHT_HIP: 24,
            RIGHT_KNEE: 26,
            RIGHT_ANKLE: 28,
            LEFT_SHOULDER: 11,
            LEFT_HIP: 23,
            LEFT_KNEE: 25,
            LEFT_ANKLE: 27
        };

        try {
            // 배열 형태로 전달된 경우
            if (Array.isArray(landmarks)) {
                return {
                    shoulder: landmarks[LANDMARK_INDICES.RIGHT_SHOULDER],
                    hip: landmarks[LANDMARK_INDICES.RIGHT_HIP],
                    knee: landmarks[LANDMARK_INDICES.RIGHT_KNEE],
                    ankle: landmarks[LANDMARK_INDICES.RIGHT_ANKLE]
                };
            }

            // 객체 형태로 전달된 경우
            return {
                shoulder: landmarks.rightShoulder || landmarks.shoulder,
                hip: landmarks.rightHip || landmarks.hip,
                knee: landmarks.rightKnee || landmarks.knee,
                ankle: landmarks.rightAnkle || landmarks.ankle
            };
        } catch (error) {
            console.error('랜드마크 추출 오류:', error);
            return { shoulder: null, hip: null, knee: null, ankle: null };
        }
    }

    /**
     * 운동 단계 감지
     * @param {number} kneeAngle - 무릎 각도
     */
    detectPhase(kneeAngle) {
        this.previousPhase = this.currentPhase;

        if (kneeAngle >= SQUAT_CONSTANTS.STANDING_THRESHOLD) {
            this.currentPhase = EXERCISE_PHASES.STANDING;
            // 새로운 반복 시작 시 최저 각도 초기화
            if (this.previousPhase === EXERCISE_PHASES.COMING_UP) {
                this.lowestKneeAngle = 180;
            }
        } else if (kneeAngle >= SQUAT_CONSTANTS.BOTTOM_THRESHOLD &&
                   kneeAngle < SQUAT_CONSTANTS.GOING_DOWN_THRESHOLD) {
            // 이전 상태에 따라 내려가는 중인지 올라오는 중인지 판단
            if (this.previousPhase === EXERCISE_PHASES.STANDING ||
                this.previousPhase === EXERCISE_PHASES.GOING_DOWN) {
                this.currentPhase = EXERCISE_PHASES.GOING_DOWN;
            } else {
                this.currentPhase = EXERCISE_PHASES.COMING_UP;
            }
        } else if (kneeAngle < SQUAT_CONSTANTS.BOTTOM_THRESHOLD) {
            this.currentPhase = EXERCISE_PHASES.BOTTOM;
            // 최저 각도 기록
            if (kneeAngle < this.lowestKneeAngle) {
                this.lowestKneeAngle = kneeAngle;
            }
        }
    }

    /**
     * 반복 횟수 업데이트
     */
    updateRepCount() {
        // 바닥 -> 올라오는 중 -> 서 있음 순서로 전환되면 1회 완료
        if (this.previousPhase === EXERCISE_PHASES.COMING_UP &&
            this.currentPhase === EXERCISE_PHASES.STANDING) {
            this.repCount++;
        }
    }

    /**
     * 각도 히스토리 업데이트 (안정성 계산용)
     * @param {Object} angles - 현재 각도들
     */
    updateAngleHistory(angles) {
        this.angleHistory.push(angles);

        if (this.angleHistory.length > this.maxHistoryLength) {
            this.angleHistory.shift();
        }
    }

    /**
     * 올바른 자세인지 확인
     * @param {number} kneeAngle - 무릎 각도
     * @param {number} hipAngle - 엉덩이 각도
     * @returns {boolean} 올바른 자세 여부
     */
    isGoodForm(kneeAngle, hipAngle) {
        // 바닥 위치에서만 자세 평가
        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            return true;
        }

        const isKneeGood = isInRange(
            kneeAngle,
            SQUAT_CONSTANTS.KNEE_ANGLE_MIN,
            SQUAT_CONSTANTS.KNEE_ANGLE_MAX
        );

        const isHipGood = isInRange(
            hipAngle,
            SQUAT_CONSTANTS.HIP_ANGLE_MIN,
            SQUAT_CONSTANTS.HIP_ANGLE_MAX
        );

        return isKneeGood && isHipGood;
    }

    /**
     * 피드백 생성
     * @param {number} kneeAngle - 무릎 각도
     * @param {number} hipAngle - 엉덩이 각도
     * @param {Object} knee - 무릎 좌표
     * @param {Object} ankle - 발목 좌표
     * @returns {Array} 피드백 배열
     */
    generateFeedback(kneeAngle, hipAngle, knee, ankle) {
        const feedback = [];

        // 바닥 위치에서만 주요 피드백 제공
        if (this.currentPhase === EXERCISE_PHASES.BOTTOM ||
            this.currentPhase === EXERCISE_PHASES.GOING_DOWN) {

            // 무릎이 발끝보다 너무 앞으로 나가는지 확인
            if (knee && ankle && knee.x > ankle.x + 50) {
                feedback.push({
                    message: '무릎이 너무 앞으로 나갔습니다. 무릎이 발끝을 넘지 않도록 주의하세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '엉덩이를 뒤로 더 빼면서 내려가세요.'
                });
            }

            // 깊이 확인
            if (kneeAngle > SQUAT_CONSTANTS.KNEE_ANGLE_MAX) {
                feedback.push({
                    message: '더 깊이 앉으세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '허벅지가 바닥과 평행이 될 때까지 내려가세요.'
                });
            }

            // 엉덩이 각도 확인 (허리 굽힘)
            if (hipAngle < SQUAT_CONSTANTS.HIP_ANGLE_MIN - 10) {
                feedback.push({
                    message: '허리를 펴세요.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '가슴을 펴고 시선은 정면을 향하세요.'
                });
            }

            // 너무 깊이 내려간 경우
            if (kneeAngle < SQUAT_CONSTANTS.KNEE_ANGLE_MIN - 10) {
                feedback.push({
                    message: '너무 깊이 내려갔습니다.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '무릎에 무리가 갈 수 있으니 적당한 깊이를 유지하세요.'
                });
            }
        }

        // 좋은 자세일 때 격려
        if (this.currentPhase === EXERCISE_PHASES.BOTTOM &&
            this.isGoodForm(kneeAngle, hipAngle)) {
            feedback.push({
                message: '좋은 자세입니다!',
                severity: FEEDBACK_SEVERITY.INFO,
                suggestion: '이 깊이를 유지하세요.'
            });
        }

        return feedback;
    }

    /**
     * 자세 점수 계산
     * @param {number} kneeAngle - 무릎 각도
     * @param {number} hipAngle - 엉덩이 각도
     * @returns {number} 점수 (0-100)
     */
    calculateScore(kneeAngle, hipAngle) {
        // 바닥 위치가 아니면 100점 반환
        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            return 100;
        }

        // 각도 점수 계산
        const kneeIdeal = (SQUAT_CONSTANTS.KNEE_ANGLE_MIN + SQUAT_CONSTANTS.KNEE_ANGLE_MAX) / 2;
        const hipIdeal = (SQUAT_CONSTANTS.HIP_ANGLE_MIN + SQUAT_CONSTANTS.HIP_ANGLE_MAX) / 2;

        const kneeDeviation = Math.abs(kneeAngle - kneeIdeal);
        const hipDeviation = Math.abs(hipAngle - hipIdeal);

        // 각도 점수 (이상적인 각도에서 벗어날수록 감점)
        const angleScore = Math.max(0, 100 - (kneeDeviation + hipDeviation) * 2);

        // 안정성 점수 (각도 변화의 표준편차가 작을수록 높은 점수)
        const stabilityScore = this.calculateStabilityScore();

        // 가동 범위 점수 (적절한 깊이로 내려갔는지)
        const romScore = this.calculateROMScore(kneeAngle);

        // 가중 평균 계산
        const totalScore =
            angleScore * SCORING_CONSTANTS.ANGLE_WEIGHT +
            stabilityScore * SCORING_CONSTANTS.STABILITY_WEIGHT +
            romScore * SCORING_CONSTANTS.ROM_WEIGHT;

        // 세션 점수 기록
        this.sessionScores.push(totalScore);

        return Math.round(Math.max(SCORING_CONSTANTS.MIN_SCORE,
                                   Math.min(SCORING_CONSTANTS.MAX_SCORE, totalScore)));
    }

    /**
     * 안정성 점수 계산
     * @returns {number} 안정성 점수 (0-100)
     */
    calculateStabilityScore() {
        if (this.angleHistory.length < 3) {
            return 100;
        }

        // 무릎 각도의 표준편차 계산
        const kneeAngles = this.angleHistory.map(h => h.kneeAngle);
        const mean = kneeAngles.reduce((a, b) => a + b, 0) / kneeAngles.length;
        const variance = kneeAngles.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / kneeAngles.length;
        const stdDev = Math.sqrt(variance);

        // 표준편차가 클수록 점수 감소
        return Math.max(0, 100 - stdDev * 5);
    }

    /**
     * 가동 범위 점수 계산
     * @param {number} kneeAngle - 현재 무릎 각도
     * @returns {number} ROM 점수 (0-100)
     */
    calculateROMScore(kneeAngle) {
        const idealMin = SQUAT_CONSTANTS.KNEE_ANGLE_MIN;
        const idealMax = SQUAT_CONSTANTS.KNEE_ANGLE_MAX;

        if (kneeAngle >= idealMin && kneeAngle <= idealMax) {
            return 100;
        }

        if (kneeAngle < idealMin) {
            // 너무 깊음
            return Math.max(0, 100 - (idealMin - kneeAngle) * 3);
        }

        // 깊이 부족
        return Math.max(0, 100 - (kneeAngle - idealMax) * 3);
    }

    /**
     * 세션 평균 점수 반환
     * @returns {number} 평균 점수
     */
    getSessionAverageScore() {
        if (this.sessionScores.length === 0) {
            return 0;
        }

        const sum = this.sessionScores.reduce((a, b) => a + b, 0);
        return Math.round(sum / this.sessionScores.length);
    }

    /**
     * 분석기 초기화
     */
    reset() {
        this.currentPhase = EXERCISE_PHASES.STANDING;
        this.previousPhase = EXERCISE_PHASES.STANDING;
        this.repCount = 0;
        this.sessionScores = [];
        this.lowestKneeAngle = 180;
        this.angleHistory = [];
    }
}

// ============================================================================
// 런지 분석 (Lunge Analysis)
// ============================================================================

/**
 * 런지 분석기 클래스
 * 런지 자세를 분석하고 피드백을 제공합니다.
 */
export class LungeAnalyzer {
    constructor() {
        this.currentPhase = EXERCISE_PHASES.STANDING;
        this.previousPhase = EXERCISE_PHASES.STANDING;
        this.repCount = 0;
        this.sessionScores = [];
        this.angleHistory = [];
        this.maxHistoryLength = 10;
    }

    /**
     * 런지 자세 분석
     * @param {Object} landmarks - 포즈 랜드마크 객체
     * @param {string} side - 앞다리 방향 ('left' 또는 'right')
     * @returns {Object} 분석 결과
     */
    analyze(landmarks, side = 'right') {
        const points = this.extractLandmarks(landmarks, side);

        if (!points.frontHip || !points.frontKnee || !points.frontAnkle ||
            !points.backHip || !points.backKnee || !points.backAnkle ||
            !points.shoulder) {
            return {
                success: false,
                message: '필요한 관절점을 감지할 수 없습니다.',
                feedback: []
            };
        }

        // 각도 계산
        const frontKneeAngle = calculateAngle(points.frontHip, points.frontKnee, points.frontAnkle);
        const backKneeAngle = calculateAngle(points.backHip, points.backKnee, points.backAnkle);
        const torsoAngle = calculateVerticalAngle(points.shoulder, points.frontHip);

        // 히스토리 업데이트
        this.updateAngleHistory({ frontKneeAngle, backKneeAngle, torsoAngle });

        // 단계 감지
        this.detectPhase(frontKneeAngle);

        // 반복 횟수 업데이트
        this.updateRepCount();

        // 피드백 생성
        const feedback = this.generateFeedback(frontKneeAngle, backKneeAngle, torsoAngle, points);

        // 점수 계산
        const score = this.calculateScore(frontKneeAngle, backKneeAngle, torsoAngle);

        return {
            success: true,
            frontKneeAngle: Math.round(frontKneeAngle),
            backKneeAngle: Math.round(backKneeAngle),
            torsoAngle: Math.round(torsoAngle),
            phase: this.currentPhase,
            repCount: this.repCount,
            score: score,
            feedback: feedback,
            isGoodForm: this.isGoodForm(frontKneeAngle, backKneeAngle, torsoAngle)
        };
    }

    /**
     * 랜드마크에서 필요한 점 추출
     * @param {Object} landmarks - 포즈 랜드마크
     * @param {string} side - 앞다리 방향
     * @returns {Object} 추출된 점들
     */
    extractLandmarks(landmarks, side) {
        const LANDMARK_INDICES = {
            RIGHT_SHOULDER: 12,
            RIGHT_HIP: 24,
            RIGHT_KNEE: 26,
            RIGHT_ANKLE: 28,
            LEFT_SHOULDER: 11,
            LEFT_HIP: 23,
            LEFT_KNEE: 25,
            LEFT_ANKLE: 27
        };

        try {
            if (Array.isArray(landmarks)) {
                if (side === 'right') {
                    return {
                        shoulder: landmarks[LANDMARK_INDICES.RIGHT_SHOULDER],
                        frontHip: landmarks[LANDMARK_INDICES.RIGHT_HIP],
                        frontKnee: landmarks[LANDMARK_INDICES.RIGHT_KNEE],
                        frontAnkle: landmarks[LANDMARK_INDICES.RIGHT_ANKLE],
                        backHip: landmarks[LANDMARK_INDICES.LEFT_HIP],
                        backKnee: landmarks[LANDMARK_INDICES.LEFT_KNEE],
                        backAnkle: landmarks[LANDMARK_INDICES.LEFT_ANKLE]
                    };
                } else {
                    return {
                        shoulder: landmarks[LANDMARK_INDICES.LEFT_SHOULDER],
                        frontHip: landmarks[LANDMARK_INDICES.LEFT_HIP],
                        frontKnee: landmarks[LANDMARK_INDICES.LEFT_KNEE],
                        frontAnkle: landmarks[LANDMARK_INDICES.LEFT_ANKLE],
                        backHip: landmarks[LANDMARK_INDICES.RIGHT_HIP],
                        backKnee: landmarks[LANDMARK_INDICES.RIGHT_KNEE],
                        backAnkle: landmarks[LANDMARK_INDICES.RIGHT_ANKLE]
                    };
                }
            }

            // 객체 형태
            return {
                shoulder: landmarks.shoulder,
                frontHip: side === 'right' ? landmarks.rightHip : landmarks.leftHip,
                frontKnee: side === 'right' ? landmarks.rightKnee : landmarks.leftKnee,
                frontAnkle: side === 'right' ? landmarks.rightAnkle : landmarks.leftAnkle,
                backHip: side === 'right' ? landmarks.leftHip : landmarks.rightHip,
                backKnee: side === 'right' ? landmarks.leftKnee : landmarks.rightKnee,
                backAnkle: side === 'right' ? landmarks.leftAnkle : landmarks.rightAnkle
            };
        } catch (error) {
            console.error('랜드마크 추출 오류:', error);
            return {};
        }
    }

    /**
     * 운동 단계 감지
     * @param {number} frontKneeAngle - 앞 무릎 각도
     */
    detectPhase(frontKneeAngle) {
        this.previousPhase = this.currentPhase;

        if (frontKneeAngle >= LUNGE_CONSTANTS.STANDING_THRESHOLD) {
            this.currentPhase = EXERCISE_PHASES.STANDING;
        } else if (frontKneeAngle >= LUNGE_CONSTANTS.BOTTOM_THRESHOLD) {
            if (this.previousPhase === EXERCISE_PHASES.STANDING ||
                this.previousPhase === EXERCISE_PHASES.GOING_DOWN) {
                this.currentPhase = EXERCISE_PHASES.GOING_DOWN;
            } else {
                this.currentPhase = EXERCISE_PHASES.COMING_UP;
            }
        } else {
            this.currentPhase = EXERCISE_PHASES.BOTTOM;
        }
    }

    /**
     * 반복 횟수 업데이트
     */
    updateRepCount() {
        if (this.previousPhase === EXERCISE_PHASES.COMING_UP &&
            this.currentPhase === EXERCISE_PHASES.STANDING) {
            this.repCount++;
        }
    }

    /**
     * 각도 히스토리 업데이트
     * @param {Object} angles - 현재 각도들
     */
    updateAngleHistory(angles) {
        this.angleHistory.push(angles);
        if (this.angleHistory.length > this.maxHistoryLength) {
            this.angleHistory.shift();
        }
    }

    /**
     * 올바른 자세인지 확인
     * @param {number} frontKneeAngle - 앞 무릎 각도
     * @param {number} backKneeAngle - 뒤 무릎 각도
     * @param {number} torsoAngle - 상체 각도
     * @returns {boolean} 올바른 자세 여부
     */
    isGoodForm(frontKneeAngle, backKneeAngle, torsoAngle) {
        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            return true;
        }

        const isFrontKneeGood = isInRange(
            frontKneeAngle,
            LUNGE_CONSTANTS.FRONT_KNEE_ANGLE_MIN,
            LUNGE_CONSTANTS.FRONT_KNEE_ANGLE_MAX
        );

        const isBackKneeGood = isInRange(
            backKneeAngle,
            LUNGE_CONSTANTS.BACK_KNEE_ANGLE_MIN,
            LUNGE_CONSTANTS.BACK_KNEE_ANGLE_MAX
        );

        const isTorsoUpright = torsoAngle <= LUNGE_CONSTANTS.TORSO_UPRIGHT_TOLERANCE;

        return isFrontKneeGood && isBackKneeGood && isTorsoUpright;
    }

    /**
     * 피드백 생성
     * @param {number} frontKneeAngle - 앞 무릎 각도
     * @param {number} backKneeAngle - 뒤 무릎 각도
     * @param {number} torsoAngle - 상체 각도
     * @param {Object} points - 관절 좌표
     * @returns {Array} 피드백 배열
     */
    generateFeedback(frontKneeAngle, backKneeAngle, torsoAngle, points) {
        const feedback = [];

        if (this.currentPhase === EXERCISE_PHASES.BOTTOM ||
            this.currentPhase === EXERCISE_PHASES.GOING_DOWN) {

            // 앞 무릎 확인
            if (frontKneeAngle > LUNGE_CONSTANTS.FRONT_KNEE_ANGLE_MAX + 10) {
                feedback.push({
                    message: '앞 무릎을 더 구부리세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '앞 무릎이 90도가 되도록 내려가세요.'
                });
            } else if (frontKneeAngle < LUNGE_CONSTANTS.FRONT_KNEE_ANGLE_MIN - 10) {
                feedback.push({
                    message: '앞 무릎이 너무 많이 굽혀졌습니다.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '무릎이 발끝을 넘지 않도록 주의하세요.'
                });
            }

            // 뒤 무릎 확인
            if (backKneeAngle > LUNGE_CONSTANTS.BACK_KNEE_ANGLE_MAX + 20) {
                feedback.push({
                    message: '뒤 무릎을 더 내리세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '뒤 무릎이 바닥에 가까워지도록 내려가세요.'
                });
            }

            // 상체 직립 확인
            if (torsoAngle > LUNGE_CONSTANTS.TORSO_UPRIGHT_TOLERANCE) {
                feedback.push({
                    message: '상체를 똑바로 세우세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '가슴을 펴고 시선은 정면을 향하세요.'
                });
            }

            // 앞 무릎이 발끝을 넘어가는지 확인
            if (points.frontKnee && points.frontAnkle &&
                points.frontKnee.x > points.frontAnkle.x + 30) {
                feedback.push({
                    message: '앞 무릎이 발끝을 넘어갔습니다.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '무릎 부상을 방지하기 위해 무릎이 발끝 위에 오도록 하세요.'
                });
            }
        }

        // 좋은 자세일 때
        if (this.currentPhase === EXERCISE_PHASES.BOTTOM &&
            this.isGoodForm(frontKneeAngle, backKneeAngle, torsoAngle)) {
            feedback.push({
                message: '완벽한 런지 자세입니다!',
                severity: FEEDBACK_SEVERITY.INFO,
                suggestion: '이 자세를 유지하세요.'
            });
        }

        return feedback;
    }

    /**
     * 자세 점수 계산
     * @param {number} frontKneeAngle - 앞 무릎 각도
     * @param {number} backKneeAngle - 뒤 무릎 각도
     * @param {number} torsoAngle - 상체 각도
     * @returns {number} 점수 (0-100)
     */
    calculateScore(frontKneeAngle, backKneeAngle, torsoAngle) {
        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            return 100;
        }

        // 앞 무릎 점수
        const frontKneeIdeal = 90;
        const frontKneeScore = Math.max(0, 100 - Math.abs(frontKneeAngle - frontKneeIdeal) * 2);

        // 뒤 무릎 점수
        const backKneeIdeal = 90;
        const backKneeScore = Math.max(0, 100 - Math.abs(backKneeAngle - backKneeIdeal) * 2);

        // 상체 직립 점수
        const torsoScore = Math.max(0, 100 - torsoAngle * 3);

        // 종합 점수
        const totalScore = (frontKneeScore * 0.35) + (backKneeScore * 0.35) + (torsoScore * 0.3);

        this.sessionScores.push(totalScore);

        return Math.round(Math.max(0, Math.min(100, totalScore)));
    }

    /**
     * 세션 평균 점수 반환
     * @returns {number} 평균 점수
     */
    getSessionAverageScore() {
        if (this.sessionScores.length === 0) {
            return 0;
        }
        return Math.round(this.sessionScores.reduce((a, b) => a + b, 0) / this.sessionScores.length);
    }

    /**
     * 분석기 초기화
     */
    reset() {
        this.currentPhase = EXERCISE_PHASES.STANDING;
        this.previousPhase = EXERCISE_PHASES.STANDING;
        this.repCount = 0;
        this.sessionScores = [];
        this.angleHistory = [];
    }
}

// ============================================================================
// 푸시업 분석 (Push-up Analysis)
// ============================================================================

/**
 * 푸시업 분석기 클래스
 * 푸시업 자세를 분석하고 피드백을 제공합니다.
 */
export class PushupAnalyzer {
    constructor() {
        this.currentPhase = EXERCISE_PHASES.STANDING; // 'standing'은 팔 펴진 상태
        this.previousPhase = EXERCISE_PHASES.STANDING;
        this.repCount = 0;
        this.sessionScores = [];
        this.angleHistory = [];
        this.maxHistoryLength = 10;
    }

    /**
     * 푸시업 자세 분석
     * @param {Object} landmarks - 포즈 랜드마크 객체
     * @returns {Object} 분석 결과
     */
    analyze(landmarks) {
        const points = this.extractLandmarks(landmarks);

        if (!points.shoulder || !points.elbow || !points.wrist ||
            !points.hip || !points.ankle) {
            return {
                success: false,
                message: '필요한 관절점을 감지할 수 없습니다.',
                feedback: []
            };
        }

        // 각도 계산
        const elbowAngle = calculateAngle(points.shoulder, points.elbow, points.wrist);

        // 몸 정렬 확인 (어깨-엉덩이-발목이 일직선인지)
        const bodyAlignmentAngle = this.calculateBodyAlignment(points.shoulder, points.hip, points.ankle);

        // 히스토리 업데이트
        this.updateAngleHistory({ elbowAngle, bodyAlignmentAngle });

        // 단계 감지
        this.detectPhase(elbowAngle);

        // 반복 횟수 업데이트
        this.updateRepCount();

        // 피드백 생성
        const feedback = this.generateFeedback(elbowAngle, bodyAlignmentAngle);

        // 점수 계산
        const score = this.calculateScore(elbowAngle, bodyAlignmentAngle);

        return {
            success: true,
            elbowAngle: Math.round(elbowAngle),
            bodyAlignmentAngle: Math.round(bodyAlignmentAngle),
            phase: this.currentPhase,
            repCount: this.repCount,
            score: score,
            feedback: feedback,
            isGoodForm: this.isGoodForm(elbowAngle, bodyAlignmentAngle)
        };
    }

    /**
     * 랜드마크에서 필요한 점 추출
     * @param {Object} landmarks - 포즈 랜드마크
     * @returns {Object} 추출된 점들
     */
    extractLandmarks(landmarks) {
        const LANDMARK_INDICES = {
            RIGHT_SHOULDER: 12,
            RIGHT_ELBOW: 14,
            RIGHT_WRIST: 16,
            RIGHT_HIP: 24,
            RIGHT_ANKLE: 28,
            LEFT_SHOULDER: 11,
            LEFT_ELBOW: 13,
            LEFT_WRIST: 15,
            LEFT_HIP: 23,
            LEFT_ANKLE: 27
        };

        try {
            if (Array.isArray(landmarks)) {
                return {
                    shoulder: landmarks[LANDMARK_INDICES.RIGHT_SHOULDER],
                    elbow: landmarks[LANDMARK_INDICES.RIGHT_ELBOW],
                    wrist: landmarks[LANDMARK_INDICES.RIGHT_WRIST],
                    hip: landmarks[LANDMARK_INDICES.RIGHT_HIP],
                    ankle: landmarks[LANDMARK_INDICES.RIGHT_ANKLE]
                };
            }

            return {
                shoulder: landmarks.rightShoulder || landmarks.shoulder,
                elbow: landmarks.rightElbow || landmarks.elbow,
                wrist: landmarks.rightWrist || landmarks.wrist,
                hip: landmarks.rightHip || landmarks.hip,
                ankle: landmarks.rightAnkle || landmarks.ankle
            };
        } catch (error) {
            console.error('랜드마크 추출 오류:', error);
            return {};
        }
    }

    /**
     * 몸 정렬 각도 계산 (어깨-엉덩이-발목 직선 여부)
     * @param {Object} shoulder - 어깨 좌표
     * @param {Object} hip - 엉덩이 좌표
     * @param {Object} ankle - 발목 좌표
     * @returns {number} 정렬에서 벗어난 각도
     */
    calculateBodyAlignment(shoulder, hip, ankle) {
        // 어깨-엉덩이-발목 각도 계산
        const angle = calculateAngle(shoulder, hip, ankle);

        // 180도에서 얼마나 벗어났는지 (완벽한 정렬 = 180도)
        return Math.abs(180 - angle);
    }

    /**
     * 운동 단계 감지
     * @param {number} elbowAngle - 팔꿈치 각도
     */
    detectPhase(elbowAngle) {
        this.previousPhase = this.currentPhase;

        if (elbowAngle >= PUSHUP_CONSTANTS.UP_THRESHOLD) {
            this.currentPhase = EXERCISE_PHASES.STANDING; // 팔 펴진 상태
        } else if (elbowAngle >= PUSHUP_CONSTANTS.DOWN_THRESHOLD) {
            if (this.previousPhase === EXERCISE_PHASES.STANDING ||
                this.previousPhase === EXERCISE_PHASES.GOING_DOWN) {
                this.currentPhase = EXERCISE_PHASES.GOING_DOWN;
            } else {
                this.currentPhase = EXERCISE_PHASES.COMING_UP;
            }
        } else {
            this.currentPhase = EXERCISE_PHASES.BOTTOM;
        }
    }

    /**
     * 반복 횟수 업데이트
     */
    updateRepCount() {
        if (this.previousPhase === EXERCISE_PHASES.COMING_UP &&
            this.currentPhase === EXERCISE_PHASES.STANDING) {
            this.repCount++;
        }
    }

    /**
     * 각도 히스토리 업데이트
     * @param {Object} angles - 현재 각도들
     */
    updateAngleHistory(angles) {
        this.angleHistory.push(angles);
        if (this.angleHistory.length > this.maxHistoryLength) {
            this.angleHistory.shift();
        }
    }

    /**
     * 올바른 자세인지 확인
     * @param {number} elbowAngle - 팔꿈치 각도
     * @param {number} bodyAlignmentAngle - 몸 정렬 각도
     * @returns {boolean} 올바른 자세 여부
     */
    isGoodForm(elbowAngle, bodyAlignmentAngle) {
        // 바닥 위치에서 평가
        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            // 모든 단계에서 몸 정렬 확인
            return bodyAlignmentAngle <= PUSHUP_CONSTANTS.BODY_ALIGNMENT_TOLERANCE;
        }

        const isElbowGood = isInRange(
            elbowAngle,
            PUSHUP_CONSTANTS.ELBOW_ANGLE_MIN,
            PUSHUP_CONSTANTS.ELBOW_ANGLE_MAX
        );

        const isBodyAligned = bodyAlignmentAngle <= PUSHUP_CONSTANTS.BODY_ALIGNMENT_TOLERANCE;

        return isElbowGood && isBodyAligned;
    }

    /**
     * 피드백 생성
     * @param {number} elbowAngle - 팔꿈치 각도
     * @param {number} bodyAlignmentAngle - 몸 정렬 각도
     * @returns {Array} 피드백 배열
     */
    generateFeedback(elbowAngle, bodyAlignmentAngle) {
        const feedback = [];

        // 몸 정렬 확인 (모든 단계에서)
        if (bodyAlignmentAngle > PUSHUP_CONSTANTS.BODY_ALIGNMENT_TOLERANCE) {
            if (bodyAlignmentAngle > PUSHUP_CONSTANTS.BODY_ALIGNMENT_TOLERANCE * 2) {
                feedback.push({
                    message: '몸이 일직선이 아닙니다.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '엉덩이를 내리거나 올려서 어깨-엉덩이-발목이 일직선이 되게 하세요.'
                });
            } else {
                feedback.push({
                    message: '몸 정렬을 확인하세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '코어에 힘을 주고 몸을 일직선으로 유지하세요.'
                });
            }
        }

        // 바닥 위치에서 팔꿈치 각도 확인
        if (this.currentPhase === EXERCISE_PHASES.BOTTOM ||
            this.currentPhase === EXERCISE_PHASES.GOING_DOWN) {

            if (elbowAngle > PUSHUP_CONSTANTS.ELBOW_ANGLE_MAX + 10) {
                feedback.push({
                    message: '더 내려가세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '가슴이 바닥에 가까워질 때까지 내려가세요.'
                });
            } else if (elbowAngle < PUSHUP_CONSTANTS.ELBOW_ANGLE_MIN - 10) {
                feedback.push({
                    message: '팔꿈치를 너무 많이 굽히지 마세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '어깨에 무리가 갈 수 있습니다.'
                });
            }
        }

        // 좋은 자세일 때
        if (this.currentPhase === EXERCISE_PHASES.BOTTOM &&
            this.isGoodForm(elbowAngle, bodyAlignmentAngle)) {
            feedback.push({
                message: '완벽한 푸시업 자세입니다!',
                severity: FEEDBACK_SEVERITY.INFO,
                suggestion: '이 깊이를 유지하세요.'
            });
        }

        return feedback;
    }

    /**
     * 자세 점수 계산
     * @param {number} elbowAngle - 팔꿈치 각도
     * @param {number} bodyAlignmentAngle - 몸 정렬 각도
     * @returns {number} 점수 (0-100)
     */
    calculateScore(elbowAngle, bodyAlignmentAngle) {
        // 몸 정렬 점수 (항상 계산)
        const alignmentScore = Math.max(0, 100 - bodyAlignmentAngle * 4);

        if (this.currentPhase !== EXERCISE_PHASES.BOTTOM) {
            return Math.round(alignmentScore);
        }

        // 팔꿈치 각도 점수
        const elbowIdeal = (PUSHUP_CONSTANTS.ELBOW_ANGLE_MIN + PUSHUP_CONSTANTS.ELBOW_ANGLE_MAX) / 2;
        const elbowScore = Math.max(0, 100 - Math.abs(elbowAngle - elbowIdeal) * 2);

        // 종합 점수
        const totalScore = (elbowScore * 0.5) + (alignmentScore * 0.5);

        this.sessionScores.push(totalScore);

        return Math.round(Math.max(0, Math.min(100, totalScore)));
    }

    /**
     * 세션 평균 점수 반환
     * @returns {number} 평균 점수
     */
    getSessionAverageScore() {
        if (this.sessionScores.length === 0) {
            return 0;
        }
        return Math.round(this.sessionScores.reduce((a, b) => a + b, 0) / this.sessionScores.length);
    }

    /**
     * 분석기 초기화
     */
    reset() {
        this.currentPhase = EXERCISE_PHASES.STANDING;
        this.previousPhase = EXERCISE_PHASES.STANDING;
        this.repCount = 0;
        this.sessionScores = [];
        this.angleHistory = [];
    }
}

// ============================================================================
// 자세 점수 시스템 (Posture Scoring System)
// ============================================================================

/**
 * 종합 자세 점수 관리 클래스
 */
export class PostureScorer {
    constructor() {
        this.realTimeScore = 100;
        this.sessionScores = [];
        this.factorWeights = {
            jointAngle: SCORING_CONSTANTS.ANGLE_WEIGHT,
            stability: SCORING_CONSTANTS.STABILITY_WEIGHT,
            rangeOfMotion: SCORING_CONSTANTS.ROM_WEIGHT
        };
    }

    /**
     * 실시간 점수 업데이트
     * @param {Object} factors - 점수 요소들
     * @param {number} factors.jointAngleScore - 관절 각도 점수 (0-100)
     * @param {number} factors.stabilityScore - 안정성 점수 (0-100)
     * @param {number} factors.romScore - 가동 범위 점수 (0-100)
     * @returns {number} 종합 점수 (0-100)
     */
    updateScore(factors) {
        const { jointAngleScore = 100, stabilityScore = 100, romScore = 100 } = factors;

        this.realTimeScore =
            jointAngleScore * this.factorWeights.jointAngle +
            stabilityScore * this.factorWeights.stability +
            romScore * this.factorWeights.rangeOfMotion;

        this.realTimeScore = Math.round(
            Math.max(SCORING_CONSTANTS.MIN_SCORE,
                     Math.min(SCORING_CONSTANTS.MAX_SCORE, this.realTimeScore))
        );

        this.sessionScores.push(this.realTimeScore);

        return this.realTimeScore;
    }

    /**
     * 현재 점수 등급 반환
     * @returns {string} 등급 ('excellent', 'good', 'fair', 'poor')
     */
    getGrade() {
        if (this.realTimeScore >= SCORING_CONSTANTS.EXCELLENT_THRESHOLD) {
            return 'excellent';
        } else if (this.realTimeScore >= SCORING_CONSTANTS.GOOD_THRESHOLD) {
            return 'good';
        } else if (this.realTimeScore >= SCORING_CONSTANTS.FAIR_THRESHOLD) {
            return 'fair';
        }
        return 'poor';
    }

    /**
     * 등급에 따른 한글 메시지 반환
     * @returns {string} 한글 등급 메시지
     */
    getGradeMessage() {
        const grade = this.getGrade();
        const messages = {
            excellent: '훌륭합니다!',
            good: '좋습니다!',
            fair: '괜찮습니다. 조금 더 노력하세요.',
            poor: '자세를 교정해주세요.'
        };
        return messages[grade];
    }

    /**
     * 세션 평균 점수 반환
     * @returns {number} 평균 점수
     */
    getSessionAverage() {
        if (this.sessionScores.length === 0) {
            return 0;
        }
        return Math.round(this.sessionScores.reduce((a, b) => a + b, 0) / this.sessionScores.length);
    }

    /**
     * 세션 통계 반환
     * @returns {Object} 세션 통계
     */
    getSessionStats() {
        if (this.sessionScores.length === 0) {
            return {
                average: 0,
                min: 0,
                max: 0,
                count: 0
            };
        }

        return {
            average: this.getSessionAverage(),
            min: Math.min(...this.sessionScores),
            max: Math.max(...this.sessionScores),
            count: this.sessionScores.length
        };
    }

    /**
     * 점수 초기화
     */
    reset() {
        this.realTimeScore = 100;
        this.sessionScores = [];
    }
}

// ============================================================================
// 피드백 생성기 (Feedback Generator)
// ============================================================================

/**
 * 피드백 생성 클래스
 * 운동 분석 결과에 따른 구체적인 피드백을 생성합니다.
 */
export class FeedbackGenerator {
    constructor() {
        // 피드백 메시지 템플릿 (한국어)
        this.messageTemplates = {
            // 스쿼트 관련
            squat: {
                kneeTooForward: {
                    message: '무릎이 너무 앞으로 나갔습니다.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '무릎이 발끝을 넘지 않도록 엉덩이를 뒤로 빼세요.'
                },
                goDeeper: {
                    message: '더 깊이 앉으세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '허벅지가 바닥과 평행이 될 때까지 내려가세요.'
                },
                keepBackStraight: {
                    message: '허리를 펴세요.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '가슴을 펴고 코어에 힘을 주세요.'
                },
                tooDeep: {
                    message: '너무 깊이 내려갔습니다.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '무릎 부상 방지를 위해 적절한 깊이를 유지하세요.'
                },
                goodForm: {
                    message: '좋은 스쿼트 자세입니다!',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '이 자세를 유지하세요.'
                }
            },
            // 런지 관련
            lunge: {
                frontKneeBend: {
                    message: '앞 무릎을 더 구부리세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '앞 무릎이 90도가 되도록 내려가세요.'
                },
                backKneeLower: {
                    message: '뒤 무릎을 더 내리세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '뒤 무릎이 바닥에 가까워지도록 내려가세요.'
                },
                torsoUpright: {
                    message: '상체를 똑바로 세우세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '가슴을 펴고 시선은 정면을 향하세요.'
                },
                kneePastToe: {
                    message: '앞 무릎이 발끝을 넘어갔습니다.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '무릎 부상 방지를 위해 무릎이 발끝 위에 오도록 하세요.'
                },
                goodForm: {
                    message: '완벽한 런지 자세입니다!',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '이 자세를 유지하세요.'
                }
            },
            // 푸시업 관련
            pushup: {
                goLower: {
                    message: '더 내려가세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '가슴이 바닥에 가까워질 때까지 내려가세요.'
                },
                bodyAlignment: {
                    message: '몸이 일직선이 아닙니다.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '코어에 힘을 주고 엉덩이를 조절하세요.'
                },
                elbowTooMuch: {
                    message: '팔꿈치를 너무 많이 굽히지 마세요.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '어깨 부상 방지를 위해 적절한 각도를 유지하세요.'
                },
                goodForm: {
                    message: '완벽한 푸시업 자세입니다!',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '이 깊이를 유지하세요.'
                }
            },
            // 일반 피드백
            general: {
                excellent: {
                    message: '훌륭합니다! 완벽한 자세입니다.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '이 자세를 기억하고 유지하세요.'
                },
                good: {
                    message: '좋습니다! 조금만 더 신경 쓰세요.',
                    severity: FEEDBACK_SEVERITY.INFO,
                    suggestion: '세부 자세를 확인하세요.'
                },
                needsWork: {
                    message: '자세 교정이 필요합니다.',
                    severity: FEEDBACK_SEVERITY.WARNING,
                    suggestion: '천천히 정확한 자세로 운동하세요.'
                },
                poor: {
                    message: '자세가 좋지 않습니다. 교정이 필요합니다.',
                    severity: FEEDBACK_SEVERITY.ERROR,
                    suggestion: '운동을 멈추고 자세를 다시 확인하세요.'
                }
            }
        };

        // 최근 피드백 기록 (중복 방지용)
        this.recentFeedback = [];
        this.feedbackCooldown = 3000; // 3초 쿨다운
    }

    /**
     * 운동별 피드백 생성
     * @param {string} exerciseType - 운동 유형 ('squat', 'lunge', 'pushup')
     * @param {string} feedbackType - 피드백 유형
     * @returns {Object} 피드백 객체
     */
    getFeedback(exerciseType, feedbackType) {
        const templates = this.messageTemplates[exerciseType];
        if (!templates || !templates[feedbackType]) {
            return null;
        }

        return { ...templates[feedbackType] };
    }

    /**
     * 점수 기반 일반 피드백 생성
     * @param {number} score - 점수 (0-100)
     * @returns {Object} 피드백 객체
     */
    getScoreBasedFeedback(score) {
        if (score >= SCORING_CONSTANTS.EXCELLENT_THRESHOLD) {
            return this.messageTemplates.general.excellent;
        } else if (score >= SCORING_CONSTANTS.GOOD_THRESHOLD) {
            return this.messageTemplates.general.good;
        } else if (score >= SCORING_CONSTANTS.FAIR_THRESHOLD) {
            return this.messageTemplates.general.needsWork;
        }
        return this.messageTemplates.general.poor;
    }

    /**
     * 피드백 중복 방지 확인
     * @param {string} message - 피드백 메시지
     * @returns {boolean} 표시해도 되는지 여부
     */
    canShowFeedback(message) {
        const now = Date.now();

        // 오래된 피드백 제거
        this.recentFeedback = this.recentFeedback.filter(
            f => now - f.timestamp < this.feedbackCooldown
        );

        // 같은 메시지가 최근에 있었는지 확인
        const exists = this.recentFeedback.some(f => f.message === message);

        if (!exists) {
            this.recentFeedback.push({ message, timestamp: now });
            return true;
        }

        return false;
    }

    /**
     * 피드백 배열 필터링 (중복 제거)
     * @param {Array} feedbackArray - 피드백 배열
     * @returns {Array} 필터링된 피드백 배열
     */
    filterFeedback(feedbackArray) {
        return feedbackArray.filter(f => this.canShowFeedback(f.message));
    }

    /**
     * 심각도에 따른 피드백 정렬
     * @param {Array} feedbackArray - 피드백 배열
     * @returns {Array} 정렬된 피드백 배열
     */
    sortBySeverity(feedbackArray) {
        const severityOrder = {
            [FEEDBACK_SEVERITY.ERROR]: 0,
            [FEEDBACK_SEVERITY.WARNING]: 1,
            [FEEDBACK_SEVERITY.INFO]: 2
        };

        return [...feedbackArray].sort((a, b) =>
            severityOrder[a.severity] - severityOrder[b.severity]
        );
    }

    /**
     * 피드백 초기화
     */
    reset() {
        this.recentFeedback = [];
    }
}

// ============================================================================
// 통합 분석 매니저 (Exercise Analysis Manager)
// ============================================================================

/**
 * 운동 분석 통합 관리 클래스
 * 모든 운동 분석기를 관리하고 통합된 인터페이스를 제공합니다.
 */
export class ExerciseAnalysisManager {
    constructor() {
        this.squatAnalyzer = new SquatAnalyzer();
        this.lungeAnalyzer = new LungeAnalyzer();
        this.pushupAnalyzer = new PushupAnalyzer();
        this.postureScorer = new PostureScorer();
        this.feedbackGenerator = new FeedbackGenerator();

        this.currentExercise = null;
        this.sessionStartTime = null;
        this.totalReps = 0;
    }

    /**
     * 운동 세션 시작
     * @param {string} exerciseType - 운동 유형 ('squat', 'lunge', 'pushup')
     */
    startSession(exerciseType) {
        this.currentExercise = exerciseType;
        this.sessionStartTime = Date.now();
        this.totalReps = 0;

        // 해당 운동 분석기 초기화
        this.getAnalyzer(exerciseType)?.reset();
        this.postureScorer.reset();
        this.feedbackGenerator.reset();

        console.log(`${exerciseType} 세션 시작`);
    }

    /**
     * 현재 운동의 분석기 반환
     * @param {string} exerciseType - 운동 유형
     * @returns {Object} 분석기 인스턴스
     */
    getAnalyzer(exerciseType) {
        const analyzers = {
            squat: this.squatAnalyzer,
            lunge: this.lungeAnalyzer,
            pushup: this.pushupAnalyzer
        };
        return analyzers[exerciseType || this.currentExercise];
    }

    /**
     * 프레임 분석
     * @param {Object} landmarks - 포즈 랜드마크
     * @param {Object} options - 추가 옵션 (예: 런지 방향)
     * @returns {Object} 분석 결과
     */
    analyzeFrame(landmarks, options = {}) {
        if (!this.currentExercise) {
            return {
                success: false,
                message: '운동 세션이 시작되지 않았습니다.'
            };
        }

        const analyzer = this.getAnalyzer();
        if (!analyzer) {
            return {
                success: false,
                message: '해당 운동의 분석기를 찾을 수 없습니다.'
            };
        }

        // 운동별 분석 실행
        let result;
        if (this.currentExercise === 'lunge') {
            result = analyzer.analyze(landmarks, options.side || 'right');
        } else {
            result = analyzer.analyze(landmarks);
        }

        if (result.success) {
            // 총 반복 횟수 업데이트
            this.totalReps = result.repCount;

            // 피드백 필터링
            result.feedback = this.feedbackGenerator.filterFeedback(result.feedback);
            result.feedback = this.feedbackGenerator.sortBySeverity(result.feedback);

            // 세션 정보 추가
            result.sessionInfo = {
                exerciseType: this.currentExercise,
                duration: this.getSessionDuration(),
                totalReps: this.totalReps,
                averageScore: analyzer.getSessionAverageScore()
            };
        }

        return result;
    }

    /**
     * 세션 지속 시간 반환 (초)
     * @returns {number} 세션 지속 시간
     */
    getSessionDuration() {
        if (!this.sessionStartTime) {
            return 0;
        }
        return Math.floor((Date.now() - this.sessionStartTime) / 1000);
    }

    /**
     * 세션 종료 및 결과 반환
     * @returns {Object} 세션 결과
     */
    endSession() {
        if (!this.currentExercise) {
            return {
                success: false,
                message: '활성화된 세션이 없습니다.'
            };
        }

        const analyzer = this.getAnalyzer();
        const duration = this.getSessionDuration();

        const sessionResult = {
            success: true,
            exerciseType: this.currentExercise,
            totalReps: this.totalReps,
            duration: duration,
            averageScore: analyzer?.getSessionAverageScore() || 0,
            postureStats: this.postureScorer.getSessionStats(),
            summary: this.generateSessionSummary()
        };

        // 초기화
        this.currentExercise = null;
        this.sessionStartTime = null;

        return sessionResult;
    }

    /**
     * 세션 요약 생성
     * @returns {Object} 세션 요약
     */
    generateSessionSummary() {
        const analyzer = this.getAnalyzer();
        const avgScore = analyzer?.getSessionAverageScore() || 0;

        let summary = {
            grade: this.postureScorer.getGrade(),
            gradeMessage: this.postureScorer.getGradeMessage(),
            improvement: []
        };

        // 개선 제안 생성
        if (avgScore < SCORING_CONSTANTS.EXCELLENT_THRESHOLD) {
            summary.improvement.push('자세의 정확도를 높이세요.');
        }
        if (avgScore < SCORING_CONSTANTS.GOOD_THRESHOLD) {
            summary.improvement.push('각 동작을 천천히 정확하게 수행하세요.');
        }
        if (avgScore < SCORING_CONSTANTS.FAIR_THRESHOLD) {
            summary.improvement.push('기본 자세를 다시 확인하고 연습하세요.');
        }

        return summary;
    }

    /**
     * 모든 분석기 초기화
     */
    resetAll() {
        this.squatAnalyzer.reset();
        this.lungeAnalyzer.reset();
        this.pushupAnalyzer.reset();
        this.postureScorer.reset();
        this.feedbackGenerator.reset();
        this.currentExercise = null;
        this.sessionStartTime = null;
        this.totalReps = 0;
    }
}

// ============================================================================
// 기본 인스턴스 내보내기
// ============================================================================

// 싱글톤 패턴으로 기본 매니저 인스턴스 제공
export const exerciseManager = new ExerciseAnalysisManager();

// 기본 내보내기
export default {
    // 상수
    SQUAT_CONSTANTS,
    LUNGE_CONSTANTS,
    PUSHUP_CONSTANTS,
    SCORING_CONSTANTS,
    EXERCISE_PHASES,
    FEEDBACK_SEVERITY,

    // 유틸리티 함수
    calculateAngle,
    calculateDistance,
    calculateVerticalAngle,
    radiansToDegrees,
    degreesToRadians,
    isInRange,

    // 클래스
    SquatAnalyzer,
    LungeAnalyzer,
    PushupAnalyzer,
    PostureScorer,
    FeedbackGenerator,
    ExerciseAnalysisManager,

    // 기본 인스턴스
    exerciseManager
};
