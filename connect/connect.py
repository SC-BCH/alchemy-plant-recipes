import sys,os,re,winreg,secrets,threading,webbrowser,json,base64,struct,time
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from functools import lru_cache
from ctypes import windll
site=Path(__file__).resolve().parent/'site'
root=Path(os.environ['LOCALAPPDATA'])/'AlchemyFactory/Saved/SaveGames'
if not root.is_dir():root=Path.home()/'AppData/Local/AlchemyFactory/Saved/SaveGames'
token=secrets.token_urlsafe(24)
prefix='/'+token+'/'
def normal(p):
 return not (p.lstat().st_file_attributes&1024)
def worlds():
 result=[]
 if not root.is_dir():return result
 for d in root.iterdir():
  try:
   if not normal(d) or not d.is_dir():continue
   files=[]
   for f in d.glob('*.sav'):
    if normal(f) and f.is_file():
     s=f.stat()
     if s.st_size:files.append((s.st_mtime_ns,f.name,s.st_size))
   if files:
    tm,n,sz=max(files)
    result.append(dict(world=d.name,name=n,stamp=str(tm)+'-'+str(sz),size=sz,ms=tm//1000000))
  except OSError:pass
 for w in result:w['id']=worldid(w)
 return sorted(result,key=lambda w:w['ms'],reverse=True)
def steam():
 paths=set()
 for hive,key in [(winreg.HKEY_CURRENT_USER,r'Software\Valve\Steam'),(winreg.HKEY_LOCAL_MACHINE,r'SOFTWARE\WOW6432Node\Valve\Steam')]:
  try:
   with winreg.OpenKey(hive,key) as k:
    for value in ['SteamPath','InstallPath']:
     try:paths.add(Path(winreg.QueryValueEx(k,value)[0]))
     except OSError:pass
  except OSError:pass
 for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ':
  if windll.kernel32.GetDriveTypeW(c+':\\')==3:
   for part in ['Steam','SteamLibrary','Program Files (x86)/Steam','Program Files/Steam']:paths.add(Path(c+':/')/part)
 def local(p):return re.match(r'^[a-zA-Z]:$',p.drive) and p.is_absolute() and windll.kernel32.GetDriveTypeW(p.anchor)==3
 for p in paths.copy():
  if local(p):
   try:
    v=(p/'steamapps/libraryfolders.vdf').read_text('utf8')
    paths.update(Path(x.replace('\\\\','\\')) for x in re.findall(r'"path"\s+"([^"]+)"',v))
   except OSError:pass
 for p in paths:
  if not local(p):continue
  try:
   v=(p/'steamapps/appmanifest_3669570.acf').read_text('utf8')
   m=re.search(r'"installdir"\s+"([^"\\/:]+)"',v)
   if m and m[1] not in ('.','..'):
    a=p/'steamapps/common'/m[1]/'AlchemyFactory/Content/Paks/AlchemyFactory-Windows'
    if all(a.with_suffix(x).is_file() for x in ['.utoc','.ucas']):return a
  except OSError:pass
def art():
 a=steam()
 if not a:return None
 toc,cas=a.with_suffix('.utoc'),a.with_suffix('.ucas')
 if toc.stat().st_size>32000000:return None
 return bundle(toc,cas,toc.stat().st_mtime_ns,cas.stat().st_mtime_ns)
@lru_cache(maxsize=1)
def bundle(toc,cas,t1,t2):
 b=toc.read_bytes()
 def u(i):return struct.unpack_from('<I',b,i)[0]
 def big(i):return int.from_bytes(b[i:i+5],'big')
 if b[16]!=8 or b[80]&2 or u(32)!=12 or u(44)!=65536:return None
 cnt=u(24);blocks=u(20)+cnt*22+4*(u(84)+u(96))
 p=blocks+u(28)*12+u(36)*u(40)
 p+=4+u(p);p+=4+16*u(p);nf=u(p);entries=p+4;p+=4+12*nf;nn=u(p);p+=4
 if max(nf,nn)>300000:return None
 wanted=set(x.lower()+'.uasset' for x in re.findall(r'"(T_UI_\w+)"',(site/'factory.html').read_text('utf8')))
 ids=set()
 for i in range(nn):
  n=u(p);p+=4
  if not 0<n<=4096:return None
  if b[p:p+n-1].decode('utf8','replace').lower() in wanted:ids.add(i)
  p+=n
 parts={}
 enc=lambda data:base64.b64encode(data).decode()
 with cas.open('rb') as f:
  for i in range(nf):
   j=entries+i*12
   if u(j) not in ids or u(j+8)>=cnt:continue
   j=u(20)+cnt*12+10*u(j+8);o=big(j);size=big(j+5)
   if size<87520:continue
   for off in (list(range(o,o+size,65536))+[o+size-1] if size==262661 else (o,o+279,o+size-87520,o+size-21973)):
    if off//65536>=u(28):return None
    j=blocks+12*(off//65536);k=u(j)+(b[j+4]<<32);n=u(j+5)&0xffffff
    if not 0<n<=131072 or len(parts)>900:return None
    f.seek(k);parts[str(k)]=enc(f.read(n))
 if not parts:return None
 return (str(t1)+'-'+str(t2)+'\n'+json.dumps(dict(index=enc(b),parts=parts,size=cas.stat().st_size,count=len(ids)))).encode()
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def reply(self,data,mime='application/json',code=200):
  self.send_response(code)
  for k,v in [('Content-Type',mime),('Content-Length',str(len(data))),('Cache-Control','no-store'),('Referrer-Policy','no-referrer'),('X-Content-Type-Options','nosniff'),('Cross-Origin-Resource-Policy','same-origin'),('X-Frame-Options','DENY')]:self.send_header(k,v)
  self.end_headers();self.wfile.write(data)
 def do_GET(self):
  path=self.path.split('?')[0]
  if self.headers.get('Host')!=host or not path.startswith(prefix) or self.headers.get('Origin',origin)!=origin or self.headers.get('Sec-Fetch-Site','none') not in ('none','same-origin'):return self.reply(b'{}',code=403)
  k=path[len(prefix):]
  try:
   if k=='worlds':return self.reply(json.dumps(worlds()).encode())
   if k=='art':
    raw=art()
    return self.reply(raw or b'','application/octet-stream',200 if raw else 204)
   if k.startswith('save/'):
    w=next((w for w in worlds() if secrets.compare_digest(k[5:],worldid(w))),None)
    if not w or w['size']>250000000:return self.reply(b'{}',code=409)
    p=root/w['world']/w['name']
    if not normal(p.parent) or not normal(p) or not p.resolve().is_relative_to(root.resolve()):return self.reply(b'{}',code=403)
    data=p.read_bytes();s=p.stat()
    if len(data)!=w['size'] or str(s.st_mtime_ns)+'-'+str(s.st_size)!=w['stamp']:return self.reply(b'{}',code=409)
    return self.reply(data,'application/octet-stream')
   if k in assets:return self.reply((site/k).read_bytes(),assets[k])
   self.reply(b'{}',code=404)
  except (BrokenPipeError,ConnectionResetError):pass
  except Exception:self.reply(b'{}',code=503)
def worldid(w):return base64.urlsafe_b64encode((w['world']+'\n'+w['stamp']+'\n'+w['name']).encode()).decode().rstrip('=')
assets={p.name:{'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json'}[p.suffix] for p in site.iterdir() if p.suffix in ['.html','.css','.js','.json']}
def main():
 global host,origin
 import tkinter as tk
 from tkinter import ttk
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
 host='127.0.0.1:'+str(server.server_port);origin='http://'+host
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url=origin+prefix+'factory.html'
 if '--test' in sys.argv and sys.stdin is not None:
  print(url,flush=True);sys.stdin.readline();return
 win=tk.Tk();win.title('BCH Connect   |   Alchemy Factory');win.geometry('530x322');win.configure(bg='#ede0bf')
 style=ttk.Style(win)
 style.theme_use('clam')
 style.configure('TButton',background='#3a5881',foreground='#fff0b3',padding=(14,6),font=('Yu Gothic UI',10,'bold'))
 style.map('TButton',background=[('active','#634024')])
 state=Path(os.environ['LOCALAPPDATA'])/'BCH-Connect'/'language.txt'
 try:lang=state.read_text('ascii').strip()
 except OSError:lang='ja'
 def change():
  nonlocal lang
  lang='en' if lang=='ja' else 'ja'
  try:
   state.parent.mkdir(exist_ok=True)
   state.write_text(lang,encoding='ascii')
  except OSError:pass
  update()
 def openapp():
  webbrowser.open(url+'?desktopLang='+lang+'#hub')
 switch=ttk.Button(win,command=change);switch.pack(anchor='e',padx=12,pady=5)
 title=tk.Label(win,bg='#ede0bf',fg='#74441e',font=('Yu Gothic UI',17,'bold'));title.pack(pady=5)
 info=tk.Label(win,bg='#ede0bf',fg='#263852');info.pack()
 openbutton=ttk.Button(win,command=openapp);openbutton.pack(pady=12)
 folder=ttk.Button(win,command=lambda:os.startfile(str(Path(os.environ['APPDATA'])/'Microsoft/Windows/Start Menu/Programs/Startup')));folder.pack()
 hint=tk.Label(win,bg='#ede0bf',fg='#263852');hint.pack()
 close=ttk.Button(win,command=win.destroy);close.pack(pady=6)
 def update():
  for widget,j,e in [(switch,'English','日本語'),(title,'BCH   /   PC連携中','BCH   /   Connected'),(info,'このPC内だけで動作します。最小化して使えます。','Local connection only. You can minimize this window.'),(openbutton,'総合・データ連携を開く','Open connections'),(folder,'ログイン時の起動設定用フォルダを開く','Open Windows Startup folder'),(hint,'任意で EXE のショートカットを置いてください。','Optional: place a shortcut to the EXE in this folder.'),(close,'連携を終了','Disconnect and exit')]:
   widget.configure(text=e if lang=='en' else j)
 update()
 win.after(250,openapp);win.mainloop();server.shutdown();server.server_close()
if __name__=='__main__':main()

