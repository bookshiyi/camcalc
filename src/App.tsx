import { useMemo, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { Diagram } from './components/Diagram';
import { ResultsPanel } from './components/ResultsPanel';
import { Icon } from './components/ui';
import { createLogisticsInputs } from './lib/catalog';
import { calculate } from './lib/calc';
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
  const [inputs, setInputs] = useState<Inputs>(() => createLogisticsInputs());

  const result = useMemo(() => calculate(inputs), [inputs]);

  function update<K extends SectionKey>(
    section: K,
    patch: Partial<Inputs[K]>,
  ) {
    setInputs((previous) => ({
      ...previous,
      [section]: { ...previous[section], ...patch },
    }));
  }

  function reset() {
    setInputs(createLogisticsInputs());
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <div className="brand-copy">
            <div className="brand-name">CAMCALC</div>
            <div className="brand-sub">物流扫码选型 · Logistics Vision Selector</div>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="mode-chip">
            <span className="live-dot" />
            物流读码模式
          </span>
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
          <h1>物流扫码相机选型计算器</h1>
          <p>
            针对固定式物流读码工位，按包裹长宽高、条码尺寸与安装高度，
            校核视场、分辨率、景深、衍射与接口带宽，反推焦距和光圈。
          </p>
        </div>
        <div className="intro-badges" aria-label="工具特性">
          <span>固定式安装</span>
          <span>包裹高度范围</span>
          <span>8 项约束校核</span>
          <span>公式透明</span>
        </div>
      </div>

      <main className="workspace">
        <div className="visual-area">
          <Diagram inputs={inputs} result={result} onChange={update} />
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
