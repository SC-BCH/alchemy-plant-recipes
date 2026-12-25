from pathlib import Path
import shutil
here=Path(__file__).resolve().parent
site=here/'site'
site.mkdir(exist_ok=True)
for name in 'index.html dispatch.html hub.html app.js data.js dispatch-data.js dispatch-data.json dispatch.css dispatch.js engine.js machines.js style.css FACTORY.md README.md SOURCES.md DISPATCH-SOURCES.md'.split():
 shutil.copyfile(here.parent/name,site/name)
shutil.copyfile(here/'factory-local.html',site/'factory.html')
