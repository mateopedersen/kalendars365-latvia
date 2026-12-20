"""Printable Latvian planning sheets. Run with ReportLab, Pillow and Poppler."""
import calendar
import hashlib
import json
import subprocess
import tempfile
from datetime import date, datetime, timedelta
from pathlib import Path
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'downloads/veidnes'
OUT.mkdir(exist_ok=True)
FONT = ROOT / 'assets/fonts'
for key, file in [('sans', 'DM-Sans-Regular.ttf'), ('bold', 'DM-Sans-Bold.ttf'), ('head', 'Literata-Display.ttf')]:
    fm.registerFont(TTFont(key, str(FONT / file)))
read = lambda name: json.loads((ROOT / name).read_text())
subjects = read('_data/lv-topics.json')['pages']
activities = read('_data/lv-activities.json')
data = read('assets/calendar-data.json')
holidays = {date.fromisoformat(r['date']) for r in data['holidays'] if r.get('dayOff')}
terms = [r for r in data['school'] if r.get('academicYear') == '2027-2028' and r.get('status') == 'verified']
assert len(terms) == 4
months = 'Janvāris Februāris Marts Aprīlis Maijs Jūnijs Jūlijs Augusts Septembris Oktobris Novembris Decembris'.split()
days = 'Pirmdiena Otrdiena Trešdiena Ceturtdiena Piektdiena Sestdiena Svētdiena'.split()
abbr = 'P O T C Pk S Sv'.split()
wine, ink, gray, light, cream, white = '#841E37', '#242531', '#555260', '#D4CECB', '#F8F3ED', '#FFFFFF'
accent, red, mist, pale = '#346759', '#F6E5E6', '#E2EDE7', '#F6F7F8'
catalog = {}
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def width(text, font, size):
    return fm.stringWidth(str(text), font, size)

