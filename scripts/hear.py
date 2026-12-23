# Montaj by Jamal Almarhabi - https://jamalalmarhabi.com
# Optional: exact word times with faster-whisper, on this computer only.
# Never downloads a model unless --download is given.
import argparse
import json
import os
import sys

p = argparse.ArgumentParser()
p.add_argument('audio', help='raw 16 kHz mono float32 samples, written by words.mjs'); p.add_argument('out')
p.add_argument('--model', default='small'); p.add_argument('--lang'); p.add_argument('--download', action='store_true')
a = p.parse_args()
if not a.download:
    os.environ['HF_HUB_OFFLINE'] = '1'
try:
    import numpy as np
    from faster_whisper import WhisperModel
except ImportError:
    print('NOT_INSTALLED'); sys.exit(3)
try:
    model = WhisperModel(a.model, device='cpu', compute_type='int8', local_files_only=not a.download)
except Exception:
    print('MODEL_MISSING'); sys.exit(4)
parts, _ = model.transcribe(np.fromfile(a.audio, dtype=np.float32), word_timestamps=True, language=a.lang, vad_filter=True)
words = [{'w': w.word.strip(), 's': round(w.start, 3), 'e': round(w.end, 3)} for s in parts for w in (s.words or []) if w.word.strip()]
with open(a.out, 'w', encoding='utf-8') as f:
    json.dump(words, f, ensure_ascii=False)
print('OK', len(words))
