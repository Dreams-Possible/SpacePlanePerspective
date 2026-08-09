export interface Vector3Meters {
  x: number;
  y: number;
  z: number;
}

export interface Viewpoint {
  position: Vector3Meters;
}

export type ViewpointListener = (viewpoint: Viewpoint) => void;

