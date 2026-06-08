import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from 'react';
import './styles.css';
import { applyCleanup, cleanupRuleLabels, presetRuleConfig } from './lib/cleanup';
import { parseCustomPatterns } from './lib/customPatterns';
import { formatTokenCount, formatUsd } from './lib/format';
import { pricingProfiles, defaultPricingProfileId } from './lib/pricing';
import { sampleLog } from './lib/sample';
import { calculateSavings } from './lib/savings';
import { estimateTokens } from './lib/token';
import type { CleanupOptions, CleanupRuleKey, PricingProfileId } from './lib/types';

const storageKey = 'tokentrim:v1';

type PersistedState = {
  pricingProfileId: PricingProfileId;
  useCustomPricing: boolean;
  customInputUsdPerMillion: number;
  rawText: string;
  customPatternsText: string;
  enabledRules: CleanupOptions['enabledRules'];
};

const defaultState: PersistedState = {
  pricingProfileId: defaultPricingProfileId,
  useCustomPricing: false,
  customInputUsdPerMillion: 1,
  rawText: sampleLog,
  customPatternsText: '',
  enabledRules: presetRuleConfig.ci
};

function loadState(): PersistedState {
  if (typeof window === 'undefined') {
    return defaultState;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return defaultState;
    }

    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      ...defaultState,
      ...parsed,
      enabledRules: {
        ...defaultState.enabledRules,
        ...parsed.enabledRules
      }
    };
  } catch {
    return defaultState;
  }
}

