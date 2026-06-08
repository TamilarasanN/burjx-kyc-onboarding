import { createPollingRunner } from '../../src/application/pollingRunner';
import { POLL_CONFIG, pollIntervalMs } from '../../src/application/pollConfig';
import { formDataFromDraft } from '../../src/domain/types/kyc';
import { FakeKycService } from '../../src/adapters/fakeKycService';
import { createFakeClock } from '../../src/adapters/systemClock';
import { makeDraft } from '../fixtures/drafts';

async function flushAsync(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('createPollingRunner', () => {
  it('stops on terminal status without exhausting attempts', async () => {
    const service = new FakeKycService({ delayMs: 0 });
    const clock = createFakeClock();
    const draft = makeDraft({
      personalInfo: {
        ...makeDraft().personalInfo,
        legalName: 'User +approved@test',
      },
    });
    const application = await service.submit(formDataFromDraft(draft));

    const onSuccess = jest.fn();
    const onExhausted = jest.fn();
    const runner = createPollingRunner(
      () => service.getStatus(application.id),
      clock,
      {
        onSuccess,
        onError: jest.fn(),
        onExhausted,
      }
    );

    runner.start();
    await flushAsync();

    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onExhausted).not.toHaveBeenCalled();
    expect(runner.isRunning()).toBe(false);

    onSuccess.mockClear();
    clock.advance(pollIntervalMs());
    await flushAsync();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('calls onExhausted after max attempts', async () => {
    const service = new FakeKycService({ delayMs: 0, pollsUntilApproved: 100 });
    const clock = createFakeClock();
    const application = await service.submit(formDataFromDraft(makeDraft()));

    const onSuccess = jest.fn();
    const onExhausted = jest.fn();
    const runner = createPollingRunner(
      () => service.getStatus(application.id),
      clock,
      {
        onSuccess,
        onError: jest.fn(),
        onExhausted,
      }
    );

    runner.start();
    for (let i = 0; i < POLL_CONFIG.maxAttempts; i += 1) {
      await flushAsync();
      clock.advance(pollIntervalMs());
    }
    await flushAsync();

    expect(onSuccess).toHaveBeenCalledTimes(POLL_CONFIG.maxAttempts);
    expect(onExhausted).toHaveBeenCalledTimes(1);
    expect(runner.isRunning()).toBe(false);
  });

  it('stops on poll error and allows retry via start', async () => {
    const service = new FakeKycService({ delayMs: 0 });
    const clock = createFakeClock();
    const draft = makeDraft({
      personalInfo: {
        ...makeDraft().personalInfo,
        legalName: 'User +pollfail@test',
      },
    });
    const application = await service.submit(formDataFromDraft(draft));

    const onError = jest.fn();
    const onSuccess = jest.fn();
    const runner = createPollingRunner(
      () => service.getStatus(application.id),
      clock,
      {
        onSuccess,
        onError,
        onExhausted: jest.fn(),
      }
    );

    runner.start();
    await flushAsync();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(runner.isRunning()).toBe(false);

    onError.mockClear();
    clock.advance(pollIntervalMs());
    await flushAsync();
    expect(onError).not.toHaveBeenCalled();
  });

  it('cleans up on stop (unmount)', async () => {
    const service = new FakeKycService({ delayMs: 0, pollsUntilApproved: 100 });
    const clock = createFakeClock();
    const application = await service.submit(formDataFromDraft(makeDraft()));

    const onSuccess = jest.fn();
    const runner = createPollingRunner(
      () => service.getStatus(application.id),
      clock,
      {
        onSuccess,
        onError: jest.fn(),
        onExhausted: jest.fn(),
      }
    );

    runner.start();
    runner.stop();
    await flushAsync();
    clock.advance(pollIntervalMs() * POLL_CONFIG.maxAttempts);
    await flushAsync();

    expect(onSuccess).not.toHaveBeenCalled();
    expect(runner.isRunning()).toBe(false);
  });

  it('waits intervalMs between non-terminal attempts', async () => {
    const service = new FakeKycService({ delayMs: 0, pollsUntilApproved: 100 });
    const clock = createFakeClock();
    const application = await service.submit(formDataFromDraft(makeDraft()));

    const onSuccess = jest.fn();
    const runner = createPollingRunner(
      () => service.getStatus(application.id),
      clock,
      {
        onSuccess,
        onError: jest.fn(),
        onExhausted: jest.fn(),
      }
    );

    runner.start();
    await flushAsync();
    expect(onSuccess).toHaveBeenCalledTimes(1);

    clock.advance(POLL_CONFIG.intervalMs - 1);
    await flushAsync();
    expect(onSuccess).toHaveBeenCalledTimes(1);

    clock.advance(1);
    await flushAsync();
    expect(onSuccess).toHaveBeenCalledTimes(2);
    runner.stop();
  });
});
