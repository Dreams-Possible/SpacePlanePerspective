import { Matrix4, Vector3 } from "three";
import type { Viewpoint } from "../domain/viewpoint";

export interface Screen2DConfig {
  widthMeters: number;
  heightMeters: number;
  nearMeters: number;
  farMeters: number;
}

export interface RenderView {
  cameraPosition: Vector3;
  projectionMatrix4x4: Matrix4;
}

export const defaultScreen2DConfig: Screen2DConfig = {
  widthMeters: 0.6,
  heightMeters: 0.34,
  nearMeters: 0.03,
  farMeters: 20,
};

export class Screen2D {
  constructor(private readonly config: Screen2DConfig) {}

  createRenderView(viewpoint: Viewpoint): RenderView {
    const eye = viewpoint.position;
    const eyeZ = Math.max(eye.z, this.config.nearMeters + 0.01);
    const halfWidth = this.config.widthMeters / 2;
    const halfHeight = this.config.heightMeters / 2;

    const left = (this.config.nearMeters * (-halfWidth - eye.x)) / eyeZ;
    const right = (this.config.nearMeters * (halfWidth - eye.x)) / eyeZ;
    const bottom = (this.config.nearMeters * (-halfHeight - eye.y)) / eyeZ;
    const top = (this.config.nearMeters * (halfHeight - eye.y)) / eyeZ;

    return {
      cameraPosition: new Vector3(eye.x, eye.y, eyeZ),
      projectionMatrix4x4: new Matrix4().makePerspective(
        left,
        right,
        top,
        bottom,
        this.config.nearMeters,
        this.config.farMeters,
      ),
    };
  }

  getConfig(): Screen2DConfig {
    return this.config;
  }
}

