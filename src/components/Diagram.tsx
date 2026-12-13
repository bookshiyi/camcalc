import { useEffect, useId, useRef, useState } from 'react';
import { fmt, fmtDimension, fmtMm, fmtRange, clamp } from '../lib/format';
import type { CalcResult, Inputs, UpdateInputs } from '../lib/types';
import { Icon } from './ui';

const CX = 360;
const LENS_Y = 154;
const PLANE_Y = 400;
const MAX_W = 310;
const MAX_D = 58;
const PERSPECTIVE = 0.8;
const WD_DIM_X = 40;
const COLOR_FOV = '#1668e3';
const COLOR_FOV_FAIL = '#d92d20';
const COLOR_REQUIRED = '#b45309';

type Point = [number, number];

interface Footprint {
  frontY: number;
  backY: number;
  frontLeft: Point;
  frontRight: Point;
  backLeft: Point;
  backRight: Point;
  points: string;
}

function footprint(width: number, depth: number): Footprint {
  const frontY = PLANE_Y + depth / 2;
  const backY = PLANE_Y - depth / 2;
  const frontHalf = width / 2;
  const backHalf = (width * PERSPECTIVE) / 2;
  const frontLeft: Point = [CX - frontHalf, frontY];
  const frontRight: Point = [CX + frontHalf, frontY];
  const backLeft: Point = [CX - backHalf, backY];
  const backRight: Point = [CX + backHalf, backY];

  return {
    frontY,
    backY,
    frontLeft,
    frontRight,
    backLeft,
    backRight,
    points: `${frontLeft[0]},${frontLeft[1]} ${frontRight[0]},${frontRight[1]} ${backRight[0]},${backRight[1]} ${backLeft[0]},${backLeft[1]}`,
  };
}

function pointString(point: Point): string {
  return `${point[0]},${point[1]}`;
}

function SvgDimensionInput({
  x,
  y,
  width,
  height,
  label,
  ariaLabel,
  value,
  onChange,
  min = 0,
  max = 10000,
  step = 10,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  ariaLabel: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() => String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(String(value));
  }, [value]);

  return (
    <foreignObject
      x={x}
      y={y}
      width={width}
      height={height}
      className="diagram-dim-inputs"
    >
      <div className="svg-field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          type="number"
          aria-label={ariaLabel}
          min={min}
          max={max}
          step={step}
          value={draft}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            setDraft(String(value));
          }}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const parsed = Number(raw);
            if (raw.trim() !== '' && Number.isFinite(parsed)) {
              onChange(parsed);
            }
          }}
          onWheel={(event) => event.currentTarget.blur()}
        />
        <span>mm</span>
      </div>
    </foreignObject>
  );
}

