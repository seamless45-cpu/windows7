"""Build the sound bed a real Windows 7 bug check leaves behind.

A machine that dies mid-playback does not play a new sound: the audio codec
keeps redelivering the last DMA buffer it was handed, over and over, while the
amplifier pins to whatever charge was on the rail. What you hear is

  * a hard, sample-exact loop of a few tens of milliseconds of the last thing
    that was sounding, and
  * a falling DC-ish thump and a ragged whine as the rail collapses.

It is emphatically *not* a test tone. So this script does not synthesise a
sine: it takes `ir_end.mp3` — the real Windows Default "critical stop" clip —
and bit-crushes / decimates a fragment of it, which is what a codec repeating
a stale buffer actually sounds like, then adds a short rail-collapse thump and
a noisy (not tonal) whine whose pitch sags as the rail goes down.

Output: public/sounds/default/ir_crash_loop.mp3, exactly 0.360 s so the loop
point is sample-exact and cannot click.
"""
import numpy as np
import soundfile as sf

SR = 44100
N = int(round(SR * 0.36))            # 15876 samples — whole, exact loop

src, sr = sf.read("public/sounds/default/ir_end.mp3")
assert sr == SR, f"expected {SR} Hz source, got {sr}"
mono = src.mean(axis=1)

# --- the stuck buffer: a 40 ms window of the real clip, hard-looped ----------
win = int(round(SR * 0.040))
# find the loudest 40 ms of the clip: that is the buffer the codec was mid-way
# through when the machine went down
energy = np.convolve(mono**2, np.ones(win) / win, mode="valid")
start = int(np.argmax(energy))
frag = mono[start:start + win].copy()

# bit-crush + decimate: a codec re-handing a stale buffer loses its low bits and
# its high end; 6-bit, held for 3 samples, is the character of that
frag = np.round(frag * 32) / 32
frag = np.repeat(frag[::3], 3)[:win]
frag = np.pad(frag, (0, max(0, win - len(frag))))[:win]
# make it seamless: crossfade the tail into the head so the hard loop is a
# *buffer* repetition rather than a click
xf = 220
frag[:xf] = frag[:xf] * np.linspace(0, 1, xf) + frag[-xf:] * np.linspace(1, 0, xf)
frag /= max(1e-6, np.abs(frag).max())

reps = int(np.ceil(N / win))
bed = np.tile(frag, reps)[:N]

# --- the rail collapse: a falling thump in the first ~90 ms ------------------
t = np.arange(N) / SR
thump = np.zeros(N)
n1 = int(SR * 0.09)
tt = t[:n1]
f0, f1 = 96.0, 28.0
phase = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * (tt / tt[-1])) / SR
thump[:n1] = np.sin(phase) * np.exp(-tt / 0.030) * 0.9

# --- the whine: noisy, not tonal, pitch sagging 430 Hz -> 190 Hz -------------
n2 = int(SR * 0.30)
tw = t[:n2]
freq = 430.0 * np.exp(-tw / 0.34) + 190.0
ph = 2 * np.pi * np.cumsum(freq) / SR
rng = np.random.default_rng(7)
# band-limited-ish noise around the sagging partial keeps it from reading as a tone
noise = rng.standard_normal(n2)
k = np.ones(9) / 9
noise = np.convolve(noise, k, mode="same")
whine = (np.sin(ph) * 0.55 + noise * 0.9) * np.exp(-tw / 0.42) * 0.30

mix = bed * 0.72 + thump * 0.60
mix[:n2] += whine
# the loop point must stay discontinuous-free for the bed; fade only the whine
mix = np.clip(mix / max(1e-6, np.abs(mix).max()) * 0.94, -1, 1)
# gentle 4 ms de-click at the very ends of the *file* only
d = int(SR * 0.004)
mix[:d] *= np.linspace(0, 1, d)
mix[-d:] *= np.linspace(1, 0, d)

stereo = np.stack([mix, mix], axis=1).astype(np.float32)
sf.write("public/sounds/default/ir_crash_loop.mp3", stereo, SR,
         format="MP3", subtype="MPEG_LAYER_III")
print("wrote public/sounds/default/ir_crash_loop.mp3", N, "samples,", N / SR, "s")
