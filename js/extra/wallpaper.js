import { argbFromRgb, Score } from '../main/colors/material-color-utils.js';
import { argbToHex } from '../main/colors/scheme.js';
import { mediaKind, localMediaUrl, detectMediaKind } from './wallpaper-utils.js';

// This module is injected only into the Steam desktop window.
const CONFIG = 'material-wallpaper-config';
const ACCENT = 'material-wallpaper-accent';
const DB = 'material-wallpaper';
const STORE = 'media';
const defaults = { source: '', kind: 'image', path: '', fit: 'fill' };
let config = readConfig();
let layer, objectUrl, generation = 0;
let status = '';

function readConfig() {
    try {
        const saved = JSON.parse(localStorage.getItem(CONFIG) || '{}');
        // Older local files remain available in IndexedDB.
        return {
            ...defaults, fit: saved.fit || defaults.fit, kind: saved.kind || defaults.kind,
            source: ['file', 'path'].includes(saved.source) ? saved.source : '',
            path: saved.path || '', name: saved.name || '',
        };
    }
    catch { return { ...defaults }; }
}

function notify() {
    window.dispatchEvent(new Event('material-wallpaper-change'));
}

function save(next) {
    localStorage.setItem(CONFIG, JSON.stringify(next));
    config = next;
    notify();
}

function mediaStore(mode, action) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            const db = request.result;
            try {
                const tx = db.transaction(STORE, mode);
                const operation = action(tx.objectStore(STORE));
                let result;
                operation.onsuccess = () => { result = operation.result; };
                tx.oncomplete = () => { db.close(); resolve(result); };
                tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || operation.error); };
            } catch (error) { db.close(); reject(error); }
        };
    });
}

function setAccent(hex) {
    const previous = localStorage.getItem(ACCENT);
    if (hex) localStorage.setItem(ACCENT, hex);
    else localStorage.removeItem(ACCENT);
    if (previous !== hex) window.dispatchEvent(new Event('material-wallpaper-accent'));
}

function accentFromFrame(media) {
    const width = media.videoWidth || media.naturalWidth;
    const height = media.videoHeight || media.naturalHeight;
    if (!width || !height) return null;
    const scale = Math.min(1, 100 / width, 100 / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(media, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const buckets = new Map();
    for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 255) continue;
        const key = (pixels[i] >> 4) << 8 | (pixels[i + 1] >> 4) << 4 | pixels[i + 2] >> 4;
        const bucket = buckets.get(key) || [0, 0, 0, 0];
        bucket[0] += pixels[i]; bucket[1] += pixels[i + 1]; bucket[2] += pixels[i + 2]; bucket[3]++;
        buckets.set(key, bucket);
    }
    const colors = new Map();
    for (const [r, g, b, n] of buckets.values()) {
        colors.set(argbFromRgb(Math.round(r / n), Math.round(g / n), Math.round(b / n)), n);
    }
    const color = Score.score(colors, { desired: 1, fallbackColorARGB: 0 })[0];
    return color ? argbToHex(color) : null;
}

function clearLayer() {
    const video = layer?.querySelector('video');
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    layer?.remove();
    document.documentElement.removeAttribute('data-material-wallpaper');
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    layer = objectUrl = null;
}

function mount() {
    if (!layer || !window.__materialWallpaperEnabled) return;
    if (!document.body) return;
    // The library, browser and other desktop routes are siblings under the
    // application root. Keep the layer outside route-specific React trees.
    if (layer.parentElement !== document.body) document.body.prepend(layer);
    document.documentElement.setAttribute('data-material-wallpaper', '');
}

async function render() {
    const id = ++generation;
    clearLayer();
    if (!window.__materialWallpaperEnabled || !config.source) { setAccent(null); return; }
    let source;
    try {
        if (config.source === 'path') source = localMediaUrl(config.path);
        if (config.source === 'file') {
            const blob = await mediaStore('readonly', store => store.get('current'));
            if (id !== generation) return;
            if (!blob) throw new Error('Background file not found');
            source = objectUrl = URL.createObjectURL(blob);
        }
        if (!source) throw new Error('Background source is empty');
        if (id !== generation) return;
        layer = document.createElement('div');
        layer.id = 'material-wallpaper-layer';
        layer.dataset.fit = config.fit;
        const media = document.createElement(config.kind === 'video' ? 'video' : 'img');
        if (media.tagName === 'VIDEO') {
            media.muted = true; media.loop = true; media.autoplay = true; media.playsInline = true;
        }
        const ready = () => {
            if (id !== generation) return;
            try {
                const accent = accentFromFrame(media);
                setAccent(accent);
                status = accent ? '' : 'No suitable accent color found.';
            } catch {
                setAccent(null);
                status = 'This source cannot be used for color extraction.';
            }
            notify();
        };
        media.addEventListener(config.kind === 'video' ? 'loadeddata' : 'load', ready);
        media.addEventListener('error', () => {
            if (id !== generation) return;
            status = 'Unable to load background media.';
            generation++;
            clearLayer();
            setAccent(null);
            notify();
        });
        layer.append(media);
        media.src = source;
        mount();
    } catch (error) {
        if (id !== generation) return;
        status = error.message || 'Unable to load background media.';
        setAccent(null);
        notify();
    }
}

