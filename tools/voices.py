"""Turn the ElevenLabs results of an episode into vo/<id>.mp3 + vo/<id>.json.

    python3 -I tools/voices.py plan episodes/001     # lines to generate, with voice ids from cast.json
    python3 -I tools/voices.py takes episodes/001 <saved creative_get_flow_run_status result> ...   # -> vo/takes.json
    python3 -I tools/voices.py fetch episodes/001    # reads vo/takes.json, downloads, writes word timings

vo/takes.json (signed media urls, never commit it):
  {"01": {"url": "<media.url>", "words": [["[whispers]",0.0,0.14],["Ja.",0.16,0.76], ...]}, ...}
"""
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lines_of(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    return [b['line'] for b in ep['beats'] if b.get('line')] if 'beats' in ep else [L for s in ep['shots'] for L in s.get('lines', [])]


def spoken(L):
    return ' '.join(L['text'].replace('|', ' ').split())   # | = picture cut, not spoken


def takes(ep_dir, *files):
    """Match the finished media to the lines by their text; stops when a line has no voice yet."""
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    media = {(m['voice']['voice_id'], m['prompt']): m for f in files for m in json.load(open(f))['media']}
    out, missing = {}, []
    for L in lines_of(ep_dir):
        m = media.get((cast[L['who']]['voice'], spoken(L)))
        if m:
            out[L['id']] = {'url': m['url'], 'words': [[w['text'], w['start'], w['end']] for w in m['words'] if w['text'].strip()]}
        elif not os.path.exists(os.path.join(ep_dir, 'vo', f"{L['id']}.mp3")):
            missing.append(f"{L['id']} {spoken(L)}")
    if missing:
        raise SystemExit('no voice yet for:\n' + '\n'.join(missing))
    json.dump(out, open(os.path.join(ep_dir, 'vo', 'takes.json'), 'w'), ensure_ascii=False)
    print(f'{len(out)} takes')


def plan(ep_dir):
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    total = 0
    for L in lines_of(ep_dir):
        v, text = cast[L['who']]['voice'], spoken(L)
        total += len(text)
        print(json.dumps({'id': L['id'], 'who': L['who'], 'voice_id': v, 'text': text}, ensure_ascii=False))
    print(f'# {total} characters (~credits)')


def fetch(ep_dir):
    vo = os.path.join(ep_dir, 'vo')
    takes = json.load(open(os.path.join(vo, 'takes.json')))
    for i, tk in takes.items():
        mp3 = os.path.join(vo, f'{i}.mp3')
        if not os.path.exists(mp3) or os.path.getsize(mp3) < 1000:
            urllib.request.urlretrieve(tk['url'], mp3)
        words = [{'text': w[0], 'start': w[1], 'end': w[2]} if isinstance(w, list) else w for w in tk.get('words', [])]
        json.dump({'words': words}, open(os.path.join(vo, f'{i}.json'), 'w'), ensure_ascii=False)
        print(i, os.path.getsize(mp3), 'bytes', len(words), 'words')


if __name__ == '__main__':
    {'plan': plan, 'takes': takes, 'fetch': fetch}[sys.argv[1]](*sys.argv[2:])
