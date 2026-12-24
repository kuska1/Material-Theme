(() => {
    'use strict';

    // Experimental Material settings modal.
    // Millennium still renders and saves every setting; this script only restyles the theme
    // sidebar into a two-pane dialog, adds a category list and a search, and switches
    // categories through the hidden category dropdown's React props.

    const STATE_KEY = '__materialSettings';
    const THEME_NAME = 'Material';
    const DEBUG = false;
    const translate = (text) => window.__materialLocalization?.t(text) ?? text;
    const originalDropdown = (props) => window.__materialLocalization?.dropdown(props) ?? props;

    // Avoid stacking observers/listeners if Millennium reinjects this script.
    window[STATE_KEY]?.stop?.();

    const CLS = {
        root: 'MaterialThemeSettings-active',
        sidebar: 'MaterialThemeSettings',
        nav: 'MaterialThemeSettings_Nav',
        search: 'MaterialThemeSettings_Search',
        list: 'MaterialThemeSettings_List',
        item: 'MaterialThemeSettings_Item',
        results: 'MaterialThemeSettings_Results',
        empty: 'MaterialThemeSettings_Empty',
        header: 'MaterialThemeSettings_PaneHeader',
        owned: 'MaterialThemeSettings_Owned',
    };

    const SEL = {
        sidebar: '.MillenniumDesktopSidebar',
        editor: `.MillenniumDesktopSidebar_Editor[data-theme-name="${THEME_NAME}"]`,
        content: '.MillenniumDesktopSidebar_Content',
        dropdown: '.MillenniumDesktopSidebar_EditorHeader .DialogDropDown',
        scroller: '.MillenniumDesktopSidebar_EditorContent',
        body: '.MillenniumDesktopSidebar_EditorContent .DialogBody',
        field: '.Field',
        label: '.FieldLabel',
    };

    // 24px Material icon paths.
    const ICONS = {
        palette: 'M12 22q-2.05 0-3.875-.788t-3.187-2.15t-2.15-3.187T2 12q0-2.075.813-3.9t2.2-3.175T8.25 2.788T12.2 2q2 0 3.775.688t3.113 1.9t2.125 2.875T22 11.05q0 2.875-1.75 4.413T16 17h-1.85q-.225 0-.312.125t-.088.275q0 .3.375.863t.375 1.287q0 1.25-.687 1.85T12 22m-4.425-9.425Q8 12.15 8 11.5t-.425-1.075T6.5 10t-1.075.425T5 11.5t.425 1.075T6.5 13t1.075-.425m3-4Q11 8.15 11 7.5t-.425-1.075T9.5 6t-1.075.425T8 7.5t.425 1.075T9.5 9t1.075-.425m5 0Q16 8.15 16 7.5t-.425-1.075T14.5 6t-1.075.425T13 7.5t.425 1.075T14.5 9t1.075-.425m3 4Q19 12.15 19 11.5t-.425-1.075T17.5 10t-1.075.425T16 11.5t.425 1.075T17.5 13t1.075-.425',
        toolbar: 'M5 21q-.825 0-1.412-.587T3 19v-9h18v9q0 .825-.587 1.413T19 21zM3 8V5q0-.825.588-1.412T5 3h14q.825 0 1.413.588T21 5v3z',
        shapes: 'M7.425 9.475L11.15 3.4q.15-.25.375-.363T12 2.925t.475.113t.375.362l3.725 6.075q.15.25.15.525t-.125.5t-.35.363t-.525.137h-7.45q-.3 0-.525-.137T7.4 10.5t-.125-.5t.15-.525M17.5 22q-1.875 0-3.187-1.312T13 17.5t1.313-3.187T17.5 13t3.188 1.313T22 17.5t-1.312 3.188T17.5 22M3 20.5v-6q0-.425.288-.712T4 13.5h6q.425 0 .713.288T11 14.5v6q0 .425-.288.713T10 21.5H4q-.425 0-.712-.288T3 20.5',
        library: 'M3 13V5q0-.825.588-1.412T5 3h6v10zM13 3h6q.825 0 1.413.588T21 5v4h-8zm0 18V11h8v8q0 .825-.587 1.413T19 21zM3 15h8v6H5q-.825 0-1.412-.587T3 19z',
        web: 'M8.125 21.213q-1.825-.788-3.187-2.15t-2.15-3.188T2 11.988t.788-3.875t2.15-3.175t3.187-2.15T12.013 2t3.875.788t3.175 2.15t2.15 3.175t.787 3.875t-.787 3.887t-2.15 3.188t-3.175 2.15t-3.875.787t-3.888-.787M12 19.95q.65-.9 1.125-1.875T13.9 16h-3.8q.3 1.1.775 2.075T12 19.95m-2.6-.4q-.45-.825-.787-1.713T8.05 16H5.1q.725 1.25 1.813 2.175T9.4 19.55m5.2 0q1.4-.45 2.488-1.375T18.9 16h-2.95q-.225.95-.562 1.838T14.6 19.55M4.25 14h3.4q-.075-.5-.112-.987T7.5 12t.038-1.012T7.65 10h-3.4q-.125.5-.187.988T4 12t.063 1.013t.187.987m5.4 0h4.7q.075-.5.113-.987T14.5 12t-.038-1.012T14.35 10h-4.7q-.075.5-.112.988T9.5 12t.038 1.013t.112.987m6.7 0h3.4q.125-.5.188-.987T20 12t-.062-1.012T19.75 10h-3.4q.075.5.113.988T16.5 12t-.038 1.013t-.112.987m-.4-6h2.95q-.725-1.25-1.812-2.175T14.6 4.45q.45.825.788 1.713T15.95 8M10.1 8h3.8q-.3-1.1-.775-2.075T12 4.05q-.65.9-1.125 1.875T10.1 8m-5 0h2.95q.225-.95.563-1.838T9.4 4.45Q8 4.9 6.912 5.825T5.1 8',
        privacy: 'M14.475 11.975Q15.5 10.95 15.5 9.5t-1.025-2.475T12 6T9.525 7.025T8.5 9.5t1.025 2.475T12 13t2.475-1.025M12 19.9q1.475-.475 2.613-1.487t1.987-2.288q-1.075-.55-2.238-.837T12 15t-2.363.288t-2.237.837q.85 1.275 1.988 2.288T12 19.9m-.325 1.975q-.15-.025-.3-.075Q8 20.675 6 17.638T4 11.1V6.375q0-.625.363-1.125t.937-.725l6-2.25q.35-.125.7-.125t.7.125l6 2.25q.575.225.938.725T20 6.375V11.1q0 3.5-2 6.538T12.625 21.8q-.15.05-.3.075T12 21.9t-.325-.025',
        performance: 'M10.15 20.063Q10 19.875 10 19.6V14H9q-.825 0-1.412-.587T7 12V4q0-.825.588-1.412T9 2h5.85q.8 0 1.288.625T16.425 4L15 9h1.125q.9 0 1.338.8t-.088 1.55l-6 8.675q-.15.225-.387.3t-.463 0t-.375-.262',
        extra: 'M5 21q-.85 0-1.425-.575T3 19v-3.125q0-.275.2-.488t.475-.262q.975-.2 1.65-.913T6 12.5q0-.975-.675-1.675T3.675 9.9Q3.4 9.825 3.2 9.612T3 9.125V6q0-.825.588-1.412T5 4h3.05q.175-1.275 1.15-2.137T11.5 1q1.3 0 2.275.863T14.95 4H18q.825 0 1.413.588T20 6v3.35q.9.45 1.45 1.3T22 12.5q0 1.025-.55 1.875T20 15.65V19q0 .85-.587 1.425T18 21z',
        colors: 'M8.65 20.5L2.5 14.35q-.25-.25-.375-.55T2 13.175t.125-.625T2.5 12l5.75-5.725L6.375 4.4q-.325-.325-.337-.775t.312-.8t.8-.35t.825.35L17.15 12q.25.25.363.55t.112.625t-.112.625t-.363.55L11 20.5q-.25.25-.55.375T9.825 21t-.625-.125t-.55-.375M9.825 7.85l-5.35 5.35h10.7zM19.8 21q-.9 0-1.525-.638T17.65 18.8q0-.675.338-1.275t.762-1.175l.475-.6q.225-.275.588-.287t.587.262l.5.625q.4.575.75 1.175T22 18.8q0 .925-.65 1.563T19.8 21',
        settings: 'M10.825 22q-.675 0-1.162-.45t-.588-1.1L8.85 18.8q-.325-.125-.612-.3t-.563-.375l-1.55.65q-.625.275-1.25.05t-.975-.8l-1.175-2.05q-.35-.575-.2-1.225t.675-1.075l1.325-1Q4.5 12.5 4.5 12.337v-.675q0-.162.025-.337l-1.325-1Q2.675 9.9 2.525 9.25t.2-1.225L3.9 5.975q.35-.575.975-.8t1.25.05l1.55.65q.275-.2.575-.375t.6-.3l.225-1.65q.1-.65.588-1.1T10.825 2h2.35q.675 0 1.163.45t.587 1.1l.225 1.65q.325.125.613.3t.562.375l1.55-.65q.625-.275 1.25-.05t.975.8l1.175 2.05q.35.575.2 1.225t-.675 1.075l-1.325 1q.025.175.025.338v.674q0 .163-.05.338l1.325 1q.525.425.675 1.075t-.2 1.225l-1.2 2.05q-.35.575-.975.8t-1.25-.05l-1.5-.65q-.275.2-.575.375t-.6.3l-.225 1.65q-.1.65-.587 1.1t-1.163.45zm1.225-6.5q1.45 0 2.475-1.025T15.55 12t-1.025-2.475T12.05 8.5q-1.475 0-2.488 1.025T8.55 12t1.013 2.475T12.05 15.5',
        search: 'M9.5 16q-2.725 0-4.612-1.888T3 9.5t1.888-4.612T9.5 3t4.613 1.888T16 9.5q0 1.1-.35 2.075T14.7 13.3l5.6 5.6q.275.275.275.7t-.275.7t-.7.275t-.7-.275l-5.6-5.6q-.75.6-1.725.95T9.5 16m0-2q1.875 0 3.188-1.312T14 9.5t-1.312-3.187T9.5 5T6.313 6.313T5 9.5t1.313 3.188T9.5 14',
        close: 'm12 13.4l-4.9 4.9q-.275.275-.7.275t-.7-.275t-.275-.7t.275-.7l4.9-4.9l-4.9-4.9q-.275-.275-.275-.7t.275-.7t.7-.275t.7.275l4.9 4.9l4.9-4.9q.275-.275.7-.275t.7.275t.275.7t-.275.7L13.4 12l4.9 4.9q.275.275.275.7t-.275.7t-.7.275t-.7-.275z',
    };

    // Category look. Unknown categories (new skin.json tabs) fall back to `settings`.
    const META = {
        Style: { icon: 'palette', tone: '#ffb683' },
        Toolbar: { icon: 'toolbar', tone: '#b9c3ff' },
        Shapes: { icon: 'shapes', tone: '#f4a6e0' },
        Library: { icon: 'library', tone: '#7cc8f8' },
        Web: { icon: 'web', tone: '#8bd5b5' },
        Privacy: { icon: 'privacy', tone: '#ffb4ab' },
        Performance: { icon: 'performance', tone: '#f2d16b' },
        Extra: { icon: 'extra', tone: '#c8bfff' },
        Colors: { icon: 'colors', tone: '#ffb683' },
    };

    // Live preview at the top of the Shapes tab. Each tile's radius reads the variable that the
    // chosen option's CSS (css/options/shapes/*) defines on :root, so it follows the setting
    // without any JS mapping. "Square" for profiles/groups loads no CSS, hence the 0 fallback.
    const SHAPE_PREVIEW_CATEGORY = 'Shapes';
    const SHAPE_PREVIEWS = [
        { key: 'profile', label: 'Profile Picture', fallbackName: 'You', condition: 'Profile Picture Shape', radius: '--md-settings-profile-icon-radius', glyph: 'M9.175 10.825Q8 9.65 8 8t1.175-2.825T12 4t2.825 1.175T16 8t-1.175 2.825T12 12t-2.825-1.175M4 18v-.8q0-.85.438-1.562T5.6 14.55q1.55-.775 3.15-1.162T12 13t3.25.388t3.15 1.162q.725.375 1.163 1.088T20 17.2v.8q0 .825-.587 1.413T18 20H6q-.825 0-1.412-.587T4 18' },
        { key: 'group', label: 'Group Picture', fallbackName: 'Your Group', condition: 'Groups/Curators Picture Shape', radius: '--md-settings-groups-icon-radius', glyph: 'M1 17.2q0-.85.438-1.562T2.6 14.55q1.55-.775 3.15-1.162T9 13t3.25.388t3.15 1.162q.725.375 1.163 1.088T17 17.2v.8q0 .825-.587 1.413T15 20H3q-.825 0-1.412-.587T1 18zM18.45 20q.275-.45.413-.962T19 18v-1q0-1.1-.612-2.113T16.65 13.15q1.275.15 2.4.513t2.1.887q.9.5 1.375 1.112T23 17v1q0 .825-.587 1.413T21 20zM6.175 10.825Q5 9.65 5 8t1.175-2.825T9 4t2.825 1.175T13 8t-1.175 2.825T9 12t-2.825-1.175m11.65 0Q16.65 12 15 12q-.275 0-.7-.062t-.7-.138q.675-.8 1.038-1.775T15 8t-.362-2.025T13.6 4.2q.35-.125.7-.163T15 4q1.65 0 2.825 1.175T19 8t-1.175 2.825' },
        { key: 'game', label: 'Game Icon', fallbackName: 'Recent Game', condition: 'Game Icons Shape', radius: '--md-settings-game-icon-radius', glyph: 'M4.725 20q-1.5 0-2.562-1.075t-1.113-2.6q0-.225.025-.45t.075-.45l2.1-8.4q.35-1.35 1.425-2.187T7.125 4h9.75q1.375 0 2.45.838t1.425 2.187l2.1 8.4q.05.225.088.463t.037.462q0 1.525-1.088 2.588T19.276 20q-1.05 0-1.95-.55t-1.35-1.5l-.7-1.45q-.125-.25-.375-.375T14.375 16h-4.75q-.275 0-.525.125t-.375.375l-.7 1.45q-.45.95-1.35 1.5t-1.95.55m9.488-9.287q.287-.288.287-.713t-.288-.712T13.5 9t-.712.288T12.5 10t.288.713t.712.287t.713-.288m2-2Q16.5 8.426 16.5 8t-.288-.712T15.5 7t-.712.288T14.5 8t.288.713T15.5 9t.713-.288m0 4q.287-.287.287-.712t-.288-.712T15.5 11t-.712.288T14.5 12t.288.713t.712.287t.713-.288m2-2q.287-.287.287-.712t-.288-.712T17.5 9t-.712.288T16.5 10t.288.713t.712.287t.713-.288m-9.176 1.576q.213-.213.213-.538v-1h1q.325 0 .538-.213T11 10t-.213-.537t-.537-.213h-1v-1q0-.325-.213-.537T8.5 7.5t-.537.213t-.213.537v1h-1q-.325 0-.537.213T6 10t.213.538t.537.212h1v1q0 .325.213.538t.537.212t.538-.213' },
        { key: 'achievement', label: 'Achievement', fallbackName: 'Latest Unlock', condition: 'Achievements Icons Shape', radius: '--md-settings-achievements-icon-radius', glyph: 'M7 10.8V7H5v1q0 .95.55 1.713T7 10.8m10 0q.9-.325 1.45-1.088T19 8V7h-2zM11 19v-3.1q-1.225-.275-2.187-1.037T7.4 12.95q-1.875-.225-3.137-1.637T3 8V7q0-.825.588-1.412T5 5h2q0-.825.588-1.412T9 3h6q.825 0 1.413.588T17 5h2q.825 0 1.413.588T21 7v1q0 1.9-1.263 3.313T16.6 12.95q-.45 1.15-1.412 1.913T13 15.9V19h3q.425 0 .713.288T17 20t-.288.713T16 21H8q-.425 0-.712-.288T7 20t.288-.712T8 19z' },
    ];
    const PREVIEW_TTL = 5 * 60 * 1000;
    const previewCache = { data: null, promise: null, loadedAt: 0 };

    const log = (...args) => DEBUG && console.info('[Material settings]', ...args);

    const state = {
        enabled: true,
        sidebar: null,
        ui: null,
        optionsKey: '',
        optionsRef: null,
        categories: null,
        index: [],
        query: '',
        requested: '',
        flashTimer: 0,
        updateTimer: 0,
    };

    // ---------- DOM helpers (idempotent, so our own writes don't retrigger the observer) ----------

    const setAttr = (el, name, value) => {
        if (value === null || value === undefined || value === false) {
            if (el.hasAttribute(name)) el.removeAttribute(name);
        } else if (el.getAttribute(name) !== String(value)) {
            el.setAttribute(name, String(value));
        }
    };
    const setClass = (el, name, on) => {
        if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
    };
    const setText = (el, text) => {
        if (el.textContent !== text) el.textContent = text;
    };

    const h = (tag, props = {}, ...children) => {
        const el = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) {
            if (key === 'class') el.className = value;
            else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
            else el.setAttribute(key, value);
        }
        el.append(...children.filter(Boolean));
        return el;
    };

    const icon = (name) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', ICONS[name] || ICONS.settings);
        path.setAttribute('fill-rule', 'evenodd');
        svg.append(path);
        return svg;
    };

    const normalize = (text) => String(text || '').replace(/^\s*-\s*/, '').trim();
    const stripBBCode = (text) => String(text || '').replace(/\[\/?[a-z*]+(?:=[^\]]*)?\]/gi, '').replace(/\s+/g, ' ').trim();

    // ---------- Millennium / React bridge ----------

    const findMaterialSidebar = () => document.querySelector(SEL.editor)?.closest(SEL.sidebar) || null;

    // checkVisibility() forces a synchronous style recalculation of the whole window (~40 ms while
    // the library is busy), so its result is cached per sidebar element. The cache is invalidated
    // only by what can change visibility: a new element, an attribute change on the sidebar or one
    // of its ancestors (see onMutations), or the IntersectionObserver reporting a geometry change.
    const visibility = { el: null, shown: false, dirty: true, io: null };

    const trackVisibility = (el) => {
        if (visibility.el === el) return;
        visibility.io?.disconnect();
        visibility.io = null;
        visibility.el = el;
        visibility.dirty = true;
        if (el && typeof IntersectionObserver === 'function') {
            visibility.io = new IntersectionObserver(() => {
                visibility.dirty = true;
                scheduleUpdate();
            });
            visibility.io.observe(el);
        }
    };

    const isShown = (el) => {
        trackVisibility(el);
        if (!el?.isConnected || el.getAttribute('aria-hidden') === 'true') return false;
        if (visibility.dirty) {
            visibility.dirty = false;
            visibility.shown = typeof el.checkVisibility === 'function'
                ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
                : el.getClientRects().length > 0;
        }
        return visibility.shown;
    };

    // The category dropdown is Steam's DialogDropDown; its React props hold the tab list
    // (`rgOptions`) and the setter (`onChange`). Always read them fresh: props are replaced on
    // every React render.
    const getDropdownProps = (sidebar) => {
        const el = sidebar?.querySelector(SEL.dropdown);
        const key = el && Object.keys(el).find((k) => k.startsWith('__reactFiber'));
        for (let fiber = key && el[key], depth = 0; fiber && depth < 15; fiber = fiber.return, depth++) {
            const props = fiber.memoizedProps;
            if (Array.isArray(props?.rgOptions) && typeof props.onChange === 'function') return originalDropdown(props);
        }
        return null;
    };

    // Each option's `data` is the React element tree of that tab. Settings are elements with a
    // string `condition` prop and its skin.json definition in `value`; tabs like Toolbar/Web wrap
    // them in section components, so walk recursively.
    const collectConditions = (node, out = []) => {
        if (!node || typeof node !== 'object') return out;
        if (Array.isArray(node)) {
            node.forEach((child) => collectConditions(child, out));
            return out;
        }
        const props = node.props || {};
        if (typeof props.condition === 'string' && props.value && typeof props.value === 'object') {
            out.push({
                name: normalize(props.condition),
                description: stripBBCode(props.value.description),
                rawDescription: props.value.description,
                sub: /^\s*-/.test(props.condition),
                // skin.json `values`: { "<choice>": { TargetCss?: { src }, TargetJs?: { src } } }
                values: props.value.values && typeof props.value.values === 'object' ? props.value.values : {},
            });
            return out;
        }
        return collectConditions(props.children, out);
    };

    const readCategories = (sidebar) => {
        const props = getDropdownProps(sidebar);
        if (!props) return null;
        if (props.rgOptions === state.optionsRef) return state.categories;
        state.optionsRef = props.rgOptions;
        state.categories = props.rgOptions.map((option) => ({
            label: String(option.label ?? ''),
            conditions: collectConditions(option.data),
        }));
        return state.categories;
    };

    // The dropdown's own label goes stale when the tab changes, so detect the visible tab from
    // the rendered field labels instead.
    const detectCategory = (sidebar, categories) => {
        const rendered = new Set(
            [...sidebar.querySelectorAll(`${SEL.body} > ${SEL.field}`)].map((n) =>
                normalize(n.getAttribute('data-condition') || n.querySelector(SEL.label)?.textContent))
        );
        if (rendered.size) {
            let best = null;
            let bestScore = 0;
            for (const category of categories) {
                const score = category.conditions.filter((c) => rendered.has(c.name)).length;
                if (score > bestScore) {
                    best = category;
                    bestScore = score;
                }
            }
            if (best) return best.label;
        }
        if (categories.some((c) => c.label === state.requested)) return state.requested;
        // Tabs without skin.json conditions (e.g. Colors) render custom controls only.
        const bare = categories.filter((c) => !c.conditions.length);
        return bare.length === 1 ? bare[0].label : categories[0]?.label || '';
    };

    const selectCategory = (label, then) => {
        const props = getDropdownProps(state.sidebar);
        const option = props?.rgOptions.find((o) => String(o.label) === label);
        if (!option) {
            console.warn(`[Material settings] Cannot switch to “${label}”: category dropdown props not found.`);
            return;
        }
        state.requested = label;
        props.onChange(option);
        state.sidebar?.querySelector(SEL.scroller)?.scrollTo({ top: 0 });
        requestAnimationFrame(() => {
            update();
            then?.();
        });
    };

    // The tab renders asynchronously after onChange, so wait a few frames for the field.
    const revealSetting = (name, attempt = 0) => {
        const field = state.sidebar && [...state.sidebar.querySelectorAll(`${SEL.body} > ${SEL.field}`)].find(
            (f) => normalize(f.getAttribute('data-condition') || f.querySelector(SEL.label)?.textContent) === name
        );
        if (!field) {
            if (attempt < 30 && state.sidebar) requestAnimationFrame(() => revealSetting(name, attempt + 1));
            return;
        }
        // Rows replaced by a custom picker are hidden; point at the picker instead.
        if (field.hasAttribute('data-mts-replaced')) {
            state.ui?.style?.section.scrollIntoView({ block: 'start', behavior: 'smooth' });
            return;
        }
        field.scrollIntoView({ block: 'center', behavior: 'smooth' });
        document.querySelectorAll('[data-mts-flash]').forEach((n) => n.removeAttribute('data-mts-flash'));
        field.setAttribute('data-mts-flash', '');
        clearTimeout(state.flashTimer);
        state.flashTimer = setTimeout(() => field.removeAttribute('data-mts-flash'), 1800);
    };

    // ---------- UI ----------

    const buildUI = () => {
        const input = h('input', {
            type: 'search',
            placeholder: translate('Search settings'),
            'aria-label': translate('Search Material settings'),
            spellcheck: 'false',
            onInput: () => {
                state.query = input.value;
                renderResults();
            },
        });
        const clear = h('button', {
            type: 'button',
            class: `${CLS.search}_Clear`,
            'aria-label': translate('Clear search'),
            onClick: () => {
                input.value = '';
                state.query = '';
                renderResults();
                input.focus();
            },
        }, icon('close'));

        const list = h('div', {
            class: CLS.list,
            role: 'tablist',
            'aria-orientation': 'vertical',
            'aria-label': translate('Material settings categories'),
            onKeyDown: onListKeyDown,
        });
        const results = h('div', { class: CLS.results, role: 'listbox', 'aria-label': translate('Search results') });
        const nav = h('aside', { class: `${CLS.nav} ${CLS.owned}` },
            h('label', { class: CLS.search }, icon('search'), input, clear),
            list,
            results
        );

        const title = h('h2', { class: `${CLS.header}_Title` });
        const count = h('div', { class: `${CLS.header}_Count` });
        const header = h('header', { class: `${CLS.header} ${CLS.owned}` }, title, count);

        return { nav, input, list, results, header, title, count };
    };

    const renderCategories = (categories) => {
        const { list } = state.ui;
        list.replaceChildren(...categories.map((category) => {
            const meta = META[category.label] || {};
            const summary = category.conditions.filter((c) => !c.sub).slice(0, 3).map((c) => translate(c.name)).join(', ');
            const button = h('button', {
                type: 'button',
                class: CLS.item,
                role: 'tab',
                'data-category': category.label,
                onClick: () => selectCategory(category.label),
            },
            h('span', { class: `${CLS.item}_Icon` }, icon(meta.icon)),
            h('span', { class: `${CLS.item}_Text` },
                h('span', { class: `${CLS.item}_Title` }, translate(category.label)),
                summary && h('span', { class: `${CLS.item}_Summary` }, summary)
            ));
            if (meta.tone) button.style.setProperty('--mts-tone', meta.tone);
            return button;
        }));
    };

    const renderResults = () => {
        const { nav, results, input } = state.ui;
        const tokens = state.query.toLowerCase().split(/\s+/).filter(Boolean);
        setAttr(nav, 'data-searching', tokens.length ? '' : null);
        if (input.value !== state.query) input.value = state.query;
        if (!tokens.length) {
            results.replaceChildren();
            return;
        }

        const matches = state.index
            .filter((entry) => tokens.every((t) => entry.haystack.includes(t)))
            .slice(0, 40);

        if (!matches.length) {
            results.replaceChildren(h('div', { class: CLS.empty }, `${translate('No settings found')} · ${state.query.trim()}`));
            return;
        }

        results.replaceChildren(...matches.map((entry) => {
            const meta = META[entry.category] || {};
            const button = h('button', {
                type: 'button',
                class: `${CLS.item} ${CLS.item}--Result`,
                role: 'option',
                onClick: () => selectCategory(entry.category, () => revealSetting(entry.name)),
            },
            h('span', { class: `${CLS.item}_Icon` }, icon(meta.icon)),
            h('span', { class: `${CLS.item}_Text` },
                h('span', { class: `${CLS.item}_Title` }, translate(entry.name)),
                h('span', { class: `${CLS.item}_Summary` }, entry.description ? `${translate(entry.category)} · ${translate(entry.description)}` : translate(entry.category))
            ));
            if (meta.tone) button.style.setProperty('--mts-tone', meta.tone);
            return button;
        }));
    };

    const buildIndex = (categories) => categories.flatMap((category) => category.conditions.map((c) => ({
        category: category.label,
        name: c.name,
        description: c.description,
        haystack: `${c.name} ${c.description} ${category.label} ${translate(c.name)} ${translate(c.description)} ${translate(category.label)}`.toLowerCase(),
    })));

    const decorateFields = (sidebar) => {
        for (const field of sidebar.querySelectorAll(`${SEL.body} > ${SEL.field}`)) {
            const raw = field.querySelector(SEL.label)?.textContent || '';
            setAttr(field, 'data-mts-sub', /^\s*-/.test(raw) ? '' : null);
        }
    };

    // ---------- Shapes preview ----------

    // Steam's stores (appStore, friendStore, SteamClient.Apps…) live in SharedJSContext, which is
    // this window's opener.
    const sharedContext = () => {
        try {
            if (window.opener?.appStore) return window.opener;
        } catch { /* cross-origin opener */ }
        return window;
    };

    // Empty hash, all zeros, or Steam's "?" placeholder avatar.
    const DEFAULT_AVATAR_HASH = 'fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb';
    const isRealAvatarHash = (hash) => typeof hash === 'string' && hash && !/^0+$/.test(hash) && hash !== DEFAULT_AVATAR_HASH;

    const loadPreviewData = async () => {
        const ctx = sharedContext();
        const data = {};
        const friends = ctx.friendStore?.m_FriendsUIFriendStore;

        try {
            const persona = friends?.m_self?.m_persona;
            const src = persona?.avatar_url_full
                || (isRealAvatarHash(persona?.m_strAvatarHash) && `https://avatars.steamstatic.com/${persona.m_strAvatarHash}_full.jpg`);
            if (src) data.profile = { src, name: persona.m_strPlayerName || 'You' };
        } catch (error) { log('profile preview', error); }

        // Group personas (name/avatar) load lazily; ask for a few groups the user is a member of
        // (relationship 3), the same request Steam makes when it shows a group, then wait briefly.
        try {
            const clanStore = friends?.m_ClanStore;
            const allClans = () => [...(clanStore?.m_mapClans?.values() || [])];
            const pickClan = () => allClans()
                .filter((clan) => isRealAvatarHash(clan.m_strAvatarHash) && (clan.name || clan.m_strClanName))
                .sort((a, b) => (b.m_cMemberCount || 0) - (a.m_cMemberCount || 0))[0];
            let clan = pickClan();
            if (!clan && typeof clanStore?.LoadClanPersonaIfNeeded === 'function') {
                allClans().filter((c) => c.m_eClanRelationship === 3).slice(0, 8)
                    .forEach((c) => clanStore.LoadClanPersonaIfNeeded(c));
                for (let i = 0; i < 15 && !clan; i++) {
                    await new Promise((resolve) => setTimeout(resolve, 200));
                    clan = pickClan();
                }
            }
            if (clan) data.group = { src: clan.avatar_url_full || clan.avatar_url_medium, name: clan.name || clan.m_strClanName };
        } catch (error) { log('group preview', error); }

        let recentGames = [];
        try {
            const store = ctx.appStore;
            recentGames = [...(store?.allApps || [])]
                .filter((app) => app.app_type === 1 && app.rt_last_time_played)
                .sort((a, b) => b.rt_last_time_played - a.rt_last_time_played);
            const game = recentGames.find((app) => app.icon_hash);
            if (game) data.game = { src: store.GetIconURLForApp?.(game), name: game.display_name };
        } catch (error) { log('game preview', error); }

        // Most recently unlocked achievement of the most recently played game that has any.
        try {
            const apps = ctx.SteamClient?.Apps;
            // Games without stats answer { result: 2 }; skip them and try the next one.
            for (const app of typeof apps?.GetMyAchievementsForApp === 'function' ? recentGames.slice(0, 8) : []) {
                const raw = await apps.GetMyAchievementsForApp(String(app.appid));
                const list = (typeof raw === 'string' ? JSON.parse(raw) : raw)?.data?.rgAchievements || [];
                if (!list.length) continue;
                const unlocked = list.filter((a) => a.bAchieved).sort((a, b) => b.rtUnlocked - a.rtUnlocked);
                const achievement = unlocked[0] || list.find((a) => !a.bHidden) || list[0];
                data.achievement = { src: achievement.strImage, name: achievement.strName || app.display_name };
                break;
            }
        } catch (error) { log('achievement preview', error); }

        return data;
    };

    const ensurePreviewData = () => {
        const fresh = previewCache.data && Date.now() - previewCache.loadedAt < PREVIEW_TTL;
        if (fresh || previewCache.promise) return;
        previewCache.promise = loadPreviewData()
            .then((data) => {
                previewCache.data = data;
                previewCache.loadedAt = Date.now();
                fillShapePreview();
            })
            .catch((error) => console.warn('[Material settings] Shape preview data failed to load.', error))
            .finally(() => { previewCache.promise = null; });
    };

    const glyph = (d) => {
        const svg = icon('settings');
        svg.firstChild.setAttribute('d', d);
        return svg;
    };

    const buildShapePreview = () => {
        const tiles = SHAPE_PREVIEWS.map((item) => {
            const media = h('span', { class: 'MaterialThemeSettings_ShapePreview_Media' }, glyph(item.glyph));
            const name = h('span', { class: 'MaterialThemeSettings_ShapePreview_Name' }, '…');
            const tile = h('button', {
                type: 'button',
                class: 'MaterialThemeSettings_ShapePreview_Tile',
                'data-shape': item.key,
                title: item.condition,
                onClick: () => revealSetting(item.condition),
            },
            media,
            name,
            h('span', { class: 'MaterialThemeSettings_ShapePreview_Label' }, translate(item.label)));
            tile.style.setProperty('--mts-shape-radius', `var(${item.radius}, 0px)`);
            return tile;
        });
        return h('section', {
            class: `MaterialThemeSettings_ShapePreview ${CLS.owned}`,
            'aria-label': translate('Shape preview'),
        }, ...tiles);
    };

    const fillShapePreview = () => {
        const preview = state.ui?.preview;
        const data = previewCache.data;
        if (!preview || !data) return;
        for (const item of SHAPE_PREVIEWS) {
            const tile = preview.querySelector(`[data-shape="${item.key}"]`);
            const media = tile?.querySelector('.MaterialThemeSettings_ShapePreview_Media');
            if (!media) continue;
            const entry = data[item.key];
            setText(tile.querySelector('.MaterialThemeSettings_ShapePreview_Name'), entry?.name || item.fallbackName);
            const current = media.querySelector('img');
            if (!entry?.src) {
                current?.remove();
                continue;
            }
            if (current?.getAttribute('src') === entry.src) continue;
            const img = h('img', { src: entry.src, alt: '', draggable: 'false', referrerpolicy: 'no-referrer' });
            img.addEventListener('error', () => img.remove(), { once: true });
            current ? current.replaceWith(img) : media.append(img);
        }
    };

    // Millennium applies a changed option only after a reload, so the :root variable keeps the
    // old value until then. For the preview, read the radius straight from the CSS file that the
    // currently selected choice would load (skin.json `TargetCss.src`), so it updates instantly.
    const themeBaseUrl = () => {
        const node = document.querySelector('link[href*="/themes/"][href*="newSettingsVariant"], script[src*="/themes/"][src*="newSettingsVariant"]');
        return (node?.href || node?.src || '').match(/^(.*?\/themes\/[^/]+\/)/)?.[1] || null;
    };

    const cssTextCache = new Map(); // src -> Promise<string>
    const fetchThemeCss = (src) => {
        if (!cssTextCache.has(src)) {
            const base = themeBaseUrl();
            const request = base
                ? fetch(base + src.replace(/^\/+/, '')).then((r) => (r.ok ? r.text() : ''))
                : Promise.resolve('');
            cssTextCache.set(src, request.catch(() => ''));
        }
        return cssTextCache.get(src);
    };

    const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Resolves to a CSS length/var() for `variable` under `choice`, or null when unknown.
    const resolveChoiceRadius = async (definition, choice, variable) => {
        const option = definition?.values?.[choice];
        if (!option) return null;
        const sources = [].concat(option.TargetCss || []).map((t) => t?.src).filter(Boolean);
        // A choice without CSS (e.g. "Square" for avatars) leaves the variable undefined.
        if (!sources.length) return '0px';
        const pattern = new RegExp(`${escapeRegExp(variable)}\\s*:\\s*([^;}]+)`);
        for (const src of sources) {
            const value = (await fetchThemeCss(src)).match(pattern)?.[1]?.trim();
            if (value) return value;
        }
        return '0px';
    };

    const fieldSelector = (condition) => `${SEL.body} > [data-condition="${CSS.escape(condition)}"]`;

    // Dropdowns show the label; yes/no conditions are toggles.
    const readDisplayedChoice = (sidebar, condition) => {
        const field = sidebar.querySelector(fieldSelector(condition));
        const display = field?.querySelector('.DialogDropDown_CurrentDisplay');
        if (display) {
            const text = display.textContent.trim();
            const keys = Object.keys(state.categories?.flatMap((c) => c.conditions).find((c) => c.name === condition)?.values || {});
            return window.__materialLocalization?.original(text, keys) ?? text;
        }
        const toggle = field?.querySelector('.Toggle[role="checkbox"]');
        if (toggle) return toggle.getAttribute('aria-checked') === 'true' ? 'yes' : 'no';
        return '';
    };

    // Choices we set through a field's onChange. Millennium saves them right away, but the
    // dropdown keeps showing the old label until it re-renders, so remember ours until then.
    const choiceOverrides = new Map(); // condition -> { value, staleDisplay }

    const readSelectedChoice = (sidebar, condition) => {
        const display = readDisplayedChoice(sidebar, condition);
        const override = choiceOverrides.get(condition);
        if (override) {
            if (display === override.staleDisplay) return override.value;
            choiceOverrides.delete(condition); // re-rendered (ours) or changed through the dropdown
        }
        return display;
    };

    const getFieldDropdownProps = (sidebar, condition) => {
        const el = sidebar?.querySelector(`${fieldSelector(condition)} .DialogDropDown`);
        const key = el && Object.keys(el).find((k) => k.startsWith('__reactFiber'));
        for (let fiber = key && el[key], depth = 0; fiber && depth < 15; fiber = fiber.return, depth++) {
            const props = fiber.memoizedProps;
            if (Array.isArray(props?.rgOptions) && typeof props.onChange === 'function') return originalDropdown(props);
        }
        return null;
    };

    // Same path as picking the value in the field's own dropdown (Millennium's
    // UpdateLocalCondition), so the setting is saved and applies after the usual reload.
    const setChoice = (condition, value) => {
        const sidebar = state.sidebar;
        const props = getFieldDropdownProps(sidebar, condition);
        const option = props?.rgOptions.find((o) => String(o.label) === value);
        if (!option) {
            console.warn(`[Material settings] Cannot set “${condition}” to “${value}”.`);
            return;
        }
        if (readSelectedChoice(sidebar, condition) === value) return;
        const staleDisplay = readDisplayedChoice(sidebar, condition);
        props.onChange(option);
        // Picking the value the stale label already shows needs no override.
        if (staleDisplay !== value) choiceOverrides.set(condition, { value, staleDisplay });
        else choiceOverrides.delete(condition);
        update();
    };

    const syncShapeRadii = (sidebar) => {
        const preview = state.ui?.preview;
        if (!preview) return;
        const definitions = new Map(
            (state.categories || []).flatMap((c) => c.conditions).map((c) => [c.name, c])
        );
        for (const item of SHAPE_PREVIEWS) {
            const tile = preview.querySelector(`[data-shape="${item.key}"]`);
            const choice = readSelectedChoice(sidebar, item.condition);
            if (!tile || !choice || tile.dataset.choice === choice) continue;
            tile.dataset.choice = choice;
            resolveChoiceRadius(definitions.get(item.condition), choice, item.radius).then((radius) => {
                if (tile.dataset.choice !== choice) return; // changed again meanwhile
                // Unknown choice: fall back to whatever the loaded CSS defines.
                tile.style.setProperty('--mts-shape-radius', radius ?? `var(${item.radius}, 0px)`);
            });
        }
    };

    const syncShapePreview = (sidebar, active) => {
        const scroller = sidebar.querySelector(SEL.scroller);
        if (active !== SHAPE_PREVIEW_CATEGORY || !scroller) {
            state.ui.preview?.remove();
            return;
        }
        if (!state.ui.preview) {
            state.ui.preview = buildShapePreview();
            fillShapePreview();
        }
        if (scroller.firstElementChild !== state.ui.preview) scroller.prepend(state.ui.preview);
        ensurePreviewData();
        syncShapeRadii(sidebar);
    };

    // ---------- Toolbar preview (clone of the real title bar, Left Side + Right Side) ----------
    //
    // The option files style the live title bar through `body :where(#popup_target .TopBar) …`.
    // The clone sits outside .TopBar, so the loaded options miss it and it keeps every real class
    // (and the theme's base look). The files of the *selected* choices are fetched and rewritten
    // onto the clone, so the preview always follows the option CSS itself.

    const TOOLBAR_PREVIEW_CATEGORY = 'Toolbar';
    const TB = {
        title: 'Toolbar Title',
        icon: 'Toolbar Icon',
        basedOnIcon: 'Toolbar Title Based on Icon',
        account: 'Toolbar Account',
        news: 'Hide News Button',
        notifications: 'Hide Notifications Button',
        bigPicture: 'Hide Big Picture Mode Button',
        windowControls: 'Hide Window Control Buttons',
    };
    const TB_TITLE_BAR = '._39oUCO1OuizVPwcnnv88no';
    const TB_SCOPE = '.MaterialThemeSettings_ToolbarPreview .MaterialThemeSettings_TB_Bar';
    // Clicking a part of the preview points at the setting that controls it.
    const TB_TARGETS = [
        ['.RootMenuButton', TB.icon],
        ['.AnnouncementsButton', TB.news],
        ['.NotificationButtonContainer', TB.notifications],
        ['.AccountMenu', TB.account],
        ['.GamepadUIToggle', TB.bigPicture],
        ['.WindowControls', TB.windowControls],
    ];

    const buildToolbarPreview = () => {
        const live = document.querySelector(TB_TITLE_BAR);
        const menu = live?.querySelector('.RootMenuBar');
        const firstButton = menu?.querySelector('.RootMenuButton');
        const controls = live?.querySelector('.TitleBarControls');
        if (!live || !firstButton || !controls) return null;

        const bar = live.cloneNode(false);
        bar.classList.add('MaterialThemeSettings_TB_Bar');

        // Left side: only the logo button ("Steam" menu); View/Friends/Games/Help are dropped.
        const menuClone = menu.cloneNode(false);
        menuClone.append(firstButton.cloneNode(true));
        const windowControls = live.querySelector('.WindowControls')?.cloneNode(true);
        bar.append(menuClone, h('div', { class: 'MaterialThemeSettings_TB_Spacer' }), controls.cloneNode(true));
        if (windowControls) bar.append(windowControls);

        // The icon files match logo paths by their `d` attribute, globally. Keep the shape but
        // break the exact match (trailing space), and match on data-mts-d in the rewritten CSS.
        bar.querySelectorAll('.RootMenuButton svg path[d]').forEach((path) => {
            path.dataset.mtsD = path.getAttribute('d');
            path.setAttribute('d', `${path.dataset.mtsD} `);
        });
        // Element ids would be duplicated (svg defs keep theirs: url(#…) still resolves).
        bar.querySelectorAll('[id]').forEach((n) => { if (!n.closest('defs, clipPath, mask')) n.removeAttribute('id'); });
        bar.querySelectorAll('[tabindex]').forEach((n) => n.setAttribute('tabindex', '-1'));

        const style = h('style', { class: 'MaterialThemeSettings_TB_Style' });
        const section = h('section', {
            class: `MaterialThemeSettings_ToolbarPreview ${CLS.owned}`,
            'aria-label': translate('Toolbar preview'),
            onClick: (event) => {
                const hit = TB_TARGETS.find(([selector]) => event.target.closest?.(selector));
                if (!hit) return;
                event.preventDefault();
                event.stopPropagation();
                revealSetting(hit[1]);
            },
        }, style, bar);
        return { section, bar, style, key: null };
    };

    const readCssWithImports = async (src, depth = 0) => {
        let text = await fetchThemeCss(src);
        for (const match of [...text.matchAll(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)\s*;?/g)]) {
            const inner = depth < 3 && !/^[a-z]+:/i.test(match[1])
                ? await readCssWithImports(src.replace(/[^/]*$/, '') + match[1], depth + 1)
                : '';
            text = text.replace(match[0], inner);
        }
        return text;
    };

    // Rewrites one option file onto the clone.
    const toolbarCssCache = new Map(); // src -> Promise<string>
    const scopedToolbarCss = (src) => {
        if (!toolbarCssCache.has(src)) {
            toolbarCssCache.set(src, readCssWithImports(src).then((text) => text
                .replace(/\/\*[\s\S]*?\*\//g, '')
                .replace(/body\s*:where\(\s*#popup_target(?:\s+\.TopBar)?\s*\)/g, TB_SCOPE)
                .replace(/path\[d=/g, 'path[data-mts-d=')
            ).catch(() => ''));
        }
        return toolbarCssCache.get(src);
    };

    const syncToolbarPreview = (sidebar, active) => {
        const scroller = sidebar.querySelector(SEL.scroller);
        if (active !== TOOLBAR_PREVIEW_CATEGORY || !scroller) {
            state.ui.toolbar?.section.remove();
            return;
        }
        const ui = (state.ui.toolbar ??= buildToolbarPreview());
        if (!ui) return; // no title bar in this window
        if (scroller.firstElementChild !== ui.section) scroller.prepend(ui.section);

        const definitions = new Map((state.categories || []).flatMap((c) => c.conditions).map((c) => [c.name, c]));
        const sources = Object.values(TB).flatMap((condition) => {
            const option = definitions.get(condition)?.values?.[readSelectedChoice(sidebar, condition)];
            return [].concat(option?.TargetCss || []).map((t) => t?.src).filter(Boolean);
        });
        const key = sources.join('|');
        if (ui.key === key) return;
        ui.key = key;
        Promise.all(sources.map(scopedToolbarCss)).then((texts) => {
            if (ui.key === key) ui.style.textContent = texts.join('\n');
        });
    };


    // ---------- Style preview (mini Steam + source color swatches + appearance) ----------

    const STYLE_PREVIEW_CATEGORY = 'Style';
    const COLOR_CONDITION = 'Color';
    const APPEARANCE_CONDITION = 'Appearance';
    // Same sources and order as js/main/colors/matugen.js.
    const MATUGEN_SOURCES = [
        'https://steamloopback.host/skins/Material-Theme/css/main/colors/matugen.css',
        'css/main/colors/matugen.css',
    ];
    const SWATCH_GLYPHS = {
        Matugen: 'M15 23h-4q-.425 0-.712-.288T10 22v-6q0-.425.288-.712T11 15h1v-3H4q-.825 0-1.412-.587T2 10V6q0-.825.588-1.412T4 4h2V3q0-.425.288-.712T7 2h12q.425 0 .713.288T20 3v4q0 .425-.288.713T19 8H7q-.425 0-.712-.288T6 7V6H4v4h8q.825 0 1.413.588T14 12v3h1q.425 0 .713.288T16 16v6q0 .425-.288.713T15 23',
        Custom: 'M11 13H6q-.425 0-.712-.288T5 12t.288-.712T6 11h5V6q0-.425.288-.712T12 5t.713.288T13 6v5h5q.425 0 .713.288T19 12t-.288.713T18 13h-5v5q0 .425-.288.713T12 19t-.712-.288T11 18z',
        Dynamic: 'm19 9l-1.25-2.75L15 5l2.75-1.25L19 1l1.25 2.75L23 5l-2.75 1.25zm0 14l-1.25-2.75L15 19l2.75-1.25L19 15l1.25 2.75L23 19l-2.75 1.25zM9 20l-2.5-5.5L1 12l5.5-2.5L9 4l2.5 5.5L17 12l-5.5 2.5z',
    };

    const cssString = (text) => `"${String(text).replace(/["\\]/g, '\\$&')}"`;

    // Rewrites a theme CSS file's :root rules onto `selector`, inlining relative @imports
    // (oled.css imports dark.css). Only custom properties matter for the preview.
    const scopeRootCss = async (src, selector, depth = 0) => {
        let text = await fetchThemeCss(src);
        if (!text) return '';
        const imports = [...text.matchAll(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)\s*;?/g)];
        for (const match of imports) {
            const inner = depth < 3 && !/^[a-z]+:/i.test(match[1])
                ? await scopeRootCss(src.replace(/[^/]*$/, '') + match[1], selector, depth + 1)
                : '';
            text = text.replace(match[0], () => inner);
        }
        return text.replace(/:root\b/g, selector);
    };

    // The same modules the color scripts use, so the preview palette matches the applied one.
    let colorModulesPromise = null;
    const loadColorModules = () => {
        const base = themeBaseUrl();
        if (!base) return Promise.reject(new Error('Theme URL not found'));
        colorModulesPromise ??= Promise.all([
            import(`${base}js/main/colors/material-color-utils.js`),
            import(`${base}js/main/colors/scheme.js`),
        ]).then(([utils, scheme]) => ({ utils, scheme }))
            .catch((error) => { colorModulesPromise = null; throw error; });
        return colorModulesPromise;
    };

    // Same generation as js/main/colors/custom.js, but both schemes at once so the result
    // follows the --scheme-light / --scheme-dark switches like the static palettes do.
    const generatedPaletteCss = async (selector, sourceHex, style) => {
        const { utils, scheme } = await loadColorModules();
        const hct = utils.Hct.fromInt(utils.argbFromHex(sourceHex));
        const light = scheme.createScheme(hct, false, style);
        const dark = scheme.createScheme(hct, true, style);
        const lines = scheme.COLOR_ROLES.flatMap((role) => {
            try {
                return [`${scheme.COLOR_PREFIX}${scheme.toKebabCase(role)}: var(--scheme-light, ${scheme.argbToHex(light[role])}) var(--scheme-dark, ${scheme.argbToHex(dark[role])});`];
            } catch {
                return [];
            }
        });
        return `${selector} {${lines.join('\n')}}`;
    };

    const matugenPaletteCss = async (selector) => {
        for (const source of MATUGEN_SOURCES) {
            const text = /^https?:/.test(source)
                ? await fetch(source).then((r) => (r.ok ? r.text() : '')).catch(() => '')
                : await fetchThemeCss(source);
            if (/--md-sys-color-primary\s*:/.test(text)) {
                // Some matugen setups write bare `r, g, b` values.
                return text
                    .replace(/(--md-sys-color-[\w-]+\s*:\s*)(\d+\s*,\s*\d+\s*,\s*\d+)\s*;/g, '$1rgb($2);')
                    .replace(/:root\b/g, selector);
            }
        }
        return '';
    };

    // Root variables only change with the theme CSS in <head> or attributes on <html>, so they are
    // cached and re-read (with one getComputedStyle, which forces a recalculation) only after such a
    // change. Switching categories then costs no forced style recalculation.
    const rootVars = { values: new Map(), dirty: true };
    const readRootVars = (...names) => {
        if (rootVars.dirty || names.some((name) => !rootVars.values.has(name))) {
            const computed = getComputedStyle(document.documentElement);
            for (const name of names) rootVars.values.set(name, computed.getPropertyValue(name).trim());
            rootVars.dirty = false;
        }
        return names.map((name) => rootVars.values.get(name));
    };

    const paletteKind = (definition, choice) => {
        const option = definition?.values?.[choice] || {};
        const js = [].concat(option.TargetJs || []).map((t) => t?.src || '').join(' ');
        if (/matugen/i.test(js) || /matugen/i.test(choice)) return 'matugen';
        if (/dynamic/i.test(js) || /dynamic/i.test(choice)) return 'dynamic';
        if (/custom/i.test(js) || /custom/i.test(choice)) return 'custom';
        return [].concat(option.TargetCss || []).some((t) => t?.src) ? 'css' : 'none';
    };

    // One <style> holds every scoped palette/appearance rule, keyed so each is built once.
    const styleRules = { map: new Map(), node: null, pending: new Set() };

    const flushStyleRules = () => {
        if (!styleRules.node?.isConnected) {
            styleRules.node = h('style', { class: CLS.owned, 'data-mts': 'style-preview' });
            document.head.append(styleRules.node);
        }
        setText(styleRules.node, [...styleRules.map.values()].join('\n'));
    };

    const ensureStyleRule = (key, build) => {
        if (styleRules.map.has(key) || styleRules.pending.has(key)) return;
        styleRules.pending.add(key);
        build()
            .then((css) => {
                styleRules.map.set(key, css || '');
                flushStyleRules();
            })
            .catch((error) => console.warn(`[Material settings] Style preview rule “${key}” failed.`, error))
            .finally(() => styleRules.pending.delete(key));
    };

    const paletteSelector = (choice) => `.${CLS.sidebar} [data-mts-palette=${cssString(choice)}]`;
    const appearanceSelector = (choice) => `.${CLS.sidebar} [data-mts-appearance=${cssString(choice)}]`;

    const ensurePalettes = (definition, accent, generationStyle) => {
        for (const choice of Object.keys(definition?.values || {})) {
            const kind = paletteKind(definition, choice);
            const selector = paletteSelector(choice);
            if (kind === 'css') {
                const src = [].concat(definition.values[choice].TargetCss).find((t) => t?.src).src;
                ensureStyleRule(`palette:${choice}`, () => scopeRootCss(src, selector));
            } else if ((kind === 'custom' || kind === 'dynamic') && /^#[0-9a-f]{3,8}$/i.test(accent)) {
                // Dynamic picks colors from the game art at runtime; preview it from the accent.
                ensureStyleRule(`palette:${choice}:${accent}:${generationStyle}`, () => generatedPaletteCss(selector, accent, generationStyle));
            } else if (kind === 'matugen') {
                const wallpaperAccent = window.__materialWallpaper?.accent;
                let removed = false;
                const key = `palette:${choice}:wallpaper-${wallpaperAccent}`;
                for (const oldKey of styleRules.map.keys()) {
                    if (oldKey.startsWith(`palette:${choice}:wallpaper-`) && oldKey !== key) {
                        styleRules.map.delete(oldKey);
                        removed = true;
                    }
                }
                if (removed) flushStyleRules();
                if (/^#[0-9a-f]{6}$/i.test(wallpaperAccent || '')) {
                    ensureStyleRule(key, () => generatedPaletteCss(selector, wallpaperAccent, 'tonal-spot'));
                } else {
                    ensureStyleRule(`palette:${choice}`, () => matugenPaletteCss(selector));
                }
            }
        }
        // Drop generated rules for an old accent / generation style.
        for (const key of styleRules.map.keys()) {
            const [, , oldAccent, oldStyle] = key.split(':');
            if (oldAccent && (oldAccent !== accent || oldStyle !== generationStyle)) styleRules.map.delete(key);
        }
    };

    const ensureAppearances = (definition) => {
        for (const [choice, option] of Object.entries(definition?.values || {})) {
            const src = [].concat(option?.TargetCss || []).find((t) => t?.src)?.src;
            if (src) ensureStyleRule(`appearance:${choice}`, () => scopeRootCss(src, appearanceSelector(choice)));
        }
    };

    const mockBlock = (cls, ...children) => h('div', { class: `MaterialThemeSettings_Mock_${cls}` }, ...children);

    // A deliberately rough sketch of the Steam library: just enough surfaces to judge colors.
    const buildSteamMock = () => mockBlock('Window',
        mockBlock('Top',
            mockBlock('Arrows', mockBlock('Dot'), mockBlock('Dot')),
            mockBlock('Tab is-active'), mockBlock('Tab'), mockBlock('Tab'), mockBlock('Tab is-short'),
            mockBlock('Spacer'),
            mockBlock('Pill'), mockBlock('Avatar')),
        mockBlock('Body',
            mockBlock('Side',
                mockBlock('Home'),
                mockBlock('Filter'),
                mockBlock('Search'),
                mockBlock('Group'),
                ...Array.from({ length: 7 }, (_, i) => mockBlock(`Row${i === 2 ? ' is-active' : ''}`, mockBlock('RowIcon'), mockBlock('RowText')))),
            mockBlock('Main',
                mockBlock('Heading'),
                mockBlock('Shelf',
                    mockBlock('Hero', mockBlock('HeroArt'), mockBlock('HeroBar', mockBlock('Play'), mockBlock('HeroText'))),
                    ...Array.from({ length: 4 }, () => mockBlock('Card'))),
                mockBlock('Heading is-short'),
                mockBlock('Shelf is-low', ...Array.from({ length: 5 }, () => mockBlock('Card'))),
                mockBlock('Dock', mockBlock('Dot'), mockBlock('Dot'), mockBlock('Dot')))));

    const buildStylePreview = () => {
        const mock = buildSteamMock();
        const swatches = h('div', { class: 'MaterialThemeSettings_Swatches', role: 'radiogroup', 'aria-label': translate('Source Color') });
        const caption = h('div', { class: 'MaterialThemeSettings_SwatchCaption' });
        const appearance = h('div', { class: 'MaterialThemeSettings_Segmented', role: 'radiogroup', 'aria-label': translate('Appearance') });
        const note = h('div', { class: 'MaterialThemeSettings_StyleNote' });
        // Accent color editor, shown only for Custom/Dynamic (see mountAccentEditor).
        const accentHost = h('div', { class: 'MaterialThemeSettings_Accent_Host' });
        const accent = h('div', { class: 'MaterialThemeSettings_Accent', hidden: '' }, accentHost);
        const section = h('section', { class: `MaterialThemeSettings_StylePreview ${CLS.owned}`, 'aria-label': translate('Style preview') },
            mock,
            h('div', { class: 'MaterialThemeSettings_StylePicker' },
                caption,
                swatches,
                accent,
                h('div', { class: 'MaterialThemeSettings_StyleRow' },
                    h('span', { class: 'MaterialThemeSettings_StyleRowLabel' }, translate('Appearance')),
                    appearance),
                note));
        return {
            section, mock, swatches, caption, appearance, note, accent, accentHost,
            accentRoot: null, accentFailed: false, colorKey: '', appearanceKey: '',
        };
    };

    // The editor component behind the theme settings (Millennium's class component).
    const findEditorInstance = (sidebar) => {
        const el = sidebar?.querySelector(SEL.dropdown);
        const key = el && Object.keys(el).find((k) => k.startsWith('__reactFiber'));
        for (let fiber = key && el[key], depth = 0; fiber && depth < 40; fiber = fiber.return, depth++) {
            if (typeof fiber.stateNode?.RenderColorsOpts === 'function') return fiber.stateNode;
        }
        return null;
    };

    const showAccentFallback = (ui) => {
        ui.accentFailed = true;
        ui.accent.append(h('button', {
            type: 'button',
            class: 'MaterialThemeSettings_Accent_Fallback',
            onClick: () => selectCategory('Colors'),
        }, translate('Change the accent color in Colors')));
    };

    // Renders Millennium's own color options (the Colors tab body: picker + Reset) here, with
    // Steam's React from SharedJSContext. Saving, #RootColors and the live custom/dynamic
    // palette update all stay Millennium's own logic.
    const mountAccentEditor = (ui, sidebar) => {
        if (ui.accentRoot || ui.accentFailed) return;
        const ctx = sharedContext();
        const React = ctx.SP_REACT;
        const ReactDOM = ctx.SP_REACTDOM;
        const editor = findEditorInstance(sidebar);
        if (typeof React?.createElement !== 'function' || typeof ReactDOM?.createRoot !== 'function' || !editor) {
            showAccentFallback(ui);
            return;
        }
        try {
            const onError = (error) => {
                console.warn('[Material settings] Accent color editor failed.', error);
                ui.accentRoot?.unmount();
                ui.accentRoot = null;
                if (!ui.accentFailed) showAccentFallback(ui);
            };
            ui.accentRoot = ReactDOM.createRoot(ui.accentHost, { onUncaughtError: onError, onCaughtError: onError });
            ui.accentRoot.render(React.createElement(editor.RenderColorsOpts));
        } catch (error) {
            console.warn('[Material settings] Accent color editor failed.', error);
            ui.accentRoot = null;
            showAccentFallback(ui);
        }
    };

    const openAccentPicker = () => {
        const ui = state.ui?.style;
        const input = ui?.accentHost.querySelector('input[type="color"]');
        if (!input) {
            if (ui?.accentFailed) selectCategory('Colors');
            return;
        }
        try {
            input.showPicker();
        } catch {
            input.click();
        }
    };

    const renderSwatches = (ui, definition) => {
        const choices = Object.keys(definition?.values || {});
        const key = choices.join('|');
        if (ui.colorKey === key) return;
        ui.colorKey = key;
        ui.swatches.replaceChildren(...choices.map((choice) => {
            const kind = paletteKind(definition, choice);
            const inner = h('span', { class: 'MaterialThemeSettings_Swatch_Inner' });
            if (kind === 'custom' || kind === 'dynamic') {
                inner.append(glyph(SWATCH_GLYPHS[kind === 'custom' ? 'Custom' : 'Dynamic']));
            } else if (kind === 'matugen') {
                inner.append(glyph(SWATCH_GLYPHS.Matugen));
            } else {
                inner.append(
                    h('span', { class: 'MaterialThemeSettings_Swatch_Top' }),
                    h('span', { class: 'MaterialThemeSettings_Swatch_Left' }),
                    h('span', { class: 'MaterialThemeSettings_Swatch_Right' }));
            }
            return h('button', {
                type: 'button',
                class: 'MaterialThemeSettings_Swatch',
                role: 'radio',
                title: choice,
                'aria-label': choice,
                'data-choice': choice,
                'data-kind': kind,
                'data-mts-palette': choice,
                onClick: () => {
                    // A second click on the selected Custom/Dynamic swatch opens the color picker.
                    const accentKind = kind === 'custom' || kind === 'dynamic';
                    if (accentKind && readSelectedChoice(state.sidebar, COLOR_CONDITION) === choice) {
                        openAccentPicker();
                        return;
                    }
                    setChoice(COLOR_CONDITION, choice);
                },
            }, inner);
        }));
    };

    const renderAppearance = (ui, definition) => {
        const choices = Object.keys(definition?.values || {});
        const key = choices.join('|');
        if (ui.appearanceKey === key) return;
        ui.appearanceKey = key;
        ui.appearance.replaceChildren(...choices.map((choice) => h('button', {
            type: 'button',
            class: 'MaterialThemeSettings_Segmented_Item',
            role: 'radio',
            'data-choice': choice,
            onClick: () => setChoice(APPEARANCE_CONDITION, choice),
        }, translate(choice))));
    };

    const syncStylePreview = (sidebar, active) => {
        const scroller = sidebar.querySelector(SEL.scroller);
        const replaced = [COLOR_CONDITION, APPEARANCE_CONDITION];
        if (active !== STYLE_PREVIEW_CATEGORY || !scroller) {
            state.ui.style?.section.remove();
            return;
        }
        const definitions = new Map((state.categories || []).flatMap((c) => c.conditions).map((c) => [c.name, c]));
        const colorDef = definitions.get(COLOR_CONDITION);
        const appearanceDef = definitions.get(APPEARANCE_CONDITION);
        if (!colorDef) return;

        const ui = (state.ui.style ??= buildStylePreview());
        if (scroller.firstElementChild !== ui.section) scroller.prepend(ui.section);
        // teardown() removes our <style> with the other owned nodes while the built rules stay
        // cached (ensureStyleRule skips them), so put the node back when reopening.
        if (styleRules.map.size && !styleRules.node?.isConnected) flushStyleRules();

        const [rawAccent, rawStyle] = readRootVars('--custom-accent-color', '--md-color-generation-style');
        const accent = rawAccent.toLowerCase();
        const generationStyle = rawStyle.toLowerCase() || 'fidelity';
        ensurePalettes(colorDef, accent, generationStyle);
        if (appearanceDef) ensureAppearances(appearanceDef);
        renderSwatches(ui, colorDef);
        if (appearanceDef) renderAppearance(ui, appearanceDef);

        const color = readSelectedChoice(sidebar, COLOR_CONDITION);
        const look = appearanceDef ? readSelectedChoice(sidebar, APPEARANCE_CONDITION) : '';
        setAttr(ui.mock, 'data-mts-palette', color || null);
        setAttr(ui.section, 'data-mts-appearance', look || null);
        // Also on the mock itself: its palette rule redefines surfaces, and OLED's black
        // surfaces (!important) only win when both rules sit on the same element.
        setAttr(ui.mock, 'data-mts-appearance', look || null);
        ui.section.style.setProperty('--mts-accent', accent || 'var(--md-sys-color-primary)');

        for (const button of ui.swatches.children) {
            const selected = button.dataset.choice === color;
            const accentKind = button.dataset.kind === 'custom' || button.dataset.kind === 'dynamic';
            setAttr(button, 'aria-checked', String(selected));
            setAttr(button, 'title', selected && accentKind
                ? `${button.dataset.choice} · click again to change the accent color`
                : button.dataset.choice);
        }

        // Accent color only matters for Custom/Dynamic: show the editor just for those.
        const needsAccent = ['custom', 'dynamic'].includes(paletteKind(colorDef, color));
        setAttr(ui.accent, 'hidden', needsAccent ? null : '');
        if (needsAccent) mountAccentEditor(ui, sidebar);
        for (const button of ui.appearance.children) {
            setAttr(button, 'aria-checked', String(button.dataset.choice === look));
        }
        setText(ui.caption, color ? `${translate('Source color')} · ${translate(color)}` : translate('Source color'));

        // Millennium itself asks for a Steam restart when the theme settings close.
        setText(ui.note, stripBBCode(translate(colorDef.rawDescription || colorDef.description || '')));

        // The picker replaces these two rows; keep them in the DOM for Millennium.
        for (const condition of replaced) {
            const field = sidebar.querySelector(fieldSelector(condition));
            if (field) setAttr(field, 'data-mts-replaced', '');
        }
    };

    // ---------- lifecycle ----------

    const teardown = () => {
        // Unmount the React root we created before its host node goes away.
        try { state.ui?.style?.accentRoot?.unmount(); } catch { /* already gone */ }
        setClass(document.documentElement, CLS.root, false);
        document.querySelectorAll(`.${CLS.sidebar}`).forEach((n) => n.classList.remove(CLS.sidebar));
        document.querySelectorAll(`.${CLS.owned}`).forEach((n) => n.remove());
        document.querySelectorAll('[data-mts-sub], [data-mts-flash], [data-mts-replaced]').forEach((n) => {
            n.removeAttribute('data-mts-sub');
            n.removeAttribute('data-mts-flash');
            n.removeAttribute('data-mts-replaced');
        });
        styleRules.node = null; // removed with the other owned nodes; rules stay cached
        if (state.sidebar) log('closed');
        state.sidebar = null;
        state.ui = null;
        state.optionsKey = '';
        state.optionsRef = null;
        state.categories = null;
        state.index = [];
        state.query = '';
        state.requested = '';
    };

    const update = () => {
        const sidebar = state.enabled ? findMaterialSidebar() : null;
        if (!sidebar || !isShown(sidebar)) {
            if (state.sidebar || document.querySelector(`.${CLS.owned}, .${CLS.sidebar}`)) teardown();
            return;
        }
        if (state.sidebar && state.sidebar !== sidebar) teardown();

        const categories = readCategories(sidebar);
        if (!categories?.length) return;

        const content = sidebar.querySelector(SEL.content);
        const editor = sidebar.querySelector(SEL.editor);
        if (!content || !editor) return;

        if (!state.sidebar) log('opened');
        state.sidebar = sidebar;
        const badgeLabel = JSON.stringify(translate('Alt Settings'));
        if (sidebar.style.getPropertyValue('--mts-alt-settings-label') !== badgeLabel) {
            sidebar.style.setProperty('--mts-alt-settings-label', badgeLabel);
        }
        state.ui ??= buildUI();
        setClass(document.documentElement, CLS.root, true);
        setClass(sidebar, CLS.sidebar, true);

        const { nav, header, list, title, count } = state.ui;
        if (nav.parentElement !== content) content.insertBefore(nav, editor);
        if (header.parentElement !== content) content.insertBefore(header, editor);

        const optionsKey = categories.map((c) => `${c.label}:${c.conditions.length}`).join('|');
        if (optionsKey !== state.optionsKey) {
            state.optionsKey = optionsKey;
            state.index = buildIndex(categories);
            renderCategories(categories);
            renderResults();
        }

        const active = detectCategory(sidebar, categories);
        for (const button of list.children) {
            const selected = button.dataset.category === active;
            setAttr(button, 'aria-selected', String(selected));
            // Compare the attribute, not the tabIndex property: reading tabIndex forces a style recalculation.
            setAttr(button, 'tabindex', selected ? '0' : '-1');
        }
        setText(title, translate(active));
        const fields = sidebar.querySelectorAll(`${SEL.body} > ${SEL.field}`).length;
        const countTemplate = translate(fields === 1 ? '{count} setting' : '{count} settings');
        setText(count, fields ? countTemplate.replace('{count}', String(fields)) : '');
        decorateFields(sidebar);
        syncShapePreview(sidebar, active);
        syncStylePreview(sidebar, active);
        syncToolbarPreview(sidebar, active);
    };

    const scheduleUpdate = () => {
        if (state.updateTimer) return;
        state.updateTimer = setTimeout(() => {
            state.updateTimer = 0;
            update();
        }, 50);
    };

    // dynamic.js adds and removes its short-lived transition style on every color change; that alone
    // changes nothing the dialog shows.
    const TRANSIENT_HEAD_IDS = new Set(['material-dynamic-transitions']);
    const isHeadStyleChange = (record) => {
        if (!document.head?.contains(record.target)) return false;
        if (record.type !== 'childList') return true;
        const nodes = [...record.addedNodes, ...record.removedNodes];
        return !nodes.length || nodes.some((n) => !TRANSIENT_HEAD_IDS.has(n.id));
    };

    const onMutations = (records) => {
        const sidebar = state.sidebar;
        let relevant = false;
        for (const record of records) {
            const target = record.target instanceof Element ? record.target : record.target.parentElement;
            // Ignore changes that happen only inside our own nodes.
            if (!target || target.closest(`.${CLS.owned}`)) continue;
            if (target === document.documentElement || isHeadStyleChange(record)) rootVars.dirty = true;
            // A class/style/aria-hidden change on the sidebar or an ancestor can show or hide it.
            if (record.type === 'attributes' && visibility.el && target.contains(visibility.el)) {
                visibility.dirty = true;
                relevant = true;
                continue;
            }
            // Closed: keep watching the whole window for the editor to appear (update() is cheap then).
            // Open: only the dialog itself and <head> (theme CSS, accent and palette styles) matter,
            // so game switches or scrolling behind the dialog are ignored.
            if (!sidebar || !sidebar.isConnected || sidebar.contains(target) || isHeadStyleChange(record)) relevant = true;
            if (relevant) break;
        }
        if (relevant) scheduleUpdate();
    };

    function onListKeyDown(event) {
        const buttons = [...state.ui.list.children];
        const index = buttons.indexOf(document.activeElement);
        if (index < 0) return;
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: buttons.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        const target = buttons[(next + buttons.length) % buttons.length];
        target.focus();
        target.click();
    }

    const onKeyDown = (event) => {
        if (event.ctrlKey && event.shiftKey && event.code === 'KeyM') {
            event.preventDefault();
            toggle();
            return;
        }
        if (!state.ui) return;
        if (event.ctrlKey && !event.shiftKey && event.code === 'KeyF') {
            event.preventDefault();
            state.ui.input.focus();
            state.ui.input.select();
            return;
        }
        if (event.code === 'Escape' && document.activeElement === state.ui.input && state.query) {
            event.preventDefault();
            event.stopPropagation();
            state.query = '';
            renderResults();
        }
    };

    const observer = new MutationObserver(onMutations);
    const onLocalizationReady = () => {
        teardown();
        scheduleUpdate();
    };

    const stop = () => {
        observer.disconnect();
        trackVisibility(null);
        document.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('material-localization-ready', onLocalizationReady);
        window.removeEventListener('material-wallpaper-accent', scheduleUpdate);
        clearTimeout(state.updateTimer);
        clearTimeout(state.flashTimer);
        teardown();
        if (window[STATE_KEY] === api) delete window[STATE_KEY];
    };

    const toggle = () => {
        state.enabled = !state.enabled;
        update();
    };

    const api = { update, toggle, stop, state };
    window[STATE_KEY] = api;

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'aria-hidden', 'data-focused-item-type'],
    });
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('material-localization-ready', onLocalizationReady);
    window.addEventListener('material-wallpaper-accent', scheduleUpdate);
    update();
})();
