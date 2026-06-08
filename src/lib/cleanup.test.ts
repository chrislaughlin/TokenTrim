import { describe, expect, it } from 'vitest';
import { applyCleanup, defaultCleanupOptions, presetRuleConfig } from './cleanup';

describe('applyCleanup', () => {
  it('removes common CLI and CI noise while preserving useful output', () => {
    const result = applyCleanup(
      [
        '❯ npm test',
        '\u001b[32m[info]\u001b[0m 2026-06-08T19:12:44.531Z Starting run...',
        '::group::build',
        '  45% | ▋▋▋▋▋▋▋▋▋▋▋',
        'Error: boom',
        '',
        '----------------------------------------'
      ].join('\n'),
      {
        ...defaultCleanupOptions,
        enabledRules: {
          ...presetRuleConfig.ci
        }
      }
    );

    expect(result.cleanedText).toContain('npm test');
    expect(result.cleanedText).toContain('boom');
    expect(result.cleanedText).not.toContain('::group::');
    expect(result.cleanedText).not.toContain('45%');
    expect(result.cleanedText).not.toContain('----------------------------------------');
    expect(result.removedLines).toBeGreaterThan(0);
  });

  it('removes custom patterns by substring or regex', () => {
    const result = applyCleanup(
      ['keep me', 'debug: noisy payload', 'trace: secret token'].join('\n'),
      {
        ...defaultCleanupOptions,
        customPatterns: [
          { raw: 'secret token', type: 'substring' },
          { raw: '/debug:.+/i', type: 'regex' }
        ]
      }
    );

    expect(result.cleanedText).toBe('keep me');
    expect(result.removedLines).toBe(2);
  });

  it('compresses macOS system logs into shorter message-only lines', () => {
    const result = applyCleanup(
      [
        'Jan  1 09:00:55 calvisitor-10-105-160-95 kernel[0]: IOThunderboltSwitch<0>(0x0)::listenerCallback - Thunderbolt HPD packet for route = 0x0 port = 11 unplug = 0',
        'Jan  1 09:25:21 calvisitor-10-105-160-95 com.apple.cts[258]: com.apple.icloud.fmfd.heartbeat: scheduler_evaluate_activity told me to run this job; however, but the start time isn\'t for 438666 seconds. Ignoring.',
        'Jan  1 09:21:57 authorMacBook-Pro corecaptured[31174]: CCIOReporterFormatter::addRegistryChildToChannelDictionary streams 7',
        'Jan  1 09:29:02 calvisitor-10-105-160-95 sandboxd[129] ([31211]): com.apple.Addres(31211) deny network-outbound /private/var/run/mDNSResponder',
        'Jan  1 09:01:06 calvisitor-10-105-160-95 QQ[10018]: FA||Url||taskID[2019352994] dealloc'
      ].join('\n'),
      defaultCleanupOptions
    );

    expect(result.cleanedText).toContain('Thunderbolt HPD packet for route = 0x0 port = 11 unplug = 0');
    expect(result.cleanedText).toContain('scheduler_evaluate_activity delayed job ignored.');
    expect(result.cleanedText).toContain('streams 7');
    expect(result.cleanedText).toContain('deny network-outbound /private/var/run/mDNSResponder');
    expect(result.cleanedText).toContain('taskID[2019352994] dealloc');
    expect(result.cleanedText).not.toContain('Jan  1');
    expect(result.cleanedText).not.toContain('calvisitor-10-105-160-95');
    expect(result.cleanedText).not.toContain('FA||Url||');
  });
});
