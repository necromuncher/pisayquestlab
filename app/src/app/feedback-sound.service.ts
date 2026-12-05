import { Injectable } from '@angular/core';

type SoundKind = 'correct' | 'wrong' | 'streak' | 'success' | 'perfect';

interface Tone {
  frequency: number;
  duration: number;
}

@Injectable({ providedIn: 'root' })
export class FeedbackSoundService {
  private context: AudioContext | null = null;

  play(kind: SoundKind): void {
    if (typeof AudioContext === 'undefined') return;

    this.context ??= new AudioContext();
    const context = this.context;
    void context.resume().then(() => {
      const melodies: Record<SoundKind, Tone[]> = {
        correct: [{ frequency: 740, duration: 0.13 }],
        wrong: [
          { frequency: 310, duration: 0.16 },
          { frequency: 220, duration: 0.2 },
        ],
        streak: [
          { frequency: 660, duration: 0.11 },
          { frequency: 830, duration: 0.11 },
          { frequency: 990, duration: 0.19 },
        ],
        success: [
          { frequency: 523, duration: 0.14 },
          { frequency: 659, duration: 0.14 },
          { frequency: 784, duration: 0.16 },
          { frequency: 1047, duration: 0.3 },
        ],
        perfect: [
          { frequency: 523, duration: 0.13 },
          { frequency: 659, duration: 0.13 },
          { frequency: 784, duration: 0.13 },
          { frequency: 1047, duration: 0.16 },
          { frequency: 1319, duration: 0.4 },
        ],
      };
      this.playTones(context, melodies[kind]);
    }).catch((error: unknown) => {
      console.warn('Could not play answer feedback sound.', error);
    });
  }

  private playTones(context: AudioContext, tones: Tone[]): void {
    let startAt = context.currentTime;
    for (const tone of tones) {
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(tone.frequency, startAt);
      volume.gain.setValueAtTime(0.0001, startAt);
      volume.gain.exponentialRampToValueAtTime(0.12, startAt + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, startAt + tone.duration);
      oscillator.connect(volume);
      volume.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + tone.duration + 0.01);
      startAt += tone.duration + 0.045;
    }
  }
}
