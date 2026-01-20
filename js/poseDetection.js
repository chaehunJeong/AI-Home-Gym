/**
 * @fileoverview Pose Detection Module for AI Home-Gym
 * Uses TensorFlow.js and MoveNet model for real-time human pose estimation
 * @module poseDetection
 */

/**
 * MoveNet Keypoint Indices Reference
 * @constant {Object}
 */
const KEYPOINT_INDICES = {
  NOSE: 0,
  LEFT_EYE: 1,
  RIGHT_EYE: 2,
  LEFT_EAR: 3,
  RIGHT_EAR: 4,
  LEFT_SHOULDER: 5,
  RIGHT_SHOULDER: 6,
  LEFT_ELBOW: 7,
  RIGHT_ELBOW: 8,
  LEFT_WRIST: 9,
  RIGHT_WRIST: 10,
  LEFT_HIP: 11,
  RIGHT_HIP: 12,
  LEFT_KNEE: 13,
  RIGHT_KNEE: 14,
  LEFT_ANKLE: 15,
  RIGHT_ANKLE: 16
};

/**
 * Skeleton connections for drawing lines between keypoints
 * Each pair represents [startKeypoint, endKeypoint]
 * @constant {Array<Array<number>>}
 */
const SKELETON_CONNECTIONS = [
  // Face
  [KEYPOINT_INDICES.LEFT_EAR, KEYPOINT_INDICES.LEFT_EYE],
  [KEYPOINT_INDICES.LEFT_EYE, KEYPOINT_INDICES.NOSE],
  [KEYPOINT_INDICES.NOSE, KEYPOINT_INDICES.RIGHT_EYE],
  [KEYPOINT_INDICES.RIGHT_EYE, KEYPOINT_INDICES.RIGHT_EAR],
  // Upper body
  [KEYPOINT_INDICES.LEFT_SHOULDER, KEYPOINT_INDICES.RIGHT_SHOULDER],
  [KEYPOINT_INDICES.LEFT_SHOULDER, KEYPOINT_INDICES.LEFT_ELBOW],
  [KEYPOINT_INDICES.LEFT_ELBOW, KEYPOINT_INDICES.LEFT_WRIST],
  [KEYPOINT_INDICES.RIGHT_SHOULDER, KEYPOINT_INDICES.RIGHT_ELBOW],
  [KEYPOINT_INDICES.RIGHT_ELBOW, KEYPOINT_INDICES.RIGHT_WRIST],
  // Torso
  [KEYPOINT_INDICES.LEFT_SHOULDER, KEYPOINT_INDICES.LEFT_HIP],
  [KEYPOINT_INDICES.RIGHT_SHOULDER, KEYPOINT_INDICES.RIGHT_HIP],
  [KEYPOINT_INDICES.LEFT_HIP, KEYPOINT_INDICES.RIGHT_HIP],
  // Lower body
  [KEYPOINT_INDICES.LEFT_HIP, KEYPOINT_INDICES.LEFT_KNEE],
  [KEYPOINT_INDICES.LEFT_KNEE, KEYPOINT_INDICES.LEFT_ANKLE],
  [KEYPOINT_INDICES.RIGHT_HIP, KEYPOINT_INDICES.RIGHT_KNEE],
  [KEYPOINT_INDICES.RIGHT_KNEE, KEYPOINT_INDICES.RIGHT_ANKLE]
];

/**
 * Default configuration for the pose detection module
 * @constant {Object}
 */
const DEFAULT_CONFIG = {
  modelType: 'lightning', // 'lightning' for speed, 'thunder' for accuracy
  videoWidth: 640,
  videoHeight: 480,
  minConfidence: 0.3,
  jointRadius: 6,
  lineWidth: 3,
  highConfidenceColor: '#00FF00',
  mediumConfidenceColor: '#FFFF00',
  lowConfidenceColor: '#FF0000',
  skeletonColor: '#00BFFF'
};

/**
 * PoseDetector class for managing pose detection functionality
 */
