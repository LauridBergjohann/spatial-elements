"""Run after workstation-plates.mjs, from the repository root."""
import json
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from fontTools.ttLib import TTFont as VariableFont
from fontTools.varLib.instancer import instantiateVariableFont
from pypdf import PdfReader

plates = Path("tmp/pdfs/workstation")
site = Path("apps/website")
out = Path("output/pdf/item-workstation.pdf")
out.parent.mkdir(exist_ok=True, parents=True)
steps = json.loads((site / "src/lib/showcase/workstation-instructions.json").read_text(encoding="utf-8"))
locations = json.loads((plates / "locations.json").read_text())
for name, weight in [("Text", 430), ("Bold", 715)]:
    font = VariableFont(site / "static/fonts/inter/InterVariable.woff2")
    font.flavor = None
    instantiateVariableFont(font, {"wght":weight, "opsz":14}, inplace=True)
    # ReportLab de-duplicates fonts by their internal PostScript name.
    for record in font["name"].names:
        if record.nameID == 6:
            record.string = ("Inter-" + name).encode(record.getEncoding())
    font.save(plates / (name + ".ttf"))
    pdfmetrics.registerFont(TTFont(name, str(plates / (name + ".ttf"))))

# Position, quantity and article IDs follow the project bill of materials, pp. 6-7.
parts = """1|Work Bench 2 E, 1,500 × 750, beech top|Assembly|1
2v|Board trim, horizontal|Set|1
3v|Board trim, vertical|Set|1
4|Tray H60, supplied assembled|Assembly|1
5v|Board trim, vertical|Set|1
6v|Board trim, horizontal|Set|1
7|Profile 8, 40 × 40 light, 485 long|026.33|1
8|Profile 8, 40 × 40 light, 800 long|026.33|1
9|Bin rail 8, 80 × 40, 1,370 long|643.38|1
10|Grooved panel 8, 854 × 400 × 14|678.02|2
11|Information board, 478 × 393 × 2|636.04|1
12|End cap 8, 40 × 40|026.01|1
13|Tool rack 8, ten slots|474.50|1
14|Drawer unit S2 H283|603.18|1
15|Angle lock 8, 80 × 40|615.59|2
16|Cover for automatic fastener 8|616.31|6
17|Carabiner 80 D8|619.70|1
18|Beaker ring 8, Ø 80|624.32|1
19|Spring balancer, 0.4 to 1 kg|631.84|1
20|Cup holder 8, grey|634.78|1
21|Drawer adapter for 750-deep table|636.56|1
22|Bin rail mounting kit, 80 × 40|643.40|1
23|Tool beaker, Ø 80|646.02|1
24|Curved hook 8, R30|654.32|2
25|Storage system 8, 120 × 60, 600 long|658.58|1
26|Parts bin, 105 × 130, grey|664.35|2
27|Parts bin, 105 × 130, red|669.40|1
28|Parts bin, 105 × 130, yellow|669.41|2
29|Parts bin, 105 × 130, green|669.42|1
30|Parts bin, 105 × 130, blue|669.43|1
31|Height-adjustable monitor arm, five joints|678.77|1
32|Handle Pi 160 M8 PA|679.12|2
33|Single hook 8, 40 × 20|683.53|2
34|Pliers holder 8, 60 × 30, grey|683.93|1
35|Pliers holder 8, 60 × 30, black|683.94|2
36|Double hook 8, 80 × 20|684.12|1
37|Screwdriver holder 8, Ø 12.5 to 25|684.41|3
38|Pen holder 8|684.42|1
39|Bit holder 8|684.43|2
40|Spanner holder 8|684.55|6
41|Grooved panel connector 8|685.04|4
42|Magnetic holder 8 Nd, grey|687.14|1
43|Magnetic holder 8 Nd, black|687.15|2
44|Panel mounting kit 8|687.16|6
45|Pivoting tool panel 8, 370 light|690.21|1
46|T-slot nut 8, M8|026.18|4
47|Automatic fastener 8|388.08|6
48|Socket head screw, DIN 912 M8 × 16|647.64|4
49|ESD check for accessories (service)|738.80|1""".splitlines()

