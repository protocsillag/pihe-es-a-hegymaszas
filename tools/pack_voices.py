# joins the recorded lines into one mp3 per language and writes the index
import os,json,subprocess,concurrent.futures as cf
R=os.path.expanduser('~/tts/wav2/'); O=os.path.expanduser('~/game/voice/'); L=json.load(open(os.path.expanduser('~/tts/lines.json'))); idx={}
def enc(p): return subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar','44100','-b:a','80k','-write_xing','0','-id3v2_version','0','-map_metadata','-1','-f','mp3','-'],capture_output=True,check=True).stdout
for l in('hu','en'):
    ids=sorted(L); miss=[i for i in ids if not os.path.exists(R+l+'/'+i+'.wav')]; print(l,'missing',miss); ids=[i for i in ids if i not in miss]
    with cf.ThreadPoolExecutor(4) as ex: bs=list(ex.map(lambda i:enc(R+l+'/'+i+'.wav'),ids))
    o=0; d={}
    for i,b in zip(ids,bs): d[i]=[o,len(b)]; o+=len(b)
    open(O+l+'.mp3','wb').write(b''.join(bs)); idx[l]=d; print(l,o)
open(O+'index.js','w').write('/* line id: [byte offset, byte length] inside voice/<language>.mp3 */\nconst VOICES = '+json.dumps(idx,separators=(',',':')).replace('},"en"','},\n"en"')+';\n')
