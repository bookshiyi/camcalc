import {
  fmt,
  fmtDimension,
  fmtDof,
  fmtMm,
  fmtRange,
  fmtResolution,
} from '../lib/format';
import type { CalcResult, Constraint, Status } from '../lib/types';
import { Icon, Metric, StatusIcon } from './ui';

const STATUS_LABEL: Record<Status, string> = {
  pass: '通过',
  warn: '注意',
  fail: '不通过',
};

const VERDICT_TITLE: Record<Status, string> = {
  pass: '方案可行',
  warn: '可用，但裕量偏紧',
  fail: '需要调整方案',
};

function ratioTone(ratio: number, warnBelow: number): Status {
  if (!Number.isFinite(ratio)) return 'pass';
  if (ratio < 1) return 'fail';
  if (ratio < warnBelow) return 'warn';
  return 'pass';
}

function worseRatioTone(
  ratio: number,
  warnAbove: number,
  failAbove: number,
): Status {
  if (!Number.isFinite(ratio)) return 'pass';
  if (ratio > failAbove) return 'fail';
  if (ratio > warnAbove) return 'warn';
  return 'pass';
}

function apertureNote(
  current: number,
  currentRequired: number | null,
  recommendedF: number | null,
  fixedApertureFeasible: boolean,
): string {
  if (recommendedF !== null) {
    return `当前 F/${fmt(current, 1)} · 推荐 F/${recommendedF}`;
  }
  if (fixedApertureFeasible && currentRequired !== null) {
    return `当前焦距需 F/${currentRequired}`;
  }
  return '景深/衍射冲突';
}