# Locate small fittings relative to their neighbours, even in a tight crop.
notes = """First fixing|44|Start on the inside face of the right post.
Lower panel|8, 10|The 800 mm centre post forms the left edge of the panel.
Panel joint|44|Place one kit on each side of the joint.
Upper panel|10, 41|Align the grooves with the lower panel. The two panels form an 800 mm stack.
Inclined tray|4, 15|The two locks sit at opposite ends of the tray.
Storage shelf|25|The 600 mm shelf sits below the left bay.
Bin rail|9, 22|The rail spans both bays, just above the worktop.
Yellow pair|28|Start at the left end of the bin row.
Green bin|29|This is the third bin from the left.
Red bin|27|Leave one bin space between green and red.
Grey pair|26|One fits in the gap. The other finishes the row on the right.
Blue bin|30|It sits on the lower panel, above the two yellow bins.
Rear fixings|44|Rear view. With the three front fixings, this accounts for all six kits.
Information board|2v, 3v, 5v, 6v, 7, 11, 16, 47|Return to the front. The shorter profile forms the lower edge of the board.
Curved hook|24|Use one here. Keep the second hook for the swing panel.
Single hooks|33|Both hooks sit to the right of the curved hook.
Tool rack|13|The ten openings face up near the seam between the panels.
Grey holder|34|Locate the grey pliers holder at the right of the group.
Black holders|35|Both black holders sit to the left of the grey one.
Pen and double hook|36, 38|The pen holder sits to the left of the wider hook.
Bit holders|39|Each holder aligns with the fitting below it.
Grey magnet|42|Look below the top row of hooks on the left.
Black magnets|43|Use the same groove for both magnets.
Screwdriver row|37|Continue to the right of the two black magnets.
Swing panel|45|The hinge sits on the outside of the right post.
Drawer unit|14, 21|View from below. The drawer fronts face the operator.
Monitor arm|31|The arm extends forward beside the inclined tray.
Spanner row|40|Start beside the bit holders. All six share one groove.
Outer hook|24|Move to the smaller panel beyond the right post.
Cup holder|20|Find the lower groove on the right of the swing panel.
Beaker ring|18|The open ring sits left of the cup holder.
Spring balancer|17, 19|The carabiner connects the balancer to the rail carriage.
Tool beaker|23|The lip rests on the ring fitted in step 31.
Panel handles|32, 46, 48|The two handles use four M8 nuts and four M8 × 16 screws in total.
Centre cap|12|Underside detail. The worktop and bins are hidden to expose the end of the post.""".splitlines()
assert len(notes) == len(steps) == len(locations) == 35 and len(parts) == 49
W,H=A4
c=canvas.Canvas(str(out),pagesize=A4,invariant=1,pageCompression=1)
c.setTitle("Ergonomic workstation | Illustrated assembly guide")
c.setAuthor("Spatial Elements")
c.setSubject("35 model steps for the item Work Bench 2 E • C0101-441DCJ147")
dark,green,body,muted,rule,pale,white="#102b30","#007861","#263d40","#4d6466","#d6e1de","#f0f6f4","#ffffff"
def rect(x,y,w,h,fill):
    c.setFillColor(HexColor(fill))
    c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def text(x,y,value,size=10,color=dark,font="Text",right=False):
    c.setFont(font,size)
    c.setFillColor(HexColor(color))
    assert pdfmetrics.stringWidth(value,font,size) <= (x if right else W-x),value
    (c.drawRightString if right else c.drawString)(x,H-y,value)
def para(x,y,value,width,size=11,leading=16,color=body,font="Text"):
    for line in simpleSplit(value,font,size,width):
        text(x,y,line,size,color,font)
        y+=leading
    return y
