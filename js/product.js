// One product: photo, price, quantity and more like it.

let productPage = null;

async function drawProduct(productId) {
    const root = startPage('product-page');

    root.className = 'page';

    const timer = showLoadingSoon(
        root, '<p class="loading-text" role="status">Getting it off the shelf…</p>'
    );

    try {
        const store = await productService.getStore();

        if (!root.isConnected) return;

        const product = store.products.find(
            item => item.productId === productId
        );

        if (!product) {
            return await showMessage(root, {
                level: 1,
                title: "That one isn’t here anymore.",
                text: "The link might be old, or we stopped selling it. Search for it, or have a look around.",
                actions: [{ label: "See everything", address: "#/all" }]
            });
        }

        const section = sectionOf(product);

        // Going back to the list keeps the filters it had.
        const cameFrom = catalog?.products?.some(
            item => item.productId === productId
        );

        const similar = store.products.filter(item =>
            item.productId !== productId && (product.platform
                ? item.platform === product.platform
                : item.categoryId === product.categoryId &&
                  item.subCategory === product.subCategory)
        ).slice(0, 5);

        const html = await templateBuilder.render('product-detail', {
            ...product,
            backAddress: cameFrom ? catalogAddress() : addressFor(section),
            backLabel: cameFrom ? catalog.title : SECTIONS[section].label,
            platformAddress: product.platform &&
                addressFor('all', { platform: product.platform }),
            genreLabel: product.isGame ? "Genre" : "Type",
            products: similar,
            hasSimilar: similar.length > 0,
            similarTitle: product.platform
                ? `More for ${product.platform}`
                : "More like this"
        }, ['product', 'buy']);

        if (!root.isConnected) return;

        document.title = `${product.name} | Respawn`;
        root.innerHTML = html;
        productPage = { root, product, quantity: 1 };

        markActiveSection(section);
        updateProductBuy();
        updateBuyControls();
        pageReady();
    }
    catch (error) {
        console.error(error);

        if (root.isConnected) showStoreOffline(root);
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
