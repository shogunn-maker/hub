// iPhoneの大きさの画面で、メニュー(見出し)が画面を占める割合を測る。画面の写しは $PDFAPP_WORK/shot_phone_*.png
//   PHONE=375x553 で画面の大きさ、SHOT=名前 で写しの名前を変える
process.env.PDFAPP_TARGET='pdf-studio';
const {launch,WORK}=require('./harness');
const [W,H]=(process.env.PHONE||'390x664').split('x').map(Number),TAG=process.env.SHOT||'phone';
(async()=>{
  const {browser,page:p0}=await launch();
  // harness の差し替え(CDN)を使うため、同じブラウザに、指で操作する iPhone の大きさの画面を作り直す
  const {page}=await require('./harness').phone(browser,W,H);await p0.close();
  const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept());
  let ng=0;const ok=(l,c)=>{if(!c)ng++;console.log((c?'OK  ':'NG  ')+l);};
  await page.waitForTimeout(1800);
  await page.setInputFiles('#fAdd',[WORK+'/samples/form.pdf']);await page.waitForTimeout(1500);
  const shot=n=>page.screenshot({path:`${WORK}/shot_${TAG}_${n}.png`});
  const desk=await page.evaluate(()=>document.querySelector('#deskWrap').getBoundingClientRect().top);
  await shot('desk');ok(`製本デスク: 上のメニュー ${Math.round(desk)}px (${Math.round(desk/H*100)}%)`,desk/H<=0.22);
  const open=async name=>{await page.locator('.card .mnb').first().tap();await page.locator('#menuBtns button',{hasText:name}).tap();await page.waitForTimeout(2500);return page.frames().find(x=>x!==page.mainFrame());};
  const shut=async f=>{await f.locator('#embCancel').tap();await page.waitForTimeout(500);};
  const meas=async(f,n,lim)=>{await page.waitForTimeout(400);
    const r=await f.evaluate(()=>{const h=document.querySelector('#embHead').getBoundingClientRect(),d=document.querySelector('#pagewrap').getBoundingClientRect();
      const out=[...document.querySelectorAll('#embHead button,#embHead select,#embHead input')].filter(b=>{const r=b.getBoundingClientRect();return r.width>4&&r.height>4&&getComputedStyle(b).visibility!=='hidden';});
      return{bottom:h.bottom,page:d.top,pw:d.width,small:out.filter(b=>b.getBoundingClientRect().height<36&&b.type!=='checkbox'&&b.type!=='range').map(b=>b.id||b.textContent),over:document.documentElement.scrollWidth-innerWidth};});
    const top=await page.evaluate(()=>document.querySelector('#formFrame').getBoundingClientRect().top),t=top+r.bottom;
    await shot(n);ok(`${n}: メニュー ${Math.round(t)}px (${Math.round(t/H*100)}%) ページの上端 ${Math.round(top+r.page)}px 幅 ${Math.round(r.pw)}px 横はみ出し ${r.over} 小さいボタン ${r.small.length}`,t/H<=lim);};
  let f=await open('ページ編集');await meas(f,'edit_none',.22);
  const hh=()=>f.evaluate(()=>document.querySelector('#embHead').getBoundingClientRect().height),h0=await hh();
  await f.locator('#embMoreB').tap();await shot('edit_more');ok('「⋯」を押すと、設定・印刷・ヘルプ・拡大が出る',await f.locator('#embSet').isVisible()&&await f.locator('#embPrint').isVisible()&&await f.locator('#pzF').isVisible());
  await f.locator('#embHelp').tap();ok('ヘルプが開き、「⋯」は閉じる',await f.locator('#helpBox').isVisible()&&!await f.locator('#embSet').isVisible());await f.locator('#helpBox button').first().tap();
  const run=await f.evaluate(()=>{const r=document.querySelector('.run');if(!r)return null;const b=r.getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2};});
  // 文字の枠を選ぶ(マウス相当の操作で作り、指の表示にする)
  await f.evaluate(()=>{const D=window.pdfEditorDebug;D.addFix&&0;});
  const top=await page.evaluate(()=>document.querySelector('#formFrame').getBoundingClientRect().top);
  if(run){const c=await page.context().newCDPSession(page),pt=[{x:run.x,y:run.y+top}];await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt});await page.waitForTimeout(800);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(900);}
  ok('文字を長押しして、枠を選べる',await f.evaluate(()=>!!document.querySelector('.ibox.on')));
  await meas(f,'edit_text',.3);
  const h1=await hh();ok(`枠を選んでも、メニューの高さが変わらない(${h0}→${h1})`,Math.abs(h1-h0)<=1);
  await f.locator('#embAll').tap();await page.waitForTimeout(200);await shot('edit_all');
  ok('「▾」で、枠の道具が全部、画面の中に出る',await f.evaluate(()=>[...document.querySelectorAll('#selPanel button')].filter(b=>b.offsetWidth).every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})));
  await f.locator('#sBold').tap();ok('出した道具(太字)が効き、枠は選んだまま',await f.evaluate(()=>!!document.querySelector('.ibox.on [data-f1]')));
  await f.locator('#embAll').tap();
  await f.locator('#modeSeg [data-m=ocr]').tap();await meas(f,'edit_ocr',.3);ok('文字認識では、枠の道具は出ない',!await f.locator('#sBold').isVisible());
  await f.locator('#modeSeg [data-m=img]').tap();await meas(f,'edit_img',.3);
  await shut(f);
  f=await open('整形');await meas(f,'shape_pick',.3);
  for(const t of ['doc','flat','cut','tilt','rot']){await f.locator(`#shapeSeg [data-t=${t}]`).tap();await page.waitForTimeout(900);await meas(f,'shape_'+t,.35);await f.locator('#shBack').evaluate(e=>e.click()).catch(()=>{});await page.waitForTimeout(300);
    if(!(await f.locator('#shapeSeg').isVisible())){await f.evaluate(()=>{const b=[...document.querySelectorAll('#shBtns button')].find(x=>/戻る/.test(x.textContent));b&&b.click();});await page.waitForTimeout(300);}}
  await shut(f);
  f=await open('罫線');await meas(f,'rule',.3);
  await f.locator('#embAll').tap();await page.waitForTimeout(200);await shot('rule_all');ok('罫線編集の「▾」で、全部の道具が出る',await f.evaluate(()=>[...document.querySelectorAll('#optRule button')].filter(b=>b.offsetWidth).every(b=>b.getBoundingClientRect().right<=innerWidth)));
  ok('エラーなし '+errs.join(' / '),!errs.length);
  await browser.close();process.exit(ng?1:0);
})().catch(e=>{console.log('NG  '+e.message);process.exit(1);});