def art(name,x,y,width,height):
    c.drawImage(str(plates/(name+".png")),x,H-y-height,width,height,mask="auto",preserveAspectRatio=True)
def start(chapter,title,heading=True):
    n=c.getPageNumber()
    c.bookmarkPage(str(n))
    c.addOutlineEntry(title,str(n))
    if n==1: rect(0,0,W,H,pale)
    art("logo",37,25,24,23)
    text(68,41,"Spatial Elements",12,dark,"Bold")
    text(W-38,40,chapter.upper(),8,green,"Bold",True)
    rect(38,61,W-76,1,rule)
    if heading: text(38,104,title,24,dark,"Bold")
    rect(38,788,W-76,1,rule)
    text(38,808,"Ergonomic workstation     /     C0101-441DCJ147",8,muted)
    text(W-38,808,f"{n:02}    /    24",9,dark,"Bold",True)

start("Assembly guide    /    2 E","Ergonomic workstation",False)
text(37,131,"Ergonomic workstation",37,dark,"Bold")
text(39,162,"35 illustrated steps for the item Work Bench 2 E",15,green)
art("view3",40,190,514,498)
rect(38,712,519,54,dark)
for x,a,b in [(54,"02","Dimensions"),(188,"03","Parts list"),(313,"05","Overview"),(437,"07","Assembly")]:
    text(x,744,a,11,"#55e3bd","Bold")
    text(x+24,744,b,10,white,"Bold")
    c.linkRect("",str(int(a)),(x,H-755,x+108,H-725),relative=0,thickness=0)
c.showPage()
start("Reference    /    Millimetres","Dimensions")
text(39,129,"The example includes a display on the left and a swing panel on the right.",11,body)
art("view1",65,143,465,355)
art("view2",88,532,419,225)
text(38,164,"FRONT",8,green,"Bold")
text(38,542,"PLAN",8,green,"Bold")
rect(38,514,518,1,rule)
text(38,774,"Height shown at a 930 mm work surface. Drawings are for reference only.",9,muted)
c.showPage()
for i,items in enumerate((parts[:24],parts[24:])):
    start("Reference    /    Parts list",["Bench and supports","Accessories and fixings"][i])
    text(38,129,"Position numbers match the item project list. All dimensions are in millimetres.",10,body)
    rect(38,149,519,24,dark)
    for x,label in [(47,"POS."),(95,"COMPONENT"),(394,"ITEM NO."),(518,"QTY.")]:
        text(x,165,label,8,white,"Bold")
    for j,row in enumerate(items):
        pos,label,article,qty=row.split("|")
        y=173+j*22.4
        if j%2==0: rect(38,y,519,22.4,pale)
        text(47,y+15,pos,9,green,"Bold")
        assert pdfmetrics.stringWidth(label,"Text",9.6)<292
        text(95,y+15,label,9.6)
        text(394,y+15,("0.0." if "." in article else "")+article,9,muted)
        text(534,y+15,qty,9,dark,"Bold",True)
    para(38,754,["Positions 2v to 6v include four trim sets for the information board. The horizontal sets have 452.5 mm aluminium strips and the vertical sets have 399.5 mm strips.","The display shown on the monitor arm is optional. Position 49 is a service in the original project list. It adds no physical part to the model."][i],496,9,13,muted)
    c.showPage()
