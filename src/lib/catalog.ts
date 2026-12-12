import type {
  BarcodeKind,
  CustomSensor,
  Inputs,
  SensorReadout,
} from './types';

export interface SensorPreset {
  id: string;
  label: string;
  vendor: string;
  widthPx: number;
  heightPx: number;
  pixelPitchUm: number;
}

export interface LensFormatPreset {
  id: string;
  label: string;
  imageCircleMm: number;
}

export interface InterfacePreset {
  id: string;
  label: string;
  capacityMBps: number;
  overhead: number;
}

export interface BarcodePreset {
  id: string;
  label: string;
  kind: BarcodeKind;
  moduleMm: number;
  widthMm: number;
  heightMm: number;
}

/**
 * Representative industrial sensors. Values are typical datasheet figures;
 * always confirm against the exact camera model before ordering hardware.
 */
export const SENSORS: SensorPreset[] = [
  {
    id: 'imx287',
    label: '1/2.9" · 0.4 MP',
    vendor: 'Sony IMX287',
    widthPx: 720,
    heightPx: 540,
    pixelPitchUm: 6.9,
  },
  {
    id: 'imx174',
    label: '1/1.8" · 2.3 MP',
    vendor: 'Sony IMX174',
    widthPx: 1936,
    heightPx: 1216,
    pixelPitchUm: 5.86,
  },
  {
    id: 'imx178',
    label: '1/1.8" · 6.3 MP',
    vendor: 'Sony IMX178',
    widthPx: 3072,
    heightPx: 2048,
    pixelPitchUm: 2.4,
  },
  {
    id: 'imx264',
    label: '2/3" · 5.0 MP',
    vendor: 'Sony IMX264',
    widthPx: 2448,
    heightPx: 2048,
    pixelPitchUm: 3.45,
  },
  {
    id: 'imx304',
    label: '1.1" · 12.3 MP',
    vendor: 'Sony IMX304',
    widthPx: 4096,
    heightPx: 3000,
    pixelPitchUm: 3.45,
  },
  {
    id: 'imx183',
    label: '1" · 20.0 MP',
    vendor: 'Sony IMX183',
    widthPx: 5472,
    heightPx: 3648,
    pixelPitchUm: 2.4,
  },
  {
    id: 'imx530',
    label: '1.2" · 24.5 MP',
    vendor: 'Sony IMX530',
    widthPx: 5328,
    heightPx: 4608,
    pixelPitchUm: 2.74,
  },
  {
    id: 'aps-c',
    label: 'APS-C · 26.0 MP',
    vendor: 'Sony IMX571',
    widthPx: 6244,
    heightPx: 4168,
    pixelPitchUm: 3.76,
  },
];

export const LENS_FORMATS: LensFormatPreset[] = [
  { id: 'third', label: '1/3" 镜头', imageCircleMm: 6 },
  { id: 'half', label: '1/2" 镜头', imageCircleMm: 8 },
  { id: 'two-thirds', label: '2/3" 镜头', imageCircleMm: 11.2 },
  { id: 'one', label: '1" 镜头', imageCircleMm: 16 },
  { id: 'one-one', label: '1.1" 镜头', imageCircleMm: 17.6 },
  { id: 'four-thirds', label: '4/3" 镜头', imageCircleMm: 21.6 },
  { id: 'aps-c', label: 'APS-C 镜头', imageCircleMm: 28.2 },
  { id: 'full-frame', label: '全画幅镜头', imageCircleMm: 43.3 },
];

export const INTERFACES: InterfacePreset[] = [
  {
    id: 'gige',
    label: 'GigE Vision · 1GbE',
    capacityMBps: 118,
    overhead: 1.1,
  },
  {
    id: 'usb3',
    label: 'USB 3.0 · 5Gbps',
    capacityMBps: 380,
    overhead: 1.08,
  },
  {
    id: 'usb31',
    label: 'USB 3.1 Gen2 · 10Gbps',
    capacityMBps: 900,
    overhead: 1.05,
  },
  {
    id: '10gige',
    label: '10GigE · 10GbE',
    capacityMBps: 1100,
    overhead: 1.05,
  },
  {
    id: 'camera-link',
    label: 'Camera Link Full',
    capacityMBps: 680,
    overhead: 1.05,
  },
  {
    id: 'cxp12',
    label: 'CoaXPress 12',
    capacityMBps: 1150,
    overhead: 1.05,
  },
];

