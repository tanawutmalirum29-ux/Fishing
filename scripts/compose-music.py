"""Render the original Cast Club theme. Requires NumPy, SciPy and ffmpeg."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 32000
BEAT = .75
N = int(RATE * BEAT * 128)  # 32 bars at 80 bpm
mix = np.zeros((N, 2))
rng = np.random.default_rng(20261212)


def add(x, beat, pan):
    start = round(beat * BEAT * RATE) % N
    stereo = x[:, None] * np.sqrt([(1-pan)/2, (1+pan)/2])
    part = min(N-start, len(x))
    mix[start:start+part] += stereo[:part]
    mix[:len(x)-part] += stereo[part:]


def note(midi, when, length, amplitude, kind, pan=0):
    freq = 440 * 2**((midi-69)/12)
    t = np.arange(round((length*BEAT+1.2)*RATE)) / RATE
    a = 2*np.pi*freq*t
    if kind == 'keys':
        x = np.sin(a + .65*np.exp(-6*t)*np.sin(2*a)) + .32*np.sin(.998*a)
        env = (1-np.exp(-100*t))*np.exp(-1.45*t)
    elif kind == 'pad':
        x = .5*np.sin(a*1.002) + .5*np.sin(a*.998) + .11*np.sin(2*a)
        env = (1-np.exp(-3*t))*np.exp(-.21*t)
    elif kind == 'bass':
        x = np.sin(a) + .42*np.sin(2*a) + .17*np.sin(3*a)
        env = (1-np.exp(-85*t))*np.exp(-2.05*t)
    else:
        # Rounded mallet strike with a short, bright overtone.
        x = np.sin(a) + np.exp(-7*t)*(.32*np.sin(2*a) + .16*np.sin(4.016*a))
        env = (1-np.exp(-185*t))*(.65*np.exp(-3*t)+.35*np.exp(-1.38*t))
    add(x*env*np.exp(-6*np.maximum(0, t-length*BEAT))*amplitude, when, pan)


# Bass and close voicings, leaving space for the pentatonic lead.
chords = [
    (38,[54,57,61,64]), (37,[52,57,59,64]), (35,[54,57,62,66]), (33,[52,57,59,61]),
    (31,[54,57,59,62]), (30,[52,57,61,64]), (28,[50,55,59,62]), (33,[52,55,59,62]),
    (31,[54,57,59,62]), (33,[52,57,59,64]), (30,[52,57,61,64]), (35,[54,57,62,66]),
    (28,[50,55,59,62]), (30,[50,54,57,61]), (31,[50,54,59,62]), (33,[52,55,59,64])
]
phrases = [
    [(0,69),(.54,73),(1.54,76),(2.5,78),(3.54,76),(5,73),(6,71)],
    [(.55,69),(1,71),(2,74),(3.5,76),(4,73),(5.5,69),(7.54,66)],
    [(0,67),(1.54,71),(2,74),(3,78),(4.54,76),(6,73),(6.54,69)],
    [(.55,67),(1,71),(2.54,69),(3,66),(5,64),(6.54,69),(7.54,71)],
    [(0,74),(1,78),(1.54,81),(3,78),(4.54,76),(6,73),(7,76)],
    [(0,78),(1.55,76),(2,73),(3.54,69),(5,71),(6.54,74)],
    [(0,71),(.54,69),(2,67),(3.54,64),(4,66),(6,69),(7,73)],
    [(0,74),(1.54,71),(3,67),(4.54,69),(6,64),(7.54,66)]
]
for bar in range(32):
    b = bar*4
    phrase = bar//8
    chord = bar%8 + (8 if phrase == 2 else 0)
    root, notes = chords[chord]
    for j,midi in enumerate(notes):
        note(midi,b+.018*j,2.6,.092,'keys',-.38+.13*j)
        note(midi,b-.14,4,.042,'pad',(-1)**j*.55)
        if j in (0,2,3):
            note(midi,b+2.54+.012*j,.88,.042,'keys',-.24)
    note(root,b,1.5,.245,'bass')
    note(root+7,b+2.04,.84,.105,'bass',.06)
    if bar%2:
        note(chords[(chord+1)%16][0]+12,b+3.54,.4,.061,'bass')
    else:
        line = phrases[bar%8//2 + (4 if phrase == 2 else 0)]
        for j,(beat,midi) in enumerate(line):
            if phrase == 1 and j in (1,4):
                continue
            if phrase == 3 and j == 2:
                note(midi-12,b+beat+.54,.68,.07,'bell',-.38)
            note(midi,b+beat,.94,.159*rng.uniform(.86,1.1),'bell',.12)
    if phrase in (1,2,3):
        for j in (1,3,5):
            note(notes[(bar+j)%4],b+.5*j+.055,.45,.057,'bell',.47)
    for j in range(8):
        t = np.arange(4480)/RATE
        hiss = sosfilt(butter(2,4900,fs=RATE,btype='highpass',output='sos'),rng.normal(size=len(t)))
        add(hiss*t*290*np.exp(-112*t)*(.011 if j%2 else .005),b+j*.5+.043*(j%2),-.35)
        if j in (0,4):
            add(np.sin(2*np.pi*(60*t+2.6*(1-np.exp(-39*t))))*(1-np.exp(-310*t))*np.exp(-32*t)*.128,b+j*.5,0)
        if j in (2,6):
            add((hiss*.017 + .066*np.sin(2*np.pi*412*t))*np.exp(-48*t),b+j*.5+.018,.25)

# Circular delays carry the last notes across the downbeat. Encode with
# handles on either end so the game can loop inside the MP3 padding.
dry = mix.copy()
for i in range(1,5):
    mix += np.roll(dry[:,::(-1 if i%2 else 1)], round(i*.75*BEAT*RATE), axis=0)*(.19**i)
for delay in (.028,.044,.058,.081,.118,.17,.205,.243,.31,.38):
    mix += np.roll(dry[:,::-1], round(delay*RATE), axis=0)*.064*np.exp(-delay*3)
mix = np.tanh(mix*1.8)
mix *= .88/np.max(abs(mix))
stream = np.concatenate((mix[-RATE:],mix,mix[:RATE])).astype('<f4')
path = Path(__file__).resolve().parents[1]/'assets/audio/harbor.mp3'
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac','2',
                '-i','-','-b:a','128k',str(path)], input=stream.tobytes(),check=True)