start("Overview    /    Exploded view","Assembly groups")
text(38,129,"Groups are separated here to show how the accessories relate to the bench.",10,body)
art("groups",40,140,515,488)
for i,(label,span) in enumerate([("Panels and storage","01 - 06"),("Rail and bins","07 - 12"),("Rear and left bay","13 - 14"),("Tool holders","15 - 24"),("Larger assemblies","25 - 28"),("Finishing parts","29 - 35")]):
    x=39+(i//3)*267
    y=667+(i%3)*36
    rect(x,y-19,248,1,rule)
    text(x,y,span,10,green,"Bold")
    text(x+60,y,label,10,dark,"Bold")
c.showPage()
start("Overview    /    Before step 01","Start with the bench")
para(38,134,"The bench arrives assembled. Set the H60 tray aside for step 5. The model starts with the worktop, lifting frame, uprights and overhead rails in place.",500,11,16)
art("base",75,167,445,394)
rect(38,581,519,103,pale)
text(53,607,"Reading the drawings",13,dark,"Bold")
para(53,630,"Green highlights the parts added in each step, including fittings behind a surface. The small front view marks the work area. Position numbers lead back to the parts list on pages 3 and 4.",474,10.5,15)
para(38,714,"This guide follows the interactive model. It groups captive fittings with their assemblies. For physical installation, electrical connections and safety requirements, follow the current manufacturer instructions for your configuration.",508,10,15,muted)
c.showPage()

def locator(x,y,index):
    # Front elevation normalised to the same one-metre frame as the mesh.
    px,py,_=locations[index]
    for a,b,w,h in [(-.405,.098,.663,.018),(-.39,.116,.017,.375),(.232,.116,.017,.375),
                    (-.4,.48,.65,.012),(-.4,.47,.074,.012),(.19,.47,.074,.012),
                    (-.4,-.385,.016,.49),(.235,-.385,.016,.49),(-.4,-.385,.65,.017),
                    (-.15,-.36,.37,.343),(-.393,-.36,.22,.17),(.26,-.195,.221,.18),(-.497,-.302,.18,.112)]:
        rect(x+(a+.5)*80,y+(b+.5)*80,w*80,h*80,"#adbfbd")
    c.setFillColor(HexColor(green))
    c.setStrokeColor(HexColor(white))
    c.setLineWidth(1)
    c.circle(x+(.5+px)*80,H-y-(.5-py)*80,4.4,stroke=1,fill=1)

for j in range(18):
    first=1+j*2
    start("Assembly    /    35 steps","Steps %02d and %02d"%(first,first+1) if first<35 else "Step 35 and final view",False)
    for i in [first,first+1]:
        y=86+(i-first)*360
        if i!=first: rect(38,y-24,519,1,rule)
        if i==36:
            art("view3",38,y,291,296)
            text(352,y+32,"Completed model",17,dark,"Bold")
            para(352,y+61,"Open the build in 3D. Choose a part in the finished model to return to the step that added it.",205,10.5,15)
            text(352,y+148,"Explore in 3D  >",11,green,"Bold")
            c.linkURL("https://spatial-elements.bergjohann.com/showcase/industrial/item-workstation/#assembly-instructions",(352,H-y-156,525,H-y-131),relative=0)
            para(352,y+192,"Drawings by Spatial Elements from the CAD and project documentation supplied by item Industrietechnik GmbH, C0101-441DCJ147.",196,9,13,muted)
            continue
        label,pos,hint=notes[i-1].split("|")
        rect(38,y,291,297,pale)
        art("step"+str(i),38,y+43,291,210)
        text(49,y+23,"DETAIL    /    "+{13:"REAR",26:"BELOW",27:"LEFT",35:"BELOW"}.get(i,"FRONT"),8,green,"Bold")
        text(352,y+23,"STEP   %02d"%i,10,green,"Bold")
        end=para(352,y+54,label,202,16.5,20,dark,"Bold")
        end=para(352,end+5,steps[i-1],199,11.2,15.7)
        end=para(352,end+6,hint,199,9.6,13.4,muted)
        assert end<y+225,(i,end-y)
        locator(349,y+218,i-1)
        text(447,y+242,"PART POS.",8,green,"Bold")
        para(447,y+259,pos,106,10,14,dark,"Bold")
    c.showPage()
c.save()
pdf=PdfReader(out)
assert len(pdf.pages)==24
for i in range(35):
    assert f"STEP   {i+1:02d}" in pdf.pages[6+i//2].extract_text()
print(out, len(pdf.pages), "pages")