function buildCleanupOptions(state: PersistedState): CleanupOptions {
  return {
    enabledRules: state.enabledRules,
    customPatterns: parseCustomPatterns(state.customPatternsText)
  };
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [copyState, setCopyState] = useState<'idle' | 'copied'>('idle');
  const [editorHeight, setEditorHeight] = useState<number | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const deferredRawText = useDeferredValue(state.rawText);
  const deferredPatternsText = useDeferredValue(state.customPatternsText);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage failures in private or restricted modes.
    }
  }, [state]);

  useEffect(() => {
    if (copyState !== 'copied') {
      return;
    }

    const timer = window.setTimeout(() => setCopyState('idle'), 1200);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  useLayoutEffect(() => {
    const element = editorRef.current;

    if (!element) {
      return;
    }

    const measure = () => {
      const nextHeight = Math.round(element.getBoundingClientRect().height);
      setEditorHeight((current) => (current === nextHeight ? current : nextHeight));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const cleanupOptions = useMemo(
    () => buildCleanupOptions({ ...state, customPatternsText: deferredPatternsText }),
    [state, deferredPatternsText]
  );

  const cleanupResult = useMemo(
    () => applyCleanup(deferredRawText, cleanupOptions),
    [cleanupOptions, deferredRawText]
  );

  const selectedPricingProfile =
    pricingProfiles.find((profile) => profile.id === state.pricingProfileId) ?? pricingProfiles[0];
  const inputUsdPerMillion = state.useCustomPricing
    ? state.customInputUsdPerMillion
    : selectedPricingProfile.inputUsdPerMillion;

  const beforeEstimate = useMemo(
    () => estimateTokens(deferredRawText, state.pricingProfileId),
    [deferredRawText, state.pricingProfileId]
  );
  const afterEstimate = useMemo(
    () => estimateTokens(cleanupResult.cleanedText, state.pricingProfileId),
    [cleanupResult.cleanedText, state.pricingProfileId]
  );
  const savings = useMemo(
    () => calculateSavings(beforeEstimate.tokens, afterEstimate.tokens, inputUsdPerMillion),
    [afterEstimate.tokens, beforeEstimate.tokens, inputUsdPerMillion]
  );
  const panelHeightStyle = editorHeight
    ? ({ '--pane-height': `${editorHeight}px` } as CSSProperties)
    : undefined;

  const appliedPatterns = cleanupOptions.customPatterns;
  const ruleKeys = Object.keys(cleanupRuleLabels) as CleanupRuleKey[];

  function updateState(patch: Partial<PersistedState>) {
    setState((current) => ({
      ...current,
      ...patch
    }));
  }

  async function copyCleanedText() {
    if (!cleanupResult.cleanedText) {
      return;
    }

    try {
      await navigator.clipboard.writeText(cleanupResult.cleanedText);
      setCopyState('copied');
    } catch {
      setCopyState('idle');
    }
  }

  return (
    <div className="app-shell">
      <main className="app">
        <header className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Client-only token hygiene</p>
            <h1>Trim the log, keep the signal.</h1>
            <p className="lede">
              Paste CLI or CI output, strip the noise that wastes tokens, and see exactly how much
              prompt budget you recovered.
            </p>
          </div>

        </header>

        <section className="controls card">
          <div className="control-group pricing-group">
            <label className="label">Cost model</label>
            <div className="pricing-row">
              <select
                className="select"
                aria-label="Cost model"
                value={state.pricingProfileId}
                onChange={(event) =>
                  updateState({ pricingProfileId: event.target.value as PricingProfileId })
                }
              >
                {pricingProfiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.label}
                  </option>
                ))}
              </select>

              <label className="toggle">
                <input
                  type="checkbox"
                  checked={state.useCustomPricing}
                  onChange={(event) => updateState({ useCustomPricing: event.target.checked })}
                />
                <span>Manual override</span>
              </label>

              {state.useCustomPricing ? (
                <label className="inline-number">
                  <span>$/1M tokens</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={state.customInputUsdPerMillion}
                    onChange={(event) =>
                      updateState({ customInputUsdPerMillion: Number(event.target.value) || 0 })
                    }
                  />
                </label>
              ) : null}
            </div>
          </div>

          <div className="control-actions">
            <button type="button" className="secondary" onClick={() => updateState(defaultState)}>
              Load sample
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                updateState({
                  rawText: '',
                  customPatternsText: '',
                  enabledRules: defaultState.enabledRules
                })
              }
            >
              Reset
            </button>
          </div>
        </section>

        <section className="summary-strip" aria-label="Savings summary">
          <div className="summary-card">
            <span>Original tokens</span>
            <strong>{formatTokenCount(beforeEstimate.tokens)}</strong>
          </div>
          <div className="summary-card">
            <span>Cleaned tokens</span>
            <strong>{formatTokenCount(afterEstimate.tokens)}</strong>
          </div>
          <div className="summary-card">
            <span>Tokens removed</span>
            <strong>{formatTokenCount(savings.savedTokens)}</strong>
          </div>
          <div className="summary-card highlight">
            <span>Estimated savings</span>
            <strong>{formatUsd(savings.estimatedUsdSaved)}</strong>
          </div>
        </section>

        <section className="workspace">
          <article className="card editor-panel">
            <div className="panel-header">
              <div>
                <p className="panel-kicker">Input</p>
                <h2>Paste raw CLI or CI output</h2>
              </div>
              <span className="chip">{formatTokenCount(beforeEstimate.tokens)} tokens</span>
            </div>
            <div className="editor-shell" style={panelHeightStyle}>
              <textarea
                ref={editorRef}
                className="editor"
                value={state.rawText}
                onChange={(event) => updateState({ rawText: event.target.value })}
                aria-label="Raw log input"
                placeholder="Paste terminal output, build logs, or test noise here."
                spellCheck={false}
              />
            </div>
          </article>

          <article className="card editor-panel output-panel">
            <div className="panel-header">
              <div>
                <p className="panel-kicker">Output</p>
                <h2>Cleaned text</h2>
              </div>
              <span className="chip">{formatTokenCount(afterEstimate.tokens)} tokens</span>
            </div>
            <div className="preview-shell" style={panelHeightStyle}>
              <button
                type="button"
                className="floating-copy"
                onClick={copyCleanedText}
                aria-label="Copy cleaned output"
              >
                {copyState === 'copied' ? 'Copied' : 'Copy'}
              </button>
              <pre className="preview" aria-label="Cleaned output preview">
                {cleanupResult.cleanedText || 'Your trimmed output will appear here.'}
              </pre>
            </div>
            <div className="output-meta">
              <span>{cleanupResult.removedLines} lines removed</span>
              <span>{cleanupResult.changedLines} lines changed</span>
              <span>{cleanupResult.keptLines} lines kept</span>
              <span>{savings.savingsScore}/100 score</span>
            </div>
          </article>
        </section>

        <section className="card rules-panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Cleanup rules</p>
              <h2>Strip the boring parts, keep the signal</h2>
            </div>
            <span className="chip">{appliedPatterns.length} custom patterns</span>
          </div>

          <div className="rules-grid">
            {ruleKeys.map((ruleKey) => (
              <label key={ruleKey} className="rule-toggle">
                <input
                  type="checkbox"
                  checked={state.enabledRules[ruleKey]}
                  onChange={(event) =>
                    updateState({
                      enabledRules: {
                        ...state.enabledRules,
                        [ruleKey]: event.target.checked
                      }
                    })
                  }
                />
                <span>
                  <strong>{cleanupRuleLabels[ruleKey]}</strong>
                  <small>
                    {ruleKey === 'ansi'
                      ? 'Remove escape codes from colored terminal output.'
                      : ruleKey === 'timestamps'
                        ? 'Drop timestamp prefixes that repeat without adding meaning.'
                        : ruleKey === 'systemLogEnvelope'
                          ? 'Strip syslog envelopes, host names, and process prefixes.'
                        : ruleKey === 'prompts'
                          ? 'Strip shell prompt glyphs before commands.'
                          : ruleKey === 'ciMarkers'
                            ? 'Remove CI annotation wrappers and log prefixes.'
                            : ruleKey === 'progress'
                              ? 'Eliminate spinner and progress-bar noise.'
                              : ruleKey === 'separators'
                                ? 'Delete separator-only lines and ornamental clutter.'
                                : 'Merge repeated blank lines into a compact view.'}
                  </small>
                </span>
              </label>
            ))}
          </div>

          <label className="custom-patterns">
            <span className="label">Custom find-and-remove patterns</span>
            <textarea
              className="pattern-input"
              value={state.customPatternsText}
              onChange={(event) => updateState({ customPatternsText: event.target.value })}
              aria-label="Custom noise patterns"
              placeholder={'One pattern per line.\nUse regex like /debug:.+/i or a literal substring.'}
            />
          </label>
        </section>

        <section className="card audit-panel">
          <div className="panel-header">
            <div>
              <p className="panel-kicker">Audit trail</p>
              <h2>What got removed or changed</h2>
            </div>
            <span className="chip">Transparent cleanup</span>
          </div>

          {cleanupResult.changes.length === 0 ? (
            <p className="empty-state">No transformations yet. Paste a noisy log block to see the audit.</p>
          ) : (
            <div className="audit-list">
              {cleanupResult.changes.slice(0, 20).map((change) => (
                <article key={`${change.kind}-${change.lineNumber}-${change.original}`} className="audit-item">
                  <div className="audit-header">
                    <span className={change.kind === 'removed' ? 'badge removed' : 'badge changed'}>
                      {change.kind}
                    </span>
                    <span>Line {change.lineNumber}</span>
                  </div>
                  <p className="audit-reason">{change.reason}</p>
                  <pre className="audit-code">{change.original}</pre>
                  {change.kind === 'changed' ? <pre className="audit-code cleaned">{change.cleaned}</pre> : null}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
