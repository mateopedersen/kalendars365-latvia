"""Offline import of public place names, geometries, 1991–2020 normals and stations.
Run with Python 3.12, pyshp 3.2, pyproj 3.7, shapely 2.2. Never extract private
address layers. Only the public locality names, places and points are retained."""
import csv, collections, hashlib, io, json, math, pathlib, re, sys, unicodedata, zipfile
import shapefile, pyproj
from shapely.geometry import shape

P=pathlib.Path
ROOT=P(__file__).resolve().parents[1]
directory=P(sys.argv[1])
target=ROOT/'assets/laiks'
target.mkdir(exist_ok=True)
def records(key):
    return list(csv.DictReader((directory/key).open(encoding='utf-8-sig')))
def save(filename,values):
    (target/filename).write_text(json.dumps(values,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')
def slug(s):
    plain=unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()
    # Preserve official names in the text, and spell the official suffix
    # in Latvian in a URL. Administrative IDs never form part of a path.
    plain=re.sub(r'\b[12]\b',lambda m: {'1':'viens','2':'divi'}[m[0]],plain)
    assert not re.search('[0-9]',plain),s
    return re.sub('[^a-z]+','-',plain).strip('-')
def full(s):
    return s.replace(' pag.',' pagasts').replace(' nov.',' novads')
cities={c['name']:c for c in json.load(open(ROOT/'_data/cities.json'))['cities']}
known={r['PAGASTS_NOVADS']:r for r in records('lvgmc.csv')}
registry={}
for ix in [0,2,4,6]:
    for r in records('vzd%d.csv'%ix):
        if r['STATUSS']=='EKS':
            registry[int(r['KODS'])]=r
z=zipfile.ZipFile(directory/'vzd-geo.zip')
project=pyproj.Transformer.from_crs(pyproj.CRS.from_wkt(z.read('Ciemi.prj').decode()),'EPSG:4326',always_xy=True)
geo={}
for layer in ['Novadi','Pagasti','Pilsetas','Ciemi','Mazciemi']:
    st=shapefile.Reader(shp=io.BytesIO(z.read(layer+'.shp')),dbf=io.BytesIO(z.read(layer+'.dbf')))
    for obj in st.iterShapeRecords():
        code=int(obj.record['KODS'])
        if code not in registry: continue
        assert obj.record['NOSAUKUMS']==registry[code]['NOSAUKUMS'],code
        g=shape(obj.shape.__geo_interface__)
        if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda p:p.area)
        # A county may surround one parish (for example Olaine) and share its
        # widest east-west chord. Use the area centroid of the county where
        # that point lies inside its actual boundary. Never jitter coordinates.
        p=g.centroid if layer=='Novadi' and g.contains(g.centroid) else g.representative_point()
        x,y=project.transform(p.x,p.y)
        geo[code]=(y,x,'VZD')
names={k:full(r['NOSAUKUMS'])for k,r in registry.items()}
keys=collections.Counter(map(slug,names.values()))
pairs=collections.Counter((slug(names[code]),slug(names.get(int(r['VKUR_CD'] or 0),''))) for code,r in registry.items())
result=[]; used=set();counts=collections.Counter();extra=[]
for code,r in registry.items():
    kind={'104':'p','113':'n','105':'a','106':'m' if r['ATRIB']=='1' else 'c'}[r['TIPS_CD']]
    title=names[code]
    parent=int(r['VKUR_CD']) if r['VKUR_TIPS']!='101' else 0
    assert not parent or parent in names
    if kind=='p':
        c=cities[title]
        lat,lon,origin=c['lat'],c['lon'],'Wikidata'
        path=c['id']
    else:
        if code in geo: lat,lon,origin=geo[code]
        else:
            alt=known[r['STD']]
            assert alt['NOSAUKUMS']==title
            lat,lon,origin=float(alt['LAT']),float(alt['LON']),'LVĢMC'
            extra.append(code)
        path=slug(title)
        if keys[path]>1 and parent:
            qualified=pairs[path,slug(names[parent])]>1
            path+='-'+slug(names[parent])
            if qualified and registry[parent]['VKUR_TIPS']!='101':
                path+='-'+slug(names[int(registry[parent]['VKUR_CD'])])
        assert path not in used, (path,title,parent)
    assert path and path not in used and 55.5<=lat<=58.2 and 20.8<=lon<=28.4,(title,path,lat,lon)
    used.add(path);counts[kind]+=1
    result.append([code,path,title,kind,round(lat,5),round(lon,5),parent])
assert len(cities)==counts['p'] and len(result)==len(registry)
save('vietas.json',sorted(result,key=lambda a:a[1]))
normal={}
decades={}
for row in records('kl1.csv'):
    field=row['ABBREVIATION']
    month=int(row['MONTH'])
    if (field not in ['TDRY','PRAB','ATMN','ATMX'] or month not in range(1,13)
        or not row['START_PERIOD'].startswith('1991.') or not row['END_PERIOD'].startswith('2020.')):continue
    # LVĢMC also publishes normals for the 1st–10th, 11th–20th and
    # 21st–last day. Keep the original ten-day aggregates, not daily guesses.
    if row['DECADE'] in ('1','2','3'):
        n=(month-1)*3+int(row['DECADE'])-1
        series=decades.setdefault(row['STATION_ID'],{}).setdefault(field,[None]*36)
        assert series[n] is None
        series[n]=float(row['NORMAL'])
        continue
    if row['DECADE']!='0':continue
    series=normal.setdefault(row['STATION_ID'],{}).setdefault(field,[None]*12)
    assert series[month-1] is None
    series[month-1]=float(row['NORMAL'])
def entry(row):
    return dict(id=row['STATION_ID'],name=row['NAME'],lat=round(float(row['GEOGR2']),5),lon=round(float(row['GEOGR1']),5))
climate=[]
for row in records('hyd4.csv'):
    data=normal.get(row['STATION_ID'],{})
    if not all(k in data and None not in data[k] for k in ['TDRY','PRAB']):continue
    periods=decades[row['STATION_ID']]
    assert all(len(periods[k])==36 and None not in periods[k] for k in ('TDRY','ATMN','ATMX','PRAB'))
    climate.append({**entry(row),**data,'decades':periods})
water=[entry(r) for r in records('hyd5.csv') if r['END_DATE'].startswith('3999.')]
assert len(climate)>=20 and len(water)>40
save('stacijas.json',dict(normal=climate,hydro=water))
print(dict(counts),len(result),'LVGMC',extra,'normals',len(climate),'water',len(water))
sources={}
for f in ['vzd-geo.zip','vzd0.csv','vzd2.csv','vzd4.csv','vzd6.csv','lvgmc.csv','hyd4.csv','hyd5.csv','kl1.csv']:
    sources[f]=hashlib.sha256((directory/f).read_bytes()).hexdigest()
(ROOT/'docs/latvia-places.json').write_text(json.dumps(dict(
    totals=counts,records=len(result),lvGmcFallbackCodes=extra,sourceFiles=sources,
    updated=z.getinfo('Ciemi.dbf').date_time[:3],
    catalogues=['varis-atvertie-dati','meteorologiskas-prognozes-apdzivotam-vietam-jaunaka-datu-kopa',
                'klimatiskie-dati','hidrometeorologiskie-noverojumi']),indent=2)+'\n')

# Small, local, keyboard-navigable map. The projection uses the very same
# coordinate system as the source, including the islands of state cities.
from shapely.ops import unary_union
from shapely.geometry import Point
from pyproj.enums import TransformDirection
areas=[]
for layer in ('Novadi','Pilsetas'):
    st=shapefile.Reader(shp=io.BytesIO(z.read(layer+'.shp')),dbf=io.BytesIO(z.read(layer+'.dbf')))
    for obj in st.iterShapeRecords():
        code=int(obj.record['KODS'])
        if code not in registry or (layer=='Pilsetas' and registry[code]['VKUR_TIPS']!='101'):continue
        areas.append(shape(obj.shape.__geo_interface__).buffer(0))
land=unary_union(areas)
if land.geom_type=='MultiPolygon':land=max(land.geoms,key=lambda g:g.area)
land=land.simplify(1250,preserve_topology=True)
west,south,east,north=land.bounds
scale=680/(east-west)
def pos(x,y):
    return [round(30+(x-west)*scale,1),round(25+(north-y)*scale,1)]
points={}
for code,path,name,k,lat,lon,parent in result:
    points[path]=pos(*project.transform(lon,lat,direction=TransformDirection.INVERSE))
save('karte.json',dict(height=round((north-south)*scale+50),land='M'+'L'.join(','.join(map(str,pos(*xy))) for xy in land.exterior.coords)+'Z',points=points))

