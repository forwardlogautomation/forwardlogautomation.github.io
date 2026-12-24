import os; REPO=os.environ.get('REPO') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))
# joins the parts and lays the music under them
import subprocess,json,os,sys; import soundfile as sf; from music import track,SR
OUT=REPO+'/videos/'
F={'wheel-sorter':['wheel','end'],'automatic-putwall':['putwall','end'],'t-sort-3d-sorter':['tsort','end'],'airrob':['airrob','end'],'all-systems':['intro','wheel','putwall','tsort','airrob','end']}
dur=lambda p:float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p]))
for name,parts in F.items():
    if len(sys.argv)>1 and name not in sys.argv[1:]: continue
    open('seg/l.txt','w').write(''.join(f"file '{p}.mp4'\n" for p in parts)); subprocess.check_call(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','seg/l.txt','-c','copy','seg/j.mp4'])
    d=dur('seg/j.mp4'); sf.write('seg/m.wav',track(d).T,SR)
    subprocess.check_call(['ffmpeg','-v','error','-y','-i','seg/j.mp4','-i','seg/m.wav','-map','0:v','-map','1:a','-c:v','copy','-af','loudnorm=I=-23:TP=-3:LRA=7','-ar','48000','-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart','-metadata','title=Forwardlog Automation - '+name.replace('-',' '),OUT+name+'.mp4'])
    print(name,round(d,1),'s',round(os.path.getsize(OUT+name+'.mp4')/1e6,1),'MB',flush=True)
