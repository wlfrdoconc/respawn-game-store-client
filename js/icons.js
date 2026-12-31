// Icons used inside templates, as {{> icon-search}}.
// They live here because Live Server inserts its reload script before the first
// closing svg tag in any .html file it serves, which breaks the template.
const ICONS = {
    'icon-search': `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5"/>
        <path d="M16 16l5 5"/>
        </svg>`,

    'icon-plus': `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true">
        <path d="M12 5v14M5 12h14"/>
        </svg>`
};