class PoseDetector {
  /**
   * Creates a new PoseDetector instance
   * @param {Object} config - Configuration options
   * @param {string} [config.modelType='lightning'] - MoveNet model type ('lightning' or 'thunder')
   * @param {number} [config.videoWidth=640] - Video width in pixels
   * @param {number} [config.videoHeight=480] - Video height in pixels
   * @param {number} [config.minConfidence=0.3] - Minimum confidence threshold for keypoints
   */
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.detector = null;
    this.video = null;
    this.canvas = null;
    this.ctx = null;
    this.isRunning = false;
    this.isInitialized = false;
    this.animationFrameId = null;
    this.onPoseDetected = null;
    this.loadingState = 'idle'; // 'idle', 'loading', 'ready', 'error'
    this.lastError = null;
  }

  /**
   * Initializes TensorFlow.js and loads the MoveNet model
   * @async
   * @returns {Promise<boolean>} True if initialization successful
   * @throws {Error} If TensorFlow.js or MoveNet fails to load
   */
  async initialize() {
    this.loadingState = 'loading';

    try {
      // Check if TensorFlow.js is available
      if (typeof tf === 'undefined') {
        throw new Error('TensorFlow.js is not loaded. Please include @tensorflow/tfjs script.');
      }

      // Check if pose-detection is available
      if (typeof poseDetection === 'undefined') {
        throw new Error('TensorFlow.js pose-detection is not loaded. Please include @tensorflow-models/pose-detection script.');
      }

      console.log('[PoseDetector] Initializing TensorFlow.js...');
      await tf.ready();
      console.log(`[PoseDetector] TensorFlow.js backend: ${tf.getBackend()}`);

      // Determine the model configuration
      const modelConfig = {
        modelType: this.config.modelType === 'thunder'
          ? poseDetection.movenet.modelType.SINGLEPOSE_THUNDER
          : poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
        enableSmoothing: true,
        minPoseScore: this.config.minConfidence
      };

      console.log(`[PoseDetector] Loading MoveNet ${this.config.modelType} model...`);
      this.detector = await poseDetection.createDetector(
        poseDetection.SupportedModels.MoveNet,
        modelConfig
      );

      this.isInitialized = true;
      this.loadingState = 'ready';
      console.log('[PoseDetector] Model loaded successfully');
      return true;

    } catch (error) {
      this.loadingState = 'error';
      this.lastError = error;
      console.error('[PoseDetector] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Sets up the webcam and video stream
   * @async
   * @param {HTMLVideoElement} videoElement - The video element to stream to
   * @returns {Promise<MediaStream>} The media stream object
   * @throws {Error} If camera permissions are denied or unavailable
   */
  async setupWebcam(videoElement) {
    if (!videoElement) {
      throw new Error('Video element is required');
    }

    this.video = videoElement;

    // Define video constraints with fallback options
    const constraints = {
      video: {
        width: { ideal: this.config.videoWidth, min: 320 },
        height: { ideal: this.config.videoHeight, min: 240 },
        facingMode: 'user',
        frameRate: { ideal: 30, min: 15 }
      },
      audio: false
    };

    try {
      console.log('[PoseDetector] Requesting camera permissions...');
      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      this.video.srcObject = stream;
      this.video.playsInline = true;

      // Wait for video to be ready
      await new Promise((resolve, reject) => {
        this.video.onloadedmetadata = () => {
          this.video.play()
            .then(resolve)
            .catch(reject);
        };
        this.video.onerror = reject;
      });

      // Update config with actual video dimensions
      this.config.videoWidth = this.video.videoWidth;
      this.config.videoHeight = this.video.videoHeight;

      console.log(`[PoseDetector] Webcam ready: ${this.config.videoWidth}x${this.config.videoHeight}`);
      return stream;

    } catch (error) {
      this.lastError = error;

      // Handle specific permission errors
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        throw new Error('Camera permission denied. Please allow camera access to use pose detection.');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        throw new Error('No camera found. Please connect a camera to use pose detection.');
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        throw new Error('Camera is in use by another application. Please close other apps using the camera.');
      } else if (error.name === 'OverconstrainedError') {
        // Try again with minimal constraints
        console.warn('[PoseDetector] Retrying with minimal constraints...');
        return this.setupWebcamFallback(videoElement);
      }

      throw error;
    }
  }

  /**
   * Fallback webcam setup with minimal constraints
   * @async
   * @param {HTMLVideoElement} videoElement - The video element
   * @returns {Promise<MediaStream>} The media stream
   * @private
   */
  async setupWebcamFallback(videoElement) {
    const minimalConstraints = {
      video: true,
      audio: false
    };

    const stream = await navigator.mediaDevices.getUserMedia(minimalConstraints);
    videoElement.srcObject = stream;
    videoElement.playsInline = true;

    await new Promise((resolve) => {
      videoElement.onloadedmetadata = () => {
        videoElement.play().then(resolve);
      };
    });

    this.config.videoWidth = videoElement.videoWidth;
    this.config.videoHeight = videoElement.videoHeight;

    return stream;
  }

  /**
   * Sets up the canvas for rendering
   * @param {HTMLCanvasElement} canvasElement - The canvas element for drawing
   */
  setupCanvas(canvasElement) {
    if (!canvasElement) {
      throw new Error('Canvas element is required');
    }

    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');

    // Match canvas size to video dimensions
    this.canvas.width = this.config.videoWidth;
    this.canvas.height = this.config.videoHeight;
  }

  /**
   * Detects pose from the current video frame
   * @async
   * @returns {Promise<Object|null>} Pose data with keypoints and confidence scores
   */
  async detectPose() {
    if (!this.isInitialized || !this.detector) {
      console.warn('[PoseDetector] Detector not initialized');
      return null;
    }

    if (!this.video || this.video.readyState < 2) {
      return null;
    }

    try {
      const poses = await this.detector.estimatePoses(this.video, {
        flipHorizontal: false
      });

      if (poses && poses.length > 0) {
        return this.processPose(poses[0]);
      }

      return null;

    } catch (error) {
      console.error('[PoseDetector] Detection error:', error);
      return null;
    }
  }

  /**
   * Processes raw pose data into a structured format
   * @param {Object} pose - Raw pose data from MoveNet
   * @returns {Object} Processed pose data
   * @private
   */
  processPose(pose) {
    const keypoints = pose.keypoints.map((kp, index) => ({
      index,
      name: this.getKeypointName(index),
      x: kp.x,
      y: kp.y,
      score: kp.score,
      isVisible: kp.score >= this.config.minConfidence
    }));

    // Calculate overall pose confidence
    const visibleKeypoints = keypoints.filter(kp => kp.isVisible);
    const overallConfidence = visibleKeypoints.length > 0
      ? visibleKeypoints.reduce((sum, kp) => sum + kp.score, 0) / visibleKeypoints.length
      : 0;

    return {
      keypoints,
      score: pose.score || overallConfidence,
      visibleKeypointCount: visibleKeypoints.length,
      totalKeypointCount: 17,
      timestamp: Date.now()
    };
  }

  /**
   * Gets the human-readable name for a keypoint index
   * @param {number} index - Keypoint index
   * @returns {string} Keypoint name
   */
  getKeypointName(index) {
    const names = [
      'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear',
      'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
      'left_wrist', 'right_wrist', 'left_hip', 'right_hip',
      'left_knee', 'right_knee', 'left_ankle', 'right_ankle'
    ];
    return names[index] || `keypoint_${index}`;
  }

  /**
   * Gets the color for a keypoint based on confidence score
   * @param {number} score - Confidence score (0-1)
   * @returns {string} Hex color string
   * @private
   */
  getConfidenceColor(score) {
    if (score >= 0.7) {
      return this.config.highConfidenceColor;
    } else if (score >= 0.4) {
      return this.config.mediumConfidenceColor;
    } else {
      return this.config.lowConfidenceColor;
    }
  }

  /**
   * Renders keypoints and skeleton on the canvas
   * @param {Object} poseData - Processed pose data from detectPose()
   */
  renderPose(poseData) {
    if (!this.ctx || !poseData) {
      return;
    }

    // Clear canvas
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw video frame (mirrored for user-facing camera)
    this.ctx.save();
    this.ctx.scale(-1, 1);
    this.ctx.drawImage(this.video, -this.canvas.width, 0, this.canvas.width, this.canvas.height);
    this.ctx.restore();

    // Draw skeleton connections first (so joints appear on top)
    this.drawSkeleton(poseData.keypoints);

    // Draw joints
    this.drawJoints(poseData.keypoints);
  }

  /**
   * Draws skeleton lines connecting keypoints
   * @param {Array} keypoints - Array of keypoint objects
   * @private
   */
  drawSkeleton(keypoints) {
    this.ctx.strokeStyle = this.config.skeletonColor;
    this.ctx.lineWidth = this.config.lineWidth;
    this.ctx.lineCap = 'round';

    for (const [startIdx, endIdx] of SKELETON_CONNECTIONS) {
      const startPoint = keypoints[startIdx];
      const endPoint = keypoints[endIdx];

      // Only draw if both points are visible
      if (startPoint.isVisible && endPoint.isVisible) {
        // Calculate average confidence for line opacity
        const avgScore = (startPoint.score + endPoint.score) / 2;
        this.ctx.globalAlpha = Math.max(0.3, avgScore);

        // Mirror x coordinates for user-facing view
        const startX = this.canvas.width - startPoint.x;
        const endX = this.canvas.width - endPoint.x;

        this.ctx.beginPath();
        this.ctx.moveTo(startX, startPoint.y);
        this.ctx.lineTo(endX, endPoint.y);
        this.ctx.stroke();
      }
    }

    this.ctx.globalAlpha = 1;
  }

  /**
   * Draws joint circles at keypoint positions
   * @param {Array} keypoints - Array of keypoint objects
   * @private
   */
  drawJoints(keypoints) {
    for (const keypoint of keypoints) {
      if (!keypoint.isVisible) {
        continue;
      }

      // Mirror x coordinate for user-facing view
      const x = this.canvas.width - keypoint.x;
      const y = keypoint.y;

      // Set color based on confidence
      const color = this.getConfidenceColor(keypoint.score);

      // Adjust opacity based on confidence
      this.ctx.globalAlpha = Math.max(0.4, keypoint.score);

      // Draw outer circle (border)
      this.ctx.beginPath();
      this.ctx.arc(x, y, this.config.jointRadius, 0, 2 * Math.PI);
      this.ctx.fillStyle = color;
      this.ctx.fill();

      // Draw inner circle (highlight)
      this.ctx.beginPath();
      this.ctx.arc(x, y, this.config.jointRadius * 0.5, 0, 2 * Math.PI);
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.fill();
    }

    this.ctx.globalAlpha = 1;
  }

  /**
   * Starts the real-time pose detection loop
   * @param {Function} [callback] - Optional callback function called with pose data each frame
   */
  startDetection(callback) {
    if (this.isRunning) {
      console.warn('[PoseDetector] Detection already running');
      return;
    }

    if (!this.isInitialized) {
      console.error('[PoseDetector] Cannot start detection: not initialized');
      return;
    }

    this.isRunning = true;
    this.onPoseDetected = callback;

    console.log('[PoseDetector] Starting detection loop');
    this.detectionLoop();
  }

  /**
   * Main detection loop using requestAnimationFrame
   * @private
   */
  async detectionLoop() {
    if (!this.isRunning) {
      return;
    }

    try {
      const poseData = await this.detectPose();

      if (poseData) {
        // Render the pose
        if (this.canvas) {
          this.renderPose(poseData);
        }

        // Call callback if provided
        if (this.onPoseDetected) {
          this.onPoseDetected(poseData);
        }
      }

    } catch (error) {
      console.error('[PoseDetector] Error in detection loop:', error);
    }

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(() => this.detectionLoop());
  }

  /**
   * Stops the pose detection loop
   */
  stopDetection() {
    this.isRunning = false;

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    console.log('[PoseDetector] Detection stopped');
  }

  /**
   * Cleans up resources and stops detection
   */
  dispose() {
    this.stopDetection();

    // Stop video stream
    if (this.video && this.video.srcObject) {
      const tracks = this.video.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      this.video.srcObject = null;
    }

    // Dispose detector
    if (this.detector) {
      this.detector.dispose();
      this.detector = null;
    }

    this.isInitialized = false;
    this.loadingState = 'idle';

    console.log('[PoseDetector] Resources disposed');
  }

  /**
   * Gets the current loading state
   * @returns {string} Current loading state ('idle', 'loading', 'ready', 'error')
   */
  getLoadingState() {
    return this.loadingState;
  }

  /**
   * Gets the last error that occurred
   * @returns {Error|null} Last error or null
   */
  getLastError() {
    return this.lastError;
  }

  /**
   * Checks if the detector is ready for use
   * @returns {boolean} True if ready
   */
  isReady() {
    return this.isInitialized && this.loadingState === 'ready';
  }

  /**
   * Gets a specific keypoint by name from pose data
   * @param {Object} poseData - Pose data from detectPose()
   * @param {string} name - Keypoint name (e.g., 'left_shoulder')
   * @returns {Object|null} Keypoint object or null if not found
   */
  getKeypointByName(poseData, name) {
    if (!poseData || !poseData.keypoints) {
      return null;
    }
    return poseData.keypoints.find(kp => kp.name === name) || null;
  }

  /**
   * Calculates the angle between three keypoints
   * @param {Object} pointA - First keypoint
   * @param {Object} pointB - Middle keypoint (vertex)
   * @param {Object} pointC - Third keypoint
   * @returns {number} Angle in degrees
   */
  calculateAngle(pointA, pointB, pointC) {
    if (!pointA || !pointB || !pointC) {
      return 0;
    }

    const radians = Math.atan2(pointC.y - pointB.y, pointC.x - pointB.x) -
                    Math.atan2(pointA.y - pointB.y, pointA.x - pointB.x);

    let angle = Math.abs(radians * 180.0 / Math.PI);

    if (angle > 180.0) {
      angle = 360.0 - angle;
    }

    return angle;
  }

  /**
   * Calculates the distance between two keypoints
   * @param {Object} pointA - First keypoint
   * @param {Object} pointB - Second keypoint
   * @returns {number} Distance in pixels
   */
  calculateDistance(pointA, pointB) {
    if (!pointA || !pointB) {
      return 0;
    }

    const dx = pointB.x - pointA.x;
    const dy = pointB.y - pointA.y;

    return Math.sqrt(dx * dx + dy * dy);
  }
}

// Export for ES modules
export {
  PoseDetector,
  KEYPOINT_INDICES,
  SKELETON_CONNECTIONS,
  DEFAULT_CONFIG
};

// Also make available globally for non-module usage
if (typeof window !== 'undefined') {
  window.PoseDetector = PoseDetector;
  window.KEYPOINT_INDICES = KEYPOINT_INDICES;
  window.SKELETON_CONNECTIONS = SKELETON_CONNECTIONS;
}
