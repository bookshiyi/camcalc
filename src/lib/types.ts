export type BarcodeKind = '1D' | '2D';
export type Orientation = 'landscape' | 'portrait';
export type Status = 'pass' | 'warn' | 'fail';

export interface BarcodeSettings {
  presetId: string;
  kind: BarcodeKind;
  /** Narrow bar width (1D) or module size (2D), in millimetres. */
  moduleMm: number;
  /** Symbol width / height, excluding quiet zones. */
  widthMm: number;
  heightMm: number;
  orientation: Orientation;
  /** Maximum barcode position offset per axis (quiet-zone / placement allowance). */
  positionOffsetMm: number;
}

export interface CustomSensor {
  widthPx: number;
  heightPx: number;
  pixelPitchUm: number;
}

export interface OpticsSettings {
  workingDistanceMm: number;
  focalLengthMm: number;
  fNumber: number;
  sensorId: string;
  customSensor: CustomSensor;
  lensFormatId: string;
  /** Extra field of view around the symbol, in percent. */
  fovMarginPct: number;
  /** Permissible circle of confusion, in pixels. */
  cocPx: number;
  /** Illumination wavelength in nanometres (red barcode light ≈ 630–660). */
  wavelengthNm: number;
}

export interface AcquisitionSettings {
  fps: number;
  bitDepth: number;
  interfaceId: string;
}

export interface RequirementSettings {
  pixelsPerModule: number;
  /** Fixed-plane depth requirement, or extra margin on top of the height range. */
  depthOfFieldMm: number;
}

export type HeightMode = 'fixed' | 'range';

export interface HeightSettings {
  mode: HeightMode;
  /** Distance from the lens front to the parcel support surface. */
  mountingHeightMm: number;
  /** Package length along the logistics direction, in millimetres. */
  packageLengthMm: number;
  /** Package width across the logistics direction, in millimetres. */
  packageWidthMm: number;
  /** Package top surface above the support surface, lower bound. */
  minHeightMm: number;
  /** Package top surface above the support surface, upper bound. */
  maxHeightMm: number;
}

export interface Inputs {
  barcode: BarcodeSettings;
  optics: OpticsSettings;
  acquisition: AcquisitionSettings;
  requirement: RequirementSettings;
  height: HeightSettings;
}

export type SectionKey = keyof Inputs;

export type UpdateInputs = <K extends SectionKey>(
  section: K,
  patch: Partial<Inputs[K]>,
) => void;

export interface Constraint {
  id: string;
  label: string;
  status: Status;
  value: string;
  hint?: string;
}

export interface SensorReadout {
  label: string;
  vendor: string;
  widthPx: number;
  heightPx: number;
  pixelPitchUm: number;
  widthMm: number;
  heightMm: number;
  diagonalMm: number;
}

export interface BandwidthReadout {
  rawMBps: number;
  effectiveMBps: number;
  capacityMBps: number;
  utilizationPct: number;
  maxFps: number;
  storageGBPerHour: number;
  interfaceLabel: string;
  fps: number;
  bitDepth: number;
}

export interface HeightAnalysis {
  mountingHeightMm: number;
  packageLengthMm: number;
  packageWidthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
  rangeMm: number;
  focusHeightMm: number;
  nearWorkingDistanceMm: number;
  farWorkingDistanceMm: number;
  focusWorkingDistanceMm: number;
  dofRequirementMm: number;
  nearFov: {
    widthMm: number;
    heightMm: number;
  };
  farObjectPerPixelMm: number;
  farPixelsPerModule: number;
  nearObjectPerPixelMm: number;
  nearCoverageRatio: number;
  farPpmRatio: number;
  dofRatio: number;
  diffractionRatio: number;
  requiredFNumberForCurrent: number | null;
  dofMinFNumber: number | null;
  diffractionMaxFNumber: number | null;
  fixedApertureFeasible: boolean;
  status: Status;
}

export interface CalcResult {
  valid: boolean;
  sensor: SensorReadout;
  focalLengthMm: number;
  workingDistanceMm: number;
  fNumber: number;
  magnification: number;
  fov: {
    widthMm: number;
    heightMm: number;
    hAngleDeg: number;
    vAngleDeg: number;
  };
  symbol: {
    widthMm: number;
    heightMm: number;
  };
  requiredFov: {
    widthMm: number;
    heightMm: number;
  };
  objectPerPixelMm: number;
  pixelsPerModule: number;
  pixelsAcrossSymbol: {
    width: number;
    height: number;
  };
  requiredPixels: {
    width: number;
    height: number;
  };
  dofMm: number;
  diffraction: {
    airyDiskUm: number;
    ratio: number;
  };
  bandwidth: BandwidthReadout;
  lensImageCircleMm: number;
  lensFormatLabel: string;
  requirements: {
    pixelsPerModule: number;
    depthOfFieldMm: number;
    fovMarginPct: number;
    cocPx: number;
    quietZoneMm: number;
    positionOffsetMm: number;
  };
  feasible: {
    focalMinMm: number;
    focalMaxMm: number;
    magnificationMin: number;
    magnificationMax: number;
  } | null;
  recommendedFocalMm: number | null;
  recommendedFNumber: number | null;
  recommendedWorkingDistance: {
    minMm: number;
    maxMm: number;
  } | null;
  height: HeightAnalysis | null;
  checks: Constraint[];
  overall: Status;
  counts: {
    pass: number;
    warn: number;
    fail: number;
  };
  message: string;
}