export function Diagram({
  inputs,
  result,
  onChange,
}: {
  inputs: Inputs;
  result: CalcResult;
  onChange: UpdateInputs;
}) {
  const valid = result.valid;
  const height = result.height;
  const fovW = valid && Number.isFinite(result.fov.widthMm) ? result.fov.widthMm : 126.7;
  const fovH = valid && Number.isFinite(result.fov.heightMm) ? result.fov.heightMm : 106;
  const symbolW = valid && Number.isFinite(result.symbol.widthMm) ? result.symbol.widthMm : 40;
  const symbolH = valid && Number.isFinite(result.symbol.heightMm) ? result.symbol.heightMm : 15;
  const reqW = valid && Number.isFinite(result.requiredFov.widthMm) ? result.requiredFov.widthMm : 48;
  const reqH = valid && Number.isFinite(result.requiredFov.heightMm) ? result.requiredFov.heightMm : 21.6;

  // The carton is the projection plane. FOV, required FOV and barcode are
  // scaled from the real package L/W so the blue footprint is the actual
  // projection onto the parcel surface, not a full-package-sized rectangle.
  const packageTopWidth = 326;
  const packageTopDepth = 62;
  const packageWidthMm = height?.packageWidthMm ?? 0;
  const packageLengthMm = height?.packageLengthMm ?? 0;
  const scaleW =
    height && packageWidthMm > 0
      ? packageTopWidth / packageWidthMm
      : MAX_W / Math.max(fovW, reqW, symbolW, 1);
  const scaleD =
    height && packageLengthMm > 0
      ? packageTopDepth / packageLengthMm
      : MAX_D / Math.max(fovH, reqH, symbolH, 1);
  const drawW = clamp(fovW * scaleW, 22, 440);
  const drawD = clamp(fovH * scaleD, 14, 140);
  const drawReqW = clamp(reqW * scaleW, 12, 440);
  const drawReqD = clamp(reqH * scaleD, 4, 140);
  const drawSymbolW = clamp(symbolW * scaleW, 9, 440);
  const drawSymbolD = clamp(symbolH * scaleD, 5, 140);

  const fovShape = footprint(drawW, drawD);
  const reqShape = footprint(drawReqW, drawReqD);
  const symbolShape = footprint(drawSymbolW, drawSymbolD);

  const packageSideHeight = 70;
  const packageShape = footprint(packageTopWidth, packageTopDepth);
  const packageBottom = {
    frontLeft: [
      packageShape.frontLeft[0],
      packageShape.frontLeft[1] + packageSideHeight,
    ] as Point,
    frontRight: [
      packageShape.frontRight[0],
      packageShape.frontRight[1] + packageSideHeight,
    ] as Point,
    backLeft: [
      packageShape.backLeft[0],
      packageShape.backLeft[1] + packageSideHeight,
    ] as Point,
    backRight: [
      packageShape.backRight[0],
      packageShape.backRight[1] + packageSideHeight,
    ] as Point,
  };

  const coverageOk = valid && fovW >= reqW && fovH >= reqH;
  const fovColor = coverageOk ? COLOR_FOV : COLOR_FOV_FAIL;
  const coverageCheck = result.checks.find((item) => item.id === 'fov');
  const barcodeName =
    inputs.barcode.presetId === 'custom'
      ? '自定义条码'
      : inputs.barcode.presetId === 'code128'
        ? 'Code 128'
        : inputs.barcode.presetId === 'ean13'
          ? 'EAN-13'
          : inputs.barcode.presetId === 'qr'
            ? 'QR Code'
            : inputs.barcode.presetId === 'datamatrix'
              ? 'DataMatrix'
              : '条码';

  const apertureLeft: Point = [CX - 17, LENS_Y];
  const apertureRight: Point = [CX + 17, LENS_Y];
  const wdMid = (LENS_Y + PLANE_Y) / 2;
  const coneFront = `${pointString(apertureLeft)} ${pointString(fovShape.frontLeft)} ${pointString(fovShape.frontRight)} ${pointString(apertureRight)}`;
  const coneBack = `${pointString(apertureLeft)} ${pointString(fovShape.backLeft)} ${pointString(fovShape.backRight)} ${pointString(apertureRight)}`;

  const barWidth = Math.max(1, Math.min(3, drawSymbolW / 55));
  const barCount = Math.max(5, Math.min(17, Math.round(drawSymbolW / 8)));

  const bars = Array.from({ length: barCount }, (_, index) => index)
    .filter((index) => index % 2 === 0)
    .map((index) => {
      const t = (index + 0.5) / barCount;
      const xFront = CX - drawSymbolW / 2 + t * drawSymbolW;
      const xBack =
        CX - (drawSymbolW * PERSPECTIVE) / 2 +
        t * drawSymbolW * PERSPECTIVE;
      return { xFront, xBack };
    });

  const is2D = inputs.barcode.kind === '2D';
  const gridCount = 8;
  const horizontalGrid = Array.from(
    { length: gridCount - 1 },
    (_, index) => (index + 1) / gridCount,
  );
  const verticalGrid = Array.from(
    { length: gridCount - 1 },
    (_, index) => (index + 1) / gridCount,
  );

  const wdLabel = height
    ? fmtRange(
        height.nearWorkingDistanceMm,
        height.farWorkingDistanceMm,
      )
    : fmtMm(result.workingDistanceMm);
  const heightBracketX = 181;
  const heightBracketTop = packageShape.frontY;
  const heightBracketBottom = packageBottom.frontLeft[1];
  const heightBracketMidY =
    (heightBracketTop + heightBracketBottom) / 2;

  // Mounting height: lens front down to the parcel support surface.
  const mountBracketX = 148;
  const mountBracketTop = LENS_Y;
  const mountBracketBottom = packageBottom.frontLeft[1];
  const mountBracketMidY = (mountBracketTop + mountBracketBottom) / 2;

  // FOV dimensions are drawn on the blue projection itself: W across the
  // front edge, H along the right (depth) edge.
  const fovWidthDimY = fovShape.frontY + 10;
  const fovHeightDimX = 14;
  const fovHeightFront: Point = [
    fovShape.frontRight[0] + fovHeightDimX,
    fovShape.frontRight[1],
  ];
  const fovHeightBack: Point = [
    fovShape.backRight[0] + fovHeightDimX,
    fovShape.backRight[1],
  ];
  const fovHeightMidY =
    (fovHeightFront[1] + fovHeightBack[1]) / 2;
  const fovHeightMidX =
    (fovHeightFront[0] + fovHeightBack[0]) / 2;
  const fovWLabel = valid
    ? `FOV W ${fmtDimension(fovW)} mm`
    : 'FOV W —';
  const fovHLabel = valid
    ? `FOV H ${fmtDimension(fovH)} mm`
    : 'FOV H —';

  const statusLabel = !valid
    ? '参数无效'
    : coverageOk
      ? '视场合格'
      : '视场不足';
  const statusTone = !valid ? 'warn' : coverageOk ? 'pass' : 'fail';

  return (
    <section className="card diagram-card">
      <div className="card-head diagram-head">
        <div>
          <h2>相机工况示意</h2>
          <p>3D 透视示意 · 非等比例</p>
        </div>
        <div className="diagram-tags">
          <span className="tag tag--neutral">f {fmt(result.focalLengthMm, 1)} mm</span>
          <span className="tag tag--neutral">WD {wdLabel} mm</span>
          <span className={`tag tag--${statusTone}`}>{statusLabel}</span>
        </div>
      </div>

      <div className="diagram-stage">
        <svg
          className="diagram"
          viewBox="0 0 720 560"
          role="img"
          aria-labelledby="diagram-title diagram-desc"
        >
          <title id="diagram-title">工业相机工况示意图</title>
          <desc id="diagram-desc">
            相机通过焦距 {fmt(result.focalLengthMm, 1)} 毫米镜头，在{' '}
            {fmtMm(result.workingDistanceMm)} 毫米工作距离处形成{' '}
            {fmtMm(fovW)} × {fmtMm(fovH)} 毫米视场，检测 {barcodeName}{' '}
            {fmtMm(inputs.barcode.widthMm)} × {fmtMm(inputs.barcode.heightMm)}{' '}
            毫米。
            {height
              ? `相机安装高度 ${fmtMm(height.mountingHeightMm)} 毫米，包裹尺寸 ${fmtMm(height.packageLengthMm)} × ${fmtMm(height.packageWidthMm)} 毫米，货物高度范围 ${fmtMm(height.minHeightMm)} 到 ${fmtMm(height.maxHeightMm)} 毫米，实际工作距离 ${fmtRange(height.nearWorkingDistanceMm, height.farWorkingDistanceMm)} 毫米。`
              : ''}
          </desc>

          <defs>
            <pattern
              id="diagramGrid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#e8edf5"
                strokeWidth="1"
              />
            </pattern>
            <linearGradient id="fovBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLOR_FOV} stopOpacity="0.18" />
              <stop offset="100%" stopColor={COLOR_FOV} stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id="fovRed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLOR_FOV_FAIL} stopOpacity="0.2" />
              <stop
                offset="100%"
                stopColor={COLOR_FOV_FAIL}
                stopOpacity="0.05"
              />
            </linearGradient>
            <marker
              id="dimArrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
            </marker>
            <filter
              id="packageShadow"
              x="-30%"
              y="-80%"
              width="160%"
              height="260%"
            >
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>

          <rect width="720" height="560" fill="url(#diagramGrid)" />

          {/* mounting rail */}
          <g stroke="#94a3b8">
            <path d="M 208 22 H 508" strokeWidth="2" />
            {Array.from({ length: 11 }, (_, index) => (
              <path
                key={index}
                d={`M ${222 + index * 26} 22 l 6 -8`}
                strokeWidth="1"
                opacity="0.55"
              />
            ))}
          </g>
          <rect x="348" y="20" width="24" height="24" rx="3" fill="#64748b" />
          <rect x="352" y="24" width="4" height="4" rx="2" fill="#cbd5e1" />
          <rect x="364" y="24" width="4" height="4" rx="2" fill="#cbd5e1" />

          {height ? (
            <g>
              <ellipse
                cx={CX}
                cy={packageBottom.frontLeft[1] + 2}
                rx="196"
                ry="17"
                fill="#0f172a"
                opacity="0.10"
                filter="url(#packageShadow)"
              />
              <ellipse
                cx={CX}
                cy={packageBottom.frontLeft[1] + 1}
                rx="155"
                ry="9"
                fill="#0f172a"
                opacity="0.08"
                filter="url(#packageShadow)"
              />
              <polygon
                points={`${pointString(packageShape.backLeft)} ${pointString(packageShape.frontLeft)} ${pointString(packageBottom.frontLeft)} ${pointString(packageBottom.backLeft)}`}
                fill="#cdb795"
                stroke="#b49a76"
                strokeWidth="0.8"
              />
              <polygon
                points={`${pointString(packageShape.backRight)} ${pointString(packageShape.frontRight)} ${pointString(packageBottom.frontRight)} ${pointString(packageBottom.backRight)}`}
                fill="#d8c4a5"
                stroke="#b49a76"
                strokeWidth="0.8"
              />
              <polygon
                points={`${pointString(packageShape.frontLeft)} ${pointString(packageShape.frontRight)} ${pointString(packageBottom.frontRight)} ${pointString(packageBottom.frontLeft)}`}
                fill="#e3d1b4"
                stroke="#b49a76"
                strokeWidth="0.9"
              />
              <polygon
                points={packageShape.points}
                fill="#ead9bd"
                stroke="#b49a76"
                strokeWidth="1"
              />
              <text
                x={CX}
                y={packageShape.frontY + packageSideHeight - 10}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="600"
                fill="#6f5737"
                opacity="0.8"
              >
                包裹
              </text>
            </g>
          ) : null}

          {height ? (
            <g>
              {/* width dimension below the package, outside the carton */}
              <path
                d={`M ${packageShape.frontLeft[0]} ${packageBottom.frontLeft[1]} V 530 M ${packageShape.frontRight[0]} ${packageBottom.frontRight[1]} V 530`}
                stroke="#475569"
                strokeWidth="1.1"
                strokeDasharray="3 3"
                opacity="0.8"
              />
              <path
                d={`M ${packageShape.frontLeft[0]} 522 H 298 M 422 522 H ${packageShape.frontRight[0]}`}
                stroke="#475569"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d={`M ${packageShape.frontLeft[0] - 6} 522 H ${packageShape.frontLeft[0]} M ${packageShape.frontRight[0]} 522 H ${packageShape.frontRight[0] + 6}`}
                stroke="#475569"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* length dimension along the right depth edge */}
              <path
                d={`M ${packageShape.frontRight[0]} ${packageShape.frontRight[1]} l 8 -4 M ${packageShape.backRight[0]} ${packageShape.backRight[1]} l 8 -4`}
                stroke="#475569"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d={`M ${packageShape.frontRight[0] + 8} ${packageShape.frontRight[1] - 4} L ${packageShape.backRight[0] + 8} ${packageShape.backRight[1] - 4}`}
                stroke="#475569"
                strokeWidth="1.1"
                strokeDasharray="3 3"
              />
              <path
                d={`M ${(packageShape.frontRight[0] + packageShape.backRight[0]) / 2 + 8} ${(packageShape.frontRight[1] + packageShape.backRight[1]) / 2 - 4} L 531 430`}
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            </g>
          ) : null}

          {height ? (
            <g>
              <path
                d={`M ${heightBracketX} ${heightBracketBottom} V ${heightBracketTop}`}
                stroke={COLOR_REQUIRED}
                strokeWidth="1.8"
                opacity="0.88"
              />
              <path
                d={`M ${heightBracketX - 5} ${heightBracketTop} H ${heightBracketX + 5} M ${heightBracketX - 5} ${heightBracketBottom} H ${heightBracketX + 5}`}
                stroke={COLOR_REQUIRED}
                strokeWidth="1.1"
                opacity="0.88"
              />
              <path
                d={`M 164 ${heightBracketMidY - 17} H ${heightBracketX - 2} M 164 ${heightBracketMidY + 17} H ${heightBracketX - 2}`}
                stroke={COLOR_REQUIRED}
                strokeWidth="0.8"
                opacity="0.42"
              />
            </g>
          ) : null}

          {/* required field of view */}
          <g>
            <polygon
              points={reqShape.points}
              fill={COLOR_REQUIRED}
              fillOpacity="0.035"
              stroke={COLOR_REQUIRED}
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />
            {drawReqW > 62 ? (
              <text
                x={CX - drawReqW / 2 + 3}
                y={reqShape.backY - 7}
                fontSize="9"
                fill={COLOR_REQUIRED}
                stroke="#ffffff"
                strokeWidth="3.5"
                paintOrder="stroke"
              >
                需求视场
              </text>
            ) : null}
          </g>

          {/* light cone + rays */}
          <g>
            <polygon
              points={coneFront}
              fill={fovColor}
              fillOpacity="0.055"
            />
            <polygon
              points={coneBack}
              fill={fovColor}
              fillOpacity="0.035"
            />
            <g stroke={fovColor} strokeWidth="1.1" fill="none">
              <path
                d={`M ${apertureLeft[0]} ${apertureLeft[1]} L ${fovShape.frontLeft[0]} ${fovShape.frontLeft[1]}`}
                opacity="0.5"
              />
              <path
                d={`M ${apertureRight[0]} ${apertureRight[1]} L ${fovShape.frontRight[0]} ${fovShape.frontRight[1]}`}
                opacity="0.5"
              />
              <path
                d={`M ${apertureLeft[0]} ${apertureLeft[1]} L ${fovShape.backLeft[0]} ${fovShape.backLeft[1]}`}
                opacity="0.25"
                strokeDasharray="4 5"
              />
              <path
                d={`M ${apertureRight[0]} ${apertureRight[1]} L ${fovShape.backRight[0]} ${fovShape.backRight[1]}`}
                opacity="0.25"
                strokeDasharray="4 5"
              />
            </g>
          </g>

          {/* field of view footprint */}
          <g>
            <polygon
              points={fovShape.points}
              fill={coverageOk ? 'url(#fovBlue)' : 'url(#fovRed)'}
              stroke={fovColor}
              strokeWidth="1.6"
            />
            <path
              d={`M ${fovShape.frontLeft[0]} ${fovShape.frontLeft[1]} L ${fovShape.backLeft[0]} ${fovShape.backLeft[1]}`}
              stroke={fovColor}
              strokeWidth="1"
              opacity="0.55"
            />
            <path
              d={`M ${fovShape.frontRight[0]} ${fovShape.frontRight[1]} L ${fovShape.backRight[0]} ${fovShape.backRight[1]}`}
              stroke={fovColor}
              strokeWidth="1"
              opacity="0.55"
            />
          </g>

          {/* barcode */}
          <g>
            <polygon
              points={symbolShape.points}
              fill="#ffffff"
              stroke="#8b9aad"
              strokeWidth="0.9"
            />
            {is2D ? (
              <g stroke="#0f172a" strokeWidth={barWidth} opacity="0.78">
                {horizontalGrid.map((t) => {
                  const depthWidth =
                    drawSymbolW * (PERSPECTIVE + t * (1 - PERSPECTIVE));
                  const y =
                    symbolShape.backY +
                    t * (symbolShape.frontY - symbolShape.backY);
                  return (
                    <path
                      key={`h-${t}`}
                      d={`M ${CX - depthWidth / 2} ${y} H ${CX + depthWidth / 2}`}
                    />
                  );
                })}
                {verticalGrid.map((t) => {
                  const xFront =
                    CX - drawSymbolW / 2 + t * drawSymbolW;
                  const xBack =
                    CX -
                    (drawSymbolW * PERSPECTIVE) / 2 +
                    t * drawSymbolW * PERSPECTIVE;
                  return (
                    <path
                      key={`v-${t}`}
                      d={`M ${xFront} ${symbolShape.frontY} L ${xBack} ${symbolShape.backY}`}
                    />
                  );
                })}
              </g>
            ) : (
              <g stroke="#0f172a" strokeWidth={barWidth} opacity="0.8">
                {bars.map((bar) => (
                  <path
                    key={`${bar.xFront}-${bar.xBack}`}
                    d={`M ${bar.xFront} ${symbolShape.frontY} L ${bar.xBack} ${symbolShape.backY}`}
                  />
                ))}
              </g>
            )}
          </g>

          {/* camera */}
          <g>
            <path
              d="M 214 22 H 506"
              stroke="#64748b"
              strokeWidth="1"
              opacity="0.4"
            />
            <rect
              x="296"
              y="44"
              width="128"
              height="76"
              rx="12"
              fill="#111827"
            />
            <rect
              x="304"
              y="52"
              width="112"
              height="18"
              rx="5"
              fill="#1e293b"
            />
            <circle cx="313" cy="104" r="4" fill="#22c55e" />
            <text
              x="360"
              y="108"
              textAnchor="middle"
              fontSize="9"
              letterSpacing="2.4"
              fill="#64748b"
            >
              CAMERA
            </text>
            <circle cx="410" cy="54" r="2.2" fill="#475569" />
            <circle cx="410" cy="110" r="2.2" fill="#475569" />
            <rect x="337" y="120" width="46" height="28" fill="#334155" />
            <rect x="334" y="126" width="52" height="4" fill="#475569" />
            <rect
              x="330"
              y="146"
              width="60"
              height="10"
              rx="4"
              fill="#0b1220"
            />
            <path
              d="M 337 151 H 383"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.9"
            />
          </g>

          {/* camera setting pills */}
          <g>
            <rect
              x="442"
              y="52"
              width="112"
              height="24"
              rx="6"
              fill="#ffffff"
              stroke="#e2e8f0"
            />
            <text x="452" y="68" fontSize="10" fill="#334155">
              f = {fmt(result.focalLengthMm, 1)} mm
            </text>
            <rect
              x="442"
              y="82"
              width="112"
              height="24"
              rx="6"
              fill="#ffffff"
              stroke="#e2e8f0"
            />
            <text x="452" y="98" fontSize="10" fill="#334155">
              F# {fmt(result.fNumber, 1)} · {fmt(result.sensor.pixelPitchUm, 2)} µm
            </text>
          </g>

          {/* working distance dimension, grouped with the left-side heights */}
          <g>
            <path
              d={`M ${WD_DIM_X} ${LENS_Y} H 330`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.7"
            />
            <path
              d={`M ${WD_DIM_X} ${PLANE_Y} H ${fovShape.frontLeft[0]}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.7"
            />
            <path
              d={`M ${WD_DIM_X} ${LENS_Y} V ${PLANE_Y}`}
              stroke="#64748b"
              strokeWidth="1.2"
              markerStart="url(#dimArrow)"
              markerEnd="url(#dimArrow)"
            />
            <rect
              x={WD_DIM_X - 16}
              y={wdMid - (height ? 29 : 22)}
              width="116"
              height={height ? 58 : 44}
              rx="8"
              fill="#ffffff"
              stroke="#e2e8f0"
            />
            <text
              x={WD_DIM_X - 6}
              y={wdMid - (height ? 14 : 7)}
              fontSize="9"
              fill="#64748b"
            >
              工作距离 WD
            </text>
            <text
              x={WD_DIM_X - 6}
              y={wdMid + (height ? 6 : 14)}
              fontSize={height ? '12' : '15'}
              fontWeight="700"
              fill="#0f172a"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            >
              {wdLabel}
              <tspan fontSize="9.5" fontWeight="500" fill="#64748b">
                {' '}
                mm
              </tspan>
            </text>
            {height ? (
              <text
                x={WD_DIM_X - 6}
                y={wdMid + 21}
                fontSize="8"
                fill="#94a3b8"
              >
                对焦 {fmtMm(height.focusWorkingDistanceMm)} mm
              </text>
            ) : null}
          </g>

          {/* FOV width / height annotated directly on the blue projection */}
          <g>
            <path
              d={`M ${fovShape.frontLeft[0]} ${fovShape.frontY} V ${fovWidthDimY + 4}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <path
              d={`M ${fovShape.frontRight[0]} ${fovShape.frontY} V ${fovWidthDimY + 4}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <path
              d={`M ${fovShape.frontLeft[0]} ${fovWidthDimY} H ${fovShape.frontRight[0]}`}
              stroke="#64748b"
              strokeWidth="1.2"
              markerStart="url(#dimArrow)"
              markerEnd="url(#dimArrow)"
            />
            <text
              x={CX}
              y={fovWidthDimY - 4}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              fill={fovColor}
              stroke="#ffffff"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {fovWLabel}
            </text>

            <path
              d={`M ${fovShape.frontRight[0]} ${fovShape.frontRight[1]} H ${fovHeightFront[0]}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <path
              d={`M ${fovShape.backRight[0]} ${fovShape.backRight[1]} H ${fovHeightBack[0]}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <path
              d={`M ${fovHeightBack[0]} ${fovHeightBack[1]} L ${fovHeightFront[0]} ${fovHeightFront[1]}`}
              stroke="#64748b"
              strokeWidth="1.2"
              markerStart="url(#dimArrow)"
              markerEnd="url(#dimArrow)"
            />
            <text
              x={fovHeightMidX + 8}
              y={fovHeightMidY - 4}
              fontSize="9"
              fontWeight="700"
              fill={fovColor}
              stroke="#ffffff"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {fovHLabel}
            </text>
          </g>

          {/* mounting height: lens front to the support surface. Keep the
              input available even when the calculated result is invalid so
              it can always be corrected from the diagram. */}
          <g>
            <path
              d={`M ${mountBracketX} ${mountBracketBottom} H ${packageShape.frontLeft[0]}`}
              stroke="#94a3b8"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.6"
            />
            <path
              d={`M ${mountBracketX} ${mountBracketTop} V ${mountBracketBottom}`}
              stroke="#64748b"
              strokeWidth="1.2"
              markerStart="url(#dimArrow)"
              markerEnd="url(#dimArrow)"
            />
            <text
              x={mountBracketX - 6}
              y={mountBracketTop - 5}
              textAnchor="end"
              fontSize="8"
              fill="#94a3b8"
            >
              镜头前端
            </text>
            <text
              x={mountBracketX - 6}
              y={mountBracketBottom + 11}
              textAnchor="end"
              fontSize="8"
              fill="#94a3b8"
            >
              支撑面
            </text>
            <SvgDimensionInput
              x={80}
              y={mountBracketMidY - 13.5}
              width={136}
              height={27}
              label="安装高度"
              ariaLabel="相机安装高度"
              value={inputs.height.mountingHeightMm}
              min={100}
              max={10000}
              step={10}
              onChange={(mountingHeightMm) =>
                onChange('height', { mountingHeightMm })
              }
            />
          </g>

          {/* direct dimension inputs on the carton edges */}
          {height ? (
            <g>
              <path
                d="M 523 431 H 531"
                stroke="#b49a76"
                strokeWidth="1"
                opacity="0.7"
              />
              <SvgDimensionInput
                x={297}
                y={508}
                width={126}
                height={28}
                label="W"
                ariaLabel="包裹宽度 W"
                value={height.packageWidthMm}
                min={50}
                onChange={(packageWidthMm) =>
                  onChange('height', { packageWidthMm })
                }
              />
              <SvgDimensionInput
                x={531}
                y={416}
                width={104}
                height={28}
                label="L"
                ariaLabel="包裹长度 L"
                value={height.packageLengthMm}
                min={50}
                onChange={(packageLengthMm) =>
                  onChange('height', { packageLengthMm })
                }
              />
              <SvgDimensionInput
                x={20}
                y={437}
                width={112}
                height={27}
                label="Hmax"
                ariaLabel="包裹高度上限 H"
                value={height.maxHeightMm}
                onChange={(maxHeightMm) =>
                  onChange('height', { maxHeightMm })
                }
              />
              <SvgDimensionInput
                x={20}
                y={470}
                width={112}
                height={27}
                label="Hmin"
                ariaLabel="包裹高度下限 H"
                value={height.minHeightMm}
                onChange={(minHeightMm) =>
                  onChange('height', { minHeightMm })
                }
              />
            </g>
          ) : null}

          {/* legend */}
          <g transform="translate(24,26)">
            <rect
              width="190"
              height="78"
              rx="10"
              fill="#ffffff"
              fillOpacity="0.88"
              stroke="#e2e8f0"
            />
            <rect
              x="12"
              y="13"
              width="12"
              height="12"
              rx="2"
              fill={fovColor}
              fillOpacity="0.16"
              stroke={fovColor}
            />
            <text x="32" y="23" fontSize="9.5" fill="#475569">
              FOV 视场
            </text>
            <rect
              x="12"
              y="33"
              width="12"
              height="12"
              rx="2"
              fill="none"
              stroke={COLOR_REQUIRED}
              strokeDasharray="3 2"
            />
            <text x="32" y="43" fontSize="9.5" fill="#475569">
              需求视场（含余量）
            </text>
            <rect
              x="12"
              y="53"
              width="12"
              height="12"
              rx="2"
              fill="#ffffff"
              stroke="#8b9aad"
            />
            <path
              d="M 15 56 V 62 M 18 56 V 62 M 21 56 V 62"
              stroke="#0f172a"
              strokeWidth="0.8"
            />
            <text x="32" y="63" fontSize="9.5" fill="#475569">
              条码 / 被测物
            </text>
          </g>

          <text
            x="696"
            y="34"
            textAnchor="end"
            fontSize="9"
            letterSpacing="1.2"
            fill="#94a3b8"
          >
            SCHEMATIC · NOT TO SCALE
          </text>
        </svg>
      </div>

      <div className="diagram-caption">
        <div className="caption-primary">
          <span className="caption-dot" />
          <strong>{barcodeName}</strong>
          <span>
            {fmtMm(inputs.barcode.widthMm)} × {fmtMm(inputs.barcode.heightMm)} mm
          </span>
          <span className="caption-sep">/</span>
          <span>X {fmtMm(inputs.barcode.moduleMm)} mm</span>
          <span className="caption-sep">/</span>
          <span>{inputs.barcode.kind}</span>
        </div>
        <div className="caption-secondary">
          <span>
            视场角 {fmt(result.fov.hAngleDeg, 1)}° × {fmt(result.fov.vAngleDeg, 1)}°
          </span>
          <span className="caption-sep">/</span>
          <span>
            {fmt(result.magnification, 3)}× · {fmt(result.sensor.pixelPitchUm, 2)} µm
          </span>
          {height ? (
            <>
              <span className="caption-sep">/</span>
              <span>
                包裹 {fmtMm(height.packageLengthMm)}×
                {fmtMm(height.packageWidthMm)} mm · 货高{' '}
                {fmtMm(height.minHeightMm)}–{fmtMm(height.maxHeightMm)} · 对焦{' '}
                {fmtMm(height.focusWorkingDistanceMm)} mm
              </span>
            </>
          ) : null}
          {coverageCheck ? (
            <span
              className={`caption-status tone-${coverageCheck.status}`}
            >
              <Icon
                name={
                  coverageCheck.status === 'pass'
                    ? 'check'
                    : coverageCheck.status === 'warn'
                      ? 'alert'
                      : 'x'
                }
                size={12}
              />
              {statusLabel}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
