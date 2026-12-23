"""Makes the coach's recordings: voice/v1/<id>.m4a and voice/v1/voice.js.
  python tools/voice.py text id id ...          prints the text of these lines (from coach.js) to paste into ElevenLabs (voice: Omri)
  python tools/voice.py cut file.mp3 id id ... [-- file2.mp3 id ...]  cuts the recording into these lines, in this order, and listens to each one
"""
import difflib, glob, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'voice', 'v1')
LINES = {}
model = None
src = open(os.path.join(ROOT, 'coach.js'), encoding='utf-8').read().split('const COACH_PLANS')[0]
for m in re.finditer(r"\b([a-z]\w*): '([^']*)'", src): LINES[m[1]] = m[2]

# Words that are written one way and said another way (the subtitles keep the normal spelling).
SAY = {'miss': 'אֶחְטֵאתָ? לא נורא. הזריקה הבאה שלך.'}

def run(*a): return subprocess.run(a, capture_output=True, text=True, encoding='utf-8', errors='replace')
def length(f): return float(run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f).stdout)

NUMBERS = {'2': 'שני', '3': 'שלושה', '5': 'חמש', '8': 'שמונה', '10': 'עשר', '12': 'שתים עשרה', '15': 'חמש עשרה', '20': 'עשרים', '30': 'שלושים', '45': 'ארבעים וחמש'}
def letters(t):
    t = re.sub(r'\d+', lambda m: NUMBERS.get(m[0], m[0]), t)	# the transcription writes numbers as digits
    return re.sub(r'[^\u05d0-\u05ea]', '', t).translate(str.maketrans('ךםןףץ', 'כמנפצ'))

def align(a, b):
    """Which letter of b matches each letter of a, over the whole recording in order (lines may repeat the same words)."""
    cost = [list(range(len(b) + 1))]
    for i, x in enumerate(a):
        prev, row = cost[-1], [i + 1]
        for j, y in enumerate(b): row.append(min(prev[j] + (0 if x == y else 1.5), prev[j + 1] + 1, row[j] + 1))
        cost.append(row)
    i, j, match = len(a), len(b), {}
    while i and j:
        if a[i-1] == b[j-1] and cost[i][j] == cost[i-1][j-1]: i -= 1; j -= 1; match[i] = j
        elif cost[i][j] == cost[i-1][j-1] + 1.5: i -= 1; j -= 1
        elif cost[i][j] == cost[i-1][j] + 1: i -= 1
        else: j -= 1
    return match

def cut(f, ids):
    """The time of every word comes from a local Hebrew transcription (needs faster-whisper and the ivrit-ai model; no internet)."""
    os.environ['HF_HUB_OFFLINE'] = '1'
    os.environ['PATH'] = os.pathsep.join(glob.glob(os.path.join(sys.prefix, 'Lib', 'site-packages', 'nvidia', '*', 'bin')) + [os.environ['PATH']])	# the CUDA libraries of that environment
    global model
    from faster_whisper import WhisperModel
    model = model or WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cuda', compute_type='int8_float16')
    def words(f): return [w for s in model.transcribe(f, language='he', word_timestamps=True, condition_on_previous_text=False)[0] for w in s.words]
    total = length(f)
    heard = [(c, w.start, w.end) for w in words(f) for c in letters(w.word)]
    log = run('ffmpeg', '-hide_banner', '-i', f, '-af', 'silencedetect=-42dB:0.12', '-f', 'null', '-').stderr
    a = [float(x) for x in re.findall(r'silence_start: (-?[\d.]+)', log)]
    b = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    gaps = list(zip(a, b + [total]))
    want = ''.join(letters(LINES[i]) for i in ids)
    match = {i: heard[j] for i, j in align(want, ''.join(h[0] for h in heard)).items()}
    edges, pos = [], 0	# where each line ends and the next begins, as heard; then the quiet place nearest to it
    for i in ids[:-1]:
        pos += len(letters(LINES[i]))
        e = next(match[k][2] for k in range(pos - 1, -1, -1) if k in match)
        s = next(match[k][1] for k in range(pos, len(want)) if k in match)
        edges.append(min(gaps, key=lambda g: max(0, abs((g[0] + g[1]) / 2 - (e + s) / 2) - (g[1] - g[0]) / 2)))
    if sorted(set(edges)) != edges: sys.exit(f'two lines share one pause: {edges}')
    starts = [gaps[0][1] if gaps and gaps[0][0] < 0.1 else 0] + [g[1] for g in edges]
    ends = [g[0] for g in edges] + [gaps[-1][0] if gaps and gaps[-1][1] > total - 0.1 else total]
    for i, s, e in zip(ids, starts, ends):
        s, e = max(0, s - 0.04), min(total, e + 0.12)
        tmp, out = os.path.join(OUT, i + '.wav'), os.path.join(OUT, i + '.m4a')
        run('ffmpeg', '-y', '-ss', str(s), '-to', str(e), '-i', f, '-af', 'highpass=f=70,afade=t=in:d=0.015,areverse,afade=t=in:d=0.05,areverse', '-ac', '1', '-ar', '44100', tmp)
        lv = run('ffmpeg', '-hide_banner', '-i', tmp, '-af', 'apad=pad_dur=3,ebur128', '-f', 'null', '-').stderr
        loud = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', lv)[-1])
        r = run('ffmpeg', '-y', '-i', tmp, '-af', f'volume={-14 - loud:.2f}dB,alimiter=limit=0.89:level=0', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', out)
        os.remove(tmp)
        if r.returncode: sys.exit(r.stderr[-500:])
        said = ''.join(w.word for w in words(out)).strip()	# listens to the finished file again
        same = difflib.SequenceMatcher(None, letters(LINES[i]), letters(said), autojunk=False).ratio()
        print('%-10s %5.2fs %4.0f%% %s' % (i, e - s, same * 100, '' if same > 0.93 else f'<<< heard: {said} | wrote: {LINES[i]}'), flush=True)
    index()

def index():
    d = {i: round(length(os.path.join(OUT, i + '.m4a')), 2) for i in LINES if os.path.exists(os.path.join(OUT, i + '.m4a'))}
    open(os.path.join(OUT, 'voice.js'), 'w', encoding='utf-8', newline='\n').write('// Made by tools/voice.py: the recorded lines and their length in seconds.\nwindow.COACH_VOICE = ' + json.dumps(d) + ';\n')
    print(len(d), 'of', len(LINES), 'lines recorded; missing:', [i for i in LINES if i not in d])

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if sys.argv[1:2] == ['text']: print('\n\n[long pause] '.join(SAY.get(i, LINES[i]) for i in sys.argv[2:]))
    elif sys.argv[1:2] == ['cut']:
        for part in ' '.join(sys.argv[2:]).split(' -- '): cut(part.split()[0], part.split()[1:])
    else: index()
