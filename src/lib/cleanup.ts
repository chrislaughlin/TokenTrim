import type {
  CleanupChange,
  CleanupOptions,
  CleanupResult,
  CleanupRuleKey,
  CustomPattern,
} from './types';

export const cleanupRuleLabels: Record<CleanupRuleKey, string> = {
  ansi: 'ANSI escape codes',
  timestamps: 'Timestamps and timing prefixes',
  systemLogEnvelope: 'System log envelopes and prefixes',
  prompts: 'Shell prompts and command markers',
  ciMarkers: 'CI annotations and log prefixes',
  progress: 'Progress noise and spinner lines',
  separators: 'Separator and decoration lines',
  extraWhitespace: 'Collapse excessive blank lines'
};

export const defaultCleanupOptions: CleanupOptions = {
  enabledRules: {
    ansi: true,
    timestamps: true,
    systemLogEnvelope: true,
    prompts: true,
    ciMarkers: true,
    progress: true,
    separators: true,
    extraWhitespace: true
  },
  customPatterns: []
};

export const presetRuleConfig: Record<'cli' | 'ci' | 'test', CleanupOptions['enabledRules']> = {
  cli: {
    ansi: true,
    timestamps: true,
    systemLogEnvelope: true,
    prompts: true,
    ciMarkers: false,
    progress: true,
    separators: true,
    extraWhitespace: true
  },
  ci: {
    ansi: true,
    timestamps: true,
    systemLogEnvelope: true,
    prompts: false,
    ciMarkers: true,
    progress: true,
    separators: true,
    extraWhitespace: true
  },
  test: {
    ansi: true,
    timestamps: true,
    systemLogEnvelope: true,
    prompts: false,
    ciMarkers: true,
    progress: true,
    separators: true,
    extraWhitespace: true
  }
};

const ANSI_RE = /\u001B\[[0-?]*[ -/]*[@-~]/g;
const TIMESTAMP_PREFIX_RE =
  /^\s*(?:\[\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?\]|\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})?|\d{2}:\d{2}:\d{2})\s*(?:[-:|>]\s*)?/;
