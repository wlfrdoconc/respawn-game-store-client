// Cart and checkout on one page, then order confirmed.

let cartPage = null;
let orderSubmitting = false;

async function showCart() {
    if (!canLeavePage(showCart)) return;

    if (orderSubmitting && userService.isLoggedIn()) {
        showToast({ title: "Still placing your order. One moment." });
        return;
    }

    const root = startPage('cart-page');

    root.className = 'page page--narrow';
    hideCategoryTabs();
    hideSuggestions();
    cartPage = null;

    if (!userService.isLoggedIn()) {
        return showDotMessage(root, {
            level: 1,
            image: "dot-hi.webp",
            alt: "Dot looking at you",
            title: "Sign in to see your cart.",
            text: "Anything you added before is saved to your account.",
            actions: [
                { label: "Sign in", action: "showLoginForm()" },
                { label: "Create account", action: "showRegisterForm()", outline: true }
            ]
        });
    }

    const session = cartService.sessionVersion;

    const isCurrent = () =>
        root.isConnected && session === cartService.sessionVersion;

    const timer = showLoadingSoon(
        root, '<p class="loading-text" role="status">Getting your cart…</p>'
    );

    try {
        await cartService.pending;

        if (!isCurrent()) return;

        const headers = userService.getHeaders();

        const [cart, profile, details] = await Promise.all([
            axios.get(`${config.baseUrl}/cart`, { headers }),
            axios.get(`${config.baseUrl}/profile`, { headers }),
            productService.loadDetails()
        ]);

        if (!isCurrent()) return;

        cartPage = {
            root, details, profile: profile.data, failed: false, changed: false
        };

        cartService.setCart(cart.data);
        await renderCartPage();
    }
    catch (error) {
        if (!isCurrent()) return;

        if (isSignedOutError(error)) {
            userService.expireSession();
            return;
        }

        console.error(error);
        showStoreOffline(root, "showCart()");
    }
    finally {
        clearTimeout(timer);
    }
}

function hasValidShipping(profile) {
    const fields = {
        address: 100,
        city: 50,
        state: 50,
        zip: 20
    };

    return Object.entries(fields).every(([field, maxLength]) => {
        const value = profile?.[field];

        return typeof value === "string"
            && value.trim().length > 0
            && value.length <= maxLength;
    });
}

function describeMissingAddress(profile) {
    const names = {
        address: "street address", city: "city",
        state: "state", zip: "ZIP code"
    };

    const missing = Object.keys(names)
        .filter(field => !profile?.[field]?.trim())
        .map(field => names[field]);

    if (missing.length === 4) return "We don’t have your address yet.";
    if (missing.length === 0) return "Part of your address is too long.";

    const last = missing.pop();

    return `Your address is missing a ${missing.length
        ? `${missing.join(", ")} and ${last}`
        : last}.`;
}

function describeCartItem(item, details) {
    const { product, quantity } = item;
    const { console: madeFor, year } = details[product.name] || {};
    const stock = Number(product.stock);

    const soldOut = stock <= 0;
    const tooMany = !soldOut && quantity > stock;

    return {
        ...productService.getImage(product, details),
        productId: product.productId,
        name: product.name,
        meta: [madeFor || product.subCategory, year].filter(Boolean).join(", "),
        quantity,
        line: formatPrice(item.lineTotal),
        each: quantity > 1 && Number(product.price) > 0
            ? `${quantity} × ${formatPrice(product.price)}`
            : "",
        soldOut,
        tooMany,
        canChange: !soldOut,
        stock,
        left: `${stock} ${stock === 1 ? "is" : "are"}`,
        atLimit: quantity === stock && stock < 5,
        lessOff: quantity <= 1 || orderSubmitting,
        moreOff: quantity >= stock || orderSubmitting
    };
}

function hasStockProblem() {
    return cartService.cart.items.some(
        item => item.quantity > Number(item.product.stock)
    );
}

function isOrderUncertain() {
    return sessionStorage.getItem(getOrderKey()) !== null && !orderSubmitting;
}

