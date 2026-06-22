export interface ScreenWindow {
  widthMeters: number;
  heightMeters: number;
  nearMeters: number;
  farMeters: number;
}

export const defaultScreenWindow: ScreenWindow = {
  widthMeters: 0.6,
  heightMeters: 0.34,
  nearMeters: 0.03,
  farMeters: 20,
};

