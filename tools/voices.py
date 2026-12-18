"""Turn the ElevenLabs results of an episode into vo/<id>.mp3 + vo/<id>.json.

    python3 -I tools/voices.py plan episodes/001     # lines to generate, with voice ids from cast.json
    python3 -I tools/voices.py fetch episodes/001    # reads vo/takes.json, downloads, writes word timings

vo/takes.json (written by the agent from creative_get_flow_run_status 'media'):
  {"01": {"url": "<media.url>", "words": [["[whispers]",0.0,0.14],["Ja.",0.16,0.76], ...]}, ...}
"""
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def plan(ep_dir):
    ep = json.load(open(os.path.join(ep_dir, 'episode.json')))
    cast = json.load(open(os.path.join(ROOT, 'cast.json')))
    total = 0
    lines = [b['line'] for b in ep['beats'] if b.get('line')] if 'beats' in ep else [L for s in ep['shots'] for L in s.get('lines', [])]
    for L in lines:
        v, text = cast[L['who']]['voice'], ' '.join(L['text'].replace('|', ' ').split())   # | = picture cut, not spoken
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
    {'plan': plan, 'fetch': fetch}[sys.argv[1]](sys.argv[2])