const SYSLOG_ENVELOPE_RE =
  /^\s*(?:[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+)?(?:[A-Za-z0-9.-]+(?:-[A-Za-z0-9.-]+)*\s+)?(?:[A-Za-z0-9_.-]+\[\d+\](?:\s+\(\[\d+\]\))?:\s*)/;
const LEADING_NAMESPACE_RE =
  /^\s*(?:(?:com\.[A-Za-z0-9_.-]+(?:\.[A-Za-z0-9_.-]+)*)|(?:[A-Z][A-Za-z0-9_.-]{1,32})|(?:[a-z][A-Za-z0-9_.-]{1,32}))(?:\[\d+\])?:\s+/;
const COUNTER_PREFIX_RE = /^\s*[A-Z][A-Z0-9_.-]{1,12}:\s+\d+(?:\.\d+)?:\s+/;
const BRACKETED_TIME_PREFIX_RE = /^\s*\[\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?\]\s+/;
const PROMPT_PREFIX_RE = /^\s*(?:[$#>❯➜]\s+|(?:\w+@\w+[:\w./-]*\s*)[$#>❯➜]\s*)/;
const CI_PREFIX_RE =
  /^\s*(?:\[(?:info|warn|warning|error|debug|notice)\]|\#\#\[(?:section|debug|warning|error|command)\]|::(?:group|endgroup)::)\s*/i;
const DECORATIVE_LINE_RE = /^[\s=+\-_*~.#|\\/]{6,}$/;
const SPINNER_LINE_RE = /^\s*(?:\||\/|\\|-|⠋|⠙|⠹|⠸|⠼|⠴|⠦|⠧|⠇|⠏)\s*(?:[\w\s.:/%()-]*)?$/;
const PROGRESS_LINE_RE = /(?:\d{1,3}%|\b(?:ETA|it\/s)\b|\[[#=>\s]+\]|[▁▂▃▄▅▆▇█▉▊▋▌▍▎▏]+|[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏])/i;

function toLines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
}

function applyCustomPattern(line: string, pattern: CustomPattern): boolean {
  if (pattern.type === 'substring') {
    return line.includes(pattern.raw);
  }

  try {
    const match = pattern.raw.match(/^\/(.+)\/([a-z]*)$/i);
    const regex = match ? new RegExp(match[1], match[2]) : new RegExp(pattern.raw, 'i');
    return regex.test(line);
  } catch {
    return line.includes(pattern.raw);
  }
}

function stripPrefix(line: string, regex: RegExp): { line: string; changed: boolean } {
  const next = line.replace(regex, '');
  return { line: next, changed: next !== line };
}

function stripAnsi(line: string): { line: string; changed: boolean } {
  const next = line.replace(ANSI_RE, '');
  return { line: next, changed: next !== line };
}

function stripSystemLogEnvelope(line: string): { line: string; changed: boolean } {
  let next = line;
  next = next.replace(SYSLOG_ENVELOPE_RE, '');
  next = next.replace(BRACKETED_TIME_PREFIX_RE, '');
  next = next.replace(COUNTER_PREFIX_RE, '');

  let previous = '';
  while (next !== previous) {
    previous = next;
    next = next.replace(LEADING_NAMESPACE_RE, '');
    next = next.replace(COUNTER_PREFIX_RE, '');
  }

  next = next.replace(/\bscheduler_evaluate_activity told me to run this job; however, but the start time isn't for \d+ seconds\. Ignoring\./gi, 'scheduler_evaluate_activity delayed job ignored.');
  next = next.replace(/\bconnect\(\) failed path:[^ ]+ Socket:\d+ Err:-?\d+ Errno:\d+ ([^.]+)\./gi, 'connect() failed ($1).');
  next = next.replace(/\b(?:FA\|\|Url\|\|)+/g, '');
  next = next.replace(/\b([A-Z]{2,}):\s+\1:\s+/g, '$1: ');
  next = next.replace(/\s{2,}/g, ' ').trimStart();

  return { line: next, changed: next !== line };
}

export function applyCleanup(text: string, options: CleanupOptions): CleanupResult {
  const lines = toLines(text);
  const output: string[] = [];
  const changes: CleanupChange[] = [];
  let blankRun = 0;

  lines.forEach((original, index) => {
    const lineNumber = index + 1;
    let working = original;
    const originalAfterTrim = working.trim();

    if (options.enabledRules.ansi) {
      const stripped = stripAnsi(working);
      if (stripped.changed) {
        working = stripped.line;
      }
    }

    if (options.customPatterns.some((pattern) => applyCustomPattern(working, pattern))) {
      changes.push({
        kind: 'removed',
        lineNumber,
        original,
        reason: 'Matched a custom noise pattern'
      });
      return;
    }

    if (options.enabledRules.timestamps) {
      const stripped = stripPrefix(working, TIMESTAMP_PREFIX_RE);
      if (stripped.changed) {
        working = stripped.line;
      }
    }

    if (options.enabledRules.systemLogEnvelope) {
      const stripped = stripSystemLogEnvelope(working);
      if (stripped.changed) {
        working = stripped.line;
      }
    }

    if (options.enabledRules.prompts) {
      const stripped = stripPrefix(working, PROMPT_PREFIX_RE);
      if (stripped.changed) {
        working = stripped.line;
      }
    }

    if (options.enabledRules.ciMarkers) {
      const stripped = stripPrefix(working, CI_PREFIX_RE);
      if (stripped.changed) {
        working = stripped.line;
      }
    }

    if (options.enabledRules.progress) {
      if (SPINNER_LINE_RE.test(working.trim()) || PROGRESS_LINE_RE.test(working)) {
        changes.push({
          kind: 'removed',
          lineNumber,
          original,
          reason: 'Looks like transient progress output'
        });
        return;
      }
    }

    if (options.enabledRules.separators && DECORATIVE_LINE_RE.test(working.trim())) {
      changes.push({
        kind: 'removed',
        lineNumber,
        original,
        reason: 'Decorative separator line'
      });
      return;
    }

    if (options.enabledRules.extraWhitespace) {
      if (working.trim().length === 0) {
        blankRun += 1;
        if (blankRun > 1) {
          changes.push({
            kind: 'removed',
            lineNumber,
            original,
            reason: 'Collapsed repeated blank line'
          });
          return;
        }
        output.push('');
        if (working !== '') {
          changes.push({
            kind: 'changed',
            lineNumber,
            original,
            cleaned: '',
            reason: 'Normalized whitespace'
          });
        }
        return;
      }
      blankRun = 0;
    }

    const cleaned = working.trimEnd();
    if (cleaned === '') {
      changes.push({
        kind: 'removed',
        lineNumber,
        original,
        reason: 'Removed empty line'
      });
      return;
    }

    if (cleaned !== originalAfterTrim || cleaned !== original) {
      changes.push({
        kind: 'changed',
        lineNumber,
        original,
        cleaned,
        reason: 'Removed terminal noise'
      });
    }

    output.push(cleaned);
  });

  const cleanedText = output.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  return {
    cleanedText,
    changes,
    removedLines: changes.filter((change) => change.kind === 'removed').length,
    changedLines: changes.filter((change) => change.kind === 'changed').length,
    keptLines: output.filter((line) => line.trim().length > 0).length
  };
}