export function ResultsPanel({ result }: { result: CalcResult }) {
  const check = (id: string): Constraint | undefined =>
    result.checks.find((item) => item.id === id);
  const tone = (id: string): Status | 'neutral' => check(id)?.status ?? 'neutral';

  const feasible = result.feasible;
  const recommended = result.recommendedFocalMm;
  const recommendedFNumber = result.recommendedFNumber;
  const wdRange = result.recommendedWorkingDistance;
  const height = result.height;
  const focalInRange =
    feasible !== null &&
    result.focalLengthMm >= feasible.focalMinMm * 0.995 &&
    result.focalLengthMm <= feasible.focalMaxMm * 1.005;
  const wdInRange =
    wdRange !== null &&
    result.workingDistanceMm >= wdRange.minMm &&
    result.workingDistanceMm <= wdRange.maxMm;

  const recommendationNote = !feasible
    ? '当前传感器无法同时满足需求视场与像素/模块要求，请先提高传感器分辨率 / 减小像元，或调整工作距离。'
    : height
      ? recommended !== null && recommendedFNumber !== null
        ? `高度模式下，${recommended} mm + F/${recommendedFNumber} 的综合裕量最大。固定光圈会减少进光量，且当前像元下衍射已接近模块尺度，请复核频闪照度与实拍解码率。`
        : '货高范围超出固定光圈同时满足景深与衍射的窗口；推荐焦距仅适用于自动对焦、液态镜头或多相机方案，或缩小货高范围。'
      : recommended !== null
        ? `在标准焦段内，${recommended} mm 的视场与分辨率综合裕量最大。下单前请复核镜头接口、最近物距、畸变与景深。`
        : '当前约束区间内没有标准焦距镜头，可按可用区间选择定制焦距或微调工作距离。';

  const coverage = check('fov');

  return (
    <div className="results">
      <section className={`card verdict verdict--${result.overall}`}>
        <div className="verdict-icon">
          <StatusIcon status={result.overall} size={22} />
        </div>
        <div className="verdict-copy">
          <span className="eyebrow">SELECTION CHECK</span>
          <h2>{VERDICT_TITLE[result.overall]}</h2>
          <p>{result.message}</p>
        </div>
        <div className="verdict-counts" aria-label="校核项统计">
          {result.counts.pass > 0 ? (
            <span className="count count--pass">
              <Icon name="check" size={13} />
              {result.counts.pass}
            </span>
          ) : null}
          {result.counts.warn > 0 ? (
            <span className="count count--warn">
              <Icon name="alert" size={13} />
              {result.counts.warn}
            </span>
          ) : null}
          {result.counts.fail > 0 ? (
            <span className="count count--fail">
              <Icon name="x" size={13} />
              {result.counts.fail}
            </span>
          ) : null}
        </div>
      </section>

      <section className="card recommend-card">
        <div className="card-head">
          <div>
            <h2>选型建议</h2>
            <p>
              {height
                ? '含高度范围景深、视场与读码分辨率综合校核'
                : '按视场覆盖与读码分辨率的综合裕量计算'}
            </p>
          </div>
          <span className={`tag tag--${coverage?.status ?? 'neutral'}`}>
            {coverage?.status === 'fail'
              ? '视场不足'
              : feasible
                ? '区间可行'
                : '约束冲突'}
          </span>
        </div>

        <div className="recommend-body">
          <div className="recommend-focal">
            <span className="recommend-focal-label">推荐焦距</span>
            <div className="recommend-focal-value">
              {recommended !== null ? recommended : '—'}
              <small>mm</small>
            </div>
            <span className="recommend-focal-range">
              {feasible
                ? `可用 ${fmtRange(feasible.focalMinMm, feasible.focalMaxMm)} mm`
                : '无可用焦距区间'}
              {height
                ? ` · ${recommendedFNumber !== null ? `建议 F/${recommendedFNumber}` : '需动态对焦'}`
                : ''}
            </span>
          </div>

          <div className="recommend-facts">
            <div className="fact">
              <span>当前焦距</span>
              <strong>{fmt(result.focalLengthMm, 1)} mm</strong>
              <em className={focalInRange ? 'tone-pass' : 'tone-fail'}>
                {focalInRange
                  ? height
                    ? 'FOV/PPM 区间内'
                    : '在区间内'
                  : '超出区间'}
              </em>
            </div>
            {height ? (
              <div className="fact">
                <span>建议光圈</span>
                <strong>
                  {recommendedFNumber !== null
                    ? `F/${recommendedFNumber}`
                    : '需动态对焦'}
                </strong>
                <em
                  className={
                    recommendedFNumber !== null ? 'tone-pass' : 'tone-warn'
                  }
                >
                  {apertureNote(
                    result.fNumber,
                    height.requiredFNumberForCurrent,
                    recommendedFNumber,
                    height.fixedApertureFeasible,
                  )}
                </em>
              </div>
            ) : (
              <div className="fact">
                <span>当前镜头安装距离</span>
                <strong>
                  {wdRange
                    ? `${fmtRange(wdRange.minMm, wdRange.maxMm)} mm`
                    : '—'}
                </strong>
                <em className={wdInRange ? 'tone-pass' : 'tone-warn'}>
                  {wdRange
                    ? wdInRange
                      ? `当前 ${fmtMm(result.workingDistanceMm)} mm 合格`
                      : `当前 ${fmtMm(result.workingDistanceMm)} mm 需移动`
                    : '视场/分辨率不可兼得'}
                </em>
              </div>
            )}
            <div className="fact">
              <span>最低传感器像素</span>
              <strong>
                {fmt(result.requiredPixels.width, 0)} ×{' '}
                {fmt(result.requiredPixels.height, 0)}
              </strong>
              <em>按需求视场与像素/模块</em>
            </div>
          </div>
        </div>

        <p className="recommend-note">
          <Icon name="info" size={14} />
          {recommendationNote}
        </p>
      </section>

      {height ? (
        <section className="card height-card">
          <div className="card-head">
            <div>
              <h2>高度范围分析</h2>
              <p>
                安装 {fmtMm(height.mountingHeightMm)} mm · 包裹{' '}
                {fmtMm(height.packageLengthMm)} ×{' '}
                {fmtMm(height.packageWidthMm)} mm · 货高{' '}
                {fmtMm(height.minHeightMm)}–{fmtMm(height.maxHeightMm)} mm ·
                对焦货高 {fmtMm(height.focusHeightMm)} mm
              </p>
            </div>
            <span className={`tag tag--${height.status}`}>
              {height.status === 'pass'
                ? '范围可控'
                : height.status === 'warn'
                  ? '裕量偏紧'
                  : '约束超限'}
            </span>
          </div>

          <div className="height-body">
            <div className="height-wd">
              <span className="height-label">实际工作距离 WD</span>
              <strong>
                {fmtRange(
                  height.nearWorkingDistanceMm,
                  height.farWorkingDistanceMm,
                )}{' '}
                <small>mm</small>
              </strong>
              <div className="height-track" aria-hidden="true">
                <i className="track-mark is-near" />
                <i className="track-mark is-focus" />
                <i className="track-mark is-far" />
              </div>
              <div className="height-track-labels">
                <span>近点 {fmtMm(height.nearWorkingDistanceMm)}</span>
                <span>对焦 {fmtMm(height.focusWorkingDistanceMm)}</span>
                <span>远点 {fmtMm(height.farWorkingDistanceMm)}</span>
              </div>
            </div>

            <div className="height-facts">
              <div className="height-fact">
                <span>近点视场（高货）</span>
                <strong>
                  {fmtDimension(height.nearFov.widthMm)} ×{' '}
                  {fmtDimension(height.nearFov.heightMm)} mm
                </strong>
                <em
                  className={`tone-${ratioTone(height.nearCoverageRatio, 1.1)}`}
                >
                  覆盖 ×{fmt(height.nearCoverageRatio, 2)}
                </em>
              </div>
              <div className="height-fact">
                <span>远点像素/模块（矮货）</span>
                <strong>{fmt(height.farPixelsPerModule, 2)} px</strong>
                <em
                  className={`tone-${ratioTone(height.farPpmRatio, 1.2)}`}
                >
                  要求 ≥ {fmt(result.requirements.pixelsPerModule, 1)}
                </em>
              </div>
              <div className="height-fact">
                <span>景深 / 货高</span>
                <strong>
                  {fmtMm(result.dofMm)} / {fmtMm(height.dofRequirementMm)} mm
                </strong>
                <em className={`tone-${ratioTone(height.dofRatio, 1.3)}`}>
                  货高 {fmtMm(height.rangeMm)} + 余量{' '}
                  {fmtMm(result.requirements.depthOfFieldMm)} mm
                </em>
              </div>
              <div className="height-fact">
                <span>远点衍射 / 模块</span>
                <strong>≈ {fmt(height.diffractionRatio, 2)}X</strong>
                <em
                  className={`tone-${worseRatioTone(height.diffractionRatio, 0.8, 1.2)}`}
                >
                  F/{fmt(result.fNumber, 1)} · 越接近 1 越糊
                </em>
              </div>
            </div>
          </div>

          <p className="height-note">
            <Icon name="ruler" size={14} />
            {height.status === 'fail'
              ? !height.fixedApertureFeasible
                ? `固定光圈不可行：景深约需 ${
                    height.dofMinFNumber !== null
                      ? `F/${height.dofMinFNumber}`
                      : '>F/32'
                  }，但衍射上限约 ${
                    height.diffractionMaxFNumber !== null
                      ? `F/${height.diffractionMaxFNumber}`
                      : '<F/1.4'
                  }。建议自动对焦/液态镜头/多相机，或减小货高范围。`
                : height.requiredFNumberForCurrent !== null
                  ? `当前焦距可尝试收到 F/${height.requiredFNumberForCurrent}；同时复核衍射与进光量。若仍不足，减少货高范围或采用动态对焦。`
                  : '当前焦距的固定光圈无法覆盖货高范围；请减小货高范围，或采用自动对焦/液态镜头/多相机方案。'
              : height.status === 'warn'
                ? height.dofRatio < 1.3 && height.diffractionRatio > 0.8
                  ? '景深与衍射同时偏紧，固定光圈窗口很窄；建议实拍验证，或采用动态对焦 / 更大像元传感器。'
                  : height.diffractionRatio > 0.8
                    ? '衍射已接近模块尺度，不建议继续收小光圈；可增大模块、换更大像元或采用动态对焦。'
                    : '景深裕量偏紧；可适当收小光圈（注意衍射）或收紧货高边界后做实拍验证。'
                : '高度范围内最差点仍满足约束，固定对焦方案可用于当前货高范围。'}
          </p>
        </section>
      ) : null}

      <section className="card metrics-card">
        <div className="card-head">
          <div>
            <h2>关键指标</h2>
            <p>所有数值随参数实时更新</p>
          </div>
          <span className="tag tag--neutral">
            {fmt(result.sensor.pixelPitchUm, 2)} µm 像元
          </span>
        </div>

        <div className="metrics">
          <Metric
            label={height ? '视场 FOV（近点）' : '视场 FOV'}
            value={
              height
                ? `${fmtDimension(height.nearFov.widthMm)} × ${fmtDimension(height.nearFov.heightMm)}`
                : `${fmtDimension(result.fov.widthMm)} × ${fmtDimension(result.fov.heightMm)}`
            }
            unit="mm"
            note={`视场角 ${fmt(result.fov.hAngleDeg, 1)}° × ${fmt(result.fov.vAngleDeg, 1)}°${height ? ' · 高货最严' : ''}`}
            tone={tone('fov')}
          />
          <Metric
            label={height ? '空间分辨率（远点）' : '空间分辨率'}
            value={fmtResolution(
              height
                ? height.farObjectPerPixelMm
                : result.objectPerPixelMm,
            )}
            unit="mm/px"
            note={
              height
                ? `远点最差 · 像元 ${fmt(result.sensor.pixelPitchUm, 2)} µm`
                : `放大倍率 ${fmt(result.magnification, 3)}× · ${fmt(result.sensor.pixelPitchUm, 2)} µm`
            }
          />
          <Metric
            label={height ? '像素 / 模块（远点）' : '像素 / 模块'}
            value={fmt(
              height ? height.farPixelsPerModule : result.pixelsPerModule,
              2,
            )}
            unit="px"
            note={`要求 ≥ ${fmt(result.requirements.pixelsPerModule, 1)} · 裕量 ${
              (height
                ? height.farPixelsPerModule
                : result.pixelsPerModule) >=
              result.requirements.pixelsPerModule
                ? '+'
                : ''
            }${fmt(
              ((height
                ? height.farPixelsPerModule
                : result.pixelsPerModule) /
                result.requirements.pixelsPerModule -
                1) *
                100,
              0,
            )}%${height ? ' · 矮货最严' : ''}`}
            tone={tone('ppm')}
          />
          <Metric
            label="景深 DOF"
            value={fmtDof(result.dofMm)}
            unit="mm"
            note={`需求 ${fmtMm(height?.dofRequirementMm ?? result.requirements.depthOfFieldMm)} mm · F# ${fmt(result.fNumber, 1)} · c ${fmt(result.requirements.cocPx, 1)} px`}
            tone={tone('dof')}
          />
          <Metric
            label={height ? '运动模糊（近点）' : '运动模糊'}
            value={fmt(result.blur.px, 2)}
            unit="px"
            note={`位移 ${fmt(result.blur.mm, 3)} mm · ${fmt(result.blur.modules, 2)} X${height ? ' · 高货最严' : ''}`}
            tone={tone('blur')}
          />
          <Metric
            label="接口带宽"
            value={fmt(result.bandwidth.effectiveMBps, 1)}
            unit="MB/s"
            note={`${fmt(result.bandwidth.utilizationPct, 0)}% · 上限 ${fmt(result.bandwidth.maxFps, 1)} fps`}
            tone={tone('bandwidth')}
          />
          <Metric
            label="存储需求"
            value={fmt(result.bandwidth.storageGBPerHour, 1)}
            unit="GB/h"
            note={`${fmt(result.bandwidth.fps, 0)} fps · ${fmt(result.bandwidth.bitDepth, 0)} bit · 含协议开销`}
          />
          <Metric
            label="传感器"
            value={`${fmt(result.sensor.widthPx, 0)} × ${fmt(result.sensor.heightPx, 0)}`}
            unit="px"
            note={`${result.sensor.vendor.replace('Sony ', '')} · ${fmtMm(result.sensor.widthMm)} × ${fmtMm(result.sensor.heightMm)} mm`}
          />
        </div>
      </section>

      <section className="card checks-card">
        <div className="card-head">
          <div>
            <h2>约束校核</h2>
            <p>
              {result.counts.pass} 通过 · {result.counts.warn} 注意 ·{' '}
              {result.counts.fail} 不通过
            </p>
          </div>
          <span className={`tag tag--${result.overall}`}>
            {STATUS_LABEL[result.overall]}
          </span>
        </div>

        <ul className="check-list">
          {result.checks.map((item) => (
            <li key={item.id} className={`check check--${item.status}`}>
              <span className="check-status" aria-label={STATUS_LABEL[item.status]}>
                <StatusIcon status={item.status} size={15} />
              </span>
              <div className="check-main">
                <div className="check-line">
                  <span className="check-label">{item.label}</span>
                  <span className="check-value">{item.value}</span>
                </div>
                {item.hint ? <p className="check-hint">{item.hint}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <details className="card formula-card">
        <summary>
          <span>
            <Icon name="ruler" size={16} />
            计算依据与工程假设
          </span>
          <Icon name="chevron" size={16} className="summary-chevron" />
        </summary>
        <div className="formula-body">
          <div className="formula-section">
            <h3>核心公式</h3>
            <dl className="formula-list">
              <div>
                <dt>放大倍率</dt>
                <dd>
                  <code>m = f / (WD − f)</code>
                </dd>
              </div>
              <div>
                <dt>视场</dt>
                <dd>
                  <code>FOV = sensor / m</code>
                </dd>
              </div>
              <div>
                <dt>视场角</dt>
                <dd>
                  <code>HFOV = 2·atan(Wsensor / 2f)</code>
                </dd>
              </div>
              <div>
                <dt>空间分辨率</dt>
                <dd>
                  <code>mm/px = pixel pitch / m</code>
                </dd>
              </div>
              <div>
                <dt>像素 / 模块</dt>
                <dd>
                  <code>px/module = X · m / pitch</code>
                </dd>
              </div>
              <div>
                <dt>景深</dt>
                <dd>
                  <code>DOF ≈ 2·N·c·(1 + m) / m²</code>
                </dd>
              </div>
              <div>
                <dt>运动模糊</dt>
                <dd>
                  <code>Δpx = v · t / (pitch / m)</code>
                </dd>
              </div>
              <div>
                <dt>接口带宽</dt>
                <dd>
                  <code>MB/s = W·H·bit·fps / 8·10⁶</code>
                </dd>
              </div>
              <div>
                <dt>高度范围 WD</dt>
                <dd>
                  <code>WDnear = Hmount − hmax</code>
                </dd>
              </div>
              <div>
                <dt>所需光圈</dt>
                <dd>
                  <code>N ≈ DOF·m² / 2c(1+m)</code>
                </dd>
              </div>
              <div>
                <dt>衍射斑</dt>
                <dd>
                  <code>Airy ≈ 2.44·λ·N</code>
                </dd>
              </div>
              <div>
                <dt>触发频率</dt>
                <dd>
                  <code>f_trigger = v / pitch</code>
                </dd>
              </div>
              <div>
                <dt>需求视场</dt>
                <dd>
                  <code>FOV = symbol + quiet + 2·offset</code>
                </dd>
              </div>
            </dl>
          </div>

          <div className="formula-section">
            <h3>物流高度范围</h3>
            <ul className="formula-notes">
              <li>
                安装高度为镜头前端到皮带面的距离；货物顶面高度为 hmin–hmax。近点
                WD = Hmount − hmax（最高货物），远点 WD = Hmount − hmin（最矮货物），
                默认在货高中点对焦。
              </li>
              <li>
                固定镜头时，近点视场最小、远点像素/模块最低、近点运动模糊最严重；
                三项分别在对应最差点校核。固定对焦还需让景深覆盖货高范围加额外余量。
              </li>
              <li>
                固定光圈要同时满足“景深下限 F#”和“衍射上限 F#”。若窗口为空，工具会明确提示
                景深/衍射冲突，并建议自动对焦、液态镜头、多相机或缩小货高范围，而不是继续收小光圈。
              </li>
            </ul>
          </div>

          <div className="formula-section">
            <h3>读码判据</h3>
            <ul className="formula-notes">
              <li>
                一维码以最窄条宽（X-dim）为模块；通常至少 3 px/模块，推荐 4–5
                px，高速或低对比度场景取 5–8 px。
              </li>
              <li>
                二维码以单个模块为基准，常见 3–5 px/模块；DPM、曲面、低对比度码需更高采样。
              </li>
              <li>
                需求视场自动计入静区：一维码按 20X（左右各 10X），二维码按 8X（四周各 4
                模块）；再叠加两侧位置偏差与百分比余量。
              </li>
              <li>
                物流触发按“最小包裹节距”计算：`f_trigger = v / pitch`，相机帧率需高于该触发频率。
              </li>
              <li>
                高 F# 会增加景深，但也会带来衍射；Airy 斑直径约 `2.44λN`。当衍射斑接近或超过模块尺寸时，应改动态对焦、增大模块/像元或缩短货高范围，而不是继续收小光圈。
              </li>
              <li>
                ISO/IEC 15416（一维）与 15415（二维）的符号等级不由本工具计算，最终应使用验证器或实拍解码率确认。
              </li>
            </ul>
          </div>

          <div className="formula-section">
            <h3>假设与边界</h3>
            <ul className="formula-notes">
              <li>
                使用薄透镜近轴模型，工作距离从镜头主面起算；忽略主面偏移、镜头最近物距（MOD）、畸变与 MTF。
              </li>
              <li>
                景深使用像方容许弥散圆（默认 2 px）；实际可接受模糊取决于算法、对比度与光源。
              </li>
              <li>
                带宽为未压缩原始数据估算，已按接口加入 5–10% 协议开销；存储按十进制 GB（10³ MB）计算。
              </li>
              <li>
                高度模式假设货物顶面水平、条码贴在顶面；未计算包裹倾斜/翻滚、动态对焦
                延迟、镜头呼吸与景深范围内的放大倍率变化。
              </li>
              <li>
                运动物体建议使用全局快门；滚帘快门会造成倾斜/果冻效应。光源频闪、照度、
                镜头畸变与 MTF 未建模，需结合实拍验证。
              </li>
              <li>
                本工具用于方案初选和参数敏感性分析，不替代镜头/相机厂商的选型软件与样机测试。
              </li>
            </ul>
          </div>
        </div>
      </details>
    </div>
  );
}
