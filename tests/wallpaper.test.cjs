const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');

test('media types are identified for local files', async () => {
    const { mediaKind } = await import('../js/extra/wallpaper-utils.js');
    assert.equal(mediaKind({ type: 'video/webm', name: 'video' }), 'video');
    assert.equal(mediaKind({ type: '', name: 'PHOTO.PNG' }), 'image');
    assert.equal(mediaKind({ type: '', name: 'movie.mp4' }), 'video');
    assert.equal(mediaKind({ type: '', name: 'notes.txt' }), '');
});

test('local paths are encoded and media is detected by decoding', async () => {
    const { localMediaUrl, detectMediaKind } = await import('../js/extra/wallpaper-utils.js');
    assert.equal(localMediaUrl('C:\\Pictures\\a #1.png'), 'file:///C:/Pictures/a%20%231.png');
    assert.equal(localMediaUrl('relative.png'), '');
    assert.equal(localMediaUrl('/home/user/a b.png'), 'file:///home/user/a%20b.png');
    const makeElement = kind => ({
        videoWidth: 1920,
        removeAttribute() {},
        set src(value) {
            queueMicrotask(() => kind === 'img' ? this.onerror?.() : this.onloadedmetadata?.());
        },
    });
    assert.equal(await detectMediaKind('https://example.com/media', makeElement), 'video');
});

test('wallpaper controls have labels in every bundled locale', () => {
    const source = fs.readFileSync('js/extra/localization.js', 'utf8');
    const tables = JSON.parse(source.split('const translations = ')[1].split(/;\r?\n/)[0]);
    for (const table of Object.values(tables)) {
        for (const label of ['File path', 'Select', 'Apply wallpaper', 'Clear wallpaper']) assert.ok(table[label]);
    }
});

test('wallpaper is scoped to the Steam desktop and bundled settings are present', () => {
    const skin = JSON.parse(fs.readFileSync('skin.json', 'utf8'));
    const background = skin.Conditions.Background;
    assert.equal(background.tab, 'Style');
    assert.deepEqual(background.values.yes.TargetJs.affects, ['^Steam$']);
    const patch = skin.Patches.find(p => Array.isArray(p.TargetJs) && p.TargetJs.includes('js/extra/wallpaper.js'));
    assert.ok(patch && new RegExp(patch.MatchRegexString).test('Steam'));
    assert.ok(!new RegExp(patch.MatchRegexString).test('https://store.steampowered.com/'));
    for (const key of ['Fill', 'Fit', 'Stretch']) {
        const source = fs.readFileSync('js/extra/localization.js', 'utf8');
        const tables = JSON.parse(source.split('const translations = ')[1].split(/;\r?\n/)[0]);
        for (const table of Object.values(tables)) assert.ok(table[key]);
    }
});

test('wallpaper styles cover desktop and Steam web pages', () => {
    const skin = JSON.parse(fs.readFileSync('skin.json', 'utf8'));
    const webPatch = skin.Conditions.Background.values.yes.TargetCss;
    const matches = new RegExp(webPatch.affects[0]);
    for (const url of [
        'https://store.steampowered.com/',
        'https://steamcommunity.com/id/example/',
        'https://steamcommunity.com/market/'
    ]) assert.ok(matches.test(url));
    assert.ok(!matches.test('https://example.com/'));
    const desktop = fs.readFileSync('css/options/style/wallpaper.css', 'utf8');
    const web = fs.readFileSync(webPatch.src, 'utf8');
    assert.match(desktop, /data-material-wallpaper/);
    assert.match(desktop, /MaterialWallpaperButton/);
    assert.match(web, /responsive_page_template_content/);
    assert.match(web, /\.apphub_background/);
});
