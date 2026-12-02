"""Generate the 900 Hz tone a machine's audio hardware is left whining at when
it stops mid-playback: public/sounds/default/ir_buzz.mp3.

900 Hz was chosen because it is an exact multiple of 44.1 kHz / 49 samples
(44100/49 = 900), so one loop of 1440 cycles is 70560 samples — a whole number
of samples, which means the loop point is sample-exact and does not click.

It is a *hardware* artefact, not a Windows sound: a sine with a whisper of its
own second harmonic, a slow amplitude wobble from the supply rail, and no fade
at either end (a fade would defeat looping).
"""
import numpy as np

SR = 44100
HZ = 900
DUR = 1.6                      # 1440 cycles
N = int(round(SR * DUR))
assert N % (SR // HZ) == 0, "loop length must be a whole number of cycles"
t = np.arange(N) / SR

tone = np.sin(2 * np.pi * HZ * t)
# the second harmonic is what makes a cheap speaker's stuck output read as
# electrical rather than as a clean test tone
tone += 0.18 * np.sin(2 * np.pi * HZ * 2 * t + 0.4)
# rail wobble: 3 Hz, so the loop point stays phase-continuous at this duration
tone *= 1.0 + 0.06 * np.sin(2 * np.pi * 3 * t)
tone = np.clip(tone / np.abs(tone).max() * 0.89, -1, 1)

stereo = np.stack([tone, tone], axis=1).astype(np.float32)
try:
    import soundfile as sf
    sf.write("public/sounds/default/ir_buzz.mp3", stereo, SR, format="MP3", subtype="MPEG_LAYER_III")
    print("wrote public/sounds/default/ir_buzz.mp3", N, "samples,", N / SR, "s,", HZ, "Hz")
except Exception as e:
    print("soundfile needed:", e)