// Draws the cart from cartService.cart. Runs again after every cart change.
async function renderCartPage() {
    const page = cartPage;

    if (!page?.root.isConnected) return;

    const html = await templateBuilder.load('cart');

    if (page !== cartPage || !page.root.isConnected) return;

    if (cartService.cart.items.length === 0) {
        const hadFocus = page.root.contains(document.activeElement);

        await showDotMessage(page.root, {
            level: 1,
            image: "dot-empty.webp",
            alt: "Dot alone on an empty shelf",
            title: "Your cart is empty.",
            text: "Dot has been keeping the shelf warm. Put something on it.",
            actions: [
                ...(retroCategoryId() ? [{
                    label: "Shop retro",
                    action: `loadCatalog(${retroCategoryId()})`
                }] : []),
                {
                    label: "See everything", action: "loadCatalog()",
                    outline: Boolean(retroCategoryId())
                }
            ]
        });

        if (hadFocus) {
            document.getElementById('main').focus({ preventScroll: true });
        }

        return;
    }

    const { profile, details } = page;

    const items = cartService.cart.items.map(
        item => describeCartItem(item, details)
    );

    const count = cartService.getItemCount();
    const addressOk = hasValidShipping(profile);
    const uncertain = isOrderUncertain();

    let why = "";

    if (uncertain) why = "";
    else if (hasStockProblem()) {
        why = "Fix the items marked in red, then you can order.";
    }
    else if (!addressOk) why = "Add your address, then you can order.";

    redraw(page.root, Mustache.render(html, {
        items,
        count: count === 1 ? "1 item" : `${count} items`,
        subtotal: formatTotal(cartService.cart.total),
        addressOk,
        addressBad: !addressOk,
        missingText: addressOk ? "" : describeMissingAddress(profile),
        shipTo: [profile?.firstName, profile?.lastName]
            .filter(Boolean).join(" "),
        address: profile?.address,
        city: profile?.city,
        state: profile?.state,
        zip: profile?.zip,
        failed: page.failed && !orderSubmitting,
        changed: page.changed,
        uncertain,
        why,
        orderOff: Boolean(why) || uncertain || orderSubmitting,
        placing: orderSubmitting,
        orderLabel: orderSubmitting
            ? "Placing your order"
            : page.failed ? "Try again" : "Place order"
    }));
}

function changeCartQuantity(productId, change) {
    if (orderSubmitting) return;

    if (cartPage) cartPage.failed = cartPage.changed = false;
    cartService.changeQuantity(productId, change);
}

function setCartQuantity(productId, quantity) {
    if (orderSubmitting) return;

    if (cartPage) cartPage.failed = cartPage.changed = false;
    cartService.updateQuantity(productId, quantity);
}

function removeFromCart(productId) {
    if (orderSubmitting) return;

    if (cartPage) cartPage.failed = cartPage.changed = false;
    cartService.removeItem(productId);
}

async function undoRemove() {
    if (orderSubmitting) return;

    const productId = cartService.removed?.productId;

    hideToast();
    await cartService.undoRemove();

    // The Undo button is gone, so carry on from the item that came back.
    if (document.activeElement === document.body) {
        document.querySelector(`[data-focus-key="remove ${productId}"]`)
            ?.focus({ preventScroll: true });
    }
}

function clearCart() {
    if (orderSubmitting) return;

    const count = cartService.getItemCount();

    confirmDialog({
        title: "Clear your cart?",
        text: count === 1
            ? "Take the 1 item out of your cart? You can’t undo this."
            : `Take all ${count} items out of your cart? You can’t undo this.`,
        stay: "Keep my cart",
        go: "Clear it",
        onGo: () => cartService.clearCart()
    });
}

/* Placing the order */

// Set just before an order is sent and removed once we know what happened. If
// it's still there, an order may have gone through, so another is not allowed.
function getOrderKey() {
    return `respawn:order-pending:${userService.getCurrentUser().userId}`;
}

// What the shopper is agreeing to: products, quantities and prices.
function describeOrder() {
    return JSON.stringify(cartService.cart.items.map(item =>
        [item.product.productId, item.quantity, Number(item.lineTotal)]
    ));
}

