// One product: photo, price, quantity and more like it.

let productPage = null;

async function showProductDetail(productId) {
    if (!canLeavePage(() => showProductDetail(productId))) return;

    const root = startPage('product-page');

    root.className = 'page';
    showCategoryTabs();
    hideSuggestions();

    const timer = showLoadingSoon(
        root, '<p class="loading-text" role="status">Getting it off the shelf…</p>'
    );

    try {
        const store = await productService.getStore();

        renderCategoryTabs(store.categories);

        if (!root.isConnected) return;

        const product = store.products.find(
            item => item.productId === productId
        );

        if (!product) {
            return await showDotMessage(root, {
                level: 1,
                image: "dot-lost.webp",
                alt: "Dot hiding between two blocks",
                title: "That game isn’t here anymore.",
                text: "The link might be old, or we stopped selling it. Search for it, or have a look around.",
                actions: [{ label: "See everything", action: "loadCatalog()" }]
            });
        }

        const isGear = product.categoryName === "Gaming Accessories";

        const similar = store.products.filter(item =>
            item.productId !== productId && (product.console
                ? item.console === product.console
                : item.categoryId === product.categoryId &&
                  item.subCategory === product.subCategory)
        ).slice(0, 4);

        const categoryLabel = STORE_TABS.find(
            tab => tab.category === product.categoryName
        )?.label || product.categoryName;

        const html = await templateBuilder.render('product-detail', {
            ...product,
            categoryLabel,
            showConsole: Boolean(product.console) &&
                product.console !== categoryLabel,
            products: similar,
            hasSimilar: similar.length > 0,
            similarTitle: isGear || !product.console
                ? "More like this"
                : `More for ${product.console}`
        }, ['product']);

        if (!root.isConnected) return;

        root.innerHTML = html;
        productPage = { root, product, quantity: 1 };

        showCategoryTabs(product.categoryId);
        updateProductBuy();
        updateAddButtons();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) {
            showStoreOffline(root, `showProductDetail(${Number(productId)})`);
        }
    }
    finally {
        clearTimeout(timer);
    }
}

// Also runs whenever the cart changes, since that changes how many are left.
function updateProductBuy() {
    if (!productPage?.root.isConnected || productPage.product.out) return;

    const { root, product } = productPage;
    const inCart = cartService.getQuantity(product.productId);
    const room = Math.max(0, product.stock - inCart);

    const quantity = Math.max(1, Math.min(productPage.quantity, room));

    productPage.quantity = quantity;

    const find = name => root.querySelector(`[data-part="${name}"]`);
    const hadFocus = find('buy').contains(document.activeElement);

    find('buy').hidden = room === 0;
    find('full').hidden = room > 0;

    find('full-text').textContent = product.stock === 1
        ? "The last one is in your cart."
        : `All ${product.stock} are in your cart.`;

    if (room === 0) {
        if (hadFocus) find('full').querySelector('button').focus();
        return;
    }

    find('quantity').textContent = quantity;
    find('less').disabled = quantity <= 1;
    find('more').disabled = quantity >= room;

    find('add').textContent = isJustAdded(product.productId)
        ? "Added"
        : quantity > 1
            ? `Add ${quantity} to cart, ${formatPrice(product.price * quantity)}`
            : "Add to cart";
}

function changeProductQuantity(change) {
    productPage.quantity += change;
    updateProductBuy();
}

async function addProductFromPage() {
    const { product, quantity } = productPage;

    await addProductToCart(product.productId, quantity);

    if (productPage.product === product && userService.isLoggedIn()) {
        productPage.quantity = 1;
        updateProductBuy();
    }
}

/* The photo leans towards the pointer */

function tiltPhoto(event) {
    if (animationsAreOff()) return;

    const stage = event.currentTarget;
    const box = stage.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;

    stage.querySelector('img').style.transform =
        `perspective(900px) rotateY(${x * 26}deg) rotateX(${-y * 16}deg)`;
}

function straightenPhoto(event) {
    event.currentTarget.querySelector('img').style.transform = "";
}
