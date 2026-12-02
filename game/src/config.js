// Lighthouse Loop: every tuning number, colour and the track shape in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. The whole circuit is visible in one frame,
// so the track's shape reads from a single screenshot.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** How far the camera's playfield is inset from the window edges is the renderer's job. */
export const TRACK = {
  /** Half the asphalt's width, in pixels. */
  halfWidth: 46,
  /** Control points of the closed loop, driven in this order (screen-clockwise). */
  points: [
    [640, 602],
    [880, 614],
    [1060, 560],
    [1132, 420],
    [1092, 272],
    [962, 172],
    [722, 142],
    [482, 152],
    [302, 202],
    [192, 322],
    [172, 462],
    [242, 572],
    [422, 606],
  ],
  /** Samples along the smoothed loop; more samples, smoother racing line. */
  samples: 640,
};

/** The four cars: name, colour, silhouette and a small handling personality. */
export const CARS = [
  { name: 'Ember', color: '#ff5347', dark: '#b3271e', body: 'coupe', accel: 400, top: 380, grip: 8.5 },
  { name: 'Marina', color: '#17c2b8', dark: '#0d7a74', body: 'hatch', accel: 392, top: 372, grip: 8.0 },
  { name: 'Violet', color: '#8b5cf6', dark: '#5b34b8', body: 'longtail', accel: 385, top: 388, grip: 7.6 },
  { name: 'Sunny', color: '#f5b301', dark: '#a87a00', body: 'openwheel', accel: 398, top: 366, grip: 9.0 },
];

export const CAR = { length: 38, width: 20, radius: 15 };

/** Boost pads: chevron strips painted on the straights; crossing one adds speed. */
export const BOOST_PADS = [
  { at: 0.055, boost: 150 },
  { at: 0.365, boost: 150 },
  { at: 0.72, boost: 150 },
];

/** Seconds the countdown lights hold before GO. */
export const COUNTDOWN = { light: 0.75, lights: 3 };

export const PALETTE = {
  backdrop: '#0d1b2e',
  sea: '#123a5c',
  seaDeep: '#0c2a44',
  sand: '#e8c98a',
  grass: '#5da24a',
  grassDark: '#4a8a3c',
  asphalt: '#3a3f4a',
  asphaltEdge: '#f4f6f8',
  kerbRed: '#e5484d',
  kerbWhite: '#f4f6f8',
  line: '#ffd166',
  text: '#f8fafc',
  muted: '#b8c4d0',
  panel: 'rgba(10, 22, 38, 0.82)',
  gold: '#ffd166',
  tyre: 'rgba(20, 20, 24, 0.45)',
  smoke: 'rgba(230, 230, 225, 0.5)',
  dust: 'rgba(232, 201, 138, 0.55)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'lighthouse-loop.best-ms';
