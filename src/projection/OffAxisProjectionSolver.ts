import { Matrix4, Vector3 } from "three";
import type { ViewpointSample } from "../types/viewpoint";
import type { ScreenWindow } from "./ScreenWindow";

export interface ProjectionInput {
  screen: ScreenWindow;
  viewpoint: ViewpointSample;
}

export interface ProjectionDebugFrustum {
  left: number;
  right: number;
  top: number;
  bottom: number;
  near: number;
  far: number;
}

export interface ProjectionFrame {
  cameraPosition: Vector3;
  viewTarget: Vector3;
  projectionMatrix: Matrix4;
  debugFrustum: ProjectionDebugFrustum;
}

export class OffAxisProjectionSolver {
  solve(input: ProjectionInput): ProjectionFrame {
    const { screen, viewpoint } = input;
    const eye = viewpoint.centerEye.position;
    const eyeZ = Math.max(eye.z, screen.nearMeters + 0.01);
    const halfWidth = screen.widthMeters / 2;
    const halfHeight = screen.heightMeters / 2;

    const left = (screen.nearMeters * (-halfWidth - eye.x)) / eyeZ;
    const right = (screen.nearMeters * (halfWidth - eye.x)) / eyeZ;
    const bottom = (screen.nearMeters * (-halfHeight - eye.y)) / eyeZ;
    const top = (screen.nearMeters * (halfHeight - eye.y)) / eyeZ;

    const projectionMatrix = new Matrix4().makePerspective(
      left,
      right,
      top,
      bottom,
      screen.nearMeters,
      screen.farMeters,
    );

    return {
      cameraPosition: new Vector3(eye.x, eye.y, eyeZ),
      viewTarget: new Vector3(eye.x, eye.y, 0),
      projectionMatrix,
      debugFrustum: {
        left,
        right,
        top,
        bottom,
        near: screen.nearMeters,
        far: screen.farMeters,
      },
    };
  }
}

