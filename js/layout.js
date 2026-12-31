// The parts around every page: category tabs, toasts and the animation switch.

// Tabs are matched to API categories by name, so the ids can be anything.
const STORE_TABS = [
    { label: "Retro", category: "Retro Games" },
    { label: "Console", category: "Console Games" },
    { label: "PC", category: "PC Games" },
    { label: "Accessories", category: "Gaming Accessories" }
];

let activeTab = null;
let shownTabs = null;

function renderCategoryTabs(categories) {
    const tabs = STORE_TABS.flatMap(tab => {
        const match = categories.find(c => c.name === tab.category);

        return match
            ? [{ label: tab.label, categoryId: match.categoryId }]
            : [];
    });

    // Redrawing would drop keyboard focus, so only do it on a real change.
    if (JSON.stringify(tabs) === JSON.stringify(shownTabs)) return;

    shownTabs = tabs;

    templateBuilder.build(
        'category-tabs', { tabs }, 'category-tabs', markActiveTab
    );
}

function tabLabel(categoryId) {
    return shownTabs?.find(tab => tab.categoryId === categoryId)?.label ||
        "Everything";
}

function retroCategoryId() {
    return shownTabs?.find(tab => tab.label === "Retro")?.categoryId;
}

function markActiveTab() {
    document.querySelectorAll('.category-tab').forEach(tab => {
        if (Number(tab.dataset.categoryId) === activeTab) {
            tab.setAttribute('aria-current', 'page');
        }
        else {
            tab.removeAttribute('aria-current');
        }
    });
}

// 0 is "Everything". null shows the tabs with none of them picked.
function showCategoryTabs(categoryId = null) {
    activeTab = categoryId;
    document.getElementById('category-tabs').hidden = false;
    markActiveTab();
}

function hideCategoryTabs() {
    activeTab = null;
    document.getElementById('category-tabs').hidden = true;
}

/* Toasts */

let toastTimer;

// toast: { title, name, img, viewCart, undo, bad }
function showToast(toast) {
    clearTimeout(toastTimer);

    templateBuilder.build('toast', toast, 'errors');

    toastTimer = setTimeout(hideToast, 6000);
}

function hideToast() {
    clearTimeout(toastTimer);
    templateBuilder.clear('errors');
}

/* Add to cart buttons and the cart count */

let addedProductId = null;
let addedTimer;

// Keeps every "Add to cart" button in step with what's in the cart.
function updateAddButtons() {
    document.querySelectorAll('.add-to-cart').forEach(button => {
        const { name } = button.dataset;
        const stock = Number(button.dataset.stock);
        const productId = Number(button.dataset.productId);

        const added = productId === addedProductId;
        const full = cartService.getQuantity(productId) >= stock;

        const fullLabel = stock === 1
            ? "It’s in your cart"
            : `All ${stock} in your cart`;

        button.disabled = full;
        button.classList.toggle('is-added', added);

        button.textContent =
            added ? "Added" : full ? fullLabel : "Add to cart";

        button.setAttribute(
            'aria-label',
            full ? `${name}: ${fullLabel}` : `Add ${name} to cart`
        );
    });
}

function isJustAdded(productId) {
    return productId === addedProductId;
}

function markAdded(productId) {
    clearTimeout(addedTimer);

    addedProductId = productId;
    updateAddButtons();
    updateProductBuy();

    addedTimer = setTimeout(() => {
        addedProductId = null;
        updateAddButtons();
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

function applyMotion() {
    const off = localStorage.getItem(MOTION_KEY) === 'off';

    document.documentElement.classList.toggle('still', off);

    document.getElementById('motion-toggle').textContent =
        off ? "Turn animations on" : "Turn animations off";
}

function toggleMotion() {
    const off = localStorage.getItem(MOTION_KEY) === 'off';

    localStorage.setItem(MOTION_KEY, off ? 'on' : 'off');
    applyMotion();
}

function animationsAreOff() {
    return document.documentElement.classList.contains('still') ||
        matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Used by onerror on product images.
function showBlankCover(image) {
    image.onerror = null;
    image.src = 'images/v5/blank.webp';
    image.parentElement.classList.remove('product-art--photo');
    image.parentElement.classList.add('is-blank');
}

document.addEventListener('DOMContentLoaded', () => {
    applyMotion();
    renderCategoryTabs([]);
});
