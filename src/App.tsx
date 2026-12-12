import { useMemo, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { Diagram } from './components/Diagram';
import { ResultsPanel } from './components/ResultsPanel';
import { Icon } from './components/ui';
import { createDefaultInputs } from './lib/catalog';
import { calculate } from './lib/calc';
import { DEFAULT_SCENARIO_ID, SCENARIOS } from './lib/scenarios';
import type { Inputs, SectionKey } from './lib/types';

function BrandMark() {
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 44 44"
      aria-hidden="true"
    >
      <rect width="44" height="44" rx="11" fill="#0f172a" />
      <rect
        x="9"
        y="15"
        width="17"
        height="15"
        rx="3"
        fill="none"
        stroke="#7fb2ff"
        strokeWidth="2"
      />
      <path
        d="M26 20l7-3.5v12L26 25"
        fill="none"
        stroke="#7fb2ff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="22.5" r="3.5" fill="#1668e3" />
    </svg>
  );
}

export default function App() {
  const [inputs, setInputs] = useState<Inputs>(() => createDefaultInputs());
  const [activeScenario, setActiveScenario] = useState(DEFAULT_SCENARIO_ID);

  const result = useMemo(() => calculate(inputs), [inputs]);

  function update<K extends SectionKey>(
    section: K,
    patch: Partial<Inputs[K]>,
  ) {
    setInputs((previous) => ({
      ...previous,
      [section]: { ...previous[section], ...patch },
    }));
    setActiveScenario('custom');
  }

  function applyScenario(id: string) {
    const scenario = SCENARIOS.find((item) => item.id === id);
    if (!scenario) return;
    setInputs(structuredClone(scenario.inputs));
    setActiveScenario(scenario.id);
  }

  function reset() {
    setInputs(createDefaultInputs());
    setActiveScenario(DEFAULT_SCENARIO_ID);
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <div className="brand-copy">
            <div className="brand-name">CAMCALC</div>
            <div className="brand-sub">工业视觉选型 · Industrial Vision Selector</div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="scenarios" role="group" aria-label="工况预设">
            <span className="scenarios-label">工况</span>
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                className={activeScenario === scenario.id ? 'is-active' : ''}
                aria-pressed={activeScenario === scenario.id}
                title={scenario.description}
                onClick={() => applyScenario(scenario.id)}
              >
                {scenario.label}
              </button>
            ))}
            {activeScenario === 'custom' ? (
              <span className="scenario-custom">自定义</span>
            ) : null}
          </div>
          <button type="button" className="btn btn--ghost" onClick={reset}>
            <Icon name="reset" size={15} />
            重置
          </button>
        </div>
      </header>

      <div className="intro">
        <div>
          <div className="intro-eyebrow">
            <span className="live-dot" />
            REAL-TIME OPTICAL CHECK
          </div>
          <h1>工业相机选型计算器</h1>
          <p>
            从条码的像素需求出发，联动校核视场、分辨率、景深、运动模糊与接口带宽，
            反推合适的焦距、传感器和安装距离。
          </p>
        </div>
        <div className="intro-badges" aria-label="工具特性">
          <span>薄透镜模型</span>
          <span>物流高度范围</span>
          <span>11 项约束校核</span>
          <span>公式透明</span>
        </div>
      </div>

      <main className="workspace">
        <div className="visual-area">
          <Diagram inputs={inputs} result={result} />
        </div>
        <div className="controls-area">
          <ControlPanel
            inputs={inputs}
            result={result}
            onChange={update}
            onReset={reset}
          />
        </div>
        <div className="results-area">
          <ResultsPanel result={result} />
        </div>
      </main>

      <footer className="footer">
        <div className="runtime">
          <span className="runtime-dot is-static" />
          纯静态 Cloudflare Pages · 无需 Functions
        </div>
        <div>
          计算在浏览器本地完成 · 结果用于方案初选，最终以样机与解码率验证为准
        </div>
      </footer>
    </div>
  );
}
