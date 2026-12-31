export function mediaKind(file) {
    if (file.type?.startsWith('video/')) return 'video';
    if (file.type?.startsWith('image/')) return 'image';
    if (/\.(mp4|webm|m4v|mov)$/i.test(file.name || '')) return 'video';
    if (/\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(file.name || '')) return 'image';
    return '';
}

export function localMediaUrl(path) {
    const value = String(path || '').trim();
    if (/^[a-z]:[\\/]/i.test(value)) {
        const normalized = value.replace(/\\/g, '/');
        return 'file:///' + normalized.split('/').map((part, index) =>
            index === 0 ? part : encodeURIComponent(part)).join('/');
    }
    if (value.startsWith('\\\\')) {
        const parts = value.slice(2).split(/[\\/]/);
        if (parts.length < 2 || !parts[0]) return '';
        return 'file://' + parts[0] + '/' + parts.slice(1).map(encodeURIComponent).join('/');
    }
    if (value.startsWith('/')) return 'file://' + value.split('/').map(encodeURIComponent).join('/');
    return '';
}

// Probe the browser's decoders so extensionless URLs work as well.
export function detectMediaKind(url, makeElement = tag => document.createElement(tag), timeout = 12000) {
    return new Promise(resolve => {
        const image = makeElement('img');
        const video = makeElement('video');
        let finished = false;
        const finish = kind => {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            image.onload = image.onerror = video.onloadedmetadata = video.onerror = null;
            image.removeAttribute('src');
            video.removeAttribute('src');
            resolve(kind);
        };
        const failed = new Set();
        const fail = kind => { failed.add(kind); if (failed.size === 2) finish(''); };
        const timer = setTimeout(() => finish(''), timeout);
        image.onload = () => finish('image');
        video.preload = 'metadata';
        video.onloadedmetadata = () => finish(video.videoWidth ? 'video' : '');
        image.onerror = () => fail('image');
        video.onerror = () => fail('video');
        image.src = url;
        video.src = url;
    });
}