export const BARCODE_PRESETS: BarcodePreset[] = [
  {
    id: 'code128',
    label: 'Code 128 · 一维',
    kind: '1D',
    moduleMm: 0.25,
    widthMm: 40,
    heightMm: 15,
  },
  {
    id: 'ean13',
    label: 'EAN-13 · 一维',
    kind: '1D',
    moduleMm: 0.33,
    widthMm: 31.35,
    heightMm: 22.85,
  },
  {
    id: 'qr',
    label: 'QR Code · 二维',
    kind: '2D',
    moduleMm: 0.5,
    widthMm: 12.5,
    heightMm: 12.5,
  },
  {
    id: 'datamatrix',
    label: 'DataMatrix · 二维',
    kind: '2D',
    moduleMm: 0.3,
    widthMm: 4.8,
    heightMm: 4.8,
  },
  {
    id: 'custom',
    label: '自定义',
    kind: '1D',
    moduleMm: 0.25,
    widthMm: 40,
    heightMm: 15,
  },
];

export const STANDARD_FOCALS = [4, 6, 8, 12, 16, 20, 25, 35, 50, 75, 100];

export const STANDARD_F_NUMBERS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22, 32];

export function resolveSensor(
  sensorId: string,
  customSensor: CustomSensor,
): SensorReadout {
  const preset =
    SENSORS.find((sensor) => sensor.id === sensorId) ??
    (SENSORS.find((sensor) => sensor.id === 'imx264') as SensorPreset);

  const widthPx = sensorId === 'custom' ? customSensor.widthPx : preset.widthPx;
  const heightPx =
    sensorId === 'custom' ? customSensor.heightPx : preset.heightPx;
  const pixelPitchUm =
    sensorId === 'custom' ? customSensor.pixelPitchUm : preset.pixelPitchUm;
  const widthMm = (widthPx * pixelPitchUm) / 1000;
  const heightMm = (heightPx * pixelPitchUm) / 1000;

  return {
    label: sensorId === 'custom' ? '自定义传感器' : preset.label,
    vendor: sensorId === 'custom' ? 'Custom' : preset.vendor,
    widthPx,
    heightPx,
    pixelPitchUm,
    widthMm,
    heightMm,
    diagonalMm: Math.hypot(widthMm, heightMm),
  };
}

export function resolveLensFormat(id: string): LensFormatPreset {
  return (
    LENS_FORMATS.find((format) => format.id === id) ??
    (LENS_FORMATS.find((format) => format.id === 'one') as LensFormatPreset)
  );
}

export function resolveInterface(id: string): InterfacePreset {
  return (
    INTERFACES.find((item) => item.id === id) ??
    (INTERFACES.find((item) => item.id === 'gige') as InterfacePreset)
  );
}

export function createDefaultInputs(): Inputs {
  return {
    barcode: {
      presetId: 'code128',
      kind: '1D',
      moduleMm: 0.25,
      widthMm: 40,
      heightMm: 15,
      orientation: 'landscape',
      positionOffsetMm: 0,
    },
    optics: {
      workingDistanceMm: 400,
      focalLengthMm: 25,
      fNumber: 8,
      sensorId: 'imx264',
      customSensor: {
        widthPx: 2448,
        heightPx: 2048,
        pixelPitchUm: 3.45,
      },
      lensFormatId: 'one',
      fovMarginPct: 20,
      cocPx: 2,
      wavelengthNm: 630,
    },
    acquisition: {
      fps: 15,
      bitDepth: 8,
      interfaceId: 'gige',
    },
    requirement: {
      pixelsPerModule: 4,
      depthOfFieldMm: 5,
    },
    height: {
      mode: 'fixed',
      mountingHeightMm: 600,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 300,
    },
  };
}

/**
 * The product is deliberately single-mode now: a static logistics read cell
 * with a fixed camera and varying parcel heights. No conveyor speed, exposure
 * timing or trigger-rate modelling is exposed.
 */
export function createLogisticsInputs(): Inputs {
  const base = createDefaultInputs();
  return {
    ...base,
    barcode: {
      ...base.barcode,
      presetId: 'code128',
      kind: '1D',
      moduleMm: 1,
      widthMm: 70,
      heightMm: 25,
      orientation: 'landscape',
      positionOffsetMm: 5,
    },
    optics: {
      ...base.optics,
      workingDistanceMm: 700,
      focalLengthMm: 20,
      fNumber: 16,
      sensorId: 'imx264',
      lensFormatId: 'one',
      fovMarginPct: 20,
      cocPx: 2,
      wavelengthNm: 630,
    },
    acquisition: {
      fps: 30,
      bitDepth: 8,
      interfaceId: '10gige',
    },
    requirement: {
      pixelsPerModule: 4,
      depthOfFieldMm: 5,
    },
    height: {
      mode: 'range',
      mountingHeightMm: 900,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 300,
    },
  };
}
