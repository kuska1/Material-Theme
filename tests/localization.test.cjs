const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync('js/extra/localization.js', 'utf8');
const skin = JSON.parse(fs.readFileSync('skin.json', 'utf8'));

// A small React element model exercises the bridge without a running Steam client.
const React = {
    Fragment: Symbol('Fragment'),
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    isValidElement: (el) => !!el && el.element === true,
    cloneElement: (el, props, ...children) => ({
        ...el, props: { ...el.props, ...props, ...(children.length ? { children: children[0] } : {}) },
    }),
    Children: { map: (children, fn) => Array.isArray(children) ? children.map(fn) : fn(children) },
};
const element = (props) => ({ element: true, props });

async function setup(language) {
    let frame;
    let forced = 0;
    let selected;
    const options = [{ label: 'Light', data: '0' }, { label: 'Dark', data: '1' }];
    const editor = {
        props: { theme: { data: { name: 'Material' } } },
        RenderThemeEditor() {},
        RenderComponent: () => element({
            label: 'Appearance',
            description: element({ text: 'Choose light or dark mode.' }),
            'data-condition': 'Appearance',
        }),
        RenderComponentInterface: () => element({
            rgOptions: options, strDefaultLabel: 'Dark', onChange: (option) => { selected = option; },
        }),
        RenderColorComponent: () => element({
            label: 'Custom Accent Color',
            description: element({ text: 'Used in [b]Custom/Dynamic[/b] color options.' }),
        }),
        RenderSidebarEditor: () => element({
            children: element({
                rgOptions: [{ label: 'Style', data: 'page' }],
                strDefaultLabel: 'Style', onChange: (option) => { selected = option; },
            }),
        }),
        forceUpdate() { forced++; },
    };
    const node = { isConnected: true, __reactFiberTest: { stateNode: editor } };
    const window = { SP_REACT: React, dispatchEvent() {}, SteamClient: { Settings: { GetCurrentLanguage: async () => language } } };
    const context = {
        window,
        document: { documentElement: {}, querySelectorAll: () => [node] },
        MutationObserver: class { observe() {} disconnect() {} },
        requestAnimationFrame: (fn) => { frame = fn; return 1; },
        cancelAnimationFrame() {}, setTimeout, clearTimeout, Event,
    };
    vm.runInNewContext(script, context);
    await new Promise((resolve) => setImmediate(resolve));
    frame?.();
    return { window, editor, options, forced: () => forced, selected: () => selected };
}

test('all theme strings have entries in every bundled locale', async () => {
    const { window } = await setup('english');
    assert.equal(window.__materialLocalization.language, 'english');
    const source = script.split('const translations = ')[1].split(/;\r?\n/)[0];
    const translations = JSON.parse(source);
    assert.equal(Object.keys(translations).length, 29);
    for (const [language, table] of Object.entries(translations)) {
        for (const [name, condition] of Object.entries(skin.Conditions)) {
            for (const key of [name, condition.description, condition.tab, condition.section, ...Object.keys(condition.values || {})]) {
                if (key && key !== 'yes' && key !== 'no') assert.ok(table[key], language + ': ' + key);
            }
        }
    }
});

test('localized controls retain original condition and option values', async () => {
    const state = await setup('schinese');
    assert.equal(state.forced(), 1);
    const field = state.editor.RenderComponent();
    assert.notEqual(field.props.label, 'Appearance');
    assert.equal(field.props['data-condition'], 'Appearance');
    assert.notEqual(field.props.description.props.text, 'Choose light or dark mode.');
    const color = state.editor.RenderColorComponent();
    assert.notEqual(color.props.label, 'Custom Accent Color');
    assert.notEqual(color.props.description.props.text, 'Used in [b]Custom/Dynamic[/b] color options.');
    assert.ok(state.window.__materialLocalization.t('{count} settings').includes('{count}'));
    const dropdown = state.editor.RenderComponentInterface();
    assert.notEqual(dropdown.props.rgOptions[0].label, 'Light');
    dropdown.props.onChange(dropdown.props.rgOptions[0]);
    assert.equal(state.selected(), state.options[0]);
    const original = state.window.__materialLocalization.dropdown(dropdown.props);
    assert.equal(original.rgOptions[0].label, 'Light');
    const sidebar = state.editor.RenderSidebarEditor({ pages: [] });
    assert.notEqual(sidebar.props.children.props.rgOptions[0].label, 'Style');
    state.window.__materialLocalization.stop();
    assert.equal(state.window.__materialLocalization, undefined);
    assert.equal(state.editor.RenderComponent().props.label, 'Appearance');
});

test('unknown language falls back to English', async () => {
    const state = await setup('unknown');
    assert.equal(state.forced(), 1);
    assert.equal(state.window.__materialLocalization.t('Appearance'), 'Appearance');
});

test('terminology and technical names stay consistent across locales', () => {
    const tables = JSON.parse(script.split('const translations = ')[1].split(/;\r?\n/)[0]);
    for (const [language, table] of Object.entries(tables)) {
        for (const term of ['OLED', 'Matugen', 'Steam', 'SteamDB', 'matugentemplate.css']) {
            for (const [source, translated] of Object.entries(table)) {
                if (source.includes(term)) assert.ok(translated.includes(term), language + ': ' + term);
            }
        }
        assert.notEqual(table.Disabled, table.Enabled, language);
        assert.ok(table['Choose source color.\nFor [b]Matugen[/b] option check [b]"matugentemplate.css"[/b].\nFor [b]Custom/Dynamic[/b] option use [b]"Custom Accent Color"[/b].']
            .includes(table['Custom Accent Color']), language);
    }
    assert.equal(tables.schinese.Disabled, '禁用');
    assert.equal(tables.schinese.Library, '库');
    assert.equal(tables.schinese.Custom, '自定义');
    assert.equal(tables.schinese['Blur Matured Content'], '模糊成人内容');
    assert.equal(tables.schinese['Money Related based on Source Color'], '价格相关配色');
});
