// The parts around every page: sections, toasts, cart buttons and the animation
// switch.

// Every shop page and the API categories it covers. Categories are looked up by
// name, so their ids can be anything.
const SECTIONS = {
    console: { label: "Console", categories: ["Console Games"] },
    handheld: { label: "Handheld", categories: ["Handheld Games"] },
    pc: { label: "PC", categories: ["PC Games"] },
    systems: { label: "Systems", categories: ["Consoles", "Handheld Consoles"] },
    accessories: { label: "Accessories", categories: ["Gaming Accessories"] },
    collectibles: {
        label: "Collectibles",
        categories: ["Figurines & Collectibles", "Trading Cards"]
    },
    games: {
        label: "All games",
        categories: ["Console Games", "Handheld Games", "PC Games"]
    },
    retro: {
        label: "Retro games",
        categories: ["Console Games", "Handheld Games"],
        only: product => product.retro
    },
    all: { label: "Everything", categories: [] }
};

function sectionOf(product) {
    return Object.keys(SECTIONS).find(
        key => SECTIONS[key].categories.includes(product.categoryName)
    ) || 'all';
}

function markActiveSection(section) {
    document.querySelectorAll('[data-section]').forEach(link => {
        if (link.dataset.section === section) {
            link.setAttribute('aria-current', 'page');
        }
        else {
            link.removeAttribute('aria-current');
        }
    });
}

/* Toasts */

let toastTimer;

// toast: { title, name, img, viewCart, undo, bad }
function showToast(toast) {
    clearTimeout(toastTimer);
    moveToast();

    templateBuilder.build('toast', toast, 'errors');

    toastTimer = setTimeout(hideToast, 6000);
}

// Nothing outside an open cart can be clicked, so its messages go inside it.
function moveToast() {
    const place = document.querySelector('#cart-drawer [data-part="toast"]') ||
        document.getElementById('toast-place');

    const messages = document.getElementById('errors');

    if (messages.parentElement !== place) place.append(messages);
}

function hideToast() {
    clearTimeout(toastTimer);
    templateBuilder.clear('errors');
}

/* Add to cart buttons and the cart count */

let addedProductId = null;
let addedTimer;

function addFromCard(button) {
    addProductToCart(Number(button.closest('.buy').dataset.productId));
}

function stepCart(button) {
    changeCartQuantity(
        Number(button.closest('.buy').dataset.productId),
        Number(button.dataset.step)
    );
}

// Keeps every "Add to cart" in step with what's in the cart. Once something is
// in there, the button turns into a stepper.
function updateBuyControls() {
    document.querySelectorAll('.buy').forEach(box => {
        const { name } = box.dataset;
        const stock = Number(box.dataset.stock);
        const quantity = cartService.getQuantity(Number(box.dataset.productId));

        const add = box.querySelector('[data-part="add"]');
        const stepper = box.querySelector('[data-part="stepper"]');
        const full = quantity >= stock;

        // The small plus buttons have no stepper, so they stay a plus.
        if (!stepper) {
            add.disabled = full;

            add.setAttribute('aria-label', full
                ? `${name}: all ${stock} in your cart`
                : `Add ${name} to cart`);
            return;
        }

        const hadFocus = box.contains(document.activeElement);

        add.hidden = quantity > 0;
        stepper.hidden = quantity === 0;

        stepper.querySelector('[data-part="count"]').textContent = quantity;
        stepper.querySelector('[data-step="-1"]').disabled = quantity <= 1;
        stepper.querySelector('[data-step="1"]').disabled = full;

        // The control in use may have just been hidden or switched off.
        const inUse = document.activeElement;

        if (hadFocus && (!box.contains(inUse) ||
            inUse.closest('[hidden], :disabled'))) {
            const next = quantity === 0
                ? add
                : stepper.querySelector('[data-step="1"]:enabled') ||
                    stepper.querySelector('button:enabled') || box;

            next.focus({ preventScroll: true });
        }
    });
}

function isJustAdded(productId) {
    return productId === addedProductId;
}

function markAdded(productId) {
    clearTimeout(addedTimer);

    addedProductId = productId;
    updateProductBuy();

    addedTimer = setTimeout(() => {
        addedProductId = null;
        updateProductBuy();
    }, 1600);
}

function popCartCount() {
    const count = document.getElementById('cart-items');

    if (!count) return;

    count.classList.remove('is-popping');
    void count.offsetWidth; // restarts the animation
    count.classList.add('is-popping');
}

/* Animations */

const MOTION_KEY = 'respawn:animations';
const LESS_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

function applyMotion() {
    const off = localStorage.getItem(MOTION_KEY) === 'off';

    document.documentElement.classList.toggle('still', off);

    document.getElementById('motion-toggle').textContent =
        off ? "Turn animations on" : "Turn animations off";

    startKnight(document.querySelector('.hero-knight'));
}

function animationsAreOff() {
    return document.documentElement.classList.contains('still') || LESS_MOTION.matches;
}

function toggleMotion() {
    const off = localStorage.getItem(MOTION_KEY) === 'off';

    localStorage.setItem(MOTION_KEY, off ? 'on' : 'off');
    applyMotion();
}

// Used by onerror on product images.
function showNoImage(image) {
    image.onerror = null;
    image.src = NO_IMAGE;
}

document.addEventListener('DOMContentLoaded', applyMotion);
LESS_MOTION.addEventListener('change', applyMotion);
