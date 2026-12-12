import {
  resolveInterface,
  resolveLensFormat,
  resolveSensor,
  STANDARD_FOCALS,
  STANDARD_F_NUMBERS,
} from './catalog';
import { fmt, fmtDimension, fmtMm } from './format';
import type {
  BarcodeSettings,
  CalcResult,
  Constraint,
  HeightAnalysis,
  Inputs,
  Status,
} from './types';

const EPS = 1e-9;

export interface OrientedSymbol {
  widthMm: number;
  heightMm: number;
}

/** Map the physical symbol on the sensor according to its orientation. */
export function orientedSymbol(barcode: BarcodeSettings): OrientedSymbol {
  if (barcode.orientation === 'portrait') {
    return { widthMm: barcode.heightMm, heightMm: barcode.widthMm };
  }
  return { widthMm: barcode.widthMm, heightMm: barcode.heightMm };
}

function summarize(checks: Constraint[]): CalcResult['counts'] {
  return checks.reduce(
    (acc, check) => {
      acc[check.status] += 1;
      return acc;
    },
    { pass: 0, warn: 0, fail: 0 } as CalcResult['counts'],
  );
}

function overallFrom(checks: Constraint[]): Status {
  if (checks.some((check) => check.status === 'fail')) return 'fail';
  if (checks.some((check) => check.status === 'warn')) return 'warn';
  return 'pass';
}

function statusFromRatio(ratio: number, warnBelow: number): Status {
  if (!Number.isFinite(ratio)) return 'pass';
  if (ratio < 1 - EPS) return 'fail';
  if (ratio < warnBelow) return 'warn';
  return 'pass';
}

function worstStatus(...statuses: Status[]): Status {
  if (statuses.includes('fail')) return 'fail';
  if (statuses.includes('warn')) return 'warn';
  return 'pass';
}

function invalidResult(
  inputs: Inputs,
  reason: string,
  bandwidth: CalcResult['bandwidth'],
  checkLabel = '工作距离',
  hint = '工作距离必须明显大于焦距；请增大 WD 或选用更短焦距的镜头。',
): CalcResult {
  const sensor = resolveSensor(
    inputs.optics.sensorId,
    inputs.optics.customSensor,
  );
  const lens = resolveLensFormat(inputs.optics.lensFormatId);
  const symbol = orientedSymbol(inputs.barcode);
  const rangeMode = inputs.height.mode === 'range';
  const minHeight = Math.min(
    inputs.height.minHeightMm,
    inputs.height.maxHeightMm,
  );
  const maxHeight = Math.max(
    inputs.height.minHeightMm,
    inputs.height.maxHeightMm,
  );
  const derivedWd =
    inputs.height.mountingHeightMm - (minHeight + maxHeight) / 2;
  const workingDistanceMm =
    rangeMode && Number.isFinite(derivedWd)
      ? derivedWd
      : inputs.optics.workingDistanceMm;
  const checks: Constraint[] = [
    {
      id: 'working-distance',
      label: checkLabel,
      status: 'fail',
      value: reason,
      hint,
    },
  ];
  const counts = summarize(checks);

  return {
    valid: false,
    sensor,
    focalLengthMm: inputs.optics.focalLengthMm,
    workingDistanceMm,
    fNumber: inputs.optics.fNumber,
    magnification: Number.NaN,
    fov: {
      widthMm: Number.NaN,
      heightMm: Number.NaN,
      hAngleDeg: Number.NaN,
      vAngleDeg: Number.NaN,
    },
    symbol,
    requiredFov: {
      widthMm: Number.NaN,
      heightMm: Number.NaN,
    },
    objectPerPixelMm: Number.NaN,
    pixelsPerModule: Number.NaN,
    pixelsAcrossSymbol: { width: Number.NaN, height: Number.NaN },
    requiredPixels: { width: Number.NaN, height: Number.NaN },
    dofMm: Number.NaN,
    blur: {
      px: Number.NaN,
      mm: Number.NaN,
      modules: Number.NaN,
      maxExposureUs: Number.NaN,
    },
    bandwidth,
    lensImageCircleMm: lens.imageCircleMm,
    lensFormatLabel: lens.label,
    requirements: {
      pixelsPerModule: inputs.requirement.pixelsPerModule,
      depthOfFieldMm: inputs.requirement.depthOfFieldMm,
      allowedBlurPx: inputs.acquisition.allowedBlurPx,
      fovMarginPct: inputs.optics.fovMarginPct,
      cocPx: inputs.optics.cocPx,
      quietZoneMm:
        (inputs.barcode.kind === '1D' ? 20 : 8) *
        inputs.barcode.moduleMm,
      positionOffsetMm: inputs.barcode.positionOffsetMm,
    },
    feasible: null,
    recommendedFocalMm: null,
    recommendedFNumber: null,
    recommendedWorkingDistance: null,
    height: null,
    checks,
    overall: 'fail',
    counts,
    message: rangeMode
      ? '当前高度范围或光学参数无解，请检查安装高度、货高范围、焦距与传感器。'
      : '当前光学参数无解，请检查工作距离、焦距与传感器像元尺寸。',
  };
}

