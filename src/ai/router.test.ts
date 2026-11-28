import { describe, expect, it } from 'vitest';
import { LIMITS, routeTask, type RouteInput } from './router';

const base: RouteInput = {
  chars: 800,
  privacy: 'balanced',
  online: true,
  nano: 'ready',
  firebaseConfigured: true,
  task: 'reflect',
};

describe('routeTask', () => {
  it('prefers on-device for a short reflection when everything is available', () => {
    const plan = routeTask(base);
    expect(plan.mode).toBe('prefer_on_device');
    expect(plan.engine).toBe('on-device');
    expect(plan.reason).toMatch(/on-device/i);
  });

  it('reports that nothing can run without a Firebase project', () => {
    const plan = routeTask({ ...base, firebaseConfigured: false });
    expect(plan.engine).toBe('none');
    expect(plan.reason).toMatch(/Firebase/);
  });

  it('keeps private mode strictly on-device', () => {
    const plan = routeTask({ ...base, privacy: 'private' });
    expect(plan.mode).toBe('only_on_device');
    expect(plan.engine).toBe('on-device');
    expect(plan.reason).toMatch(/never leaves|entirely on this device/i);
  });

  it('refuses to run a private reflection when Nano is unavailable', () => {
    const plan = routeTask({ ...base, privacy: 'private', nano: 'unavailable' });
    expect(plan.engine).toBe('none');
    expect(plan.reason).toMatch(/not available/);
  });

  it('stays on-device when offline', () => {
    const plan = routeTask({ ...base, online: false });
    expect(plan.mode).toBe('only_on_device');
    expect(plan.engine).toBe('on-device');
    expect(plan.reason).toMatch(/offline/i);
  });

  it('refuses an offline reflection when Nano is unavailable', () => {
    const plan = routeTask({ ...base, online: false, nano: 'unavailable' });
    expect(plan.engine).toBe('none');
  });

  it('sends very long entries to the cloud', () => {
    const plan = routeTask({ ...base, chars: LIMITS.onDeviceMaxChars + 1 });
    expect(plan.engine).toBe('cloud');
    expect(plan.reason).toMatch(/longer than the on-device model/);
  });

  it('keeps a very long entry on-device in private mode', () => {
    const plan = routeTask({
      ...base,
      chars: LIMITS.onDeviceMaxChars + 5000,
      privacy: 'private',
    });
    expect(plan.mode).toBe('only_on_device');
    expect(plan.engine).toBe('on-device');
  });

  it('routes the weekly digest to the cloud', () => {
    const plan = routeTask({ ...base, task: 'digest', chars: 40000 });
    expect(plan.mode).toBe('prefer_in_cloud');
    expect(plan.engine).toBe('cloud');
    expect(plan.reason).toMatch(/weekly digest/);
  });

  it('routes ask-your-journal to the cloud', () => {
    const plan = routeTask({ ...base, task: 'ask', chars: 40000 });
    expect(plan.mode).toBe('prefer_in_cloud');
    expect(plan.engine).toBe('cloud');
    expect(plan.reason).toMatch(/Ask your journal/);
  });

  it('pauses deep tasks in private mode instead of silently sending text to the cloud', () => {
    for (const task of ['digest', 'ask'] as const) {
      const plan = routeTask({ ...base, task, privacy: 'private' });
      expect(plan.engine).toBe('none');
      expect(plan.reason).toMatch(/Private mode/);
    }
  });

  it('pauses deep tasks when offline', () => {
    const plan = routeTask({ ...base, task: 'digest', online: false });
    expect(plan.engine).toBe('none');
    expect(plan.reason).toMatch(/offline/);
  });

  it('mentions the download when Nano is still downloading', () => {
    const plan = routeTask({ ...base, nano: 'downloading' });
    expect(plan.engine).toBe('on-device');
    expect(plan.reason).toMatch(/downloading/);
  });

  it('sends reflections to the cloud in cloud-first mode', () => {
    const plan = routeTask({ ...base, privacy: 'cloud' });
    expect(plan.mode).toBe('prefer_in_cloud');
    expect(plan.engine).toBe('cloud');
  });

  it('falls back to on-device when cloud-first is on but the user is offline', () => {
    const plan = routeTask({ ...base, privacy: 'cloud', online: false });
    expect(plan.mode).toBe('only_on_device');
    expect(plan.engine).toBe('on-device');
  });

  it('treats the boundary length as on-device', () => {
    const plan = routeTask({ ...base, chars: LIMITS.onDeviceMaxChars });
    expect(plan.engine).toBe('on-device');
  });

  it('never returns a mode the Firebase SDK does not know', () => {
    const modes = [
      'prefer_on_device',
      'only_on_device',
      'only_in_cloud',
      'prefer_in_cloud',
    ];
    const inputs: RouteInput[] = [
      base,
      { ...base, privacy: 'private' },
      { ...base, privacy: 'cloud' },
      { ...base, online: false },
      { ...base, nano: 'unavailable' },
      { ...base, nano: 'downloading' },
      { ...base, nano: 'unknown' },
      { ...base, task: 'digest' },
      { ...base, task: 'ask' },
      { ...base, firebaseConfigured: false },
      { ...base, chars: 200000 },
    ];
    for (const input of inputs) {
      expect(modes).toContain(routeTask(input).mode);
    }
  });
});
