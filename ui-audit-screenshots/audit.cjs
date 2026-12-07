const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(path.join(process.env.TEMP, 'lyftd-ui-audit-runner/node_modules/playwright'));
const AxeBuilder = require(path.join(process.env.TEMP, 'lyftd-ui-audit-runner/node_modules/@axe-core/playwright')).default;
const root = process.cwd();
const output = path.join(root, 'ui-audit-screenshots');
fs.mkdirSync(output, {recursive:true});
const quickMode = process.argv.includes('--quick');
const authStatePath = path.join(output, 'auth-state.json');
const authStateLoaded = fs.existsSync(authStatePath);
const base = (process.env.AUDIT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const authStateOrigins = authStateLoaded ? (JSON.parse(fs.readFileSync(authStatePath, 'utf8')).origins || []).map(entry => entry.origin) : [];
const authStateOriginMatchesBase = authStateOrigins.includes(new URL(base).origin);
const allViewports = [
  {name:'desktop', width:1440, height:900, dpr:1, mobile:false},
  {name:'mobile', width:390, height:844, dpr:3, mobile:true},
];
const allStates = [
  {name:'light', theme:'light', contrast:'false', font:'normal'},
  {name:'dark', theme:'dark', contrast:'false', font:'normal'},
  {name:'high-contrast', theme:'light', contrast:'true', font:'normal'},
  {name:'extra-large-text', theme:'light', contrast:'false', font:'extra-large'},
];
const viewports = allViewports;
const states = quickMode ? allStates.filter(state => ['light','high-contrast'].includes(state.name)) : allStates;
const routes = [
  {name:'home', path:'/dashboard'}, {name:'courses', path:'/courses'},
  {name:'course-unit-reader', path:'/courses/module-1/units/unit-1'},
  {name:'mentors', path:'/mentors'}, {name:'life-lessons', path:'/life-lessons'},
  {name:'your-key', path:'/your-key'}, {name:'profile-settings', path:'/profile'}, {name:'faq', path:'/faq'},
];
const report = {startedAt:new Date().toISOString(), base, static:{}, browser:{authStateLoaded,authStateOriginMatchesBase,readerProgressWriteEnabled:process.env.AUDIT_ALLOW_PROGRESS_WRITE==='1', viewports,states,routes:[],interactions:[],consoleErrors:[],failedRequests:[],axeViolations:[]}};
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(path.join(dir,d.name)):[path.join(dir,d.name)]);}
const files=walk(path.join(root,'src/app')).filter(f=>/\.(html|ts|css|scss)$/.test(f));
const stat={filesScanned:files.length,fontFamilyOccurrences:[],hardcodedFontPx:[],lightBackgrounds:[],roundingAndPadding:{rounding:{},padding:{}}};
for(const file of files){const rel=path.relative(root,file).replaceAll('\\','/');const lines=fs.readFileSync(file,'utf8').split(/\r?\n/);lines.forEach((line,i)=>{
  if(/font-family\s*:/.test(line)||/\bfont-(?:sans|serif|mono|display)\b/.test(line)) stat.fontFamilyOccurrences.push({file:rel,line:i+1,text:line.trim().slice(0,220)});
  if(/font-size\s*:[^;]*(?:px|pt)\b/i.test(line)||/text-\[\s*\d+(?:\.\d+)?px\s*\]/i.test(line)) stat.hardcodedFontPx.push({file:rel,line:i+1,text:line.trim().slice(0,220)});
  if(/#(?:fff(?:fff)?)(?![\da-f])/i.test(line)||/\bbg-white(?:\b|\/)/.test(line)||/background(?:-color)?\s*:[^;]*\bwhite\b/i.test(line)||/rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)/i.test(line)) stat.lightBackgrounds.push({file:rel,line:i+1,text:line.trim().slice(0,220)});
  for(const m of line.matchAll(/\brounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full|\[[^\]]+\]))?/g)){const k=m[0];stat.roundingAndPadding.rounding[k]=(stat.roundingAndPadding.rounding[k]||0)+1;}
  for(const m of line.matchAll(/\b(?:p|px|py|pt|pb|pl|pr|ps|pe)-(?:\d+(?:\.\d+)?|px|\[[^\]]+\])/g)){const k=m[0];stat.roundingAndPadding.padding[k]=(stat.roundingAndPadding.padding[k]||0)+1;}
});}
const routesText=fs.readFileSync(path.join(root,'src/app/app.routes.ts'),'utf8');
stat.angularRoutes=[...routesText.matchAll(/\{\s*path:\s*'([^']+)'[^}]*?(?:canActivate:\s*\[([^\]]+)\])?/gs)].map(m=>({path:m[1],guard:m[2]||null}));
stat.guards=[...routesText.matchAll(/canActivate:\s*\[([^\]]+)\]/g)].map(m=>m[1]);
stat.dialogMarkupCount=files.reduce((n,f)=>n+(fs.readFileSync(f,'utf8').match(/role=["']dialog["']/g)||[]).length,0);
stat.escapeCloseHandlers=files.reduce((n,f)=>n+(fs.readFileSync(f,'utf8').match(/(?:HostListener\([^\n]*keydown\.escape|keydown\.escape)/g)||[]).length,0);
stat.fontFamilyOccurrencesCount=stat.fontFamilyOccurrences.length;stat.hardcodedFontPxCount=stat.hardcodedFontPx.length;stat.lightBackgroundCount=stat.lightBackgrounds.length;
report.static=stat;
function rgba(s){const m=s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);if(!m)return null;let a=m[4]===undefined?1:parseFloat(m[4]);if(m[4]?.endsWith('%'))a/=100;return [+m[1],+m[2],+m[3],a];}
function luminance(c){const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
function ratio(fg,bg){const l1=luminance(fg),l2=luminance(bg);return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);}
async function metrics(page){return await page.evaluate(()=>{
 const root=document.documentElement, els=[...document.querySelectorAll('body *')];
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&parseFloat(s.opacity||'1')>.02};
 const describe=el=>{let x=el.tagName.toLowerCase();if(el.id)x+='#'+el.id;const c=[...el.classList].slice(0,3);if(c.length)x+='.'+c.join('.');return x.slice(0,150)};
 const palette={},fonts={},contrasts=[],clipped=[],smallButtons=[];
 const colorKey=(s)=>`${s.fontFamily}|${s.fontSize}|${s.color}|${s.bg}`;
 const parse=(s)=>{const m=s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);if(!m)return null;let a=m[4]===undefined?1:parseFloat(m[4]);if(m[4]?.endsWith('%'))a/=100;return [+m[1],+m[2],+m[3],a]};
 const lum=c=>{const a=c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]};
 for(const el of els){if(!visible(el))continue;const text=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').replace(/\s+/g,' ').trim();const s=getComputedStyle(el);if(text){let bg=[255,255,255,1],unknown=false;for(let p=el;p&&p!==document.documentElement;p=p.parentElement){const ps=getComputedStyle(p);if(ps.backgroundImage&&ps.backgroundImage!=='none'){unknown=true;break}const b=parse(ps.backgroundColor);if(b&&b[3]>.98){bg=b;break}if(b&&b[3]>0){for(let i=0;i<3;i++)bg[i]=b[i]*b[3]+bg[i]*(1-b[3])}}const fg=parse(s.color);const key=`${s.fontFamily}|${s.fontSize}|${s.color}|rgba(${bg.slice(0,3).join(',')},1)`;palette[key]=(palette[key]||0)+1;fonts[`${s.fontFamily}|${s.fontSize}`]=(fonts[`${s.fontFamily}|${s.fontSize}`]||0)+1;if(!unknown&&fg){const r=(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);const fs=parseFloat(s.fontSize),bold=parseInt(s.fontWeight,10)>=700,threshold=(fs>=24||(bold&&fs>=18.67))?3:4.5;if(r<threshold)contrasts.push({selector:describe(el),text:text.slice(0,80),ratio:+r.toFixed(2),threshold,fg:s.color,bg:`rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,fontSize:s.fontSize,fontFamily:s.fontFamily})}}
  if((s.overflow==='hidden'||s.overflowY==='hidden'||s.overflowX==='hidden')&&(el.scrollHeight>el.clientHeight+3||el.scrollWidth>el.clientWidth+3)&&text)clipped.push({selector:describe(el),text:text.slice(0,90),client:`${el.clientWidth}x${el.clientHeight}`,scroll:`${el.scrollWidth}x${el.scrollHeight}`});
  if(el.matches('button,[role=button],a[href]')){const r=el.getBoundingClientRect();if(r.width<44||r.height<44)smallButtons.push({selector:describe(el),text:(el.innerText||el.getAttribute('aria-label')||'').trim().slice(0,65),size:`${Math.round(r.width)}x${Math.round(r.height)}`})}
 }
 return {viewport:{width:innerWidth,height:innerHeight,scrollWidth:root.scrollWidth,scrollHeight:root.scrollHeight,horizontalOverflow:root.scrollWidth>innerWidth+1},palette:Object.entries(palette).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([key,count])=>({key,count})),fonts:Object.entries(fonts).sort((a,b)=>b[1]-a[1]).slice(0,25).map(([key,count])=>({key,count})),lowContrast:contrasts.sort((a,b)=>a.ratio-b.ratio).slice(0,30),lowContrastCount:contrasts.length,clipped:clipped.slice(0,30),clippedCount:clipped.length,smallButtons:smallButtons.slice(0,40),smallButtonCount:smallButtons.length};
});}
async function auditPage(page,view,state,route,suffix=''){
 if(new URL(page.url()).pathname!==route.path) await page.goto(base+route.path,{waitUntil:'domcontentloaded',timeout:30000}).catch(()=>{});
 await page.locator('app-root').waitFor({timeout:25000}).catch(()=>{});
 await page.waitForTimeout(quickMode ? 50 : 350);
 const actualPath=new URL(page.url()).pathname;
 const metric=await metrics(page);
 const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze().catch(e=>({violations:[],error:e.message}));
 const violations=(axe.violations||[]).map(v=>({id:v.id,impact:v.impact,help:v.help,nodes:v.nodes.slice(0,8).map(n=>({target:n.target,summary:n.failureSummary?.slice(0,400)})),nodeCount:v.nodes.length}));
 const name=`${view.name}_${state.name}_${route.name}${suffix?`_${suffix}`:''}`;
 if(!quickMode) await page.screenshot({path:path.join(output,name+'.png'),fullPage:true,scale:'device',animations:'disabled',timeout:60000}).catch(e=>report.browser.screenshotErrors.push({name,error:e.message}));
 const item={name,viewport:view.name,state:state.name,requestedPath:route.path,actualPath,title:await page.title(),headings:(await page.locator('h1,h2,h3').allTextContents()).map(x=>x.trim()).filter(Boolean).slice(0,20),dialogs:await page.locator('[role=dialog]:visible').count(),contentSnippet:(await page.locator('main').innerText().catch(()=>'' )).slice(0,250),metric,violations,axeError:axe.error||null};
 report.browser.routes.push(item);for(const v of violations)report.browser.axeViolations.push({page:name,...v});return item;
}
report.browser.screenshotErrors=[];
async function auditReaderLanguages(page,view,state){
 const result={type:'course-unit-reader-language-audit',viewport:view.name,state:state.name,authenticatedStateLoaded:authStateLoaded,authStateOriginMatchesBase,readerReached:false,gated:false,languages:[],completion:{status:'skipped',reason:'Set AUDIT_ALLOW_PROGRESS_WRITE=1 with an authenticated test learner to exercise the progress write.'}};
 await page.goto(base+'/courses/module-1/units/unit-1',{waitUntil:'domcontentloaded',timeout:30000}).catch(()=>{});
 await page.locator('app-root').waitFor({timeout:quickMode?8000:25000}).catch(()=>{}); await page.waitForTimeout(quickMode?50:500);
 const reader=page.locator('app-course-unit');
 result.readerReached=await reader.count()>0 && await page.getByRole('heading',{name:/Tier \d+ course access required/i}).count()===0;
 result.gated=!result.readerReached;
 if(!result.readerReached){result.actualPath=new URL(page.url()).pathname;result.gateMessage=(await page.locator('main,app-root').innerText().catch(()=>'' )).slice(0,250);report.browser.interactions.push(result);return;}
 const select=page.getByRole('combobox',{name:'Choose reading language'});
 const targets=[{code:'en',label:'English'},{code:'sw',label:'Swahili'},{code:'zh-CN',label:'Mandarin'}];
 for(const target of targets){
  const option=select.locator(`option[value="${target.code}"]`), available=await select.count()>0 && await option.count()>0;
  let selectedValue=null, selectedLabel=null, title='', suffixFound=false, auditName=null, fallbackNotice=false;
  if(available){await select.selectOption(target.code).catch(()=>{});await page.waitForTimeout(quickMode?50:400);selectedValue=await select.inputValue().catch(()=>null);selectedLabel=await select.locator('option:checked').textContent().catch(()=>null);}
  const headings=await page.locator('app-course-unit h1,app-course-unit h2').allTextContents().catch(()=>[]);title=headings.map(x=>x.trim()).filter(Boolean).join(' | ');
  fallbackNotice=await page.getByText(/reading is shown because this unit is not yet translated/i).count()>0;
  suffixFound=/\b(?:KURASA\s*\d+|\d+\s*PAGES?)\s*$/i.test(title);
  if(available){const route={name:'course-unit-reader',path:'/courses/module-1/units/unit-1'};const item=await auditPage(page,view,state,route,`reader-${target.label.toLowerCase().replace(/\s+/g,'-')}`);auditName=item.name;}
  result.languages.push({code:target.code,label:target.label,optionAvailable:available,selectedValue,selectedLabel,selectionMatches:available?selectedValue===target.code:null,translationFallbackNotice:fallbackNotice,title,titleHasPageCountSuffix:suffixFound,auditName});
 }
 if(process.env.AUDIT_ALLOW_PROGRESS_WRITE==='1'){
  const completionButton=page.getByRole('button',{name:/Mark unit completed|Completed.*tap to undo/i});
  if(await completionButton.count()){
   const before=await completionButton.getAttribute('aria-pressed');
   await completionButton.click(); await page.waitForTimeout(500);
   const after=await page.getByRole('button',{name:/Mark unit completed|Completed.*tap to undo/i}).getAttribute('aria-pressed').catch(()=>null);
   result.completion={status:after!==before?'passed':'failed',before,after,restored:false};
   if(after!==before){await page.getByRole('button',{name:/Mark unit completed|Completed.*tap to undo/i}).click().catch(()=>{});await page.waitForTimeout(300);result.completion.restored=await page.getByRole('button',{name:/Mark unit completed|Completed.*tap to undo/i}).getAttribute('aria-pressed').catch(()=>null)===before;}
  }else result.completion={status:'unavailable',reason:'Completion control is absent; course media/progress access may be restricted.'};
 }
 report.browser.interactions.push(result);
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1248/chrome-win64/chrome.exe')});
 for(const view of viewports){for(const state of states){
  const contextOptions={viewport:{width:view.width,height:view.height},deviceScaleFactor:view.dpr,isMobile:view.mobile,hasTouch:view.mobile};
  if(authStateLoaded) contextOptions.storageState='ui-audit-screenshots/auth-state.json';
  const context=await browser.newContext(contextOptions);
  await context.addInitScript(({theme,contrast,font})=>{try{localStorage.setItem('belyftd_theme',theme);localStorage.setItem('belyftd_contrast',contrast);localStorage.setItem('belyftd_font_size',font);localStorage.setItem('tourCompleted','true');localStorage.setItem('belyftd_hide_app_tour','true');}catch{}},{theme:state.theme,contrast:state.contrast,font:state.font});
  const page=await context.newPage();page.setDefaultTimeout(2500);page.setDefaultNavigationTimeout(30000);
  page.on('pageerror',e=>report.browser.consoleErrors.push({type:'pageerror',message:e.message,viewport:view.name,state:state.name}));
  page.on('console',m=>{if(m.type()==='error')report.browser.consoleErrors.push({type:'console',message:m.text().slice(0,350),viewport:view.name,state:state.name})});
  page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))report.browser.failedRequests.push({url:(()=>{try{const u=new URL(r.url());return u.origin+u.pathname}catch{return 'invalid'}})(),error:r.failure()?.errorText||'failed',viewport:view.name,state:state.name})});
  for(const route of (quickMode ? routes.filter(x=>x.name==='course-unit-reader') : routes)){if(!quickMode)await auditPage(page,view,state,route);if(route.name==='course-unit-reader')await auditReaderLanguages(page,view,state);}
  if(quickMode){await context.close();continue;}
  // Message library open + search flow.
  await page.goto(base+'/your-key',{waitUntil:'domcontentloaded'}).catch(()=>{});await page.locator('app-root').waitFor({timeout:25000}).catch(()=>{});await page.waitForTimeout(500);
  const library=page.getByRole('button',{name:/Browse & Search Daily Messages/});
  const lib={viewport:view.name,state:state.name,opened:false,searchResultCount:0,emptyState:false};
  if(await library.count()){await library.first().click().catch(()=>{});await page.waitForTimeout(350);lib.opened=await page.locator('#message-library').count()>0;const search=page.getByRole('textbox',{name:/Search messages by keyword or topic/});if(await search.count()){await search.fill('hope').catch(()=>{});await page.waitForTimeout(350);lib.searchResultCount=await page.locator('#message-library li').count();lib.emptyState=(await page.locator('#message-library').innerText().catch(()=>'' )).includes('No messages match');}const pseudo={name:'your-key-message-search',path:'/your-key'};await auditPage(page,view,state,pseudo,'message-search');}
  report.browser.interactions.push({type:'your-key-message-library-search',...lib});
  // Profile wizard: enter the flow with isolated local storage; do not finish/save the profile.
  await page.goto(base+'/profile',{waitUntil:'domcontentloaded'}).catch(()=>{});await page.locator('app-root').waitFor({timeout:25000}).catch(()=>{});await page.waitForTimeout(400);
  const edit=page.getByRole('button',{name:/Edit onboarding focus area/}).first();const wiz={viewport:view.name,state:state.name,opened:false,step1To2:false,step2To3:false,backTo2:false,closed:false};
  if(await edit.count()){await edit.click().catch(()=>{});await page.waitForTimeout(250);wiz.opened=await page.locator('#post-auth-onboarding-wizard').count()>0;}
  if(wiz.opened){const modal=page.locator('#post-auth-onboarding-wizard');const selects=modal.locator('select');if(await selects.count()>=4){await selects.nth(0).selectOption({index:1}).catch(()=>{});await selects.nth(1).selectOption({index:1}).catch(()=>{});await selects.nth(2).selectOption({index:1}).catch(()=>{});}
   await auditPage(page,view,state,{name:'profile-wizard-step-1',path:'/profile'},'wizard-step-1');
   await modal.getByRole('button',{name:'Continue'}).click().catch(()=>{});await page.waitForTimeout(180);wiz.step1To2=(await modal.innerText().catch(()=>'' )).includes('Step 2 of 3');
   if(wiz.step1To2){const focus=modal.getByRole('button',{name:/Coding & Tech/}).first();if(await focus.count())await focus.click().catch(()=>{});await modal.getByRole('button',{name:'Continue'}).click().catch(()=>{});await page.waitForTimeout(180);wiz.step2To3=(await modal.innerText().catch(()=>'' )).includes('Step 3 of 3');if(wiz.step2To3){await modal.getByRole('button',{name:'Back'}).click().catch(()=>{});await page.waitForTimeout(120);wiz.backTo2=(await modal.innerText().catch(()=>'' )).includes('Step 2 of 3');}}
   await page.keyboard.press('Escape').catch(()=>{});await page.waitForTimeout(300);wiz.closed=await page.locator('#post-auth-onboarding-wizard').count()===0;
  }
  report.browser.interactions.push({type:'profile-wizard-flow',...wiz});
  // App tour Next/Back/close flow; Skip only updates this isolated context's local state.
  await page.goto(base+'/dashboard',{waitUntil:'domcontentloaded'}).catch(()=>{});await page.locator('app-root').waitFor({timeout:25000}).catch(()=>{});await page.waitForTimeout(350);
  const tourButton=page.getByRole('button',{name:/Replay App Tour/}).first();const tour={viewport:view.name,state:state.name,opened:false,nextTo2:false,backTo1:false,closed:false};
  if(await tourButton.count()){await tourButton.click().catch(()=>{});await page.waitForTimeout(250);tour.opened=await page.locator('#feature-tour-panel').count()>0;}
  if(tour.opened){await auditPage(page,view,state,{name:'app-tour',path:'/dashboard'},'tour-step-1');const panel=page.locator('#feature-tour-panel');await panel.getByRole('button',{name:/Next/}).click().catch(()=>{});await page.waitForTimeout(120);tour.nextTo2=(await panel.innerText().catch(()=>'' )).includes('Step 2 of 8');await panel.getByRole('button',{name:/Back/}).click().catch(()=>{});await page.waitForTimeout(120);tour.backTo1=(await panel.innerText().catch(()=>'' )).includes('Step 1 of 8');await page.keyboard.press('Escape').catch(()=>{});await page.waitForTimeout(300);tour.closed=await page.locator('#feature-tour-panel').count()===0;}
  report.browser.interactions.push({type:'app-tour-flow',...tour});
  await context.close();
 }}
 await browser.close();
 // Compact global summaries.
 const ids={};for(const x of report.browser.axeViolations){const k=x.id+'|'+x.impact;ids[k]=(ids[k]||0)+1}report.browser.axeViolationSummary=Object.entries(ids).map(([k,count])=>({id:k.split('|')[0],impact:k.split('|')[1],pageOccurrences:count})).sort((a,b)=>b.pageOccurrences-a.pageOccurrences);
 report.browser.metricsSummary={pages:report.browser.routes.length,horizontalOverflowPages:report.browser.routes.filter(x=>x.metric.viewport.horizontalOverflow).map(x=>x.name),lowContrastPageCount:report.browser.routes.filter(x=>x.metric.lowContrastCount>0).length,lowContrastSampleCount:report.browser.routes.reduce((n,x)=>n+x.metric.lowContrastCount,0),smallTargetPageCount:report.browser.routes.filter(x=>x.metric.smallButtonCount>0).length,smallTargetSampleCount:report.browser.routes.reduce((n,x)=>n+x.metric.smallButtonCount,0),clippedTextPageCount:report.browser.routes.filter(x=>x.metric.clippedCount>0).length};
 const readerAudit=report.browser.interactions.filter(x=>x.type==='course-unit-reader-language-audit');
 fs.writeFileSync(path.join(output,'course-unit-reader-language-audit.json'),JSON.stringify({authStateLoaded,authStateOriginMatchesBase,results:readerAudit},null,2));
 fs.writeFileSync(path.join(output,'audit-report.json'),JSON.stringify(report,null,2));
 const summary={mode:quickMode?'quick':'full',screenshots:quickMode?0:report.browser.routes.length+report.browser.interactions.filter(x=>x.type==='your-key-message-library-search'&&x.opened||x.type==='profile-wizard-flow'&&x.opened||x.type==='app-tour-flow'&&x.opened).length,states:states.length,viewports:viewports.length,authStateLoaded,authStateOriginMatchesBase,axePages:report.browser.routes.length,axeViolationSummary:report.browser.axeViolationSummary,metricsSummary:report.browser.metricsSummary,interactionSummary:report.browser.interactions,consoleErrorCount:report.browser.consoleErrors.length,failedRequestCount:report.browser.failedRequests.length,failedRequests:report.browser.failedRequests.slice(0,12),static:{files:stat.filesScanned,fontFamilyOccurrences:stat.fontFamilyOccurrencesCount,hardcodedFontPx:stat.hardcodedFontPxCount,lightBackgrounds:stat.lightBackgroundCount,dialogs:stat.dialogMarkupCount,escapeCloseHandlers:stat.escapeCloseHandlers}};
 fs.writeFileSync(path.join(output,'audit-summary.json'),JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary,null,2));
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
