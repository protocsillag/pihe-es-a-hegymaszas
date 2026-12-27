import sherpa_onnx as s, numpy as np, os
R=os.path.expanduser('~/tts/')
def sup(th=2):
    d=R+'st/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
    c=s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(duration_predictor=d+'duration_predictor.int8.onnx',text_encoder=d+'text_encoder.int8.onnx',vector_estimator=d+'vector_estimator.int8.onnx',vocoder=d+'vocoder.int8.onnx',tts_json=d+'tts.json',unicode_indexer=d+'unicode_indexer.bin',voice_style=d+'voice.bin'),num_threads=th))
    return s.OfflineTts(c)
def sgen(t,text,lang,sid,speed=1.0,steps=12):
    g=s.GenerationConfig(); g.sid=sid; g.speed=speed; g.num_steps=steps; g.extra={'lang':lang}
    a=t.generate(text,g); return np.array(a.samples,dtype=np.float32),a.sample_rate
def piper(n,th=2):
    d=R+f'x/vits-piper-hu_HU-{n}-medium/'
    return s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(vits=s.OfflineTtsVitsModelConfig(model=d+f'hu_HU-{n}-medium.onnx',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data'),num_threads=th)))
def asr(lang,th=2):
    d=R+'wh/sherpa-onnx-whisper-small/'
    return s.OfflineRecognizer.from_whisper(encoder=d+'small-encoder.int8.onnx',decoder=d+'small-decoder.int8.onnx',tokens=d+'small-tokens.txt',language=lang,num_threads=th)
def hear(r,x,sr):
    st=r.create_stream(); st.accept_waveform(sr,np.concatenate([np.zeros(sr//4,np.float32),x,np.zeros(sr//2,np.float32)])); r.decode_stream(st); return st.result.text
def f0(x,sr):
    out=[]
    n=int(sr*.04)
    for i in range(0,len(x)-n*2,n):
        w=x[i:i+n]*np.hanning(n)
        if np.sqrt((w**2).mean())<.02: continue
        a=np.correlate(w,w,'full')[n-1:]; lo,hi=int(sr/420),int(sr/70); k=lo+a[lo:hi].argmax()
        if a[k]>.45*a[0]: out.append(sr/k)
    return np.percentile(out,[20,50,80]).round() if out else None
