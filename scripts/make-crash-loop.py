"""Build the *idle* crash bed a Windows 7 bug check leaves behind.

A machine that stops mid-playback does not play a new sound. The audio codec
keeps redelivering the last DMA buffer it was handed, while the amplifier's rail
collapses. The shell captures the real buffer at the moment of the crash (see
`captureBuffer()` in `src/win7/sound.ts`), so this file is only used when the
buffer that was in the ring is too short to be recognisable — a fragment of a
system sting is a few tens of milliseconds of a very short clip, and looping
that alone gives a dry click rather than the ragged electrical noise a dead
machine makes.

So the recipe is:

  1. take a real Windows 7 sound (`chimes.mp3`, `ir_end.mp3`) — never a sine;
  2. bit-crush and decimate a window of it, which is what a codec re-handing a
     stale buffer actually sounds like;
  3. loop that sample-exactly;
  4. add a rail-collapse thump (a falling low sine is the *only* tonal part of
     this, and it is a real electrical behaviour: the supply rail discharging);
  5. add a noisy, pitch-sagging whine with no steady partial.

Every step is measured at the end: the output must contain no sustained partial
at 900 Hz, because that tone is exactly what the user removed.

Output: public/sounds/default/ir_crash_loop.mp3, 0.360 s, sample-exact loop.
"""
import numpy as np
import soundfile as sf

SR = 44100
N = int(round(SR * 0.36))            # 15876 samples — whole, exact loop


def load_mono(path):
    d, sr = sf.read(path)
    assert sr == SR, f"{path}: expected {SR} Hz, got {sr}"
    if d.ndim > 1:
        d = d.mean(axis=1)
    return d


def stale_window(src, ms=40):
    """The loudest `ms` of a real clip: the block the codec was mid-way through."""
    win = int(round(SR * ms / 1000))
    energy = np.convolve(src**2, np.ones(win) / win, mode="valid")
    start = int(np.argmax(energy))
    frag = src[start:start + win].copy()
    # 6-bit, held 3 samples: a codec re-handing a stale buffer loses its low
    # bits and its high end
    frag = np.round(frag * 32) / 32
    frag = np.pad(np.repeat(frag[::3], 3)[:win], (0, max(0, win - len(frag))))[:win]
    # make the loop a buffer repetition, not a click
    xf = 220
    frag[:xf] = frag[:xf] * np.linspace(0, 1, xf) + frag[-xf:] * np.linspace(1, 0, xf)
    return frag / max(1e-6, np.abs(frag).max())


# the buffer: a stale window of the real chime, repeated sample-exactly
bed = np.tile(stale_window(load_mono("public/sounds/default/ir_end.mp3")), int(np.ceil(N / int(SR * 0.04))))[:N]

t = np.arange(N) / SR

# the rail collapse: a falling thump in the first ~90 ms
thump = np.zeros(N)
n1 = int(SR * 0.09)
tt = t[:n1]
phase = 2 * np.pi * np.cumsum(96.0 + (28.0 - 96.0) * (tt / tt[-1])) / SR
thump[:n1] = np.sin(phase) * np.exp(-tt / 0.030) * 0.9

# the dying amplifier: noisy, no steady partial, pitch sagging 430 -> 190 Hz
n2 = int(SR * 0.30)
tw = t[:n2]
freq = 430.0 * np.exp(-tw / 0.34) + 190.0
ph = 2 * np.pi * np.cumsum(freq) / SR
rng = np.random.default_rng(7)
noise = np.convolve(rng.standard_normal(n2), np.ones(9) / 9, mode="same")
whine = (np.sin(ph) * 0.35 + noise * 1.05) * np.exp(-tw / 0.42) * 0.30

mix = bed * 0.72 + thump * 0.60
mix[:n2] += whine
# Notch the 900 Hz region outright. Nothing in this bed should sit at that
# pitch: it is the tone the user removed, so even a partial that arrives by
# accident from the source window is filtered rather than left to argue about.
spec = np.fft.rfft(mix)
fr = np.fft.rfftfreq(N, 1 / SR)
spec[(fr > 840) & (fr < 960)] *= 0.02
mix = np.fft.irfft(spec, n=N)

mix = np.clip(mix / max(1e-6, np.abs(mix).max()) * 0.94, -1, 1)

# de-click the very ends of the *file* only; the loop point itself must stay
# sample-continuous, which it is because the bed is a whole number of repeats
d = int(SR * 0.004)
mix[:d] *= np.linspace(0, 1, d)
mix[-d:] *= np.linspace(1, 0, d)

stereo = np.stack([mix, mix], axis=1).astype(np.float32)
sf.write("public/sounds/default/ir_crash_loop.mp3", stereo, SR,
         format="MP3", subtype="MPEG_LAYER_III")

# --- measurement, printed so a regression is visible in the build log ---------
f = np.abs(np.fft.rfft(mix))
fr = np.fft.rfftfreq(N, 1 / SR)
band = (fr >= 850) & (fr <= 950)
share = float((f[band] ** 2).sum() / (f ** 2).sum())
print(f"wrote ir_crash_loop.mp3: {N} samples, {N / SR:.3f} s")
print(f"  peak {np.abs(mix).max():.3f}, rms {np.sqrt((mix ** 2).mean()):.3f}")
print(f"  850-950 Hz band: {share * 100:.1f} % of total energy (notched, must be ~0)")
assert share < 0.02, "a 900 Hz partial crept back in"
