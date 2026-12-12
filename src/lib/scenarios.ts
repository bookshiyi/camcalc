import { createDefaultInputs } from './catalog';
import type { Inputs } from './types';

export interface Scenario {
  id: string;
  label: string;
  description: string;
  inputs: Inputs;
}

function scenario(
  id: string,
  label: string,
  description: string,
  patch: (base: Inputs) => Inputs,
): Scenario {
  return { id, label, description, inputs: patch(createDefaultInputs()) };
}

export const SCENARIOS: Scenario[] = [
  scenario(
    'baseline',
    '产线读码',
    '5MP · 25mm · 400mm WD',
    (base) => base,
  ),
  scenario(
    'logistics',
    '物流高速',
    '20mm · 1.8m/s · 货高 100–300 mm',
    (base) => ({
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
      motion: {
        speedMmPerS: 1800,
        exposureUs: 30,
        packagePitchMm: 700,
      },
      acquisition: {
        fps: 30,
        bitDepth: 8,
        interfaceId: '10gige',
        allowedBlurPx: 1,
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
    }),
  ),
  scenario(
    'electronics',
    '精密电子',
    '20MP · 50mm · 50µm 码',
    (base) => ({
      ...base,
      barcode: {
        ...base.barcode,
        presetId: 'datamatrix',
        kind: '2D',
        moduleMm: 0.1,
        widthMm: 4.8,
        heightMm: 4.8,
        orientation: 'landscape',
        positionOffsetMm: 0,
      },
      optics: {
        ...base.optics,
        workingDistanceMm: 150,
        focalLengthMm: 50,
        fNumber: 11,
        sensorId: 'imx183',
        lensFormatId: 'one',
        fovMarginPct: 30,
        cocPx: 2,
      },
      motion: {
        speedMmPerS: 50,
        exposureUs: 50,
        packagePitchMm: 300,
      },
      acquisition: {
        fps: 20,
        bitDepth: 8,
        interfaceId: '10gige',
        allowedBlurPx: 1,
      },
      requirement: {
        pixelsPerModule: 6,
        depthOfFieldMm: 0.5,
      },
      height: {
        ...base.height,
        mode: 'fixed',
      },
    }),
  ),
];

export const DEFAULT_SCENARIO_ID = 'baseline';