class Sheet:
    def __init__(self, path, title, wide):
        self.size = landscape(A4) if wide else A4
        self.w, self.h = self.size
        self.m = 30
        self.r = self.w-self.m
        self.span = self.r-self.m
        self.pdf = canvas.Canvas(str(path),pagesize=self.size, invariant=1, pageCompression=1)
        self.pdf.setAuthor('Kalendārs365')
        self.pdf.setTitle(title)
        self.pdf.setSubject('Veidne drukāšanai A4 formātā')
    def text(self,x,y,txt,size=10,font='sans',color=ink,align='left',limit=None):
        s=str(txt)
        if limit:
            size=min(size, size*limit/max(.001,width(s,font,size)))
        assert size>=6.35,(txt,size,limit)
        length=width(s,font,size)
        left=x-length/2 if align=='center' else x-length if align=='right' else x
        assert left>12 and left+length<self.w-12 and 12<=y<=self.h-13,(txt,x,y,length)
        self.pdf.setFont(font,size)
        self.pdf.setFillColor(HexColor(color))
        self.pdf.drawString(left,self.h-y,s)
    def box(self,x,y,w,h,color,rad=0):
        self.pdf.setFillColor(HexColor(color))
        self.pdf.roundRect(x,self.h-y-h,w,h,rad,fill=1,stroke=0)
    def line(self,x,y,r,b,color=light,weight=.55):
        self.pdf.setStrokeColor(HexColor(color))
        self.pdf.setLineWidth(weight)
        self.pdf.line(x,self.h-y,r,self.h-b)
    def outline(self,x,y,w,h,color=gray):
        self.pdf.setLineWidth(.6)
        self.pdf.setStrokeColor(HexColor(color))
        self.pdf.rect(x,self.h-y-h,w,h,fill=0,stroke=1)
    def header(self,title,tag,sub):
        self.box(self.m,26,18,5,wine)
        self.box(self.m,33,18,5,wine)
        self.text(54,36,'Kalendārs365',11,'bold',wine)
        self.text(self.r,36,tag.upper(),9,'bold',wine,'right')
        self.line(self.m,46,self.r,46,wine,.85)
        self.text(self.m,78,title,23,'head',ink,limit=self.span)
        self.text(self.m,96,sub,9.7,'sans',gray,limit=self.span)
    def finish(self,note):
        self.line(self.m,self.h-40,self.r,self.h-40)
        self.text(self.m,self.h-24,note,8.2,'sans',gray,limit=self.span-102)
        self.text(self.r,self.h-24,'kalendars365.lv',9,'bold',wine,'right')
        self.pdf.showPage()
    def note(self,x,y,w,title,lines=2,gap=19):
        self.text(x,y,title,9,'bold',wine)
        for i in range(lines):
            self.line(x,y+(i+1)*gap,x+w,y+(i+1)*gap)
    def table(self,y,bottom,cols,proportions,rows,labels=None,head=23,shades=None,boxes=None,text_size=9):
        widths=[s*self.span/sum(proportions) for s in proportions]
        assert len(cols)==len(proportions)
        row=(bottom-y-head)/rows
        self.box(self.m,y,self.span,head,wine)
        x=self.m
        for name,w in zip(cols,widths):
            self.text(x+w/2,y+head*.5+3,name,9,'bold',white,'center',w-7)
            x+=w
        for i in range(rows):
            top=y+head+i*row
            if shades and i in shades:self.box(self.m,top,self.span,row,shades[i])
            for k,v in (labels or {}).get(i,{}).items():
                x=self.m+sum(widths[:k])
                self.text(x+6,top+row/2+3,v,text_size,'bold' if k==0 else 'sans',ink,limit=widths[k]-11)
            if boxes:
                for k in boxes:
                    self.outline(self.m+sum(widths[:k])+widths[k]/2-4,top+row/2-4,8,8)
            self.line(self.m,top+row,self.r,top+row)
        x=self.m
        for w in widths+[0]:
            self.line(x,y+head,x,bottom)
            x+=w
    def wrap(self,x,y,w,txt,size=11,step=15):
        lines=[]
        for word in txt.split():
            if lines and width(lines[-1]+' '+word,'sans',size)<=w:
                lines[-1]+=' '+word
            else:lines.append(word)
        for j,s in enumerate(lines):self.text(x,y+step*j,s,size,limit=w)
        return len(lines)

