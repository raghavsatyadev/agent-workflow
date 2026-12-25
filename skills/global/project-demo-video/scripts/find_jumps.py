"""Find one-frame flickers: a frame region that differs from both neighbours while the neighbours agree, or a lone step."""
import subprocess,sys,numpy as np
f,W,H=sys.argv[1],480,300
raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H},format=gray','-f','rawvideo','-'],capture_output=True).stdout
a=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.int16)
d=np.abs(np.diff(a,axis=0)).reshape(len(a)-1,20,15,20,24).mean((2,4)).reshape(len(a)-1,-1)  # 15px x 24px blocks
hits=[]
for i in range(3,len(d)-3):
    nb=np.maximum(d[i-3:i-0].max(0),d[i+1:i+4].max(0))
    ex=d[i]-2.2*nb
    k=(ex>1.2).sum()
    if k>=3: hits.append((i+1)/60); print(f'{(i+1)/60:6.2f}s blocks={k} max={ex.max():.1f}')
print(len(hits),'jumps in',f)
