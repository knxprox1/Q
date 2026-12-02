class NocturnalAudio {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private withReadyContext(fn: (ctx: AudioContext) => void): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state === 'closed') return;
    const safeInvoke = () => {
      try {
        if (ctx.state === 'running') {
          fn(ctx);
        }
      } catch {
        // Ignore browser audio policy errors cleanly
      }
    };
    if (ctx.state === 'running') {
      safeInvoke();
      return;
    }
    if (ctx.state === 'suspended') {
      const requestedAt = Date.now();
      ctx
        .resume()
        .then(() => {
          // Only play if resumed promptly from a user gesture to prevent delayed sound bursts
          if (Date.now() - requestedAt < 250) {
            safeInvoke();
          }
        })
        .catch(() => {});
    }
  }

  private createVoice(
    ctx: AudioContext,
    options: {
      type: OscillatorType;
      startFreq: number;
      endFreq?: number;
      startTime: number;
      duration: number;
      peakGain: number;
      cutoffHz?: number;
    }
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const {
      type,
      startFreq,
      endFreq,
      startTime,
      duration,
      peakGain,
      cutoffHz = 2400,
    } = options;

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    if (typeof endFreq === 'number' && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + Math.min(duration * 0.72, 0.14));
    }

    gain.gain.setValueAtTime(0.0008, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.018, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    if (typeof ctx.createBiquadFilter === 'function') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoffHz, startTime);
      filter.Q.setValueAtTime(0.7, startTime);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  public playSelect(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      this.createVoice(ctx, {
        type: 'sine',
        startFreq: 493.88,
        endFreq: 659.25,
        startTime: now,
        duration: 0.15,
        peakGain: 0.036,
        cutoffHz: 2200,
      });
    });
  }

  public playDeselect(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      this.createVoice(ctx, {
        type: 'sine',
        startFreq: 415.3,
        endFreq: 329.63,
        startTime: now,
        duration: 0.13,
        peakGain: 0.028,
        cutoffHz: 1800,
      });
    });
  }

  public playConfirm(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [440, 554.37, 659.25].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: idx === 0 ? 'triangle' : 'sine',
          startFreq: freq,
          startTime: now + idx * 0.042,
          duration: 0.24,
          peakGain: idx === 2 ? 0.034 : 0.028,
          cutoffHz: 2400,
        });
      });
    });
  }

  public playComplete(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [392.0, 493.88, 587.33, 783.99].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'sine',
          startFreq: freq,
          startTime: now + idx * 0.078,
          duration: 0.48,
          peakGain: idx === 3 ? 0.042 : 0.034,
          cutoffHz: 2600,
        });
      });
    });
  }

  public playReveal(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'sine',
          startFreq: freq,
          endFreq: freq * 1.015,
          startTime: now + idx * 0.055,
          duration: 0.34,
          peakGain: 0.032 - idx * 0.004,
          cutoffHz: 2500,
        });
      });
    });
  }

  public playReaction(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [587.33, 783.99].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'triangle',
          startFreq: freq,
          startTime: now + idx * 0.05,
          duration: 0.2,
          peakGain: 0.026,
          cutoffHz: 2100,
        });
      });
    });
  }

  public playTimerEnd(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [523.25, 659.25, 523.25].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'sine',
          startFreq: freq,
          startTime: now + idx * 0.14,
          duration: 0.38,
          peakGain: 0.036,
          cutoffHz: 2300,
        });
      });
    });
  }

  public playError(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [246.94, 196.0].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'triangle',
          startFreq: freq,
          startTime: now + idx * 0.085,
          duration: 0.14,
          peakGain: 0.032,
          cutoffHz: 1100,
        });
      });
    });
  }

  public playCrownTap(enabled: boolean): void {
    if (!enabled) return;
    this.withReadyContext((ctx) => {
      const now = ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        this.createVoice(ctx, {
          type: 'sine',
          startFreq: freq,
          startTime: now + idx * 0.048,
          duration: 0.36,
          peakGain: 0.025,
          cutoffHz: 2600,
        });
      });
    });
  }
}

export const nocturnalAudio = new NocturnalAudio();