function computeBandwidth(inputs: Inputs): CalcResult['bandwidth'] {
  const sensor = resolveSensor(
    inputs.optics.sensorId,
    inputs.optics.customSensor,
  );
  const iface = resolveInterface(inputs.acquisition.interfaceId);
  const { fps, bitDepth } = inputs.acquisition;
  const pixels = sensor.widthPx * sensor.heightPx;
  const rawMBps = (pixels * bitDepth * fps) / 8 / 1e6;
  const effectiveMBps = rawMBps * iface.overhead;
  const utilizationPct =
    iface.capacityMBps > 0 ? (effectiveMBps / iface.capacityMBps) * 100 : 0;
  const maxFps =
    pixels > 0 && bitDepth > 0
      ? ((iface.capacityMBps / iface.overhead) * 8e6) /
        (pixels * bitDepth)
      : 0;

  return {
    rawMBps,
    effectiveMBps,
    capacityMBps: iface.capacityMBps,
    utilizationPct,
    maxFps,
    storageGBPerHour:
      Number.isFinite(effectiveMBps) && effectiveMBps > 0
        ? (effectiveMBps * 3600) / 1000
        : 0,
    interfaceLabel: iface.label,
    fps,
    bitDepth,
  };
}

/**
 * Thin-lens model:
 *   m = f / (WD - f)
 *   FOV = sensor / m
 * Distances are measured from the lens principal plane; the small offset
 * between the lens front and principal plane is deliberately ignored.
 *
 * Logistics / varying-height mode:
 *   WD_near  = mountingHeight - maxPackageHeight   (tallest object, smallest FOV)
 *   WD_far   = mountingHeight - minPackageHeight   (shortest object, lowest PPM)
 *   WD_focus = mountingHeight - midPackageHeight
 * The focus-distance model is used for nominal readouts; worst-case checks use
 * the near point for FOV and motion blur, and the far point for pixels/module.
 */
