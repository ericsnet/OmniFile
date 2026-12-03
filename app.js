(() => {
  const $ = (s) => document.querySelector(s);
  const fileInput = $('#file-input'), dropZone = $('#drop-zone'), fileList = $('#file-list'), fileListWrap = $('#file-list-wrap');
  const previewSection = $('#preview-section'), previewContent = $('#preview-content'), previewTitle = $('#preview-title'), status = $('#status');
  const formatSelect = $('#format-select'), previewAction = $('#preview-action'), convertAction = $('#convert-action');
  let files = [], selectedIndex = -1, previewUrl = null, previewObjectUrls = [], audioContext = null, audioFrame = 0, activeAudio = null;
  const ext = f => ((f.name.match(/\.([^.]+)$/)||[])[1]||'').toLowerCase();
  const bytes = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(1)+' KB' : (n/1048576).toFixed(1)+' MB';
  const t = (key, fallback, ...args) => window.omniT ? window.omniT(key, ...args) : fallback;
  const setStatus = (s, error=false) => { status.textContent=s; status.classList.toggle('error',error); };
  const selectedFile = () => files[selectedIndex] || null;
  const loadScript = (src, test) => new Promise((resolve,reject) => {
    if (test()) return resolve();
    const old = document.querySelector('script[data-omni-lib="'+src+'"]');
    if (old) { old.addEventListener('load',()=>test()?resolve():reject(new Error('Library failed to initialize.')),{once:true}); old.addEventListener('error',()=>reject(new Error('Could not load conversion library.')),{once:true}); return; }
    const script=document.createElement('script'); script.src=src; script.async=true; script.dataset.omniLib=src;
    script.onload=()=>test()?resolve():reject(new Error('Library failed to initialize.'));
    script.onerror=()=>reject(new Error('Could not load conversion library. Check your internet connection.'));
    document.head.append(script);
  });
  const libs = {
    pdf: async()=>{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',()=>!!window.pdfjsLib); window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';return window.pdfjsLib;},
    zip: async()=>{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',()=>!!window.JSZip);return window.JSZip;},
    mammoth: async()=>{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js',()=>!!window.mammoth);return window.mammoth;},
    sheet: async()=>{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',()=>!!window.XLSX);return window.XLSX;},
    markdown: async()=>{await loadScript('https://cdn.jsdelivr.net/npm/marked/lib/marked.umd.js',()=>!!window.marked);await loadScript('https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.2.6/purify.min.js',()=>!!window.DOMPurify);return {marked:window.marked,DOMPurify:window.DOMPurify};},
    yaml: async()=>{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/js-yaml/4.1.0/js-yaml.min.js',()=>!!window.jsyaml);return window.jsyaml;},
    ffmpeg: async()=>{
      if(window.omniFFmpegInstance?.loaded)return window.omniFFmpegInstance;
      if(window.omniFFmpegLoadPromise)return window.omniFFmpegLoadPromise;
      window.omniFFmpegLoadPromise=(async()=>{
        await loadScript('./vendor/ffmpeg/ffmpeg.js',()=>!!window.FFmpegWASM?.FFmpeg);
        const ffmpeg=new window.FFmpegWASM.FFmpeg(),base='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
        const toBlobURL=async(url,type)=>{const response=await fetch(url);if(!response.ok)throw new Error('Could not download the FFmpeg engine ('+response.status+').');return URL.createObjectURL(new Blob([await response.arrayBuffer()],{type}));};
        let coreURL=null,wasmURL=null;
        try{setStatus('Downloading FFmpeg WebAssembly (approximately 31 MB)…');[coreURL,wasmURL]=await Promise.all([toBlobURL(base+'/ffmpeg-core.js','text/javascript'),toBlobURL(base+'/ffmpeg-core.wasm','application/wasm')]);await ffmpeg.load({coreURL,wasmURL});}
        finally{if(coreURL)URL.revokeObjectURL(coreURL);if(wasmURL)URL.revokeObjectURL(wasmURL);}
        window.omniFFmpegInstance=ffmpeg;return ffmpeg;
      })();
      try{return await window.omniFFmpegLoadPromise;}finally{window.omniFFmpegLoadPromise=null;}
    }
  };
  function ensurePreviewTools(){
    if (!$('#audio-visualizer-style')) { const style=document.createElement('style'); style.id='audio-visualizer-style'; style.textContent=`
      .audio-studio{width:100%;padding:22px;border:1px solid var(--line);border-radius:16px;background:linear-gradient(135deg,#211c35,#151721);display:grid;gap:15px}
      .audio-studio h3{margin:0;font-size:18px}.audio-meta{color:var(--muted);font-size:12px}.audio-wave{width:100%;height:140px;display:block;border-radius:12px;background:#0c0d14}
      .audio-controls{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.audio-controls audio{width:min(100%,560px)}.lyrics-box{white-space:pre-wrap;line-height:1.9;background:#11121b;border:1px solid var(--line);border-radius:12px;padding:18px;max-height:360px;overflow:auto}.lyrics-label{font:10px 'DM Mono',monospace;letter-spacing:1.5px;color:var(--mint)}.file-preview-image{max-width:100%;height:auto;border-radius:12px}.structured-preview{width:100%;overflow:auto}.structured-preview table{border-collapse:collapse;width:100%;font-size:12px}.structured-preview th,.structured-preview td{border:1px solid var(--line);padding:7px;text-align:left;max-width:300px;overflow-wrap:anywhere}.structured-preview th{background:var(--panel2)}.conversion-options{margin:12px 0}.conversion-help{color:var(--muted);font-size:11px;margin-top:10px}.page-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.page-gallery img{width:100%;border-radius:8px;border:1px solid var(--line)}.page-gallery a{font-size:11px;color:var(--purple)}.audio-studio .lyrics-missing{color:var(--muted);font-size:12px}.unsupported a{color:var(--purple)}`; document.head.append(style); }
    if (!$('#conversion-help')) { const p=document.createElement('p'); p.id='conversion-help'; p.className='conversion-help'; p.textContent='Available conversions depend on the selected file. Some tools load from a CDN.'; const convertRow=$('.convert-row'); if(convertRow) convertRow.after(p); }
  }
  function addFiles(incoming){
    const fresh=Array.from(incoming||[]); if(!fresh.length)return;
    files.push(...fresh); if(selectedIndex<0)selectedIndex=0;
    renderFiles(); updateControls(); setStatus(t('filesAdded','Added '+fresh.length+' file(s). Select one to preview or convert.',fresh.length));
  }
  function renderFiles(){
    fileList.replaceChildren(); fileListWrap.classList.toggle('hidden',!files.length);
    files.forEach((file,index)=>{
      const row=document.createElement('button');row.type='button';row.className='file-row'+(index===selectedIndex?' selected':'');row.setAttribute('aria-pressed',String(index===selectedIndex));
      const type=document.createElement('span');type.className='file-type';type.textContent=(ext(file)||'file').toUpperCase().slice(0,6);
      const info=document.createElement('span');info.className='file-info';const name=document.createElement('span');name.className='file-name';name.textContent=file.name;
      const meta=document.createElement('span');meta.className='file-meta';meta.textContent=(file.type||'Unknown MIME type')+' · '+bytes(file.size);info.append(name,document.createElement('br'),meta);
      const check=document.createElement('span');check.className='file-check';check.textContent=index===selectedIndex?'✓':'';
      row.append(type,info,check);row.addEventListener('click',()=>{selectedIndex=index;renderFiles();updateControls();setStatus(t('selectedFile','Selected '+file.name,file.name));});fileList.append(row);
    });
  }
  function stopAudio(){
    if(audioFrame)cancelAnimationFrame(audioFrame);audioFrame=0;
    if(activeAudio){try{activeAudio.pause();activeAudio.removeAttribute('src');activeAudio.load();}catch(_){} activeAudio=null;}
    if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}
  }
  function clearPreview(){stopAudio();if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;previewObjectUrls.forEach(url=>URL.revokeObjectURL(url));previewObjectUrls=[];previewContent.replaceChildren();}
  function textPreview(text){const pre=document.createElement('pre');pre.textContent=text.slice(0,2_000_000)+(text.length>2_000_000?'\n\n[Preview limited to 2 MB of text]':'');previewContent.append(pre);}
  async function parseLyrics(file){
    const buffer=await file.arrayBuffer(), bytesView=new Uint8Array(buffer);
    if(bytesView.length<4)return null;
    const hasId3=String.fromCharCode(...bytesView.slice(0,3))==='ID3';
    if(hasId3&&bytesView.length>=10){
      const data=new DataView(buffer),version=bytesView[3];
      const tagSize=((bytesView[6]&127)<<21)|((bytesView[7]&127)<<14)|((bytesView[8]&127)<<7)|(bytesView[9]&127);
      let pos=10,end=Math.min(bytesView.length,10+tagSize);
      while(pos+10<=end){
        const id=String.fromCharCode(...bytesView.slice(pos,pos+4));
        if(!/^[A-Z0-9]{4}$/.test(id))break;
        const size=version===4?((bytesView[pos+4]&127)<<21)|((bytesView[pos+5]&127)<<14)|((bytesView[pos+6]&127)<<7)|(bytesView[pos+7]&127):data.getUint32(pos+4,false);
        if(!size||pos+10+size>end)break;
        if(id==='USLT'||id==='SYLT'){
          const frame=bytesView.slice(pos+10,pos+10+size),enc=frame[0];let i=id==='SYLT'?6:4;
          if(enc===1||enc===2){while(i+1<frame.length&&!(frame[i]===0&&frame[i+1]===0))i+=2;i+=2;}
          else {while(i<frame.length&&frame[i]!==0)i++;i++;}
          if(id==='USLT'){const raw=frame.slice(i);return {kind:'lyrics',text:decodeText(raw,enc).replace(/\\0/g,'').trim()};}
          const lang=String.fromCharCode(...frame.slice(1,4)),chunks=[];
          while(i<frame.length){
            const start=i;
            if(enc===1||enc===2){while(i+1<frame.length&&!(frame[i]===0&&frame[i+1]===0))i+=2;}
            else {while(i<frame.length&&frame[i]!==0)i++;}
            const chunk=decodeText(frame.slice(start,i),enc).replace(/\\0/g,'').trim();
            if(chunk)chunks.push(chunk);
            i+=enc===1||enc===2?2:1;
            if(i+4>frame.length)break;
            i+=4;
          }
          const content=chunks.join('\\n').trim();
          if(content)return {kind:'synced',text:content,lang};
        }
        pos+=10+size;
      }
    }
    // FLAC and Ogg Vorbis comments can contain plain LYRICS/UNSYNCEDLYRICS fields.
    const rawTag=new TextDecoder('windows-1252').decode(bytesView);
    const match=rawTag.match(/(?:UNSYNCEDLYRICS|LYRICS|LYRICS3)=([^\\0]+)/i);
    if(match&&match[1].trim())return {kind:'lyrics',text:match[1].trim()};
    return null;
  }
  function decodeText(bytesView,encoding){
    try{
      if(encoding===1)return new TextDecoder('utf-16').decode(bytesView);
      if(encoding===2)return new TextDecoder('utf-16be').decode(bytesView);
      if(encoding===3)return new TextDecoder('utf-8').decode(bytesView);
      return new TextDecoder('windows-1252').decode(bytesView);
    }catch(_){return new TextDecoder().decode(bytesView);}
  }
  function animateWave(canvas, analyser){
    const ctx=canvas.getContext('2d');const dpr=window.devicePixelRatio||1;
    const draw=()=>{if(!canvas.isConnected)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||140;if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const bins=new Uint8Array(analyser.frequencyBinCount);analyser.getByteFrequencyData(bins);const mid=h/2;ctx.strokeStyle='#8de5c5';ctx.lineWidth=2;ctx.shadowColor='#8de5c5';ctx.shadowBlur=8;ctx.beginPath();const count=Math.min(96,bins.length);for(let i=0;i<count;i++){const x=i/(count-1)*w;const amp=(bins[i]/255)*(h*.42);const y=mid+Math.sin(i*.34+performance.now()*.002)*amp;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();ctx.shadowBlur=0;ctx.globalAlpha=.45;ctx.strokeStyle='#b6a0ff';ctx.beginPath();for(let i=0;i<count;i++){const x=i/(count-1)*w;const amp=(bins[i]/255)*(h*.3);const y=mid-Math.cos(i*.31+performance.now()*.0015)*amp;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();ctx.globalAlpha=1;audioFrame=requestAnimationFrame(draw);};
    draw();
  }
  async function renderAudio(file,url){
    const box=document.createElement('div');box.className='audio-studio';const title=document.createElement('h3');title.textContent=file.name;const meta=document.createElement('div');meta.className='audio-meta';meta.textContent=(file.type||ext(file).toUpperCase())+' · '+bytes(file.size);
    const canvas=document.createElement('canvas');canvas.className='audio-wave';canvas.setAttribute('aria-label','Animated audio waveform');canvas.setAttribute('role','img');
    const controls=document.createElement('div');controls.className='audio-controls';const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=url;activeAudio=audio;controls.append(audio);
    const lyricsHead=document.createElement('div');lyricsHead.className='lyrics-label';lyricsHead.textContent='LYRICS / EMBEDDED METADATA';const lyrics=document.createElement('div');lyrics.className='lyrics-box';lyrics.textContent='Looking for embedded lyrics…';
    box.append(title,meta,canvas,controls,lyricsHead,lyrics);previewContent.append(box);
    try{
      const AudioCtx=window.AudioContext||window.webkitAudioContext;
      if(AudioCtx){audioContext=new AudioCtx();const source=audioContext.createMediaElementSource(audio);const analyser=audioContext.createAnalyser();analyser.fftSize=256;analyser.smoothingTimeConstant=.82;source.connect(analyser);analyser.connect(audioContext.destination);audio.addEventListener('play',()=>audioContext&&audioContext.resume().catch(()=>{}));animateWave(canvas,analyser);}
      else {const c=canvas.getContext('2d');c.strokeStyle='#8de5c5';c.lineWidth=2;c.beginPath();for(let x=0;x<canvas.width||x<500;x+=5){const y=70+Math.sin(x*.06)*20*Math.sin(x*.013);if(x===0)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}
    }catch(_){const c=canvas.getContext('2d');c.strokeStyle='#8de5c5';c.lineWidth=2;c.beginPath();for(let x=0;x<600;x+=4){const y=70+Math.sin(x*.05)*24*Math.sin(x*.012);if(!x)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}
    try{
      let embedded=await parseLyrics(file);
      if(!embedded||!embedded.text){
        const base=file.name.replace(/\.[^.]+$/,'').toLowerCase();
        const sidecar=files.find(candidate=>ext(candidate)==='lrc'&&candidate.name.replace(/\.[^.]+$/,'').toLowerCase()===base);
        if(sidecar)embedded={kind:'lrc',text:await sidecar.text()};
      }
      if(embedded&&embedded.text){lyrics.textContent=embedded.text;lyricsHead.textContent=embedded.kind==='synced'?'SYNCHRONIZED LYRICS / ID3 SYLT':embedded.kind==='lrc'?'LYRICS / LRC SIDECAR':'LYRICS / EMBEDDED METADATA';}
      else {lyrics.textContent='No embedded lyrics or matching .lrc sidecar were found. OmniFile does not search the internet for lyrics.';lyrics.classList.add('lyrics-missing');}
    }catch(_){lyrics.textContent='Could not read embedded lyrics metadata.';lyrics.classList.add('lyrics-missing');}
  }
  async function renderPdf(file,url){
    const note=document.createElement('p');note.className='conversion-help';note.textContent='PDF files are rendered as inert page images; embedded scripts and actions are not run.';previewContent.append(note);
    const button=document.createElement('button');button.className='secondary-btn';button.type='button';button.textContent='Render PDF pages as images';button.addEventListener('click',async()=>{button.disabled=true;try{const pdfjs=await libs.pdf();const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;const gallery=document.createElement('div');gallery.className='page-gallery';previewContent.append(gallery);for(let n=1;n<=doc.numPages;n++){setStatus('Rendering PDF page '+n+' of '+doc.numPages+'…');await new Promise(resolve=>requestAnimationFrame(()=>resolve()));const page=await doc.getPage(n);let viewport=page.getViewport({scale:1.0});const base=page.getViewport({scale:1});const maxPixels=6_000_000;if(viewport.width*viewport.height>maxPixels)viewport=page.getViewport({scale:Math.sqrt(maxPixels/(base.width*base.height))});const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode PDF page.')),'image/png'));const imageUrl=URL.createObjectURL(blob);previewObjectUrls.push(imageUrl);const img=document.createElement('img');img.src=imageUrl;img.alt='PDF page '+n;const a=document.createElement('a');a.href=imageUrl;a.download=file.name.replace(/\.pdf$/i,'')+'-page-'+n+'.png';a.textContent='Download page '+n+' as PNG';const card=document.createElement('div');card.append(img,a);gallery.append(card);canvas.width=1;canvas.height=1;page.cleanup();}await doc.destroy();setStatus('Rendered '+doc.numPages+' PDF page(s). Use each link to save a PNG.');}catch(e){setStatus(e.message||'Could not render this PDF.',true);}finally{button.disabled=false;}});previewContent.append(button);
    const extract=document.createElement('button');extract.className='secondary-btn';extract.type='button';extract.textContent='Extract PDF text';extract.style.marginLeft='8px';extract.addEventListener('click',async()=>{extract.disabled=true;try{const pdfjs=await libs.pdf();const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,enableXfa:false}).promise;let all='';for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n);const content=await page.getTextContent();all+='\n--- Page '+n+' ---\n'+content.items.map(x=>x.str).join(' ')+'\n';}const pre=document.createElement('pre');pre.textContent=all;previewContent.append(pre);setStatus('PDF text extracted.');}catch(e){setStatus(e.message||'Could not extract PDF text.',true);}finally{extract.disabled=false;}});previewContent.append(extract);
  }
  async function extractPptxText(file){
    const JSZip=await libs.zip(),zip=await JSZip.loadAsync(file);
    const paths=Object.keys(zip.files).filter(p=>/^ppt\/slides\/slide\d+\.xml$/i.test(p)).sort((a,b)=>Number(a.match(/slide(\d+)/i)[1])-Number(b.match(/slide(\d+)/i)[1]));
    if(!paths.length)throw new Error('No readable slides were found in this PPTX file.');
    const slides=[];
    for(let i=0;i<paths.length;i++){
      const xml=await zip.file(paths[i]).async('text'),doc=new DOMParser().parseFromString(xml,'application/xml');
      if(doc.querySelector('parsererror'))continue;
      const text=Array.from(doc.getElementsByTagNameNS('*','t')).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
      slides.push({number:i+1,text});
    }
    return slides;
  }
  async function extractOdtText(file){
    const JSZip=await libs.zip(),zip=await JSZip.loadAsync(file),entry=zip.file('content.xml');
    if(!entry)throw new Error('The ODT archive does not contain content.xml.');
    const xml=await entry.async('text'),doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.querySelector('parsererror'))throw new Error('The ODT document contains invalid XML.');
    const ns='urn:oasis:names:tc:opendocument:xmlns:text:1.0';
    return Array.from([...doc.getElementsByTagNameNS(ns,'h'),...doc.getElementsByTagNameNS(ns,'p')]).sort((x,y)=>x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1).map(n=>n.textContent.trim()).filter(Boolean).join('\n\n');
  }

  async function extractEpubText(file){
    const JSZip=await libs.zip(),zip=await JSZip.loadAsync(file);
    const container=zip.file('META-INF/container.xml');
    if(!container)throw new Error('The EPUB container metadata is missing.');
    const containerDoc=new DOMParser().parseFromString(await container.async('text'),'application/xml');
    const rootPath=containerDoc.getElementsByTagNameNS('*','rootfile')[0]?.getAttribute('full-path');
    if(!rootPath||!zip.file(rootPath))throw new Error('The EPUB package document could not be found.');
    const opf=new DOMParser().parseFromString(await zip.file(rootPath).async('text'),'application/xml');
    if(opf.querySelector('parsererror'))throw new Error('The EPUB package document contains invalid XML.');
    const manifest=new Map(Array.from(opf.getElementsByTagNameNS('*','item')).map(item=>[item.getAttribute('id'),item.getAttribute('href')]));
    const spine=Array.from(opf.getElementsByTagNameNS('*','itemref'));
    const base=rootPath.includes('/')?rootPath.slice(0,rootPath.lastIndexOf('/')+1):'';
    const output=[];
    for(const item of spine){
      const href=manifest.get(item.getAttribute('idref'));
      if(!href)continue;
      const rawPath=(base+decodeURIComponent(href.split(/[?#]/)[0])).replace(/\\/g,'/');
      const path=rawPath.split('/').reduce((parts,part)=>{if(!part||part==='.')return parts;if(part==='..')parts.pop();else parts.push(part);return parts;},[]).join('/');
      const entry=zip.file(path);
      if(!entry)continue;
      const doc=new DOMParser().parseFromString(await entry.async('text'),'text/html');
      const text=(doc.body?.textContent||doc.documentElement?.textContent||'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
      if(text)output.push(text);
      if(output.join('\n\n').length>2_000_000)break;
    }
    if(!output.length)throw new Error('No readable EPUB text was found in the reading order.');
    return output.join('\n\n');
  }
  function rtfToText(raw){
    let out='',depth=0,skip=0;
    for(let i=0;i<raw.length;i++){
      const c=raw[i];
      if(c==='{'){depth++;continue;}
      if(c==='}'){depth=Math.max(0,depth-1);if(skip>depth)skip=0;continue;}
      if(c==='\\'){
        const next=raw[++i];if(!next)break;
        if(next==='\\'||next==='{'||next==='}') {if(!skip)out+=next;continue;}
        if(next==="'"){const hex=raw.slice(i+1,i+3);if(!skip&&/^[0-9a-f]{2}$/i.test(hex))out+=String.fromCharCode(parseInt(hex,16));i+=2;continue;}
        if(!/[a-z]/i.test(next)){if(next==='~'&&!skip)out+='\u00a0';else if((next==='-'||next==='_')&&!skip)out+=next==='-'?'\u00ad':'\u2011';continue;}
        let word=next;while(i+1<raw.length&&/[a-z]/i.test(raw[i+1]))word+=raw[++i];
        let num='';if(raw[i+1]==='-'){num='-';i++;}while(i+1<raw.length&&/\d/.test(raw[i+1]))num+=raw[++i];
        if(raw[i+1]===' ')i++;
        if(['fonttbl','colortbl','stylesheet','info','pict','object','header','footer','generator','xmlnstbl'].includes(word))skip=depth;
        if(skip)continue;
        if(word==='u'&&num){let n=Number(num);out+=String.fromCharCode(n<0?n+65536:n);if(raw[i+1]==='?')i++;}
        else if(word==='par'||word==='line')out+='\n';
        else if(word==='tab')out+='\t';
        continue;
      }
      if(!skip&&c!=='\r'&&c!=='\n')out+=c;
    }
    return out.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  function unfoldCalendar(raw){return raw.replace(/\r?\n[ \t]/g,'');}
  function calendarDate(value){
    if(!value)return '';
    const v=value.replace(/Z$/,'');
    const m=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?$/);
    if(!m)return value;
    const date=m[3]+'/'+m[2]+'/'+m[1];
    return m[4]?date+' '+m[4]+':'+m[5]+(m[6]?':'+m[6]:'')+(value.endsWith('Z')?' UTC':''):date;
  }
  function calendarEvents(raw){
    const text=unfoldCalendar(raw),blocks=text.split(/BEGIN:VEVENT/i).slice(1).map(x=>x.split(/END:VEVENT/i)[0]);
    return blocks.map(block=>{
      const fields={};
      block.split(/\r?\n/).forEach(line=>{
        const m=line.match(/^([^:;]+)(?:;[^:]*)?:(.*)$/);
        if(m&&!fields[m[1].toUpperCase()])fields[m[1].toUpperCase()]=m[2].replace(/\\n/gi,'\n').replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\\\/g,'\\');
      });
      return fields;
    }).filter(x=>Object.keys(x).length);
  }
  function vcardRecords(raw){
    const text=unfoldCalendar(raw);
    return text.split(/BEGIN:VCARD/i).slice(1).map(x=>x.split(/END:VCARD/i)[0]).map(block=>{
      const fields={};
      block.split(/\r?\n/).forEach(line=>{
        const m=line.match(/^([^:;]+)(?:;[^:]*)?:(.*)$/);
        if(!m)return;
        const key=m[1].toUpperCase().split('.').pop(),value=m[2].replace(/\\n/gi,'\n').replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\\\/g,'\\');
        (fields[key]||(fields[key]=[])).push(value);
      });
      return fields;
    }).filter(x=>Object.keys(x).length);
  }
  function structuredCards(items,kind){
    const wrap=document.createElement('div');wrap.className='structured-preview';
    const fields=kind==='calendar'?[['SUMMARY','Title'],['DTSTART','Start'],['DTEND','End'],['LOCATION','Location'],['DESCRIPTION','Description']]:[['FN','Name'],['ORG','Organisation'],['TITLE','Role'],['TEL','Phone'],['EMAIL','Email'],['URL','Website'],['ADR','Address']];
    items.forEach((item,index)=>{
      const card=document.createElement('section');card.className='slide-preview';
      const heading=document.createElement('h3');heading.textContent=(kind==='calendar'?'Event ':'Contact ')+(index+1);card.append(heading);
      const table=document.createElement('table');
      fields.forEach(([key,label])=>{
        const values=item[key];if(!values?.length)return;
        const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');
        th.textContent=label;td.textContent=key==='DTSTART'||key==='DTEND'?calendarDate(values[0]):values.join(', ');
        tr.append(th,td);table.append(tr);
      });
      if(table.children.length)card.append(table);else{const p=document.createElement('p');p.textContent='No recognized fields in this record.';card.append(p);}
      wrap.append(card);
    });
    previewContent.append(wrap);
  }
  function sandboxFrame(title, source, height=520){
    const frame=document.createElement('iframe');
    frame.className='code-sandbox-frame';frame.title=title;frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';
    frame.style.width='100%';frame.style.height=height+'px';frame.style.border='1px solid var(--line)';frame.style.borderRadius='12px';frame.style.background='#fff';
    const frameUrl=URL.createObjectURL(new Blob([source],{type:'text/html;charset=utf-8'}));previewObjectUrls.push(frameUrl);frame.src=frameUrl;return frame;
  }
  function previewHtml(raw){
    const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data: blob:; media-src data: blob:; style-src 'unsafe-inline'; font-src data:; script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">";
    const src= /<head[\s>]/i.test(raw) ? raw.replace(/<head([^>]*)>/i,'<head$1>'+policy) : '<!doctype html><html><head><meta charset="utf-8">'+policy+'</head><body>'+raw+'</body></html>';
    const note=document.createElement('p');note.className='conversion-help';note.textContent='Sandboxed HTML preview: scripts, network requests, forms, pop-ups and access to the parent page are disabled.';
    previewContent.append(note,sandboxFrame('Sandboxed HTML preview',src,560));
  }
  function previewCss(raw){
    const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'\">";
    const src='<!doctype html><html><head><meta charset="utf-8">'+policy+'<style>'+raw+'</style></head><body><main class="demo"><span class="eyebrow">OMNIFILE CSS PREVIEW</span><h1>Style preview</h1><p>This sample page lets you inspect how your CSS rules affect common elements.</p><button type="button">Sample button</button><section class="card"><h2>Sample card</h2><p>Typography, spacing, colors and borders.</p><a href="#">Sample link</a></section><ul><li>List item one</li><li>List item two</li></ul><input placeholder="Sample input" aria-label="Sample input"><table><tr><th>Column</th><th>Value</th></tr><tr><td>Example</td><td>123</td></tr></table></main></body></html>';
    const note=document.createElement('p');note.className='conversion-help';note.textContent='CSS is applied to a sample document inside a sandboxed frame. Scripts and network access are disabled.';
    previewContent.append(note,sandboxFrame('Sandboxed CSS preview',src,520));
  }
  function codeRunner(file,language,raw){
    const panel=document.createElement('section');panel.className='code-runner';
    const head=document.createElement('div');head.className='code-runner-head';
    const label=document.createElement('strong');label.textContent=language+' interpreter';
    const run=document.createElement('button');run.type='button';run.className='primary-btn';run.textContent='Run code';
    const stop=document.createElement('button');stop.type='button';stop.className='secondary-btn';stop.textContent='Stop';stop.disabled=true;
    head.append(label,run,stop);
    const explanation=document.createElement('p');explanation.className='conversion-help';
    explanation.textContent=language==='Python'?'Runs with Pyodide (Python compiled to WebAssembly) in a dedicated Web Worker. No local Python installation or server is used.':'Runs in a dedicated Web Worker without DOM access. Network APIs and nested workers are disabled; this is not a full Node.js environment.';
    const output=document.createElement('pre');output.className='code-runner-output';output.textContent='Press “Run code” to execute this file in the browser sandbox.';
    panel.append(head,explanation,output);previewContent.append(panel);
    let worker=null,loadTimer=null,runTimer=null;
    const cleanup=()=>{if(loadTimer)clearTimeout(loadTimer);if(runTimer)clearTimeout(runTimer);loadTimer=runTimer=null;if(worker){worker.terminate();worker=null;}run.disabled=false;stop.disabled=true;};
    const finish=(message,isError=false,append=false)=>{const prior=append&&output.textContent&&!output.textContent.startsWith('Running')?output.textContent:'';cleanup();output.textContent=[prior,message||'(No output)'].filter(Boolean).join(prior&&message?'\n':'');setStatus(isError?'Execution finished with an error.':'Execution finished.');};
    stop.addEventListener('click',()=>{cleanup();output.textContent+='\n\nExecution stopped.';setStatus('Code execution stopped.');});
    run.addEventListener('click',()=>{
      cleanup();output.textContent=language==='Python'?'Loading Python WebAssembly runtime…':'Running JavaScript…';run.disabled=true;stop.disabled=false;
      try{
        let source;
        if(language==='Python'){
          source=`import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.7/full/pyodide.mjs";
const CDN="https://cdn.jsdelivr.net/pyodide/v314.0.7/full/";
const nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{try{const u=new URL(typeof input==="string"?input:input.url,location.href);if(u.origin!=="https://cdn.jsdelivr.net")return Promise.reject(new Error("Network access is disabled in this code runner."));return nativeFetch(input,init);}catch(e){return Promise.reject(e);}};
if(self.WebSocket)self.WebSocket=undefined;
if(self.EventSource)self.EventSource=undefined;
if(self.XMLHttpRequest)self.XMLHttpRequest=undefined;
if(self.Worker)self.Worker=undefined;
if(self.SharedWorker)self.SharedWorker=undefined;
if(self.importScripts)self.importScripts=undefined;
if(self.WebTransport)self.WebTransport=undefined;
let runtime;
self.onmessage=async({data})=>{
 try{
  runtime=runtime||await loadPyodide({indexURL:CDN});
  await runtime.loadPackagesFromImports(data.code);
  self.postMessage({type:"ready"});
  const out=[];
  runtime.setStdout({batched:s=>out.push(s)});
  runtime.setStderr({batched:s=>out.push(s)});
  const result=await runtime.runPythonAsync(data.code);
  if(result!==undefined&&result!==null)out.push(String(result));
  self.postMessage({type:"done",text:out.join("\\n")});
 }catch(error){self.postMessage({type:"error",text:error?.stack||error?.message||String(error)});}
};`;
        }else{
          source=`const emit=self.postMessage.bind(self);
self.fetch=()=>Promise.reject(new Error("Network access is disabled in this code runner."));
if(self.WebSocket)self.WebSocket=undefined;
if(self.EventSource)self.EventSource=undefined;
if(self.XMLHttpRequest)self.XMLHttpRequest=undefined;
if(self.importScripts)self.importScripts=()=>{throw new Error("Loading external scripts is disabled.");};
if(self.Worker)self.Worker=undefined;
if(self.SharedWorker)self.SharedWorker=undefined;
if(self.WebTransport)self.WebTransport=undefined;
self.console={log:(...v)=>emit({type:"log",text:v.map(String).join(" ")}),info:(...v)=>emit({type:"log",text:v.map(String).join(" ")}),warn:(...v)=>emit({type:"log",text:"Warning: "+v.map(String).join(" ")}),error:(...v)=>emit({type:"log",text:"Error: "+v.map(String).join(" ")}),debug:(...v)=>emit({type:"log",text:v.map(String).join(" ")})};
self.onmessage=async()=>{
 try{const result=await (async()=>{\n${raw}\n})();emit({type:"done",text:result===undefined?"":String(result)});}
 catch(error){emit({type:"error",text:error?.stack||error?.message||String(error)});}
};`;
        }
        const blob=new Blob([source],{type:'text/javascript'}),workerUrl=URL.createObjectURL(blob);
        worker=new Worker(workerUrl,language==='Python'?{type:'module'}:undefined);
        URL.revokeObjectURL(workerUrl);
        worker.onmessage=event=>{
          const data=event.data||{};
          if(data.type==='ready'){output.textContent='Python runtime ready. Executing…';if(runTimer)clearTimeout(runTimer);runTimer=setTimeout(()=>finish('Execution timed out after 20 seconds. The worker was terminated.',true),20000);return;}
          if(data.type==='log'){output.textContent+=(output.textContent?'\n':'')+data.text;return;}
          finish(data.text||'',data.type==='error',language==='JavaScript');
        };
        worker.onerror=event=>finish(event.message||'Worker failed to start. Check browser support and network access.',true);
        if(language==='Python'){
          worker.postMessage({code:raw});
          runTimer=setTimeout(()=>finish('Python runtime initialization timed out after 90 seconds. The worker was terminated.',true),90000);
        }else{
          worker.postMessage({run:true});
          runTimer=setTimeout(()=>finish('Execution timed out after 8 seconds. The worker was terminated.',true),8000);
        }
      }catch(error){finish(error.message||String(error),true);}
    });
  }

  function appendStructured(title, entries){
    const wrap=document.createElement('div');wrap.className='structured-preview';
    const heading=document.createElement('h3');heading.textContent=title;wrap.append(heading);
    const table=document.createElement('table');
    entries.forEach(([key,value])=>{const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.textContent=key;td.textContent=String(value??'');tr.append(th,td);table.append(tr);});
    wrap.append(table);previewContent.append(wrap);return wrap;
  }
  function renderNotebook(raw){
    const notebook=JSON.parse(raw);
    if(!notebook||!Array.isArray(notebook.cells))throw new Error('Invalid Jupyter Notebook: cells array is missing.');
    const wrap=document.createElement('div');wrap.className='notebook-preview';
    const meta=document.createElement('p');meta.className='conversion-help';
    const kernel=notebook.metadata?.kernelspec?.display_name||notebook.metadata?.kernelspec?.name||'Unknown kernel';
    meta.textContent=notebook.cells.length+' cells · '+kernel+' · outputs are displayed as text only';wrap.append(meta);
    notebook.cells.forEach((cell,index)=>{
      const section=document.createElement('section');section.className='notebook-cell';
      const head=document.createElement('div');head.className='conversion-help';head.textContent=(cell.cell_type||'cell').toUpperCase()+' · '+(index+1);
      const source=document.createElement('pre');source.textContent=Array.isArray(cell.source)?cell.source.join(''):String(cell.source||'');section.append(head,source);
      if(Array.isArray(cell.outputs))cell.outputs.forEach(output=>{
        const text=[];
        if(output.text)text.push(Array.isArray(output.text)?output.text.join(''):String(output.text));
        if(output.data)for(const type of ['text/plain','text/markdown','text/html','application/json'])if(output.data[type]!==undefined)text.push(type+': '+(Array.isArray(output.data[type])?output.data[type].join(''):typeof output.data[type]==='string'?output.data[type]:JSON.stringify(output.data[type])));
        if(output.data&&(output.data['image/png']||output.data['image/jpeg']))text.push('[Embedded image output omitted from the safe text preview]');
        if(output.ename||output.evalue)text.push((output.ename||'Error')+': '+(output.evalue||''));
        if(text.length){const out=document.createElement('pre');out.className='notebook-output';out.textContent=text.join('\n');section.append(out);}
      });wrap.append(section);
    });previewContent.append(wrap);
  }
  function prettyXml(raw){
    const doc=new DOMParser().parseFromString(raw,'application/xml');
    if(doc.querySelector('parsererror'))throw new Error('The XML document is not well-formed.');
    const serialized=new XMLSerializer().serializeToString(doc);let formatted='',depth=0;
    serialized.replace(/>\s*</g,'><').split(/(?=<)|(?<=>)/).filter(Boolean).forEach(token=>{
      if(/^<\//.test(token))depth=Math.max(0,depth-1);
      formatted+='  '.repeat(depth)+token.trim()+'\n';
      if(/^<[^!?/][^>]*[^/]?>$/.test(token)&&!/<\/[^>]+>$/.test(token))depth++;
    });return formatted.trim();
  }
  function renderRtf(raw){textPreview(rtfToText(raw));}
  function fictionBookText(raw){
    const doc=new DOMParser().parseFromString(raw,'application/xml');
    if(doc.querySelector('parsererror'))throw new Error('The FictionBook XML is not well-formed.');
    const body=doc.getElementsByTagNameNS('*','body')[0];
    if(!body)throw new Error('The FictionBook body section is missing.');
    const title=Array.from(doc.getElementsByTagNameNS('*','book-title')).map(x=>x.textContent.trim()).filter(Boolean)[0]||'';
    const author=Array.from(doc.getElementsByTagNameNS('*','author')).map(x=>['first-name','middle-name','last-name'].map(k=>x.getElementsByTagNameNS('*',k)[0]?.textContent.trim()).filter(Boolean).join(' ')).filter(Boolean).join(', ');
    const parts=Array.from(body.getElementsByTagNameNS('*','p')).map(x=>x.textContent.trim()).filter(Boolean);
    return [title,author,parts.join('\n\n')].filter(Boolean).join('\n\n');
  }
  function parseM3u(raw){
    const entries=[];let pending=null;
    raw.replace(/^\uFEFF/,'').split(/\r?\n/).forEach(line=>{
      const value=line.trim();if(!value)return;
      if(value.startsWith('#EXTINF:')){
        const match=value.match(/^#EXTINF:([+-]?\d+),(.*)$/);
        pending={duration:match?Number(match[1]):null,title:match?match[2].trim():'',location:''};
      }else if(value.startsWith('#EXT-X-STREAM-INF:')){
        pending={duration:null,title:'Variant stream',location:'',attributes:value.slice(value.indexOf(':')+1)};
      }else if(!value.startsWith('#')){
        const entry=pending||{duration:null,title:'',location:''};
        entry.location=value;if(!entry.title)entry.title=value.split('/').pop();entries.push(entry);pending=null;
      }
    });
    return entries;
  }
  function renderPlaylist(raw){
    const entries=parseM3u(raw);if(!entries.length)throw new Error('No playlist entries were found.');
    const wrap=document.createElement('div');wrap.className='structured-preview';
    const note=document.createElement('p');note.className='conversion-help';note.textContent=entries.length+' playlist entries';
    const table=document.createElement('table');
    const head=document.createElement('tr');['#','Title','Duration (s)','File / URL'].forEach(v=>{const th=document.createElement('th');th.textContent=v;head.append(th);});table.append(head);
    entries.forEach((entry,index)=>{const tr=document.createElement('tr');[index+1,entry.title,entry.duration??'',entry.location].forEach(value=>{const td=document.createElement('td');td.textContent=String(value);tr.append(td);});table.append(tr);});
    wrap.append(note,table);previewContent.append(wrap);
  }
  function unfoldCalendarLines(raw){return raw.replace(/\r?\n[ \t]/g,'');}
  function renderCalendar(raw){
    const lines=unfoldCalendarLines(raw).split(/\r?\n/),events=[];let current=null;
    for(const line of lines){if(line==='BEGIN:VEVENT'){current={};continue;}if(line==='END:VEVENT'){if(current)events.push(current);current=null;continue;}if(!current)continue;const split=line.indexOf(':');if(split<0)continue;const key=line.slice(0,split).split(';')[0].toUpperCase(),value=line.slice(split+1);if(['SUMMARY','DTSTART','DTEND','LOCATION','DESCRIPTION','STATUS','URL','ORGANIZER'].includes(key))current[key]=value.replace(/\\n/g,'\n').replace(/\\,/g,',').replace(/\\;/g,';');}
    if(!events.length)throw new Error('No VEVENT calendar entries were found.');
    const wrap=document.createElement('div');wrap.className='structured-preview';
    events.forEach((event,index)=>{const card=document.createElement('section');card.className='notebook-cell';const heading=document.createElement('h3');heading.textContent=event.SUMMARY||('Event '+(index+1));const table=document.createElement('table');[['Start',event.DTSTART],['End',event.DTEND],['Location',event.LOCATION],['Status',event.STATUS],['Organizer',event.ORGANIZER],['Description',event.DESCRIPTION],['URL',event.URL]].filter(x=>x[1]).forEach(([key,value])=>{const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.textContent=key;td.textContent=value;tr.append(th,td);table.append(tr);});card.append(heading,table);wrap.append(card);});previewContent.append(wrap);
  }
  function renderVCard(raw){
    const cards=raw.split(/(?=BEGIN:VCARD)/i).filter(x=>/^BEGIN:VCARD/i.test(x.trim()));if(!cards.length)throw new Error('No vCard contacts were found.');
    const wrap=document.createElement('div');wrap.className='structured-preview';
    cards.forEach((card,index)=>{const fields={};unfoldCalendarLines(card).split(/\r?\n/).forEach(line=>{const m=line.match(/^([A-Z0-9-]+)(?:;[^:]*)?:(.*)$/i);if(m)fields[m[1].toUpperCase()]=m[2];});const name=fields.FN||fields.N||('Contact '+(index+1)),section=document.createElement('section');section.className='notebook-cell';const heading=document.createElement('h3');heading.textContent=name;const table=document.createElement('table');[['Email',fields.EMAIL],['Phone',fields.TEL],['Organization',fields.ORG],['Title',fields.TITLE],['Address',fields.ADR],['Website',fields.URL],['Note',fields.NOTE]].filter(x=>x[1]).forEach(([key,value])=>{const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.textContent=key;td.textContent=value.replace(/\\,/g,',').replace(/\\n/g,'\n');tr.append(th,td);table.append(tr);});section.append(heading,table);wrap.append(section);});previewContent.append(wrap);
  }
  function renderEmail(raw){
    const normalized=raw.replace(/\r\n/g,'\n'),parts=normalized.split(/\n\n/),headerText=parts.shift()||'',body=parts.join('\n\n'),headers={};let last='';
    headerText.split('\n').forEach(line=>{if(/^[ \t]/.test(line)&&last){headers[last]+=' '+line.trim();return;}const m=line.match(/^([^:]+):\s*(.*)$/);if(m){last=m[1].toLowerCase();headers[last]=m[2];}});
    const rows=['from','to','cc','date','subject','message-id'].filter(k=>headers[k]).map(k=>[k[0].toUpperCase()+k.slice(1),headers[k]]);
    appendStructured('Email headers',rows);
    if(body){const heading=document.createElement('h3');heading.textContent='Message body';const pre=document.createElement('pre');pre.textContent=body.slice(0,1000000);previewContent.append(heading,pre);}else textPreview('This email contains headers but no plain-text body. MIME attachments and encoded HTML parts are not decoded in this preview.');
  }

  async function renderEncryptedFile(file,url){
    const buffer=await file.slice(0,512).arrayBuffer(),view=new Uint8Array(buffer);
    const rows=[];
    for(let offset=0;offset<view.length;offset+=16){
      const chunk=view.slice(offset,offset+16);
      const hex=Array.from(chunk,b=>b.toString(16).padStart(2,'0')).join(' ').padEnd(47,' ');
      const ascii=Array.from(chunk,b=>b>=32&&b<=126?String.fromCharCode(b):'.').join('');
      rows.push(offset.toString(16).padStart(8,'0')+'  '+hex+'  |'+ascii+'|');
    }
    const panel=document.createElement('div');panel.className='structured-preview';panel.style.width='100%';
    const heading=document.createElement('h3');heading.textContent=t('Encrypted file inspection','Encrypted file inspection');
    const note=document.createElement('p');note.className='conversion-help';note.textContent=t('This is a raw inspection only. .enc is a generic extension: the contents may be encrypted or encoded, and OmniFile cannot identify the encryption method or decrypt the file without the correct format and key.','This is a raw inspection only. .enc is a generic extension: the contents may be encrypted or encoded, and OmniFile cannot identify the encryption method or decrypt the file without the correct format and key.');
    const meta=document.createElement('p');meta.className='conversion-help';meta.textContent=t('File size: ','File size: ')+bytes(file.size)+' · '+t('MIME type: ','MIME type: ')+(file.type||t('unknown','unknown'))+' · '+t('Showing the first 512 bytes','Showing the first 512 bytes');
    const pre=document.createElement('pre');pre.textContent=rows.join('\n')||t('(empty file)','(empty file)');
    const download=document.createElement('a');download.href=url;download.download=file.name;download.textContent=t('Download original .enc file','Download original .enc file');download.style.color='var(--purple)';
    panel.append(heading,note,meta,pre,download);previewContent.append(panel);
  }
  async function showPreview(file){
    if(!file)return;clearPreview();previewSection.classList.remove('hidden');previewTitle.textContent=file.name;const url=URL.createObjectURL(file);previewUrl=url;
    const e=ext(file),mime=file.type||'';
    if(e==='enc'){await renderEncryptedFile(file,url);}
    else if(mime.startsWith('audio/')||/\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|aiff?|mid|midi)$/i.test(file.name)){await renderAudio(file,url);}
    else if((mime.startsWith('image/')&&e!=='svg'&&mime!=='image/svg+xml')||/\.(png|jpe?g|gif|webp|avif|bmp|ico|tiff?)$/i.test(file.name)){const img=document.createElement('img');img.src=url;img.alt=file.name;img.className='file-preview-image';previewContent.append(img);}
    else if(mime==='application/pdf'||e==='pdf')await renderPdf(file,url);
    else if(e==='html'||e==='htm'){const raw=await file.text();previewHtml(raw);}
    else if(e==='css'){const raw=await file.text();previewCss(raw);}
    else if(e==='py'||e==='pyw'){const raw=await file.text();codeRunner(file,'Python',raw);}
    else if(e==='js'){const raw=await file.text();codeRunner(file,'JavaScript',raw);}
    else if(e==='ipynb'){try{renderNotebook(await file.text());}catch(err){textPreview('Could not preview Jupyter Notebook: '+err.message);}}
    else if(e==='fb2'){try{textPreview(fictionBookText(await file.text()));}catch(err){textPreview('Could not preview FictionBook: '+err.message);}}
    else if(e==='m3u'||e==='m3u8'){try{renderPlaylist(await file.text());}catch(err){textPreview('Could not preview playlist: '+err.message);}}
    else if(e==='xml'||e==='xsd'||e==='xsl'){try{textPreview(prettyXml(await file.text()));}catch(err){textPreview('Could not format XML: '+err.message);setStatus('XML parsing failed. Check that the document is well-formed.',true);}}
    else if(e==='rtf'){renderRtf(await file.text());}
    else if(e==='ics'){try{renderCalendar(await file.text());}catch(err){textPreview('Could not preview calendar: '+err.message);}}
    else if(e==='vcf'){try{renderVCard(await file.text());}catch(err){textPreview('Could not preview contacts: '+err.message);}}
    else if(e==='eml'){try{renderEmail(await file.text());}catch(err){textPreview('Could not preview email: '+err.message);}}
    else if(e==='pptx'){
      try{
        const slides=await extractPptxText(file),wrap=document.createElement('div');wrap.className='structured-preview';
        slides.forEach(slide=>{const card=document.createElement('section');card.className='slide-preview';const heading=document.createElement('h3');heading.textContent='Slide '+slide.number;const body=document.createElement('p');body.textContent=slide.text||'[No extractable text on this slide]';card.append(heading,body);wrap.append(card);});
        previewContent.append(wrap);setStatus('Extracted text from '+slides.length+' presentation slide(s). Images and animations are not rendered.');
      }catch(err){textPreview('Could not preview PPTX: '+err.message);}
    }
    else if(e==='odt'){
      try{textPreview(await extractOdtText(file));}
      catch(err){textPreview('Could not preview ODT: '+err.message);}
    }
    else if(/\.(docx)$/i.test(file.name)){const m=document.createElement('p');m.textContent='Loading Word document preview…';previewContent.append(m);try{const mammoth=await libs.mammoth();const result=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});m.remove();textPreview(result.value); }catch(err){m.textContent='Could not preview this DOCX file: '+err.message;}}
    else if(/\.(xlsx|xls|ods)$/i.test(file.name)){try{const XLSX=await libs.sheet();const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:false});if(!wb.SheetNames.length)throw new Error('No worksheets were found.');const wrap=document.createElement('div');wrap.className='structured-preview';const select=document.createElement('select');const renderSheet=name=>{wrap.replaceChildren();const sheet=wb.Sheets[name];if(!sheet)throw new Error('The selected worksheet could not be read.');const range=sheet['!ref']?XLSX.utils.decode_range(sheet['!ref']):{s:{r:0,c:0},e:{r:-1,c:-1}};const totalRows=Math.max(0,range.e.r-range.s.r+1),totalCols=Math.max(0,range.e.c-range.s.c+1);const rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false,blankrows:true}).slice(0,500);const note=document.createElement('p');note.className='conversion-help';note.textContent=totalRows+' rows · '+totalCols+' columns · '+wb.SheetNames.length+' worksheet(s)';const table=document.createElement('table');rows.forEach((row,i)=>{const tr=document.createElement('tr');row.slice(0,50).forEach(value=>{const cell=document.createElement(i===0?'th':'td');cell.textContent=String(value??'');tr.append(cell);});table.append(tr);});wrap.append(note,table);if(totalRows>500||totalCols>50){const limit=document.createElement('p');limit.className='conversion-help';limit.textContent='Preview limited to 500 rows and 50 columns. Conversion remains available for the selected workbook.';wrap.append(limit);}};wb.SheetNames.forEach(n=>{const o=document.createElement('option');o.value=n;o.textContent=n;select.append(o);});select.addEventListener('change',()=>renderSheet(select.value));previewContent.append(select,wrap);renderSheet(wb.SheetNames[0]);}catch(err){textPreview('Could not preview spreadsheet: '+err.message);}}
    else if(e==='epub'){
      try{textPreview(await extractEpubText(file));setStatus('Extracted EPUB text in reading order. Images and page layout are not rendered.');}
      catch(err){textPreview('Could not preview EPUB: '+err.message);}
    }
    else if(/\.(zip|cbz)$/i.test(file.name)){try{const JSZip=await libs.zip();const zip=await JSZip.loadAsync(file);const list=document.createElement('div');list.className='archive-list';Object.values(zip.files).filter(x=>!x.dir).forEach(entry=>{const row=document.createElement('div');row.className='file-row';const name=document.createElement('span');name.textContent=entry.name;const download=document.createElement('button');download.className='text-btn';download.textContent='Extract';download.addEventListener('click',async()=>{const blob=await entry.async('blob');downloadBlob(blob,entry.name.split('/').pop()||'extracted-file');});row.append(name,download);list.append(row);});previewContent.append(list);}catch(err){textPreview('Could not open archive: '+err.message);}}
    else if(mime.startsWith('video/')||/\.(mp4|webm|ogv|mov|m4v|mkv|avi|mpeg|mpg|3gp)$/i.test(file.name)){const video=document.createElement('video');video.controls=true;video.src=url;video.className='file-preview-image';previewContent.append(video);const note=document.createElement('p');note.className='conversion-help';note.textContent='Playback depends on browser codec support; this does not transcode the video.';previewContent.append(note);}
    else if(e==='yaml'||e==='yml'){
      const raw=await file.text();
      try{const yaml=await libs.yaml();textPreview(JSON.stringify(yaml.load(raw)??null,null,2));}
      catch(err){textPreview('Could not parse YAML: '+err.message);setStatus('YAML could not be parsed. Check its indentation and syntax.',true);}
    }
    else if(e==='md'||e==='markdown'){
      const raw=await file.text();
      try{const {marked,DOMPurify}=await libs.markdown();const html=marked.parse(raw,{gfm:true,breaks:false});const article=document.createElement('article');article.className='markdown-preview';article.innerHTML=DOMPurify.sanitize(html,{USE_PROFILES:{html:true},FORBID_TAGS:['style','iframe','object','embed','form','input','button','video','audio','source','link','meta','base','svg','math'],FORBID_ATTR:['style']});article.querySelectorAll('a').forEach(link=>{link.target='_blank';link.rel='noopener noreferrer';});previewContent.append(article);}
      catch(err){textPreview('Could not render Markdown: '+err.message+'\n\n'+raw);setStatus('Markdown renderer could not be loaded. Check your internet connection.',true);}
    }
    else if(mime.startsWith('text/')||/\.(txt|md|json|ipynb|jsonl|ndjson|js|mjs|cjs|ts|jsx|tsx|css|scss|less|html|htm|xml|xsd|xsl|svg|csv|tsv|yml|yaml|log|py|pyw|rs|sh|bash|zsh|fish|bat|cmd|ps1|toml|ini|conf|env|properties|sql|java|c|h|cpp|hpp|cc|go|php|rb|swift|kt|kts|vue|svelte|graphql|proto|tex|m3u|m3u8|pls|lrc|srt|vtt|ass|ssa|diff|patch|dockerfile|makefile|r|lua|pl|dart|ex|exs|scala|rtf|ics|vcf)$/i.test(file.name)){
      const raw=await file.text();
      if(e==='json'){try{textPreview(JSON.stringify(JSON.parse(raw),null,2));}catch(_){textPreview(raw);}}
      else if(e==='csv'||e==='tsv'){const delimiter=e==='tsv'?'\t':detectDelimiter(raw),rows=csvToRows(raw,delimiter),table=document.createElement('div');table.className='structured-preview';const note=document.createElement('p');note.className='conversion-help';note.textContent=rows.length+' rows · '+Math.max(0,...rows.map(row=>row.length))+' columns · delimiter '+(delimiter==='\t'?'TAB':delimiter);const t=document.createElement('table');rows.slice(0,500).forEach((row,i)=>{const tr=document.createElement('tr');row.slice(0,50).forEach(cell=>{const td=document.createElement(i===0?'th':'td');td.textContent=cell;tr.append(td);});t.append(tr);});table.append(note,t);if(rows.length>500){const limit=document.createElement('p');limit.className='conversion-help';limit.textContent='Preview limited to the first 500 rows and 50 columns; conversion processes the full file.';table.append(limit);}previewContent.append(table);}
      else if(e==='jsonl'||e==='ndjson'){const lines=raw.split(/\\r?\\n/),parsed=[],errors=[];lines.forEach((line,index)=>{if(!line.trim())return;try{parsed.push(JSON.parse(line));}catch(err){errors.push('Line '+(index+1)+': '+err.message);}});if(errors.length){textPreview('Valid JSON records: '+parsed.length+'\\nInvalid lines: '+errors.length+'\\n\\n'+errors.slice(0,30).join('\\n')+'\\n\\nOriginal content:\\n'+raw);}else textPreview(parsed.map(value=>JSON.stringify(value,null,2)).join('\\n\\n'));}
      else if(e==='ipynb'){try{textPreview(JSON.stringify(JSON.parse(raw),null,2));}catch(err){textPreview('Invalid Jupyter Notebook JSON: '+err.message+'\\n\\n'+raw);}}
      else textPreview(raw);
    } else {
      const message=document.createElement('div');message.className='unsupported';message.textContent='No built-in preview for this format. You can still download or convert it when a supported conversion is available.';const a=document.createElement('a');a.href=url;a.download=file.name;a.textContent=' Download original file';message.append(a);previewContent.append(message);
    }
    previewSection.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  async function loadImage(file){const url=URL.createObjectURL(file);try{const image=new Image();image.src=url;await image.decode();return image;}finally{URL.revokeObjectURL(url);}}
  const CONVERSIONS={
    image:['image/png','image/jpeg','image/webp','application/pdf'],
    pdf:['image/png','image/jpeg','text/plain'],
    text:['application/pdf','text/csv','application/json'],
    json:['text/csv','application/pdf'],
    csv:['application/json','application/pdf','text/csv'],
    docx:['text/html','text/plain']
  };
  const audioMediaExts=/\.(mp3|wav|flac|ogg|oga|opus|m4a|aac|aiff?|alac|wma|ape|webm|weba)$/i;
  const audioTargets=[['audio/mpeg','MP3 audio (192 kbps)','mp3'],['audio/wav','WAV audio (PCM 16-bit)','wav'],['audio/flac','FLAC audio (lossless)','flac'],['audio/ogg','OGG Vorbis (quality 5)','ogg'],['audio/mp4','M4A audio (AAC 192 kbps)','m4a'],['audio/webm','WebM audio (Opus 128 kbps)','webm']];
  function conversionChoices(file){
    const e=ext(file),mime=file.type||'';let opts=[];
    if(e==='mp4')opts=audioTargets.map(([value,label])=>[value,label]);
    else if(audioMediaExts.test(file.name)){opts=audioTargets.filter(([, , source])=>source!==e).map(([value,label])=>[value,label]);if(e==='mp3')opts.push(['video/mp4','MP4 video (static background)']);}
    else if(mime.startsWith('image/')||/\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?)$/i.test(file.name))opts=[['image/png','PNG image'],['image/jpeg','JPEG image'],['image/webp','WebP image'],['application/pdf','PDF document']];
    else if(mime==='application/pdf'||e==='pdf')opts=[['image/png','PNG images (one per page)'],['image/jpeg','JPEG images (one per page)'],['text/plain','Extract text (.txt)']];
    else if(e==='json')opts=[['text/csv','CSV spreadsheet'],['application/pdf','PDF document'],['text/yaml','YAML document'],['text/plain','Pretty JSON (.json)']];
    else if(e==='yaml'||e==='yml')opts=[['application/json','JSON data']];
    else if(e==='pptx'||e==='odt')opts=[['text/plain','Extract text (.txt)']];
    else if(e==='epub'||e==='rtf')opts=[['text/plain','Extract text (.txt)']];
    else if(e==='fb2')opts=[['text/plain','Extract text (.txt)']];
    else if(e==='m3u'||e==='m3u8')opts=[['application/json','JSON data']];
    else if(e==='ics'||e==='vcf')opts=[['application/json','JSON data']];
    else if(e==='csv'||e==='tsv')opts=[['application/json','JSON data'],['application/pdf','PDF document'],['text/csv','CSV']];
    else if(mime.startsWith('text/')||/\.(txt|md|html|xml|log|srt|vtt)$/i.test(file.name))opts=[['application/pdf','PDF document'],['text/plain','Plain text (.txt)'],['text/html','HTML document']];
    else if(e==='docx')opts=[['text/html','HTML document'],['text/plain','Plain text (.txt)']];
    else if(/\.(xlsx|xls|ods)$/i.test(file.name))opts=[['text/csv','CSV (first sheet)'],['application/json','JSON (first sheet)']];
    return opts;
  }
  function updateControls(){
    const file=selectedFile();previewAction.disabled=!file;formatSelect.replaceChildren();
    const choices=file?conversionChoices(file):[];
    choices.forEach(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;formatSelect.append(o);});
    formatSelect.disabled=!file||!choices.length;convertAction.disabled=!file||!choices.length;
    const help=$('#conversion-help');if(help)help.textContent=choices.length?'Available for this file: '+choices.map(x=>x[1]).join(', '):'No conversion has been configured for this file type yet.';
  }
  async function pdfToImages(file,target){
    const pdfjs=await libs.pdf(),doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
    let zip=null;if(doc.numPages>1)zip=new (await libs.zip())();
    for(let n=1;n<=doc.numPages;n++){
      setStatus('Rendering PDF page '+n+' of '+doc.numPages+'…');
      await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
      const page=await doc.getPage(n);
      let viewport=page.getViewport({scale:1.25});
      const maxPixels=8_000_000,pixels=viewport.width*viewport.height;
      if(pixels>maxPixels)viewport=page.getViewport({scale:1.25*Math.sqrt(maxPixels/pixels)});
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      const ctx=canvas.getContext('2d',{alpha:target==='image/png'});
      if(!ctx)throw new Error('Could not create a canvas for PDF rendering.');
      if(target==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}
      await page.render({canvasContext:ctx,viewport}).promise;
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode PDF page.')),target,target==='image/jpeg' ? .84 : undefined));
      const extOut=target==='image/jpeg'?'jpg':'png',name=file.name.replace(/\.pdf$/i,'')+'-page-'+String(n).padStart(3,'0')+'.'+extOut;
      if(zip)zip.file(name,blob,{compression:'STORE'});else downloadBlob(blob,name);
      canvas.width=1;canvas.height=1;page.cleanup();
    }
    if(zip){setStatus('Packaging PDF pages…');const blob=await zip.generateAsync({type:'blob',compression:'STORE'});downloadBlob(blob,file.name.replace(/\.pdf$/i,'')+'-pages.zip');}
    await doc.destroy();
  }
  function csvToRows(text,delimiter=','){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=!quoted;else if(c===delimiter&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else cell+=c;}row.push(cell);if(row.some(x=>x!==''))rows.push(row);return rows;}
  function detectDelimiter(text){const candidates=[',',';','\t','|'];const sample=text.split(/\r?\n/).filter(line=>line.trim()).slice(0,12);let best=',',bestScore=-1;for(const delimiter of candidates){const counts=sample.map(line=>{let count=0,quoted=false;for(let i=0;i<line.length;i++){if(line[i]==='"'&&line[i+1]==='"'&&quoted){i++;continue;}if(line[i]==='"')quoted=!quoted;else if(line[i]===delimiter&&!quoted)count++;}return count;});const nonzero=counts.filter(n=>n>0);if(!nonzero.length)continue;const mean=nonzero.reduce((a,b)=>a+b,0)/nonzero.length,consistency=nonzero.length/sample.length;const score=mean*consistency;if(score>bestScore){bestScore=score;best=delimiter;}}return best;}
  function rowsToCsv(rows){return rows.map(row=>row.map(value=>{const s=String(value??'');return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',')).join('\r\n');}
  async function convertMedia(file,target){
    if(file.size>150*1024*1024)throw new Error('For browser stability, media files must be 150 MB or smaller.');
    const ffmpeg=await libs.ffmpeg(),mediaInputExts=['mp3','wav','flac','ogg','oga','opus','m4a','aac','aiff','aif','alac','wma','ape','webm','weba','mp4'],sourceExt=ext(file),inputName='input.'+(mediaInputExts.includes(sourceExt)?sourceExt:'mp3'),audioCodecs={'audio/mpeg':['-c:a','libmp3lame','-b:a','192k'],'audio/wav':['-c:a','pcm_s16le'],'audio/flac':['-c:a','flac','-compression_level','5'],'audio/ogg':['-c:a','libvorbis','-q:a','5'],'audio/mp4':['-c:a','aac','-b:a','192k','-movflags','+faststart'],'audio/webm':['-c:a','libopus','-b:a','128k']},audioTarget=audioCodecs[target]?({'audio/mpeg':['mp3','audio/mpeg'],'audio/wav':['wav','audio/wav'],'audio/flac':['flac','audio/flac'],'audio/ogg':['ogg','audio/ogg'],'audio/mp4':['m4a','audio/mp4'],'audio/webm':['webm','audio/webm']})[target]:null,outputName='output.'+(audioTarget?audioTarget[0]:'mp4');
    setStatus('Preparing media conversion…');
    const progressHandler=({progress})=>{if(Number.isFinite(progress))setStatus('Converting media… '+Math.max(0,Math.min(100,Math.round(progress*100)))+'%');};
    ffmpeg.on('progress',progressHandler);
    try{
      await ffmpeg.writeFile(inputName,new Uint8Array(await file.arrayBuffer()));setStatus('Converting media…');
      const args=audioTarget?['-i',inputName,'-map','0:a:0','-vn',...audioCodecs[target],outputName]:['-f','lavfi','-i','color=c=0x111827:s=1280x720:r=25','-i',inputName,'-map','0:v:0','-map','1:a:0','-shortest','-c:v','libx264','-preset','ultrafast','-tune','stillimage','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-threads','1','-movflags','+faststart',outputName];
      const exitCode=await ffmpeg.exec(args);if(exitCode!==0)throw new Error('FFmpeg could not convert this file. It may use an unsupported codec or contain no audio track.');
      const data=await ffmpeg.readFile(outputName);if(!data?.length)throw new Error('The conversion produced an empty file.');
      const mime=audioTarget?audioTarget[1]:'video/mp4',extension=audioTarget?audioTarget[0]:'mp4';downloadBlob(new Blob([data],{type:mime}),file.name.replace(/\.[^.]+$/,'')+'.'+extension);
    }finally{ffmpeg.off('progress',progressHandler);for(const name of [inputName,outputName]){try{await ffmpeg.deleteFile(name);}catch(_){}}}
  }
  async function convertSelected(){
    const file=selectedFile();if(!file)return;const target=formatSelect.value;convertAction.disabled=true;
    try{
      if((audioMediaExts.test(file.name)||ext(file)==='mp4')&&(target==='video/mp4'||audioTargets.some(([value])=>value===target)))await convertMedia(file,target);
      else if((file.type==='application/pdf'||ext(file)==='pdf')&&(target==='image/png'||target==='image/jpeg'))await pdfToImages(file,target);
      else if((file.type==='application/pdf'||ext(file)==='pdf')&&target==='text/plain'){const pdfjs=await libs.pdf(),doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,enableXfa:false}).promise;let text='';for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n),c=await page.getTextContent();text+='\n--- Page '+n+' ---\n'+c.items.map(x=>x.str).join(' ')+'\n';}downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.pdf$/i,'')+'.txt');}
      else if((file.type.startsWith('image/')||/\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?)$/i.test(file.name))&&target==='application/pdf'){
        if(!window.jspdf?.jsPDF)throw new Error('PDF export library did not load. Check your connection.');
        const image=await loadImage(file),{jsPDF}=window.jspdf,landscape=image.naturalWidth>image.naturalHeight,pdf=new jsPDF({orientation:landscape?'landscape':'portrait',unit:'pt',format:[image.naturalWidth,image.naturalHeight]});
        const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext('2d').drawImage(image,0,0);pdf.addImage(canvas.toDataURL('image/jpeg',.94),'JPEG',0,0,image.naturalWidth,image.naturalHeight);pdf.save(file.name.replace(/\.[^.]+$/,'')+'.pdf');
      }
      else if(file.type.startsWith('image/')||/\.(png|jpe?g|gif|webp|avif|bmp|svg|tiff?)$/i.test(file.name)){
        const image=await loadImage(file),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const ctx=canvas.getContext('2d',{alpha:target!=='image/jpeg'});if(target==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}ctx.drawImage(image,0,0);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image encoding failed.')),target,.92));downloadBlob(blob,file.name.replace(/\.[^.]+$/,'')+'.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[target]));
      }
      else if(ext(file)==='yaml'||ext(file)==='yml'){
        const yaml=await libs.yaml(),parsed=yaml.load(await file.text());
        if(target==='application/json')downloadBlob(new Blob([JSON.stringify(parsed,null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.(yaml|yml)$/i,'')+'.json');
        else downloadBlob(new Blob([String(await file.text())],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.(yaml|yml)$/i,'')+'.txt');
      }
      else if(ext(file)==='fb2'){
        const text=fictionBookText(await file.text());
        downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.fb2$/i,'')+'.txt');
      }
      else if(ext(file)==='m3u'||ext(file)==='m3u8'){
        const entries=parseM3u(await file.text());
        if(!entries.length)throw new Error('No playlist entries were found.');
        downloadBlob(new Blob([JSON.stringify(entries,null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.(m3u8?)$/i,'')+'.json');
      }
      else if(ext(file)==='epub'){
        const text=await extractEpubText(file);
        downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.epub$/i,'')+'.txt');
      }
      else if(ext(file)==='rtf'){
        const text=rtfToText(await file.text());
        downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.rtf$/i,'')+'.txt');
      }
      else if(ext(file)==='ics'||ext(file)==='vcf'){
        const raw=await file.text(),records=ext(file)==='ics'?calendarEvents(raw):vcardRecords(raw);
        if(!records.length)throw new Error('No calendar or contact records were found.');
        downloadBlob(new Blob([JSON.stringify(records,null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.(ics|vcf)$/i,'')+'.json');
      }
      else if(ext(file)==='pptx'){
        const slides=await extractPptxText(file),text=slides.map(x=>'--- Slide '+x.number+' ---\n'+x.text).join('\n\n');
        downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.pptx$/i,'')+'.txt');
      }
      else if(ext(file)==='odt'){
        const text=await extractOdtText(file);
        downloadBlob(new Blob([text],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.odt$/i,'')+'.txt');
      }
      else if(ext(file)==='json'){
        const parsed=JSON.parse(await file.text());if(target==='text/csv'){if(!Array.isArray(parsed))throw new Error('JSON to CSV requires an array of objects.');const keys=[...new Set(parsed.flatMap(x=>Object.keys(x||{})))];downloadBlob(new Blob([rowsToCsv([keys,...parsed.map(x=>keys.map(k=>x?.[k]&&typeof x[k]==='object'?JSON.stringify(x[k]):x?.[k]??''))])],{type:'text/csv;charset=utf-8'}),file.name.replace(/\.json$/i,'')+'.csv');}
        else if(target==='application/pdf')await textToPdf(JSON.stringify(parsed,null,2),file.name);
        else if(target==='text/yaml'){const yaml=await libs.yaml();downloadBlob(new Blob([yaml.dump(parsed,{noRefs:true,lineWidth:120})],{type:'text/yaml;charset=utf-8'}),file.name.replace(/\.json$/i,'')+'.yaml');}
        else downloadBlob(new Blob([JSON.stringify(parsed,null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.json$/i,'')+'.json');
      }
      else if(ext(file)==='csv'||ext(file)==='tsv'){
        const raw=await file.text(),delimiter=ext(file)==='tsv'?'\t':detectDelimiter(raw),rows=csvToRows(raw,delimiter);
        if(target==='application/json'){const rawHeaders=rows.shift()||[],seen=new Map(),headers=rawHeaders.map((header,index)=>{const base=String(header||'').trim()||'column_'+(index+1),count=(seen.get(base)||0)+1;seen.set(base,count);return count===1?base:base+'_'+count;});const data=rows.map(row=>Object.fromEntries(headers.map((h,i)=>[h,row[i]??''])));downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.(csv|tsv)$/i,'')+'.json');}
        else if(target==='application/pdf')await textToPdf(rows.map(r=>r.join(' | ')).join('\n'),file.name);
        else downloadBlob(new Blob([rowsToCsv(rows)],{type:'text/csv;charset=utf-8'}),file.name.replace(/\.(csv|tsv)$/i,'')+'.csv');
      }
      else if(/\.(xlsx|xls|ods)$/i.test(file.name)){
        const XLSX=await libs.sheet(),wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:false}),sheet=wb.Sheets[wb.SheetNames[0]];
        if(target==='text/csv')downloadBlob(new Blob([XLSX.utils.sheet_to_csv(sheet)],{type:'text/csv;charset=utf-8'}),file.name.replace(/\.(xlsx|xls|ods)$/i,'')+'.csv');
        else downloadBlob(new Blob([JSON.stringify(XLSX.utils.sheet_to_json(sheet,{defval:''}),null,2)],{type:'application/json;charset=utf-8'}),file.name.replace(/\.(xlsx|xls|ods)$/i,'')+'.json');
      }
      else if(ext(file)==='docx'){
        const mammoth=await libs.mammoth(),res=await mammoth.convertToHtml({arrayBuffer:await file.arrayBuffer()});
        if(target==='text/html'){const {DOMPurify}=await libs.markdown();const safe=DOMPurify.sanitize(res.value,{USE_PROFILES:{html:true},FORBID_TAGS:['style','iframe','object','embed','form','input','button','video','audio','source','link','meta','base','svg','math'],FORBID_ATTR:['style']});downloadBlob(new Blob([safe],{type:'text/html;charset=utf-8'}),file.name.replace(/\.docx$/i,'')+'.html');}
        else {const plain=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});downloadBlob(new Blob([plain.value],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.docx$/i,'')+'.txt');}
      }
      else {
        const raw=await file.text();
        if(target==='application/pdf')await textToPdf(raw,file.name);
        else if(target==='text/html')downloadBlob(new Blob(['<!doctype html><meta charset="utf-8"><pre>'+escapeHtml(raw)+'</pre>'],{type:'text/html;charset=utf-8'}),file.name.replace(/\.[^.]+$/,'')+'.html');
        else downloadBlob(new Blob([raw],{type:'text/plain;charset=utf-8'}),file.name.replace(/\.[^.]+$/,'')+'.txt');
      }
      setStatus('Conversion finished. If multiple PDF pages were converted, they were bundled into a ZIP archive.');
    }catch(error){setStatus(error.message||'Conversion failed.',true);}
    finally{updateControls();}
  }
  function escapeHtml(s){return s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  async function textToPdf(text,name){
    if(!window.jspdf?.jsPDF)throw new Error('PDF export library did not load. Check your connection.');
    const {jsPDF}=window.jspdf,pdf=new jsPDF({unit:'pt',format:'a4'}),margin=42,width=pdf.internal.pageSize.getWidth()-84,lineHeight=14;
    const lines=pdf.splitTextToSize(text,width);let y=margin;for(const line of lines){if(y>pdf.internal.pageSize.getHeight()-margin){pdf.addPage();y=margin;}pdf.text(line,margin,y);y+=lineHeight;}pdf.save(name.replace(/\.[^.]+$/,'')+'.pdf');
  }
  document.querySelectorAll('.source-tab').forEach(tab=>tab.addEventListener('click',()=>{const local=tab.dataset.source==='local';document.querySelectorAll('.source-tab').forEach(b=>{b.classList.toggle('active',b===tab);b.setAttribute('aria-selected',String(b===tab));});$('#local-source').classList.toggle('hidden',!local);$('#url-source').classList.toggle('hidden',local);}));
  // Capture file selection centrally to avoid label/bubbling inconsistencies.
  document.addEventListener('change',e=>{
    if(e.target!==fileInput)return;
    const selected=Array.from(fileInput.files||[]);
    if(!selected.length){setStatus('No file was selected.',true);return;}
    try{
      addFiles(selected);
      fileInput.value='';
    }catch(error){
      setStatus('The file was selected, but OmniFile could not add it: '+(error.message||'Unknown error.'),true);
      console.error('OmniFile file selection failed:',error);
    }
  },true);
  ['dragenter','dragover'].forEach(n=>dropZone.addEventListener(n,e=>{e.preventDefault();dropZone.classList.add('dragover');}));
  ['dragleave','drop'].forEach(n=>dropZone.addEventListener(n,e=>{e.preventDefault();dropZone.classList.remove('dragover');}));
  dropZone.addEventListener('drop',e=>addFiles(e.dataTransfer.files));
  $('#clear-files').addEventListener('click',()=>{files=[];selectedIndex=-1;clearPreview();previewSection.classList.add('hidden');renderFiles();updateControls();setStatus('File list cleared.');});
  previewAction.addEventListener('click',()=>showPreview(selectedFile()).catch(e=>setStatus(e.message,true)));
  convertAction.addEventListener('click',convertSelected);
  $('#close-preview').addEventListener('click',()=>{clearPreview();previewSection.classList.add('hidden');});
  $('#url-form').addEventListener('submit',async e=>{e.preventDefault();const url=$('#url-input').value.trim();setStatus('Fetching file from URL…');try{const res=await fetch(url);if(!res.ok)throw new Error('The URL returned HTTP '+res.status+'.');const blob=await res.blob();const name=decodeURIComponent(new URL(url).pathname.split('/').pop()||'download');addFiles([new File([blob],name,{type:blob.type||''})]);}catch(err){setStatus('Could not fetch this URL. It may block cross-origin requests (CORS), require sign-in, or not be a direct file link. '+err.message,true);}});
  window.addEventListener('beforeunload',clearPreview);ensurePreviewTools();updateControls();
})();