def annual(c,school=False):
    wide=c.w>c.h
    cols=4 if wide else 3
    pad=18 if wide else 12
    label='Mācību gads 2027 / 2028' if school else '2027. gada kalendārs'
    sub='No septembra līdz augustam. Iekrāsoti rudens, ziemas un pavasara brīvlaiki.' if school else 'Pirmdiena ir nedēļas pirmā diena. Nedēļas numurs redzams kreisajā malā.'
    c.header(label,'Skola' if school else 'Latvija',sub)
    bw=(c.span-pad*(cols-1))/cols
    rows=12//cols
    bh=(c.h-110-(131 if school else 67))/rows
    for i in range(12):
        idx=i+(8 if school else 0)
        y,m=2027+idx//12,idx%12+1
        left=c.m+(i%cols)*(bw+pad)
        top=110+bh*(i//cols)
        c.text(left,top+11,months[m-1],11.5,'bold',wine)
        if school:c.text(left+bw,top+11,str(y),8,'sans',gray,'right')
        c.line(left,top+16,left+bw,top+16)
        cw=bw/8
        dy=(bh-36)/6
        for j,label in enumerate(['Ned.']+abbr):
            c.text(left+(j+.5)*cw,top+27,label,7.8,'bold',gray if j<6 else wine,'center')
        for n,week in enumerate(calendar.Calendar().monthdatescalendar(y,m)):
            line=top+30+(n+.5)*dy+3
            c.text(left+.5*cw,line,week[0].isocalendar().week,7.9,'sans',gray,'center')
            for j,d in enumerate(week):
                if d.month!=m:continue
                x=left+(j+1.5)*cw
                if school and any(t['start']<=d.isoformat()<=t['end'] for t in terms if not t['start'].endswith('06-01')):
                    c.box(x-cw*.47,line-dy*.46-3,cw*.94,dy*.92,mist,2.5)
                if d in holidays:
                    c.pdf.setLineWidth(.64)
                    c.pdf.setStrokeColor(HexColor(wine))
                    c.pdf.circle(x,c.h-line+3,min(dy*.465,8.3))
                c.text(x,line,d.day,9 if wide else 9.8,'bold' if d in holidays else 'sans',wine if j>=5 or d in holidays else ink,'center')
    if school:
        y=c.h-120
        c.line(c.m,y,c.r,y,wine)
        c.text(c.m,y+15,'Mācību gada beigas',9.1,'bold',wine)
        c.text(c.m,y+31,'1.–8. un 10.–11. klasei 31. maijā, 9. klasei 9. jūnijā, 12. klasei 16. jūnijā.',10)
        c.note(c.m,y+50,c.span,'Pirmās klases papildu brīvlaiks un skolas piezīmes',1,18)
    else:
        c.text(c.m,c.h-52,'53. nedēļa janvārī noslēdz iepriekšējo ISO gadu.',8.8,'sans',gray)
    c.finish('Aplis ap datumu apzīmē Latvijas svētku dienu.  •  ISO nedēļas' if not school else 'Aplis ap datumu apzīmē svētku dienu.  •  IZM lēmums par 2027./2028. mācību gadu')

def timesheet(c,m):
    dates=[date(2027,m,d) for d in range(1,calendar.monthrange(2027,m)[1]+1)]
    c.header('Darba laika uzskaite',months[m-1]+' 2027','Darbinieks ______________________________________        Darba vieta _____________________________')
    labels={i:{0:f'{d.day:02d}. {abbr[d.weekday()]}'} for i,d in enumerate(dates)}
    shades={i:red if d in holidays else cream for i,d in enumerate(dates) if d.weekday()>=5 or d in holidays}
    c.table(114,c.h-126,['Diena','No','Līdz','Pauze, min','Stundas','Nakts, h','Virsst., h','Piezīmes'],[11,10,10,14,11,11,12,21],len(dates),labels,shades=shades)
    c.text(c.m,c.h-103,'Kopā stundas __________      Nakts darbs __________      Virsstundas __________',10.6,'bold',ink)
    c.note(c.m,c.h-79,c.span,'Prombūtne, darbs svētku dienās un precizējumi',1)
    c.finish('Personiskai uzskaitei. Tonētās rindas apzīmē nedēļas nogales un svētku dienas.')

def matrix(c,m,leave=False):
    ds=[date(2027,m,d) for d in range(1,calendar.monthrange(2027,m)[1]+1)]
    c.header('Atvaļinājumu grafiks' if leave else 'Paradumu kalendārs',months[m-1]+' 2027',
      'A – atvaļinājums     ·     N – cita prombūtne     ·     ? – plāns vēl jāsaskaņo' if leave else 'Atzīmē dienu, kad paveici iecerēto. Neplānotā dienā ievelc svītru.')
    namew=125
    cw=(c.span-namew-(0 if leave else 41))/len(ds)
    rows=8 if leave else 10
    top=125;rh=32 if leave else 28;bottom=top+34+rows*rh
    c.box(c.m,top,c.span,34,wine)
    c.text(c.m+9,top+21,'Vārds' if leave else 'Paradums',10,'bold',white)
    for i,d in enumerate(ds):
        x=c.m+namew+cw*i
        if d.weekday()>=5 or d in holidays:
            c.box(x,top+34,cw,rows*rh,red if d in holidays else cream)
        c.text(x+cw/2,top+12,abbr[d.weekday()],8,'sans',white,'center')
        c.text(x+cw/2,top+26,d.day,10,'bold',white,'center')
        c.line(x,top+34,x,bottom)
    if not leave:
        c.text(c.r-20,top+21,'Kopā',8,'bold',white,'center')
        c.line(c.r-41,top+34,c.r-41,bottom)
    c.outline(c.m,top+34,c.span,rows*rh,light)
    for k in range(rows):c.line(c.m,top+34+rh*k,c.r,top+34+rh*k)
    c.note(c.m,bottom+25,c.span*.48,'Aizvietošana' if leave else 'Kas izdevās?',3,19)
    c.note(c.m+c.span*.52,bottom+25,c.span*.48,'Saskaņošanas datums un piezīmes' if leave else 'Ko mainīšu nākamajā mēnesī?',3,19)
    c.finish('Tonētās ailes apzīmē nedēļas nogales un svētku dienas.' if leave else 'Mēneša beigās saskaiti paveikto katrā rindā.')

def planner(c,k):
    labels=lambda names:{i:{0:s} for i,s in enumerate(names)}
    if k=='ab':
        c.header('Stundu saraksts','A un B nedēļa','Klase _________________________          Vārds __________________________________')
        for idx,letter in enumerate('AB'):
            y=120+idx*217
            c.text(c.m,y,letter+' nedēļa',12,'bold',wine)
            c.text(c.r,y,'Pirmdienas datums ____________________',9,'sans',gray,'right')
            c.table(y+8,y+206,['Stunda','Laiks']+days[:5],[8,14,16,16,16,16,16],8,labels([str(j)+'.' for j in range(1,9)]))
        c.finish('Nedēļu secību un izmaiņas pēc brīvlaika pārbaudi skolā.')
    elif k=='meals':
        c.header('Ēdienkarte nedēļai','Mājām','No _____________________ līdz _____________________            Cilvēku skaits __________')
        c.table(115,403,['Diena','Brokastis','Pusdienas','Vakariņas','Līdzi ņemšanai'],[14,21,22,22,21],7,labels(days),shades={5:cream,6:cream},text_size=10)
        for i,t in enumerate(['Dārzeņi un augļi','Pamatprodukti','Nedēļas vidū jānopērk']):
            c.note(c.m+i*c.span/3,431,c.span/3-16,t,5,20)
        c.finish('Atzīmē produktus, kas mājās jau ir, un papildini sarakstu tikai ar vajadzīgo.')
    elif k=='chores':
        c.header('Mājas uzkopšanas grafiks','Nedēļas plāns','No _____________________ līdz _____________________')
        c.table(118,437,['Telpa un uzdevums','Atbildīgais']+days,[24,13]+[9]*7,11,head=24)
        c.note(c.m,464,c.span,'Retāk veicamie darbi un nākamais datums',3,21)
        c.finish('Atzīmē, kurā dienā uzdevums jāpaveic. Mainoties atbildīgajam, ieraksti iniciāļus.')
    elif k=='garden':
        c.header('Dārza dienasgrāmata','Sēja un raža','Sezona ________________        Vieta __________________________        Dobe vai siltumnīca ______________________')
        c.table(116,434,['Šķirne un marķējums','Sēja','Pirmie asni','Izstādīšana','Vieta','Raža','Novērojumi'],[22,10,11,13,13,12,19],10)
        c.note(c.m,461,c.span*.48,'Augsne, laistīšana un laikapstākļi',3,22)
        c.note(c.m+c.span*.52,461,c.span*.48,'Ko nākamreiz sēšu citādi?',3,22)
        c.finish('Katram sējumam izmanto savu marķējumu, arī tad, ja šķirne atkārtojas.')
    elif k=='books':
        c.header('Lasīšanas dienasgrāmata','Mana grāmata','Nosaukums _________________________________________      Autors ________________________')
        c.table(120,396,['Datums','Lappuses','Kas notika šodien izlasītajā?','Jauns vārds'],[16,15,47,22],7)
        c.note(c.m,426,c.span,'Mans mīļākais varonis un viņa izvēle',3,22)
        c.text(c.m,524,'Uzzīmē vienu ainu',9,'bold',wine)
        c.outline(c.m,537,c.span*.47,141,light)
        c.note(c.m+c.span*.51,524,c.span*.49,'Ko gribētu pajautāt autoram?',7,22)
        c.note(c.m,707,c.span,'Kam es ieteiktu šo grāmatu?',3,23)
        c.finish('Mans vērtējums  _____  /  5      ·      Pabeigšanas datums __________________')
    elif k=='homework':
        c.header('Mājasdarbu plānotājs','Skolai','Nedēļa _________________________        Vārds _________________________________')
        c.table(118,628,['Jānodod','Priekšmets','Uzdevums un lappuse','Kad darīšu?','Gatavs'],[15,20,36,19,10],14,boxes=[4])
        c.note(c.m,657,c.span*.46,'Kas jāieliek somā?',5,21)
        c.note(c.m+c.span*.53,657,c.span*.47,'Kas jāpajautā skolotājam?',5,21)
        c.finish('Pārbaudi arī elektroniski iesniedzamos uzdevumus.')
    elif k=='budget':
        c.header('Ģimenes budžets','Mēneša plāns','Mēnesis _________________________       Visas summas eiro')
        ls=['Ienākumi kopā','Alga uz rokas','Citi ienākumi','Izdevumi kopā','Mājoklis','Komunālie maksājumi','Pārtika','Transports','Izglītība','Veselība','Atpūta','Citi izdevumi','','','Uzkrājumi','Atlikums']
        c.table(118,617,['Pozīcija','Plānots','Faktiski','Starpība','Piezīmes'],[28,15,15,15,27],len(ls),labels(ls),shades={0:mist,3:cream,14:cream,15:mist},text_size=9.7)
        c.note(c.m,648,c.span,'Neregulārie maksājumi un nākamā mēneša plāns',5,24)
        c.finish('Atlikums = ienākumi − izdevumi − uzkrājumi. Kopsummas nepieskaiti otrreiz.')
    elif k=='study':
        c.header('Studiju plānotājs','Semestra grafiks','Programma ________________________________          Semestris ______________________')
        c.table(118,418,['Kurss','Pārbaudījums','Konsultācija','Iesniegt līdz','Eksāmens','Telpa / saite'],[23,18,13,15,14,17],9)
        c.note(c.m,448,c.span*.48,'Grupas darbi un pienākumi',4,21)
        c.note(c.m+c.span*.52,448,c.span*.48,'Sesijas datumi un jautājumi',4,21)
        c.finish('Pārbaudi sava kursa paziņojumus un pasniedzēja norādīto iesniegšanas laiku.')
    else: raise ValueError(k)

def advent(c):
    task=activities['tasks']
    for page in range(2):
        c.header('Adventes uzdevumi bērniem',f'{1+12*page}.–{12+12*page}. decembris','Izgriez kartītes pa līnijām un ieliec katru savā aploksnē.')
        w=c.span/3;h=(c.h-169)/4
        for i in range(12):
            n=12*page+i
            x=c.m+w*(i%3);y=117+h*(i//3)
            c.outline(x,y,w,h,light)
            color=accent if i%2 else wine
            c.text(x+14,y+38,f'{n+1:02d}',22,'head',color)
            for j in range(3):
                t=x+w-24
                c.line(t-8+j*2,y+34-j*5,t,y+25-j*5,color,1)
                c.line(t+8-j*2,y+34-j*5,t,y+25-j*5,color,1)
            c.line(t,y+22,t,y+40,color,1)
            assert c.wrap(x+14,y+61,w-28,task[n],10.4,15)<=6
        c.finish('Kopā darāmais decembrī. Ārā ejiet kopā ar pieaugušo.')
def hockey(c):
    c.header('Latvijas izlases spēles','PČ hokejā 2027','A grupa  ·  SAP Arena, Manheima  ·  Maijs')
    c.box(c.m,117,c.span,28,wine)
    for x,t in [(12,'Maijs'),(105,'Pretinieks'),(247,'Latvijā'),(314,'Manheimā'),(407,'Latvija : pretinieks')]:c.text(c.m+x,135,t,9.1,'bold',white)
    for i,(d,_,name,venue,src,clock,iso) in enumerate(activities['events']['hockey']):
        dt=date.fromisoformat(d)
        y=145+75*i
        if not i%2:c.box(c.m,y,c.span,75,cream)
        c.text(c.m+12,y+32,dt.day,17,'bold',wine)
        c.text(c.m+12,y+51,days[dt.weekday()],9,'sans',gray)
        c.text(c.m+105,y+33,name.split(' – ')[1],13,'bold')
        c.text(c.m+105,y+51,iso,9,'sans',gray)
        c.text(c.m+247,y+41,clock,13,'bold',wine)
        c.text(c.m+314,y+41,f'{int(clock[:2])-1:02d}:{clock[3:]}',12)
        c.outline(c.m+406,y+19,41,37,gray)
        c.outline(c.m+472,y+19,41,37,gray)
        c.text(c.m+459,y+41,':',13,'bold',ink,'center')
    c.note(c.m,702,c.span,'Piezīmes un nākamās spēles',3,22)
    c.finish('Avoti: IIHF un Latvijas Hokeja federācija. Pirms spēles pārbaudi sākuma laiku.')

def save(k,slug,label,wide,build):
    folder=OUT/k
    folder.mkdir(parents=True,exist_ok=True)
    stem=folder/slug; pdf=stem.with_suffix('.pdf')
    c=Sheet(pdf,subjects[k]['title']+' · '+label,wide)
    build(c)
    count=c.pdf.getPageNumber()-1
    assert count>0
    c.pdf.save()
    with tempfile.TemporaryDirectory() as temp:
        prefix=Path(temp)/'paper'
        subprocess.run(['pdftoppm','-scale-to','1440','-png',str(pdf),str(prefix)],check=True)
        images=[]
        for i,p in enumerate(sorted(Path(temp).glob('paper-*.png')),1):
            with Image.open(p) as im:
                im.load()
                target=folder/(slug+('-'+str(i) if i>1 else '')+'.webp')
                im.save(target,'WEBP',lossless=True,method=5)
                images.append(dict(src='/'+str(target.relative_to(ROOT)),width=im.width,height=im.height,sha256=digest(target)))
    assert len(images)==count
    catalog.setdefault(k,[]).append(dict(label=label,pdf='/'+str(pdf.relative_to(ROOT)),pages=count,width=round(c.w,2),height=round(c.h,2),bytes=pdf.stat().st_size,sha256=digest(pdf),images=images))
if __name__=='__main__':
    for k in [k for k,t in subjects.items() if t['kind']=='print']+['hockey']:
        if k=='annual':
            for wide in (False,True):save(k,'kalendars-2027-'+('h' if wide else 'v'),'Horizontāli' if wide else 'Vertikāli',wide,annual)
        elif k in ['timesheet','habits','leave']:
            for m in range(1,13):
                save(k,f'{subjects[k]["url"].strip("/").split("/")[-1]}-2027-{m:02d}',months[m-1],k!='timesheet',
                     lambda c:timesheet(c,m) if k=='timesheet' else matrix(c,m,k=='leave'))
        else:
            layout={'advent':advent,'school':lambda c:annual(c,True),'hockey':hockey}.get(k,lambda c:planner(c,k))
            save(k,(subjects[k]['url'].strip('/').replace('/','-') if k in ('ab','advent','hockey') else subjects[k]['url'].strip('/').split('/')[-1]),'A4',k not in ('books','homework','budget','advent','hockey','school'),layout)
        print(k,len(catalog[k]),flush=True)
    (OUT/'manifest.json').write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+'\n')