export function calculate(inputs: Inputs): CalcResult {
  const { barcode, optics, motion, acquisition, requirement } = inputs;
  const sensor = resolveSensor(optics.sensorId, optics.customSensor);
  const lens = resolveLensFormat(optics.lensFormatId);
  const iface = resolveInterface(acquisition.interfaceId);
  const symbol = orientedSymbol(barcode);
  const bandwidth = computeBandwidth(inputs);

  const pitchMm = sensor.pixelPitchUm / 1000;
  const focal = optics.focalLengthMm;
  const rangeMode = inputs.height.mode === 'range';
  const minHeight = Math.max(
    0,
    Math.min(inputs.height.minHeightMm, inputs.height.maxHeightMm),
  );
  const maxHeight = Math.max(
    minHeight,
    Math.max(inputs.height.minHeightMm, inputs.height.maxHeightMm),
  );
  const mountingHeight = inputs.height.mountingHeightMm;
  const rangeMm = maxHeight - minHeight;
  const focusHeight = (minHeight + maxHeight) / 2;
  const extraDepthMm = Math.max(0, requirement.depthOfFieldMm);
  const dofRequirementMm = rangeMode
    ? rangeMm + extraDepthMm
    : extraDepthMm;

  const focusWd = rangeMode
    ? mountingHeight - focusHeight
    : optics.workingDistanceMm;
  const nearWd = rangeMode ? mountingHeight - maxHeight : focusWd;
  const farWd = rangeMode ? mountingHeight - minHeight : focusWd;

  const marginFactor = 1 + Math.max(0, optics.fovMarginPct) / 100;
  // Quiet zones are part of the readable symbol even when the caller only
  // enters the bar/pixel extent: 1D needs 10X per side, 2D needs 4 modules
  // per side. Position offset is a per-axis placement allowance.
  const quietZoneModules = barcode.kind === '1D' ? 20 : 8;
  const quietZoneMm = quietZoneModules * barcode.moduleMm;
  const positionOffsetMm = Math.max(0, barcode.positionOffsetMm);
  // A 1D quiet zone follows the bar direction. When the symbol is rotated 90°
  // on the sensor, that direction is the sensor-height axis, not the width.
  const quietZoneOnWidth =
    barcode.kind === '2D' || barcode.orientation === 'landscape';
  const quietZoneOnHeight =
    barcode.kind === '2D' || barcode.orientation === 'portrait';
  const requiredFovW =
    symbol.widthMm * marginFactor +
    (quietZoneOnWidth ? quietZoneMm : 0) +
    2 * positionOffsetMm;
  const requiredFovH =
    symbol.heightMm * marginFactor +
    (quietZoneOnHeight ? quietZoneMm : 0) +
    2 * positionOffsetMm;

  const heightGeometryValid =
    !rangeMode ||
    (Number.isFinite(mountingHeight) &&
      mountingHeight > maxHeight &&
      nearWd > 0);

  const valid =
    Number.isFinite(focal) &&
    Number.isFinite(focusWd) &&
    Number.isFinite(nearWd) &&
    Number.isFinite(farWd) &&
    Number.isFinite(pitchMm) &&
    Number.isFinite(barcode.moduleMm) &&
    Number.isFinite(mountingHeight) &&
    focal > 0 &&
    focusWd > focal &&
    nearWd > focal &&
    farWd > focal &&
    heightGeometryValid &&
    pitchMm > 0 &&
    sensor.widthPx > 0 &&
    sensor.heightPx > 0 &&
    barcode.moduleMm > 0 &&
    symbol.widthMm > 0 &&
    symbol.heightMm > 0 &&
    requiredFovW > 0 &&
    requiredFovH > 0 &&
    optics.wavelengthNm > 0 &&
    acquisition.fps > 0 &&
    acquisition.bitDepth > 0;

  if (!valid) {
    if (rangeMode && !heightGeometryValid) {
      return invalidResult(
        inputs,
        `安装高度 ${fmtMm(mountingHeight)} mm 必须大于货高上限 ${fmtMm(maxHeight)} mm`,
        bandwidth,
        '安装高度 / 高度范围',
        '增大相机安装高度，或降低货物高度上限；同时确保近点 WD 仍大于焦距。',
      );
    }
    const reason =
      (rangeMode ? nearWd : focusWd) <= focal
        ? `${rangeMode ? '近点' : ''}WD ${fmtMm(rangeMode ? nearWd : focusWd)} mm 必须大于 f ${fmtMm(focal)} mm`
        : '存在无效参数（尺寸、分辨率或帧率需大于 0）';
    return invalidResult(
      inputs,
      reason,
      bandwidth,
      rangeMode ? '工作距离 / 高度范围' : '工作距离',
      rangeMode
        ? '增高安装高度、降低货高上限，或换用更短焦距的镜头。'
        : '工作距离必须明显大于焦距；请增大 WD 或选用更短焦距的镜头。',
    );
  }

  const magnification = focal / (focusWd - focal);
  const objectPerPixelMm = pitchMm / magnification;
  const fovW = sensor.widthMm / magnification;
  const fovH = sensor.heightMm / magnification;
  const hAngleDeg =
    (2 * Math.atan(sensor.widthMm / (2 * focal)) * 180) / Math.PI;
  const vAngleDeg =
    (2 * Math.atan(sensor.heightMm / (2 * focal)) * 180) / Math.PI;

  const nearMagnification = focal / (nearWd - focal);
  const farMagnification = focal / (farWd - focal);
  const nearFovW = sensor.widthMm / nearMagnification;
  const nearFovH = sensor.heightMm / nearMagnification;
  const nearObjectPerPixelMm = pitchMm / nearMagnification;
  const farObjectPerPixelMm = pitchMm / farMagnification;
  const nearCoverageRatio = Math.min(
    nearFovW / requiredFovW,
    nearFovH / requiredFovH,
  );
  const farPixelsPerModule = barcode.moduleMm / farObjectPerPixelMm;

  const pixelsPerModule = barcode.moduleMm / objectPerPixelMm;
  const pixelsAcrossSymbol = {
    width: symbol.widthMm / objectPerPixelMm,
    height: symbol.heightMm / objectPerPixelMm,
  };
  const requiredPixels = {
    width: Math.ceil(
      (requiredFovW / barcode.moduleMm) * requirement.pixelsPerModule,
    ),
    height: Math.ceil(
      (requiredFovH / barcode.moduleMm) * requirement.pixelsPerModule,
    ),
  };

  const dofMm =
    (2 * optics.fNumber * (optics.cocPx * pitchMm) * (1 + magnification)) /
    (magnification * magnification);

  const blurMm = motion.speedMmPerS * motion.exposureUs * 1e-6;
  const criticalObjectPerPixelMm = rangeMode
    ? nearObjectPerPixelMm
    : objectPerPixelMm;
  const blurPx = blurMm / criticalObjectPerPixelMm;
  const maxExposureUs =
    motion.speedMmPerS > 0
      ? (acquisition.allowedBlurPx * criticalObjectPerPixelMm /
          motion.speedMmPerS) *
        1e6
      : Number.POSITIVE_INFINITY;

  const cocMm = optics.cocPx * pitchMm;
  const wavelengthMm = optics.wavelengthNm / 1e6;
  const diffractionWorstMagnification = rangeMode
    ? farMagnification
    : magnification;
  // Close-focus effective aperture is N(1 + m).
  const effectiveFNumber =
    optics.fNumber * (1 + diffractionWorstMagnification);
  const airyDiskUm =
    2.44 * (optics.wavelengthNm / 1000) * effectiveFNumber;
  const diffractionRatio =
    airyDiskUm /
    1000 /
    diffractionWorstMagnification /
    barcode.moduleMm;

  // Fixed-aperture window: enough F# for the DOF requirement, but not so much
  // that diffraction destroys the module contrast at the worst (far) point.
  const requiredDofFNumber =
    dofRequirementMm > 0
      ? (dofRequirementMm * magnification * magnification) /
        (2 * cocMm * (1 + magnification))
      : 0;
  const dofMinFNumber =
    STANDARD_F_NUMBERS.find(
      (value) => value >= requiredDofFNumber - 1e-9,
    ) ?? null;
  const diffractionMaxRaw =
    (1.2 *
      barcode.moduleMm *
      diffractionWorstMagnification) /
    (2.44 *
      wavelengthMm *
      (1 + diffractionWorstMagnification));
  const diffractionMaxFNumber =
    [...STANDARD_F_NUMBERS]
      .reverse()
      .find((value) => value <= diffractionMaxRaw + 1e-9) ?? null;
  const fixedApertureFeasible =
    dofMinFNumber !== null &&
    diffractionMaxFNumber !== null &&
    dofMinFNumber <= diffractionMaxFNumber;
  const requiredFNumberForCurrent = fixedApertureFeasible
    ? dofMinFNumber
    : null;

  const magnificationMin =
    (requirement.pixelsPerModule * pitchMm) / barcode.moduleMm;
  const magnificationMax = Math.min(
    sensor.widthMm / requiredFovW,
    sensor.heightMm / requiredFovH,
  );
  const resolutionWd = rangeMode ? farWd : focusWd;
  const coverageWd = rangeMode ? nearWd : focusWd;
  const focalMinMm =
    (resolutionWd * magnificationMin) / (1 + magnificationMin);
  const focalMaxMm =
    (coverageWd * magnificationMax) / (1 + magnificationMax);
  const feasible =
    magnificationMin <= magnificationMax && focalMinMm <= focalMaxMm
      ? {
          magnificationMin,
          magnificationMax,
          focalMinMm,
          focalMaxMm,
        }
      : null;

  const recommendedWorkingDistance =
    !rangeMode && feasible
      ? {
          minMm: focal * (1 + 1 / feasible.magnificationMax),
          maxMm: focal * (1 + 1 / feasible.magnificationMin),
        }
      : null;

  interface Candidate {
    focal: number;
    ppmScore: number;
    coverageScore: number;
    dofScore: number;
    requiredFNumber: number | null;
  }

  let recommendedFocalMm: number | null = null;
  let recommendedFNumber: number | null = null;
  if (feasible) {
    const candidates: Candidate[] = STANDARD_FOCALS.filter(
      (candidate) =>
        candidate < nearWd * 0.995 &&
        candidate >= focalMinMm * 0.995 &&
        candidate <= focalMaxMm * 1.005,
    ).map((candidate) => {
      const candidateNearM = candidate / (nearWd - candidate);
      const candidateFarM = candidate / (farWd - candidate);
      const candidateFocusM = candidate / (focusWd - candidate);
      const candidatePpm =
        (barcode.moduleMm * candidateFarM) / pitchMm;
      const candidateCoverage = Math.min(
        sensor.widthMm / candidateNearM / requiredFovW,
        sensor.heightMm / candidateNearM / requiredFovH,
      );
      let requiredFNumber: number | null = null;
      let dofScore = Number.POSITIVE_INFINITY;
      if (rangeMode) {
        const candidateRequiredDof =
          dofRequirementMm > 0
            ? (dofRequirementMm *
                candidateFocusM *
                candidateFocusM) /
              (2 * cocMm * (1 + candidateFocusM))
            : 0;
        const candidateDofMin =
          STANDARD_F_NUMBERS.find(
            (value) => value >= candidateRequiredDof - 1e-9,
          ) ?? null;
        const candidateDiffractionMaxRaw =
          (1.2 * barcode.moduleMm * candidateFarM) /
          (2.44 * wavelengthMm * (1 + candidateFarM));
        const candidateDiffractionMax =
          [...STANDARD_F_NUMBERS]
            .reverse()
            .find(
              (value) =>
                value <= candidateDiffractionMaxRaw + 1e-9,
            ) ?? null;
        const candidateFixedFeasible =
          candidateDofMin !== null &&
          candidateDiffractionMax !== null &&
          candidateDofMin <= candidateDiffractionMax;
        requiredFNumber = candidateFixedFeasible
          ? candidateDofMin
          : null;
        if (candidateFixedFeasible && requiredFNumber !== null) {
          const candidateDof =
            (2 *
              requiredFNumber *
              cocMm *
              (1 + candidateFocusM)) /
            (candidateFocusM * candidateFocusM);
          dofScore =
            dofRequirementMm > 0
              ? candidateDof / dofRequirementMm
              : Number.POSITIVE_INFINITY;
        } else {
          dofScore = 0;
        }
      }
      return {
        focal: candidate,
        ppmScore: candidatePpm / requirement.pixelsPerModule,
        coverageScore: candidateCoverage,
        dofScore,
        requiredFNumber,
      };
    });

    const viable = candidates
      .filter(
        (candidate) =>
          candidate.ppmScore >= 1 - EPS &&
          candidate.coverageScore >= 1 - EPS &&
          (!rangeMode || candidate.dofScore >= 1 - EPS),
      )
      .map((candidate) => ({
        ...candidate,
        score: Math.min(
          candidate.ppmScore,
          candidate.coverageScore,
          rangeMode ? candidate.dofScore : Number.POSITIVE_INFINITY,
        ),
      }))
      .sort((a, b) => b.score - a.score || a.focal - b.focal);

    if (viable[0]) {
      recommendedFocalMm = viable[0].focal;
      recommendedFNumber = rangeMode ? viable[0].requiredFNumber : null;
    } else if (rangeMode) {
      // No fixed aperture can cover the whole height range. Still recommend a
      // focal length for a dynamic-focus / multi-camera solution.
      const fallback = candidates
        .filter(
          (candidate) =>
            candidate.ppmScore >= 1 - EPS &&
            candidate.coverageScore >= 1 - EPS,
        )
        .map((candidate) => ({
          ...candidate,
          score: Math.min(candidate.ppmScore, candidate.coverageScore),
        }))
        .sort((a, b) => b.score - a.score || a.focal - b.focal);
      recommendedFocalMm = fallback[0]?.focal ?? null;
      recommendedFNumber = null;
    }
  }

  const checks: Constraint[] = [];

  const coverageRatio = Math.min(fovW / requiredFovW, fovH / requiredFovH);
  const effectiveCoverage = rangeMode ? nearCoverageRatio : coverageRatio;
  checks.push({
    id: 'fov',
    label: rangeMode ? '视场覆盖（近点）' : '视场覆盖',
    status: statusFromRatio(effectiveCoverage, 1.1),
    value: rangeMode
      ? `近点 FOV ${fmtDimension(nearFovW)} × ${fmtDimension(nearFovH)} · 需求 ${fmtDimension(requiredFovW)} × ${fmtDimension(requiredFovH)} mm`
      : `FOV ${fmtDimension(fovW)} × ${fmtDimension(fovH)} · 需求 ${fmtDimension(requiredFovW)} × ${fmtDimension(requiredFovH)} mm`,
    hint:
      effectiveCoverage < 1 - EPS
        ? rangeMode
          ? '最高货物处视场最小：增大安装高度、缩短焦距，或换更大靶面传感器。'
          : '视场不足：增大工作距离、缩短焦距，或换更大靶面的传感器。'
        : effectiveCoverage < 1.1
          ? rangeMode
            ? '近点视场裕量不足 10%，最高货物的定位偏差可能造成裁切。'
            : '视场裕量不足 10%，条码定位偏差可能导致边缘裁切。'
          : undefined,
  });

  const ppmRatio = pixelsPerModule / requirement.pixelsPerModule;
  const effectivePpmRatio = rangeMode
    ? farPixelsPerModule / requirement.pixelsPerModule
    : ppmRatio;
  const effectivePpm = rangeMode ? farPixelsPerModule : pixelsPerModule;
  checks.push({
    id: 'ppm',
    label: rangeMode ? '像素 / 模块（远点）' : '像素 / 模块',
    status: statusFromRatio(effectivePpmRatio, 1.2),
    value: `${rangeMode ? '远点 ' : ''}${fmt(effectivePpm, 2)} px/模块 · 要求 ≥ ${fmt(requirement.pixelsPerModule, 1)}`,
    hint:
      effectivePpmRatio < 1 - EPS
        ? rangeMode
          ? '最低货物（远点）放大倍率最小：提高焦距、传感器分辨率或安装高度，或缩小货高范围。'
          : '提高焦距或传感器分辨率、缩短工作距离，或换像元更小的传感器。'
        : effectivePpmRatio < 1.2
          ? rangeMode
            ? '远点读码裕量低于 20%，建议按最矮货物的实际解码率验证。'
            : '读码裕量低于 20%，建议按实际码质量与算法能力验证。'
          : undefined,
  });

  const resolutionRatio = Math.min(
    sensor.widthPx / requiredPixels.width,
    sensor.heightPx / requiredPixels.height,
  );
  checks.push({
    id: 'resolution',
    label: '最低传感器像素',
    status: statusFromRatio(resolutionRatio, 1.15),
    value: `需 ≥ ${fmt(requiredPixels.width, 0)} × ${fmt(requiredPixels.height, 0)} · 当前 ${fmt(sensor.widthPx, 0)} × ${fmt(sensor.heightPx, 0)}`,
    hint:
      resolutionRatio < 1 - EPS
        ? '按需求视场计算，当前传感器像素不足；请提高分辨率。'
        : undefined,
  });

  const dofRatio =
    dofRequirementMm > 0
      ? dofMm / dofRequirementMm
      : Number.POSITIVE_INFINITY;
  const requiredFHint =
    requiredFNumberForCurrent !== null
      ? `当前 ${fmt(focal, 0)} mm 焦距下建议收到 F/${requiredFNumberForCurrent}；`
      : rangeMode && !fixedApertureFeasible
        ? '景深与衍射冲突，固定光圈不可行；'
        : '当前焦距下 F/32 仍不足；';
  checks.push({
    id: 'dof',
    label: rangeMode ? '景深 / 高度范围' : '景深',
    status: statusFromRatio(dofRatio, 1.3),
    value: rangeMode
      ? `${fmtMm(dofMm)} mm · 需求 ${fmtMm(dofRequirementMm)} mm（货高 ${fmtMm(rangeMm)} + 余量 ${fmtMm(extraDepthMm)}）`
      : `${fmtMm(dofMm)} mm · 需求 ${fmtMm(extraDepthMm)} mm`,
    hint:
      dofRatio < 1 - EPS
        ? rangeMode
          ? `${requiredFHint}也可缩短焦距、减小货高范围，或采用自动对焦/液态镜头/多相机。`
          : '缩小光圈（增大 F#）、缩短焦距、增大工作距离，或降低景深需求。'
        : dofRatio < 1.3
          ? rangeMode
            ? '景深仅略大于货高范围，需严格控制对焦面与货物高度边界。'
            : '景深裕量有限，需严格控制镜头到被测面的距离。'
          : undefined,
  });

  const diffractionStatus: Status =
    diffractionRatio > 1.2 + EPS
      ? 'fail'
      : diffractionRatio > 0.8
        ? 'warn'
        : 'pass';
  checks.push({
    id: 'diffraction',
    label: rangeMode ? '衍射 / 光圈（远点）' : '衍射 / 光圈',
    status: diffractionStatus,
    value: `${rangeMode ? '远点 ' : ''}F/${fmt(optics.fNumber, 1)} · Airy ${fmt(airyDiskUm, 1)} µm · ≈${fmt(diffractionRatio, 2)}X 模块`,
    hint:
      diffractionStatus === 'fail'
        ? rangeMode && !fixedApertureFeasible
          ? '景深与衍射冲突：收小光圈会增加景深但也会糊化模块。请减小货高范围、增大模块、换更大像元/更短焦距，或采用动态对焦。'
          : '高 F# 的衍射会明显糊化模块；请减小 F#、增大模块尺寸或换更大像元的传感器。'
        : diffractionStatus === 'warn'
          ? '衍射已接近模块尺度，建议实拍确认边缘对比度与解码率。'
          : undefined,
  });

  const blurRatio = blurPx / acquisition.allowedBlurPx;
  checks.push({
    id: 'blur',
    label: rangeMode ? '运动模糊（近点）' : '运动模糊',
    status:
      blurRatio > 1 + EPS
        ? 'fail'
        : blurRatio > 0.8
          ? 'warn'
          : 'pass',
    value: `${fmt(blurPx, 2)} px · 允许 ≤ ${fmt(acquisition.allowedBlurPx, 1)} px（位移 ${fmt(blurMm, 3)} mm）`,
    hint:
      blurRatio > 1 + EPS
        ? '缩短曝光时间、降低线速或使用频闪光源；必要时提高增益。'
        : blurRatio > 0.8
          ? '运动模糊接近上限，建议留出 30% 以上曝光裕量。'
          : undefined,
  });

  const packagePitchMm = Math.max(0, motion.packagePitchMm);
  const requiredTriggerHz =
    packagePitchMm > 0
      ? motion.speedMmPerS / packagePitchMm
      : motion.speedMmPerS > 0
        ? Number.POSITIVE_INFINITY
        : 0;
  const triggerRatio =
    requiredTriggerHz > 0
      ? acquisition.fps / requiredTriggerHz
      : Number.POSITIVE_INFINITY;
  checks.push({
    id: 'trigger',
    label: '触发频率 / 帧率',
    status: !Number.isFinite(requiredTriggerHz)
      ? 'fail'
      : triggerRatio < 1 - EPS
        ? 'fail'
        : triggerRatio < 1.2
          ? 'warn'
          : 'pass',
    value: Number.isFinite(requiredTriggerHz)
      ? `需 ≥ ${fmt(requiredTriggerHz, 2)} Hz · 当前 ${fmt(acquisition.fps, 0)} fps · 节距 ${fmtMm(packagePitchMm)} mm`
      : `节距无效 · 当前 ${fmt(acquisition.fps, 0)} fps`,
    hint:
      triggerRatio < 1 - EPS
        ? '相机帧率低于包裹触发需求：提高帧率、降低线速或增大包裹节距，必要时用多相机分区。'
        : triggerRatio < 1.2
          ? '触发裕量低于 20%，建议按最坏节距与触发抖动复核。'
          : undefined,
  });

  const framePeriodMs = 1000 / acquisition.fps;
  const exposureMs = motion.exposureUs / 1000;
  checks.push({
    id: 'exposure',
    label: '曝光 / 帧周期',
    status:
      exposureMs >= framePeriodMs
        ? 'fail'
        : exposureMs > framePeriodMs * 0.8
          ? 'warn'
          : 'pass',
    value: `曝光 ${fmt(exposureMs, 2)} ms · 帧周期 ${fmt(framePeriodMs, 2)} ms`,
    hint:
      exposureMs >= framePeriodMs
        ? '曝光时间超过帧周期，无法达到设定帧率；降低帧率或缩短曝光。'
        : undefined,
  });

  const lensRatio = lens.imageCircleMm / sensor.diagonalMm;
  checks.push({
    id: 'lens',
    label: '镜头像面',
    status:
      lensRatio < 1 - 1e-3 ? 'fail' : lensRatio < 1.05 ? 'warn' : 'pass',
    value: `Ø${fmt(lens.imageCircleMm, 1)} mm · 传感器对角线 ${fmt(sensor.diagonalMm, 2)} mm`,
    hint:
      lensRatio < 1
        ? '镜头像面不足以覆盖传感器，画面四角会出现暗角；请换更大像面的镜头。'
        : lensRatio < 1.05
          ? '镜头像面几乎没有余量，建议留 5% 以上。'
          : undefined,
  });

  checks.push({
    id: 'bandwidth',
    label: '接口带宽',
    status:
      bandwidth.utilizationPct > 100.5
        ? 'fail'
        : bandwidth.utilizationPct > 80
          ? 'warn'
          : 'pass',
    value: `占用 ${fmt(bandwidth.utilizationPct, 0)}% · ${fmt(bandwidth.effectiveMBps, 1)} / ${fmt(bandwidth.capacityMBps, 0)} MB/s`,
    hint:
      bandwidth.utilizationPct > 100.5
        ? '超出接口有效带宽：降低帧率/位深、使用 ROI，或升级到更高速接口。'
        : bandwidth.utilizationPct > 80
          ? '接口占用超过 80%，长时间采集建议留出更多余量。'
          : undefined,
  });

  checks.push({
    id: 'focal-range',
    label: '焦距可行区间',
    status: feasible ? 'pass' : 'fail',
    value: feasible
      ? `f ${fmt(feasible.focalMinMm, 1)}–${fmt(feasible.focalMaxMm, 1)} mm`
      : '无解：分辨率需求与视场需求冲突',
    hint: feasible
      ? undefined
      : '当前传感器无法同时覆盖需求视场并达到像素/模块要求；换更高分辨率或更小像元的传感器，或调整 WD。',
  });

  const heightAnalysis: HeightAnalysis | null = rangeMode
    ? {
        mountingHeightMm: mountingHeight,
        packageLengthMm: inputs.height.packageLengthMm,
        packageWidthMm: inputs.height.packageWidthMm,
        minHeightMm: minHeight,
        maxHeightMm: maxHeight,
        rangeMm,
        focusHeightMm: focusHeight,
        nearWorkingDistanceMm: nearWd,
        farWorkingDistanceMm: farWd,
        focusWorkingDistanceMm: focusWd,
        dofRequirementMm,
        nearFov: {
          widthMm: nearFovW,
          heightMm: nearFovH,
        },
        farObjectPerPixelMm,
        farPixelsPerModule,
        nearObjectPerPixelMm,
        nearBlurPx: blurPx,
        nearCoverageRatio,
        farPpmRatio: farPixelsPerModule / requirement.pixelsPerModule,
        dofRatio,
        diffractionRatio,
        requiredFNumberForCurrent,
        dofMinFNumber,
        diffractionMaxFNumber,
        fixedApertureFeasible,
        status: worstStatus(
          statusFromRatio(nearCoverageRatio, 1.1),
          statusFromRatio(
            farPixelsPerModule / requirement.pixelsPerModule,
            1.2,
          ),
          statusFromRatio(dofRatio, 1.3),
          diffractionStatus,
        ),
      }
    : null;

  const counts = summarize(checks);
  const overall = overallFrom(checks);
  const message =
    overall === 'pass'
      ? rangeMode
        ? '所有关键约束均满足，近点视场、远点分辨率/衍射与高度范围景深均已通过。'
        : '所有关键约束均满足，可按推荐焦距微调以获得更大裕量。'
      : overall === 'warn'
        ? rangeMode
          ? '方案可用，但高度范围、衍射或读码裕量偏紧，建议按提示优化后做实机验证。'
          : '方案可用，但部分指标裕量偏紧，建议按提示优化后做实机验证。'
        : '存在不满足的约束，请调整镜头、传感器、工作距离、光圈/货高范围或曝光参数。';

  return {
    valid: true,
    sensor,
    focalLengthMm: focal,
    workingDistanceMm: focusWd,
    fNumber: optics.fNumber,
    magnification,
    fov: {
      widthMm: fovW,
      heightMm: fovH,
      hAngleDeg,
      vAngleDeg,
    },
    symbol,
    requiredFov: {
      widthMm: requiredFovW,
      heightMm: requiredFovH,
    },
    objectPerPixelMm,
    pixelsPerModule,
    pixelsAcrossSymbol,
    requiredPixels,
    dofMm,
    blur: {
      px: blurPx,
      mm: blurMm,
      modules: blurMm / barcode.moduleMm,
      maxExposureUs,
    },
    bandwidth: {
      ...bandwidth,
      interfaceLabel: iface.label,
    },
    lensImageCircleMm: lens.imageCircleMm,
    lensFormatLabel: lens.label,
    requirements: {
      pixelsPerModule: requirement.pixelsPerModule,
      depthOfFieldMm: requirement.depthOfFieldMm,
      allowedBlurPx: acquisition.allowedBlurPx,
      fovMarginPct: optics.fovMarginPct,
      cocPx: optics.cocPx,
      quietZoneMm,
      positionOffsetMm,
    },
    feasible,
    recommendedFocalMm,
    recommendedFNumber,
    recommendedWorkingDistance,
    height: heightAnalysis,
    checks,
    overall,
    counts,
    message,
  };
}
