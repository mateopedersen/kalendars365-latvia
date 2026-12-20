"""Share cards for printable originals, tools and seasonal guides."""
import json
import social_images as s
import render_advent_social

base = s.render_panel
pages = {p['url']: p for p in json.loads((s.ROOT / '_data/lv-topics.json').read_text())['pages'].values()}
files = json.loads((s.ROOT / 'downloads/veidnes/manifest.json').read_text())
artwork = {
    'accounting':'work', 'hourly':'clock', 'raise':'calculator', 'gmi':'family',
    'quarter':'calendar', 'age':'gift', 'weeks':'week', 'hours':'shift',
    'zones':'earth', 'golden':'sunrise', 'town':'city', 'graves':'memorial',
    'fair':'culture', 'admission':'school', 'opendays':'location',
    'grade9':'school', 'grade12':'planner', 'monitor':'timetable',
    'pepper':'garden', 'petunia':'seasons', 'pumpkin':'garden',
    'surname':'names', 'unlisted':'names', 'nameday':'gift', 'birthday':'gift'
}

def topic_panel(r):
    if r['url'] not in pages:
        return base(r)
    t = pages[r['url']]
    key = t['id']
    assets = ['/_data/lv-topics.json', '/scripts/render_topics_social.py']
    tint = {'Dārzs':'#e4ebdb', 'Mācības':'#e2e9ec', 'Mājas':'#f3e3d2',
            'Svētki':'#f3e1e4', 'Daba':'#fce6bf'}.get(t['group'], '#f2e9db')
    im = s.panel(color=tint)
    if key in files or key == 'hub':
        ids = ['ab','budget','annual'] if key == 'hub' else [key]
        for i, item in enumerate(ids):
            pic = files[item][0]['images'][0]
            assets.append(pic['src'])
            w = min(424 if len(ids)==1 else 275, 411*pic['width']/pic['height'])
            h = w*pic['height']/pic['width']
            x = (506-w)/2 if len(ids)==1 else 24+i*80
            y = (459-h)/2 if len(ids)==1 else 18+i*29
            s.rr(im,(x+4,y+8,x+w+5,y+h+9),4,'#cebfb2')
            s.paste_fit(im,pic['src'],(x,y,x+w,y+h))
        kind = 'print'
        subtitle = 'A4 · PDF un Excel' if key=='timesheet' else 'A4 · PDF drukāšanai'
    else:
        art = '/assets/category-vector/'+artwork[key]+'.svg'
        assets.append(art)
        s.paste_fit(im,s.art(art),(49,32,457,361))
        s.text(im,(34,374),t['label'],23,s.WINE,True)
        kind = 'garden' if t['group']=='Dārzs' else 'school' if t['group']=='Mācības' else 'work'
        subtitle = t['stat']
    s.line(im,[(34,454),(472,454)],'#baaa9a',1)
    s.fitted(im,(34,476),t['stat'] if key not in files and key!='hub' else t['label'],440,54,30,19,2,s.INK,True)
    return im, {'kind':kind, 'kicker':t['group'].upper(), 'subtitle':subtitle,
                'badge':t['group'].upper(), 'assets':assets, 'photos':[],
                'year':2027 if '2027' in t['title'] else None,'month':None}

s.render_panel=topic_panel
if __name__ == '__main__':
    s.main()
