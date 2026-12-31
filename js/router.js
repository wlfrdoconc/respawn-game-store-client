// Page addresses, such as #/console and #/product/12, so refresh, Back and
// sharing a link all work. Links and goTo() change the address, and the address
// decides which page is drawn.

// Each history entry remembers its place in line and how far down it was.
let shownIndex = 0;
let goingBack = false;
let pageIsReady = false;
let scrollTimer;

function goTo(address) {
    if (location.hash === address) openPage();
    else location.hash = address;
}

// Builds "#/console?platform=N64,SNES". Empty choices are left out.
function addressFor(path, choices = {}) {
    const query = Object.entries(choices)
        .map(([name, value]) => [name, [value].flat().filter(Boolean)])
        .filter(([, values]) => values.length > 0)
        .map(([name, values]) =>
            `${name}=${values.map(encodeURIComponent).join(',')}`
        )
        .join('&');

    return `#/${path}${query ? `?${query}` : ""}`;
}

function openPage() {
    const [path, query = ""] = location.hash.replace(/^#\/?/, '').split('?');
    const [page, id] = path.split('/');
    const choices = new URLSearchParams(query);

    pageIsReady = false;
    hideSuggestions();
    markActiveSection(page);

    if (page === "") return drawHome();
    if (page === 'search' || SECTIONS[page]) return drawCatalog(page, choices);
    if (page === 'product') return drawProduct(Number(id));
    if (page === 'checkout') return drawCheckout();
    if (page === 'order-placed') return drawOrderPlaced();
    if (page === 'orders') return drawOrders();
    if (page === 'about') return drawAbout();
    if (page === 'profile') return drawProfile(choices.get('then') === 'checkout');

    return drawNotFound();
}

function drawNotFound() {
    const root = startPage('not-found-page', "Page not found");

    root.className = 'page';

    return showMessage(root, {
        level: 1,
        title: "There’s nothing at this address.",
        text: "The link might be old or mistyped.",
        actions: [{ label: "Go to the homepage", address: "#/" }]
    });
}

// Call once a page has its content, so Back returns to the same spot.
function pageReady() {
    if (pageIsReady) return;

    pageIsReady = true;

    window.scrollTo({
        top: history.state?.scroll || 0, behavior: 'instant'
    });
}

function remember(changes, address = location.hash) {
    history.replaceState({ ...history.state, ...changes }, '', address || '#/');
}

window.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);

    const address = location.hash;

    scrollTimer = setTimeout(() => {
        if (pageIsReady && location.hash === address) {
            remember({ scroll: Math.round(window.scrollY) });
        }
    }, 150);
}, { passive: true });

window.addEventListener('hashchange', () => {
    if (goingBack) {
        goingBack = false;
        return;
    }

    // A brand new entry has no state yet.
    if (history.state?.index === undefined) {
        remember({ index: shownIndex + 1 });
    }

    const { index } = history.state;
    const steps = index - shownIndex;

    // The browser has already moved, so step back while we ask.
    if (steps !== 0 && profileService.hasUnsavedChanges()) {
        goingBack = true;
        history.go(-steps);

        canLeavePage(() => history.go(steps));
        return;
    }

    shownIndex = index;
    closeDialog();
    closeCart();
    openPage();
});

function startRouter() {
    history.scrollRestoration = 'manual';
    remember({ index: history.state?.index || 0 });
    shownIndex = history.state.index;
    openPage();
}
