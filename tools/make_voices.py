# usage: make_voices.py <hu|en> <shard> <shards> [id ...]
# Speaks each line sentence by sentence, slowly, with a breath between sentences; keeps the clearest, liveliest of several takes.
import sys,json,subprocess,os,re,difflib,warnings
from lib import *
import soundfile as sf
lang,sh,ns=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); only=sys.argv[4:]
L=json.load(open(R+'lines.json')); out=R+f'wav2/{lang}/'; os.makedirs(out,exist_ok=True)
# speaker: voice, speed, pitch (kept close to 1: strong pitch shifting is what sounds robotic)
V={'nar':(0,.79,1.0),'pihe':(1,.80,1.05),'dot':(3,.76,1.06),'goat':(4,.80,1.0),'marmot':(1,.82,1.0),'panda':(3,.80,1.0),'yak':(4,.80,.95),'goose':(2,.82,1.0),'cub':(1,.80,1.08)}
t=sup(1); r=asr(lang,1)
def say(x): return x.replace('K2-t','ká kettőt').replace('K2','ká kettő').replace('8611','nyolcezer hatszáztizenegy') if lang=='hu' else x.replace('Pihe','Peehay').replace('K2','K two').replace('8611','eight thousand six hundred and eleven')
n=lambda x:re.sub(r'\W+','',x.lower())
def chunks(x):
    o=[]
    for p in re.findall(r'[^.!?:]+[.!?:]+["”]?\s*|[^.!?:]+$',x):
        p=p.strip()
        if o and (len(o[-1])<16 or len(p)<16) and len(o[-1])+len(p)<60: o[-1]+=' '+p
        else: o.append(p)
    return o
def trim(a,sr):
    ix=np.where(np.abs(a)>.012)[0]; a=a[max(0,ix[0]-int(.03*sr)):ix[-1]+int(.09*sr)].copy(); k=int(.02*sr); a[:k]*=np.linspace(0,1,k); a[-k*2:]*=np.linspace(1,0,k*2); return a
def tight(a,sr):
    # shortens the silences inside a take: up to .12 s stays, longer ones shrink, none is longer than .3 s
    h=int(.01*sr); q=np.array([np.sqrt((a[i:i+h]**2).mean())<.018 for i in range(0,len(a)-h,h)]+[False]); o=[]; pos=0; s0=None; f=int(.008*sr)
    for i,b in enumerate(q):
        if b and s0 is None: s0=i
        if not b and s0 is not None:
            d=(i-s0)*.01
            if d>.13 and s0>0:
                keep=int(min(.30,.12+(d-.12)*.4)*sr); l=a[pos:s0*h+keep//2].copy(); m=i*h-(keep-keep//2); l[-f:]*=np.linspace(1,0,f); a=a.copy(); a[m:m+f]*=np.linspace(0,1,f); o.append(l); pos=m
            s0=None
    return np.concatenate(o+[a[pos:]])
def rest(a,sr):
    h=int(.01*sr); return np.mean([np.sqrt((a[i:i+h]**2).mean())<.018 for i in range(0,len(a)-h,h)])
def live(a,sr):
    f=f0(a,sr); return 0 if f is None else 12*np.log2(f[2]/f[0])
if __name__=='__main__':
    for i,(id,(sp,hu,en)) in enumerate(sorted(L.items())):
        if (only and id not in only) or (not only and (i%ns!=sh or os.path.exists(out+id+'.wav'))): continue
        sid,speed,pit=V[sp]; speed*=float(os.environ.get('SLOW',1));   # SLOW=.87 for a short line that comes out hurried
        x=say(hu if lang=='hu' else en); num=id[1:] if re.fullmatch(r'n\d+',id) else None; parts=[]; heard=[]; sr=44100
        for c in ([x] if lang=='hu' else chunks(x)):   # Hungarian flows better when the whole line is spoken in one go
            c0=[]
            if lang=='hu':   # rank the takes first (few silences, lively), then let the recogniser check them from the best down
                for rnd in range(3):
                    tk=[]
                    for k in range(3):
                        w,sr=sgen(t,c if k<2 else c.replace('!','.'),lang,sid,speed/pit,16)
                        if np.abs(w).max()>.03: w=trim(w,sr); z=tight(w,sr); tk.append((live(w,sr)-20*rest(w,sr)-6*max(0,len(c)/(len(z)/sr)*pit-13.5),z))   # not silent, not hurried
                    for m,w in sorted(tk,key=lambda q:-q[0]):
                        h=hear(r,w,sr); d=lambda z:n(z).replace('kákettő','k2').replace('nyolcezerhatszáztizenegy','8611')
                        c0.append((difflib.SequenceMatcher(None,d(c),d(h)).ratio(),m,h,w))
                        if c0[-1][0]>.93: break
                    if c0 and max(q[0] for q in c0)>(.93,.88,0)[rnd]: break
            for k in range(8 if lang=='en' else 0):
                a,sr=sgen(t,c if k%3<2 else c.replace('!','.'),lang,sid,speed/pit,16+4*(k%3)); 
                if np.abs(a).max()<.03: continue
                a=trim(a,sr); raw=rest(a,sr); a=tight(a,sr) if lang=='hu' else a; h=hear(r,a,sr); sc=difflib.SequenceMatcher(None,n(c),n(h)).ratio()
                if num and re.sub(r'\D','',h)==num: sc=1
                c0.append((sc,live(a,sr)-(20*raw if lang=='hu' else 0),h,a))
                if len(c0)>=2 and sum(q[0]>.93 for q in c0)>=(3 if lang=='hu' else 2) or k>=4 and max(q[0] for q in c0)>.88: break
            top=max(q[0] for q in c0); best=max((q for q in c0 if q[0]>=top-.03),key=lambda q:min(q[1],9)); parts.append(best[3]); heard.append((round(best[0],2),best[2]))
        a=parts[0]
        for p in parts[1:]: a=np.concatenate([a,np.zeros(int(.38*sr),np.float32),p])
        if pit!=1:
            sf.write(out+id+'.r.wav',a,sr); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',out+id+'.r.wav','-af',f'asetrate={int(sr*pit)},aresample={sr}',out+id+'.p.wav'],check=True); a,_=sf.read(out+id+'.p.wav',dtype='float32'); os.remove(out+id+'.r.wav'); os.remove(out+id+'.p.wav')
        v=a[np.abs(a)>.01]; a=a*(.11/np.sqrt((v**2).mean())); pk=np.abs(a).max()
        if pk>.95: a=np.where(np.abs(a)>.6,np.sign(a)*(.6+.35*np.tanh((np.abs(a)-.6)/.35)),a)
        sf.write(out+id+'.wav',a.astype(np.float32),sr)
        print(f'{min(q[0] for q in heard):.2f}\t{id}\t{len(x)/(len(a)/sr):.1f}cps\t{x}\t=>\t'+' | '.join(q[1] for q in heard),flush=True)
