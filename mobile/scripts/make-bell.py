"""يولّد صوت جرس الحصص (android/app/src/main/res/raw/lesson_bell.ogg). يحتاج numpy و ffmpeg.
أربع نغمات صاعدة هادئة تتكرر ثلاث مرات: الأولى خافتة ثم أعلى، فتلفت الانتباه دون أن تفزع أحدًا.
عند تغيير الصوت غيّر أيضًا رقم القناة CHANNEL في LessonBell.java (أندرويد يحفظ صوت القناة القديمة)."""
import subprocess
import wave
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / 'android/app/src/main/res/raw/lesson_bell.ogg'


def note(freq, seconds=2.4):
    t = np.arange(int(RATE * seconds)) / RATE
    # نغمة خشبية دافئة: الأساس يطول، والنغمات العليا تخفت سريعًا
    tone = sum(level * np.sin(2 * np.pi * freq * k * t) * np.exp(-t / decay)
               for k, level, decay in ((1, 1.0, 0.75), (2, 0.22, 0.35), (3, 0.08, 0.18), (4, 0.05, 0.10)))
    attack = np.clip(t / 0.018, 0, 1)
    return tone * attack * attack * (3 - 2 * attack)


NOTES = ((0.00, 523.25, 0.80), (0.34, 659.25, 0.85), (0.68, 783.99, 0.90), (1.10, 1046.5, 0.60))
PHRASES = ((0.0, 0.42), (2.9, 0.70), (5.8, 1.0))
sound = np.zeros(int(RATE * 9.2))
for start, loud in PHRASES:
    for at, freq, level in NOTES:
        i = int((start + at) * RATE)
        n = note(freq)[:len(sound) - i]
        sound[i:i + len(n)] += n * level * loud
for delay, level in ((0.067, 0.18), (0.113, 0.12), (0.181, 0.08)):  # صدى خفيف
    d = int(delay * RATE)
    sound[d:] += sound[:-d] * level
fade = int(0.8 * RATE)
sound[-fade:] *= np.linspace(1, 0, fade) ** 2
sound *= 0.8 / np.abs(sound).max()

OUT.parent.mkdir(parents=True, exist_ok=True)
wav = OUT.with_suffix('.wav')
with wave.open(str(wav), 'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(RATE)
    f.writeframes((sound * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '5', str(OUT)], check=True)
wav.unlink()
print(OUT, OUT.stat().st_size, 'bytes')
