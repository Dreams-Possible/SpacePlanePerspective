export type TrackingStatus =
  | "initializing"
  | "tracking"
  | "lost"
  | "unavailable";

export type ViewpointSource = "mouse-simulator" | "camera-eye-tracker";

export interface Vector3Meters {
  x: number;
  y: number;
  z: number;
}

export interface EyePose {
  position: Vector3Meters;
  confidence: number;
}

export interface EyePairPose {
  leftEye?: EyePose;
  rightEye?: EyePose;
  dominantEye?: "left" | "right" | "center";
}

export interface ViewpointSample {
  sampleId: number;
  timestampMs: number;
  source: ViewpointSource;
  status: TrackingStatus;
  centerEye: EyePose;
  eyes?: EyePairPose;
  metadata?: Record<string, number | string | boolean>;
}

export interface TrackingCapabilities {
  supportsCenterEye: boolean;
  supportsEyePair: boolean;
  supportsAbsoluteScale: boolean;
  requiresPermission: boolean;
  recommendedUpdateHz: number;
}

export type ViewpointListener = (sample: ViewpointSample) => void;

