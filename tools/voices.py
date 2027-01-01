"""One take per person and episode: plan what to record, then file the results.

    python3 tools/voices.py plan episodes/025                      # who, voice id, exact text, characters
    python3 tools/voices.py fetch episodes/025 <saved result> ...  # saved creative_get_flow_run_status results -> vo/<who>.mp3 + .json

A result is matched by voice and text, so nothing lands on the wrong person. The media links expire after about a day.
"""
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cast = json.load(open(os.path.join(ROOT, 'cast.json')))
flat = lambda s: ' '.join(s.split())


def main(cmd, ep_dir, *files):
    takes = {k: flat(v) for k, v in json.load(open(os.path.join(ep_dir, 'episode.json')))['takes'].items()}
    if cmd == 'plan':
        for who, text in takes.items():
            print(json.dumps({'who': who, 'voice_id': cast[who]['voice'], 'text': text, 'characters': len(text)}, ensure_ascii=False))
        print(f'# {sum(map(len, takes.values()))} characters, that many credits with eleven_v4' + (' <- more than 600, shorten the voice tags' if sum(map(len, takes.values())) > 600 else ''))
        return
    vo = os.path.join(ep_dir, 'vo'); os.makedirs(vo, exist_ok=True)
    media = {(m['voice']['voice_id'], flat(m['prompt'])): m for f in files for m in json.load(open(f))['media'] if m.get('voice')}
    missing = []
    for who, text in takes.items():
        m = media.get((cast[who]['voice'], text)); p = os.path.join(vo, who)
        if m:
            urllib.request.urlretrieve(m['url'], p + '.mp3'); json.dump(m['words'], open(p + '.json', 'w'), ensure_ascii=False)
            print(who, os.path.getsize(p + '.mp3'), 'bytes,', len(m['words']), 'words')
        elif not os.path.exists(p + '.mp3'):
            missing.append(who)
    if missing:
        raise SystemExit('no finished take yet for: ' + ', '.join(missing))


if __name__ == '__main__':
    main(*sys.argv[1:])
