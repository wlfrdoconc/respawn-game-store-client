// Search across every category, with suggestions and "Did you mean".

const SEARCH_ALIASES = {
    gc: "gamecube", gcn: "gamecube", gb: "game boy", vita: "ps vita",
    ps: "playstation", psx: "ps1",
    botw: "breath of the wild", oot: "ocarina of time",
    gta: "grand theft auto", ff: "final fantasy", ssb: "super smash",
    cod: "call of duty", wow: "world of warcraft"
};

function plainText(text) {
    return text.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[’'.:]/g, '')
        .replace(/-/g, ' ');
}

function searchWords(text) {
    return plainText(text)
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
        .flatMap(word => (SEARCH_ALIASES[word] || word).split(' '))
        // "controllers" also finds "controller"
        .map(word => word.length > 4 && /[^s]s$/.test(word)
            ? word.slice(0, -1)
            : word
        );
}

function searchProducts(products, text) {
    const words = searchWords(text);

    if (words.length === 0) return [];

    const everything = product => {
        const name = plainText(product.name);

        const rest = plainText([
            product.platform, PLATFORMS[product.platform]?.full,
            product.family, product.subCategory, product.categoryName
        ].filter(Boolean).join(' '));

        return ` ${name} ${rest} ${name.replace(/ /g, '')}`;
    };

    const nameMatches = product => words.filter(word =>
        ` ${plainText(product.name)}`.includes(` ${word}`)
    ).length;

    return products
        .filter(product => {
            const text = everything(product);

            // Short words only count at the start of a word. Joining the words
            // lets "golden eye" find "GoldenEye".
            return words.every(word =>
                text.includes(word.length < 4 ? ` ${word}` : word)
            ) || (words.length > 1 && text.includes(` ${words.join('')}`));
        })
        .sort((a, b) => nameMatches(b) - nameMatches(a));
}

// How many letters have to change to turn one word into the other.
function letterDistance(a, b) {
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

    for (let i = 1; i <= a.length; i++) {
        const row = [i];

        for (let j = 1; j <= b.length; j++) {
            row[j] = Math.min(
                previous[j] + 1,
                row[j - 1] + 1,
                previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
        }

        previous = row;
    }

    return previous[b.length];
}

function didYouMean(products, text) {
    const known = [...new Set(products.flatMap(product =>
        plainText([product.name, product.subCategory, product.platform]
            .filter(Boolean).join(' ')
        ).split(/[^a-z0-9]+/)
    ))].filter(word => word.length > 3);

    let changed = false;

    const guess = plainText(text).split(' ').filter(Boolean).map(word => {
        if (word.length < 4 || known.includes(word)) return word;

        const [closest] = known
            .map(option => ({ option, distance: letterDistance(word, option) }))
            .sort((a, b) => a.distance - b.distance);

        if (!closest || closest.distance > 2) return word;

        changed = true;
        return closest.option;
    }).join(' ');

    return changed && searchProducts(products, guess).length > 0 ? guess : "";
}

/* The search box in the header */

function searchStore() {
    const query = document.getElementById('store-search').value.trim();

    if (!query) return;

    hideSuggestions();
    goTo(addressFor('search', { q: query }));
}

// Escape closes the list until the shopper types again.
let searchDismissed = false;

async function showSuggestions(typed = false) {
    if (typed) searchDismissed = false;
    if (searchDismissed) return;

    const input = document.getElementById('store-search');
    const text = input.value.trim();

    if (text.length < 2) return hideSuggestions();

    let store;

    try {
        store = productService.store || await productService.getStore();
    }
    catch {
        return; // Searching still works, and shows the "isn't answering" page.
    }

    const found = searchProducts(store.products, text);

    const html = await templateBuilder.render('suggestions', {
        products: found.slice(0, 5),
        total: found.length,
        hasMore: found.length > 5
    });

    // The shopper may have kept typing or moved on.
    if (!input.isConnected || input.value.trim() !== text ||
        !input.form.contains(document.activeElement)) return;

    if (found.length === 0) return hideSuggestions();

    const list = document.getElementById('suggestions');

    list.innerHTML = html;
    list.hidden = false;
}

function hideSuggestions() {
    const list = document.getElementById('suggestions');

    if (!list) return;

    list.hidden = true;
    list.replaceChildren();
}

function handleSearchKeys(event) {
    const list = document.getElementById('suggestions');

    if (event.key === 'Escape' && !list.hidden) {
        event.preventDefault();
        hideSuggestions();
        searchDismissed = true;
        document.getElementById('store-search').focus();
        return;
    }

    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || list.hidden) return;

    event.preventDefault();

    const stops = [
        document.getElementById('store-search'),
        ...list.querySelectorAll('a, button')
    ];

    const change = event.key === 'ArrowDown' ? 1 : -1;
    const next = stops.indexOf(document.activeElement) + change;

    stops[(next + stops.length) % stops.length].focus();
}

function handleSearchBlur(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return;

    searchDismissed = false;
    hideSuggestions();
}