async function applyFile(file, path) {
    if (!file) return;
    let kind = mediaKind(file);
    if (!kind) {
        const url = URL.createObjectURL(file);
        try { kind = await detectMediaKind(url); }
        finally { URL.revokeObjectURL(url); }
    }
    if (!kind) throw new Error('Select an image or video file.');
    await mediaStore('readwrite', store => store.put(file, 'current'));
    save({ ...defaults, fit: config.fit, source: 'file', kind, path, name: file.name });
    await render();
}

function nativeDropdown() {
    const element = document.querySelector(
        '.MillenniumDesktopSidebar_Editor[data-theme-name="Material"] .MillenniumDesktopSidebar_EditorHeader .DialogDropDown'
    );
    const key = element && Object.keys(element).find(name => name.startsWith('__reactFiber'));
    for (let fiber = key && element[key], depth = 0; fiber && depth < 20; fiber = fiber.return, depth++) {
        const props = fiber.memoizedProps;
        const type = fiber.elementType || fiber.type;
        if (Array.isArray(props?.rgOptions) && typeof props.onChange === 'function' &&
            (typeof type === 'function' || (type && typeof type === 'object'))) return type;
    }
    return null;
}

function SettingsControls() {
    const React = window.SP_REACT || window.opener?.SP_REACT;
    const h = React.createElement;
    const t = text => window.__materialLocalization?.t(text) || text;
    const [state, setState] = React.useState(config);
    const [path, setPath] = React.useState(config.path || config.name || '');
    const [selected, setSelected] = React.useState(null);
    const [message, setMessage] = React.useState(status);
    const [busy, setBusy] = React.useState(false);
    const [Dropdown, setDropdown] = React.useState(null);
    const fileInput = React.useRef(null);
    React.useEffect(() => {
        const component = nativeDropdown();
        if (component) setDropdown(() => component);
        const update = () => { setState(config); setMessage(status); };
        window.addEventListener('material-wallpaper-change', update);
        return () => window.removeEventListener('material-wallpaper-change', update);
    }, []);
    const run = async action => {
        setBusy(true); status = ''; setMessage('');
        try { await action(); }
        catch (error) { setMessage(error.message || 'Unable to save background media.'); }
        finally { setBusy(false); }
    };
    const select = (label, value, choices, change) => {
        const options = choices.map(([key, name]) => ({ data: key, label: t(name) }));
        const control = Dropdown
            ? h(Dropdown, {
                rgOptions: options, strDefaultLabel: options.find(option => option.data === value)?.label,
                selectedOption: 1, contextMenuPositionOptions: { bMatchWidth: true },
                onChange: option => { if (!busy) change(option.data); },
            })
            : h('select', { value, disabled: busy, 'aria-label': t(label), onChange: e => change(e.target.value) },
                ...options.map(option => h('option', { key: option.data, value: option.data }, option.label)));
        return h('div', { className: 'MaterialWallpaperRow' },
            h('span', { className: 'MaterialWallpaperLabel' }, t(label)),
            h('div', { className: 'MaterialWallpaperSelect' }, control));
    };
    const choose = () => {
        fileInput.current?.click();
    };
    const apply = () => {
        if (!selected) return;
        run(async () => {
            await applyFile(selected.file, selected.path);
        });
    };
    const clear = () => run(async () => {
        save({ ...defaults, fit: config.fit });
        await render();
        await mediaStore('readwrite', store => store.delete('current')).catch(() => {});
        setPath(''); setSelected(null);
    });
    const button = (label, onClick, className, disabled = busy) => h('button', {
        type: 'button', className, disabled, onClick,
    }, t(label));
    return h('div', { className: 'MaterialWallpaperControls' },
        h('div', { className: 'MaterialWallpaperInputRow' },
            h('label', { className: 'MaterialWallpaperField' }, t('File path'), h('input', {
                type: 'text', value: path, readOnly: true, disabled: busy,
            })),
            button('Select', choose, 'MaterialWallpaperSelectButton'),
            h('input', { ref: fileInput, type: 'file', accept: 'image/*,video/*', hidden: true,
                onChange: e => {
                    const chosen = e.target.files?.[0]; e.target.value = '';
                    if (!chosen) return;
                    const absolute = localMediaUrl(chosen.path) ? chosen.path : '';
                    setPath(absolute || chosen.name);
                    setSelected({ file: chosen, path: absolute });
                    setMessage(absolute ? '' : 'This browser does not provide absolute file paths.');
                },
            })),
        select('Background sizing', state.fit, [['fill', 'Fill'], ['fit', 'Fit'], ['stretch', 'Stretch']], fit => {
            save({ ...config, fit });
            if (layer) layer.dataset.fit = fit;
        }),
        message && h('small', { role: 'status' }, t(message)),
        h('div', { className: 'MaterialWallpaperButtonGroup' },
            button('Apply wallpaper', apply, 'MaterialWallpaperApply', busy || !selected),
            button('Clear wallpaper', clear, 'MaterialWallpaperClear')));
}

window.__materialWallpaper = { SettingsControls, get accent() { return localStorage.getItem(ACCENT); } };
window.dispatchEvent(new Event('material-wallpaper-ready'));
window.addEventListener('material-wallpaper-enabled', render);
window.addEventListener('material-wallpaper-change', mount);
new MutationObserver(() => { if (layer && !layer.isConnected) mount(); })
    .observe(document.documentElement, { childList: true, subtree: true });
// The enabled marker and this module can be loaded in either order.
setTimeout(render, 0);
