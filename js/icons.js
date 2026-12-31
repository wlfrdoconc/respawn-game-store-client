// Icons used inside templates, as {{> icon-cart}}.
// They live here because Live Server inserts its reload script before the first
// closing svg tag in any .html file it serves, which breaks the template.
const ICONS = {
    'icon-dot': `<svg viewBox="0 0 40 40" width="15" height="15" aria-hidden="true">
        <circle cx="20" cy="20" r="19" fill="#6B35F2"/>
        <ellipse cx="13" cy="12" rx="6" ry="4" fill="#fff" opacity=".22"/>
        <g class="dot-eyes">
        <ellipse cx="14.5" cy="19" rx="2.7" ry="4.6" fill="#0E0A17"/>
        <ellipse cx="25.5" cy="19" rx="2.7" ry="4.6" fill="#0E0A17"/>
        <circle cx="15.3" cy="17" r="1" fill="#fff"/>
        <circle cx="26.3" cy="17" r="1" fill="#fff"/>
        </g>
        </svg>`,

    'icon-search': `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5"/>
        <path d="M16 16l5 5"/>
        </svg>`,

    'icon-cart': `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 4h3l3 12h11l2-9H6"/>
        <circle cx="9" cy="20" r="1"/>
        <circle cx="18" cy="20" r="1"/>
        </svg>`,

    'icon-left': `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7"/>
        </svg>`,

    'icon-right': `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 5l7 7-7 7"/>
        </svg>`,

    'icon-pause': `<svg class="icon-pause" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
        <rect x="6" y="5" width="4" height="14" rx="1.5"/>
        <rect x="14" y="5" width="4" height="14" rx="1.5"/>
        </svg>`,

    'icon-play': `<svg class="icon-play" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
        <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/>
        </svg>`
};
