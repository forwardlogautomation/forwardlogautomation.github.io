# draws one film (or 'intro' / 'end') and encodes it; same settings for every part, so the parts join without encoding again
import sys,base64,subprocess,os,time; from playwright.sync_api import sync_playwright
ids=sys.argv[1:]; os.makedirs('seg',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for k in ids:
        pg=b.new_page(viewport={'width':1920,'height':1080}); pg.on('pageerror',lambda e:print('ERR',e,flush=True)); pg.goto('http://localhost:8124/comp.html'); pg.wait_for_function('window.ready',timeout=60000)
        n=int(pg.evaluate('k=>total(k)',k)*.8); t0=time.time(); out=f'seg/{k}.tmp.mp4'
        ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','24','-i','-','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','24','-profile:v','high','-level','4.1','-g','48','-bf','2','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','24000',out],stdin=subprocess.PIPE)
        for f in range(n): ff.stdin.write(base64.b64decode(pg.evaluate('([k,f])=>render(k,f,.95)',[k,f*1.25]).split(',')[1]))
        ff.stdin.close(); assert ff.wait()==0; os.rename(out,f'seg/{k}.mp4'); print(k,n,'frames',round(time.time()-t0),'s',round(os.path.getsize(f'seg/{k}.mp4')/1e6,1),'MB',flush=True); pg.close()
    b.close()
