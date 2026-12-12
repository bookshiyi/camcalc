import { describe, expect, it } from 'vitest';
import { createDefaultInputs, resolveInterface } from './catalog';
import { calculate, orientedSymbol } from './calc';
import { SCENARIOS } from './scenarios';

describe('calculate', () => {
  it('computes the baseline production scenario from the thin-lens model', () => {
    const inputs = createDefaultInputs();
    const result = calculate(inputs);
    const magnification = 25 / (400 - 25);
    const sensorWidthMm = (2448 * 3.45) / 1000;
    const sensorHeightMm = (2048 * 3.45) / 1000;
    const pitchMm = 3.45 / 1000;

    expect(result.valid).toBe(true);
    expect(result.magnification).toBeCloseTo(magnification, 8);
    expect(result.fov.widthMm).toBeCloseTo(sensorWidthMm / magnification, 6);
    expect(result.fov.heightMm).toBeCloseTo(sensorHeightMm / magnification, 6);
    expect(result.objectPerPixelMm).toBeCloseTo(pitchMm / magnification, 8);
    expect(result.pixelsPerModule).toBeCloseTo(
      (0.25 * magnification) / pitchMm,
      6,
    );
    expect(result.requirements.quietZoneMm).toBeCloseTo(5, 8);
    expect(result.requiredPixels).toEqual({ width: 848, height: 288 });
    expect(result.overall).toBe('pass');
  });

  it('derives required pixels from the field-of-view margin and pixels per module', () => {
    const inputs = createDefaultInputs();
    inputs.barcode.widthMm = 20;
    inputs.barcode.heightMm = 10;
    inputs.optics.fovMarginPct = 25;
    inputs.requirement.pixelsPerModule = 5;

    const result = calculate(inputs);

    // 1D quiet zone is 20X (5 mm); position offset is zero by default.
    expect(result.requiredPixels.width).toBe(
      Math.ceil((((20 * 1.25 + 5) / 0.25) * 5)),
    );
    expect(result.requiredPixels.height).toBe(
      Math.ceil((((10 * 1.25) / 0.25) * 5)),
    );
  });

  it('swaps symbol and required field of view for portrait orientation', () => {
    const landscape = createDefaultInputs();
    const portrait = createDefaultInputs();
    portrait.barcode.orientation = 'portrait';

    const landscapeResult = calculate(landscape);
    const portraitResult = calculate(portrait);

    expect(orientedSymbol(portrait.barcode)).toEqual({
      widthMm: 15,
      heightMm: 40,
    });
    expect(portraitResult.requiredFov.widthMm).toBeCloseTo(18, 8);
    expect(portraitResult.requiredFov.heightMm).toBeCloseTo(53, 8);
    expect(portraitResult.fov.widthMm).toBeCloseTo(
      landscapeResult.fov.widthMm,
      8,
    );
  });

  it('returns an explicit failure when working distance is not greater than focal length', () => {
    const inputs = createDefaultInputs();
    inputs.optics.workingDistanceMm = 20;
    inputs.optics.focalLengthMm = 25;

    const result = calculate(inputs);

    expect(result.valid).toBe(false);
    expect(result.overall).toBe('fail');
    expect(result.checks[0].id).toBe('working-distance');
    expect(result.recommendedFocalMm).toBeNull();
  });

  it('fails the field-of-view check with a long lens', () => {
    const inputs = createDefaultInputs();
    inputs.optics.focalLengthMm = 100;

    const result = calculate(inputs);

    expect(result.valid).toBe(true);
    expect(result.fov.widthMm).toBeLessThan(result.requiredFov.widthMm);
    expect(result.checks.find((item) => item.id === 'fov')?.status).toBe(
      'fail',
    );
    expect(result.overall).toBe('fail');
  });

  it('computes a feasible focal range and recommends a standard lens inside it', () => {
    const inputs = createDefaultInputs();
    const result = calculate(inputs);
    const feasible = result.feasible;

    expect(feasible).not.toBeNull();
    if (!feasible) return;

    expect(feasible.focalMinMm).toBeLessThan(feasible.focalMaxMm);
    expect(result.recommendedFocalMm).not.toBeNull();
    expect(result.recommendedFocalMm as number).toBeGreaterThanOrEqual(
      feasible.focalMinMm,
    );
    expect(result.recommendedFocalMm as number).toBeLessThanOrEqual(
      feasible.focalMaxMm,
    );
    expect(result.recommendedWorkingDistance).not.toBeNull();
  });

  it('computes depth of field with the selected aperture and circle of confusion', () => {
    const inputs = createDefaultInputs();
    const result = calculate(inputs);
    const pitchMm = 3.45 / 1000;
    const expected =
      (2 * 8 * (2 * pitchMm) * (1 + result.magnification)) /
      result.magnification ** 2;

    expect(result.dofMm).toBeCloseTo(expected, 8);
  });

  it('estimates motion blur in pixels and exposure time limit', () => {
    const inputs = createDefaultInputs();
    inputs.motion.speedMmPerS = 500;
    inputs.motion.exposureUs = 500;

    const result = calculate(inputs);
    const expectedBlurMm = 500 * 500 * 1e-6;
    const expectedBlurPx = expectedBlurMm / result.objectPerPixelMm;

    expect(result.blur.mm).toBeCloseTo(expectedBlurMm, 10);
    expect(result.blur.px).toBeCloseTo(expectedBlurPx, 10);
    expect(result.blur.px).toBeGreaterThan(1);
    expect(result.checks.find((item) => item.id === 'blur')?.status).toBe(
      'fail',
    );
    expect(result.blur.maxExposureUs).toBeCloseTo(
      (1 * result.objectPerPixelMm / 500) * 1e6,
      6,
    );
  });

  it('computes interface throughput and maximum frame rate', () => {
    const inputs = createDefaultInputs();
    const result = calculate(inputs);
    const rawMBps = (2448 * 2048 * 8 * 15) / 8 / 1e6;
    const gige = resolveInterface('gige');

    expect(result.bandwidth.rawMBps).toBeCloseTo(rawMBps, 8);
    expect(result.bandwidth.effectiveMBps).toBeCloseTo(
      rawMBps * gige.overhead,
      8,
    );
    expect(result.bandwidth.maxFps).toBeCloseTo(
      ((gige.capacityMBps / gige.overhead) * 8e6) / (2448 * 2048 * 8),
      6,
    );
    expect(result.bandwidth.storageGBPerHour).toBeCloseTo(
      ((rawMBps * gige.overhead) * 3600) / 1000,
      6,
    );
  });

  it('fails the bandwidth check when the interface is saturated', () => {
    const inputs = createDefaultInputs();
    inputs.acquisition.fps = 120;

    const result = calculate(inputs);

    expect(result.bandwidth.utilizationPct).toBeGreaterThan(100);
    expect(
      result.checks.find((item) => item.id === 'bandwidth')?.status,
    ).toBe('fail');
    expect(result.overall).toBe('fail');
  });

  it('warns when the lens image circle only just covers the sensor', () => {
    const inputs = createDefaultInputs();
    inputs.optics.lensFormatId = 'two-thirds';

    const result = calculate(inputs);

    expect(
      result.checks.find((item) => item.id === 'lens')?.status,
    ).toBe('warn');
  });

  it('reports an infeasible focal range when resolution and field of view conflict', () => {
    const inputs = createDefaultInputs();
    inputs.optics.sensorId = 'imx287';
    inputs.optics.customSensor = {
      widthPx: 720,
      heightPx: 540,
      pixelPitchUm: 6.9,
    };
    inputs.optics.workingDistanceMm = 50;
    inputs.optics.focalLengthMm = 12;
    inputs.requirement.pixelsPerModule = 8;

    const result = calculate(inputs);

    expect(result.feasible).toBeNull();
    expect(
      result.checks.find((item) => item.id === 'focal-range')?.status,
    ).toBe('fail');
  });

  it('keeps the legacy fixed-plane height mode disabled by default', () => {
    const result = calculate(createDefaultInputs());

    expect(result.height).toBeNull();
    expect(result.recommendedFNumber).toBeNull();
    expect(result.recommendedWorkingDistance).not.toBeNull();
  });

  it('evaluates the logistics height range at near and far working distances', () => {
    const logistics = SCENARIOS.find((item) => item.id === 'logistics');
    expect(logistics).toBeDefined();
    if (!logistics) return;

    const result = calculate(logistics.inputs);
    const height = result.height;

    expect(result.valid).toBe(true);
    expect(height).not.toBeNull();
    if (!height) return;

    expect(result.workingDistanceMm).toBeCloseTo(700, 8);
    expect(height.nearWorkingDistanceMm).toBeCloseTo(600, 8);
    expect(height.farWorkingDistanceMm).toBeCloseTo(800, 8);
    expect(height.focusWorkingDistanceMm).toBeCloseTo(700, 8);
    expect(height.rangeMm).toBe(200);
    expect(height.dofRequirementMm).toBe(205);
    expect(height.nearFov.widthMm).toBeCloseTo(244.92, 1);
    expect(height.farPixelsPerModule).toBeCloseTo(7.43, 1);
    expect(height.diffractionRatio).toBeCloseTo(0.96, 1);
    expect(height.status).toBe('warn');
    expect(result.overall).toBe('warn');
    expect(result.recommendedFocalMm).toBe(20);
    expect(result.recommendedFNumber).toBe(16);
    expect(result.requirements.quietZoneMm).toBe(20);
  });

  it('checks field of view at the nearest package and pixels/module at the farthest package', () => {
    const inputs = createDefaultInputs();
    inputs.height = {
      mode: 'range',
      mountingHeightMm: 900,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 800,
    };
    inputs.optics.focalLengthMm = 25;
    inputs.barcode.moduleMm = 0.5;
    inputs.barcode.widthMm = 70;
    inputs.barcode.heightMm = 25;

    const result = calculate(inputs);

    expect(result.valid).toBe(true);
    expect(result.workingDistanceMm).toBeCloseTo(450, 8);
    expect(result.height?.nearWorkingDistanceMm).toBeCloseTo(100, 8);
    expect(result.height?.nearFov.widthMm).toBeCloseTo(25.34, 1);
    expect(result.checks.find((item) => item.id === 'fov')?.status).toBe(
      'fail',
    );
    expect(result.checks.find((item) => item.id === 'ppm')?.status).toBe(
      'warn',
    );
    expect(result.overall).toBe('fail');
  });

  it('falls back to dynamic focus when the height range exceeds every fixed aperture', () => {
    const inputs = createDefaultInputs();
    inputs.height = {
      mode: 'range',
      mountingHeightMm: 1400,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 700,
    };
    inputs.optics.focalLengthMm = 35;
    inputs.optics.fNumber = 8;
    inputs.barcode.moduleMm = 0.5;
    inputs.barcode.widthMm = 70;
    inputs.barcode.heightMm = 25;

    const result = calculate(inputs);

    expect(result.valid).toBe(true);
    expect(result.height?.rangeMm).toBe(600);
    expect(result.height?.dofRequirementMm).toBe(605);
    expect(result.height?.requiredFNumberForCurrent).toBeNull();
    expect(result.height?.fixedApertureFeasible).toBe(false);
    expect(result.height?.dofMinFNumber).toBeNull();
    expect(result.recommendedFocalMm).toBe(50);
    expect(result.recommendedFNumber).toBeNull();
    expect(result.checks.find((item) => item.id === 'dof')?.status).toBe(
      'fail',
    );
    expect(result.overall).toBe('fail');
  });

  it('rejects a mounting height below the maximum package height', () => {
    const inputs = createDefaultInputs();
    inputs.height = {
      mode: 'range',
      mountingHeightMm: 250,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 300,
    };

    const result = calculate(inputs);

    expect(result.valid).toBe(false);
    expect(result.height).toBeNull();
    expect(result.checks[0].label).toBe('安装高度 / 高度范围');
    expect(result.overall).toBe('fail');
  });

  it('adds the quiet zone and both-sided position offset to the required field of view', () => {
    const inputs = createDefaultInputs();
    inputs.barcode.positionOffsetMm = 5;

    const result = calculate(inputs);

    expect(result.requirements.quietZoneMm).toBeCloseTo(5, 8);
    expect(result.requirements.positionOffsetMm).toBe(5);
    expect(result.requiredFov.widthMm).toBeCloseTo(63, 8);
    expect(result.requiredPixels.width).toBe(1008);
  });

  it('flags diffraction when a high F# is used to cover the height range', () => {
    const inputs = createDefaultInputs();
    inputs.height = {
      mode: 'range',
      mountingHeightMm: 900,
      packageLengthMm: 600,
      packageWidthMm: 400,
      minHeightMm: 100,
      maxHeightMm: 300,
    };
    inputs.optics.focalLengthMm = 25;
    inputs.optics.fNumber = 22;
    inputs.barcode.moduleMm = 0.5;
    inputs.barcode.widthMm = 70;
    inputs.barcode.heightMm = 25;
    inputs.barcode.positionOffsetMm = 5;

    const result = calculate(inputs);

    expect(result.valid).toBe(true);
    expect(result.height?.diffractionRatio).toBeGreaterThan(1.2);
    expect(result.height?.fixedApertureFeasible).toBe(false);
    expect(result.recommendedFNumber).toBeNull();
    expect(
      result.checks.find((item) => item.id === 'diffraction')?.status,
    ).toBe('fail');
    expect(result.overall).toBe('fail');
  });

  it('checks the camera frame rate against the logistics trigger rate', () => {
    const inputs = createDefaultInputs();
    inputs.motion.speedMmPerS = 1800;
    inputs.motion.packagePitchMm = 700;
    inputs.acquisition.fps = 2;

    const result = calculate(inputs);

    expect(result.checks.find((item) => item.id === 'trigger')?.status).toBe(
      'fail',
    );
    expect(result.overall).toBe('fail');
  });
});
