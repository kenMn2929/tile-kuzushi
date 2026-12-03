// 9周目（801面から）の動きを確かめる。使い方：node tools/test_lap9.js 写しのフォルダ（tools/make_test_page.py で作ったもの）
// 周の決まり（801面から9周目・下りる速さは DROP_V6 のまま）、800面から801面へのつながりと801面の前の説明、
// 氷（I。801面から。はじめに当てると、ボールが進んでいた向きへ止まるまですべり、2回で割れる）を試す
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
    ok(T.LAP9_FROM === 801 && T.LAST_STAGE >= 801, '9周目は801面から。いまは' + T.LAST_STAGE + '面まで');
    ok(T.lapOf(800) === 8 && T.lapOf(801) === 9, '800面は8周目、801面は9周目');
    ok(!T.stageDef(801).night, '801面は夜の面ではない（9周目に夜の面は置かない）');
    T.startGame(801);
    ok(T.COLS === 10, '9周目も10列');
    ok(Math.abs(T.dropSpeed(801) - 2.8) < 1e-9 && Math.abs(T.dropSpeed(T.LAST_STAGE) - 2.8) < 1e-9, '9周目の下りる速さは2.8のまま（いま' + T.dropSpeed(801) + '）');
    ok(Math.abs(T.dropSpeed(799) - 2.8) < 1e-9 && T.dropSpeed(790) < 2.8, '8周目は799面で2.8まで上がる（いままでどおり）');
    // ---- 800面から801面へ ----
    const ovBtn = document.getElementById('ovBtn'), ovTitle = document.getElementById('ovTitle'), ovText = document.getElementById('ovText');
    T.startGame(800); S.mode = 'play'; away();
    let cleared = true;
    try { T.stageClear(); } catch (e) { cleared = false; }
    ok(cleared && ovBtn.textContent.includes('801'), '800面をクリアすると、全部クリアではなく801面へ進むボタンが出る（いま「' + ovBtn.textContent + '」）');
    ok(ovText && ovText.textContent.includes('9') && ovText.textContent.includes('北'), '800面のあとに、801面から9周目の知らせが出る');
    T.enterStage(801, false);
    const shown = [...document.querySelectorAll('#help [data-from]')].filter(el => !el.hidden);
    ok(S.mode === 'intro' && ovTitle.textContent.includes('氷') && ovBtn.textContent.includes('801'), '801面の前に、氷と冬の説明が出る');
    ok(shown.length >= 1 && shown.every(el => el.dataset.from === '801'), '説明ページの801面の項目（氷）だけが出る');
    // ---- 氷 ----
    T.startGame(801); S.mode = 'play'; away();
    const ices = S.bricks.filter(b => b.ice);
    ok(ices.length > 0 && ices.every(b => b.hp === 2 && b.max === 2 && !b.iron && !b.gold), '801面に氷があって、2回で割れる（金のタイルにならない）');
    // 4行目の左の氷（1列目）のとなりを空けて、左から当てる。右へすべり、次のタイルの手前で止まる
    const at = (r, c) => S.bricks.find(b => b.hp > 0 && b.row === r && b.col === c);
    const ice = at(4, 1);
    ok(ice && ice.ice, '801面の4行目・1列目は氷');
    for (const c of [2, 3]) { const b = at(4, c); if (b) b.hp = 0; }
    let stop = 2;
    while (stop + 1 < T.COLS && !at(4, stop + 1)) stop++;
    const ball = S.balls[0];
    ball.x = ice.x - S.ballR + 1; ball.y = ice.y + ice.h / 2; ball.vx = 300; ball.vy = -60;
    T.hitBricks(ball);
    ok(ice.col === stop && ice.row === 4, '氷を左から当てると、右へすべって' + stop + '列目で止まる（いま' + ice.col + '列目）');
    ok(ice.hp === 1, '1回目に当てると、すべってからひびが入る（のこり1）');
    ok(ball.vx < 0, 'ボールはふつうにはね返る');
    // 2回目は、すべらずに割れる
    const col2 = ice.col;
    T.damage(ice, false);
    ok(ice.hp === 0, '2回目で割れる');
    // すべる先がふさがっていれば、その場でひびが入る
    T.startGame(801); S.mode = 'play'; away();
    const ice2 = at(5, 0);
    ok(ice2 && ice2.ice && T.slideIce(ice2, 0, 1) === 0 && ice2.row === 5, '下が海のタイルでふさがった氷は、下へはすべらない');
    const ball2 = S.balls[0];
    ball2.x = ice2.x + ice2.w / 2; ball2.y = ice2.y - S.ballR + 1; ball2.vx = 40; ball2.vy = 300;
    T.hitBricks(ball2);
    ok(ice2.row === 5 && ice2.col === 0 && ice2.hp === 1, '上から当てても下がふさがっていれば、動かずにひびだけ入る');
    let drew = true;
    try { T.startGame(801); T.draw(); } catch (e) { drew = false; }
    ok(drew, '氷のある面を描ける');
    return log;
  });
  const heads = await page.evaluate(() => [...document.querySelectorAll('.st-lap')].map(e => e.textContent));
  out.push((heads.some(h => h.includes('9')) ? 'OK ' : 'NG ') + 'ステージ一覧に9周目の見出しがある');
  console.log(out.join('\n'));
  const ng = out.filter(l => l.startsWith('NG')).length;
  console.log(errs.length ? errs.join('\n') : 'no errors');
  console.log(ng ? 'NG ' + ng : 'all OK (' + out.length + ')');
  await browser.close();
})();
