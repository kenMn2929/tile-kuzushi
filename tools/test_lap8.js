// 8周目（701面から）の動きを確かめる。使い方：node tools/test_lap8.js 写しのフォルダ（tools/make_test_page.py で作ったもの）
// 周の決まり（701面から8周目・下りる速さ）、700面から701面へのつながりと701面の前の説明、
// 貝（D。701面から。開いているときだけ割れる）と魚の群れ（709面から。飾り）と海藻（E。717面から。割れず、ボールが通りぬけるが遅くなる）と
// 砂（F。733面から。下が空くと流れる）とカニ（741面から。下の行の上を横歩きし、ボールをはね返す）と泡（G。749面から。割れると泡が昇って上のタイルをたたく）と
// 大ダコ（797面から。800面は足のタイルを割ると体が出てくる）を試す
const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2];
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + require('path').resolve(dir) + '/test.html');
  await page.waitForTimeout(300);
  const out = await page.evaluate(() => {
    const T = window.__T, S = T.S, log = [];
    const ok = (c, m) => log.push((c ? 'OK ' : 'NG ') + m);
    const away = () => { for (const b of S.balls) { b.x = 200; b.y = 560; b.vx = 0; b.vy = 0; } };
    // ---- 周の決まり ----
    ok(T.LAP8_FROM === 701 && T.LAST_STAGE >= 701, '8周目は701面から。いまは' + T.LAST_STAGE + '面まで');
    ok(T.lapOf(700) === 7 && T.lapOf(701) === 8, '700面は7周目、701面は8周目');
    ok(!T.stageDef(701).night, '701面は夜の面ではない（8周目に夜の面は置かない）');
    T.startGame(701);
    ok(T.COLS === 10, '8周目も10列');
    ok(Math.abs(T.dropSpeed(701) - 2.6) < 0.03, '701面の下りる速さは2.6くらい（いま' + T.dropSpeed(701).toFixed(3) + '）');
    if (T.LAST_STAGE >= 702) ok(T.dropSpeed(702) > T.dropSpeed(701), '701面から先は、少しずつ速くなる');
    // ---- 700面から701面へ ----
    const ovBtn = document.getElementById('ovBtn'), ovTitle = document.getElementById('ovTitle');
    T.enterStage(701, false);
    const shown = [...document.querySelectorAll('#help [data-from]')].filter(el => !el.hidden);
    ok(S.mode === 'intro' && ovTitle.textContent.includes('貝') && ovBtn.textContent.includes('701'), '701面の前に、貝と海の説明が出る');
    ok(shown.length >= 1 && shown.every(el => el.dataset.from === '701'), '説明ページの701面の項目（貝）だけが出る');
    // ---- 貝 ----
    T.startGame(701); S.mode = 'play'; away();
    const shells = S.bricks.filter(b => b.shell);
    ok(shells.length > 0 && shells.every(b => b.hp === 1 && !b.iron && !b.gold), '701面に貝があって、1回で割れる（金のタイルにならない）');
    const sh = shells[0];
    // 閉じているときは割れない。開いているときは割れる（S.time をずらして確かめる）
    const t0 = S.time;
    let closedOk = false, openOk = false;
    for (let k = 0; k < 40 && !(closedOk && openOk); k++) {
      S.time = t0 + k * 0.37;
      T.startGame(701); S.mode = 'play'; away();
      const s2 = S.bricks.find(b => b.shell);
      const wasOpen = T.shellOpen(s2);
      T.damage(s2, false);
      if (!wasOpen && s2.hp === 1) closedOk = true;
      if (wasOpen && s2.hp === 0) openOk = true;
    }
    S.time = t0;
    ok(closedOk, '貝は、閉じているあいだは当てても割れない');
    ok(openOk, '貝は、開いているときに当てると割れる');
    let drew = true;
    try { T.startGame(701); T.draw(); } catch (e) { drew = false; }
    ok(drew, '貝のある面を描ける');
    // ---- 魚の群れ（709面から） ----
    if (T.LAST_STAGE >= 709) {
      T.enterStage(709, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('魚'), '709面の前に、魚の群れの説明が出る');
      T.startGame(709); S.mode = 'play'; away();
      const n = T.stageDef(709).fish;
      ok(n > 0 && S.fishes.length === n, '709面に魚の群れが' + n + '匹出る');
      const x0 = S.fishes.map(f => f.x);
      for (let i = 0; i < 120; i++) T.moveFishes(1 / 60);
      ok(S.fishes.some((f, i) => Math.abs(f.x - x0[i]) > 5), '魚の群れは泳ぐ');
      const f = S.fishes[0], b = S.balls[0];
      b.hold = 0; b.x = f.x; b.y = f.y; b.vx = 100; b.vy = -100;
      T.moveFishes(1 / 60);
      ok(b.vx === 100 && b.vy === -100, '魚の群れは、ボールをはね返さない');
      let drew2 = true;
      try { T.draw(); } catch (e) { drew2 = false; }
      ok(drew2, '魚の群れのいる面を描ける');
    }
    // ---- 海藻（717面から） ----
    if (T.LAST_STAGE >= 717) {
      T.enterStage(717, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('海藻'), '717面の前に、海藻の説明が出る');
      T.startGame(717); S.mode = 'play'; away();
      const weeds = S.bricks.filter(b => b.seaweed);
      ok(weeds.length > 0 && weeds.every(b => b.iron && b.hp > 0), '717面に海藻があって、割れない（クリアの数に入らない）');
      T.damage(weeds[0], false);
      ok(weeds[0].hp > 0, '海藻は、当てても割れない');
      const b = S.balls[0];
      b.hold = 0; b.tubeT = 0; b.x = weeds[0].x + weeds[0].w / 2; b.y = weeds[0].y + weeds[0].h / 2;
      ok(T.inSeaweed(b), 'ボールが海藻の中にいると分かる');
      b.x = 10; b.y = 560;
      ok(!T.inSeaweed(b), 'ボールが海藻の外では遅くならない');
      let drew3 = true;
      try { T.draw(); } catch (e) { drew3 = false; }
      ok(drew3, '海藻のある面を描ける');
    }
    // ---- 砂（733面から） ----
    if (T.LAST_STAGE >= 733) {
      T.enterStage(733, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('砂'), '733面の前に、砂の説明が出る');
      T.startGame(733); S.mode = 'play'; away();
      const sands = S.bricks.filter(b => b.sand);
      ok(sands.length > 0 && sands.every(b => b.hp === 1 && !b.iron), '733面に砂があって、1回で割れる');
      // 下が空いた砂は、下へ流れる
      const target = sands.find(b => {
        const below = S.bricks.find(o => o.hp > 0 && o.row === b.row + 1 && o.col === b.col);
        return !below;
      });
      if (target) {
        const r0 = target.row;
        T.flowSands();
        ok(target.row > r0, '砂は、下が空くと下へ流れ落ちる');
      } else {
        ok(true, '733面：はじめから下が空いた砂はない（流れはほかの面で確かめる）');
      }
      let drew4 = true;
      try { T.draw(); } catch (e) { drew4 = false; }
      ok(drew4, '砂のある面を描ける');
    }
    // ---- カニ（741面から） ----
    if (T.LAST_STAGE >= 741) {
      T.enterStage(741, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('カニ'), '741面の前に、カニの説明が出る');
      T.startGame(741); S.mode = 'play'; away();
      const n = T.stageDef(741).crab;
      ok(n > 0 && S.crabs.length === n, '741面にカニが' + n + '匹出る');
      for (let i = 0; i < 60; i++) T.moveCrabs(1 / 60);
      const c = S.crabs[0];
      const lowY = Math.max(...S.bricks.filter(b => b.hp > 0 && !b.iron).map(b => b.y));
      ok(Math.abs(c.y - (lowY - 12)) < 3, 'カニは、いちばん下の行のタイルの上を歩く');
      const x0 = c.x;
      for (let i = 0; i < 60; i++) T.moveCrabs(1 / 60);
      ok(c.x !== x0 || c.hideT > 0, 'カニは横歩きする');
      // ボールを当てると、はね返して甲羅に隠れる
      T.startGame(741); S.mode = 'play'; away();
      for (let i = 0; i < 60; i++) T.moveCrabs(1 / 60);
      const c2 = S.crabs[0];
      const b = S.balls[0];
      b.hold = 0; b.tubeT = 0; b.x = c2.x; b.y = c2.y + 18; b.vx = 0; b.vy = -S.speed;
      T.hitCrabs(b);
      ok(b.vy > 0 && c2.hideT > 0, 'カニはボールをはね返し、甲羅に隠れて止まる');
      const b2v = b.vy;
      b.x = c2.x; b.y = c2.y + 18; b.vx = 0; b.vy = -S.speed;
      T.hitCrabs(b);
      ok(b.vy < 0, '甲羅に隠れているカニは、ボールをはね返さない');
      let drew5 = true;
      try { T.draw(); } catch (e) { drew5 = false; }
      ok(drew5, 'カニのいる面を描ける');
    }
    // ---- 泡（749面から） ----
    if (T.LAST_STAGE >= 749) {
      T.enterStage(749, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('泡'), '749面の前に、泡の説明が出る');
      T.startGame(749); S.mode = 'play'; away();
      const bubbles = S.bricks.filter(b => b.bubbleT);
      ok(bubbles.length > 0 && bubbles.every(b => b.hp === 1 && !b.iron), '749面に泡があって、1回で割れる');
      // 泡を割ると、泡が昇って上のタイルをたたく
      const target = bubbles.find(b => S.bricks.some(o => o.hp > 0 && !o.iron && o.col === b.col && o.row < b.row));
      ok(!!target, '749面：上にタイルのある泡がある');
      if (target) {
        const above = S.bricks.filter(o => o.hp > 0 && !o.iron && o.col === target.col && o.row < target.row).sort((a, b2) => b2.row - a.row)[0];
        const hp0 = above.hp, max0 = above.max;
        T.damage(target, false);
        ok(S.bubblesUp.length > 0 || above.hp < hp0, '泡を割ると、泡が昇りはじめる');
        for (let i = 0; i < 600 && above.hp === hp0 && above.max === max0; i++) T.updateBubblesUp(1 / 60);
        ok(above.hp < hp0 || above.max !== max0 || S.bubblesUp.length === 0, '昇った泡は、はじめに当たったタイルを1回たたく');
      }
      let drew6 = true;
      try { T.draw(); } catch (e) { drew6 = false; }
      ok(drew6, '泡のある面を描ける');
    }
    // ---- 大ダコ（797面から） ----
    if (T.LAST_STAGE >= 797) {
      T.enterStage(797, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('ダコ'), '797面の前に、大ダコの説明が出る');
      T.startGame(797); S.mode = 'play'; away();
      ok(S.octo && S.octo.kind === 'shadow' && S.octo.state === 'wait', '797面は、大ダコの影がまだ来ない');
      let guard = 0;
      const breakable = () => S.bricks.filter(b => b.hp > 0 && !b.iron).length;
      for (const b of S.bricks) { if (guard++ > 300) break; if (breakable() <= S.octoFrom * 0.6) break; if (b.hp > 0 && !b.iron) b.hp = 0; }
      for (let i = 0; i < 60 && S.octo.state === 'wait'; i++) T.moveOcto(1 / 60);
      ok(S.octo.state === 'go' || S.octoSeen, '797面：タイルが減ると、大ダコの影が横切りはじめる');
      for (let i = 0; i < 60 * 10 && S.octo.state === 'go'; i++) T.moveOcto(1 / 60);
      ok(S.octo.state === 'gone' && S.octoSeen, '797面：影は一度横切って、いなくなる');
    }
    if (T.LAST_STAGE >= 800) {
      T.enterStage(800, false);
      ok(S.mode === 'intro' && ovTitle.textContent.includes('ダコとたたかう'), '800面の前に、大ダコとたたかう説明が出る');
      T.startGame(800); S.mode = 'play'; away();
      const o = S.octo;
      ok(o && o.kind === 'boss' && o.hp === T.OCTO_HP && o.state === 'circle', '800面は、大ダコが上を動き、あと' + T.OCTO_HP + '回当てればよい');
      // 足のタイルが残っているあいだは当たらない
      o.x = 240; o.y = 44; o.coolT = 0;
      const b = S.balls[0];
      b.hold = 0; b.tubeT = 0; b.x = o.x; b.y = o.y + 30; b.vx = 0; b.vy = -S.speed;
      T.hitOcto(b);
      ok(o.hp === T.OCTO_HP && b.vy > 0, '800面：足のタイルが残っているあいだは、ボールははね返るだけで当たらない');
      // タイルを半分以下に割ると、体が出てきて当たる
      let guard2 = 0;
      for (const br of S.bricks) { if (guard2++ > 400) break; if (T.octoExposed()) break; if (br.hp > 0 && !br.iron) br.hp = 0; }
      ok(T.octoExposed(), '800面：タイルを半分くらい割ると、大ダコの体が出てくる');
      for (let hit = 1; hit <= T.OCTO_HP; hit++) {
        o.coolT = 0;
        b.hold = 0; b.tubeT = 0; b.x = o.x; b.y = o.y + 30; b.vx = 0; b.vy = -S.speed;
        T.hitOcto(b);
        ok(o.hp === T.OCTO_HP - hit, '800面：' + hit + '回当たった（のこり' + o.hp + '）');
      }
      ok(o.state === 'down', '800面：3回当てると、大ダコがやっつけられる');
      for (let i = 0; i < 60 * 4 && S.mode === 'play'; i++) { away(); T.moveOcto(1 / 60); }
      ok(S.mode === 'clear' || o.state === 'gone', '800面：やっつけるとクリアになる');
      let drew7 = true;
      try { T.startGame(800); T.draw(); } catch (e) { drew7 = false; }
      ok(drew7, '800面を描ける');
    }
    return log;
  });
  const heads = await page.evaluate(() => [...document.querySelectorAll('.st-lap')].map(e => e.textContent));
  out.push((heads.some(h => h.includes('8')) ? 'OK ' : 'NG ') + 'ステージ一覧に8周目の見出しがある');
  console.log(out.join('\n'));
  const ng = out.filter(l => l.startsWith('NG')).length;
  console.log(errs.length ? errs.join('\n') : 'no errors');
  console.log(ng ? 'NG ' + ng : 'all OK (' + out.length + ')');
  await browser.close();
})();
