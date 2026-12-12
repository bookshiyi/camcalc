import {
  BARCODE_PRESETS,
  INTERFACES,
  LENS_FORMATS,
  SENSORS,
  STANDARD_FOCALS,
} from '../lib/catalog';
import { fmt, fmtMm, fmtPct, fmtRange } from '../lib/format';
import type { CalcResult, Inputs, UpdateInputs } from '../lib/types';
import {
  Icon,
  NumberField,
  Section,
  Segmented,
  SelectField,
} from './ui';

interface ControlPanelProps {
  inputs: Inputs;
  result: CalcResult;
  onChange: UpdateInputs;
  onReset: () => void;
}

const ORIENTATION_OPTIONS = [
  { value: 'landscape' as const, label: '横向' },
  { value: 'portrait' as const, label: '纵向 (旋转 90°)' },
];

const KIND_OPTIONS = [
  { value: '1D' as const, label: '一维码' },
  { value: '2D' as const, label: '二维码' },
];

export function ControlPanel({
  inputs,
  result,
  onChange,
  onReset,
}: ControlPanelProps) {
  const { barcode, optics, motion, acquisition, requirement, height } =
    inputs;
  const sensor = result.sensor;
  const rangeMode = height.mode === 'range';
  const heightMid = (height.minHeightMm + height.maxHeightMm) / 2;
  const interfacePreset =
    INTERFACES.find((item) => item.id === acquisition.interfaceId) ??
    INTERFACES[0];

  const setBarcodeSize = (patch: Partial<Inputs['barcode']>) => {
    onChange('barcode', { ...patch, presetId: 'custom' });
  };

  const selectBarcodePreset = (presetId: string) => {
    const preset = BARCODE_PRESETS.find((item) => item.id === presetId);
    if (!preset || preset.id === 'custom') {
      onChange('barcode', { presetId: 'custom' });
      return;
    }
    onChange('barcode', {
      presetId: preset.id,
      kind: preset.kind,
      moduleMm: preset.moduleMm,
      widthMm: preset.widthMm,
      heightMm: preset.heightMm,
    });
  };

  const updateCustomSensor = (
    patch: Partial<Inputs['optics']['customSensor']>,
  ) => {
    onChange('optics', {
      customSensor: { ...optics.customSensor, ...patch },
    });
  };

  const setHeightMode = (mode: 'fixed' | 'range') => {
    if (mode === 'range') {
      onChange('height', {
        mode,
        mountingHeightMm: optics.workingDistanceMm + heightMid,
      });
      return;
    }
    const restoredWd =
      result.height?.focusWorkingDistanceMm ?? optics.workingDistanceMm;
    onChange('optics', { workingDistanceMm: restoredWd });
    onChange('height', { mode });
  };

  const feasibleMin = result.feasible?.focalMinMm;
  const feasibleMax = result.feasible?.focalMaxMm;

  const lensHint = `像面 Ø${fmt(result.lensImageCircleMm, 1)} mm · 传感器对角线 Ø${fmt(sensor.diagonalMm, 2)} mm · ${
    result.lensImageCircleMm >= sensor.diagonalMm ? '可覆盖' : '存在暗角风险'
  }`;

  const sensorHint =
    optics.sensorId === 'custom'
      ? '靶面尺寸由像素数与像元尺寸计算'
      : `${sensor.vendor} · 靶面 ${fmtMm(sensor.widthMm)} × ${fmtMm(sensor.heightMm)} mm · 像元 ${fmt(sensor.pixelPitchUm, 2)} µm`;

  const interfaceHint = `${fmt(interfacePreset.capacityMBps, 0)} MB/s 有效带宽 · 当前占用 ${fmtPct(result.bandwidth.utilizationPct, 0)} · 接口上限 ${fmt(result.bandwidth.maxFps, 1)} fps`;

  return (
    <aside className="panel">
      <header className="panel-head">
        <div>
          <h2>计算参数</h2>
          <p>调整参数，左侧实时校核</p>
        </div>
        <button type="button" className="btn btn--ghost" onClick={onReset}>
          <Icon name="reset" size={15} />
          重置
        </button>
      </header>

      <Section icon="barcode" title="被测物与运动" aside="SYMBOL">
        <SelectField
          label="码制 / 预设"
          value={barcode.presetId}
          options={BARCODE_PRESETS.map((preset) => ({
            value: preset.id,
            label: preset.label,
          }))}
          onChange={selectBarcodePreset}
        />

        <Segmented
          label="条码方向（相对传感器）"
          value={barcode.orientation}
          options={ORIENTATION_OPTIONS}
          onChange={(orientation) => onChange('barcode', { orientation })}
        />

        {barcode.presetId === 'custom' ? (
          <Segmented
            label="码制类型"
            value={barcode.kind}
            options={KIND_OPTIONS}
            onChange={(kind) => onChange('barcode', { kind })}
          />
        ) : null}

        <div className="field-row">
          <NumberField
            label={barcode.kind === '1D' ? '窄条 / 模块宽度' : '模块尺寸 X'}
            value={barcode.moduleMm}
            onChange={(moduleMm) => setBarcodeSize({ moduleMm })}
            min={0.02}
            max={10}
            step={0.01}
            unit="mm"
            hint="X-dim"
          />
          <NumberField
            label="条码宽度"
            value={barcode.widthMm}
            onChange={(widthMm) => setBarcodeSize({ widthMm })}
            min={0.2}
            max={3000}
            step={0.1}
            unit="mm"
            hint="不含静区"
          />
        </div>

        <div className="field-row">
          <NumberField
            label="条码高度"
            value={barcode.heightMm}
            onChange={(heightMm) => setBarcodeSize({ heightMm })}
            min={0.2}
            max={3000}
            step={0.1}
            unit="mm"
          />
          <NumberField
            label="位置偏差 ±"
            value={barcode.positionOffsetMm}
            onChange={(positionOffsetMm) =>
              onChange('barcode', { positionOffsetMm })
            }
            min={0}
            max={200}
            step={1}
            unit="mm"
            hint="每侧"
          />
        </div>

        <div className="field-row">
          <NumberField
            label="视场余量"
            value={optics.fovMarginPct}
            onChange={(fovMarginPct) => onChange('optics', { fovMarginPct })}
            min={0}
            max={100}
            step={5}
            unit="%"
            hint="定位/倾斜"
          />
          <div className="field">
            <div className="field-head">
              <span className="field-label">静区（自动计入）</span>
              <span className="field-hint">1D 20X · 2D 8X</span>
            </div>
            <div className="derived-value">
              {fmtMm(result.requirements.quietZoneMm)}
              <small>mm</small>
            </div>
          </div>
        </div>

        <div className="field-row">
          <NumberField
            label="产线速度"
            value={motion.speedMmPerS}
            onChange={(speedMmPerS) => onChange('motion', { speedMmPerS })}
            min={0}
            max={10000}
            step={10}
            unit="mm/s"
          />
          <NumberField
            label="曝光时间"
            value={motion.exposureUs}
            onChange={(exposureUs) => onChange('motion', { exposureUs })}
            min={1}
            max={100000}
            step={1}
            unit="µs"
            hint={
              Number.isFinite(result.blur.maxExposureUs)
                ? `≤ ${fmt(result.blur.maxExposureUs, 0)} µs`
                : undefined
            }
          />
        </div>

        <NumberField
          label="最小包裹节距"
          value={motion.packagePitchMm}
          onChange={(packagePitchMm) =>
            onChange('motion', { packagePitchMm })
          }
          min={50}
          max={5000}
          step={10}
          unit="mm"
          hint={
            motion.packagePitchMm > 0
              ? `触发 ≥ ${fmt(motion.speedMmPerS / motion.packagePitchMm, 2)} Hz`
              : '需大于 0'
          }
        />

        <p className="inline-note">
          条码尺寸按符号本体填写。需求视场会自动加入静区（1D 20X / 2D 8X）与两侧位置偏差，百分比余量用于定位与倾斜裕量。
        </p>
      </Section>

      <Section icon="ruler" title="包裹尺寸与高度" aside="PACKAGE">
        <Segmented
          label="被测面高度"
          value={height.mode}
          options={[
            { value: 'fixed', label: '固定平面' },
            { value: 'range', label: '货物高低变化' },
          ]}
          onChange={setHeightMode}
        />

        {rangeMode ? (
          <>
            <NumberField
              label="相机安装高度"
              value={height.mountingHeightMm}
              onChange={(mountingHeightMm) =>
                onChange('height', { mountingHeightMm })
              }
              min={100}
              max={10000}
              step={10}
              unit="mm"
              hint="镜头前端到皮带面"
            />

            <div className="field-row">
              <NumberField
                label="包裹长度 L"
                value={height.packageLengthMm}
                onChange={(packageLengthMm) =>
                  onChange('height', { packageLengthMm })
                }
                min={50}
                max={5000}
                step={10}
                unit="mm"
                hint="沿产线"
              />
              <NumberField
                label="包裹宽度 W"
                value={height.packageWidthMm}
                onChange={(packageWidthMm) =>
                  onChange('height', { packageWidthMm })
                }
                min={50}
                max={5000}
                step={10}
                unit="mm"
                hint="横向"
              />
            </div>

            <div className="field-row">
              <NumberField
                label="包裹高度下限 H"
                value={height.minHeightMm}
                onChange={(minHeightMm) =>
                  onChange('height', { minHeightMm })
                }
                min={0}
                max={5000}
                step={10}
                unit="mm"
              />
              <NumberField
                label="包裹高度上限 H"
                value={height.maxHeightMm}
                onChange={(maxHeightMm) =>
                  onChange('height', { maxHeightMm })
                }
                min={0}
                max={5000}
                step={10}
                unit="mm"
              />
            </div>

            <div className="derived-readout">
              <div>
                <span>包裹尺寸 L×W×H</span>
                <strong>
                  {fmtMm(height.packageLengthMm)} ×{' '}
                  {fmtMm(height.packageWidthMm)} ×{' '}
                  {fmtMm(height.minHeightMm)}–{fmtMm(height.maxHeightMm)} mm
                </strong>
              </div>
              <div>
                <span>实际 WD 范围</span>
                <strong>
                  {result.height
                    ? `${fmtRange(
                        result.height.nearWorkingDistanceMm,
                        result.height.farWorkingDistanceMm,
                      )} mm`
                    : '—'}
                </strong>
              </div>
              <div>
                <span>对焦 WD</span>
                <strong>
                  {result.height
                    ? `${fmtMm(result.height.focusWorkingDistanceMm)} mm`
                    : '—'}
                </strong>
              </div>
              <div>
                <span>需求景深</span>
                <strong>
                  {result.height
                    ? `${fmtMm(result.height.dofRequirementMm)} mm`
                    : '—'}
                </strong>
              </div>
            </div>

            <p className="inline-note">
              包裹长宽只用于示意与方案沟通，不改变光学约束；读码约束由条码尺寸、静区和位置偏差决定。近点（高货）视场最小，远点（矮货）像素/模块最低。固定对焦需让景深覆盖整个货高范围。
            </p>
          </>
        ) : (
          <p className="inline-note">
            固定安装面使用工作距离 WD。启用高度变化后，会按货物最高/最低点分别校核视场、分辨率与景深。
          </p>
        )}
      </Section>

      <Section icon="camera" title="光学系统" aside="OPTICS">
        {rangeMode ? (
          <div className="derived-field">
            <div className="field-head">
              <span>工作距离 WD</span>
              <span className="field-hint">安装高度 − 货高中点</span>
            </div>
            <div className="derived-value">
              {fmtMm(result.workingDistanceMm)}
              <small>mm</small>
            </div>
          </div>
        ) : (
          <NumberField
            label="工作距离 WD"
            value={optics.workingDistanceMm}
            onChange={(workingDistanceMm) =>
              onChange('optics', { workingDistanceMm })
            }
            min={20}
            max={5000}
            step={10}
            unit="mm"
            slider
            sliderMin={50}
            sliderMax={2000}
            sliderStep={10}
            hint="镜头前端到被测面"
          />
        )}

        <NumberField
          label="焦距 f"
          value={optics.focalLengthMm}
          onChange={(focalLengthMm) => onChange('optics', { focalLengthMm })}
          min={2}
          max={200}
          step={1}
          unit="mm"
          slider
          sliderMin={4}
          sliderMax={75}
          sliderStep={1}
          hint={`视场角 ${fmt(result.fov.hAngleDeg, 1)}° × ${fmt(result.fov.vAngleDeg, 1)}°`}
        />

        <div className="focal-block">
          <div className="focal-block-head">
            <span>标准焦段</span>
            <span className="legend">
              <i className="legend-dot is-feasible" />
              可用
              <i className="legend-dot is-recommended" />
              推荐
            </span>
          </div>
          <div className="focal-chips">
            {STANDARD_FOCALS.map((focal) => {
              const isFeasible =
                Number.isFinite(feasibleMin) &&
                Number.isFinite(feasibleMax) &&
                focal >= (feasibleMin as number) * 0.995 &&
                focal <= (feasibleMax as number) * 1.005;
              const isRecommended = focal === result.recommendedFocalMm;
              const isCurrent = focal === optics.focalLengthMm;
              return (
                <button
                  key={focal}
                  type="button"
                  className={[
                    'focal-chip',
                    isFeasible ? 'is-feasible' : '',
                    isRecommended ? 'is-recommended' : '',
                    isCurrent ? 'is-current' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={`${focal} mm · ${
                    isFeasible ? '在当前约束内可用' : '不满足当前视场/分辨率约束'
                  }${isRecommended ? ' · 推荐' : ''}`}
                  onClick={() =>
                    onChange('optics', { focalLengthMm: focal })
                  }
                >
                  {isRecommended ? <Icon name="spark" size={10} /> : null}
                  {focal}
                </button>
              );
            })}
          </div>
          <p className="focal-hint">
            {result.feasible
              ? `当前工况可用焦距 ${fmtRange(
                  result.feasible.focalMinMm,
                  result.feasible.focalMaxMm,
                )} mm`
              : '当前传感器下无同时满足视场与读码分辨率的焦距'}
          </p>
        </div>

        <div className="field-row">
          <NumberField
            label="光圈 F#"
            value={optics.fNumber}
            onChange={(fNumber) => onChange('optics', { fNumber })}
            min={1.2}
            max={32}
            step={0.1}
            unit="F"
            hint={
              rangeMode && result.height
                ? result.height.fixedApertureFeasible &&
                  result.height.requiredFNumberForCurrent
                  ? `覆盖货高需 F/${result.height.requiredFNumberForCurrent}`
                  : '固定光圈不可行'
                : undefined
            }
          />
          <NumberField
            label="容许弥散圆"
            value={optics.cocPx}
            onChange={(cocPx) => onChange('optics', { cocPx })}
            min={0.5}
            max={8}
            step={0.5}
            unit="px"
            hint="2 px 常用"
          />
        </div>

        <NumberField
          label="光源波长"
          value={optics.wavelengthNm}
          onChange={(wavelengthNm) =>
            onChange('optics', { wavelengthNm })
          }
          min={400}
          max={1000}
          step={10}
          unit="nm"
          hint="红光读码 630–660"
        />

        <SelectField
          label="传感器"
          value={optics.sensorId}
          options={[
            ...SENSORS.map((item) => ({
              value: item.id,
              label: `${item.label} — ${item.vendor.replace('Sony ', '')}`,
            })),
            { value: 'custom', label: '自定义传感器' },
          ]}
          onChange={(sensorId) => {
            if (sensorId === 'custom' && optics.sensorId !== 'custom') {
              onChange('optics', {
                sensorId,
                customSensor: {
                  widthPx: sensor.widthPx,
                  heightPx: sensor.heightPx,
                  pixelPitchUm: sensor.pixelPitchUm,
                },
              });
              return;
            }
            onChange('optics', { sensorId });
          }}
          hint={sensorHint}
        />

        {optics.sensorId === 'custom' ? (
          <div className="custom-sensor">
            <div className="field-row">
              <NumberField
                label="水平像素"
                value={optics.customSensor.widthPx}
                onChange={(widthPx) => updateCustomSensor({ widthPx })}
                min={100}
                max={20000}
                step={1}
                unit="px"
              />
              <NumberField
                label="垂直像素"
                value={optics.customSensor.heightPx}
                onChange={(heightPx) => updateCustomSensor({ heightPx })}
                min={100}
                max={20000}
                step={1}
                unit="px"
              />
            </div>
            <NumberField
              label="像元尺寸"
              value={optics.customSensor.pixelPitchUm}
              onChange={(pixelPitchUm) =>
                updateCustomSensor({ pixelPitchUm })
              }
              min={1}
              max={30}
              step={0.01}
              unit="µm"
            />
          </div>
        ) : null}

        <SelectField
          label="镜头像面规格"
          value={optics.lensFormatId}
          options={LENS_FORMATS.map((item) => ({
            value: item.id,
            label: item.label,
          }))}
          onChange={(lensFormatId) => onChange('optics', { lensFormatId })}
          hint={lensHint}
        />
      </Section>

      <Section icon="chip" title="采集与质量判据" aside="ACQUISITION">
        <div className="field-row">
          <NumberField
            label="帧率"
            value={acquisition.fps}
            onChange={(fps) => onChange('acquisition', { fps })}
            min={1}
            max={1000}
            step={1}
            unit="fps"
          />
          <SelectField
            label="位深"
            value={String(acquisition.bitDepth)}
            options={[8, 10, 12, 16].map((depth) => ({
              value: String(depth),
              label: `${depth} bit`,
            }))}
            onChange={(bitDepth) =>
              onChange('acquisition', { bitDepth: Number(bitDepth) })
            }
          />
        </div>

        <SelectField
          label="相机接口"
          value={acquisition.interfaceId}
          options={INTERFACES.map((item) => ({
            value: item.id,
            label: item.label,
          }))}
          onChange={(interfaceId) =>
            onChange('acquisition', { interfaceId })
          }
          hint={interfaceHint}
        />

        <div className="field-row">
          <NumberField
            label="像素 / 模块要求"
            value={requirement.pixelsPerModule}
            onChange={(pixelsPerModule) =>
              onChange('requirement', { pixelsPerModule })
            }
            min={1}
            max={20}
            step={0.5}
            unit="px"
            hint="1D ≥3 · 2D ≥3–5"
          />
          <NumberField
            label={rangeMode ? '额外景深余量' : '景深需求'}
            value={requirement.depthOfFieldMm}
            onChange={(depthOfFieldMm) =>
              onChange('requirement', { depthOfFieldMm })
            }
            min={0}
            max={200}
            step={0.5}
            unit="mm"
            hint={
              rangeMode && result.height
                ? `+ 货高 ${fmtMm(result.height.rangeMm)} mm`
                : '码面高度波动'
            }
          />
        </div>

        <div className="quick-presets">
          <span>读码难度</span>
          <div className="quick-preset-buttons">
            {[
              { value: 4, label: '标准 4' },
              { value: 6, label: '高可靠 6' },
              { value: 8, label: 'DPM / 难读 8' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                className={
                  requirement.pixelsPerModule === option.value
                    ? 'is-active'
                    : ''
                }
                onClick={() =>
                  onChange('requirement', {
                    pixelsPerModule: option.value,
                  })
                }
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <NumberField
          label="允许运动模糊"
          value={acquisition.allowedBlurPx}
          onChange={(allowedBlurPx) =>
            onChange('acquisition', { allowedBlurPx })
          }
          min={0.1}
          max={5}
          step={0.1}
          unit="px"
          hint="建议 ≤1 px"
        />

        <p className="inline-note">
          {rangeMode
            ? '高度模式下，像素/模块按最远（最矮货物）校核，视场按最近（最高货物）校核；景深需求 = 货高范围 + 额外余量。'
            : '读码经验：一维码至少 3 px/模块，二维码 3–5 px/模块；低对比度、高速或 DPM 码建议 5–8 px，并通过实拍验证解码率。'}
        </p>
      </Section>
    </aside>
  );
}
