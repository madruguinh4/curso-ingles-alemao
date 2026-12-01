# Alemão, Piper com a voz Thorsten (CC0). Precisa de piper-tts (traz o numpy) e ffmpeg:
#   python piper.py <de.json> <pasta dos mp3> <modelo.onnx>
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

# O nome deste arquivo não pode esconder o pacote "piper".
sys.path = [p for p in sys.path if os.path.abspath(p or '.') != os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from piper import PiperVoice

voice = PiperVoice.load(sys.argv[3])
todo = [x for x in json.load(open(sys.argv[1], encoding='utf8')) if not os.path.exists(os.path.join(sys.argv[2], x['id'] + '.mp3'))]


def encode(item, pcm):
    path = os.path.join(sys.argv[2], item['id'] + '.mp3')
    a = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
    # Mesmo volume em todas: média a -18 dB, sem passar de -1 dB de pico.
    gain = min(0.126 / max(float(np.sqrt(np.mean(a * a))), 1e-4), 0.89 / max(float(np.abs(a).max()), 1e-4))
    a = np.concatenate([a * gain, np.zeros(int(voice.config.sample_rate * 0.12), dtype=np.float32)])
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(voice.config.sample_rate), '-ac', '1', '-i', 'pipe:0',
                        '-ar', '24000', '-b:a', '40k', '-f', 'mp3', path + '.part'], input=a.tobytes())
    if r.returncode == 0:
        os.replace(path + '.part', path)


with ThreadPoolExecutor(8) as pool:
    for item in todo:
        pool.submit(encode, item, b''.join(c.audio_int16_bytes for c in voice.synthesize(item['text'])))
print('fim', len(todo))
