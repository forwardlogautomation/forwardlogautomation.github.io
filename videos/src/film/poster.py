# cover pictures: plain frames without titles (the page writes the name below); all-systems shows the four systems
import os; from PIL import Image
O=(os.environ.get('REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..')))+'/videos/'
S={'wheel-sorter':'w1/0084','automatic-putwall':'p1/0060','t-sort-3d-sorter':'t1/0070','airrob':'a4/0045'}
all4=Image.new('RGB',(1280,720),'white')
for i,(n,f) in enumerate(S.items()):
    im=Image.open(f'fr24/{f}.jpg'); im.resize((1280,720),Image.LANCZOS).save(O+n+'.jpg',quality=84,optimize=True,progressive=True)
    all4.paste(im.resize((637,358),Image.LANCZOS),((i%2)*643,(i//2)*362))
all4.save(O+'all-systems.jpg',quality=84,optimize=True,progressive=True)