async function placeOrder() {
    if (orderSubmitting) return;

    if (!userService.isLoggedIn()) {
        showLoginForm();
        return;
    }

    const page = cartPage;

    if (!page?.root.isConnected || !hasValidShipping(page.profile)) return;
    if (cartService.cart.items.length === 0 || hasStockProblem()) return;

    const key = getOrderKey();
    const session = cartService.sessionVersion;

    if (sessionStorage.getItem(key) !== null) return;

    const isCurrent = () => session === cartService.sessionVersion;

    orderSubmitting = true;
    cartService.removed = null;
    hideToast();
    page.failed = page.changed = false;

    try {
        await renderCartPage();
        await cartService.pending;

        if (!page.root.isConnected || !isCurrent()) return;

        // Look at the latest stock and prices before sending anything.
        const agreedTo = describeOrder();

        try {
            const latest = await axios.get(
                `${config.baseUrl}/cart`,
                { headers: userService.getHeaders(), timeout: 15000 }
            );

            if (!page.root.isConnected || !isCurrent()) return;

            cartService.setCart(latest.data);
        }
        catch (error) {
            if (!isCurrent()) return;

            if (isSignedOutError(error)) {
                userService.expireSession();
                return;
            }

            // Nothing has been sent yet, so this is a plain failure.
            page.failed = true;
            console.error(error);
            return;
        }

        if (hasStockProblem()) return;

        if (describeOrder() !== agreedTo) {
            page.changed = true;
            return;
        }

        sessionStorage.setItem(key, "pending");

        let response;

        try {
            response = await axios.post(
                `${config.baseUrl}/orders`,
                {},
                {
                    headers: userService.getHeaders(),
                    timeout: 15000
                }
            );
        }
        catch (error) {
            const code = error.response?.status;
            const rejected = [400, 401, 403, 404, 409, 422].includes(code);

            if (rejected) {
                sessionStorage.removeItem(key);
            }

            if (!isCurrent()) return;

            if (isSignedOutError(error)) {
                userService.expireSession();
                return;
            }

            console.error(error);

            // Someone else got there first. The fresh cart marks what's short.
            if (code === 409 && await cartService.refreshCart()
                && hasStockProblem()) return;

            page.failed = rejected;
            return;
        }

        sessionStorage.removeItem(key);

        if (!isCurrent()) return;

        const order = response.data;

        if (page.root.isConnected) {
            await showOrderConfirmation(order, page);
        }
        else {
            showToast({
                title: "Your order is placed",
                name: order.orderId ? `Order #${order.orderId}` : ""
            });
        }

        // The confirmation is up, so emptying the cart won't redraw over it.
        cartPage = null;
        cartService.setCart({ items: {}, total: 0 });
        await cartService.loadCart();
    }
    finally {
        orderSubmitting = false;
        await renderCartPage();
    }
}

async function showOrderConfirmation(order, { root, details, profile }) {
    const items = (order.lineItems || []).map(item => {
        const total = Number(item.salesPrice) * item.quantity *
            (1 - Number(item.discount || 0));

        return {
            ...productService.getImage(item.product, details),
            name: item.product.name,
            quantity: item.quantity,
            total,
            line: formatPrice(total)
        };
    });

    const name = [profile.firstName, profile.lastName]
        .filter(Boolean).join(" ");

    try {
        const html = await templateBuilder.render('order-confirmation', {
            orderId: order.orderId,
            firstName: profile.firstName || userService.getDisplayName(),
            shipTo: [
                name, order.address,
                `${order.city}, ${order.state} ${order.zip}`
            ].filter(Boolean).join(", "),
            items,
            subtotal: formatTotal(
                items.reduce((sum, item) => sum + item.total, 0)
            )
        });

        if (!root.isConnected) return;

        root.innerHTML = html;
    }
    catch (error) {
        root.textContent = `Order #${order.orderId} is placed.`;
        console.error(error);
    }

    window.scrollTo({ top: 0, behavior: 'instant' });
    root.querySelector('h1')?.focus({ preventScroll: true });
}
